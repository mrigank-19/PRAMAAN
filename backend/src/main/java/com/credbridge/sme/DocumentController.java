package com.credbridge.sme;

import com.credbridge.audit.AuditService;
import com.credbridge.common.Api;
import com.credbridge.verification.VerificationResult;
import com.credbridge.verification.VerificationService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * Document uploads and the "what's still missing" checklist on the Data Sources page.
 * The file itself is really stored. Reading its text (OCR) is simulated in this build: fields are worked out
 * from the file name and the business's own records, so the same file always gives the same result.
 * Uploaded documents do not change the score.
 */
@RestController
@RequestMapping("/api/documents")
public class DocumentController {
    public static final long MAX_BYTES = 10L * 1024 * 1024;
    static final List<String> DOC_TYPES =
            List.of("invoice", "purchase_order", "bank_statement", "gst_return", "eway_bill", "utility_bill", "other");
    private static final Pattern REF = Pattern.compile("([A-Za-z]{2,5}[-_]?\\d{2,4}(?:[-_]\\d{2,6})?)");

    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final VerificationService verification;
    private final ProgressService progress;
    private final ObjectMapper json = new ObjectMapper();

    public DocumentController(JdbcTemplate jdbc, AuditService audit, VerificationService verification, ProgressService progress) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.verification = verification;
        this.progress = progress;
    }

    record EditRequest(String number, String party, Double amount, String date) {}

    @GetMapping
    public List<Map<String, Object>> list() {
        return documents(Api.smeId());
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> upload(@RequestParam("file") MultipartFile file,
                                      @RequestParam(value = "docType", required = false) String docType,
                                      @RequestParam(value = "reference", required = false) String reference) throws IOException {
        UUID smeId = Api.smeId();
        String name = cleanName(file.getOriginalFilename());
        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The file is empty");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "File is larger than 10 MB");
        }
        String ext = name.contains(".") ? name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "";
        String contentType = switch (ext) {
            case "pdf" -> "application/pdf";
            case "png" -> "image/png";
            case "jpg", "jpeg" -> "image/jpeg";
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only PDF, PNG or JPG files are accepted");
        };
        if (docType != null && !docType.isBlank() && !DOC_TYPES.contains(docType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown document type");
        }
        byte[] bytes = file.getBytes();
        String type = docType != null && !docType.isBlank() ? docType : guessType(name);
        String trust = trustFor(type);

        String status;
        String note = null;
        Map<String, Object> fields = null;
        if (!looksLike(bytes, contentType)) {
            // A real check: the bytes must match the file type it claims to be.
            status = "rejected";
            trust = "low";
            note = "File could not be read: it is not a valid " + ext.toUpperCase(Locale.ROOT) + " file";
        } else {
            status = "extracted";
            fields = extract(smeId, name, type, bytes, reference);
        }
        UUID id = jdbc.queryForObject("""
                INSERT INTO documents (sme_id, file_name, content_type, size_bytes, content, doc_type, status, trust, extracted, note)
                VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id""", UUID.class,
                smeId, name, contentType, bytes.length, bytes, type, status, trust,
                fields == null ? null : json.writeValueAsString(fields), note);
        audit.record("document_uploaded", smeId, "Uploaded " + name);
        return one(smeId, id);
    }

    @PostMapping("/{id}/confirm")
    public Map<String, Object> confirm(@PathVariable UUID id) {
        UUID smeId = Api.smeId();
        int n = jdbc.update("""
                UPDATE documents SET status = 'verified', reviewed_at = now()
                WHERE id = ? AND sme_id = ? AND status IN ('extracted', 'needs_review')""", id, smeId);
        if (n == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This document can't be confirmed");
        }
        audit.record("document_confirmed", smeId, "Confirmed details of " + fileName(smeId, id));
        return one(smeId, id);
    }

    /** The owner corrected what was read. A person changed it, so it goes to review at medium trust. */
    @PutMapping("/{id}")
    public Map<String, Object> edit(@PathVariable UUID id, @RequestBody EditRequest req) throws IOException {
        UUID smeId = Api.smeId();
        Map<String, Object> doc = one(smeId, id);
        if ("rejected".equals(doc.get("status"))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Upload a readable file instead");
        }
        if (req.amount() != null && (req.amount() <= 0 || req.amount() > 1e10)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid amount");
        }
        if (req.date() != null && !req.date().isBlank()) {
            try {
                LocalDate.parse(req.date());
            } catch (Exception e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter the date as YYYY-MM-DD");
            }
        }
        @SuppressWarnings("unchecked")
        Map<String, Object> fields = new LinkedHashMap<>((Map<String, Object>) doc.get("extracted"));
        if (req.number() != null) fields.put("number", trim(req.number(), 40));
        if (req.party() != null) fields.put("party", trim(req.party(), 80));
        if (req.amount() != null) fields.put("amount", Math.round(req.amount()));
        if (req.date() != null && !req.date().isBlank()) fields.put("date", req.date());
        fields.put("editedByOwner", true);
        jdbc.update("""
                UPDATE documents SET extracted = ?, status = 'needs_review', trust = 'medium', reviewed_at = now(),
                       note = 'Edited by you, our team will check it'
                WHERE id = ? AND sme_id = ?""", json.writeValueAsString(fields), id, smeId);
        audit.record("document_edited", smeId, "Edited details of " + doc.get("fileName"));
        return one(smeId, id);
    }

    @DeleteMapping("/{id}")
    public List<Map<String, Object>> delete(@PathVariable UUID id) {
        UUID smeId = Api.smeId();
        String name = fileName(smeId, id);
        jdbc.update("DELETE FROM documents WHERE id = ? AND sme_id = ?", id, smeId);
        audit.record("document_deleted", smeId, "Removed " + name);
        return documents(smeId);
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<byte[]> file(@PathVariable UUID id) {
        UUID smeId = Api.smeId();
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT content, content_type FROM documents WHERE id = ? AND sme_id = ?", id, smeId);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such document");
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType((String) rows.get(0).get("content_type")))
                .body((byte[]) rows.get(0).get("content"));
    }

    /**
     * What is still missing, in plain words. Records waiting for a match and documents to confirm are listed;
     * records our checks flagged stay with the review team and are not listed here.
     */
    @GetMapping("/checklist")
    public Map<String, Object> checklist() {
        UUID smeId = Api.smeId();
        Map<String, String> sources = new LinkedHashMap<>();
        jdbc.queryForList("SELECT source_type, status FROM data_sources WHERE sme_id = ?", smeId)
                .forEach(r -> sources.put((String) r.get("source_type"), (String) r.get("status")));
        List<Map<String, Object>> docs = documents(smeId);
        List<Map<String, Object>> items = new ArrayList<>();

        item(items, "gst", "GST filings", connected(sources, "gst") ? "done" : "missing",
                connected(sources, "gst") ? "Verified" : "Not connected", connected(sources, "gst") ? null : action("connect", "gst", null, null));
        item(items, "bank", "Bank statements (Account Aggregator)", connected(sources, "bank") ? "done" : "missing",
                connected(sources, "bank") ? "Verified" : "Not connected", connected(sources, "bank") ? null : action("connect", "bank", null, null));
        for (String s : List.of("invoices", "shipping")) {
            if (!connected(sources, s)) {
                item(items, s, s.equals("invoices") ? "Invoices" : "Shipping records", "missing", "Not connected",
                        action("connect", s, null, null));
            }
        }
        if (!connected(sources, "utility") && !connected(sources, "marketplace")) {
            item(items, "extra", "Utility bill or marketplace sales", "missing", "One of these completes your 8 checks",
                    action("connect", "utility", null, null));
        }

        List<VerificationResult> results = connected(sources, "invoices") || connected(sources, "gst")
                ? verification.run(smeId) : List.of();
        long verified = results.stream().filter(r -> r.status().equals("verified")).count();
        long waiting = results.stream().filter(r -> r.status().equals("unconfirmed")).count();
        int shown = 0;
        Pattern inv = Pattern.compile("^Invoice (\\S+) missing (a shipment record|a matching bank credit)");
        for (VerificationResult r : results) {
            if (!r.status().equals("unconfirmed") || shown >= 5) continue;
            Matcher m = inv.matcher(r.detail());
            if (m.find()) {
                String number = m.group(1);
                boolean shipment = m.group(2).contains("shipment");
                String docType = shipment ? "eway_bill" : "bank_statement";
                boolean uploaded = docs.stream().anyMatch(d -> docType.equals(d.get("docType"))
                        && !"rejected".equals(d.get("status")) && number.equalsIgnoreCase(String.valueOf(d.get("reference"))));
                item(items, "inv-" + number, (shipment ? "Shipment proof for " : "Payment proof for ") + number,
                        uploaded ? "review" : "missing", uploaded ? "Uploaded, being checked" : (shipment ? "Upload e-Way bill" : "Upload bank statement"),
                        uploaded ? null : action("upload", null, docType, number));
                shown++;
            } else if (r.sourceType().equals("gst")) {
                String period = r.detail().substring(0, Math.min(7, r.detail().length()));
                item(items, "gst-" + period, "GST return for " + period, "missing", "Upload GST return",
                        action("upload", null, "gst_return", period));
                shown++;
            }
        }
        for (Map<String, Object> d : docs) {
            if ("extracted".equals(d.get("status"))) {
                item(items, "doc-" + d.get("id"), "Confirm details read from " + d.get("fileName"), "review", "Waiting for you",
                        action("review", null, null, String.valueOf(d.get("id"))));
            }
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", items);
        out.put("verifiedRecords", verified);
        out.put("awaitingMatch", waiting);
        out.put("progress", progress.compute(smeId));
        return out;
    }

    // ---------- helpers ----------

    private List<Map<String, Object>> documents(UUID smeId) {
        return jdbc.queryForList("""
                SELECT id, file_name, content_type, size_bytes, doc_type, status, trust, extracted, note,
                       uploaded_at::text AS uploaded_at, reviewed_at::text AS reviewed_at
                FROM documents WHERE sme_id = ? ORDER BY uploaded_at DESC LIMIT 50""", smeId)
                .stream().map(this::view).toList();
    }

    private Map<String, Object> one(UUID smeId, UUID id) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT id, file_name, content_type, size_bytes, doc_type, status, trust, extracted, note,
                       uploaded_at::text AS uploaded_at, reviewed_at::text AS reviewed_at
                FROM documents WHERE id = ? AND sme_id = ?""", id, smeId);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such document");
        }
        return view(rows.get(0));
    }

    private Map<String, Object> view(Map<String, Object> r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", String.valueOf(r.get("id")));
        m.put("fileName", r.get("file_name"));
        m.put("contentType", r.get("content_type"));
        m.put("sizeBytes", r.get("size_bytes"));
        m.put("docType", r.get("doc_type"));
        m.put("status", r.get("status"));
        m.put("trust", r.get("trust"));
        Map<String, Object> fields = null;
        if (r.get("extracted") != null) {
            try {
                fields = json.readValue((String) r.get("extracted"), new TypeReference<Map<String, Object>>() {});
            } catch (IOException e) {
                fields = null;
            }
        }
        m.put("extracted", fields);
        m.put("reference", fields == null ? null : fields.get("number"));
        m.put("note", r.get("note"));
        m.put("uploadedAt", r.get("uploaded_at"));
        m.put("reviewedAt", r.get("reviewed_at"));
        return m;
    }

    private String fileName(UUID smeId, UUID id) {
        List<String> n = jdbc.queryForList("SELECT file_name FROM documents WHERE id = ? AND sme_id = ?", String.class, id, smeId);
        if (n.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such document");
        }
        return n.get(0);
    }

    /** Simulated OCR: deterministic fields from the file name, its bytes and the business's own records. */
    private Map<String, Object> extract(UUID smeId, String name, String type, byte[] bytes, String reference) {
        Random rnd = new Random(seed(bytes));
        Map<String, Object> f = new LinkedHashMap<>();
        String ref = reference != null && !reference.isBlank() ? trim(reference, 40) : refFromName(name);
        Map<String, Object> business = jdbc.queryForMap("SELECT business_name FROM smes WHERE id = ?", smeId);

        // If the reference matches one of their invoices, read the real buyer, amount and date from it.
        List<Map<String, Object>> match = ref == null ? List.of() : jdbc.queryForList("""
                SELECT invoice_number, buyer, amount::float8 AS amount, invoice_date::text AS invoice_date
                FROM invoices WHERE sme_id = ? AND upper(invoice_number) = upper(?) LIMIT 1""", smeId, ref);
        List<String> buyers = jdbc.queryForList(
                "SELECT DISTINCT buyer FROM invoices WHERE sme_id = ? ORDER BY buyer LIMIT 20", String.class, smeId);

        String party;
        double amount;
        String date;
        if (!match.isEmpty()) {
            Map<String, Object> inv = match.get(0);
            ref = (String) inv.get("invoice_number");
            party = (String) inv.get("buyer");
            amount = ((Number) inv.get("amount")).doubleValue();
            date = (String) inv.get("invoice_date");
        } else {
            party = switch (type) {
                case "bank_statement", "gst_return", "utility_bill" -> (String) business.get("business_name");
                default -> buyers.isEmpty() ? "Unreadable party name" : buyers.get(rnd.nextInt(buyers.size()));
            };
            amount = Math.round((50_000 + rnd.nextInt(450_000)) / 100.0) * 100.0;
            date = LocalDate.now().minusDays(3 + rnd.nextInt(40)).toString();
            if (ref == null) {
                ref = switch (type) {
                    case "purchase_order" -> "PO-" + (1000 + rnd.nextInt(9000));
                    case "eway_bill" -> "EWB-" + (100000 + rnd.nextInt(900000));
                    case "bank_statement" -> "STMT-" + date.substring(0, 7);
                    case "gst_return" -> "GSTR1-" + date.substring(0, 7);
                    case "utility_bill" -> "BILL-" + date.substring(0, 7);
                    default -> "INV-" + LocalDate.now().getYear() + "-" + (100 + rnd.nextInt(900));
                };
            }
        }
        f.put("number", ref);
        f.put("party", party);
        f.put("amount", Math.round(amount));
        f.put("date", date);
        f.put("accuracy", 88 + rnd.nextInt(11));
        f.put("matchesYourRecords", !match.isEmpty());
        return f;
    }

    static String guessType(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        if (n.matches(".*(e-?way|ewb).*")) return "eway_bill";
        if (n.matches(".*(gstr|gst).*")) return "gst_return";
        if (n.matches(".*(stmt|statement|bank).*")) return "bank_statement";
        if (n.matches(".*(purchase|(^|[^a-z])po([^a-z]|$)).*")) return "purchase_order";
        if (n.matches(".*(inv|invoice|bill_of_supply).*")) return "invoice";
        if (n.matches(".*(electric|utility|power|bill).*")) return "utility_bill";
        return "other";
    }

    static String trustFor(String type) {
        return switch (type) {
            case "bank_statement", "gst_return", "eway_bill" -> "high";
            case "utility_bill" -> "low";
            default -> "medium";
        };
    }

    static boolean looksLike(byte[] b, String contentType) {
        return switch (contentType) {
            case "application/pdf" -> b.length > 4 && b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F';
            case "image/png" -> b.length > 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G';
            case "image/jpeg" -> b.length > 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF;
            default -> false;
        };
    }

    private static String refFromName(String name) {
        String base = name.contains(".") ? name.substring(0, name.lastIndexOf('.')) : name;
        Matcher m = REF.matcher(base);
        return m.find() ? m.group(1).replace('_', '-').toUpperCase(Locale.ROOT) : null;
    }

    private static String cleanName(String raw) {
        String n = raw == null ? "document" : raw.replaceAll("[\\\\/]", "_").replaceAll("[\\p{Cntrl}]", "").trim();
        return n.isEmpty() ? "document" : trim(n, 120);
    }

    private static String trim(String s, int max) {
        String t = s.trim();
        return t.length() > max ? t.substring(0, max) : t;
    }

    private static long seed(byte[] bytes) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(bytes);
            long v = 0;
            for (int i = 0; i < 8; i++) v = (v << 8) | (h[i] & 0xFF);
            return v;
        } catch (Exception e) {
            return bytes.length;
        }
    }

    private static boolean connected(Map<String, String> sources, String type) {
        return "connected".equals(sources.get(type));
    }

    private static Map<String, Object> action(String kind, String source, String docType, String reference) {
        Map<String, Object> a = new LinkedHashMap<>();
        a.put("kind", kind);
        a.put("source", source);
        a.put("docType", docType);
        a.put("reference", reference);
        return a;
    }

    private static void item(List<Map<String, Object>> items, String key, String label, String status, String detail, Map<String, Object> action) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("key", key);
        m.put("label", label);
        m.put("status", status);
        m.put("detail", detail);
        m.put("action", action);
        items.add(m);
    }
}

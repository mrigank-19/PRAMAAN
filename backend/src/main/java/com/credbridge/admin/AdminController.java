package com.credbridge.admin;

import com.credbridge.audit.AuditService;
import com.credbridge.sme.IdentityPhotoController;
import com.credbridge.sme.PassportCardController;
import com.credbridge.sme.PassportService;
import com.credbridge.sme.ProgressService;
import com.credbridge.sme.ScoreService;
import com.credbridge.verification.VerificationResult;
import com.credbridge.verification.VerificationService;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Read-only platform views over the same database the SME app writes to. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final JdbcTemplate jdbc;
    private final VerificationService verification;
    private final ProgressService progress;
    private final ScoreService scores;
    private final PassportService passports;
    private final PassportCardController cards;
    private final AuditService audit;

    public AdminController(JdbcTemplate jdbc, VerificationService verification, ProgressService progress,
                           ScoreService scores, PassportService passports, PassportCardController cards,
                           AuditService audit) {
        this.cards = cards;
        this.audit = audit;
        this.jdbc = jdbc;
        this.verification = verification;
        this.progress = progress;
        this.scores = scores;
        this.passports = passports;
    }

    private List<Map<String, Object>> smes() {
        return jdbc.queryForList("""
                SELECT id, COALESCE(business_name, '(onboarding not finished)') AS business_name, industry, persona_type
                FROM smes ORDER BY created_at, business_name""");
    }

    private Map<String, Object> row(Map<String, Object> sme) {
        UUID id = (UUID) sme.get("id");
        List<VerificationResult> results = verification.run(id);
        Map<String, Long> summary = VerificationService.summarize(results);
        // One query instead of four: every extra round trip to a hosted database costs real time.
        Map<String, Object> facts = jdbc.queryForMap("""
                SELECT (SELECT count(*)::int FROM data_sources WHERE sme_id = ? AND status = 'connected') AS connected,
                       (SELECT count(*)::int FROM data_sources WHERE sme_id = ?) AS total,
                       (SELECT count(*)::int FROM shares WHERE sme_id = ? AND revoked_at IS NULL) AS shared,
                       (SELECT net_score::float8 FROM scores WHERE sme_id = ? ORDER BY computed_at DESC LIMIT 1) AS net,
                       (SELECT excluded FROM scores WHERE sme_id = ? ORDER BY computed_at DESC LIMIT 1) AS excluded""",
                id, id, id, id, id);
        Integer connected = (Integer) facts.get("connected");
        Integer total = (Integer) facts.get("total");
        Integer shared = (Integer) facts.get("shared");
        List<Map<String, Object>> latest = facts.get("net") == null ? List.of() : List.of(facts);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", id);
        out.put("businessName", sme.get("business_name"));
        out.put("industry", sme.get("industry"));
        out.put("sourcesConnected", connected);
        out.put("sourcesTotal", total);
        out.put("progress", progress.compute(id));
        out.put("verified", summary.get("verified"));
        out.put("flagged", summary.get("flagged"));
        out.put("unconfirmed", summary.get("unconfirmed"));
        out.put("passportGenerated", passports.latest(id) != null);
        out.put("sharedWithCount", shared);
        out.put("netScore", latest.isEmpty() ? null : latest.get(0).get("net"));
        out.put("excluded", latest.isEmpty() ? null : latest.get(0).get("excluded"));
        return out;
    }

    @GetMapping("/smes")
    public List<Map<String, Object>> smeList() {
        return smes().parallelStream().map(this::row).toList();
    }

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        List<Map<String, Object>> rows = smeList();
        long verified = rows.stream().mapToLong(r -> (Long) r.get("verified")).sum();
        long flagged = rows.stream().mapToLong(r -> (Long) r.get("flagged")).sum();
        long unconfirmed = rows.stream().mapToLong(r -> (Long) r.get("unconfirmed")).sum();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalSmes", rows.size());
        out.put("smesConnected", rows.stream().filter(r -> (Integer) r.get("sourcesConnected") > 0).count());
        out.put("totalVerified", verified);
        out.put("totalFlagged", flagged);
        out.put("totalUnconfirmed", unconfirmed);
        out.put("pendingVerificationRequests", flagged + unconfirmed);
        out.put("excludedForFraud", rows.stream().filter(r -> Boolean.TRUE.equals(r.get("excluded"))).count());
        out.put("registeredLenders", jdbc.queryForObject("SELECT count(*)::int FROM lenders", Integer.class));
        out.put("passportsGenerated", rows.stream().filter(r -> Boolean.TRUE.equals(r.get("passportGenerated"))).count());
        out.put("passportsShared", jdbc.queryForObject(
                "SELECT count(*)::int FROM shares WHERE revoked_at IS NULL", Integer.class));
        return out;
    }

    @GetMapping("/smes/{id}")
    public Map<String, Object> detail(@PathVariable UUID id) {
        List<Map<String, Object>> found = smes().stream().filter(s -> s.get("id").equals(id)).toList();
        if (found.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such business");
        }
        Map<String, Object> out = new LinkedHashMap<>(row(found.get(0)));
        out.put("personaType", found.get(0).get("persona_type"));
        out.put("dataSources", jdbc.queryForList("""
                SELECT source_type AS "sourceType", status, connected_at::text AS "connectedAt"
                FROM data_sources WHERE sme_id = ?
                ORDER BY array_position(ARRAY['bank','gst','invoices','shipping','utility','marketplace','tally'], source_type)""", id));
        out.put("verification", verification.run(id));
        // Any non-admin user linked to this business counts as its owner; the card is built even with none.
        List<Map<String, Object>> owners = jdbc.queryForList(
                "SELECT id, full_name, email FROM users WHERE sme_id = ? AND role <> 'ADMIN' ORDER BY created_at LIMIT 1", id);
        UUID ownerId = owners.isEmpty() ? null : (UUID) owners.get(0).get("id");
        if (!owners.isEmpty()) {
            out.put("owner", Map.of("name", owners.get(0).get("full_name"), "email", owners.get(0).get("email")));
        }
        out.put("card", cards.build(id, ownerId));
        try {
            out.put("score", scores.compute(id));
        } catch (ResponseStatusException e) {
            if (e.getStatusCode() == HttpStatus.CONFLICT) {
                out.put("scorePending", e.getReason()); // normal for a business that is still connecting data
            } else {
                out.put("scoreError", e.getReason());
            }
        }
        return out;
    }

    /** Same simulated DigiLocker portrait the owner sees, for the dossier. Never stored, never cached. */
    @GetMapping("/smes/{id}/photo")
    public ResponseEntity<String> photo(@PathVariable UUID id) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT s.identity_verified_at,
                       (SELECT u.id::text FROM users u WHERE u.sme_id = s.id AND u.role <> 'ADMIN' ORDER BY u.created_at LIMIT 1) AS uid
                FROM smes s WHERE s.id = ?""", id);
        if (rows.isEmpty() || rows.get(0).get("identity_verified_at") == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Identity not verified yet");
        }
        Object uid = rows.get(0).get("uid");
        int h = Math.abs((uid == null ? id.toString() : uid.toString()).hashCode());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.valueOf("image/svg+xml")).body(IdentityPhotoController.portrait(h));
    }

    public record NoteRequest(String kind, String text) {}

    /** Admin notes. They only go into the audit log; the business is not contacted automatically. */
    @PostMapping("/smes/{id}/notes")
    public Map<String, Object> note(@PathVariable UUID id, @RequestBody NoteRequest req) {
        Integer exists = jdbc.queryForObject("SELECT count(*)::int FROM smes WHERE id = ?", Integer.class, id);
        if (exists == null || exists == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such business");
        }
        String text = req.text() == null ? "" : req.text().trim();
        if (text.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Keep the note under 500 characters.");
        }
        String kind = req.kind() == null ? "note" : req.kind();
        String action;
        String prefix;
        switch (kind) {
            case "escalate" -> { action = "admin_escalated"; prefix = "Sent for forensic review"; }
            case "proof" -> { action = "admin_proof_requested"; prefix = "Requested more proof"; }
            case "note" -> {
                if (text.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Write a note first.");
                }
                action = "admin_note"; prefix = "Note";
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown note type");
        }
        audit.record(action, id, text.isEmpty() ? prefix : prefix + ": " + text);
        return Map.of("ok", true);
    }

    @GetMapping("/verification")
    public List<Map<String, Object>> verificationBySme() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> sme : smes()) {
            List<VerificationResult> results = verification.run((UUID) sme.get("id"));
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", sme.get("id"));
            m.put("businessName", sme.get("business_name"));
            m.put("summary", VerificationService.summarize(results));
            m.put("results", results);
            out.add(m);
        }
        return out;
    }
}

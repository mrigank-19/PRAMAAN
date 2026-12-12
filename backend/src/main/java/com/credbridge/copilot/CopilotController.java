package com.credbridge.copilot;

import com.credbridge.audit.AuditService;
import com.credbridge.common.Api;
import com.credbridge.sme.PassportService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Backend for the dashboard copilot. The language model runs in the browser and only decides what the owner
 * wants; every fact comes from here and every change goes through {@link #apply}, which re-checks the data,
 * asks for the account password on sensitive changes, and writes the audit log.
 */
@RestController
@RequestMapping("/api/copilot")
public class CopilotController {
    /** Fields the copilot may change. Email, phone and lender sharing need the account password. */
    static final List<String> FIELDS = List.of("business name", "owner name", "email", "phone", "address");
    private static final int MAX_WRONG_PASSWORDS = 5;
    private static final long LOCK_MS = 10 * 60 * 1000;

    record ApplyRequest(String kind, String target, String value, String before, String password) {}
    private record Failures(int count, long since) {}

    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final AuditService audit;
    private final PassportService passports;
    private final Map<UUID, Failures> wrongPasswords = new ConcurrentHashMap<>();

    public CopilotController(JdbcTemplate jdbc, PasswordEncoder encoder, AuditService audit, PassportService passports) {
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.audit = audit;
        this.passports = passports;
    }

    /** Current values of the editable fields. */
    @GetMapping("/profile")
    public Map<String, Object> profile() {
        return currentProfile(Api.user().userId(), Api.smeId());
    }

    /** One invoice by its number ("10005" or the full "INV-SUN-10005"), with the evidence behind it. */
    @GetMapping("/invoices/{number}")
    public Map<String, Object> invoice(@PathVariable String number) {
        UUID smeId = Api.smeId();
        if (!number.matches("[A-Za-z0-9-]{1,40}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid invoice number");
        }
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT i.id, i.invoice_number AS "number", i.buyer, i.amount::float8 AS "amount", i.invoice_date::text AS "date",
                       (SELECT s.carrier || ' on ' || s.shipped_at::text FROM shipping_records s
                         WHERE s.sme_id = i.sme_id AND s.invoice_id = i.id LIMIT 1) AS "shipment"
                FROM invoices i WHERE i.sme_id = ? AND (upper(i.invoice_number) = upper(?) OR i.invoice_number LIKE ?)
                ORDER BY i.invoice_date LIMIT 1""", smeId, number, "%-" + number);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No invoice " + number + " on file");
        }
        Map<String, Object> inv = new LinkedHashMap<>(rows.get(0));
        List<Map<String, Object>> payments = matchingPayments(smeId, inv);
        Map<String, Object> exact = payments.stream()
                .filter(p -> Objects.equals(p.get("counterparty"), inv.get("buyer"))).findFirst().orElse(null);
        inv.put("matchedPayment", exact);
        inv.put("outstanding", exact == null ? inv.get("amount") : 0.0);
        inv.put("flags", jdbc.queryForList("""
                SELECT detail FROM verification_results WHERE sme_id = ? AND status = 'flagged' AND detail LIKE ?""",
                String.class, smeId, "%" + inv.get("number") + "%"));
        inv.remove("id");
        return inv;
    }

    /** Bank credits for exactly the invoice amount, within 60 days after it was raised. */
    @GetMapping("/invoices/{number}/payments")
    public List<Map<String, Object>> payments(@PathVariable String number) {
        Map<String, Object> inv = invoice(number);
        return matchingPayments(Api.smeId(), inv);
    }

    private List<Map<String, Object>> matchingPayments(UUID smeId, Map<String, Object> inv) {
        return jdbc.queryForList("""
                SELECT 'TXN-' || upper(substr(id::text, 1, 8)) AS "reference", txn_date::text AS "date", amount::float8 AS "amount",
                       counterparty, description
                FROM bank_transactions
                WHERE sme_id = ? AND direction = 'credit' AND amount = ?::numeric
                  AND txn_date BETWEEN ?::date AND ?::date + 60
                ORDER BY txn_date LIMIT 10""", smeId, inv.get("amount"), inv.get("date"), inv.get("date"));
    }

    /** The owner's own recent activity. */
    @GetMapping("/activity")
    public List<Map<String, Object>> activity() {
        return jdbc.queryForList("""
                SELECT at::text AS "at", action, detail FROM audit_events
                WHERE sme_id = ? ORDER BY at DESC LIMIT 15""", Api.smeId());
    }

    /**
     * Applies a change the owner reviewed in the chat. {@code before} must still match what is stored, so a
     * change made elsewhere in the meantime is never silently overwritten.
     */
    @PostMapping("/apply")
    public Map<String, Object> apply(@RequestBody ApplyRequest req) {
        UUID userId = Api.user().userId();
        UUID smeId = Api.smeId();
        String kind = req.kind() == null ? "" : req.kind();
        String value = req.value() == null ? "" : req.value().trim();
        boolean sensitive = kind.equals("share") || (kind.equals("edit") && List.of("email", "phone").contains(req.target()));
        if (sensitive) {
            checkPassword(userId, req.password());
        }
        if (kind.equals("edit")) {
            String field = req.target();
            if (!FIELDS.contains(field)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That field can't be changed here");
            }
            validate(field, value);
            Object current = currentProfile(userId, smeId).get(field);
            if (!Objects.equals(current == null ? "" : current, req.before() == null ? "" : req.before())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "The " + field + " changed meanwhile. Ask again to review the latest value.");
            }
            if (value.equals(current)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "That value is already recorded");
            }
            try {
                switch (field) {
                    case "business name" -> jdbc.update("UPDATE smes SET business_name = ? WHERE id = ?", value, smeId);
                    case "address" -> jdbc.update("UPDATE smes SET address = ? WHERE id = ?", value, smeId);
                    case "owner name" -> jdbc.update("UPDATE users SET full_name = ? WHERE id = ?", value, userId);
                    case "email" -> jdbc.update("UPDATE users SET email = ? WHERE id = ?", value, userId);
                    default -> jdbc.update("UPDATE users SET mobile = ? WHERE id = ?", value, userId);
                }
            } catch (DuplicateKeyException e) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "That email is already used by another account");
            }
            audit.record("copilot_profile_change", smeId, "Changed " + field + " via copilot");
            return Map.of("text", "Saved. Your " + field + " is now " + value + ".");
        }
        if (kind.equals("share")) {
            UUID lenderId;
            try {
                lenderId = UUID.fromString(req.target());
            } catch (Exception e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown lender");
            }
            List<String> name = jdbc.queryForList("SELECT name FROM lenders WHERE id = ?", String.class, lenderId);
            if (name.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown lender");
            }
            if (passports.latest(smeId) == null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Generate your passport before sharing it");
            }
            int n = jdbc.update("""
                    INSERT INTO shares (sme_id, lender_id) VALUES (?, ?)
                    ON CONFLICT (sme_id, lender_id) WHERE revoked_at IS NULL DO NOTHING""", smeId, lenderId);
            if (n == 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Your passport is already shared with " + name.get(0));
            }
            audit.record("passport_shared", smeId, "Shared passport with " + name.get(0) + " via copilot");
            return Map.of("text", "Shared your passport with " + name.get(0) + ".");
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown action");
    }

    private void checkPassword(UUID userId, String password) {
        Failures f = wrongPasswords.get(userId);
        if (f != null && f.count() >= MAX_WRONG_PASSWORDS && System.currentTimeMillis() - f.since() < LOCK_MS) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many wrong passwords. Try again in 10 minutes.");
        }
        String hash = jdbc.queryForObject("SELECT password_hash FROM users WHERE id = ?", String.class, userId);
        if (password == null || password.isEmpty() || !encoder.matches(password, hash)) {
            wrongPasswords.merge(userId, new Failures(1, System.currentTimeMillis()), (a, b) ->
                    System.currentTimeMillis() - a.since() > LOCK_MS ? b : new Failures(a.count() + 1, a.since()));
            audit.record("copilot_password_failed", Api.smeId(), "Wrong password on a copilot change");
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "That password is not correct. Nothing was changed.");
        }
        wrongPasswords.remove(userId);
    }

    static void validate(String field, String value) {
        if (value.isEmpty() || value.length() > 160 || value.chars().anyMatch(ch -> ch < 0x20 || ch == 0x7f)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid " + field);
        }
        if (field.equals("email") && !value.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid email");
        }
        if (field.equals("phone")) {
            String digits = value.replaceAll("\\D", "");
            if (!value.matches("\\+?[\\d ()-]+") || digits.length() < 7 || digits.length() > 15) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid phone number");
            }
        }
    }

    private Map<String, Object> currentProfile(UUID userId, UUID smeId) {
        Map<String, Object> u = jdbc.queryForMap("SELECT full_name, email, mobile FROM users WHERE id = ?", userId);
        Map<String, Object> s = jdbc.queryForMap("SELECT business_name, address FROM smes WHERE id = ?", smeId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("business name", s.get("business_name"));
        out.put("owner name", u.get("full_name"));
        out.put("email", u.get("email"));
        out.put("phone", u.get("mobile"));
        out.put("address", s.get("address"));
        return out;
    }
}

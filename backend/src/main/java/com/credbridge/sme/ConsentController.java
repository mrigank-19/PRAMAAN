package com.credbridge.sme;

import com.credbridge.audit.AuditService;
import com.credbridge.common.Api;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Access & Consent: which lender can see which parts of the passport, for what purpose and until when,
 * plus scoped share links. Every change is written to the audit log (not to the blockchain).
 */
@RestController
@RequestMapping("/api/consents")
public class ConsentController {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final List<String> LOG_ACTIONS = List.of("passport_shared", "share_revoked", "consent_updated",
            "consent_expired", "share_link_created", "share_link_revoked", "share_link_viewed", "loan_applied");

    private final JdbcTemplate jdbc;
    private final ConsentService consents;
    private final PassportService passports;
    private final AuditService audit;

    public ConsentController(JdbcTemplate jdbc, ConsentService consents, PassportService passports, AuditService audit) {
        this.jdbc = jdbc;
        this.consents = consents;
        this.passports = passports;
        this.audit = audit;
    }

    record GrantRequest(UUID lenderId, List<String> fields, String purpose, Integer expiryDays) {}

    record LinkRequest(List<String> fields, Integer expiryDays) {}

    @GetMapping
    public Map<String, Object> overview() {
        UUID smeId = Api.smeId();
        consents.sweep(smeId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("hasPassport", passports.latest(smeId) != null);
        out.put("fields", fields(smeId));
        out.put("purposes", ConsentService.PURPOSES);
        out.put("expiryDays", ConsentService.EXPIRY_DAYS);
        out.put("defaultFields", ConsentService.DEFAULT_FIELDS);

        // Latest consent per lender: active first, then by date.
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT * FROM (
                  SELECT DISTINCT ON (s.lender_id) s.id::text AS id, s.lender_id::text AS lender_id, l.name, l.lender_type,
                         s.fields, s.purpose, s.shared_at::text AS shared_at, s.expires_at::text AS expires_at,
                         s.revoked_at::text AS revoked_at, s.revoke_reason
                  FROM shares s JOIN lenders l ON l.id = s.lender_id
                  WHERE s.sme_id = ?
                  ORDER BY s.lender_id, (s.revoked_at IS NULL) DESC, s.shared_at DESC
                ) x ORDER BY (revoked_at IS NULL) DESC, shared_at DESC""", smeId);
        List<Map<String, Object>> list = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            Map<String, Object> c = new LinkedHashMap<>();
            c.put("id", r.get("id"));
            c.put("lender", Map.of("id", r.get("lender_id"), "name", r.get("name"), "lenderType", String.valueOf(r.get("lender_type"))));
            c.put("fields", ConsentService.keys((String) r.get("fields")));
            c.put("fullPassport", r.get("fields") == null);
            c.put("fieldsLabel", ConsentService.label((String) r.get("fields")));
            c.put("purpose", r.get("purpose") == null ? "Credit review" : r.get("purpose"));
            c.put("sharedAt", r.get("shared_at"));
            c.put("expiresAt", r.get("expires_at"));
            c.put("revokedAt", r.get("revoked_at"));
            c.put("status", r.get("revoked_at") == null ? "active" : "expired".equals(r.get("revoke_reason")) ? "expired" : "revoked");
            list.add(c);
        }
        out.put("consents", list);
        out.put("lenders", jdbc.queryForList("SELECT id::text AS id, name, lender_type AS \"lenderType\" FROM lenders ORDER BY name"));
        out.put("links", jdbc.queryForList("""
                SELECT id::text AS id, token, fields, created_at::text AS "createdAt", expires_at::text AS "expiresAt", views,
                       CASE WHEN revoked_at IS NOT NULL THEN 'revoked' WHEN expires_at < now() THEN 'expired' ELSE 'active' END AS status
                FROM share_links WHERE sme_id = ? ORDER BY created_at DESC LIMIT 10""", smeId)
                .stream().map(l -> {
                    Map<String, Object> m = new LinkedHashMap<>(l);
                    m.put("fieldsLabel", ConsentService.label((String) l.get("fields")));
                    m.put("fields", ConsentService.keys((String) l.get("fields")));
                    return m;
                }).toList());
        out.put("history", jdbc.queryForList("""
                SELECT at::text AS at, action, detail, actor_type AS "actorType"
                FROM audit_events WHERE sme_id = ? AND action = ANY (?::text[])
                ORDER BY at DESC LIMIT 25""", smeId, "{" + String.join(",", LOG_ACTIONS) + "}"));
        return out;
    }

    @PostMapping
    @Transactional
    public Map<String, Object> grant(@RequestBody GrantRequest req) {
        UUID smeId = Api.smeId();
        needPassport(smeId);
        if (req.lenderId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a lender");
        }
        String lender = lenderName(req.lenderId());
        String fields = validFields(req.fields());
        String purpose = validPurpose(req.purpose());
        int days = validDays(req.expiryDays());
        consents.sweep(smeId);
        int n = jdbc.update("""
                INSERT INTO shares (sme_id, lender_id, fields, purpose, expires_at)
                VALUES (?, ?, ?, ?, now() + make_interval(days => ?))
                ON CONFLICT (sme_id, lender_id) WHERE revoked_at IS NULL DO NOTHING""",
                smeId, req.lenderId(), fields, purpose, days);
        if (n == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, lender + " already has access. Edit it instead.");
        }
        audit.record("passport_shared", smeId, "Shared passport with " + lender + " (" + ConsentService.label(fields)
                + " · " + purpose + " · " + days + " days)");
        return overview();
    }

    @PutMapping("/{id}")
    @Transactional
    public Map<String, Object> edit(@PathVariable UUID id, @RequestBody GrantRequest req) {
        UUID smeId = Api.smeId();
        consents.sweep(smeId);
        String fields = validFields(req.fields());
        String purpose = validPurpose(req.purpose());
        int days = validDays(req.expiryDays());
        List<String> lender = jdbc.queryForList("""
                UPDATE shares s SET fields = ?, purpose = ?, expires_at = now() + make_interval(days => ?)
                FROM lenders l
                WHERE s.id = ? AND s.sme_id = ? AND s.revoked_at IS NULL AND l.id = s.lender_id
                RETURNING l.name""", String.class, fields, purpose, days, id, smeId);
        if (lender.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No active access to change");
        }
        audit.record("consent_updated", smeId, "Changed access for " + lender.get(0) + " (" + ConsentService.label(fields)
                + " · " + purpose + " · " + days + " days)");
        return overview();
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> revoke(@PathVariable UUID id) {
        UUID smeId = Api.smeId();
        List<String> lender = jdbc.queryForList("""
                UPDATE shares s SET revoked_at = now(), revoke_reason = 'owner'
                FROM lenders l
                WHERE s.id = ? AND s.sme_id = ? AND s.revoked_at IS NULL AND l.id = s.lender_id
                RETURNING l.name""", String.class, id, smeId);
        if (!lender.isEmpty()) {
            audit.record("share_revoked", smeId, "Revoked access for " + lender.get(0));
        }
        return overview();
    }

    /** Gives a lender access again with the same fields and purpose as their last consent. */
    @PostMapping("/{id}/regrant")
    @Transactional
    public Map<String, Object> regrant(@PathVariable UUID id, @RequestBody(required = false) GrantRequest req) {
        UUID smeId = Api.smeId();
        needPassport(smeId);
        List<Map<String, Object>> old = jdbc.queryForList(
                "SELECT lender_id, fields, purpose FROM shares WHERE id = ? AND sme_id = ?", id, smeId);
        if (old.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such consent");
        }
        Map<String, Object> o = old.get(0);
        int days = validDays(req == null ? null : req.expiryDays());
        consents.sweep(smeId);
        UUID lenderId = (UUID) o.get("lender_id");
        String lender = lenderName(lenderId);
        int n = jdbc.update("""
                INSERT INTO shares (sme_id, lender_id, fields, purpose, expires_at)
                VALUES (?, ?, ?, ?, now() + make_interval(days => ?))
                ON CONFLICT (sme_id, lender_id) WHERE revoked_at IS NULL DO NOTHING""",
                smeId, lenderId, o.get("fields"), o.get("purpose"), days);
        if (n == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, lender + " already has access");
        }
        audit.record("passport_shared", smeId, "Gave " + lender + " access again (" + ConsentService.label((String) o.get("fields"))
                + " · " + days + " days)");
        return overview();
    }

    @PostMapping("/links")
    public Map<String, Object> createLink(@RequestBody LinkRequest req) {
        UUID smeId = Api.smeId();
        needPassport(smeId);
        String fields = validFields(req.fields());
        int days = validDays(req.expiryDays() == null ? 30 : req.expiryDays());
        byte[] b = new byte[18];
        RANDOM.nextBytes(b);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
        jdbc.update("INSERT INTO share_links (sme_id, token, fields, expires_at) VALUES (?, ?, ?, now() + make_interval(days => ?))",
                smeId, token, fields, days);
        audit.record("share_link_created", smeId, "Created a share link (" + ConsentService.label(fields) + " · " + days + " days)");
        Map<String, Object> out = overview();
        out.put("newToken", token);
        return out;
    }

    @DeleteMapping("/links/{id}")
    public Map<String, Object> revokeLink(@PathVariable UUID id) {
        UUID smeId = Api.smeId();
        int n = jdbc.update("UPDATE share_links SET revoked_at = now() WHERE id = ? AND sme_id = ? AND revoked_at IS NULL", id, smeId);
        if (n > 0) {
            audit.record("share_link_revoked", smeId, "Turned off a share link");
        }
        return overview();
    }

    // ---------- helpers ----------

    private List<Map<String, Object>> fields(UUID smeId) {
        Map<String, String> sources = new LinkedHashMap<>();
        jdbc.queryForList("SELECT source_type, status FROM data_sources WHERE sme_id = ?", smeId)
                .forEach(r -> sources.put((String) r.get("source_type"), (String) r.get("status")));
        List<Map<String, Object>> out = new ArrayList<>();
        ConsentService.FIELDS.forEach((key, v) -> {
            Map<String, Object> f = new LinkedHashMap<>();
            f.put("key", key);
            f.put("label", v[0]);
            String source = v[1];
            String status = source == null ? "verified" : "connected".equals(sources.get(source)) ? "verified"
                    : "pending".equals(sources.get(source)) ? "pending" : "not_connected";
            f.put("status", status);
            f.put("sensitive", key.equals("bank_raw"));
            out.add(f);
        });
        return out;
    }

    private void needPassport(UUID smeId) {
        if (passports.latest(smeId) == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Issue your passport before sharing it");
        }
    }

    private String lenderName(UUID lenderId) {
        List<String> n = jdbc.queryForList("SELECT name FROM lenders WHERE id = ?", String.class, lenderId);
        if (n.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such lender");
        }
        return n.get(0);
    }

    static String validFields(List<String> fields) {
        if (fields == null || fields.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose at least one thing to share");
        }
        LinkedHashSet<String> ordered = new LinkedHashSet<>();
        for (String k : ConsentService.FIELDS.keySet()) {
            if (fields.contains(k)) ordered.add(k);
        }
        if (ordered.size() != new LinkedHashSet<>(fields).size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown field in the list");
        }
        return String.join(",", ordered);
    }

    static String validPurpose(String purpose) {
        if (purpose == null || !ConsentService.PURPOSES.contains(purpose)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a purpose");
        }
        return purpose;
    }

    static int validDays(Integer days) {
        if (days == null) return 90;
        if (!ConsentService.EXPIRY_DAYS.contains(days)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose how long access lasts");
        }
        return days;
    }
}

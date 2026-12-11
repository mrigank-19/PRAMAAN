package com.credbridge.admin;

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
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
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

    public AdminController(JdbcTemplate jdbc, VerificationService verification, ProgressService progress,
                           ScoreService scores, PassportService passports) {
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
                ORDER BY array_position(ARRAY['bank','gst','invoices','shipping','utility','marketplace'], source_type)""", id));
        out.put("verification", verification.run(id));
        try {
            out.put("score", scores.compute(id));
        } catch (ResponseStatusException e) {
            out.put("scoreError", e.getReason());
        }
        return out;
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

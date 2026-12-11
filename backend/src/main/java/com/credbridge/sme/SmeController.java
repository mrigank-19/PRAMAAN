package com.credbridge.sme;

import com.credbridge.audit.AuditService;
import com.credbridge.common.Api;
import com.credbridge.verification.VerificationResult;
import com.credbridge.verification.VerificationService;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class SmeController {
    private final VerificationService verification;
    private final ScoreService scores;
    private final PassportService passports;
    private final OfferService offers;
    private final ProgressService progress;
    private final JdbcTemplate jdbc;

    private final AuditService audit;

    public SmeController(VerificationService verification, ScoreService scores, PassportService passports,
                         OfferService offers, ProgressService progress, JdbcTemplate jdbc, AuditService audit) {
        this.audit = audit;
        this.verification = verification;
        this.scores = scores;
        this.passports = passports;
        this.offers = offers;
        this.progress = progress;
        this.jdbc = jdbc;
    }

    @GetMapping("/progress")
    public ProgressService.Progress progress() {
        return progress.compute(Api.smeId());
    }

    @GetMapping("/verification")
    public Map<String, Object> verification() {
        List<VerificationResult> results = verification.run(Api.smeId());
        return Map.of("results", results, "summary", VerificationService.summarize(results));
    }

    @GetMapping("/score")
    public JsonNode score() {
        return scores.compute(Api.smeId());
    }

    @GetMapping("/passport")
    public Map<String, Object> passport() {
        Map<String, Object> out = new HashMap<>();
        out.put("passport", passports.latest(Api.smeId()));
        return out;
    }

    @PostMapping("/passport")
    public Map<String, Object> generatePassport() {
        return passports.generate(Api.smeId());
    }

    @PostMapping("/passport/anchor")
    public Map<String, Object> retryAnchor() {
        return passports.retryAnchor(Api.smeId());
    }

    private String lenderName(UUID lenderId) {
        List<String> n = jdbc.queryForList("SELECT name FROM lenders WHERE id = ?", String.class, lenderId);
        return n.isEmpty() ? "a lender" : n.get(0);
    }

    @GetMapping("/offers")
    public List<Map<String, Object>> offers() {
        UUID smeId = Api.smeId();
        JsonNode score = scores.compute(smeId);
        return offers.match(offers.profile(smeId, score.path("net_score").asDouble()));
    }

    /** Every lender with a match percentage and the reason for each criterion (the "why not" view). */
    @GetMapping("/offers/all")
    public List<Map<String, Object>> allOffers() {
        UUID smeId = Api.smeId();
        JsonNode score = scores.compute(smeId);
        return offers.evaluateAll(offers.profile(smeId, score.path("net_score").asDouble()));
    }

    @GetMapping("/sharing")
    public List<Map<String, Object>> sharing() {
        UUID smeId = Api.smeId();
        List<String> shared = jdbc.queryForList(
                "SELECT lender_id::text FROM shares WHERE sme_id = ? AND revoked_at IS NULL", String.class, smeId);
        return offers.lenders().stream().map(l -> {
            Map<String, Object> m = new HashMap<>(l);
            m.put("shared", shared.contains((String) l.get("id")));
            return m;
        }).toList();
    }

    @PostMapping("/sharing/{lenderId}")
    public List<Map<String, Object>> share(@PathVariable UUID lenderId) {
        UUID smeId = Api.smeId();
        if (passports.latest(smeId) == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Generate your passport before sharing it");
        }
        Boolean lenderExists = jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM lenders WHERE id = ?)", Boolean.class, lenderId);
        if (!Boolean.TRUE.equals(lenderExists)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such lender");
        }
        jdbc.update("""
                INSERT INTO shares (sme_id, lender_id) VALUES (?, ?)
                ON CONFLICT (sme_id, lender_id) WHERE revoked_at IS NULL DO NOTHING""", smeId, lenderId);
        audit.record("passport_shared", smeId, "Shared passport with " + lenderName(lenderId));
        return sharing();
    }

    @DeleteMapping("/sharing/{lenderId}")
    public List<Map<String, Object>> revoke(@PathVariable UUID lenderId) {
        int revoked = jdbc.update("UPDATE shares SET revoked_at = now() WHERE sme_id = ? AND lender_id = ? AND revoked_at IS NULL",
                Api.smeId(), lenderId);
        if (revoked > 0) {
            audit.record("share_revoked", Api.smeId(), "Revoked access for " + lenderName(lenderId));
        }
        return sharing();
    }
}

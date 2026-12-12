package com.credbridge.sme;

import com.credbridge.common.Api;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Everything the owner's passport card shows, in one call. Score is the number and band only
 * (never how it was built), and there is no fraud information here by design.
 */
@RestController
@RequestMapping("/api")
public class PassportCardController {
    private final JdbcTemplate jdbc;
    private final ScoreService scores;
    private final ProgressService progress;
    private final PassportService passports;
    private final FinancialsService financials;

    public PassportCardController(JdbcTemplate jdbc, ScoreService scores, ProgressService progress,
                                  PassportService passports, FinancialsService financials) {
        this.jdbc = jdbc;
        this.scores = scores;
        this.progress = progress;
        this.passports = passports;
        this.financials = financials;
    }

    @GetMapping("/financials")
    public Map<String, Object> financials() {
        return financials.summary(Api.smeId());
    }

    @GetMapping("/passport/card")
    public Map<String, Object> card() {
        return build(Api.smeId(), Api.user().userId());
    }

    /** The same card for any business; the admin dossier reuses it. */
    public Map<String, Object> build(UUID smeId, UUID userId) {
        Map<String, Object> out = new LinkedHashMap<>();

        Map<String, Object> sme = jdbc.queryForMap("""
                SELECT business_name, industry, gstin, address, owner_pan, registration_date, years_in_operation,
                       identity_verified_at
                FROM smes WHERE id = ?""", smeId);
        List<String> names = userId == null ? List.of()
                : jdbc.queryForList("SELECT full_name FROM users WHERE id = ?", String.class, userId);

        Map<String, Object> holder = new LinkedHashMap<>();
        holder.put("fullName", names.isEmpty() ? null : names.get(0));
        holder.put("identityVerified", sme.get("identity_verified_at") != null);
        String pan = (String) sme.get("owner_pan");
        holder.put("panMasked", pan == null || pan.length() < 4 ? null : "XXXXXX" + pan.substring(pan.length() - 4));
        out.put("holder", holder);

        Map<String, Object> business = new LinkedHashMap<>();
        business.put("name", sme.get("business_name"));
        business.put("industry", sme.get("industry"));
        business.put("gstin", sme.get("gstin"));
        business.put("address", sme.get("address"));
        Integer years = (Integer) sme.get("years_in_operation");
        Object reg = sme.get("registration_date");
        Integer since = reg != null ? Integer.valueOf(reg.toString().substring(0, 4))
                : years != null ? LocalDate.now().getYear() - years : null;
        business.put("since", since);
        business.put("yearsInOperation", years);
        out.put("business", business);

        ProgressService.Progress p = progress.compute(smeId);
        out.put("progress", p);

        Map<String, Object> score = new LinkedHashMap<>();
        if (p.isComplete()) {
            JsonNode r = scores.compute(smeId);
            boolean excluded = r.path("excluded").asBoolean();
            score.put("excluded", excluded);
            score.put("netScore", excluded ? null : Math.round(r.path("net_score").asDouble()));
            score.put("band", excluded ? null : SmeController.band(r.path("net_score").asDouble()));
        } else {
            score.put("excluded", false);
            score.put("netScore", null);
            score.put("band", null);
        }
        out.put("score", score);

        Map<String, Object> passport = passports.latest(smeId);
        if (passport != null) {
            passport.put("validUntil", jdbc.queryForObject(
                    "SELECT (issued_at + interval '1 year')::date::text FROM passports WHERE id = ?::uuid",
                    String.class, passport.get("id")));
        }
        out.put("passport", passport);

        Map<String, Object> f = financials.summary(smeId);
        Map<String, Object> metrics = new LinkedHashMap<>();
        metrics.put("annualInflow", f.get("annualInflow"));
        metrics.put("avgMonthlyInflow", f.get("avgMonthlyInflow"));
        metrics.put("receivableDays", f.get("receivableDays"));
        metrics.put("topBuyerSharePct", f.get("topBuyerSharePct"));
        metrics.put("gstOnTimePct", f.get("gstOnTimePct"));
        metrics.put("monthsOfData", f.get("monthsOfData"));
        out.put("metrics", metrics);
        return out;
    }
}

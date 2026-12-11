package com.credbridge.sme;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Indicative offers from the seeded lenders (made-up terms, no real lender integration). */
@Service
public class OfferService {
    private final JdbcTemplate jdbc;

    public OfferService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<Map<String, Object>> match(String industry, double netScore) {
        if (netScore < 0) {
            return List.of(); // excluded businesses get no offers
        }
        record Candidate(Map<String, Object> lender, double headroom, long amount) {}
        List<Candidate> ranked = new ArrayList<>();
        for (Map<String, Object> l : lenders()) {
            Number min = (Number) l.get("minScore");
            String pref = (String) l.get("industryPreference");
            boolean meetsScore = min == null || netScore >= min.doubleValue();
            boolean meetsIndustry = pref == null || pref.equals(industry);
            if (!meetsScore || !meetsIndustry) {
                continue;
            }
            double max = ((Number) l.get("maxLoanAmount")).doubleValue();
            long amount = Math.round(Math.min(max, Math.round(netScore / 100 * max * 0.8)));
            ranked.add(new Candidate(l, netScore - (min == null ? 0 : min.doubleValue()), amount));
        }
        double rate = Math.max(9, Math.min(20, Math.round((18 - (netScore - 40) * 0.12) * 10) / 10.0));
        return ranked.stream().sorted(Comparator.comparingDouble(Candidate::headroom).reversed()).limit(3)
                .map(c -> {
                    Map<String, Object> o = new LinkedHashMap<>();
                    o.put("lender", c.lender());
                    o.put("indicativeAmount", c.amount());
                    o.put("interestRate", rate);
                    return o;
                }).toList();
    }

    public List<Map<String, Object>> lenders() {
        return jdbc.queryForList("""
                SELECT id::text AS id, name, lender_type AS "lenderType", min_score::float8 AS "minScore",
                       industry_preference AS "industryPreference", max_loan_amount::float8 AS "maxLoanAmount"
                FROM lenders ORDER BY name""");
    }
}

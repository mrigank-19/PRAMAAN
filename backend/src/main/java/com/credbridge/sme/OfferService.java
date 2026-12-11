package com.credbridge.sme;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Lender matching. Every lender publishes criteria (minimum score, industries, loan size, years in business,
 * monthly revenue, share of flagged checks). We test a business against each criterion, give each lender a
 * match percentage and a plain-language reason per criterion, and rank. Terms are made up; no real lender.
 */
@Service
public class OfferService {
    private static final String LENDER_SQL = """
            SELECT id::text AS id, name, lender_type AS "lenderType", min_score::float8 AS "minScore",
                   industry_preference AS "industryPreference", max_loan_amount::float8 AS "maxLoanAmount",
                   min_loan_amount::float8 AS "minLoanAmount", min_years_in_operation AS "minYears",
                   min_monthly_revenue::float8 AS "minMonthlyRevenue", max_flagged_pct::float8 AS "maxFlaggedPct",
                   base_rate::float8 AS "baseRate", rate_spread::float8 AS "rateSpread",
                   coalesce(array_to_string(industries, ','), '') AS "industryList"
            FROM lenders ORDER BY name""";

    private final JdbcTemplate jdbc;

    public OfferService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Facts about a business that lender criteria are tested against. */
    public record Profile(String industry, double netScore, int yearsInOperation, double monthlyRevenue, double flaggedPct) {}

    public Profile profile(UUID smeId, double netScore) {
        Map<String, Object> sme = jdbc.queryForMap("SELECT industry, coalesce(years_in_operation, 0) AS years FROM smes WHERE id = ?", smeId);
        Double revenue = jdbc.queryForObject("""
                SELECT coalesce(sum(amount) / nullif(count(DISTINCT date_trunc('month', invoice_date)), 0), 0)::float8
                FROM invoices WHERE sme_id = ?""", Double.class, smeId);
        Double flagged = jdbc.queryForObject("""
                SELECT coalesce(100.0 * count(*) FILTER (WHERE status = 'flagged') / nullif(count(*), 0), 0)::float8
                FROM verification_results WHERE sme_id = ?""", Double.class, smeId);
        return new Profile((String) sme.get("industry"), netScore, ((Number) sme.get("years")).intValue(),
                revenue == null ? 0 : revenue, flagged == null ? 0 : flagged);
    }

    /** Top matches only, best first (what the dashboard shows). Excluded businesses get nothing. */
    public List<Map<String, Object>> match(Profile p) {
        return evaluateAll(p).stream().filter(m -> Boolean.TRUE.equals(m.get("eligible"))).limit(3).toList();
    }

    /** Every lender with a verdict, best first, so a business can see why it does or doesn't fit. */
    public List<Map<String, Object>> evaluateAll(Profile p) {
        if (p.netScore() < 0) {
            return List.of();
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> l : lenders()) {
            out.add(evaluate(l, p));
        }
        out.sort(Comparator.comparing((Map<String, Object> m) -> !(Boolean) m.get("eligible"))
                .thenComparing((Map<String, Object> m) -> -((Number) m.get("matchPercent")).intValue()));
        return out;
    }

    public double rate(Map<String, Object> lender, double netScore) {
        double r = num(lender, "baseRate") + num(lender, "rateSpread") * Math.max(0, 100 - netScore) / 10.0;
        return Math.max(8, Math.min(24, Math.round(r * 10) / 10.0));
    }

    public Map<String, Object> lender(UUID id) {
        return lenders().stream().filter(l -> l.get("id").equals(id.toString())).findFirst().orElse(null);
    }

    private Map<String, Object> evaluate(Map<String, Object> l, Profile p) {
        List<Map<String, Object>> checks = new ArrayList<>();
        double minScore = num(l, "minScore");
        add(checks, "Score", p.netScore() >= minScore,
                "Your score " + fmt(p.netScore()) + (p.netScore() >= minScore ? " meets" : " is below") + " their minimum of " + fmt(minScore));

        String list = (String) l.get("industryList");
        boolean specialist = !list.isEmpty();
        boolean industryOk = !specialist || List.of(list.split(",")).contains(p.industry());
        add(checks, "Industry", industryOk, specialist
                ? (industryOk ? "They lend to " + p.industry() : "They only lend to " + list.replace(",", " and "))
                : "They lend across industries");

        add(checks, "Time in business", p.yearsInOperation() >= (int) num(l, "minYears"),
                p.yearsInOperation() + " years in operation vs " + (int) num(l, "minYears") + " needed");
        add(checks, "Monthly revenue", p.monthlyRevenue() >= num(l, "minMonthlyRevenue"),
                "About ₹" + String.format("%,.0f", p.monthlyRevenue()) + " a month vs ₹"
                        + String.format("%,.0f", num(l, "minMonthlyRevenue")) + " needed");
        add(checks, "Verification flags", p.flaggedPct() <= num(l, "maxFlaggedPct"),
                fmt(p.flaggedPct()) + "% of checks flagged vs " + fmt(num(l, "maxFlaggedPct")) + "% allowed");

        double max = num(l, "maxLoanAmount");
        long amount = Math.round(Math.min(max, Math.round(p.netScore() / 100 * max * 0.8)));
        boolean sizeOk = amount >= num(l, "minLoanAmount");
        add(checks, "Loan size", sizeOk, sizeOk
                ? "Up to ₹" + String.format("%,d", amount) + " fits their ₹" + String.format("%,.0f", num(l, "minLoanAmount"))
                        + " to ₹" + String.format("%,.0f", max) + " range"
                : "Your indicative ₹" + String.format("%,d", amount) + " is under their minimum ticket of ₹"
                        + String.format("%,.0f", num(l, "minLoanAmount")));

        long passed = checks.stream().filter(c -> (Boolean) c.get("met")).count();
        boolean eligible = passed == checks.size();
        int percent;
        if (eligible) {
            double headroom = Math.min(20, (p.netScore() - minScore) * 0.5);
            percent = (int) Math.min(100, Math.round(70 + headroom + (specialist ? 10 : 0)));
        } else {
            percent = (int) Math.round(69.0 * passed / checks.size());
        }
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("lender", Map.of("id", l.get("id"), "name", l.get("name"), "lenderType", l.get("lenderType")));
        o.put("eligible", eligible);
        o.put("matchPercent", percent);
        o.put("indicativeAmount", eligible ? amount : 0);
        o.put("interestRate", rate(l, p.netScore()));
        o.put("reasons", checks);
        return o;
    }

    private static void add(List<Map<String, Object>> checks, String name, boolean met, String text) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("criterion", name);
        c.put("met", met);
        c.put("text", text);
        checks.add(c);
    }

    private static double num(Map<String, Object> m, String k) {
        Object v = m.get(k);
        return v == null ? 0 : ((Number) v).doubleValue();
    }

    private static String fmt(double d) {
        return d == Math.rint(d) ? String.valueOf((long) d) : String.format("%.1f", d);
    }

    public List<Map<String, Object>> lenders() {
        return jdbc.queryForList(LENDER_SQL);
    }
}

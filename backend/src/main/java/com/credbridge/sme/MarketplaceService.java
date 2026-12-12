package com.credbridge.sme;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * The loan marketplace. Each (made-up) lender offers two products. For every lender the business fits,
 * we size each product from the business's real, bank-verified cash flow so the EMI stays affordable.
 * These are indicative terms only: the lender makes the real decision on its own systems.
 */
@Service
public class MarketplaceService {
    /** Share of average monthly inflow that an EMI may take up. */
    static final double AFFORDABLE_SHARE = 0.35;

    public record Product(String key, String type, String name, int tenureMonths, double rateAdj, double feePct,
                          String rateType, String collateral) {}

    public static final Map<String, String> TYPE_LABELS = Map.of(
            "working_capital", "Working Capital",
            "term_loan", "Term Loan",
            "invoice_discounting", "Invoice Discounting",
            "equipment_finance", "Equipment Finance");

    private static Product wc(String name, int months, double adj, double fee, String rateType) {
        return new Product("working_capital", "working_capital", name, months, adj, fee, rateType, "NIL (Passport secured)");
    }

    private static Product tl(String name, int months, double adj, double fee) {
        return new Product("term_loan", "term_loan", name, months, adj, fee, "Fixed", "NIL (Passport secured)");
    }

    private static Product inv(String name, int months, double adj, double fee) {
        return new Product("invoice_discounting", "invoice_discounting", name, months, adj, fee, "Variable", "None (invoice-backed)");
    }

    private static Product eq(String name, int months, double adj, double fee) {
        return new Product("equipment_finance", "equipment_finance", name, months, adj, fee, "Fixed", "Hypothecation of equipment");
    }

    /** Two products per lender (all names and terms are synthetic). */
    static final Map<String, List<Product>> PRODUCTS = Map.of(
            "Northbridge Bank", List.of(wc("Working Capital Term Loan", 24, 0.0, 0.75, "Fixed"), tl("Business Term Loan", 36, 0.4, 1.0)),
            "Capital Trust Bank", List.of(tl("Growth Term Loan", 36, 0.0, 1.0), eq("Machinery Finance", 36, -0.3, 0.8)),
            "Anchor Commercial Bank", List.of(wc("Cash Credit Line", 12, 0.2, 0.5, "Variable"), tl("MSME Term Loan", 24, 0.0, 0.9)),
            "Vertex NBFC", List.of(inv("Receivables Financing", 3, -0.4, 0.8), wc("Flexible Working Capital", 18, 0.3, 1.0, "Variable")),
            "Swift Finance NBFC", List.of(wc("Quick Working Capital", 12, 0.0, 1.25, "Fixed"), eq("Equipment Loan", 24, -0.2, 1.0)),
            "Horizon Credit NBFC", List.of(inv("Invoice Discounting", 6, -0.5, 0.9), tl("Starter Term Loan", 18, 0.5, 1.5)));

    static final List<Product> DEFAULT_PRODUCTS = List.of(wc("Working Capital Loan", 12, 0.0, 1.0, "Fixed"), tl("Term Loan", 24, 0.3, 1.0));

    private final JdbcTemplate jdbc;
    private final OfferService offers;
    private final ScoreService scores;
    private final ProgressService progress;
    private final FinancialsService financials;

    public MarketplaceService(JdbcTemplate jdbc, OfferService offers, ScoreService scores, ProgressService progress,
                              FinancialsService financials) {
        this.jdbc = jdbc;
        this.offers = offers;
        this.scores = scores;
        this.progress = progress;
        this.financials = financials;
    }

    public static List<Product> productsFor(String lenderName) {
        return PRODUCTS.getOrDefault(lenderName, DEFAULT_PRODUCTS);
    }

    public static Product product(String lenderName, String key) {
        return productsFor(lenderName).stream().filter(p -> p.key().equals(key)).findFirst().orElse(null);
    }

    public static double emi(double principal, double annualRatePct, int months) {
        double r = annualRatePct / 12 / 100;
        if (r == 0) return principal / months;
        double f = Math.pow(1 + r, months);
        return principal * r * f / (f - 1);
    }

    public Map<String, Object> view(UUID smeId) {
        Map<String, Object> out = new LinkedHashMap<>();
        ProgressService.Progress p = progress.compute(smeId);
        out.put("progress", p);
        out.put("applications", jdbc.queryForList("""
                SELECT l.lender_id::text AS "lenderId", ln.name AS "lenderName", l.product AS "product", l.status AS "status",
                       l.amount_requested::float8 AS "amount", l.applied_at::text AS "appliedAt"
                FROM loans l JOIN lenders ln ON ln.id = l.lender_id WHERE l.sme_id = ? ORDER BY l.applied_at DESC""", smeId));
        out.put("hasPassport", !jdbc.queryForList("SELECT 1 FROM passports WHERE sme_id = ? LIMIT 1", smeId).isEmpty());
        if (!p.isComplete()) {
            out.put("status", "incomplete");
            out.put("offers", List.of());
            out.put("otherLenders", List.of());
            return out;
        }
        JsonNode score = scores.compute(smeId);
        if (score.path("excluded").asBoolean()) {
            out.put("status", "on_hold");
            out.put("offers", List.of());
            out.put("otherLenders", List.of());
            return out;
        }
        double net = score.path("net_score").asDouble();
        Map<String, Object> f = financials.summary(smeId);
        double monthlyInflow = f.get("avgMonthlyInflow") == null ? 0 : ((Number) f.get("avgMonthlyInflow")).doubleValue();
        Double invoicedMonthly = jdbc.queryForObject("""
                SELECT coalesce(sum(amount) / nullif(count(DISTINCT date_trunc('month', invoice_date)), 0), 0)::float8
                FROM invoices WHERE sme_id = ?""", Double.class, smeId);

        List<Map<String, Object>> evaluated = offers.evaluateAll(offers.profile(smeId, net));
        List<Map<String, Object>> list = new ArrayList<>();
        List<Map<String, Object>> others = new ArrayList<>();
        for (Map<String, Object> e : evaluated) {
            @SuppressWarnings("unchecked")
            Map<String, Object> lenderRef = (Map<String, Object>) e.get("lender");
            if (!Boolean.TRUE.equals(e.get("eligible"))) {
                others.add(e);
                continue;
            }
            Map<String, Object> lender = offers.lender(UUID.fromString((String) lenderRef.get("id")));
            double lenderRate = offers.rate(lender, net);
            double max = ((Number) lender.get("maxLoanAmount")).doubleValue();
            double min = lender.get("minLoanAmount") == null ? 0 : ((Number) lender.get("minLoanAmount")).doubleValue();
            double indicative = ((Number) e.get("indicativeAmount")).doubleValue();
            for (Product prod : productsFor((String) lender.get("name"))) {
                double rate = Math.max(8, Math.min(24, Math.round((lenderRate + prod.rateAdj()) * 10) / 10.0));
                double amount;
                if (prod.type().equals("invoice_discounting")) {
                    amount = Math.min(indicative, (invoicedMonthly == null ? 0 : invoicedMonthly) * 1.5);
                } else {
                    double affordable = AFFORDABLE_SHARE * monthlyInflow;
                    double r = rate / 12 / 100;
                    double f2 = Math.pow(1 + r, prod.tenureMonths());
                    double maxPrincipal = affordable * (f2 - 1) / (r * f2);
                    double share = switch (prod.type()) {
                        case "working_capital" -> 0.7;
                        case "equipment_finance" -> 0.8;
                        default -> 1.0;
                    };
                    amount = Math.min(indicative * share, maxPrincipal);
                }
                amount = Math.min(max, roundAmount(amount));
                if (amount < Math.max(min, 10_000)) continue;
                Map<String, Object> o = new LinkedHashMap<>();
                o.put("id", lenderRef.get("id") + ":" + prod.key());
                o.put("lender", lenderRef);
                o.put("product", prod.key());
                o.put("type", prod.type());
                o.put("typeLabel", TYPE_LABELS.get(prod.type()));
                o.put("name", prod.name());
                o.put("amount", amount);
                o.put("interestRate", rate);
                o.put("rateType", prod.rateType());
                o.put("tenureMonths", prod.tenureMonths());
                boolean bullet = prod.type().equals("invoice_discounting");
                o.put("monthlyEmi", bullet ? null : Math.round(emi(amount, rate, prod.tenureMonths())));
                o.put("repayment", bullet ? "Repaid when your buyers pay the invoices" : "Equal monthly instalments");
                o.put("processingFeePct", prod.feePct());
                o.put("processingFee", Math.round(amount * prod.feePct() / 100));
                o.put("collateral", prod.collateral());
                o.put("matchPercent", e.get("matchPercent"));
                o.put("criteria", smeCriteria(e.get("reasons"), false));
                list.add(o);
            }
        }
        list.sort(Comparator.comparing((Map<String, Object> m) -> -((Number) m.get("matchPercent")).intValue())
                .thenComparing(m -> ((Number) m.get("interestRate")).doubleValue()));
        // Labels: the top offer is the best fit; other offers at 85%+ are strong matches.
        for (int i = 0; i < list.size(); i++) {
            int pct = ((Number) list.get(i).get("matchPercent")).intValue();
            list.get(i).put("label", i == 0 ? "Best fit" : pct >= 85 ? "Strong match" : "Good match");
        }
        out.put("status", "ready");
        out.put("offers", list);
        List<Map<String, Object>> slim = new ArrayList<>();
        for (Map<String, Object> e : others) {
            Map<String, Object> s = new LinkedHashMap<>();
            s.put("lender", e.get("lender"));
            s.put("matchPercent", e.get("matchPercent"));
            s.put("criteria", smeCriteria(e.get("reasons"), true));
            slim.add(s);
        }
        out.put("otherLenders", slim);
        return out;
    }

    /**
     * The owner-facing version of a lender's criteria. Verification-flag counts stay admin-only, the score is
     * rounded like on the passport, and the old indicative loan size is left out of offers (the offer shows its own amount).
     */
    @SuppressWarnings("unchecked")
    static List<Map<String, Object>> smeCriteria(Object reasons, boolean keepLoanSize) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (!(reasons instanceof List<?> list)) return out;
        for (Object r : list) {
            Map<String, Object> c = new LinkedHashMap<>((Map<String, Object>) r);
            String name = String.valueOf(c.get("criterion"));
            if (name.equals("Verification flags")) {
                // Never show flag counts to owners. If it is the blocker, say so neutrally.
                if (Boolean.TRUE.equals(c.get("met")) || !keepLoanSize) continue;
                c.put("text", "Some of your records need another check before they can consider you");
            }
            if (name.equals("Loan size") && !keepLoanSize) continue;
            if (name.equals("Score")) {
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("^Your score (\\d+(?:\\.\\d+)?)").matcher(String.valueOf(c.get("text")));
                if (m.find()) c.put("text", "Your score " + Math.round(Double.parseDouble(m.group(1))) + String.valueOf(c.get("text")).substring(m.end()));
            }
            out.add(c);
        }
        return out;
    }

    private static double roundAmount(double a) {
        double step = a >= 1_000_000 ? 50_000 : a >= 100_000 ? 10_000 : 1_000;
        return Math.floor(a / step) * step;
    }
}

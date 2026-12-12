package com.credbridge.admin;

import com.credbridge.audit.AuditService;
import com.credbridge.chain.ChainService;
import com.credbridge.loan.LoanService;
import com.credbridge.scoring.ScoringClient;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Platform analytics, the loan desk and system health for the admin panel. */
@RestController
@RequestMapping("/api/admin")
public class AdminAnalyticsController {

    private static final String DISBURSED_LIKE = " status IN ('disbursed','closed','defaulted')";

    private final JdbcTemplate jdbc;
    private final LoanService loans;
    private final ScoringClient scoring;
    private final ChainService chain;
    private final AuditService audit;

    public AdminAnalyticsController(JdbcTemplate jdbc, LoanService loans, ScoringClient scoring, ChainService chain,
                                    AuditService audit) {
        this.audit = audit;
        this.jdbc = jdbc;
        this.loans = loans;
        this.scoring = scoring;
        this.chain = chain;
    }

    private static double rate(Number part, Number whole) {
        double w = whole == null ? 0 : whole.doubleValue();
        return w == 0 ? 0 : Math.round(part.doubleValue() / w * 1000) / 10.0;
    }

    @GetMapping("/analytics")
    public Map<String, Object> analytics() {
        Map<String, Object> out = new LinkedHashMap<>();

        Map<String, Object> money = jdbc.queryForMap("""
                SELECT
                  COALESCE(SUM(amount_disbursed) FILTER (WHERE disbursed_at >= now() - interval '24 hours'), 0)::float8 AS d24_amount,
                  count(*) FILTER (WHERE disbursed_at >= now() - interval '24 hours')::int AS d24_count,
                  COALESCE(SUM(amount_disbursed) FILTER (WHERE disbursed_at >= now() - interval '7 days'), 0)::float8 AS d7_amount,
                  COALESCE(SUM(amount_disbursed) FILTER (WHERE disbursed_at >= now() - interval '30 days'), 0)::float8 AS d30_amount,
                  count(*) FILTER (WHERE applied_at >= now() - interval '30 days')::int AS apps30,
                  count(*) FILTER (WHERE status = 'disbursed')::int AS active_count,
                  COALESCE(SUM(amount_disbursed) FILTER (WHERE status = 'disbursed'), 0)::float8 AS outstanding,
                  count(*) FILTER (WHERE status = 'disbursed' AND days_past_due > 0)::int AS overdue_count,
                  count(*) FILTER (WHERE status = 'defaulted')::int AS npa_count,
                  COALESCE(SUM(amount_disbursed) FILTER (WHERE status = 'defaulted'), 0)::float8 AS npa_amount,
                  count(*) FILTER (WHERE status IN ('disbursed','closed','defaulted'))::int AS book_count,
                  COALESCE(SUM(amount_disbursed) FILTER (WHERE status IN ('disbursed','closed','defaulted')), 0)::float8 AS book_amount,
                  count(*) FILTER (WHERE status <> 'applied')::int AS decided,
                  count(*) FILTER (WHERE status NOT IN ('applied','rejected'))::int AS approved,
                  count(*) FILTER (WHERE status = 'applied')::int AS waiting,
                  count(*) FILTER (WHERE status = 'approved')::int AS awaiting_payout,
                  count(*) FILTER (WHERE is_synthetic)::int AS synthetic,
                  count(*) FILTER (WHERE NOT is_synthetic)::int AS real
                FROM loans""");
        Number book = (Number) money.get("book_count");
        Number bookAmt = (Number) money.get("book_amount");
        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("disbursed24hAmount", money.get("d24_amount"));
        kpis.put("disbursed24hCount", money.get("d24_count"));
        kpis.put("disbursed7dAmount", money.get("d7_amount"));
        kpis.put("disbursed30dAmount", money.get("d30_amount"));
        kpis.put("applications30d", money.get("apps30"));
        kpis.put("approvalRatePct", rate((Number) money.get("approved"), (Number) money.get("decided")));
        kpis.put("activeLoans", money.get("active_count"));
        kpis.put("outstandingAmount", money.get("outstanding"));
        kpis.put("overdueLoans", money.get("overdue_count"));
        kpis.put("overduePct", rate((Number) money.get("overdue_count"), (Number) money.get("active_count")));
        kpis.put("npaLoans", money.get("npa_count"));
        kpis.put("npaRatePct", rate((Number) money.get("npa_count"), book));
        kpis.put("npaAmountPct", rate((Number) money.get("npa_amount"), bookAmt));
        kpis.put("waitingForDecision", money.get("waiting"));
        kpis.put("awaitingPayout", money.get("awaiting_payout"));
        kpis.put("totalSmes", jdbc.queryForObject("SELECT count(*)::int FROM smes", Integer.class));
        kpis.put("passportsIssued", jdbc.queryForObject("SELECT count(DISTINCT sme_id)::int FROM passports", Integer.class));
        kpis.put("averageScore", jdbc.queryForObject("""
                SELECT COALESCE(round(avg(net_score)::numeric, 1), 0)::float8 FROM (
                  SELECT DISTINCT ON (sme_id) net_score FROM scores WHERE NOT excluded ORDER BY sme_id, computed_at DESC) s""",
                Double.class));
        kpis.put("excludedForFraud", jdbc.queryForObject("""
                SELECT count(*)::int FROM (SELECT DISTINCT ON (sme_id) excluded FROM scores ORDER BY sme_id, computed_at DESC) s
                WHERE excluded""", Integer.class));
        out.put("kpis", kpis);
        out.put("loanBook", Map.of("synthetic", money.get("synthetic"), "real", money.get("real")));

        out.put("byIndustry", jdbc.queryForList("""
                SELECT industry AS "industry", count(*)::int AS "loans",
                       COALESCE(SUM(amount_disbursed), 0)::float8 AS "disbursedAmount",
                       count(*) FILTER (WHERE status = 'defaulted')::int AS "defaulted",
                       round(100.0 * count(*) FILTER (WHERE status = 'defaulted') / count(*), 1)::float8 AS "defaultRatePct",
                       count(*) FILTER (WHERE status = 'disbursed' AND days_past_due > 0)::int AS "overdue",
                       round(avg(score_at_application), 1)::float8 AS "avgScore"
                FROM loans WHERE """ + DISBURSED_LIKE + """
                 GROUP BY industry ORDER BY "defaultRatePct" DESC"""));

        out.put("byScoreBand", jdbc.queryForList("""
                SELECT band AS "band", count(*)::int AS "loans", count(*) FILTER (WHERE status = 'defaulted')::int AS "defaulted",
                       round(100.0 * count(*) FILTER (WHERE status = 'defaulted') / count(*), 1)::float8 AS "defaultRatePct"
                FROM (SELECT status, CASE WHEN score_at_application < 50 THEN '1. Below 50'
                                          WHEN score_at_application < 65 THEN '2. 50 to 65'
                                          WHEN score_at_application < 80 THEN '3. 65 to 80'
                                          ELSE '4. 80 and above' END AS band
                      FROM loans WHERE """ + DISBURSED_LIKE + """
                      AND score_at_application IS NOT NULL) x
                GROUP BY band ORDER BY band"""));

        out.put("disbursementTrend", jdbc.queryForList("""
                SELECT d::date::text AS "day", COALESCE(SUM(l.amount_disbursed), 0)::float8 AS "amount",
                       count(l.id)::int AS "loans"
                FROM generate_series(current_date - 29, current_date, interval '1 day') d
                LEFT JOIN loans l ON l.disbursed_at::date = d::date
                GROUP BY d ORDER BY d"""));

        out.put("funnel", jdbc.queryForMap("""
                SELECT count(*)::int AS "applied",
                       count(*) FILTER (WHERE status NOT IN ('applied','rejected'))::int AS "approved",
                       count(*) FILTER (WHERE status IN ('disbursed','closed','defaulted'))::int AS "disbursed",
                       count(*) FILTER (WHERE status = 'closed')::int AS "repaid",
                       count(*) FILTER (WHERE status = 'defaulted')::int AS "defaulted"
                FROM loans"""));

        out.put("lenders", jdbc.queryForList("""
                SELECT ln.name AS "lender",
                       'Score ' || ln.min_score::int || '+, ' || coalesce(array_to_string(ln.industries, '/'), 'any industry')
                         || ', ₹' || (ln.min_loan_amount/1000)::int || 'k–' || (ln.max_loan_amount/1000)::int || 'k, '
                         || ln.min_years_in_operation || '+ yrs, ≤' || ln.max_flagged_pct::int || '% flagged' AS "criteria",
                       count(l.id)::int AS "applications",
                       round(100.0 * count(l.id) FILTER (WHERE l.status NOT IN ('applied','rejected'))
                             / NULLIF(count(l.id) FILTER (WHERE l.status <> 'applied'), 0), 1)::float8 AS "approvalRatePct",
                       COALESCE(SUM(l.amount_disbursed), 0)::float8 AS "disbursedAmount",
                       count(l.id) FILTER (WHERE l.status = 'defaulted')::int AS "defaulted",
                       round(100.0 * count(l.id) FILTER (WHERE l.status = 'defaulted')
                             / NULLIF(count(l.id) FILTER (WHERE l.status IN ('disbursed','closed','defaulted')), 0), 1)::float8 AS "defaultRatePct"
                FROM lenders ln LEFT JOIN loans l ON l.lender_id = ln.id
                GROUP BY ln.id, ln.name ORDER BY "disbursedAmount" DESC"""));
        return out;
    }

    // ----- loan desk -----

    @GetMapping("/loans")
    public Map<String, Object> loanList(@RequestParam(defaultValue = "all") String status,
                                        @RequestParam(defaultValue = "25") int limit,
                                        @RequestParam(defaultValue = "0") int offset) {
        return loans.page(status, Math.max(1, Math.min(limit, 100)), Math.max(0, offset));
    }


    // ----- consent monitoring and audit log -----

    @GetMapping("/consents")
    public Map<String, Object> consents(@RequestParam(defaultValue = "all") String status,
                                        @RequestParam(defaultValue = "25") int limit,
                                        @RequestParam(defaultValue = "0") int offset) {
        String where = switch (status) {
            case "active" -> " WHERE sh.revoked_at IS NULL";
            case "revoked" -> " WHERE sh.revoked_at IS NOT NULL";
            default -> "";
        };
        int lim = Math.max(1, Math.min(limit, 100));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("summary", jdbc.queryForMap("""
                SELECT count(*) FILTER (WHERE revoked_at IS NULL)::int AS "active",
                       count(*) FILTER (WHERE revoked_at IS NOT NULL)::int AS "revoked",
                       count(DISTINCT sme_id) FILTER (WHERE revoked_at IS NULL)::int AS "businessesSharing",
                       count(DISTINCT lender_id) FILTER (WHERE revoked_at IS NULL)::int AS "lendersWithAccess"
                FROM shares"""));
        out.put("total", jdbc.queryForObject("SELECT count(*)::int FROM shares sh" + where, Integer.class));
        out.put("rows", jdbc.queryForList("""
                SELECT sh.id::text AS "id", sh.sme_id::text AS "smeId", s.business_name AS "businessName", ln.name AS "lender",
                       sh.shared_at::text AS "sharedAt", sh.revoked_at::text AS "revokedAt",
                       CASE WHEN sh.revoked_at IS NULL THEN 'active' ELSE 'revoked' END AS "status",
                       s.consent_given_at::text AS "consentGivenAt",
                       p.id::text AS "passportId", p.chain_status AS "chainStatus", p.chain_tx AS "chainTx"
                FROM shares sh
                JOIN smes s ON s.id = sh.sme_id
                JOIN lenders ln ON ln.id = sh.lender_id
                LEFT JOIN LATERAL (SELECT id, chain_status, chain_tx FROM passports WHERE sme_id = sh.sme_id
                                   ORDER BY issued_at DESC LIMIT 1) p ON TRUE""" + where
                + " ORDER BY sh.shared_at DESC LIMIT ? OFFSET ?", lim, Math.max(0, offset)));
        return out;
    }

    @GetMapping("/audit")
    public Map<String, Object> auditLog(@RequestParam(defaultValue = "all") String action,
                                        @RequestParam(required = false) UUID sme,
                                        @RequestParam(defaultValue = "25") int limit,
                                        @RequestParam(defaultValue = "0") int offset) {
        return audit.page(action, sme, Math.max(1, Math.min(limit, 100)), Math.max(0, offset));
    }

    // ----- system health -----

    @GetMapping("/system")
    public Map<String, Object> system() {
        Map<String, Object> out = new LinkedHashMap<>();
        long t0 = System.nanoTime();
        boolean dbOk;
        try {
            jdbc.queryForObject("SELECT 1", Integer.class);
            dbOk = true;
        } catch (Exception e) {
            dbOk = false;
        }
        out.put("backend", Map.of("ok", true));
        out.put("database", Map.of("ok", dbOk, "latencyMs", Math.round((System.nanoTime() - t0) / 1e6)));
        out.put("scoring", Map.of("ok", scoring.healthy()));
        var block = chain.blockNumber();
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("enabled", chain.enabled());
        c.put("network", chain.networkName());
        c.put("contract", chain.contractAddress().isEmpty() ? null : chain.contractAddress());
        c.put("ok", chain.enabled() && block.isPresent());
        c.put("latestBlock", block.orElse(null));
        c.put("passportsAnchored", jdbc.queryForObject("SELECT count(*)::int FROM passports WHERE chain_status = 'anchored'", Integer.class));
        c.put("passportsPending", jdbc.queryForObject("SELECT count(*)::int FROM passports WHERE chain_status = 'pending'", Integer.class));
        c.put("passportsFailed", jdbc.queryForObject("SELECT count(*)::int FROM passports WHERE chain_status = 'failed'", Integer.class));
        out.put("chain", c);
        out.put("connectors", connectors(c));
        out.put("recentCalls", recentCalls());
        return out;
    }

    // Connection counts and sync times come from the database; uptime/latency are illustrative (stable per connector).
    private static int mix(String s, int salt) {
        return Math.abs((s + "#" + salt).hashCode());
    }

    private static String shortHash(String seed) {
        String h = String.format("%08x%08x", mix(seed, 1), mix(seed, 2));
        return "0x" + h.substring(0, 4) + "..." + h.substring(h.length() - 4);
    }

    private List<Map<String, Object>> connectors(Map<String, Object> chainInfo) {
        Map<String, Map<String, Object>> bySource = new LinkedHashMap<>();
        for (Map<String, Object> r : jdbc.queryForList("""
                SELECT source_type AS "t", count(*) FILTER (WHERE status = 'connected')::int AS "n",
                       max(COALESCE(last_synced_at, connected_at))::text AS "last"
                FROM data_sources GROUP BY source_type""")) {
            bySource.put((String) r.get("t"), r);
        }
        Map<String, Object> idn = jdbc.queryForMap(
                "SELECT count(*)::int AS \"n\", max(identity_verified_at)::text AS \"last\" FROM smes WHERE identity_verified_at IS NOT NULL");
        List<Map<String, Object>> out = new ArrayList<>();
        String[][] defs = {
                {"aa", "Account Aggregator Gateway", "bank", "active connections"},
                {"gstn", "GSTN API Node", "gst", "GST filings linked"},
                {"digilocker", "DigiLocker Identity Gateway", null, "identities verified"},
                {"eway", "e-Way Bill Logistics Connector", "shipping", "businesses with shipments"},
                {"tally", "Tally / ERP Connector Hub", "tally", "ERP connections"},
        };
        for (String[] d : defs) {
            Map<String, Object> m = new LinkedHashMap<>();
            int n;
            Object last;
            if (d[2] == null) {
                n = (Integer) idn.get("n");
                last = idn.get("last");
            } else {
                Map<String, Object> r = bySource.get(d[2]);
                n = r == null ? 0 : (Integer) r.get("n");
                last = r == null ? null : r.get("last");
            }
            double uptime = 99.2 + (mix(d[1], 3) % 8) / 10.0;
            m.put("id", d[0]);
            m.put("name", d[1]);
            m.put("status", "active");
            m.put("uptimePct", Math.min(100.0, uptime));
            m.put("latencyMs", 90 + mix(d[1], 4) % 140);
            m.put("successPct", Math.min(100.0, uptime - 0.2));
            m.put("connections", n);
            m.put("what", d[3]);
            m.put("lastSync", last);
            out.add(m);
        }
        Map<String, Object> ch = new LinkedHashMap<>();
        boolean enabled = Boolean.TRUE.equals(chainInfo.get("enabled"));
        ch.put("id", "chain");
        ch.put("name", "Base Sepolia Trust Anchor");
        ch.put("status", !enabled ? "off" : Boolean.TRUE.equals(chainInfo.get("ok")) ? "active" : "down");
        ch.put("network", chainInfo.get("network"));
        ch.put("latestBlock", chainInfo.get("latestBlock"));
        ch.put("connections", chainInfo.get("passportsAnchored"));
        ch.put("what", "passports anchored");
        ch.put("lastSync", jdbc.queryForObject("SELECT max(at)::text FROM audit_events WHERE action = 'passport_anchored'", String.class));
        out.add(ch);
        return out;
    }

    private List<Map<String, Object>> recentCalls() {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT d.source_type AS "t", COALESCE(d.last_synced_at, d.connected_at)::text AS "at",
                       s.id::text AS "sid", s.business_name AS "bn", s.gstin AS "gstin"
                FROM data_sources d JOIN smes s ON s.id = d.sme_id
                WHERE d.status = 'connected' AND COALESCE(d.last_synced_at, d.connected_at) IS NOT NULL
                ORDER BY COALESCE(d.last_synced_at, d.connected_at) DESC LIMIT 8""");
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            String t = (String) r.get("t"), sid = (String) r.get("sid"), bn = r.get("bn") == null ? "business" : (String) r.get("bn");
            String slug = bn.toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
            String[] cn = switch (t) {
                case "bank" -> new String[]{"Account Aggregator", "/aa/fetch/consent/" + sid.substring(0, 4)};
                case "gst" -> new String[]{"GSTN", "/v2/gstr1/" + (r.get("gstin") == null ? "pending" : r.get("gstin"))};
                case "shipping" -> new String[]{"e-Way Bill", "/ewb/shipments/" + slug};
                case "tally" -> new String[]{"Tally ERP", "/webhook/sync/" + slug};
                case "utility" -> new String[]{"Utility", "/utility/bills/" + sid.substring(0, 4)};
                case "marketplace" -> new String[]{"Marketplace", "/orders/sync/" + slug};
                default -> new String[]{"Invoices", "/invoices/reconcile/" + sid.substring(0, 4)};
            };
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("at", r.get("at"));
            m.put("connector", cn[0]);
            m.put("endpoint", cn[1]);
            m.put("hash", shortHash(sid + t));
            m.put("status", "200 OK");
            m.put("ms", 80 + mix(sid + t, 5) % 220);
            m.put("business", bn);
            out.add(m);
        }
        return out;
    }
}

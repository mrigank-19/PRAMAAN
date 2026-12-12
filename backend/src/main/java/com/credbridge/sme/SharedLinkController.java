package com.credbridge.sme;

import com.credbridge.audit.AuditService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Public: what someone with a share link may see. Only the fields the owner picked are returned.
 * Never any score reasoning, flags or buyer names.
 */
@RestController
public class SharedLinkController {
    private final JdbcTemplate jdbc;
    private final PassportService passports;
    private final FinancialsService financials;
    private final AuditService audit;

    public SharedLinkController(JdbcTemplate jdbc, PassportService passports, FinancialsService financials, AuditService audit) {
        this.jdbc = jdbc;
        this.passports = passports;
        this.financials = financials;
        this.audit = audit;
    }

    @GetMapping("/api/shared/{token}")
    public Map<String, Object> view(@PathVariable String token) {
        if (token == null || token.length() > 64) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This link doesn't exist");
        }
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT id, sme_id, fields, expires_at::text AS expires_at, revoked_at, expires_at < now() AS expired
                FROM share_links WHERE token = ?""", token);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This link doesn't exist");
        }
        Map<String, Object> link = rows.get(0);
        if (link.get("revoked_at") != null) {
            throw new ResponseStatusException(HttpStatus.GONE, "The business turned this link off");
        }
        if (Boolean.TRUE.equals(link.get("expired"))) {
            throw new ResponseStatusException(HttpStatus.GONE, "This link has expired");
        }
        UUID smeId = (UUID) link.get("sme_id");
        Map<String, Object> passport = passports.latest(smeId);
        if (passport == null) {
            throw new ResponseStatusException(HttpStatus.GONE, "This passport is no longer available");
        }
        jdbc.update("UPDATE share_links SET views = views + 1 WHERE id = ?", link.get("id"));
        audit.record("system", null, smeId, "share_link_viewed", "Someone opened your share link");

        List<String> fields = ConsentService.keys((String) link.get("fields"));
        Map<String, Object> sme = jdbc.queryForMap("SELECT business_name, industry, address, gstin, years_in_operation FROM smes WHERE id = ?", smeId);
        Map<String, Object> out = new LinkedHashMap<>();
        Map<String, Object> business = new LinkedHashMap<>();
        business.put("name", sme.get("business_name"));
        business.put("industry", sme.get("industry"));
        business.put("address", sme.get("address"));
        business.put("yearsInOperation", sme.get("years_in_operation"));
        String gstin = (String) sme.get("gstin");
        business.put("gstin", fields.contains("gst") ? gstin : gstin == null || gstin.length() < 4 ? null : "XXXXXXXXXXX" + gstin.substring(gstin.length() - 4));
        out.put("business", business);

        Map<String, Object> p = new LinkedHashMap<>();
        p.put("id", passport.get("id"));
        p.put("issuedAt", passport.get("issuedAt"));
        p.put("chainStatus", passport.get("chainStatus"));
        out.put("passport", p);
        out.put("fields", fields);
        out.put("fieldsLabel", ConsentService.label((String) link.get("fields")));
        out.put("expiresAt", link.get("expires_at"));

        Map<String, Object> data = new LinkedHashMap<>();
        if (fields.contains("score")) {
            double net = ((Number) passport.get("netScore")).doubleValue();
            data.put("score", Map.of("netScore", Math.round(net), "band", SmeController.band(net)));
        }
        Map<String, Object> f = fields.stream().anyMatch(k -> List.of("cashflow", "gst", "invoices", "buyers").contains(k))
                ? financials.summary(smeId) : Map.of();
        if (fields.contains("cashflow")) {
            Map<String, Object> c = new LinkedHashMap<>();
            for (String k : List.of("avgMonthlyInflow", "annualInflow", "avgMonthlyOutflow", "netCashFlow", "inflowChangePct", "monthsOfData")) {
                c.put(k, f.get(k));
            }
            data.put("cashflow", c);
        }
        if (fields.contains("gst")) {
            data.put("gst", Map.of("filings", f.getOrDefault("gstFilings", 0), "onTimePct", f.get("gstOnTimePct") == null ? 0 : f.get("gstOnTimePct")));
        }
        if (fields.contains("invoices")) {
            Integer invoices = jdbc.queryForObject("SELECT count(*)::int FROM invoices WHERE sme_id = ?", Integer.class, smeId);
            Integer shipped = jdbc.queryForObject("SELECT count(DISTINCT invoice_id)::int FROM shipping_records WHERE sme_id = ?", Integer.class, smeId);
            Map<String, Object> i = new LinkedHashMap<>();
            i.put("invoices", invoices);
            i.put("withShipment", shipped);
            i.put("receivableDays", f.get("receivableDays"));
            data.put("invoices", i);
        }
        if (fields.contains("buyers")) {
            Map<String, Object> b = new LinkedHashMap<>();
            b.put("buyerCount", f.get("buyerCount"));
            b.put("topBuyerSharePct", f.get("topBuyerSharePct"));
            data.put("buyers", b);
        }
        if (fields.contains("tally")) {
            List<String> st = jdbc.queryForList("SELECT status FROM data_sources WHERE sme_id = ? AND source_type = 'tally'", String.class, smeId);
            data.put("tally", Map.of("connected", !st.isEmpty() && "connected".equals(st.get(0))));
        }
        if (fields.contains("bank_raw")) {
            data.put("bankRaw", Map.of("note", "Statement copies are available from the business on request"));
        }
        out.put("data", data);
        return out;
    }
}

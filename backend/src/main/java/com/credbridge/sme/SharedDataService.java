package com.credbridge.sme;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Builds what a lender or a share link receives for a set of shared fields.
 * Used by the public share link and by the owner's "what the lender sees" preview, so both always match.
 * Never any score reasoning, flags or buyer names.
 */
@Service
public class SharedDataService {
    private final JdbcTemplate jdbc;
    private final FinancialsService financials;

    public SharedDataService(JdbcTemplate jdbc, FinancialsService financials) {
        this.jdbc = jdbc;
        this.financials = financials;
    }

    /** fieldsCsv: the stored comma list, or null for the full passport. */
    public Map<String, Object> build(UUID smeId, String fieldsCsv, Map<String, Object> passport) {
        List<String> fields = ConsentService.keys(fieldsCsv);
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
        out.put("fieldsLabel", ConsentService.label(fieldsCsv));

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

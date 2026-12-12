package com.credbridge.sme;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Plain financial figures worked out from the business's own records (bank, invoices, GST).
 * These are facts about the business, not the scoring model, so the owner may see them.
 */
@Service
public class FinancialsService {
    private final JdbcTemplate jdbc;

    public FinancialsService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, Object> summary(UUID smeId) {
        Map<String, Object> out = new LinkedHashMap<>();

        // Month-by-month bank inflow and outflow, last 12 months of data.
        List<Map<String, Object>> months = jdbc.queryForList("""
                WITH last AS (SELECT max(txn_date) AS d FROM bank_transactions WHERE sme_id = ?)
                SELECT to_char(date_trunc('month', txn_date), 'YYYY-MM') AS "month",
                       coalesce(sum(amount) FILTER (WHERE direction = 'credit'), 0)::float8 AS "inflow",
                       coalesce(sum(amount) FILTER (WHERE direction = 'debit'), 0)::float8 AS "outflow"
                FROM bank_transactions, last
                WHERE sme_id = ? AND txn_date > (date_trunc('month', last.d) - interval '11 months')
                GROUP BY 1 ORDER BY 1""", smeId, smeId);
        out.put("months", months);

        double inflow = months.stream().mapToDouble(m -> (double) m.get("inflow")).sum();
        double outflow = months.stream().mapToDouble(m -> (double) m.get("outflow")).sum();
        int n = months.size();
        out.put("monthsOfData", jdbc.queryForObject(
                "SELECT count(DISTINCT date_trunc('month', txn_date)) FROM bank_transactions WHERE sme_id = ?", Integer.class, smeId));
        out.put("annualInflow", n == 0 ? null : round(inflow / n * 12));
        out.put("avgMonthlyInflow", n == 0 ? null : round(inflow / n));
        out.put("avgMonthlyOutflow", n == 0 ? null : round(outflow / n));
        out.put("netCashFlow", n == 0 ? null : round((inflow - outflow) / n));

        // Change in inflow: latest 3 months vs the 3 before.
        if (n >= 6) {
            double recent = months.subList(n - 3, n).stream().mapToDouble(m -> (double) m.get("inflow")).sum();
            double prior = months.subList(n - 6, n - 3).stream().mapToDouble(m -> (double) m.get("inflow")).sum();
            out.put("inflowChangePct", prior == 0 ? null : round1((recent - prior) / prior * 100));
        } else {
            out.put("inflowChangePct", null);
        }

        // Average days from invoice to the matching bank credit (same buyer, same amount).
        Double receivable = jdbc.queryForObject("""
                SELECT avg(paid - invoice_date)::float8 FROM (
                  SELECT i.invoice_date,
                         (SELECT min(b.txn_date) FROM bank_transactions b
                           WHERE b.sme_id = i.sme_id AND b.direction = 'credit' AND b.counterparty = i.buyer
                             AND abs(b.amount - i.amount) <= 0.05 * i.amount
                             AND b.txn_date BETWEEN i.invoice_date AND i.invoice_date + 120) AS paid
                  FROM invoices i WHERE i.sme_id = ?) x
                WHERE paid IS NOT NULL""", Double.class, smeId);
        out.put("receivableDays", receivable == null ? null : Math.round(receivable));

        // Biggest buyers by invoiced value.
        List<Map<String, Object>> buyers = jdbc.queryForList("""
                SELECT buyer AS "name", sum(amount)::float8 AS "amount", count(*)::int AS "invoices"
                FROM invoices WHERE sme_id = ? AND buyer IS NOT NULL
                GROUP BY buyer ORDER BY 2 DESC""", smeId);
        double invoiced = buyers.stream().mapToDouble(b -> (double) b.get("amount")).sum();
        List<Map<String, Object>> top = new ArrayList<>();
        for (Map<String, Object> b : buyers.subList(0, Math.min(5, buyers.size()))) {
            Map<String, Object> row = new LinkedHashMap<>(b);
            row.put("sharePct", invoiced == 0 ? 0 : round1((double) b.get("amount") / invoiced * 100));
            top.add(row);
        }
        out.put("topBuyers", top);
        out.put("buyerCount", buyers.size());
        out.put("topBuyerSharePct", top.isEmpty() ? null : top.get(0).get("sharePct"));

        // GST returns filed by the 20th of the following month.
        Map<String, Object> gst = jdbc.queryForMap("""
                SELECT count(*)::int AS total,
                       count(*) FILTER (WHERE filed_at IS NOT NULL
                           AND filed_at <= (to_date(period || '-01', 'YYYY-MM-DD') + interval '1 month' + interval '19 days'))::int AS on_time
                FROM gst_filings WHERE sme_id = ?""", smeId);
        int total = (int) gst.get("total");
        out.put("gstFilings", total);
        out.put("gstOnTimePct", total == 0 ? null : round1((int) gst.get("on_time") * 100.0 / total));
        return out;
    }

    private static double round(double v) {
        return Math.round(v);
    }

    private static double round1(double v) {
        return Math.round(v * 10) / 10.0;
    }
}

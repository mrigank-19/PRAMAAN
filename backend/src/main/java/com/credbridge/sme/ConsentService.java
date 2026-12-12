package com.credbridge.sme;

import com.credbridge.audit.AuditService;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** What a lender or a share link may see, and housekeeping for consents that ran out. */
@Service
public class ConsentService {
    /** Field keys an owner can share, in display order, with the data source each one needs. */
    public static final Map<String, String[]> FIELDS = new LinkedHashMap<>();
    static {
        FIELDS.put("score", new String[] {"Score & band", null});
        FIELDS.put("cashflow", new String[] {"Bank cash-flow summary", "bank"});
        FIELDS.put("gst", new String[] {"GST filings", "gst"});
        FIELDS.put("invoices", new String[] {"Invoices & shipments", "invoices"});
        FIELDS.put("buyers", new String[] {"Buyer concentration", "invoices"});
        FIELDS.put("tally", new String[] {"Accounting software (Tally)", "tally"});
        FIELDS.put("bank_raw", new String[] {"Raw bank statement PDFs", "bank"});
    }
    public static final List<String> DEFAULT_FIELDS = List.of("score", "cashflow", "gst", "invoices");
    public static final List<String> PURPOSES = List.of(
            "Working-capital loan", "Term loan", "Invoice discounting", "Equipment finance", "Loan application", "Credit review");
    public static final List<Integer> EXPIRY_DAYS = List.of(7, 30, 90, 180, 365);

    private final JdbcTemplate jdbc;
    private final AuditService audit;

    public ConsentService(JdbcTemplate jdbc, AuditService audit) {
        this.jdbc = jdbc;
        this.audit = audit;
    }

    /** Closes consents whose end date has passed, and logs each one. */
    public void sweep(UUID smeId) {
        List<Map<String, Object>> ended = jdbc.queryForList("""
                UPDATE shares s SET revoked_at = s.expires_at, revoke_reason = 'expired'
                FROM lenders l
                WHERE s.lender_id = l.id AND s.sme_id = ? AND s.revoked_at IS NULL AND s.expires_at IS NOT NULL
                  AND s.expires_at < now()
                RETURNING l.name AS name""", smeId);
        for (Map<String, Object> e : ended) {
            audit.record("system", null, smeId, "consent_expired", "Access for " + e.get("name") + " ended (expired)");
        }
    }

    /** "Score & band, GST filings" for a stored comma list; NULL means everything. */
    public static String label(String fields) {
        if (fields == null || fields.isBlank()) return "Full passport";
        return String.join(", ", List.of(fields.split(",")).stream()
                .map(k -> FIELDS.containsKey(k) ? FIELDS.get(k)[0] : k).toList());
    }

    public static List<String> keys(String fields) {
        if (fields == null || fields.isBlank()) return List.copyOf(FIELDS.keySet());
        return List.of(fields.split(","));
    }
}

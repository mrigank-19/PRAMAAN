package com.credbridge.sme;

import com.credbridge.common.Api;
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
 * Owner-only, read-only: shows a business exactly what a lender receives when it applies.
 * There is no lender portal; this is a reference view of the shared data, with no decisions on it.
 */
@RestController
public class LenderViewController {
    private final JdbcTemplate jdbc;
    private final PassportService passports;
    private final SharedDataService shared;
    private final ConsentService consents;

    public LenderViewController(JdbcTemplate jdbc, PassportService passports, SharedDataService shared, ConsentService consents) {
        this.jdbc = jdbc;
        this.passports = passports;
        this.shared = shared;
        this.consents = consents;
    }

    @GetMapping("/api/lender-view/{lenderId}")
    public Map<String, Object> view(@PathVariable UUID lenderId) {
        UUID smeId = Api.smeId();
        List<Map<String, Object>> lender = jdbc.queryForList(
                "SELECT id::text AS id, name, lender_type AS \"lenderType\" FROM lenders WHERE id = ?", lenderId);
        if (lender.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Lender not found");
        }
        Map<String, Object> passport = passports.latest(smeId);
        if (passport == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Issue your passport first. Lenders only see a verified passport.");
        }
        consents.sweep(smeId);
        List<Map<String, Object>> shares = jdbc.queryForList("""
                SELECT fields, purpose, shared_at::text AS shared_at, expires_at::text AS expires_at
                FROM shares WHERE sme_id = ? AND lender_id = ? AND revoked_at IS NULL
                ORDER BY shared_at DESC LIMIT 1""", smeId, lenderId);
        Map<String, Object> share = shares.isEmpty() ? null : shares.get(0);

        // No active consent yet: applying shares the full passport, so preview that.
        String fieldsCsv = share == null ? null : (String) share.get("fields");
        Map<String, Object> out = shared.build(smeId, fieldsCsv, passport);
        out.put("lender", lender.get(0));

        Map<String, Object> consent = new LinkedHashMap<>();
        consent.put("active", share != null);
        consent.put("purpose", share == null ? "Loan application" : share.get("purpose"));
        consent.put("sharedAt", share == null ? null : share.get("shared_at"));
        consent.put("expiresAt", share == null ? null : share.get("expires_at"));
        out.put("consent", consent);

        // Every field an owner can share, so the page can show what the lender does NOT get too.
        List<Map<String, Object>> catalogue = new java.util.ArrayList<>();
        ConsentService.FIELDS.forEach((key, v) -> catalogue.add(Map.of("key", key, "label", v[0])));
        out.put("allFields", catalogue);

        List<Map<String, Object>> loans = jdbc.queryForList("""
                SELECT amount_requested::float8 AS amount, interest_rate::float8 AS "interestRate", tenor_months AS "tenorMonths",
                       product, status, applied_at::text AS "appliedAt"
                FROM loans WHERE sme_id = ? AND lender_id = ? ORDER BY applied_at DESC LIMIT 1""", smeId, lenderId);
        if (loans.isEmpty()) {
            out.put("application", null);
        } else {
            Map<String, Object> a = new LinkedHashMap<>(loans.get(0));
            String key = (String) a.get("product");
            var prod = key == null ? null : MarketplaceService.product((String) lender.get(0).get("name"), key);
            a.put("productName", prod == null ? null : prod.name());
            out.put("application", a);
        }
        return out;
    }
}

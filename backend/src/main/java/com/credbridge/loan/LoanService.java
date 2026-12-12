package com.credbridge.loan;

import com.credbridge.audit.AuditService;
import com.credbridge.sme.PassportService;
import com.credbridge.sme.ScoreService;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/** Loan applications made through the platform. Lenders are simulated: an admin acts as the lender's desk. */
@Service
public class LoanService {
    private static final String SELECT = """
            SELECT l.id::text AS "id", l.lender_id::text AS "lenderId", ln.name AS "lenderName",
                   l.borrower_name AS "borrowerName", l.industry AS "industry",
                   l.score_at_application::float8 AS "scoreAtApplication",
                   l.amount_requested::float8 AS "amountRequested", l.amount_disbursed::float8 AS "amountDisbursed",
                   l.interest_rate::float8 AS "interestRate", l.tenor_months AS "tenorMonths", l.status AS "status", l.product AS "product",
                   l.days_past_due AS "daysPastDue", l.is_synthetic AS "synthetic",
                   l.applied_at::text AS "appliedAt", l.decided_at::text AS "decidedAt",
                   l.disbursed_at::text AS "disbursedAt"
            FROM loans l JOIN lenders ln ON ln.id = l.lender_id""";

    private final JdbcTemplate jdbc;
    private final PassportService passports;
    private final ScoreService scores;
    private final AuditService audit;
    private final com.credbridge.sme.OfferService offers;
    private final com.credbridge.sme.ConsentService consents;

    public LoanService(JdbcTemplate jdbc, PassportService passports, ScoreService scores, AuditService audit,
                       com.credbridge.sme.OfferService offers, com.credbridge.sme.ConsentService consents) {
        this.consents = consents;
        this.audit = audit;
        this.offers = offers;
        this.jdbc = jdbc;
        this.passports = passports;
        this.scores = scores;
    }

    public List<Map<String, Object>> forSme(UUID smeId) {
        return jdbc.queryForList(SELECT + " WHERE l.sme_id = ? ORDER BY l.applied_at DESC", smeId);
    }

    public Map<String, Object> apply(UUID smeId, UUID lenderId, double amount, int tenorMonths) {
        return apply(smeId, lenderId, amount, tenorMonths, null);
    }

    /** product: one of the lender's marketplace products (e.g. "working_capital"), or null for a plain application. */
    public Map<String, Object> apply(UUID smeId, UUID lenderId, double amount, int tenorMonths, String product) {
        if (amount <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a loan amount above zero");
        }
        if (tenorMonths < 3 || tenorMonths > 36) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Loan term must be 3 to 36 months");
        }
        if (passports.latest(smeId) == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Generate your passport before applying for a loan");
        }
        JsonNode score = scores.compute(smeId);
        if (score.path("excluded").asBoolean()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This business can't apply while it is excluded from scoring");
        }
        List<Map<String, Object>> lender = jdbc.queryForList(
                "SELECT max_loan_amount::float8 AS max, min_score::float8 AS min FROM lenders WHERE id = ?", lenderId);
        if (lender.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such lender");
        }
        double net = score.path("net_score").asDouble();
        Number min = (Number) lender.get(0).get("min");
        if (min != null && net < min.doubleValue()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Your score is below this lender's minimum");
        }
        double max = ((Number) lender.get(0).get("max")).doubleValue();
        if (amount > max) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "This lender's maximum is ₹" + String.format("%,.0f", max));
        }
        Number minLoan = offers.lender(lenderId) == null ? null : (Number) offers.lender(lenderId).get("minLoanAmount");
        if (minLoan != null && amount < minLoan.doubleValue()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "This lender's minimum is ₹" + String.format("%,.0f", minLoan.doubleValue()));
        }
        Integer open = jdbc.queryForObject("""
                SELECT count(*)::int FROM loans WHERE sme_id = ? AND lender_id = ?
                AND status IN ('applied','approved','disbursed')""", Integer.class, smeId, lenderId);
        if (open != null && open > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already have an open loan or application with this lender");
        }
        double rate = offers.rate(offers.lender(lenderId), net);
        if (product != null && !product.isBlank()) {
            var prod = com.credbridge.sme.MarketplaceService.product((String) offers.lender(lenderId).get("name"), product);
            if (prod == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This lender doesn't offer that product");
            }
            rate = Math.max(8, Math.min(24, Math.round((rate + prod.rateAdj()) * 10) / 10.0));
        } else {
            product = null;
        }
        Map<String, Object> sme = jdbc.queryForMap("SELECT business_name, industry FROM smes WHERE id = ?", smeId);
        UUID id = jdbc.queryForObject("""
                INSERT INTO loans (sme_id, borrower_name, industry, lender_id, score_at_application, amount_requested,
                    interest_rate, tenor_months, status, product)
                VALUES (?,?,?,?,?,?,?,?, 'applied', ?) RETURNING id""", UUID.class, smeId, sme.get("business_name"),
                sme.get("industry"), lenderId, net, amount, rate, tenorMonths, product);
        // Applying sends the lender the business's data: the passport is shared with them automatically.
        consents.sweep(smeId);
        jdbc.update("""
                INSERT INTO shares (sme_id, lender_id, purpose) VALUES (?, ?, 'Loan application')
                ON CONFLICT (sme_id, lender_id) WHERE revoked_at IS NULL DO NOTHING""", smeId, lenderId);
        Map<String, Object> created = jdbc.queryForList(SELECT + " WHERE l.id = ?", id).get(0);
        audit.record("loan_applied", smeId, "Applied to " + created.get("lenderName") + " for ₹" + String.format("%,.0f", amount));
        return created;
    }

    // ----- admin (read-only: lenders decide on their own systems) -----

    public Map<String, Object> page(String status, int limit, int offset) {
        boolean filtered = status != null && !status.isBlank() && !status.equals("all");
        Object[] args = filtered ? new Object[] {status} : new Object[] {};
        Integer total = jdbc.queryForObject("SELECT count(*)::int FROM loans" + (filtered ? " WHERE status = ?" : ""),
                Integer.class, args);
        Object[] withPaging = filtered ? new Object[] {status, limit, offset} : new Object[] {limit, offset};
        List<Map<String, Object>> rows = jdbc.queryForList(SELECT + (filtered ? " WHERE l.status = ?" : "")
                + " ORDER BY l.is_synthetic, l.applied_at DESC LIMIT ? OFFSET ?", withPaging);
        return Map.of("total", total == null ? 0 : total, "rows", rows);
    }
}

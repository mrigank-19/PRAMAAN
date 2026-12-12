package com.credbridge.seed;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Loads the synthetic dataset (data-gen/output, packaged under /seed) once, into
 * an empty database: reference data, the three demo businesses with their
 * records, their demo logins, and the admin account.
 */
@Component
public class SeedLoader implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(SeedLoader.class);
    private static final Map<String, String[]> DEMO_LOGINS = Map.of(
            "Sunrise Textiles", new String[] {"sunrise@demo.in", "Ravi Kumar"},
            "Apex Traders", new String[] {"apex@demo.in", "Vikram Mehta"},
            "New Venture Co", new String[] {"newventure@demo.in", "Ananya Rao"});

    /** Registered addresses for the demo businesses (state matches the GSTIN state code). */
    private static final Map<String, String> DEMO_ADDRESSES = Map.of(
            "Sunrise Textiles", "Plot 14, MIDC Bhiwandi, Thane, Maharashtra",
            "Apex Traders", "22 Chandni Chowk, New Delhi, Delhi",
            "New Venture Co", "4th Floor, HSR Layout, Bengaluru, Karnataka");

    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final PasswordEncoder encoder;
    private final ObjectMapper mapper = new ObjectMapper();
    private final boolean enabled;
    private final String adminPassword;

    public SeedLoader(JdbcTemplate jdbc, TransactionTemplate tx, PasswordEncoder encoder,
                      @Value("${credbridge.seed.enabled}") boolean enabled,
                      @Value("${credbridge.admin.password}") String adminPassword) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.encoder = encoder;
        this.enabled = enabled;
        this.adminPassword = adminPassword;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) {
            return;
        }
        Integer lenders = jdbc.queryForObject("SELECT count(*)::int FROM lenders", Integer.class);
        if (lenders != null && lenders > 0) {
            // Upgrade path: an older database that has the demo data but no loan book yet.
            Integer loans = jdbc.queryForObject("SELECT count(*)::int FROM loans", Integer.class);
            if (loans != null && loans == 0) {
                tx.executeWithoutResult(s -> loadLoans());
                log.info("Added the synthetic loan history to an existing database.");
            }
            return;
        }
        tx.executeWithoutResult(s -> load());
        log.info("Seeded synthetic demo data. Demo logins: sunrise@demo.in, apex@demo.in, newventure@demo.in (password demo1234); admin: admin@credbridge.demo");
    }

    private void load() {
        for (Map<String, Object> l : read("lenders")) {
            List<?> inds = (List<?>) l.get("industries");
            jdbc.update("""
                    INSERT INTO lenders (id, name, lender_type, min_score, industry_preference, max_loan_amount,
                        industries, min_loan_amount, min_years_in_operation, min_monthly_revenue, max_flagged_pct,
                        base_rate, rate_spread)
                    VALUES (?,?,?,?,?,?, string_to_array(?, ','), ?,?,?,?,?,?)""",
                    uuid(l, "id"), l.get("name"), l.get("lender_type"), num(l.get("min_score")),
                    l.get("industry_preference"), num(l.get("max_loan_amount")),
                    inds == null ? null : String.join(",", inds.stream().map(Object::toString).toList()),
                    num(l.get("min_loan_amount")), num(l.get("min_years_in_operation")),
                    num(l.get("min_monthly_revenue")), num(l.get("max_flagged_pct")),
                    num(l.get("base_rate")), num(l.get("rate_spread")));
        }
        for (Map<String, Object> m : read("industry_macro")) {
            jdbc.update("INSERT INTO industry_macro (industry, trend, capex_cycle, policy_boost, note) VALUES (?,?,?,?,?)",
                    m.get("industry"), m.get("trend"), m.get("capex_cycle"), m.get("policy_boost"), m.get("note"));
        }
        for (Map<String, Object> s : read("smes")) {
            jdbc.update("""
                    INSERT INTO smes (id, business_name, industry, gstin, address, owner_pan, owner_aadhaar_masked,
                        identity_verified_at, consent_given_at, registration_date, years_in_operation, persona_type, onboarding_step)
                    VALUES (?,?,?,?,?,?,?, now(), now(), ?, ?, ?, 4)""",
                    uuid(s, "id"), s.get("business_name"), s.get("industry"), s.get("gstin"),
                    DEMO_ADDRESSES.getOrDefault((String) s.get("business_name"), "India"),
                    s.get("owner_pan"), "XXXX-XXXX-1234", date(s.get("registration_date")),
                    s.get("years_in_operation"), s.get("persona_type"));
            String[] login = DEMO_LOGINS.get((String) s.get("business_name"));
            if (login != null) {
                jdbc.update("""
                        INSERT INTO users (sme_id, full_name, email, mobile, password_hash, role)
                        VALUES (?,?,?,?,?, 'SME_OWNER')""",
                        uuid(s, "id"), login[1], login[0], "9000000000", encoder.encode("demo1234"));
            }
        }
        jdbc.update("""
                INSERT INTO users (full_name, email, mobile, password_hash, role)
                VALUES ('Platform Admin', 'admin@credbridge.demo', '9000000001', ?, 'ADMIN')""", encoder.encode(adminPassword));

        for (Map<String, Object> d : read("data_sources")) {
            jdbc.update("INSERT INTO data_sources (id, sme_id, source_type, status, connected_at) VALUES (?,?,?,?,?::timestamptz)",
                    uuid(d, "id"), uuid(d, "sme_id"), d.get("source_type"), d.get("status"), d.get("connected_at"));
        }
        jdbc.batchUpdate("""
                INSERT INTO bank_transactions (id, sme_id, txn_date, description, amount, direction, counterparty, is_circular_flag)
                VALUES (?,?,?,?,?,?,?,?)""", read("bank_transactions").stream().map(t -> new Object[] {
                uuid(t, "id"), uuid(t, "sme_id"), date(t.get("txn_date")), t.get("description"), num(t.get("amount")),
                t.get("direction"), t.get("counterparty"), t.get("is_circular_flag")}).toList());
        for (Map<String, Object> g : read("gst_filings")) {
            jdbc.update("INSERT INTO gst_filings (id, sme_id, period, declared_revenue, filed_at) VALUES (?,?,?,?,?)",
                    uuid(g, "id"), uuid(g, "sme_id"), g.get("period"), num(g.get("declared_revenue")), date(g.get("filed_at")));
        }
        jdbc.batchUpdate("""
                INSERT INTO invoices (id, sme_id, invoice_number, buyer, amount, invoice_date, is_duplicate_flag)
                VALUES (?,?,?,?,?,?,?)""", read("invoices").stream().map(i -> new Object[] {
                uuid(i, "id"), uuid(i, "sme_id"), i.get("invoice_number"), i.get("buyer"), num(i.get("amount")),
                date(i.get("invoice_date")), i.get("is_duplicate_flag")}).toList());
        jdbc.batchUpdate("INSERT INTO shipping_records (id, sme_id, invoice_id, shipped_at, carrier) VALUES (?,?,?,?,?)",
                read("shipping_records").stream().map(x -> new Object[] {
                uuid(x, "id"), uuid(x, "sme_id"), uuid(x, "invoice_id"), date(x.get("shipped_at")), x.get("carrier")}).toList());
        for (Map<String, Object> u : read("utility_bills")) {
            jdbc.update("INSERT INTO utility_bills (id, sme_id, period, electricity_units, bill_amount) VALUES (?,?,?,?,?)",
                    uuid(u, "id"), uuid(u, "sme_id"), u.get("period"), num(u.get("electricity_units")), num(u.get("bill_amount")));
        }
        for (Map<String, Object> r : read("itr_summaries")) {
            jdbc.update("""
                    INSERT INTO itr_summaries (id, sme_id, assessment_year, declared_income, pnl_revenue, pnl_expense,
                        balance_sheet_assets, balance_sheet_liabilities) VALUES (?,?,?,?,?,?,?,?)""",
                    uuid(r, "id"), uuid(r, "sme_id"), r.get("assessment_year"), num(r.get("declared_income")),
                    num(r.get("pnl_revenue")), num(r.get("pnl_expense")), num(r.get("balance_sheet_assets")),
                    num(r.get("balance_sheet_liabilities")));
        }
        loadLoans();
        for (Map<String, Object> f : read("entity_flows")) {
            jdbc.update("INSERT INTO entity_flows (id, from_entity, to_entity, amount, flow_date, source) VALUES (?,?,?,?,?,?)",
                    uuid(f, "id"), f.get("from_entity"), f.get("to_entity"), num(f.get("amount")),
                    date(f.get("flow_date")), f.get("source"));
        }
    }

    /** Synthetic portfolio history. Ages are stored as "hours ago" so the last-24-hours numbers stay live. */
    private void loadLoans() {
        Instant now = Instant.now();
        jdbc.batchUpdate("""
                INSERT INTO loans (id, sme_id, borrower_name, industry, lender_id, score_at_application, amount_requested,
                    amount_disbursed, interest_rate, tenor_months, status, days_past_due, is_synthetic,
                    applied_at, decided_at, disbursed_at, closed_at)
                VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?, ?, ?, ?)""",
                read("loans").stream().map(l -> new Object[] {
                        uuid(l, "id"), l.get("borrower_name"), l.get("industry"), uuid(l, "lender_id"),
                        num(l.get("score_at_application")), num(l.get("amount_requested")),
                        l.get("amount_disbursed") == null ? null : num(l.get("amount_disbursed")),
                        num(l.get("interest_rate")), l.get("tenor_months"), l.get("status"), l.get("days_past_due"),
                        ago(now, l.get("applied_hours_ago")), ago(now, l.get("decided_hours_ago")),
                        ago(now, l.get("disbursed_hours_ago")), ago(now, l.get("closed_hours_ago"))}).toList());
    }

    private static Timestamp ago(Instant now, Object hours) {
        return hours == null ? null : Timestamp.from(now.minus(((Number) hours).longValue(), ChronoUnit.HOURS));
    }

    private List<Map<String, Object>> read(String name) {
        try (InputStream in = new ClassPathResource("seed/" + name + ".json").getInputStream()) {
            return mapper.readValue(in, new TypeReference<>() {});
        } catch (IOException e) {
            throw new IllegalStateException("Could not read seed file " + name + ".json", e);
        }
    }

    private static UUID uuid(Map<String, Object> row, String key) {
        return UUID.fromString((String) row.get(key));
    }

    private static Date date(Object v) {
        return v == null ? null : Date.valueOf(LocalDate.parse((String) v));
    }

    private static Number num(Object v) {
        return (Number) v;
    }
}

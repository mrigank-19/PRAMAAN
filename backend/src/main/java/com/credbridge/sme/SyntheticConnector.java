package com.credbridge.sme;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Stand-in for the real connector layer (Account Aggregator, GSTN, carrier
 * APIs). Every source is derived from one deterministic revenue profile per
 * SME, so connecting sources in any order yields records that agree with each
 * other — the cross-checks then pass honestly instead of by coincidence.
 * A real connector replaces only this class.
 */
@Component
public class SyntheticConnector {
    private static final int MONTHS = 6;

    private record Invoice(UUID id, String number, String buyer, LocalDate date, double amount, LocalDate creditDate,
                           LocalDate shipDate, String carrier) {}

    private final JdbcTemplate jdbc;

    public SyntheticConnector(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void ingest(UUID smeId, String sourceType) {
        // Anchored to signup date so sources connected in different months still line up.
        LocalDate anchor = jdbc.queryForObject("SELECT created_at::date FROM smes WHERE id = ?", LocalDate.class, smeId);
        List<Invoice> invoices = profile(smeId, anchor);
        switch (sourceType) {
            case "invoices" -> invoices.forEach(i -> jdbc.update("""
                    INSERT INTO invoices (id, sme_id, invoice_number, buyer, amount, invoice_date)
                    VALUES (?, ?, ?, ?, ?, ?)""", i.id(), smeId, i.number(), i.buyer(), i.amount(), i.date()));
            case "bank" -> bank(smeId, invoices, anchor);
            case "shipping" -> invoices.forEach(i -> jdbc.update("""
                    INSERT INTO shipping_records (sme_id, invoice_id, shipped_at, carrier) VALUES (?, ?, ?, ?)""",
                    smeId, i.id(), i.shipDate(), i.carrier()));
            case "gst" -> gst(smeId, invoices, anchor);
            case "utility" -> utility(smeId, invoices, anchor);
            default -> { /* marketplace: no records in this build */ }
        }
    }

    private void bank(UUID smeId, List<Invoice> invoices, LocalDate anchor) {
        Random rnd = new Random(seed(smeId) ^ 0xBA4CL);
        for (Invoice i : invoices) {
            jdbc.update("""
                    INSERT INTO bank_transactions (sme_id, txn_date, description, amount, direction, counterparty)
                    VALUES (?, ?, 'Customer payment', ?, 'credit', ?)""", smeId, i.creditDate(), i.amount(), i.buyer());
        }
        for (int m = 0; m < MONTHS; m++) {
            LocalDate start = monthStart(anchor, m);
            String[][] routine = {{"Salaries", "20000", "60000"}, {"Rent", "10000", "25000"}, {"EMI payment", "8000", "22000"}};
            for (String[] r : routine) {
                double lo = Double.parseDouble(r[1]), hi = Double.parseDouble(r[2]);
                double amt = Math.round((lo + rnd.nextDouble() * (hi - lo)) * 100) / 100.0;
                jdbc.update("""
                        INSERT INTO bank_transactions (sme_id, txn_date, description, amount, direction, counterparty)
                        VALUES (?, ?, ?, ?, 'debit', ?)""", smeId, start.plusDays(1 + rnd.nextInt(27)), r[0], amt, r[0]);
            }
        }
    }

    private void gst(UUID smeId, List<Invoice> invoices, LocalDate anchor) {
        Random rnd = new Random(seed(smeId) ^ 0x657L);
        for (int m = 0; m < MONTHS; m++) {
            LocalDate start = monthStart(anchor, m);
            double invoiced = monthTotal(invoices, start);
            double declared = Math.round(invoiced * (0.92 + rnd.nextDouble() * 0.13) * 100) / 100.0;
            jdbc.update("""
                    INSERT INTO gst_filings (sme_id, period, declared_revenue, filed_at) VALUES (?, ?, ?, ?)""",
                    smeId, "%d-%02d".formatted(start.getYear(), start.getMonthValue()), declared, start.withDayOfMonth(20));
        }
    }

    private void utility(UUID smeId, List<Invoice> invoices, LocalDate anchor) {
        Random rnd = new Random(seed(smeId) ^ 0x0711L);
        for (int m = 0; m < MONTHS; m++) {
            LocalDate start = monthStart(anchor, m);
            double units = Math.round(monthTotal(invoices, start) / 300.0 * (0.9 + rnd.nextDouble() * 0.2) * 10) / 10.0;
            jdbc.update("""
                    INSERT INTO utility_bills (sme_id, period, electricity_units, bill_amount) VALUES (?, ?, ?, ?)""",
                    smeId, "%d-%02d".formatted(start.getYear(), start.getMonthValue()), units,
                    Math.round(units * 8.5 * 100) / 100.0);
        }
    }

    private static double monthTotal(List<Invoice> invoices, LocalDate monthStart) {
        return invoices.stream()
                .filter(i -> i.date().getYear() == monthStart.getYear() && i.date().getMonthValue() == monthStart.getMonthValue())
                .mapToDouble(Invoice::amount).sum();
    }

    /** MONTHS months ending the month before the anchor; index 0 is the oldest. */
    private static LocalDate monthStart(LocalDate anchor, int index) {
        return anchor.withDayOfMonth(1).minusMonths(MONTHS - index);
    }

    private static long seed(UUID smeId) {
        return smeId.getMostSignificantBits() ^ smeId.getLeastSignificantBits();
    }

    private List<Invoice> profile(UUID smeId, LocalDate anchor) {
        Random rnd = new Random(seed(smeId));
        double baseRevenue = 300_000 + rnd.nextInt(600_000);
        String prefix = smeId.toString().replace("-", "").substring(0, 3).toUpperCase();
        String[] carriers = {"BlueDart", "Delhivery", "Local transporter"};
        List<Invoice> out = new ArrayList<>();
        for (int m = 0; m < MONTHS; m++) {
            LocalDate start = monthStart(anchor, m);
            double revenue = baseRevenue * (0.85 + rnd.nextDouble() * 0.3);
            int n = 2 + rnd.nextInt(3);
            double[] weights = new double[n];
            double sum = 0;
            for (int j = 0; j < n; j++) {
                weights[j] = 0.5 + rnd.nextDouble();
                sum += weights[j];
            }
            for (int j = 0; j < n; j++) {
                LocalDate date = start.plusDays(1 + rnd.nextInt(20));
                out.add(new Invoice(
                        UUID.nameUUIDFromBytes((smeId + ":inv:" + m + ":" + j).getBytes()),
                        "INV-%s-%d".formatted(prefix, 1000 + m * 10 + j),
                        "Buyer-" + (100 + rnd.nextInt(100)),
                        date,
                        Math.round(revenue * weights[j] / sum * 100) / 100.0,
                        date.plusDays(2 + rnd.nextInt(5)),
                        date.plusDays(1 + rnd.nextInt(3)),
                        carriers[rnd.nextInt(carriers.length)]));
            }
        }
        return out;
    }
}

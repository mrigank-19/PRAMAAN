package com.credbridge.verification;

import com.credbridge.scoring.RecordsRepository;
import com.credbridge.scoring.ScoringClient;
import com.credbridge.scoring.SmeRecords;
import com.fasterxml.jackson.databind.JsonNode;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cross-checks an SME's records against each other. The circular-flow check
 * comes from the scoring service's money-flow graph; the rest are rule checks
 * between independent sources (invoice vs bank vs shipment, GST vs bank,
 * electricity vs claimed sales).
 */
@Service
public class VerificationService {
    private static final double UTILITY_INVOICE_PER_UNIT_LIMIT = 450;

    private final RecordsRepository records;
    private final ScoringClient scoring;
    private final JdbcTemplate jdbc;

    public VerificationService(RecordsRepository records, ScoringClient scoring, JdbcTemplate jdbc) {
        this.records = records;
        this.scoring = scoring;
        this.jdbc = jdbc;
    }

    // Admin pages ask for every business's results on every click. Recomputing means reading thousands of rows
    // and calling the scoring service, so keep the answer briefly; connecting a source clears it.
    private static final long CACHE_MS = 5 * 60 * 1000;
    private record Cached(List<VerificationResult> results, long at) {}
    private final java.util.concurrent.ConcurrentHashMap<UUID, Cached> cache = new java.util.concurrent.ConcurrentHashMap<>();

    public void evict(UUID smeId) {
        cache.remove(smeId);
    }

    @Transactional
    public List<VerificationResult> run(UUID smeId) {
        Cached hit = cache.get(smeId);
        if (hit != null && System.currentTimeMillis() - hit.at() < CACHE_MS) {
            return hit.results();
        }
        List<VerificationResult> fresh = compute(smeId);
        cache.put(smeId, new Cached(fresh, System.currentTimeMillis()));
        return fresh;
    }

    private List<VerificationResult> compute(UUID smeId) {
        SmeRecords rec = records.load(smeId);
        JsonNode fraud = scoring.fraud(rec);

        Set<String> circularIds = new HashSet<>();
        fraud.path("circular_txn_ids").forEach(n -> circularIds.add(n.asText()));

        List<Map<String, Object>> credits = rec.bankTransactions().stream()
                .filter(t -> "credit".equals(t.get("direction")) && !circularIds.contains((String) t.get("id")))
                .toList();

        List<VerificationResult> results = new ArrayList<>();
        results.addAll(checkInvoices(rec, credits));
        results.addAll(checkGstVsBank(rec, credits));
        results.addAll(checkCircular(fraud));
        results.addAll(checkUtility(rec));

        jdbc.update("DELETE FROM verification_results WHERE sme_id = ?", smeId);
        // One batched round trip: over a hosted database, hundreds of single inserts take minutes.
        jdbc.batchUpdate("INSERT INTO verification_results (sme_id, source_type, status, detail) VALUES (?, ?, ?, ?)",
                results, 500, (ps, r) -> {
                    ps.setObject(1, smeId);
                    ps.setString(2, r.sourceType());
                    ps.setString(3, r.status());
                    ps.setString(4, r.detail());
                });
        return results;
    }

    public static Map<String, Long> summarize(List<VerificationResult> results) {
        Map<String, Long> out = new HashMap<>();
        for (String s : List.of("verified", "flagged", "unconfirmed")) {
            out.put(s, results.stream().filter(r -> r.status().equals(s)).count());
        }
        return out;
    }

    private List<VerificationResult> checkInvoices(SmeRecords rec, List<Map<String, Object>> credits) {
        List<VerificationResult> out = new ArrayList<>();
        Set<String> shippedInvoiceIds = new HashSet<>();
        rec.shippingRecords().forEach(s -> shippedInvoiceIds.add((String) s.get("invoice_id")));

        Set<String> seenNumbers = new HashSet<>();
        for (Map<String, Object> inv : rec.invoices()) {
            String number = (String) inv.get("invoice_number");
            double amount = num(inv.get("amount"));
            if (Boolean.TRUE.equals(inv.get("is_duplicate_flag")) || seenNumbers.contains(number)) {
                out.add(new VerificationResult("invoices", "flagged",
                        "Duplicate invoice number " + number + " (" + inr(amount) + ")."));
            }
            seenNumbers.add(number);

            boolean hasShipment = shippedInvoiceIds.contains((String) inv.get("id"));
            boolean hasCredit = credits.stream().anyMatch(t -> Math.abs(num(t.get("amount")) - amount) / amount < 0.05);

            if (!hasShipment && !hasCredit) {
                out.add(new VerificationResult("invoices", "flagged", "Invoice " + number + " for " + inr(amount)
                        + " has no matching bank credit and no shipment record."));
            } else if (hasShipment && hasCredit) {
                out.add(new VerificationResult("invoices", "verified",
                        "Invoice " + number + " confirmed by bank credit and shipment record."));
            } else {
                out.add(new VerificationResult("invoices", "unconfirmed", "Invoice " + number + " missing "
                        + (hasShipment ? "a matching bank credit" : "a shipment record") + "."));
            }
        }
        return out;
    }

    private List<VerificationResult> checkGstVsBank(SmeRecords rec, List<Map<String, Object>> credits) {
        Map<String, Double> bankByMonth = new HashMap<>();
        for (Map<String, Object> t : credits) {
            bankByMonth.merge(((String) t.get("txn_date")).substring(0, 7), num(t.get("amount")), Double::sum);
        }
        List<VerificationResult> out = new ArrayList<>();
        for (Map<String, Object> f : rec.gstFilings()) {
            String period = (String) f.get("period");
            double declared = num(f.get("declared_revenue"));
            double bank = bankByMonth.getOrDefault(period, 0.0);
            if (bank == 0) {
                continue;
            }
            double ratio = declared / bank;
            if (ratio < 0.6) {
                out.add(new VerificationResult("gst", "flagged", period + ": GST return declares " + inr(declared)
                        + " but bank credits show " + inr(bank) + " — revenue appears under-reported."));
            } else if (ratio > 0.8 && ratio < 1.3) {
                out.add(new VerificationResult("gst", "verified",
                        period + ": GST return (" + inr(declared) + ") is consistent with bank credits."));
            } else {
                out.add(new VerificationResult("gst", "unconfirmed", period
                        + ": GST return and bank credits differ enough to review (" + inr(declared) + " vs "
                        + inr(bank) + ")."));
            }
        }
        return out;
    }

    private List<VerificationResult> checkCircular(JsonNode fraud) {
        List<VerificationResult> out = new ArrayList<>();
        for (JsonNode cycle : fraud.path("cycles")) {
            out.add(new VerificationResult("bank", "flagged", "Circular money flow detected — "
                    + cycle.path("description").asText()
                    + " No real trade appears behind these transfers."));
        }
        return out;
    }

    private List<VerificationResult> checkUtility(SmeRecords rec) {
        if (rec.utilityBills().isEmpty() || rec.invoices().isEmpty()) {
            return List.of();
        }
        double totalUnits = rec.utilityBills().stream().mapToDouble(b -> num(b.get("electricity_units"))).sum();
        double avgUnits = totalUnits / rec.utilityBills().size();
        double totalInvoiced = rec.invoices().stream().mapToDouble(i -> num(i.get("amount"))).sum();
        double perUnit = totalInvoiced / Math.max(totalUnits, 1);
        if (perUnit > UTILITY_INVOICE_PER_UNIT_LIMIT) {
            return List.of(new VerificationResult("utility", "flagged", "Electricity use (avg "
                    + Math.round(avgUnits) + " units/month) is too low to support " + inr(totalInvoiced)
                    + " in invoiced sales over the same period."));
        }
        return List.of(new VerificationResult("utility", "verified",
                "Electricity use is consistent with the claimed production level."));
    }

    private static double num(Object o) {
        return ((Number) o).doubleValue();
    }

    private static String inr(double v) {
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.forLanguageTag("en-IN"));
        nf.setMaximumFractionDigits(0);
        return "₹" + nf.format(v);
    }
}

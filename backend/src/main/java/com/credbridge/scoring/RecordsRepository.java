package com.credbridge.scoring;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

@Repository
public class RecordsRepository {
    private final JdbcTemplate jdbc;

    public RecordsRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public SmeRecords load(UUID smeId) {
        List<Map<String, Object>> sme = jdbc.queryForList("""
                SELECT id::text AS id, business_name, industry, years_in_operation, persona_type
                FROM smes WHERE id = ?""", smeId);
        if (sme.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No such business");
        }
        return new SmeRecords(
                sme.get(0),
                jdbc.queryForList("""
                        SELECT id::text AS id, sme_id::text AS sme_id, txn_date::text AS txn_date, description,
                               amount::float8 AS amount, direction, counterparty, is_circular_flag
                        FROM bank_transactions WHERE sme_id = ? ORDER BY txn_date, id""", smeId),
                jdbc.queryForList("""
                        SELECT id::text AS id, sme_id::text AS sme_id, period,
                               declared_revenue::float8 AS declared_revenue, filed_at::text AS filed_at
                        FROM gst_filings WHERE sme_id = ? ORDER BY period""", smeId),
                jdbc.queryForList("""
                        SELECT id::text AS id, sme_id::text AS sme_id, invoice_number, buyer,
                               amount::float8 AS amount, invoice_date::text AS invoice_date, is_duplicate_flag
                        FROM invoices WHERE sme_id = ? ORDER BY invoice_date, invoice_number""", smeId),
                jdbc.queryForList("""
                        SELECT id::text AS id, sme_id::text AS sme_id, invoice_id::text AS invoice_id,
                               shipped_at::text AS shipped_at, carrier
                        FROM shipping_records WHERE sme_id = ?""", smeId),
                jdbc.queryForList("""
                        SELECT id::text AS id, sme_id::text AS sme_id, period,
                               electricity_units::float8 AS electricity_units, bill_amount::float8 AS bill_amount
                        FROM utility_bills WHERE sme_id = ? ORDER BY period""", smeId),
                jdbc.queryForList("""
                        SELECT id::text AS id, sme_id::text AS sme_id, source_type, status,
                               connected_at::text AS connected_at
                        FROM data_sources WHERE sme_id = ? AND source_type <> 'tally'""", smeId),
                jdbc.queryForList("""
                        SELECT id::text AS id, from_entity, to_entity, amount::float8 AS amount,
                               flow_date::text AS flow_date, source
                        FROM entity_flows ORDER BY flow_date"""));
    }
}

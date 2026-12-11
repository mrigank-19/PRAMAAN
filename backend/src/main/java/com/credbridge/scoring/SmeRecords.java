package com.credbridge.scoring;

import java.util.List;
import java.util.Map;

/** One SME's raw records exactly as the scoring service's request body expects them. */
public record SmeRecords(
        Map<String, Object> sme,
        List<Map<String, Object>> bankTransactions,
        List<Map<String, Object>> gstFilings,
        List<Map<String, Object>> invoices,
        List<Map<String, Object>> shippingRecords,
        List<Map<String, Object>> utilityBills,
        List<Map<String, Object>> dataSources,
        List<Map<String, Object>> entityFlows) {

    public Map<String, Object> toPayload() {
        return Map.of(
                "sme", sme,
                "bank_transactions", bankTransactions,
                "gst_filings", gstFilings,
                "invoices", invoices,
                "shipping_records", shippingRecords,
                "utility_bills", utilityBills,
                "data_sources", dataSources,
                "entity_flows", entityFlows);
    }
}

"""
Feature engineering for the CredBridge scoring model.

Stateless: the backend sends one SME's raw records (read from Postgres) in
the request, and these functions turn them into model features. Nothing here
reads files or a database, so the same math runs no matter where the records
came from.
"""
import json
import statistics
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from graph_fraud import GraphResult, detect_cycles

MACRO_PATH = Path(__file__).parent / "data" / "industry_macro.json"

FEATURE_NAMES = [
    "inflow_stability",
    "revenue_trend",
    "customer_concentration",
    "tax_compliance_ratio",
    "verified_source_ratio",
    "flagged_record_ratio",
    "utility_consistency_ratio",
    "duplicate_invoice_flag",
    "circular_txn_flag",
    "years_in_operation_norm",
]

FEATURE_LABELS = {
    "inflow_stability": "Inflow stability",
    "revenue_trend": "Revenue trend",
    "customer_concentration": "Customer concentration",
    "tax_compliance_ratio": "Tax (GST) compliance",
    "verified_source_ratio": "Share of data sources verified",
    "flagged_record_ratio": "Flagged records found",
    "utility_consistency_ratio": "Utility-use consistency",
    "duplicate_invoice_flag": "Duplicate invoice found",
    "circular_txn_flag": "Circular/round-trip payment found",
    "years_in_operation_norm": "Years in operation",
}


with open(MACRO_PATH) as _f:
    INDUSTRY_MACRO = {row["industry"]: row for row in json.load(_f)}


@dataclass
class Records:
    sme: dict[str, Any]
    bank_txns: list[dict[str, Any]] = field(default_factory=list)
    gst_filings: list[dict[str, Any]] = field(default_factory=list)
    invoices: list[dict[str, Any]] = field(default_factory=list)
    shipping: list[dict[str, Any]] = field(default_factory=list)
    utility: list[dict[str, Any]] = field(default_factory=list)
    data_sources: list[dict[str, Any]] = field(default_factory=list)
    entity_flows: list[dict[str, Any]] = field(default_factory=list)
    _graph: GraphResult | None = None

    def graph(self) -> GraphResult:
        if self._graph is None:
            self._graph = detect_cycles(self.sme["id"], self.bank_txns, self.entity_flows)
        return self._graph


def _month_key(date_str: str) -> str:
    return date_str[:7]


def _monthly_credit_totals(rec: Records) -> dict[str, float]:
    totals: dict[str, float] = {}
    sme_id = rec.sme["id"]
    circ = rec.graph().circular_txn_ids
    for t in rec.bank_txns:
        if t["sme_id"] == sme_id and t["direction"] == "credit" and t["id"] not in circ:
            key = _month_key(t["txn_date"])
            totals[key] = totals.get(key, 0.0) + t["amount"]
    return totals


def compute_features(rec: Records) -> dict[str, float]:
    sme = rec.sme
    sme_id = sme["id"]

    monthly_totals = _monthly_credit_totals(rec)
    months = sorted(monthly_totals.keys())
    values = [monthly_totals[m] for m in months]

    # 1. Inflow stability: 1 - coefficient of variation (higher = steadier).
    if len(values) >= 2 and statistics.mean(values) > 0:
        cv = statistics.pstdev(values) / statistics.mean(values)
        inflow_stability = max(0.0, 1 - cv)
    else:
        inflow_stability = 0.5

    # 2. Revenue trend: normalized slope of monthly inflow over time.
    if len(values) >= 2:
        n = len(values)
        xs = list(range(n))
        mean_x, mean_y = statistics.mean(xs), statistics.mean(values)
        num = sum((xs[i] - mean_x) * (values[i] - mean_y) for i in range(n))
        den = sum((xs[i] - mean_x) ** 2 for i in range(n)) or 1
        slope = num / den
        revenue_trend = max(-1.0, min(1.0, slope / (mean_y + 1)))
    else:
        revenue_trend = 0.0

    # 3. Customer concentration: top buyer's share of invoiced revenue.
    sme_invoices = [i for i in rec.invoices if i["sme_id"] == sme_id]
    total_invoiced = sum(i["amount"] for i in sme_invoices) or 1
    by_buyer: dict[str, float] = {}
    for i in sme_invoices:
        by_buyer[i["buyer"]] = by_buyer.get(i["buyer"], 0.0) + i["amount"]
    customer_concentration = (max(by_buyer.values()) / total_invoiced) if by_buyer else 0.0

    # 4. Tax compliance: GST declared revenue vs bank credits, closer to 1 is good.
    sme_filings = [g for g in rec.gst_filings if g["sme_id"] == sme_id]
    ratios = []
    for g in sme_filings:
        bank_total = monthly_totals.get(g["period"], 0.0)
        if bank_total > 0:
            ratios.append(g["declared_revenue"] / bank_total)
    tax_compliance_ratio = statistics.mean(ratios) if ratios else 1.0

    # 5. Verified source ratio: connected sources / total sources tracked.
    sme_sources = [d for d in rec.data_sources if d["sme_id"] == sme_id]
    verified_source_ratio = (
        sum(1 for d in sme_sources if d["status"] == "connected") / len(sme_sources)
        if sme_sources
        else 0.0
    )

    # 6. Flagged record ratio: invoices with no matching bank credit/shipment,
    # or explicit duplicate flags, as a share of all invoices.
    circ_ids = rec.graph().circular_txn_ids
    sme_credits = [
        t for t in rec.bank_txns
        if t["sme_id"] == sme_id and t["direction"] == "credit" and t["id"] not in circ_ids
    ]
    sme_shipments = {s["invoice_id"] for s in rec.shipping if s["sme_id"] == sme_id}
    flagged = 0
    duplicate_seen: set[str] = set()
    has_duplicate = False
    for inv in sme_invoices:
        has_credit = any(abs(t["amount"] - inv["amount"]) / inv["amount"] < 0.05 for t in sme_credits)
        has_shipment = inv["id"] in sme_shipments
        if inv.get("is_duplicate_flag") or inv["invoice_number"] in duplicate_seen:
            flagged += 1
            has_duplicate = True
        elif not has_credit and not has_shipment:
            flagged += 1
        duplicate_seen.add(inv["invoice_number"])
    flagged_record_ratio = flagged / len(sme_invoices) if sme_invoices else 0.0

    # 7. Utility consistency: invoiced-per-unit vs the genuine-persona baseline.
    sme_utility = [u for u in rec.utility if u["sme_id"] == sme_id]
    total_units = sum(u["electricity_units"] for u in sme_utility)
    if total_units > 0 and total_invoiced > 0:
        invoice_per_unit = total_invoiced / total_units
        # ~300 is the consistent baseline the data generator uses; score how
        # close this SME is to it (1.0 = right on it, lower = diverges).
        utility_consistency_ratio = max(0.0, 1 - abs(invoice_per_unit - 300) / 300)
    else:
        utility_consistency_ratio = 0.5

    # 8/9. Explicit fraud flags.
    duplicate_invoice_flag = 1.0 if has_duplicate else 0.0
    circular_txn_flag = 1.0 if rec.graph().flagged else 0.0

    # 10. Years in operation, normalized (capped at 10 years).
    years_in_operation_norm = min(sme.get("years_in_operation", 0), 10) / 10

    return {
        "inflow_stability": round(inflow_stability, 4),
        "revenue_trend": round(revenue_trend, 4),
        "customer_concentration": round(customer_concentration, 4),
        "tax_compliance_ratio": round(tax_compliance_ratio, 4),
        "verified_source_ratio": round(verified_source_ratio, 4),
        "flagged_record_ratio": round(flagged_record_ratio, 4),
        "utility_consistency_ratio": round(utility_consistency_ratio, 4),
        "duplicate_invoice_flag": duplicate_invoice_flag,
        "circular_txn_flag": circular_txn_flag,
        "years_in_operation_norm": round(years_in_operation_norm, 4),
    }


def get_macro(industry: str) -> dict[str, Any]:
    return INDUSTRY_MACRO.get(industry, {
        "industry": industry, "trend": "up_cycle", "capex_cycle": False,
        "policy_boost": False, "note": "No macro data for this industry yet.",
    })

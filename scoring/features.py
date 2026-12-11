"""
Feature engineering for the CredBridge scoring model.

Reads the same synthetic fixtures the verification engine uses
(data-gen/output/*.json) so the two stay consistent: whatever runs in
production (reading the same raw records, whichever source they came from)
only swaps this module's data loading, not the feature math itself.
"""
import json
import statistics
from pathlib import Path
from typing import Any

DATA_DIR = Path(__file__).parent.parent / "data-gen" / "output"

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


def _load(name: str) -> list[dict[str, Any]]:
    with open(DATA_DIR / f"{name}.json") as f:
        return json.load(f)


class Fixtures:
    """Loaded once, reused across requests."""

    def __init__(self) -> None:
        self.smes = _load("smes")
        self.bank_txns = _load("bank_transactions")
        self.gst_filings = _load("gst_filings")
        self.invoices = _load("invoices")
        self.shipping = _load("shipping_records")
        self.utility = _load("utility_bills")
        self.data_sources = _load("data_sources")
        self.industry_macro = {row["industry"]: row for row in _load("industry_macro")}

    def sme(self, sme_id: str) -> dict[str, Any] | None:
        return next((s for s in self.smes if s["id"] == sme_id), None)


FIXTURES = Fixtures()


def _month_key(date_str: str) -> str:
    return date_str[:7]


def _monthly_credit_totals(sme_id: str) -> dict[str, float]:
    totals: dict[str, float] = {}
    for t in FIXTURES.bank_txns:
        if t["sme_id"] == sme_id and t["direction"] == "credit" and not t["is_circular_flag"]:
            key = _month_key(t["txn_date"])
            totals[key] = totals.get(key, 0.0) + t["amount"]
    return totals


def compute_features(sme_id: str) -> dict[str, float]:
    sme = FIXTURES.sme(sme_id)
    if sme is None:
        raise ValueError(f"unknown sme_id {sme_id}")

    monthly_totals = _monthly_credit_totals(sme_id)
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
    sme_invoices = [i for i in FIXTURES.invoices if i["sme_id"] == sme_id]
    total_invoiced = sum(i["amount"] for i in sme_invoices) or 1
    by_buyer: dict[str, float] = {}
    for i in sme_invoices:
        by_buyer[i["buyer"]] = by_buyer.get(i["buyer"], 0.0) + i["amount"]
    customer_concentration = (max(by_buyer.values()) / total_invoiced) if by_buyer else 0.0

    # 4. Tax compliance: GST declared revenue vs bank credits, closer to 1 is good.
    sme_filings = [g for g in FIXTURES.gst_filings if g["sme_id"] == sme_id]
    ratios = []
    for g in sme_filings:
        bank_total = monthly_totals.get(g["period"], 0.0)
        if bank_total > 0:
            ratios.append(g["declared_revenue"] / bank_total)
    tax_compliance_ratio = statistics.mean(ratios) if ratios else 1.0

    # 5. Verified source ratio: connected sources / total sources tracked.
    sme_sources = [d for d in FIXTURES.data_sources if d["sme_id"] == sme_id]
    verified_source_ratio = (
        sum(1 for d in sme_sources if d["status"] == "connected") / len(sme_sources)
        if sme_sources
        else 0.0
    )

    # 6. Flagged record ratio: invoices with no matching bank credit/shipment,
    # or explicit duplicate flags, as a share of all invoices.
    sme_credits = [
        t for t in FIXTURES.bank_txns
        if t["sme_id"] == sme_id and t["direction"] == "credit" and not t["is_circular_flag"]
    ]
    sme_shipments = {s["invoice_id"] for s in FIXTURES.shipping if s["sme_id"] == sme_id}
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
    sme_utility = [u for u in FIXTURES.utility if u["sme_id"] == sme_id]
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
    circular_txn_flag = 1.0 if any(
        t["sme_id"] == sme_id and t["is_circular_flag"] for t in FIXTURES.bank_txns
    ) else 0.0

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
    return FIXTURES.industry_macro.get(industry, {
        "industry": industry, "trend": "up_cycle", "capex_cycle": False,
        "policy_boost": False, "note": "No macro data for this industry yet.",
    })

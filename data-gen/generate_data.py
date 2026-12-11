#!/usr/bin/env python3
"""
PRAMAAN (CredBridge) synthetic data generator.

Generates JSON fixtures for 3 SME personas, their bank/GST/invoice/shipping/
ITR/utility records, seeded lenders and an industry macro lookup table.

Each month's invoices, bank credits, GST filing and utility use are all
derived from one shared "true revenue" figure per persona per month, so the
cross-source checks in the verification engine are meaningful: the genuine
persona checks out consistently, the fraud persona shows real,
explainable mismatches, and the thin-file persona just has few records.

ALL data here is synthetic, generated for a hackathon demo. It is not real
business, financial or identity data.

Usage:
    pip install -r requirements.txt
    python generate_data.py
"""
import json
import random
import uuid
from datetime import date, timedelta
from pathlib import Path

SEED = 42
random.seed(SEED)

NAMESPACE = uuid.UUID("12345678-1234-5678-1234-567812345678")
OUTPUT_DIR = Path(__file__).parent / "output"


def stable_id(*parts: str) -> str:
    """Deterministic UUID from a name, so re-running the generator produces
    the same ids (useful for foreign keys and for repeatable demos)."""
    return str(uuid.uuid5(NAMESPACE, "|".join(parts)))


def months_back(n_months: int, from_date: date | None = None) -> list[date]:
    from_date = from_date or date(2026, 12, 1)
    out = []
    y, m = from_date.year, from_date.month
    for i in range(n_months):
        mm = m - i
        yy = y
        while mm <= 0:
            mm += 12
            yy -= 1
        out.append(date(yy, mm, 1))
    return list(reversed(out))


# ---------------------------------------------------------------------------
# Personas
# ---------------------------------------------------------------------------

PERSONAS = [
    {
        "key": "sunrise_textiles",
        "business_name": "Sunrise Textiles",
        "industry": "textiles",
        "persona_type": "genuine",
        "gstin": "27ABCDE1234F1Z5",
        "owner_pan": "ABCDE1234F",
        "registration_date": "2019-04-12",
        "years_in_operation": 7,
        "onboarding_step": 4,
        "n_months": 24,
        "monthly_revenue": 550000,   # level of the most recent month
        "growth": 0.008,             # steady ~0.8% a month
        "seasonal": {10: 1.18, 11: 1.22, 3: 1.10},   # festive and year-end peaks (textiles)
        "invoices_per_month": (22, 34),
        "n_buyers": 14,
    },
    {
        "key": "apex_traders",
        "business_name": "Apex Traders",
        "industry": "trading",
        "persona_type": "fraud",
        "gstin": "07FGHIJ5678K1Z2",
        "owner_pan": "FGHIJ5678K",
        "registration_date": "2021-08-01",
        "years_in_operation": 5,
        "onboarding_step": 4,
        "n_months": 24,
        "monthly_revenue": 550000,
        "growth": 0.0,
        "seasonal": {},
        "invoices_per_month": (18, 30),
        "n_buyers": 12,
    },
    {
        "key": "new_venture_co",
        "business_name": "New Venture Co",
        "industry": "services",
        "persona_type": "thin_file",
        "gstin": "29KLMNO9012P1Z8",
        "owner_pan": "KLMNO9012P",
        "registration_date": "2026-01-15",
        "years_in_operation": 1,
        "onboarding_step": 2,
        "n_months": 6,
        "monthly_revenue": 90000,
        "growth": 0.04,              # young business, growing fast
        "seasonal": {},
        "invoices_per_month": (6, 10),
        "n_buyers": 6,
    },
]

SOURCE_TYPES = ["bank", "gst", "invoices", "shipping", "utility", "marketplace"]

PERSONA_SOURCE_STATUS = {
    "sunrise_textiles": {
        "bank": "connected", "gst": "connected", "invoices": "connected",
        "shipping": "connected", "utility": "pending", "marketplace": "not_connected",
    },
    "apex_traders": {
        "bank": "connected", "gst": "connected", "invoices": "connected",
        "shipping": "pending", "utility": "not_connected", "marketplace": "not_connected",
    },
    "new_venture_co": {
        "bank": "connected", "gst": "pending", "invoices": "not_connected",
        "shipping": "not_connected", "utility": "not_connected", "marketplace": "not_connected",
    },
}


def gen_smes():
    return [
        {
            "id": stable_id("sme", p["key"]),
            "business_name": p["business_name"],
            "industry": p["industry"],
            "gstin": p["gstin"],
            "owner_pan": p["owner_pan"],
            "registration_date": p["registration_date"],
            "years_in_operation": p["years_in_operation"],
            "persona_type": p["persona_type"],
            "onboarding_step": p["onboarding_step"],
        }
        for p in PERSONAS
    ]


def gen_data_sources():
    rows = []
    for p in PERSONAS:
        for src in SOURCE_TYPES:
            status = PERSONA_SOURCE_STATUS[p["key"]][src]
            rows.append({
                "id": stable_id("datasource", p["key"], src),
                "sme_id": stable_id("sme", p["key"]),
                "source_type": src,
                "status": status,
                "connected_at": "2026-11-01" if status == "connected" else None,
            })
    return rows


# ---------------------------------------------------------------------------
# The core generator: builds invoices, matching bank credits, GST filings and
# utility bills together each month, from one shared revenue figure, so the
# cross-checks mean something.
# ---------------------------------------------------------------------------

ENTITY_FLOWS: list = []


def gen_financials():
    """Returns (bank_transactions, gst_filings, invoices, shipping_records,
    utility_bills) for all personas, internally consistent per persona."""
    bank_txns, gst_filings, invoices, shipping, utility = [], [], [], [], []

    for p in PERSONAS:
        sme_id = stable_id("sme", p["key"])
        months = months_back(p["n_months"])
        fraud = p["persona_type"] == "fraud"

        # Pick which month gets the fraud-only anomalies (not the first, so
        # there's a track record of normal-looking months before it).
        fraud_month_idx = len(months) - 2 if fraud and len(months) > 1 else None

        for m_idx, m in enumerate(months):
            level = p["monthly_revenue"] * (1 + p["growth"]) ** (m_idx - (p["n_months"] - 1))
            level *= p["seasonal"].get(m.month, 1.0)
            true_revenue = round(level * random.uniform(0.9, 1.1), 2)
            n_invoices = random.randint(*p["invoices_per_month"])
            # split true_revenue across invoices
            splits = sorted(random.sample(range(1, 1000), n_invoices - 1))
            bounds = [0] + splits + [1000]
            shares = [(bounds[i + 1] - bounds[i]) / 1000 for i in range(n_invoices)]
            month_invoice_amounts = [round(true_revenue * s, 2) for s in shares]

            month_real_credit_total = 0.0  # what actually lands in the bank this month
            month_invoiced_total = 0.0     # what's claimed across all invoices this month

            for j, amount in enumerate(month_invoice_amounts):
                inv_id = stable_id("invoice", p["key"], str(m), str(j))
                inv_date = m + timedelta(days=random.randint(1, 20))
                invoice_number = f"INV-{p['key'][:3].upper()}-{10000 + m_idx * 100 + j}"
                is_dup = False

                invoices.append({
                    "id": inv_id,
                    "sme_id": sme_id,
                    "invoice_number": invoice_number,
                    "buyer": f"Buyer-{random.randint(100, 100 + p['n_buyers'] - 1)}",
                    "amount": amount,
                    "invoice_date": str(inv_date),
                    "is_duplicate_flag": is_dup,
                })
                month_invoiced_total += amount

                # Normal case: a matching bank credit + a shipment record.
                bank_txns.append({
                    "id": stable_id("txn", p["key"], str(m), "sale", str(j)),
                    "sme_id": sme_id,
                    "txn_date": str(inv_date + timedelta(days=random.randint(2, 6))),
                    "description": "Customer payment",
                    "amount": amount,
                    "direction": "credit",
                    "counterparty": invoices[-1]["buyer"],
                    "is_circular_flag": False,
                })
                shipping.append({
                    "id": stable_id("shipment", p["key"], str(m), str(j)),
                    "sme_id": sme_id,
                    "invoice_id": inv_id,
                    "shipped_at": str(inv_date + timedelta(days=random.randint(1, 3))),
                    "carrier": random.choice(["BlueDart", "Delhivery", "Local transporter"]),
                })
                month_real_credit_total += amount

            # --- Fraud-only anomalies, injected into one month ---
            if fraud and m_idx == fraud_month_idx:
                # 1. A large fake invoice: no matching bank credit, no shipment.
                fake_amount = 800000.0
                fake_id = stable_id("invoice", p["key"], "fake")
                fake_number = f"INV-{p['key'][:3].upper()}-{10000 + m_idx * 100 + 99}"
                fake_date = m + timedelta(days=10)
                invoices.append({
                    "id": fake_id,
                    "sme_id": sme_id,
                    "invoice_number": fake_number,
                    "buyer": "Horizon Distributors",
                    "amount": fake_amount,
                    "invoice_date": str(fake_date),
                    "is_duplicate_flag": False,
                })
                month_invoiced_total += fake_amount
                # deliberately: no bank credit, no shipping record for this one

                # 2. A duplicate invoice number reused on a second, smaller
                # invoice (double-billing pattern) — gets its own credit so it
                # isn't also caught by the "no match" check, only by the
                # duplicate-number check.
                dup_amount = round(month_invoice_amounts[0] * 0.4, 2)
                dup_id = stable_id("invoice", p["key"], "dup")
                dup_date = m + timedelta(days=15)
                reused_number = invoices[-2]["invoice_number"] if len(invoices) >= 2 else fake_number
                invoices.append({
                    "id": dup_id,
                    "sme_id": sme_id,
                    "invoice_number": reused_number,
                    "buyer": f"Buyer-{random.randint(100, 199)}",
                    "amount": dup_amount,
                    "invoice_date": str(dup_date),
                    "is_duplicate_flag": True,
                })
                bank_txns.append({
                    "id": stable_id("txn", p["key"], "dup_credit"),
                    "sme_id": sme_id,
                    "txn_date": str(dup_date + timedelta(days=3)),
                    "description": "Customer payment",
                    "amount": dup_amount,
                    "direction": "credit",
                    "counterparty": "Buyer-150",
                    "is_circular_flag": False,
                })
                shipping.append({
                    "id": stable_id("shipment", p["key"], "dup"),
                    "sme_id": sme_id,
                    "invoice_id": dup_id,
                    "shipped_at": str(dup_date + timedelta(days=2)),
                    "carrier": "Local transporter",
                })

                # 3. Circular ring: money leaves to a shell, hops through a
                # second entity, and comes back ~2.5% lighter. The SME's own
                # statement only shows the first and last leg, with two
                # *different* counterparties — the middle hop is only visible
                # in counterparty network data (entity_flows.json). Catching
                # this needs a graph, not a same-name round-trip match.
                loop_amount = 800000.0
                out_date = m + timedelta(days=22)
                hop_date = m + timedelta(days=24)
                back_date = m + timedelta(days=26)
                bank_txns.append({
                    "id": stable_id("txn", p["key"], "circular_out"),
                    "sme_id": sme_id,
                    "txn_date": str(out_date),
                    "description": "Transfer to Shell Trading Co",
                    "amount": loop_amount,
                    "direction": "debit",
                    "counterparty": "Shell Trading Co",
                    "is_circular_flag": True,
                })
                bank_txns.append({
                    "id": stable_id("txn", p["key"], "circular_in"),
                    "sme_id": sme_id,
                    "txn_date": str(back_date),
                    "description": "Received from Delta Exports",
                    "amount": round(loop_amount * 0.975, 2),
                    "direction": "credit",
                    "counterparty": "Delta Exports",
                    "is_circular_flag": True,
                })
                ENTITY_FLOWS.append({
                    "id": stable_id("flow", p["key"], "ring_hop"),
                    "from_entity": "Shell Trading Co",
                    "to_entity": "Delta Exports",
                    "amount": round(loop_amount * 0.988, 2),
                    "flow_date": str(hop_date),
                    "source": "gst_einvoice_network",
                })

            # --- Routine, non-revenue bank activity (doesn't affect checks) ---
            scale_f = max(0.25, min(1.0, p["monthly_revenue"] / 550000))
            routine = [
                ("Salaries", (20000, 60000), 3),
                ("Rent", (10000, 25000), 1),
                ("EMI payment", (8000, 22000), 1),
            ]
            for label, amt_range, times in routine:
              for k in range(times):
                bank_txns.append({
                    "id": stable_id("txn", p["key"], str(m), "debit", label, str(k)),
                    "sme_id": sme_id,
                    "txn_date": str(m + timedelta(days=random.randint(1, 27))),
                    "description": label,
                    "amount": round(random.uniform(*amt_range) * scale_f, 2),
                    "direction": "debit",
                    "counterparty": label,
                    "is_circular_flag": False,
                })
            # Supplier and expense payments. One-way only (money goes out, nothing comes back),
            # so they never form a loop.
            for k in range(random.randint(6, 12) if p["monthly_revenue"] > 200000 else random.randint(2, 4)):
                supplier = f"Supplier-{random.randint(1, 9)}"
                bank_txns.append({
                    "id": stable_id("txn", p["key"], str(m), "supplier", str(k)),
                    "sme_id": sme_id,
                    "txn_date": str(m + timedelta(days=random.randint(1, 27))),
                    "description": f"Payment to {supplier}",
                    "amount": round(random.uniform(15000, 60000) * scale_f, 2),
                    "direction": "debit",
                    "counterparty": supplier,
                    "is_circular_flag": False,
                })

            # --- Legitimate two-way trade (false-positive guard) ---
            # A genuine business buys yarn from a supplier and occasionally
            # gets a small credit note back from the same party. Same
            # counterparty both ways, but amounts and timing don't look like
            # a round trip, so the graph check must not flag it.
            if p["persona_type"] == "genuine" and m_idx == 2:
                bank_txns.append({
                    "id": stable_id("txn", p["key"], "supplier_purchase"),
                    "sme_id": sme_id,
                    "txn_date": str(m + timedelta(days=5)),
                    "description": "Yarn purchase - Kothari Yarns",
                    "amount": 150000.0,
                    "direction": "debit",
                    "counterparty": "Kothari Yarns",
                    "is_circular_flag": False,
                })
                bank_txns.append({
                    "id": stable_id("txn", p["key"], "supplier_credit_note"),
                    "sme_id": sme_id,
                    "txn_date": str(m + timedelta(days=21)),
                    "description": "Credit note - Kothari Yarns",
                    "amount": 12000.0,
                    "direction": "credit",
                    "counterparty": "Kothari Yarns",
                    "is_circular_flag": False,
                })

            # --- GST filing for the month ---
            if fraud:
                # Under-reports relative to what was actually invoiced.
                reporting_factor = random.uniform(0.4, 0.6)
            else:
                reporting_factor = random.uniform(0.92, 1.05)
            declared_revenue = round(month_invoiced_total * reporting_factor, 2)
            gst_filings.append({
                "id": stable_id("gst", p["key"], str(m)),
                "sme_id": sme_id,
                "period": f"{m.year}-{m.month:02d}",
                "declared_revenue": declared_revenue,
                "filed_at": str(m.replace(day=20)),
            })

            # --- Utility bill for the month ---
            # Genuine/thin-file: electricity use scales with real (bank-backed)
            # revenue. Fraud: scales with only a fraction of it, since a chunk
            # of "revenue" (the fake invoice, the round-trip) never reflected
            # real production.
            scale = 300.0
            basis = month_real_credit_total if not fraud else month_real_credit_total * 0.35
            units = round(basis / scale * random.uniform(0.9, 1.1), 1)
            utility.append({
                "id": stable_id("utility", p["key"], str(m)),
                "sme_id": sme_id,
                "period": f"{m.year}-{m.month:02d}",
                "electricity_units": units,
                "bill_amount": round(units * 8.5, 2),
            })

    return bank_txns, gst_filings, invoices, shipping, utility


def gen_entity_flows():
    """Counterparty-to-counterparty flows (as would be seen via the GST
    e-invoice / Account Aggregator network). Mostly ordinary trade between
    buyers and suppliers, plus the one ring hop appended by gen_financials."""
    benign = [
        ("Buyer-128", "Mehta Dyers", 90000.0, "2026-03-20"),
        ("Buyer-111", "Gujarat Packaging", 140000.0, "2026-04-02"),
        ("Kothari Yarns", "Rajkot Cotton Mills", 210000.0, "2026-05-11"),
        ("Delta Exports", "Orbit Logistics", 55000.0, "2026-06-01"),
    ]
    rows = [
        {
            "id": stable_id("flow", a, b, d),
            "from_entity": a,
            "to_entity": b,
            "amount": amt,
            "flow_date": d,
            "source": "gst_einvoice_network",
        }
        for a, b, amt, d in benign
    ]
    return rows + ENTITY_FLOWS


def gen_itr_summaries():
    rows = []
    for p in PERSONAS:
        sme_id = stable_id("sme", p["key"])
        annual_revenue = p["monthly_revenue"] * 12
        if p["persona_type"] == "genuine":
            income, revenue, expense = round(annual_revenue * 0.17), round(annual_revenue * 1.03), round(annual_revenue * 0.86)
        elif p["persona_type"] == "fraud":
            income, revenue, expense = round(annual_revenue * 0.06), round(annual_revenue * 0.45), round(annual_revenue * 0.40)
        else:
            income, revenue, expense = round(annual_revenue * 0.2), round(annual_revenue * 0.95), round(annual_revenue * 0.75)
        rows.append({
            "id": stable_id("itr", p["key"]),
            "sme_id": sme_id,
            "assessment_year": "AY 2026-27",
            "declared_income": income,
            "pnl_revenue": revenue,
            "pnl_expense": expense,
            "balance_sheet_assets": round(revenue * 0.6, 2),
            "balance_sheet_liabilities": round(revenue * 0.35, 2),
        })
    return rows


def gen_lenders():
    lenders = [
        ("Northbridge Bank", "bank", 65, "textiles", 2000000),
        ("Vertex NBFC", "nbfc", 55, None, 1000000),
        ("Capital Trust Bank", "bank", 70, None, 5000000),
        ("Swift Finance NBFC", "nbfc", 50, "trading", 1500000),
        ("Anchor Commercial Bank", "bank", 60, "manufacturing", 3000000),
        ("Horizon Credit NBFC", "nbfc", 45, "services", 800000),
    ]
    return [
        {
            "id": stable_id("lender", name),
            "name": name,
            "lender_type": ltype,
            "min_score": min_score,
            "industry_preference": pref,
            "max_loan_amount": max_amt,
        }
        for name, ltype, min_score, pref, max_amt in lenders
    ]


def gen_industry_macro():
    rows = [
        ("textiles", "up_cycle", True, True, "Export demand up; PLI textile scheme boosting capex"),
        ("trading", "down_cycle", False, False, "Margins compressed by input cost inflation"),
        ("manufacturing", "up_cycle", True, True, "Capex cycle active; PLI-linked investment boost"),
        ("retail", "up_cycle", False, False, "Steady consumption growth, no major capex wave"),
        ("services", "up_cycle", False, True, "Digital adoption tailwind, light capex needs"),
    ]
    return [
        {"industry": industry, "trend": trend, "capex_cycle": capex, "policy_boost": boost, "note": note}
        for industry, trend, capex, boost, note in rows
    ]


def write_json(name: str, data):
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUTPUT_DIR / f"{name}.json"
    with open(path, "w") as f:
        json.dump(data, f, indent=2, default=str)
    print(f"  wrote {len(data) if isinstance(data, list) else 1} record(s) -> {path}")


def main():
    print("Generating PRAMAAN synthetic data (all illustrative, not real data)...")
    bank_txns, gst_filings, invoices, shipping, utility = gen_financials()

    write_json("smes", gen_smes())
    write_json("data_sources", gen_data_sources())
    write_json("bank_transactions", bank_txns)
    write_json("gst_filings", gst_filings)
    write_json("invoices", invoices)
    write_json("shipping_records", shipping)
    write_json("itr_summaries", gen_itr_summaries())
    write_json("utility_bills", utility)
    write_json("entity_flows", gen_entity_flows())
    write_json("lenders", gen_lenders())
    write_json("industry_macro", gen_industry_macro())
    print("Done.")


if __name__ == "__main__":
    main()

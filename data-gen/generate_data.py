#!/usr/bin/env python3
"""
PRAMAAN (CredBridge) synthetic data generator.

Generates JSON fixtures for 3 SME personas, their bank/GST/invoice/shipping/
ITR/utility records, seeded lenders and an industry macro lookup table.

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
    },
    {
        "key": "new_venture_co",
        "business_name": "New Venture Co",
        "industry": "services",
        "persona_type": "thin_file",
        "gstin": "29KLMNO9012P1Z8",
        "owner_pan": "KLMNO9012P",
        "registration_date": "2025-11-10",
        "years_in_operation": 1,
        "onboarding_step": 2,
    },
]

SOURCE_TYPES = ["bank", "gst", "invoices", "shipping", "utility", "marketplace"]

# Which sources are connected/pending/not_connected per persona, matching the
# "4/8 verification steps" dashboard idea (account + business details + identity
# + bank + GST + invoices + shipping + one of utility/marketplace).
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


def gen_bank_transactions():
    rows = []
    for p in PERSONAS:
        sme_id = stable_id("sme", p["key"])
        n_months = 6 if p["persona_type"] != "thin_file" else 3
        base_credit = {"genuine": 180000, "fraud": 150000, "thin_file": 40000}[p["persona_type"]]
        for i, m in enumerate(months_back(n_months)):
            # regular customer payments
            for j in range(random.randint(3, 6)):
                day = random.randint(1, 27)
                amt = round(base_credit * random.uniform(0.15, 0.4), 2)
                rows.append({
                    "id": stable_id("txn", p["key"], str(m), "credit", str(j)),
                    "sme_id": sme_id,
                    "txn_date": str(m + timedelta(days=day)),
                    "description": "Customer payment",
                    "amount": amt,
                    "direction": "credit",
                    "counterparty": f"Buyer-{random.randint(100,199)}",
                    "is_circular_flag": False,
                })
            # routine debits (salaries, rent, utilities, EMI)
            for label, amt_range in [
                ("Salaries", (20000, 60000)),
                ("Rent", (10000, 25000)),
                ("EMI payment", (8000, 22000)),
            ]:
                rows.append({
                    "id": stable_id("txn", p["key"], str(m), "debit", label),
                    "sme_id": sme_id,
                    "txn_date": str(m + timedelta(days=random.randint(1, 27))),
                    "description": label,
                    "amount": round(random.uniform(*amt_range), 2),
                    "direction": "debit",
                    "counterparty": label,
                    "is_circular_flag": False,
                })
            # Apex Traders: inject a circular-payment loop (A -> B -> C -> A)
            if p["persona_type"] == "fraud" and i == n_months - 1:
                loop_amount = 800000.0
                for leg, (frm, to) in enumerate([
                    ("Apex Traders", "Vendor Shell Co"),
                    ("Vendor Shell Co", "Linked Entity Ltd"),
                    ("Linked Entity Ltd", "Apex Traders"),
                ]):
                    rows.append({
                        "id": stable_id("txn", p["key"], "circular", str(leg)),
                        "sme_id": sme_id,
                        "txn_date": str(m + timedelta(days=20 + leg)),
                        "description": f"Transfer {frm} -> {to}",
                        "amount": loop_amount,
                        "direction": "credit" if to == "Apex Traders" else "debit",
                        "counterparty": to if frm == "Apex Traders" else frm,
                        "is_circular_flag": True,
                    })
    return rows


def gen_gst_filings():
    rows = []
    for p in PERSONAS:
        sme_id = stable_id("sme", p["key"])
        n_months = 6 if p["persona_type"] != "thin_file" else 2
        for m in months_back(n_months):
            if p["persona_type"] == "genuine":
                revenue = round(random.uniform(450000, 650000), 2)
            elif p["persona_type"] == "fraud":
                # under-reports revenue relative to bank inflows + invoices
                revenue = round(random.uniform(180000, 260000), 2)
            else:
                revenue = round(random.uniform(60000, 110000), 2)
            rows.append({
                "id": stable_id("gst", p["key"], str(m)),
                "sme_id": sme_id,
                "period": f"{m.year}-{m.month:02d}",
                "declared_revenue": revenue,
                "filed_at": str(m.replace(day=20)),
            })
    return rows


def gen_invoices_and_shipping():
    invoices, shipping = [], []
    for p in PERSONAS:
        sme_id = stable_id("sme", p["key"])
        n = {"genuine": 15, "fraud": 12, "thin_file": 4}[p["persona_type"]]
        for i in range(n):
            inv_id = stable_id("invoice", p["key"], str(i))
            amount = round(random.uniform(40000, 150000), 2)
            is_dup = False
            inv_date = date(2026, random.randint(7, 11), random.randint(1, 27))
            if p["persona_type"] == "fraud" and i in (n - 1, n - 2):
                # duplicate invoice numbers, and one large invoice with no
                # matching bank credit or shipment (fake invoice)
                is_dup = i == n - 1
                if i == n - 2:
                    amount = 800000.0
            invoices.append({
                "id": inv_id,
                "sme_id": sme_id,
                "invoice_number": f"INV-{p['key'][:3].upper()}-{(i % 5) + 1000}",
                "buyer": f"Buyer-{random.randint(100,199)}",
                "amount": amount,
                "invoice_date": str(inv_date),
                "is_duplicate_flag": is_dup,
            })
            # ship every invoice except Apex's fake large one
            skip_shipment = p["persona_type"] == "fraud" and amount == 800000.0
            if not skip_shipment:
                shipping.append({
                    "id": stable_id("shipment", p["key"], str(i)),
                    "sme_id": sme_id,
                    "invoice_id": inv_id,
                    "shipped_at": str(inv_date + timedelta(days=random.randint(1, 5))),
                    "carrier": random.choice(["BlueDart", "Delhivery", "Local transporter"]),
                })
    return invoices, shipping


def gen_itr_summaries():
    rows = []
    for p in PERSONAS:
        sme_id = stable_id("sme", p["key"])
        if p["persona_type"] == "genuine":
            income, revenue, expense = 620000, 3800000, 3180000
        elif p["persona_type"] == "fraud":
            income, revenue, expense = 180000, 1500000, 1320000  # understated vs bank activity
        else:
            income, revenue, expense = 90000, 400000, 310000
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


def gen_utility_bills():
    rows = []
    for p in PERSONAS:
        sme_id = stable_id("sme", p["key"])
        n_months = 6 if p["persona_type"] != "thin_file" else 2
        # Apex claims high production (big invoices) but utility use stays flat/low
        base_units = {"genuine": 1800, "fraud": 400, "thin_file": 250}[p["persona_type"]]
        for m in months_back(n_months):
            units = round(base_units * random.uniform(0.9, 1.1), 1)
            rows.append({
                "id": stable_id("utility", p["key"], str(m)),
                "sme_id": sme_id,
                "period": f"{m.year}-{m.month:02d}",
                "electricity_units": units,
                "bill_amount": round(units * 8.5, 2),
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
        {
            "industry": industry,
            "trend": trend,
            "capex_cycle": capex,
            "policy_boost": boost,
            "note": note,
        }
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
    invoices, shipping = gen_invoices_and_shipping()

    write_json("smes", gen_smes())
    write_json("data_sources", gen_data_sources())
    write_json("bank_transactions", gen_bank_transactions())
    write_json("gst_filings", gen_gst_filings())
    write_json("invoices", invoices)
    write_json("shipping_records", shipping)
    write_json("itr_summaries", gen_itr_summaries())
    write_json("utility_bills", gen_utility_bills())
    write_json("lenders", gen_lenders())
    write_json("industry_macro", gen_industry_macro())
    print("Done.")


if __name__ == "__main__":
    main()

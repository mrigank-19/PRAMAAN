# PRAMAAN (CredBridge)

Portable Digital Business Passport and cash-flow credit bureau for unaudited SMEs.

## What this is

CredBridge lets an SME connect its business records once, with consent, and
receive an explainable, verifiable Digital Business Passport that it can share
with lenders. This repo is the hackathon build.

## Structure

| Folder | Holds |
| --- | --- |
| `database/` | Postgres schema (`schema.sql`) |
| `data-gen/` | Synthetic data generator and generated fixtures |
| `backend/` | Spring Boot app (coming in a later stage) |
| `frontend/` | React app (coming in a later stage) |
| `scoring/` | Python FastAPI scoring service (coming in a later stage) |

## Status

**Stage 0 — Setup.** Schema and synthetic data generator are in place. Backend,
frontend and scoring service come next.

All SME, bank, GST, invoice, ITR and utility data in this project is
**synthetic**, generated for demo purposes. It is clearly labelled as such
wherever it appears in the app.

## Synthetic data

Run the generator:

```bash
cd data-gen
pip install -r requirements.txt
python generate_data.py
```

This writes JSON fixtures to `data-gen/output/`:

- `smes.json` — 3 personas: Sunrise Textiles (genuine), Apex Traders (fraud
  case), New Venture Co (thin-file new business)
- `bank_transactions.json`
- `gst_filings.json`
- `invoices.json`
- `shipping_records.json`
- `itr_summaries.json`
- `utility_bills.json`
- `lenders.json` — 6 seeded lenders with simple criteria
- `industry_macro.json` — illustrative up/down-cycle, capex-cycle and
  policy-boost flags per industry

See `database/schema.sql` for how these map to tables.

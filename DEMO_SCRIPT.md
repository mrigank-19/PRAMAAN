# CredBridge / PRAMAAN — Demo Script

~6-8 minute walkthrough. Two tracks: SME-facing app, then the admin panel.
All data is synthetic (3 demo personas), generated to be internally
consistent so the verification/scoring story holds together.

## 0. Setup before you present

- Start scoring service, backend and frontend (see README).
- Use a fresh incognito window for the signup walkthrough.
- Demo logins (password `demo1234`): sunrise@demo.in, apex@demo.in, newventure@demo.in. Admin: admin@credbridge.demo / admin123.

## 1. The problem (30s, spoken, no screen needed)

Unaudited SMEs in India can't get credit because lenders have no reliable
way to verify their real financial health — no audited books, scattered
paperwork, no shared trust layer. CredBridge builds a **Digital Business
Passport**: a verified, explainable credit profile built from the SME's own
data (GST, bank, invoices, utility bills), cross-checked for consistency
and fraud, and scored by a real ML model — not a lookup table.

## 2. Landing → Signup → Onboarding (1.5 min)

- Open `/`, show the landing page (problem/solution/how it works).
- Click "Get Started" → intro carousel (4 screens) → Signup.
- Fill the signup form → mock OTP (any 6 digits) → lands in Onboarding.
- Walk through the 4 onboarding steps: business details, identity check
  (simulated DigiLocker), connect first data source, consent.
- Say explicitly: "This is where a real Account Aggregator / DigiLocker
  integration would plug in — for the hackathon it's simulated, but the
  verification logic after this point runs on the same shape of data."

## 3. Connect Data + Verification Centre (1.5 min)

- Log in as **sunrise@demo.in** (the clean one).
- Connect Data: connect Utility bills to reach 8/8 and unlock the passport.
- Verification Centre: show the checks running — invoices matched against
  bank credits and shipments, GST filings cross-checked against bank
  inflow, utility use checked against claimed sales volume, bank
  transactions scanned for circular/round-trip patterns.
- All verified, no flags — this is the "boring but trustworthy" SME.

## 4. The fraud story — Apex Traders (1.5 min, the highlight)

- Log in as **apex@demo.in**.
- Verification Centre: point out the flags —
  - a fake invoice with no matching bank credit and no shipment
  - a duplicate invoice number
  - GST under-reporting across several months
  - **a circular money flow found by the transaction graph** (₹8 lakh sent
    to Shell Trading Co, which passes it to Delta Exports, which pays
    ₹7.8 lakh back to the business within 4 days — only visible when the
    business's statement is joined with counterparty network data)
- Go to Credit Profile: show that Apex is **excluded from scoring
  entirely** — no numeric score, flagged for manual review. Say why: "We
  don't give a credit score to a business where we've detected likely
  fraud. No score, not even a low one — that's a deliberate product
  decision, not a missing feature."

## 5. Credit Profile + Scoring explainability (1.5 min)

- Log in as **sunrise@demo.in** (or **newventure@demo.in** for the thin-file story).
- Credit Profile: show base score, macro adjustment (industry up/down
  cycle, capex cycle, policy boost — shown separately and labelled), net
  score, and the ranked factor explanations (SHAP-based — "inflow
  stability helped by 3 points", etc). Emphasize: this is a real trained
  LightGBM model, not a hand-written formula — the explanations come
  straight out of the model via SHAP.
- New Venture Co is a good contrast: thin file (bank only so far):
  it is deliberately NOT scored yet. A score needs identity plus bank, GST,
  invoices and shipping, because a single source can't be cross-checked.
  Connect the rest live and the score appears.

## 6. Dashboard, Passport, Sharing & Access (1 min)

- Dashboard: passport card (blurred until verification is complete, with
  an "N/8 steps completed" indicator), lenders applied count, top 3
  matched lender offers.
- Generate the passport (SHA-256 hash over the verified score + record
  count — tamper-evident).
- Sharing & Access: share the passport with a lender, show it listed,
  revoke it.

## 7. Admin Panel (1.5 min)

- Go to `/admin/login` (admin@credbridge.demo / admin123).
- Overview: platform-wide stats — total SMEs, connected sources, verified
  vs flagged records, registered lenders, passports generated/shared.
- SME Management: table of all 3 SMEs, click into one for the full detail
  view (score, passport status, data sources, every verification record).
- Data Verification: the same checks seen earlier, now aggregated across
  every business in one place, grouped per business and filterable by
  status — this is what a platform operator or fraud analyst would use
  day-to-day.

## 8. Close (30s)

- Recap: verified data → explainable ML score with macro context → fraud
  exclusion built in → a tamper-evident passport the SME controls sharing
  of → an admin layer for platform oversight.
- Roadmap (say, don't demo): real Account Aggregator / DigiLocker / GST
  API integrations, lender-SME matching engine, Spring Boot backend
  replacing the current localStorage mocks, consent/blockchain anchoring
  for passport integrity.

## Fallback

If live demo breaks: the scoring API responses for all 3 personas are
deterministic (fixed random seed in `scoring/train.py` + static fixtures
in `data-gen/output/`), so a re-run from a clean localStorage reproduces
the exact same numbers shown in testing: Sunrise ~100 (net score),
Apex Traders excluded (-1, flagged), New Venture Co not scored until its core sources are connected.

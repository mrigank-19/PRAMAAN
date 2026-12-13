# PRAMAAN: Final Project Report

*(Internally the code is still called "CredBridge" in many places: folder names, Java package `com.credbridge`, env names. PRAMAAN is the product name shown to users.)*

---

## 1. What PRAMAAN is, in one paragraph

Small Indian businesses (SMEs) often can't get loans because they have no audited books. PRAMAAN builds a **Digital Business Passport** for them: the business connects its bank, GST, invoices, shipping and utility records, we **cross-check those sources against each other** to see whether the numbers are real, compute a **cash-flow score** from the verified data, and let the business **share its passport with lenders it chooses**. The passport's fingerprint is written to a blockchain so a lender can prove it was not edited. Lenders decide on their own systems; PRAMAAN only provides trusted evidence.

All data in this build is **synthetic** (made up) until a real source is connected.

---

## 2. Architecture

```
React + TypeScript (Vite)  ──►  Spring Boot 3 (Java 21)  ──►  Postgres (Neon in the cloud, or local)
        browser                          │
                                         ├──►  Python FastAPI scoring service (LightGBM + SHAP + networkx)
                                         └──►  Base Sepolia blockchain (optional; fingerprint only)
```

| Folder | What it does |
|---|---|
| `frontend/` | The website. React + TypeScript, Vite, Tailwind v4, Framer Motion, Recharts. Talks only to the backend. |
| `backend/` | Spring Boot API: login (JWT), roles SME_OWNER and ADMIN, Flyway database migrations, synthetic data connectors, verification rules, passport, sharing/consent, lender matching, loans, admin APIs, audit log. |
| `scoring/` | Stateless Python service. The backend sends one business's records; it returns a score, the reasons, and any fraud finding. |
| `blockchain/` | Hardhat project with the tiny `PassportRegistry.sol` contract plus scripts to deploy locally or to Base Sepolia. |
| `data-gen/` | Script that generates the demo dataset (3 businesses, lenders, macro tables). The backend loads it into an **empty** database on first start. |
| `database/schema.sql` | Reference copy. The real schema is the Flyway files in `backend/src/main/resources/db/migration` (V1 to V9). |

### Main backend pieces (package `com.credbridge`)

| Package | Role |
|---|---|
| `auth`, `security` | Signup/login, JWT, role checks (`/api/admin/**` = ADMIN only, `/api/**` = SME owner). |
| `sme` | Everything an owner does: business details, identity check, data sources, passport card, marketplace, sharing and consent, documents, share links. `SyntheticConnector` makes the fake records. |
| `verification` | `VerificationService`: the cross-checks between sources. |
| `scoring` | `RecordsRepository` reads a business's records; `ScoringClient` calls the Python service. |
| `loan` | Loan applications (read-only tracking). |
| `chain` | `ChainService` anchors passport fingerprints; `VerifyController` serves the public check. |
| `audit` | `AuditService`: the audit log everything important writes to. |
| `admin` | Admin APIs: SME list/detail, overview, analytics, loans, consents, audit, system. |
| `copilot` | Data endpoints for the PRAI assistant. |
| `seed` | `SeedLoader`: fills an empty database with the demo data. |

---

## 3. The data and demo businesses

Three seeded businesses (24 months of data for Sunrise and Apex, 6 for New Venture):

| Business | Login | Story |
|---|---|---|
| **Sunrise Textiles** | `sunrise@demo.in` / `demo1234` | A genuine, healthy business. Starts at **7 of 8** steps; connect **Utility** to reach 8/8 and unlock the passport. Score is high but below 100. |
| **Apex Traders** | `apex@demo.in` / `demo1234` | The fraud case. Its money moves in a circle through shell companies, so it is **excluded from scoring** and flagged. |
| **New Venture Co** | `newventure@demo.in` / `demo1234` | A thin-file business (bank only). **Not scored** until its core sources are connected. |
| **Admin** | `admin@credbridge.demo` / `admin123` | Admin panel at `/admin/login`. |

**New signups start empty.** When someone connects a source, `SyntheticConnector` generates about 6 months of records for them from a random generator seeded by their business ID. So the same account always gets the same numbers, different accounts get different ones, and all sources agree with each other. A real connector (Account Aggregator for bank, GSTN, carriers) would replace only that one class.

Six made-up lenders (Northbridge Bank, Vertex NBFC, Capital Trust Bank, Swift Finance NBFC, Anchor Commercial Bank, Horizon Credit NBFC), each with their own minimum score, industries, years in business, revenue and flag limits.

---

## 4. Verification: "N of 8 steps"

The eight steps are: **account created, business details, identity (DigiLocker, simulated), bank, GST, invoices, shipping, and one of utility or marketplace.**

Cross-checks (in `VerificationService`):
- **Invoices vs bank vs shipping:** each invoice should have a matching bank credit (amount within about 5%) and a shipment. Missing proof means *unconfirmed*; a fake or duplicate invoice means *flagged*.
- **GST vs bank:** the revenue a business declares to GST should line up with money actually received. A big gap is flagged; a close match is verified.
- **Utility vs claimed sales:** electricity use should be plausible for the sales claimed.
- **Circular money flow:** the scoring service's graph check (below).

Each result is **verified, flagged or unconfirmed**. Owners never see flagged details (admin only).

---

## 5. Scoring

### 5.1 When a business gets a score
A score is produced only when **identity is verified, business details are complete, and all four core sources (bank, GST, invoices, shipping) are connected**. One source can't be cross-checked, so a score from it would look more certain than it is. (This was fixed late in the project after a bank-only test business got 84.) The passport still needs all 8 steps. A circular-payment finding is always reported, however little data there is.

### 5.2 How the score is built
1. **Features** (`scoring/features.py`): inflow stability, revenue trend, customer concentration, GST compliance, share of sources verified, flagged-record ratio, utility consistency, duplicate-invoice flag, circular-transaction flag, years in operation.
2. **Model:** a trained **LightGBM** model gives a base score; **SHAP** explains which factors mattered.
3. **Macro layer:** a small adjustment by industry (up-cycle, down-cycle, capex cycle, policy boost). These are **hand-set illustrative tables** in `scoring/data/industry_macro.json`. `scoring/refresh_macro.py` can pull World Bank India data instead, but that was only tested offline.
4. **Calibration:** unchanged up to 70, then eased toward a ceiling of 95, so **no business can reach 100**.
5. **Net score = base + macro adjustment, calibrated.** Bands: Building (under 50), Fair, Good (65+), Excellent (80+).

### 5.3 Fraud rule
`graph_fraud.py` builds a money-flow graph (networkx) from the bank statement plus counterparty flows and looks for short loops (up to 5 hops, closing within 30 days, with 85% to 105% of the money coming back, above ₹1 lakh). If found: **no score, excluded, flagged for manual review, no offers.** It never reads the dataset's hidden fraud label.

### 5.4 Product rule: the reasoning is admin-only
Owners see only the number and a band. The factor breakdown, macro adjustment and anything about *why* the score is what it is appears **only in the admin panel**. No screen tells an owner that doing X will add Y points.

---

## 6. The passport, sharing and consent

- **Passport card** (owner): a wallet-style card with portrait, signature, score, "Sources verified x/8", validity, and a downloadable PDF (browser print). The portrait is a simulated DigiLocker image generated per view and never stored.
- **Issue:** needs 8/8 and a non-excluded score. Issuing stores a record with a SHA-256 fingerprint.
- **Marketplace:** 6 lenders × 2 products = up to 12 offers, with EMI computed from the business's real cash flow. The button says **Apply** (never "Accept" or "pre-approved"). Applying auto-shares the passport with that lender.
- **Access & Consent:** per-lender field scopes, purpose, expiry, revoke and re-grant, share links with QR codes, receipts and an access log.
- **Public verify page** `/verify/<id>` (no login): says verified on blockchain, intact but not anchored, or tampered.
- **Loans are read-only tracking.** Lenders decide on their own systems; there is no lender portal.

---

## 7. Blockchain

- Network: **Base Sepolia** (free test coins). A local Hardhat chain works for development.
- **Only the passport fingerprint goes on chain.** No business data and **no consent records**; consent lives in the audit log.
- Anchoring is optional: with no `BLOCKCHAIN_*` variables the app works and passports are simply "not anchored".
- Verification rebuilds the fingerprint from the stored passport, compares it with the stored hash and the hash on chain. Editing the database breaks the match.
- **Tested only on a local chain.** The public Base Sepolia step was never run from our test environment. Keys go in environment variables only (`npm run wallet` makes a throwaway wallet).

---

## 8. Features by side

### SME owner app (5 tabs + extras)
1. **Passport**: the wallet card and emergence animation (plays once per page load).
2. **Marketplace** (the dashboard): lender offers, filters, Apply dialog.
3. **Financial Health**: Recharts cash-flow charts, top buyers, EMI headroom (35% limit).
4. **Data Sources**: connect sources, upload documents (OCR is simulated), checklist.
5. **Access & Consent**: sharing, links, ledger.
- Top bar: band chip, name menu with **Business Profile**, **Settings**, **Log out**.
- **PRAI** (the assistant): floating button on every owner page. A small model trained in NumPy runs **in your browser** (about 5 MB, loaded when first opened). It answers about details, score, invoices, payments, sharing and activity, and can propose changes that need your password. It never explains score reasoning.
- Landing page, login/signup, a 4-step setup after signup (business, identity, data, consent).
- **Smoothness:** the passport and page data are kept in memory (10 minutes) and refreshed quietly in the background; cleared on logout. **15 minutes idle logs the owner out.**

### Admin panel (7 tabs)
1. **Overview**: key numbers, charts, recent events.
2. **Analytics**: score bands, industry mix, lending, risk charts.
3. **Loan Applications**: read-only tracker by status.
4. **SME Management**: searchable list; opens the **dossier** (`/admin/smes/:id`): passport card, source reconciliation summary, notes/escalation actions (they go only to the audit log; the business is not notified), score breakdown, verification records.
5. **Data Verification**: per-business verification summaries.
6. **Consent & Audit**: ledger of consent and passport events with real data; passport rows show real chain hashes; "Verify Anchor Integrity" checks the newest issued passport.
7. **System**: connectors/API gateway view. Counts and last-sync times are real; **uptime and latency are illustrative** (labelled).
- Admin pages use the same saved-copy caching, cleared on admin logout and after notes.

---

## 9. Design system

- Colours: canvas `#161616`, section `#F6F6F3` (28px corners), card white, dark card `#181616`, **lime `#EBFA52`** (fill with dark text, or text on dark), status green `#1FA05B`, amber `#F0A020`, red `#FF6B4A`, blue `#6F8CFF`, muted `#858474`, borders `#E6E6E0` / `#2A2A2A`.
- Fonts: **Inter Tight** (headlines, numbers), Inter (body), **IBM Plex Mono** (small uppercase labels, IDs), Allura (the signature).
- Rules: titles end with a full stop; a mono label above each card; step chips `[01]`; near-flat (borders, not shadows); never colour alone for status; footer disclaimer on every page; motion 150 to 250 ms.
- Tailwind v4 via the Vite plugin, **no preflight**, scoped reset under `.pm-root`. Old styles sit in a low `legacy` layer. **Gotcha:** `styles/app.css` lists the folders Tailwind scans with `@source`; a new folder must be added there, and Vite must be restarted if classes seem missing.

---

## 10. How to run it

Three terminals (details in `README.md`):
1. **Scoring:** `cd scoring`, `pip install -r requirements.txt`, `python train.py` (once), `python -m uvicorn main:app --port 8000`.
2. **Backend:** `cd backend`, set `DATABASE_URL` (Neon: the **direct** host, not `-pooler`) and `JWT_SECRET` (32+ characters), then `.\mvnw.cmd spring-boot:run`. First start creates the tables and loads the demo data into an empty database. With no `DATABASE_URL` it uses local Postgres on 5432 (`docker-compose.yml`).
3. **Frontend:** `cd frontend`, `npm install`, `npm run dev`, open http://localhost:5173.

Optional blockchain: see `blockchain/README.md`.

**Never commit passwords or private keys.** Rotate any database password that has been pasted into chat.

---

## 11. Testing

- Scoring: `cd scoring && python -m pytest -q tests`.
- Backend end-to-end scripts in `backend/e2e`: `e2e_test.py`, `loans_test.py`, `consent_test.py`, `matching_test.py`, `copilot_test.py`. They need the backend, scoring service and Postgres running, and **a fresh database** (they change state).
- Browser tests (Playwright) were run during development against every screen but live outside the repo, so they are not part of what you push.
- After any redesign, all of the above passed. **Never verified:** your Neon database with all migrations, Base Sepolia anchoring, and the Docker images.

---

## 12. Demo script (suggested order)

1. Landing page, then **Sign up** and walk the 4-step setup; connect the bank and see the passport stay locked and no score appear.
2. Log in as **Sunrise**: connect Utility to reach 8/8, issue the passport, open Marketplace, Apply to a lender.
3. Open the public **/verify** page for that passport.
4. Open **PRAI** and ask "What is my score" or "Who can see my passport".
5. Log in as **Apex**: score on hold, no offers.
6. **Admin**: SME dossier for Sunrise (full breakdown) and Apex (circular-flow finding), Consent & Audit ledger, System connectors.

---

## 13. Known limits and things intentionally out of scope

**By decision:**
- No lender portal; lenders decide on their own systems. No approve, reject or payout in the app.
- Consent is recorded in the audit log, **not on chain**. Only passport fingerprints are anchored.
- No W3C Verifiable Credentials, no SD-JWT, no Polygon.
- No score ever reaches 100.
- Score reasoning is admin-only.
- No voice input in PRAI.

**Simulated or illustrative:**
- All records, DigiLocker identity and portrait, OCR on uploads, Tally and marketplace sources.
- Lender names, offers and rates.
- Macro-industry adjustments (hand-set).
- Admin System uptime and latency numbers.

**Not verified or caveats:**
- Your hosted Neon database with migrations V2 to V9; Base Sepolia anchoring; Docker builds.
- Seed data loads only into an **empty** database; to pick up regenerated data, the database must be wiped first.
- Some old unused files remain (`components/AdminShell.tsx`, `RecordList.tsx`, `pages/Dashboard.tsx`, `CreditProfile.tsx`, `ProgressDots.tsx` and others). They are safe to delete later. Delete `pages/Intro.tsx` too if it is still on your machine.
- The in-memory page cache is per browser tab and not shared.
- The scoring model is trained on synthetic data, so its numbers show how the system works, not real credit risk.

**Roadmap ideas (not built):** real Account Aggregator / GSTN / carrier connectors, real macro data refresh, lender-side API for decisions, production hardening (rate limits, secrets management, monitoring).

---

## 14. Quick glossary

- **SME**: small or medium enterprise.
- **Passport**: the shareable, fingerprinted summary of a business's verified data and score.
- **Anchor**: writing the passport's fingerprint to the blockchain.
- **Account Aggregator / DigiLocker / GSTN**: real Indian data rails the synthetic connectors stand in for.
- **PRAI**: the in-app assistant (formerly "Copilot").
- **SHAP**: a method that shows which inputs pushed a model's score up or down.

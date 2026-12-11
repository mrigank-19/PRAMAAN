-- PRAMAAN (CredBridge) database schema
-- Single Postgres database used by the SME app and the admin panel.

CREATE TABLE smes (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_name   TEXT NOT NULL,
    industry        TEXT NOT NULL,
    gstin           TEXT,
    owner_pan       TEXT,
    registration_date DATE,
    years_in_operation INT,
    persona_type    TEXT, -- 'genuine' | 'fraud' | 'thin_file' (synthetic-data tag only)
    onboarding_step INT DEFAULT 0, -- 0..4, drives onboarding progress
    created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    full_name       TEXT NOT NULL,
    email           TEXT UNIQUE NOT NULL,
    mobile          TEXT,
    password_hash   TEXT NOT NULL,
    role            TEXT NOT NULL DEFAULT 'sme_owner', -- 'sme_owner' | 'admin'
    identity_verified BOOLEAN DEFAULT FALSE, -- simulated DigiLocker PAN/Aadhaar check
    created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE data_sources (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    source_type     TEXT NOT NULL, -- 'bank' | 'gst' | 'invoices' | 'shipping' | 'utility' | 'marketplace'
    status          TEXT NOT NULL DEFAULT 'not_connected', -- 'not_connected' | 'pending' | 'connected'
    connected_at    TIMESTAMPTZ
);

CREATE TABLE bank_transactions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    txn_date        DATE NOT NULL,
    description     TEXT,
    amount          NUMERIC(14,2) NOT NULL,
    direction       TEXT NOT NULL, -- 'credit' | 'debit'
    counterparty    TEXT,
    is_circular_flag BOOLEAN DEFAULT FALSE -- fraud-detection tag for the demo persona
);

CREATE TABLE gst_filings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    period          TEXT NOT NULL, -- e.g. '2026-09'
    declared_revenue NUMERIC(14,2) NOT NULL,
    filed_at        DATE
);

CREATE TABLE invoices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    invoice_number  TEXT NOT NULL,
    buyer           TEXT,
    amount          NUMERIC(14,2) NOT NULL,
    invoice_date    DATE NOT NULL,
    is_duplicate_flag BOOLEAN DEFAULT FALSE
);

CREATE TABLE shipping_records (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    invoice_id      UUID REFERENCES invoices(id),
    shipped_at      DATE,
    carrier         TEXT
);

CREATE TABLE itr_summaries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    assessment_year TEXT NOT NULL, -- e.g. 'AY 2026-27'
    declared_income NUMERIC(14,2),
    pnl_revenue     NUMERIC(14,2),
    pnl_expense     NUMERIC(14,2),
    balance_sheet_assets NUMERIC(14,2),
    balance_sheet_liabilities NUMERIC(14,2)
);

CREATE TABLE utility_bills (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    period          TEXT NOT NULL,
    electricity_units NUMERIC(10,2),
    bill_amount     NUMERIC(10,2)
);

CREATE TABLE verification_results (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    source_type     TEXT NOT NULL,
    status          TEXT NOT NULL, -- 'verified' | 'flagged' | 'unconfirmed'
    detail          TEXT,
    checked_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE industry_macro (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    industry        TEXT UNIQUE NOT NULL,
    trend           TEXT NOT NULL, -- 'up_cycle' | 'down_cycle'
    capex_cycle     BOOLEAN DEFAULT FALSE,
    policy_boost    BOOLEAN DEFAULT FALSE,
    note            TEXT -- illustrative, shown as the "reason" for the macro adjustment
);

CREATE TABLE scores (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    base_score      NUMERIC(5,2) NOT NULL,
    macro_adjustment NUMERIC(5,2) NOT NULL DEFAULT 0,
    net_score       NUMERIC(5,2) NOT NULL,
    reasons         JSONB, -- SHAP-style factor breakdown
    computed_at     TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE passports (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    passport_hash   TEXT NOT NULL, -- SHA-256 of the verified record set, tamper check
    verification_level TEXT, -- e.g. 'confirmed by 3+ sources'
    issued_at       TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE lenders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            TEXT NOT NULL,
    lender_type     TEXT, -- 'bank' | 'nbfc'
    min_score       NUMERIC(5,2),
    industry_preference TEXT,
    max_loan_amount NUMERIC(14,2)
);

CREATE TABLE offers (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    lender_id       UUID REFERENCES lenders(id),
    offer_amount    NUMERIC(14,2),
    interest_rate   NUMERIC(5,2),
    status          TEXT DEFAULT 'indicative', -- 'indicative' | 'applied' | 'accepted' | 'declined'
    created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_bank_txn_sme ON bank_transactions(sme_id);
CREATE INDEX idx_gst_sme ON gst_filings(sme_id);
CREATE INDEX idx_invoices_sme ON invoices(sme_id);
CREATE INDEX idx_verification_sme ON verification_results(sme_id);
CREATE INDEX idx_offers_sme ON offers(sme_id);

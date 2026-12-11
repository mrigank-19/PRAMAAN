-- CredBridge schema. Single Postgres database used by the SME app and admin panel.

CREATE TABLE smes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_name       TEXT,
    industry            TEXT,
    gstin               TEXT,
    address             TEXT,
    owner_pan           TEXT,
    owner_aadhaar_masked TEXT,
    identity_verified_at TIMESTAMPTZ,
    consent_given_at    TIMESTAMPTZ,
    registration_date   DATE,
    years_in_operation  INT,
    persona_type        TEXT,            -- synthetic-data tag only: genuine | fraud | thin_file
    onboarding_step     INT NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID REFERENCES smes(id),
    full_name       TEXT NOT NULL,
    email           TEXT NOT NULL,
    mobile          TEXT,
    password_hash   TEXT NOT NULL,
    role            TEXT NOT NULL DEFAULT 'SME_OWNER',   -- SME_OWNER | ADMIN
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_users_email ON users (lower(email));

CREATE TABLE data_sources (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    source_type     TEXT NOT NULL,       -- bank | gst | invoices | shipping | utility | marketplace
    status          TEXT NOT NULL DEFAULT 'not_connected',  -- not_connected | pending | connected
    connected_at    TIMESTAMPTZ,
    UNIQUE (sme_id, source_type)
);

CREATE TABLE bank_transactions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    txn_date        DATE NOT NULL,
    description     TEXT,
    amount          NUMERIC(14,2) NOT NULL,
    direction       TEXT NOT NULL,       -- credit | debit
    counterparty    TEXT,
    is_circular_flag BOOLEAN NOT NULL DEFAULT FALSE  -- synthetic ground-truth label, never read by detection
);

CREATE TABLE gst_filings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    period          TEXT NOT NULL,
    declared_revenue NUMERIC(14,2) NOT NULL,
    filed_at        DATE
);

CREATE TABLE invoices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    invoice_number  TEXT NOT NULL,
    buyer           TEXT,
    amount          NUMERIC(14,2) NOT NULL,
    invoice_date    DATE NOT NULL,
    is_duplicate_flag BOOLEAN NOT NULL DEFAULT FALSE
);

-- Carrier data arrives independently of uploaded invoices, so invoice_id is a
-- reference, not a foreign key.
CREATE TABLE shipping_records (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    invoice_id      UUID,
    shipped_at      DATE,
    carrier         TEXT
);

CREATE TABLE itr_summaries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    assessment_year TEXT NOT NULL,
    declared_income NUMERIC(14,2),
    pnl_revenue     NUMERIC(14,2),
    pnl_expense     NUMERIC(14,2),
    balance_sheet_assets NUMERIC(14,2),
    balance_sheet_liabilities NUMERIC(14,2)
);

CREATE TABLE utility_bills (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    period          TEXT NOT NULL,
    electricity_units NUMERIC(10,2),
    bill_amount     NUMERIC(10,2)
);

-- Counterparty-to-counterparty flows (GST e-invoice / AA network view). Not
-- owned by any one SME; used to close loops the SME's own statement can't show.
CREATE TABLE entity_flows (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    from_entity     TEXT NOT NULL,
    to_entity       TEXT NOT NULL,
    amount          NUMERIC(14,2) NOT NULL,
    flow_date       DATE NOT NULL,
    source          TEXT
);

CREATE TABLE verification_results (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    source_type     TEXT NOT NULL,
    status          TEXT NOT NULL,       -- verified | flagged | unconfirmed
    detail          TEXT,
    checked_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE industry_macro (
    industry        TEXT PRIMARY KEY,
    trend           TEXT NOT NULL,
    capex_cycle     BOOLEAN NOT NULL DEFAULT FALSE,
    policy_boost    BOOLEAN NOT NULL DEFAULT FALSE,
    note            TEXT
);

CREATE TABLE scores (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    base_score      NUMERIC(6,2) NOT NULL,
    macro_adjustment NUMERIC(6,2) NOT NULL DEFAULT 0,
    net_score       NUMERIC(6,2) NOT NULL,
    excluded        BOOLEAN NOT NULL DEFAULT FALSE,
    detail          JSONB,
    computed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE passports (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    passport_hash   TEXT NOT NULL,
    verification_level TEXT,
    net_score       NUMERIC(6,2) NOT NULL,
    issued_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE lenders (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            TEXT NOT NULL,
    lender_type     TEXT,
    min_score       NUMERIC(5,2),
    industry_preference TEXT,
    max_loan_amount NUMERIC(14,2)
);

CREATE TABLE shares (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id          UUID NOT NULL REFERENCES smes(id),
    lender_id       UUID NOT NULL REFERENCES lenders(id),
    shared_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    revoked_at      TIMESTAMPTZ
);
CREATE UNIQUE INDEX uq_active_share ON shares (sme_id, lender_id) WHERE revoked_at IS NULL;

CREATE INDEX idx_bank_txn_sme ON bank_transactions(sme_id);
CREATE INDEX idx_gst_sme ON gst_filings(sme_id);
CREATE INDEX idx_invoices_sme ON invoices(sme_id);
CREATE INDEX idx_shipping_sme ON shipping_records(sme_id);
CREATE INDEX idx_utility_sme ON utility_bills(sme_id);
CREATE INDEX idx_verification_sme ON verification_results(sme_id);
CREATE INDEX idx_scores_sme ON scores(sme_id, computed_at DESC);
CREATE INDEX idx_passports_sme ON passports(sme_id, issued_at DESC);

-- Loan book: applications made through the platform, their decisions, payouts and outcomes.
-- is_synthetic rows are made-up history so the admin analytics have something to show.
CREATE TABLE loans (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id               UUID REFERENCES smes(id),          -- null for the synthetic portfolio history
    borrower_name        TEXT NOT NULL,
    industry             TEXT NOT NULL,
    lender_id            UUID NOT NULL REFERENCES lenders(id),
    score_at_application NUMERIC(6,2),
    amount_requested     NUMERIC(14,2) NOT NULL,
    amount_disbursed     NUMERIC(14,2),
    interest_rate        NUMERIC(5,2),
    tenor_months         INT NOT NULL DEFAULT 12,
    -- applied | approved | rejected | disbursed (active) | closed (repaid) | defaulted (90+ days overdue)
    status               TEXT NOT NULL CHECK (status IN ('applied','approved','rejected','disbursed','closed','defaulted')),
    days_past_due        INT NOT NULL DEFAULT 0,
    is_synthetic         BOOLEAN NOT NULL DEFAULT FALSE,
    applied_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    decided_at           TIMESTAMPTZ,
    disbursed_at         TIMESTAMPTZ,
    closed_at            TIMESTAMPTZ
);
CREATE INDEX idx_loans_status ON loans(status);
CREATE INDEX idx_loans_disbursed_at ON loans(disbursed_at);
CREATE INDEX idx_loans_industry ON loans(industry);
CREATE INDEX idx_loans_sme ON loans(sme_id);

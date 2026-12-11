-- Blockchain proof of authenticity: only a fingerprint of the passport is anchored on chain.
ALTER TABLE passports
    ADD COLUMN chain_status      TEXT NOT NULL DEFAULT 'not_anchored',  -- not_anchored | pending | anchored | failed
    ADD COLUMN chain_tx          TEXT,
    ADD COLUMN chain_anchored_at TIMESTAMPTZ,
    ADD COLUMN chain_error       TEXT;

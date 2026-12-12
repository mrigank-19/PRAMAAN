-- Part 3 of the SME redesign: uploaded documents (simulated OCR), scoped consent per lender, share links.

-- Consent details on each lender share. Existing rows keep "full passport" (fields NULL) and get a 180-day expiry.
ALTER TABLE shares ADD COLUMN IF NOT EXISTS fields TEXT;            -- comma list of field keys; NULL = full passport
ALTER TABLE shares ADD COLUMN IF NOT EXISTS purpose TEXT;
ALTER TABLE shares ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ DEFAULT (now() + interval '180 days');
ALTER TABLE shares ADD COLUMN IF NOT EXISTS revoke_reason TEXT;     -- owner | expired
UPDATE shares SET expires_at = shared_at + interval '180 days' WHERE expires_at IS NULL;

-- A scoped link the owner can hand to anyone (opened without signing in).
CREATE TABLE IF NOT EXISTS share_links (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id      UUID NOT NULL REFERENCES smes(id),
    token       TEXT NOT NULL UNIQUE,
    fields      TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked_at  TIMESTAMPTZ,
    views       INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_share_links_sme ON share_links(sme_id, created_at DESC);

-- Files the owner uploads. The file is stored; the text reading (OCR) is simulated in this build.
CREATE TABLE IF NOT EXISTS documents (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sme_id        UUID NOT NULL REFERENCES smes(id),
    file_name     TEXT NOT NULL,
    content_type  TEXT NOT NULL,
    size_bytes    INT NOT NULL,
    content       BYTEA NOT NULL,
    doc_type      TEXT NOT NULL,       -- invoice | purchase_order | bank_statement | gst_return | eway_bill | utility_bill | other
    status        TEXT NOT NULL,       -- extracted | needs_review | verified | rejected
    trust         TEXT NOT NULL,       -- high | medium | low
    extracted     TEXT,                -- JSON: number, party, amount, date, accuracy
    note          TEXT,
    uploaded_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    reviewed_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_documents_sme ON documents(sme_id, uploaded_at DESC);

-- Tally (accounting software) joins the list of sources. It is simulated and does not feed the score.
INSERT INTO data_sources (sme_id, source_type)
SELECT id, 'tally' FROM smes
ON CONFLICT (sme_id, source_type) DO NOTHING;

-- When a connected source last refreshed (Resync button).
ALTER TABLE data_sources ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ;
UPDATE data_sources SET last_synced_at = connected_at WHERE last_synced_at IS NULL AND connected_at IS NOT NULL;

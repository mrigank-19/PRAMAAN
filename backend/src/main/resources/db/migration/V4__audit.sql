-- Who did what and when: sharing, revoking, passports, loans, logins. Append-only by convention.
CREATE TABLE audit_events (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    actor_type    TEXT NOT NULL,          -- owner | admin | system
    actor_user_id UUID,
    actor_label   TEXT,                   -- email, kept so the log still reads after a user changes
    sme_id        UUID REFERENCES smes(id),
    action        TEXT NOT NULL,
    detail        TEXT
);
CREATE INDEX idx_audit_at ON audit_events(at DESC);
CREATE INDEX idx_audit_sme ON audit_events(sme_id, at DESC);
CREATE INDEX idx_audit_action ON audit_events(action);

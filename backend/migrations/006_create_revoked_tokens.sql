BEGIN;

CREATE TABLE IF NOT EXISTS public.revoked_tokens (
    token_hash CHAR(64) PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS revoked_tokens_expires_at_idx
    ON public.revoked_tokens (expires_at);

COMMIT;
-- Sign-up with Google or with a Gmail address + password confirmed by an emailed 6-digit code.
-- Google-only accounts have no password. Password sign-ups wait in pending_signups until the code is entered.

ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub ON users (google_sub) WHERE google_sub IS NOT NULL;
-- accounts made before this change keep working
UPDATE users SET email_verified = true WHERE password_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS pending_signups (
  email_lower   TEXT PRIMARY KEY,
  name          TEXT NOT NULL DEFAULT '',
  language      TEXT NOT NULL DEFAULT 'en',
  password_hash TEXT NOT NULL,
  code_hash     TEXT NOT NULL,            -- sha256 of email + code; the code itself is never stored
  attempts      INT NOT NULL DEFAULT 0,   -- wrong codes entered
  sent_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ NOT NULL
);
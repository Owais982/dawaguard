-- Forgot / reset password: a 6-digit code is emailed to the account's Gmail; only its sha256 is stored.
CREATE TABLE IF NOT EXISTS password_resets (
  user_id    BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code_hash  TEXT NOT NULL,
  attempts   INT NOT NULL DEFAULT 0,
  sent_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
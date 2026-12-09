-- DawaGuard accounts: users, login sessions, profile, saved medicines, scan history.
-- Health details (allergies, conditions, notes) are stored encrypted (AES-256-GCM, DATA_ENCRYPTION_KEY).
-- Scan photos are never stored; only what the scan found.

CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  email         TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower ON users (lower(email));

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,               -- sha256 of the cookie token; the token itself is never stored
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS profiles (
  user_id      BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  city         TEXT NOT NULL DEFAULT '',
  language     TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ur', 'rur')),
  birth_year   INT CHECK (birth_year IS NULL OR birth_year BETWEEN 1900 AND 2100),
  save_scans   BOOLEAN NOT NULL DEFAULT true,
  health_enc   BYTEA,                         -- encrypted JSON {allergies, conditions, notes}
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS saved_medicines (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  reg_no     TEXT,
  strength   TEXT,
  notes_enc  BYTEA,                           -- encrypted free text (dose, prescribed by...)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS saved_medicines_user ON saved_medicines (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS scans (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  verdict    TEXT NOT NULL,
  brand      TEXT,
  strength   TEXT,
  batch_no   TEXT,
  expiry     TEXT,
  summary    JSONB NOT NULL,                  -- read + checks (no photo)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS scans_user ON scans (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now());

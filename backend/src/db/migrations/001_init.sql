-- DawaGuard Stage 1 schema.
-- Conventions:
--   * reg_no is TEXT everywhere (DRAP registration numbers can have leading zeros).
--   * Money is NUMERIC(12,2) in PKR.
--   * prices and shop_listings are append-only history tables (see guard triggers below).
--   * Health data and photos are encrypted by the application (AES-256-GCM) before storage;
--     columns ending in _enc hold ciphertext only.

-- ------------------------------------------------------------------ reference data (DRAP)

CREATE TABLE medicines (
  reg_no        TEXT PRIMARY KEY CHECK (reg_no <> '' AND reg_no = btrim(reg_no) AND reg_no !~ '\s'),
  brand         TEXT NOT NULL,
  generic_salt  TEXT NOT NULL,
  strength      TEXT,
  dosage_form   TEXT,
  manufacturer  TEXT,
  licence_no    TEXT,
  category      TEXT,
  is_essential  BOOLEAN NOT NULL DEFAULT FALSE,   -- on NEML 2025
  source        TEXT NOT NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX medicines_brand_idx   ON medicines (lower(brand));
CREATE INDEX medicines_generic_idx ON medicines (lower(generic_salt));

CREATE TABLE prices (
  id             BIGSERIAL PRIMARY KEY,
  reg_no         TEXT NOT NULL REFERENCES medicines (reg_no) ON UPDATE CASCADE,
  pack_size      TEXT NOT NULL CHECK (pack_size <> ''),
  mrp_pkr        NUMERIC(12,2) NOT NULL CHECK (mrp_pkr > 0),
  effective_from DATE NOT NULL,
  source         TEXT NOT NULL,
  collected_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (reg_no, pack_size, effective_from, mrp_pkr)
);
CREATE INDEX prices_lookup_idx ON prices (reg_no, pack_size, effective_from DESC);

CREATE TABLE recalls (
  id           BIGSERIAL PRIMARY KEY,
  reg_no       TEXT,                 -- may be NULL: alerts often concern unregistered/spurious products
  product_name TEXT,                 -- as named in the alert (needed when reg_no is missing)
  batch_no     TEXT,                 -- NULL = all batches
  reason       TEXT NOT NULL,
  alert_date   DATE NOT NULL,
  source_url   TEXT CHECK (source_url IS NULL OR source_url ~* '^https?://'),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (reg_no IS NOT NULL OR product_name IS NOT NULL)
);
CREATE UNIQUE INDEX recalls_dedupe_idx
  ON recalls (coalesce(reg_no, ''), coalesce(lower(product_name), ''), coalesce(batch_no, ''), alert_date);
CREATE INDEX recalls_reg_batch_idx ON recalls (reg_no, batch_no);

-- ------------------------------------------------------------------ online shops

CREATE TABLE shops (
  id                  BIGSERIAL PRIMARY KEY,
  name                TEXT NOT NULL,
  website             TEXT CHECK (website IS NULL OR website ~* '^https?://'),
  cities              TEXT[] NOT NULL DEFAULT '{}',
  licence_no          TEXT,
  physical_address    TEXT,
  phone               TEXT,
  prescription_policy TEXT,
  return_policy       TEXT,
  cold_chain          TEXT NOT NULL DEFAULT 'unknown' CHECK (cold_chain IN ('yes', 'no', 'unknown')),
  complaint_notes     TEXT,
  last_reviewed       DATE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX shops_name_idx ON shops (lower(name));

CREATE TABLE shop_listings (
  id                   BIGSERIAL PRIMARY KEY,
  shop_id              BIGINT NOT NULL REFERENCES shops (id),
  reg_no               TEXT REFERENCES medicines (reg_no) ON UPDATE CASCADE,  -- set by matching (Stage 2)
  listed_name          TEXT NOT NULL,
  listed_strength      TEXT,
  listed_pack_size     TEXT,
  listed_manufacturer  TEXT,
  price_pkr            NUMERIC(12,2) NOT NULL CHECK (price_pkr > 0),
  delivery_fee         NUMERIC(12,2) CHECK (delivery_fee >= 0),
  min_order            NUMERIC(12,2) CHECK (min_order >= 0),
  in_stock             BOOLEAN,
  description_text     TEXT,
  instructions_text    TEXT,
  url                  TEXT CHECK (url IS NULL OR url ~* '^https?://'),
  collected_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  entry_method         TEXT NOT NULL DEFAULT 'feed' CHECK (entry_method IN ('feed', 'admin_form'))
);
CREATE UNIQUE INDEX shop_listings_dedupe_idx
  ON shop_listings (shop_id, coalesce(url, ''), lower(listed_name), coalesce(listed_pack_size, ''), collected_at);
CREATE INDEX shop_listings_reg_idx ON shop_listings (reg_no, collected_at DESC);

-- ------------------------------------------------------------------ users & personal data

CREATE TABLE users (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone                    TEXT UNIQUE,
  email                    TEXT UNIQUE,
  display_name             TEXT,
  language                 TEXT NOT NULL DEFAULT 'ur' CHECK (language IN ('ur', 'roman_ur', 'en')),
  location_history_enabled BOOLEAN NOT NULL DEFAULT FALSE,   -- off unless the user turns it on
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE family_profiles (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  display_name     TEXT NOT NULL,
  relation         TEXT,
  birth_year       SMALLINT CHECK (birth_year BETWEEN 1900 AND 2100),
  health_notes_enc BYTEA,            -- encrypted JSON: allergies, conditions, pregnancy, etc.
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE saved_medicines (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  family_profile_id UUID REFERENCES family_profiles (id) ON DELETE CASCADE,
  reg_no            TEXT REFERENCES medicines (reg_no) ON UPDATE CASCADE,
  custom_name       TEXT,            -- for medicines not (yet) matched to a reg_no
  batch_no          TEXT,
  expiry_date       DATE,
  price_watch       BOOLEAN NOT NULL DEFAULT FALSE,
  notes_enc         BYTEA,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (reg_no IS NOT NULL OR custom_name IS NOT NULL)
);

CREATE TABLE reminders (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  saved_medicine_id UUID NOT NULL REFERENCES saved_medicines (id) ON DELETE CASCADE,
  kind              TEXT NOT NULL CHECK (kind IN ('dose', 'refill', 'expiry')),
  times_of_day      TIME[] NOT NULL DEFAULT '{}',
  days_of_week      SMALLINT[] NOT NULL DEFAULT '{1,2,3,4,5,6,7}',
  dose_text         TEXT,
  starts_on         DATE,
  ends_on           DATE,
  active            BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE scans (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID REFERENCES users (id) ON DELETE CASCADE,
  family_profile_id UUID REFERENCES family_profiles (id) ON DELETE SET NULL,
  barcode_raw       TEXT,
  barcode_format    TEXT,
  extracted         JSONB,           -- pack details read by the vision model (Stage 3)
  verdict           TEXT CHECK (verdict IN ('REGISTERED', 'CAUTION', 'NOT_FOUND_ALERT')),
  reasons           JSONB,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE scan_photos (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id    UUID NOT NULL REFERENCES scans (id) ON DELETE CASCADE,
  side       TEXT,                   -- front / back / strip / barcode
  mime_type  TEXT NOT NULL,
  photo_enc  BYTEA NOT NULL,         -- AES-256-GCM ciphertext; never store plaintext images
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------ import audit log

CREATE TABLE import_runs (
  id          BIGSERIAL PRIMARY KEY,
  kind        TEXT NOT NULL,
  file_name   TEXT NOT NULL,
  file_sha256 TEXT NOT NULL,
  source      TEXT NOT NULL,
  dry_run     BOOLEAN NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('ok', 'ok_with_errors', 'rejected', 'failed')),
  counts      JSONB NOT NULL,
  report      JSONB NOT NULL,
  started_at  TIMESTAMPTZ NOT NULL,
  finished_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------ history guards
-- prices: never updated or deleted. shop_listings: only reg_no (the match result) may change.
-- An admin can deliberately bypass for a data correction with:
--   SET LOCAL dawaguard.allow_history_edit = 'on';

CREATE FUNCTION guard_prices_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF coalesce(current_setting('dawaguard.allow_history_edit', true), '') = 'on' THEN
    RETURN coalesce(NEW, OLD);
  END IF;
  RAISE EXCEPTION 'prices is append-only history: % is not allowed', TG_OP USING ERRCODE = 'P0001';
END $$;

CREATE TRIGGER prices_append_only BEFORE UPDATE OR DELETE ON prices
  FOR EACH ROW EXECUTE FUNCTION guard_prices_history();

CREATE FUNCTION guard_listing_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF coalesce(current_setting('dawaguard.allow_history_edit', true), '') = 'on' THEN
    RETURN coalesce(NEW, OLD);
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'shop_listings is append-only history: DELETE is not allowed' USING ERRCODE = 'P0001';
  END IF;
  IF (to_jsonb(NEW) - 'reg_no') IS DISTINCT FROM (to_jsonb(OLD) - 'reg_no') THEN
    RAISE EXCEPTION 'shop_listings is append-only history: only reg_no may be updated; insert a new row instead'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER shop_listings_append_only BEFORE UPDATE OR DELETE ON shop_listings
  FOR EACH ROW EXECUTE FUNCTION guard_listing_history();

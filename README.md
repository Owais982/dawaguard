# DawaGuard: Stage 1 (data layer)

> **Website version:** the full website (React + Tailwind, Node.js, PostgreSQL, live scanner, accounts, Google Maps) is in `site/`. See `site/README.md`.

DawaGuard is a medicine-safety app for Pakistan. This repository holds the data pipeline (`data/`), the claude.ai artifact version (`web/`), an early TypeScript data layer (`backend/`) and the full website (`site/`).

| Part | Status |
|---|---|
| PostgreSQL schema (DRAP medicines, prices, recalls, shops, listings, users, family profiles, saved medicines, reminders, encrypted scans) | ✅ |
| Importers for DRAP CSV/XLSX files (medicines, prices, recalls) with validation, duplicate and error reports | ✅ |
| Importers for shop data feeds/CSVs (shops, listings) | ✅ |
| Admin form for entering shops and listings by hand | ✅ |
| Automated tests (51) | ✅ |
| Stage 2 to 6 (matching/checks, AI service, app screens, hardening, admin dashboard) | not started |

No website is scraped. Shop data comes only from feeds/CSVs you provide or from the admin form.

```
dawaguard/
  prompts/dawaguard_system_prompt.txt   placeholder, paste the system prompt here (used from Stage 3)
  backend/
    src/db/migrations/001_init.sql      the schema
    src/db/index.ts                     DB access (pg driver; psql fallback for dev)
    src/importers/                      medicines, prices, recalls, shops, listings + shared engine
    src/lib/                            CSV + XLSX readers, field normalizers, AES-GCM encryption
    src/admin/server.ts                 admin entry form
    src/cli/                            migrate + import commands
    test/                               unit + PostgreSQL integration tests, sample fixtures
  OPEN_QUESTIONS.md                     decisions, licences and legal review needed
```

## Setup

Requirements: Node.js 20.12 or newer (22 recommended) and PostgreSQL 13 or newer (developed on 16).

```bash
cd backend
npm install
cp .env.example .env            # then fill in the values below
createdb dawaguard
npm run migrate
```

### Environment variables

| Variable | Needed for | Notes |
|---|---|---|
| `DATABASE_URL` | everything | e.g. `postgresql://user:pass@localhost:5432/dawaguard` |
| `DATA_ENCRYPTION_KEY` | health data, scan photos | 32 random bytes, base64. Generate: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. **Losing it makes encrypted data unreadable. Back it up separately from the database.** |
| `ADMIN_USER`, `ADMIN_PASSWORD` | admin form | Password must be at least 12 characters. Admin pages refuse to start without them. |
| `ADMIN_HOST`, `ADMIN_PORT` | admin form | Default `127.0.0.1:8081`. Put HTTPS in front before exposing it. |
| `DB_DRIVER` | optional | `pg` (default) or `psql` (dev fallback, see below) |
| `TEST_DATABASE_URL` | tests | A throwaway database, **wiped on every test run**. The URL must contain "test". |

`.env` is loaded automatically. Never commit it. No API keys are used in Stage 1.

## Importing data

```bash
npm run import -- <kind> <file.csv|file.xlsx> [--source "label"] [--dry-run] [--strict] [--sheet "Sheet1"] [--json report.json]
```

| kind | Required columns (header names are matched flexibly, see below) |
|---|---|
| `medicines` | reg_no, brand, generic_salt. Optional: strength, dosage_form, manufacturer, licence_no, category, is_essential |
| `prices` | reg_no, pack_size, mrp_pkr, effective_from |
| `recalls` | reason, alert_date, and reg_no or product_name. Optional: batch_no, source_url |
| `shops` | name. Optional: website, cities, licence_no, physical_address, phone, prescription_policy, return_policy, cold_chain, complaint_notes, last_reviewed |
| `listings` | shop (name), listed_name, price_pkr. Optional: reg_no, strength, pack size, manufacturer, delivery fee, min order, in stock, description, instructions, url, collected_at |

Import in this order: **medicines, then prices and recalls, then shops, then listings.** Prices need the reg. no. to exist, and listings need the shop to exist.

Example with your file:

```bash
npm run import -- medicines drap_registered_medicines.csv --source "DRAP registered medicines, downloaded 2026-11-29" --dry-run
npm run import -- medicines drap_registered_medicines.csv --source "DRAP registered medicines, downloaded 2026-11-29"
```

**Always try `--dry-run` first.** It runs every check, including the database checks, inside a transaction that is then rolled back.

### What the importer checks

* **Registration numbers are text and keep their leading zeros.** `000101` stays `000101`. It rejects values that Excel has already damaged, such as `1.01E+05`, values with spaces, and decimals. It warns when an XLSX column stores reg. nos. as *numbers* (Excel has already dropped the zeros), and when a number is shorter than most others in the file (possible lost zeros). It never pads with zeros on its own; it only warns.
* **Duplicates in the file:** an exact repeat is skipped and reported. Two rows with the same key but different data are a *conflict*: neither row is imported and both lines are reported.
* **Re-importing is safe.** Unchanged rows are counted as "unchanged". For medicines, changed values are updated and every field change is listed (old value, then new). A column that is missing from the file leaves existing values untouched.
* **Prices are history and are never overwritten.** A new MRP adds a new row. The database itself blocks `UPDATE` and `DELETE` on `prices` (trigger). If a price for the same reg. no., pack and date already exists with a different MRP, both rows are kept and a warning is shown.
* **Shop listings are history too.** Every observation is a new dated row. Only `reg_no` (the match result) may be changed later. A reg. no. that the shop shows but that isn't in the DRAP table is reported as a red flag, and the listing is stored as unmatched.
* Money: accepts `Rs. 1,250`, `PKR 300`, `300/-`. Dates: **day-first** (`05/03/2026` means 5 March), ISO, `5-Mar-2026`, and Excel date cells. US month-first dates are rejected rather than guessed. A time with no time zone is taken as Pakistan time.
* Files that are not UTF-8 are read as Windows-1252, with a warning (Urdu may be garbled; export as "CSV UTF-8"). Old `.xls` files are rejected with instructions.
* `--strict` rejects the whole file if any row has an error.
* Exit code: `0` ok, `1` imported with row errors, `2` rejected or failed.

Every run (including dry runs) is saved in the `import_runs` table with the full report, and is visible on the admin overview.

**Header names:** each field has a list of accepted header aliases (e.g. `Reg. No.`, `Registration No`, `Reg No` all map to `reg_no`). They are in `src/importers/*.ts`. When we get the real DRAP file, we add its exact headers there.

## Admin form

```bash
npm run admin        # http://127.0.0.1:8081/admin
```

* **Overview:** row counts and recent import runs (click one to see its full report).
* **Shops:** add or update a shop (same validation as the CSV importer).
* **Listings:** record a listing seen on a shop's website. Each save adds a dated record.

Protection: HTTP Basic login, a CSRF token on every form, same-origin check, lock-out after 10 wrong passwords for 15 minutes, all output HTML-escaped, strict Content-Security-Policy, and `no-store` caching. Full admin hardening (per-user accounts, audit log, 2FA) is part of Stages 5 and 6.

## Tests

```bash
createdb dawaguard_test
TEST_DATABASE_URL=postgresql://localhost/dawaguard_test npm test
npm run test:unit      # parsers/validators only, no database needed
npm run typecheck
```

There are 51 tests in four groups:
* CSV, XLSX and field-normalizer edge cases
* importers against a real PostgreSQL database: leading zeros, duplicates, conflicts, idempotency, dry run, strict mode, price history and the append-only triggers, the admin override, recalls without a reg. no., and unmatched listings
* personal data: encryption at rest, tamper detection, deleting a user deletes all their data, defaults (location history off)
* the admin form: login, CSRF, validation errors, HTML escaping, lock-out

Sample files in `test/fixtures/` are **invented data** (brands such as "Samplodol"), not real DRAP records. `scripts/make_xlsx_fixtures.py` regenerates the XLSX samples.

## Notes

* **Privacy by design:** `family_profiles.health_notes_enc`, `saved_medicines.notes_enc` and `scan_photos.photo_enc` hold AES-256-GCM ciphertext only. Encryption is bound to the row (for example `scan:<id>`), so ciphertext copied to another row will not decrypt. Deleting a user cascades to all of their data. Location history defaults to **off**.
* **History correction:** to fix a genuinely wrong historical price, an admin runs `SET LOCAL dawaguard.allow_history_edit = 'on'` inside a transaction. This is deliberate and only affects that transaction.
* **The psql fallback:** the app uses the `pg` driver. If `pg` is not installed, it falls back to driving the `psql` command-line client (dev and test only). Stage 1 was developed and tested this way, because package installs were blocked in the build environment. **Run `npm install` and the tests again with the real `pg` driver before relying on it.** It is the one combination not yet exercised.

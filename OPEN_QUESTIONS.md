# DawaGuard: open questions, approvals and legal review

These are updated at the end of each stage. **★ = I need your answer before Stage 2.**

## A. Decisions for you (Stage 1)

1. ★ **Real DRAP file.** Please send `drap_registered_medicines.csv` (or a sample of the first 50 rows). I built the importer to accept many header spellings, but I have not seen DRAP's actual export. I'll add its exact headers and rerun the tests on it.
2. ★ **Things I added that were not in your list.** Please approve or ask me to remove them:
   * `import_runs` table: stores every import's report, used by the admin overview and later by Stage 6.
   * `scan_photos` table: one scan can have several photos (front, back, strip).
   * `recalls.product_name`: many DRAP alerts are about spurious or unregistered products with no reg. no.
   * `shop_listings.entry_method` (`feed` or `admin_form`).
   * `users.language` (ur, roman_ur or en) and `users.location_history_enabled` (default off).
3. ★ **Recommended addition: `shop_listings.listed_reg_no`.** Right now, if a shop shows a reg. no. that isn't in the DRAP table, we warn and store the listing as unmatched, so the number the shop *claimed* is lost. Keeping it would let Stage 2 flag "shop shows a reg. no. that DRAP doesn't have", which is a strong fake-medicine signal. Shall I add it?
4. **Medicine change history.** When a re-import changes a medicine (for example the manufacturer), the `medicines` row is updated and the change is recorded in that import's report. If you want a full per-field history table (`medicine_history`), I can add one.
5. **Conflicting duplicates** (same reg. no. with different data in one file) are rejected entirely rather than "first one wins". Is that OK? It's the safer choice for a safety app.
6. **Dates are read day-first** (`05/03/2026` = 5 March). US-style dates are rejected. Confirm that this matches DRAP's files.
7. **Blank cells:** if a column exists in the file but a cell is blank, the stored value becomes empty. If a column is missing from the file entirely, existing values are kept. Confirm.
8. **Pack sizes** are stored exactly as written (`10x10's`, `20's`, `60ml`). I'll normalise them in Stage 2 for comparing to MRP. Confirm that's fine.

## B. Services and costs (ask before choosing)

9. **Maps:** Google Places API (paid per request) or OpenStreetMap (free, needs attribution; data in some Pakistani cities may be thin). Needed by Stage 4.
10. **User sign-in:** not designed yet. Phone OTP is natural for Pakistan but needs a paid SMS provider. Alternatives: email magic link, or no account (data on the phone only, with optional backup).
11. **Hosting and backups:** where will PostgreSQL run? Pakistani data-residency expectations may matter (see C). The encryption key should eventually live in a key manager (KMS), which is usually a paid service.
12. **Anthropic API usage** starts in Stage 3, billed per token. Images (pack photos) cost more than text. I'll add usage caps.

## C. Needs a licence, permission or legal review

13. **DRAP data reuse.** Confirm that DRAP's registration, price and alert data may be republished in a commercial or free app, and how it must be attributed. Don't use DRAP's name or logo in a way that suggests endorsement.
14. **Price data (MRP).** Which official source (DRAP price notifications/SROs) will we use, and in what file format? The MRP shown in the app must say where it came from and its date.
15. **DRAP alerts and recalls** are published on DRAP's website (often as PDFs). Per your rule, no scraping without permission. Until then, recalls come from CSVs you prepare, or from a feed if DRAP grants access.
16. **NEML 2025:** we need the official list as a file to set `is_essential`.
17. **Online shop data:** written permission or an official feed from each shop. Check each site's terms before recording listings by hand at scale.
18. **Shop trust scores (Stage 2).** Publishing a low score for a named business carries defamation risk. Get legal review of the wording, the criteria, and a process for a shop to dispute its score. We will never say "100% genuine".
19. **Health data and privacy law.** Review against Pakistan's current personal-data-protection rules and PECA 2016. The review should cover health data (sensitive), children's data (family profiles), consent screens, retention, and the right to delete. Note that from Stage 3, user messages and pack photos are sent to Anthropic, which must be disclosed and consented to.
20. **Medical disclaimer and liability:** the wording "information only, not a diagnosis; confirm with a doctor or pharmacist" should be reviewed by a lawyer and a pharmacist, in Urdu and English.
21. **Barcodes and serialisation:** does DRAP require GS1 DataMatrix codes on packs, and is there a verification database or track-and-trace API we could get access to? That would be much stronger than reading pack text.
22. **Emergency numbers** (Rescue 1122, Edhi 115): confirm they are current and which numbers apply in each province or city before Stage 4.

## D. Medicine reference (added 29 Nov 2026)

23. ★ **Pharmacist review.** The built-in reference (440 entries in `web/medicines.json`, generated from `data/meds_*.py`) has patient information written with AI help from standard references. A licensed pharmacist must review it before public launch, especially warnings, interactions and brand names.
24. **WHO licence.** The WHO Model List of Essential Medicines 2025 is CC BY-NC-SA 3.0 IGO: credit is shown in the footer. If DawaGuard becomes commercial (ads, fees), get legal advice or permission from WHO.
25. **DRAP register.** DRAP's Registered Drugs Index is search-only and its disclaimer forbids using it as a reference, for research or for statistical analysis, so it was not harvested. Request DRAP's register data officially (letter or Right of Access to Information request) for real registration checks.
26. **Pakistan NEML 2025.** DRAP's PDF is a scanned image, so it couldn't be read automatically. Attach the PDF and I can transcribe it and mark the medicines on Pakistan's list.
27. **Shop prices.** Dawaai's terms forbid reusing its content without written permission and only allow links to its home page. Automatic comparison needs a feed or written permission from each pharmacy.

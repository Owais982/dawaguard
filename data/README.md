# DawaGuard data: how to add more medicines

All data the page shows is built from the Python files in this folder into small per-letter files in `web/data/`.

| File | What it holds | How to add |
|---|---|---|
| `meds_a.py` … `meds_d.py` | Medicine reference: uses, how to take, side effects, warnings, Pakistani brands | Add a tuple to any list (or a new `meds_e.py` and import it in `build.py`) |
| `shop_prices.py` | Online pharmacy price snapshot | Add rows to `DVAGO` / `MERI` / `DWATSON`, or a new list in `build_prices.py`; map brands in `BRAND_TO_GENERIC` |
| `alerts.py` | DRAP fake / recall alerts | Add a row per product and batch |

Then rebuild:

```bash
cd dawaguard/data
python3 build_all.py
```

and publish `web/index.html` plus everything in `web/data/`.

## Capacity

- **Split files:** each letter file can be up to 32 MB, and the page loads only the letter being searched. The full DRAP register (90,000+ products) and tens of thousands of shop prices fit comfortably.
- **Built-in database** (DRAP files uploaded on the Data screen): 25,000 documents of up to 256 KB each. DawaGuard packs 700 medicines per document, so about 130 documents hold the full register. There is also an overall size cap that isn't published; the Data screen shows "Storage is full" if it is reached.
- **Beyond that:** move the data to the PostgreSQL backend in `backend/` (needs hosting).

## DRAP product + price list (drap_list.py)
- 462 rows supplied by the user on 2026-11-30 (the "Pharmaceutical Prices in Pakistan" dataset: DRAP maximum retail prices, June 2021).
- `drap_build.py` cleans them into 343 products (one per Reg. No.) and 446 prices (duplicate pack rows removed). It splits ingredients, strength and dosage form, fixes spelling ("Amoxycillin", "Esomperazole", ...), and fills in names the source cut short. Run `python3 drap_build.py` to see the check report.
- Output: `web/data/drap-list.json`, loaded by the page in place of the invented sample data.
- The list is partial and dated: a medicine missing from it is shown as "not confirmed", never "not registered", and prices are labelled June 2021.
- To add more rows, paste them into `ROWS` in the same `reg|company code|brand|formula|pack|MRP` format, add any new company to `C`, and run `build_all.py`.

## Online pharmacy listing dataset (listing_dataset.py)
- `sources/opendata_pk_pricing.csv`, supplied by the user on 2026-11-30 ("Pharmaceutical product pricing and availability in Pakistan", Open Data Pakistan). It has 1,630 rows covering brands U–Z only, with no date, no Reg. No. and usually no strength.
- Cleaning: 540 rows with swapped columns fixed, 706 duplicates and 8 junk prices removed, leaving 913 listings for 496 brands.
- Shown as shop prices labelled "Online pharmacy (dataset) · date unknown", and never used as proof of registration. Only one brand (Xenocit) is also in the DRAP list; there the DRAP record is kept and the shop price shown next to it.

## MedInfoBase snapshot of DRAP official prices (main source)
- `sources/medinfobase_prices_2026-11-29.csv`, downloaded by the user from https://medinfobase.com/price-observatory/data/ on 2026-11-30. It has 20,672 packs and 16,560 products, all with DRAP registration numbers, and prices effective 2024-07 to 2026-11.
- Terms: "Free for non-commercial research and journalism with attribution; commercial re-use requires permission." The page credits "MedInfoBase and DRAP" with a link. Ask info@medinfobase.com before any commercial use.
- Merge (`drap_build.dataset()`):
  - The MedInfoBase record wins for any Reg. No. it has (95 of the 343 products in the 2021 list).
  - 2021 prices for the same pack are kept as older prices (126 of them).
  - The 248 products only in the 2021 list are kept and labelled June 2021.
  - Total: 16,808 products and 21,092 prices.
- `drap-list.json` uses a compact format (format 2): generic, company and form names are stored once, and rows are arrays. It is 1.7 MB, about 400 KB compressed, and the page decodes it in `decodeList()`.
- To refresh, download a new data.csv, save it in `sources/`, update `MIB_FILE` in `drap_build.py`, and run `build_all.py`.

## Pharmacy maps (osm_build.py)
The Pharmacy tab draws its own map from OpenStreetMap data, because the artifact page can't load map tiles, embedded maps or outside data. Add one file per city:
1. Open https://overpass-turbo.eu, paste the query below (change `Lahore` to the city), and click **Run**.
2. Click **Export**, then **raw OSM data** (download). Save the file as `data/sources/osm/<city>.json`, e.g. `lahore.json`.
3. Run `python3 build_all.py`. This writes `web/data/map-<city>.json` and lists the city in `manifest.json`.

```
[out:json][timeout:180];
{{geocodeArea:Lahore}}->.city;
(
  nwr["amenity"="pharmacy"](area.city);
  nwr["healthcare"="pharmacy"](area.city);
  node["place"~"^(suburb|neighbourhood|quarter)$"](area.city);
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary)(_link)?$"](area.city);
);
out geom;
```
Data © OpenStreetMap contributors, ODbL. The credit is shown on the map. Coverage of Pakistani pharmacies in OpenStreetMap is incomplete, so the page always offers the Google Maps buttons as well.

## Batches seen on genuine packs (known_batches.py)
- Stored exactly as supplied, with no DRAP cross-check. The first 6 were added on 2026-12-03 and were bought on a doctor's prescription from a registered pharmacy: surbex Z 68225XV, motilium 10mg BA0211, ARIPIP 15mg R22AE, Augmentine (co-amoxiclav) 625mg 792P, KEMPRO 5mg 1421, INDERAL (propranolol HCI) 10mg 268D076.
- What the scanner does:
  - Same batch on the same medicine: a green "Batch matches a known genuine batch" box, which still advises a Mehfooz Dawa check. The medicine is matched by name; for example, "Augmentine" matches "Augmentin".
  - Same batch on a different medicine: a warning.
  - Medicine name not readable: an info line only.
- Fake or recalled batches go in `alerts.py`.
- Added 2026-12-04 (used on a doctor's prescription, bought from a verified pharmacy): entamizole 872624XV, collagen NCG244, maxzoom MX097, vitamax women VMW305, polyfax 20m 9R8E, ginkgo focus GKF032.
- To add more, append a line to `ITEMS` and run `build_all.py`.

## Detailed medicine guides (kb_build.py)
- Each guide is a text file in `data/kb/`, kept exactly as supplied, with an entry in `META` in `kb_build.py` (title, brands, ingredients, author, date).
- Guides appear on the search page as a "Detailed guide" card. Ask AI reads them first through its `medicine_guide` tool and follows each guide's own safety rules, while keeping its short answer + one advice format.
- Guides: Rigix 10mg (Cetirizine), Panadol Extra (Paracetamol + Caffeine), Calpol 500mg (Paracetamol), Pharmedic Paracetamol 500mg (matched when both "Pharmedic" and "paracetamol" are named), Risek 40mg (Omeprazole; matched by "Risek 40", so a Risek 20 question does not pull it), Brufen 200mg (Ibuprofen; matched by "Brufen 200"), Motilium 10mg (Domperidone; matched by "Motilium") and AZM 250mg (Acetazolamide; matched by "AZM 250" or "acetazolamide", never by "AZM" alone, which often means azithromycin), Gravinate 50mg (Dimenhydrinate; matched by "Gravinate" or "dimenhydrinate"), Zestril 10mg (Lisinopril; matched by "Zestril" or "lisinopril"), Rivotril 2mg (Clonazepam; matched by "Rivotril" or "clonazepam") and Nuberol Forte (Paracetamol + Orphenadrine; matched by "Nuberol Forte" or both ingredients, never by "Nuberol-P Forte", a paracetamol syrup), Bepsar 50mg (Losartan; matched by "Bepsar", "Bepser" or "losartan"), Dicloran 50mg (Diclofenac; "Dicloran" or "diclofenac"), Nimesil 100mg (Nimesulide; Nimesil, Nimsel, Nimusil, Mesulid, "Nims 100" or "nimesulide", not "Nims" alone, which would also match Nimstat, a nystatin antifungal) and Ponstan 250mg (Mefenamic acid; "Ponstan" or "mefenamic"), all by @Nabia, 2026-12-04. Calpol is matched by brand only, so a plain "paracetamol" or "Panadol" question does not pull it. A guide matches only when the question names the whole brand ("Panadol Extra", not just "Panadol") or every ingredient of a combination.
- **Scanner, verified list:** a scanned pack whose brand (plus strength, when the guide's id has one, e.g. Brufen 200 but not Brufen 400) matches a guide, or a medicine on the recorded genuine packs list (`batches.json`), gets the green "Verified medicine" result with no batch number and no Reg. No. needed. The guide card is shown under the result. Still checked: DRAP alerts for the whole product or for the same dosage form (a medicine with DRAP-flagged batches still says "do not use until confirmed" when its batch can't be read), expiry, and visible pack problems (blurred print, spelling mistakes, no printed price). A DRAP alert or an expired pack turns the result red; smaller things (blurred print, spelling mistakes, no printed price) keep "Verified medicine" and are listed in the banner under "Please also check this on the pack". An expired pack shows "Expired: do not use" (not "report to DRAP"), with a box to correct the expiry date if the photo was misread; the vision prompt is told never to take the Mfg date as the expiry. Tests: `web/browser-test-verified-scan.mjs`.
- **Ask AI, verified list:** the `verified_medicine` tool tells the chatbot whether a medicine is on the verified list (guide brands, strength-checked, plus recorded genuine packs; tolerant of spellings such as "Augmentine"), with the recorded pack price, batch and source, and any DRAP alerts. An empty query lists every verified medicine. The prompt gives the chatbot today's date for expiry questions, tells it that verified medicines need no batch check but still must not be expired or under a DRAP alert, and makes recorded-pack prices the fallback when DRAP has no price. Tests: `web/browser-test-chat-verified.mjs`.
- **Ask AI, medicines for a condition:** `build_all.py` writes `web/data/conditions.json` (every reference medicine with its category, uses, Pakistani brands and prescription flag). The `medicines_for_condition` tool searches it by condition, understanding English, Roman Urdu and Urdu words (BP, bukhar, sugar, khansi, تیزابیت…), skips drugs for the opposite problem (glucagon for "sugar", fludrocortisone for high BP) and "hay fever" allergy tablets for "fever", and lists guide medicines first. The chatbot then names 3–5 options (e.g. losartan/Bepsar, lisinopril/Zestril, amlodipine/Norvasc for high BP). For prescription medicines it says the doctor chooses which one and the dose, never picks one for the person, and its advice line gives the next step and the danger signs. Tests: `web/browser-test-chat-conditions.mjs`.
- **Ask AI instructions (SYSTEM in index.html)** are built around intent, not one rule per question: step 1 works out what the person really wants (real/fake, uses, how to take, combinations, which medicine for a problem, a situation, price, batch/expiry) whatever the wording or language; step 2 says which tool gives the facts; step 3 gives the solution (practical steps for situations, well-established general guidance when the data has nothing specific, an honest "no reliable answer" plus the best next step only when there truly is nothing). It never mentions batch numbers unless asked. Seven worked examples (fake/real in English and Roman Urdu, missed dose, two painkillers, BP tablets, price, child swallowed tablets).
- **Scanner name/print tolerance:** brand names match with one letter missing, extra or different in the first word (`nearName`: Entamizol DS = entamizole, Augmentine = Augmentin), for recorded packs and, when nothing matches exactly, for DRAP list names. Company names ignore Ltd./Limited, (Pvt.), (Pakistan), Labs/Laboratories, Pharma/Pharmaceuticals (`sameCompany`). Spaces inside a photo-read batch are removed ("872624 XV"). A photo marked as loose tablets but with a printed name and batch is treated as a strip.
- To add another guide, save it as `data/kb/<id>.txt`, add its `META` entry, and run `build_all.py`.

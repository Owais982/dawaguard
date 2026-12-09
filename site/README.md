# DawaGuard website

DawaGuard helps people in Pakistan check medicines: scan a pack (live camera or photo), compare prices with DRAP's maximum retail prices, see DRAP fake and recall alerts, read the team's medicine guides, ask questions in English, Urdu or Roman Urdu, find pharmacies on Google Maps, and keep a private profile.

Stack: **React + Tailwind CSS** (client), **Node.js + Express** (server), **PostgreSQL** (accounts). Plain JavaScript throughout.

```
site/
  client/        React website (Vite, Tailwind)
  server/        Express API: medicine data, scanner checks, chatbot, accounts
    data/        medicine data (JSON, built by ../data/build_all.py)
    src/ai/      AI layer: test mode, Claude, Gemini
    src/lib/     medicine logic and scanner rules
    src/routes/  API routes
    src/db/      PostgreSQL connection, migrations, encryption
    test/        server tests (node --test)
  e2e/           browser tests of the whole site (Playwright)
```

## Run it on your computer

Needs Node.js 20 or newer and PostgreSQL 14 or newer.

```bash
cd site
npm run install:all
cp .env.example .env          # then fill it in (see below)
createdb dawaguard            # or create the database in your PostgreSQL tool
```

Development (one command; the website reloads as you edit, the server restarts on change):

```bash
npm run dev            # website on http://localhost:5173, API on http://localhost:8080, reads .env
```

Without a `.env` file it still starts, in test mode with accounts switched off.

Production-style (one server serves the website and the API):

```bash
npm run build
set -a; . ./.env; set +a; npm start               # http://localhost:8080
```

The database tables are created automatically on start (or run `npm run migrate`).

## Settings (environment variables)

Every secret comes from the environment; nothing is written in the code. See `.env.example`.

| Variable | What it does |
|---|---|
| `DATABASE_URL` | PostgreSQL connection. Without it, accounts and profiles are switched off and the rest of the site still works. |
| `DATABASE_SSL` | `true` for hosted databases that need SSL. |
| `DATA_ENCRYPTION_KEY` | 32 random bytes (base64) used to encrypt health details. Required when `DATABASE_URL` is set. Back it up: without it, saved health details cannot be read. |
| `AI_PROVIDER` | `mock` (free test mode, default), `anthropic` or `gemini`. |
| `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` | Key for the chosen AI service. |
| `AI_MODEL` | Optional model name. Defaults: `claude-sonnet-5-5`, `gemini-2.5-flash`. |
| `GOOGLE_MAPS_EMBED_KEY` | Google Maps Embed API key for the pharmacies map. Without it, the page shows a button that opens Google Maps instead. |
| `TRUST_PROXY` | `true` behind a host's proxy, so rate limits see real visitor addresses. |
| `PORT` | Port to listen on (default 8080). |

## Choosing the AI service

The chatbot and the scanner use an AI service. The site runs without one in **test mode** (`AI_PROVIDER=mock`): every page works, the chatbot lists what DawaGuard's data says, and real photos get a "test mode" message.

Every chat answer and every pack scan is a paid call to the AI service. To switch one on, set two variables and restart:

```bash
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=...        # from console.anthropic.com
# or
AI_PROVIDER=gemini
GEMINI_API_KEY=...           # from Google AI Studio
```

Both use the same prompts and the same 10 tools, so the chatbot answers from DawaGuard's data (guides, DRAP prices and alerts, recorded packs, condition search) and never from the AI's memory for prices, registration or alerts. The Claude setup is the one the DawaGuard tool was tested with. After switching, ask the questions you care about and scan a few packs to confirm the answers.

The scanner's verdict is always decided by DawaGuard's own rules (`server/src/lib/medicines.js`). The AI only reads what is printed on the pack.

## Google Maps key

1. In Google Cloud Console, create a project, add a billing account (Google requires one even for free use), and enable **Maps Embed API**.
2. Create an API key and **restrict** it: *Application restrictions → Websites* (your site's address) and *API restrictions → Maps Embed API*. The key is visible in the browser, so the restriction is what protects it.
3. Set `GOOGLE_MAPS_EMBED_KEY` and restart.

## Live scanner

The Scan page opens the back camera (the browser asks the visitor for permission first). It watches small frames on the phone and takes the photo by itself after about 1.2 seconds of a steady, sharp, well-lit picture. Only that photo, shrunk to at most 1600 px, is sent to the server. The video never leaves the phone and photos are never stored.

- If the batch number isn't visible, the scanner asks for the back of the pack (a second photo) or a typed batch number.
- After three empty pictures in a row, automatic capture pauses so the AI is not called again and again; "Take photo now" still works.
- Browsers only allow the camera on **https** sites (and on localhost).

## Accounts and privacy

- Passwords are hashed with bcrypt. A login is a random token in an httpOnly, SameSite cookie, and only its SHA-256 is stored in the database.
- Health details (allergies, conditions, notes) and notes on saved medicines are encrypted with AES-256-GCM before they are stored.
- Scan history keeps what the scan found, never the photo. Users can switch it off, clear it, download all their data, or delete their account (which deletes every row that belongs to them).
- Changes need a JSON request body, which together with SameSite cookies blocks cross-site form attacks. Login and sign-up allow 10 tries a minute per address, and AI calls 30 a minute.
- Security headers via Helmet. The camera and location are allowed for this site only, and frames are allowed only from Google Maps.

## Medicine data

The server loads its data from `server/data/*.json` at start-up. These are the same files the DawaGuard tool uses, built by the Python scripts in `../data`:

- DRAP products and prices: MedInfoBase snapshot of DRAP prices, 29 Nov 2026, plus DRAP's June 2021 list.
- 50 DRAP fake and recall alerts.
- The medicine reference (WHO Essential Medicines List 2025 plus medicines common in Pakistan).
- Online shop prices.
- 16 team guides by @Nabia.
- 12 recorded genuine packs.

DRAP has no public API, so the data is refreshed by rebuilding the files:

```bash
npm run sync-data      # runs ../data/build_all.py and copies the files into server/data
```

Then restart the server. The DRAP list is not the full register, so the site never says a medicine is "unregistered", only that it is not in DawaGuard's list yet.

MedInfoBase allows reuse for non-commercial purposes. If DawaGuard becomes commercial, ask info@medinfobase.com first.

## Tests

```bash
npm test                    # server: scanner rules, chatbot tools, Claude/Gemini adapters, API, accounts (needs TEST_DATABASE_URL)
npm run test:e2e            # whole site in a browser, including the live camera (needs the site running; BASE=http://localhost:8080)
```

`TEST_DATABASE_URL` must point to an empty test database. The tests drop and recreate its tables.

## Deploying

Any host that runs Node.js 20+ and offers PostgreSQL works (no Docker needed). On the host:

```bash
cd site
npm run install:all
npm run build          # builds the website into client/dist
npm start              # one server: website + API on $PORT
```

On Render, Railway or a similar host:
1. Create a PostgreSQL database.
2. Create a Node web service from this repository.
   - Root folder: `site`
   - Build command: `npm run install:all && npm run build`
   - Start command: `npm start`
3. In the dashboard, set the variables from `.env.example`, including `NODE_ENV=production` and `TRUST_PROXY=true`.

Serve the site over **https**, which the camera requires (these hosts do it automatically).

/**
 * Admin pages (Stage 1 scope): enter shops and shop listings by hand, view import reports.
 * Protected by HTTP Basic auth (ADMIN_USER / ADMIN_PASSWORD) + CSRF token on every form.
 * Binds to 127.0.0.1 by default. Put it behind HTTPS before exposing it anywhere.
 */
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { connect, type Db } from '../db/index.ts';
import { optionalEnv } from '../config.ts';
import { parseShop, upsertShop, shopColumns } from '../importers/shops.ts';
import { insertListing, listingColumns, parseListing, UnknownShopError } from '../importers/listings.ts';

export interface AdminOptions {
  db: Db;
  user: string;
  password: string;
}

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const sha = (s: string) => createHash('sha256').update(s).digest();
const safeEq = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));

const LABELS: Record<string, string> = {
  name: 'Shop name *', website: 'Website', cities: 'Cities (separate with ;)', licence_no: 'Licence no.',
  physical_address: 'Physical address', phone: 'Phone', prescription_policy: 'Prescription policy',
  return_policy: 'Return policy', cold_chain: 'Cold chain (yes/no/unknown)', complaint_notes: 'Complaint notes',
  last_reviewed: 'Last reviewed (YYYY-MM-DD)', shop: 'Shop *', reg_no: 'DRAP Reg. No. (if shown by shop)',
  listed_name: 'Product name as listed *', listed_strength: 'Strength', listed_pack_size: 'Pack size',
  listed_manufacturer: 'Manufacturer', price_pkr: 'Price (PKR) *', delivery_fee: 'Delivery fee (PKR)',
  min_order: 'Minimum order (PKR)', in_stock: 'In stock (yes/no)', description_text: 'Description text (copy exactly)',
  instructions_text: 'Instructions text (copy exactly)', url: 'Product URL', collected_at: 'Checked at (blank = now)',
};
const TEXTAREAS = new Set(['description_text', 'instructions_text', 'complaint_notes', 'prescription_policy', 'return_policy', 'physical_address']);

function page(title: string, body: string, flash = ''): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)} - DawaGuard admin</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font:15px/1.45 system-ui,sans-serif;margin:0;color:#1d2433;background:#f6f7f9}
header{background:#0f5132;color:#fff;padding:10px 20px}header a{color:#fff;margin-right:16px;text-decoration:none}
main{max-width:1100px;margin:20px auto;padding:0 20px}table{border-collapse:collapse;width:100%;background:#fff;font-size:13px}
td,th{border:1px solid #dde1e6;padding:5px 7px;text-align:left;vertical-align:top}th{background:#eef1f4}
form.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px 18px;background:#fff;padding:16px;border:1px solid #dde1e6}
label{display:block;font-size:13px;font-weight:600}input,textarea,select{width:100%;box-sizing:border-box;padding:6px;border:1px solid #b8bfc8;border-radius:4px;font:inherit}
textarea{min-height:70px}.err{color:#b02a37;font-size:12px}.flash{padding:10px;border-radius:4px;margin-bottom:14px}
.ok{background:#d1e7dd}.bad{background:#f8d7da}.warn{background:#fff3cd}button{background:#0f5132;color:#fff;border:0;padding:9px 18px;border-radius:4px;font:inherit;cursor:pointer}
pre{background:#fff;border:1px solid #dde1e6;padding:12px;overflow:auto;font-size:12px}</style></head>
<body><header><strong>DawaGuard admin</strong> &nbsp; <a href="/admin">Overview</a><a href="/admin/shops">Shops</a><a href="/admin/listings">Listings</a></header>
<main>${flash}<h1>${esc(title)}</h1>${body}</main></body></html>`;
}

function field(name: string, values: Record<string, string>, errors: Record<string, string>, extra = ''): string {
  const v = values[name] ?? '';
  const input = TEXTAREAS.has(name)
    ? `<textarea name="${name}" id="${name}">${esc(v)}</textarea>`
    : `<input name="${name}" id="${name}" value="${esc(v)}" ${extra}>`;
  return `<div><label for="${name}">${esc(LABELS[name] ?? name)}</label>${input}${errors[name] ? `<div class="err">${esc(errors[name])}</div>` : ''}</div>`;
}

async function readForm(req: IncomingMessage, limit = 200_000): Promise<Record<string, string>> {
  let size = 0;
  const parts: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new HttpError(413, 'Form too large');
    parts.push(chunk as Buffer);
  }
  return Object.fromEntries(new URLSearchParams(Buffer.concat(parts).toString('utf8')));
}

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function createAdminServer(opts: AdminOptions): Server {
  const { db } = opts;
  if (opts.password.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters');
  const csrfSecret = randomBytes(32);
  const csrfToken = () => createHmac('sha256', csrfSecret).update(opts.user).digest('hex');
  const failures = new Map<string, { n: number; until: number }>();

  const send = (res: ServerResponse, status: number, html: string, headers: Record<string, string> = {}) => {
    res.writeHead(status, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
      ...headers,
    });
    res.end(html);
  };

  function authorised(req: IncomingMessage): boolean | 'locked' {
    const ip = req.socket.remoteAddress ?? '?';
    const f = failures.get(ip);
    if (f && f.n >= 10 && f.until > Date.now()) return 'locked';
    const h = req.headers.authorization ?? '';
    const m = /^Basic\s+(.+)$/i.exec(h);
    if (m) {
      const decoded = Buffer.from(m[1]!, 'base64').toString('utf8');
      const i = decoded.indexOf(':');
      const okUser = safeEq(decoded.slice(0, i), opts.user);
      const okPass = safeEq(decoded.slice(i + 1), opts.password);
      if (i > 0 && okUser && okPass) {
        failures.delete(ip);
        return true;
      }
    }
    if (h) failures.set(ip, { n: (f && f.until > Date.now() ? f.n : 0) + 1, until: Date.now() + 15 * 60_000 });
    return false;
  }

  function checkCsrf(req: IncomingMessage, form: Record<string, string>) {
    const origin = req.headers.origin;
    if (origin && origin !== 'null' && new URL(origin).host !== req.headers.host) throw new HttpError(403, 'Cross-site form post rejected');
    const t = form._csrf ?? '';
    if (!t || !safeEq(t, csrfToken())) throw new HttpError(403, 'Invalid or missing form token - reload the page and try again');
  }

  async function shopOptions(selected = '') {
    const shops = await db.query<{ name: string }>('SELECT name FROM shops ORDER BY lower(name)');
    return shops.map((s) => `<option${s.name === selected ? ' selected' : ''}>${esc(s.name)}</option>`).join('');
  }

  async function overview(): Promise<string> {
    const [c] = await db.query<Record<string, number>>(`SELECT
      (SELECT count(*) FROM medicines)::int AS medicines, (SELECT count(*) FROM prices)::int AS prices,
      (SELECT count(*) FROM recalls)::int AS recalls, (SELECT count(*) FROM shops)::int AS shops,
      (SELECT count(*) FROM shop_listings)::int AS listings`);
    const runs = await db.query<Record<string, any>>(
      `SELECT id, kind, file_name, status, dry_run, counts, to_char(finished_at AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD HH24:MI') AS at
       FROM import_runs ORDER BY id DESC LIMIT 25`,
    );
    const counts = Object.entries(c ?? {}).map(([k, v]) => `<th>${esc(k)}</th><td>${esc(v)}</td>`).join('');
    const rows = runs
      .map(
        (r) => `<tr><td><a href="/admin/imports/${r.id}">#${r.id}</a></td><td>${esc(r.at)}</td><td>${esc(r.kind)}</td><td>${esc(r.file_name)}</td>
      <td>${esc(r.status)}${r.dry_run ? ' (dry run)' : ''}</td><td>${esc(r.counts.inserted)} new, ${esc(r.counts.updated)} updated, ${esc(r.counts.unchanged)} unchanged, ${esc(r.counts.rejected)} rejected</td></tr>`,
      )
      .join('');
    return `<table><tr>${counts}</tr></table><h2>Recent imports</h2>
      <p>Imports run from the command line (<code>npm run import</code>). Upload from this page comes in Stage 6.</p>
      <table><tr><th>Run</th><th>When</th><th>Kind</th><th>File</th><th>Status</th><th>Result</th></tr>${rows || '<tr><td colspan=6>No imports yet</td></tr>'}</table>`;
  }

  async function shopsPage(values: Record<string, string> = {}, errors: Record<string, string> = {}): Promise<string> {
    const shops = await db.query<Record<string, any>>(
      `SELECT name, website, array_to_string(cities, '; ') AS cities, licence_no, phone, cold_chain, last_reviewed::text AS last_reviewed
       FROM shops ORDER BY lower(name)`,
    );
    const rows = shops
      .map((s) => `<tr><td>${esc(s.name)}</td><td>${esc(s.website)}</td><td>${esc(s.cities)}</td><td>${esc(s.licence_no ?? '— none —')}</td><td>${esc(s.phone)}</td><td>${esc(s.cold_chain)}</td><td>${esc(s.last_reviewed)}</td></tr>`)
      .join('');
    return `<h2>Add or update a shop</h2><p>Entering an existing shop name updates that shop.</p>
      <form class="grid" method="post" action="/admin/shops"><input type="hidden" name="_csrf" value="${csrfToken()}">
      ${shopColumns.map((c) => field(c.field, values, errors)).join('')}<div><button>Save shop</button></div></form>
      <h2>Shops (${shops.length})</h2><table><tr><th>Name</th><th>Website</th><th>Cities</th><th>Licence</th><th>Phone</th><th>Cold chain</th><th>Reviewed</th></tr>${rows}</table>`;
  }

  async function listingsPage(values: Record<string, string> = {}, errors: Record<string, string> = {}): Promise<string> {
    const recent = await db.query<Record<string, any>>(
      `SELECT l.id, s.name AS shop, l.listed_name, l.listed_pack_size, l.price_pkr::text AS price, l.reg_no, l.entry_method,
              to_char(l.collected_at AT TIME ZONE 'Asia/Karachi', 'YYYY-MM-DD HH24:MI') AS at
       FROM shop_listings l JOIN shops s ON s.id = l.shop_id ORDER BY l.id DESC LIMIT 50`,
    );
    const rows = recent
      .map((l) => `<tr><td>${esc(l.id)}</td><td>${esc(l.shop)}</td><td>${esc(l.listed_name)}</td><td>${esc(l.listed_pack_size)}</td><td>${esc(l.price)}</td><td>${esc(l.reg_no ?? 'unmatched')}</td><td>${esc(l.entry_method)}</td><td>${esc(l.at)}</td></tr>`)
      .join('');
    const opts = await shopOptions(values.shop);
    const shopSelect = `<div><label for="shop">${LABELS.shop}</label><select name="shop" id="shop"><option value="">— choose —</option>${opts}</select>${errors.shop ? `<div class="err">${esc(errors.shop)}</div>` : ''}</div>`;
    return `<h2>Record a listing seen on a shop's site</h2>
      <p>Every save adds a new dated record; earlier records are never changed. Copy text exactly as the shop shows it.</p>
      <form class="grid" method="post" action="/admin/listings"><input type="hidden" name="_csrf" value="${csrfToken()}">
      ${shopSelect}${listingColumns.filter((c) => c.field !== 'shop').map((c) => field(c.field, values, errors)).join('')}
      <div><button>Save listing</button></div></form>
      <h2>Latest 50 listings</h2><table><tr><th>ID</th><th>Shop</th><th>Listed name</th><th>Pack</th><th>Price</th><th>Reg. No.</th><th>Entry</th><th>Checked (PKT)</th></tr>${rows}</table>`;
  }

  const handler = async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const auth = authorised(req);
    if (auth === 'locked') return send(res, 429, page('Too many attempts', '<p>Try again in 15 minutes.</p>'));
    if (!auth) return send(res, 401, page('Sign in required', '<p>Admin login required.</p>'), { 'WWW-Authenticate': 'Basic realm="DawaGuard admin", charset="UTF-8"' });

    const p = url.pathname.replace(/\/+$/, '') || '/';
    if (req.method === 'GET' && (p === '/' || p === '/admin')) return send(res, 200, page('Overview', await overview()));
    if (req.method === 'GET' && p === '/admin/shops') return send(res, 200, page('Shops', await shopsPage(), flashFrom(url)));
    if (req.method === 'GET' && p === '/admin/listings') return send(res, 200, page('Listings', await listingsPage(), flashFrom(url)));

    const imp = /^\/admin\/imports\/(\d+)$/.exec(p);
    if (req.method === 'GET' && imp) {
      const r = await db.query<{ report: unknown }>('SELECT report FROM import_runs WHERE id = $1::bigint', [imp[1]]);
      if (!r[0]) return send(res, 404, page('Not found', ''));
      return send(res, 200, page(`Import run #${imp[1]}`, `<pre>${esc(JSON.stringify(r[0].report, null, 2))}</pre>`));
    }

    if (req.method === 'POST' && p === '/admin/shops') {
      const form = await readForm(req);
      checkCsrf(req, form);
      const parsed = parseShop((f) => form[f]);
      if (!parsed.record) {
        const errs = Object.fromEntries(parsed.errors.map((e) => [e.field, e.message]));
        return send(res, 400, page('Shops', await shopsPage(form, errs), `<div class="flash bad">Not saved - fix the fields marked below.</div>`));
      }
      const r = await upsertShop(db, parsed.record);
      return redirect(res, `/admin/shops?msg=${encodeURIComponent(`${r.inserted ? 'Added' : r.changed ? 'Updated' : 'No changes to'} shop "${parsed.record.name}"`)}`);
    }

    if (req.method === 'POST' && p === '/admin/listings') {
      const form = await readForm(req);
      checkCsrf(req, form);
      const parsed = parseListing((f) => form[f]);
      if (!parsed.record) {
        const errs = Object.fromEntries(parsed.errors.map((e) => [e.field, e.message]));
        return send(res, 400, page('Listings', await listingsPage(form, errs), `<div class="flash bad">Not saved - fix the fields marked below.</div>`));
      }
      try {
        const r = await insertListing(db, parsed.record, 'admin_form', new Date().toISOString());
        const msg = r.id ? `Saved listing #${r.id}` : 'An identical record already exists; nothing added';
        return redirect(res, `/admin/listings?msg=${encodeURIComponent(msg)}${r.warnings.length ? `&warn=${encodeURIComponent(r.warnings.join(' '))}` : ''}`);
      } catch (e) {
        if (e instanceof UnknownShopError) return send(res, 400, page('Listings', await listingsPage(form, { shop: e.message })));
        throw e;
      }
    }
    return send(res, 404, page('Not found', '<p>No such page.</p>'));
  };

  return createServer((req, res) => {
    handler(req, res).catch((e) => {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error('[admin]', e);
      if (!res.headersSent) send(res, status, page('Error', `<p>${esc(status === 500 ? 'Something went wrong; see server log.' : e.message)}</p>`));
    });
  });
}

function flashFrom(url: URL): string {
  const msg = url.searchParams.get('msg');
  const warn = url.searchParams.get('warn');
  return (msg ? `<div class="flash ok">${esc(msg)}</div>` : '') + (warn ? `<div class="flash warn">${esc(warn)}</div>` : '');
}

function redirect(res: ServerResponse, to: string) {
  res.writeHead(303, { Location: to, 'Cache-Control': 'no-store' });
  res.end();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const user = optionalEnv('ADMIN_USER');
  const password = optionalEnv('ADMIN_PASSWORD');
  if (!user || !password) {
    console.error('Admin pages are disabled: set ADMIN_USER and ADMIN_PASSWORD (min 12 chars) in .env');
    process.exit(1);
  }
  const db = await connect();
  const host = optionalEnv('ADMIN_HOST') ?? '127.0.0.1';
  const port = Number(optionalEnv('ADMIN_PORT') ?? 8081);
  createAdminServer({ db, user, password }).listen(port, host, () => console.log(`DawaGuard admin on http://${host}:${port}/admin`));
}

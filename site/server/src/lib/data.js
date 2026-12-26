// Loads DawaGuard's medicine data (built by data/build_all.py) into memory once at start-up.
// The data is read-only: DRAP list + prices, DRAP alerts, medicine reference, shop prices,
// team guides, recorded genuine packs, reference packs (what a genuine box looks like) and the condition index.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { squash } from './text.js';

const DEFAULT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');

const readJson = (dir, f) => JSON.parse(readFileSync(join(dir, f.replace(/^data\//, '')), 'utf8'));

/* drap-list.json format 2: repeated generic/company/form names stored once; rows are arrays */
export function decodeList(j) {
  if (j.format !== 2) return { medicines: j.medicines, prices: j.prices.map((p) => ({ ...p, source: j.source })), label: j.source, date: j.as_of, sources: [] };
  const S = j.sources, G = j.generics, C = j.companies, F = j.forms;
  const medicines = j.medicines.map(([reg_no, brand, base, g, strength, f, c, composition, si]) => ({
    reg_no, brand, base: base || brand, generic_salt: G[g] ?? '', strength: strength || null, dosage_form: F[f] ?? null,
    manufacturer: C[c] ?? null, composition: composition || null, src: S[si] }));
  const prices = j.prices.map(([reg_no, pack_size, mrp_pkr, effective_from, si]) => ({ reg_no, pack_size, mrp_pkr, effective_from, source: S[si].name, src: S[si] }));
  return { medicines, prices, sources: S, label: S.map((x) => `${x.name} (${x.date})`).join(' + '), date: S[0].date };
}

export function refKeys(x) {
  const parts = [x.n, ...x.n.split(/[()\/+,;]|\band\b|\be\.g\./), ...x.b];
  return [...new Set(parts.map(squash).filter((k) => k.length >= 3))];
}

export function loadData(dir = process.env.DATA_DIR || DEFAULT_DIR) {
  if (!existsSync(join(dir, 'manifest.json'))) throw new Error(`No manifest.json in ${dir}. Run data/build_all.py and copy web/data here.`);
  const manifest = readJson(dir, 'manifest.json');
  const list = decodeList(readJson(dir, manifest.drap.file));
  const byReg = new Map(list.medicines.map((m) => [m.reg_no, m]));
  const pricesByReg = new Map();
  for (const p of list.prices) { if (!pricesByReg.has(p.reg_no)) pricesByReg.set(p.reg_no, []); pricesByReg.get(p.reg_no).push(p); }

  const alertsJson = readJson(dir, manifest.alerts.file);
  const alerts = alertsJson.items.map((x) => ({ ...x, k: squash(x.brand) }));
  const guides = readJson(dir, manifest.guides.file).docs;
  const packs = readJson(dir, manifest.batches.file).items;
  const conditions = readJson(dir, manifest.conditions.file).items;

  const ref = [], refById = new Map();
  for (const f of new Set(Object.values(manifest.ref.shards))) {
    for (const x of readJson(dir, f).items) if (!refById.has(x.id)) { const y = { ...x, keys: refKeys(x) }; ref.push(y); refById.set(x.id, y); }
  }
  const shop = [], shopIds = new Set();
  for (const f of new Set(Object.values(manifest.shop.shards))) {
    for (const x of readJson(dir, f).items) if (!shopIds.has(x.id)) { shopIds.add(x.id); shop.push({ ...x, k: squash(x.name) }); }
  }
  // reference packs: hand-written file, kept out of the generated data (data/build_all.py never touches it)
  const okId = (v) => typeof v === 'string' && /^[a-z0-9-]{1,40}$/i.test(v);
  const okMark = (k) => k && okId(k.id) && typeof k.text === 'string' && k.text.trim();
  const refPacks = existsSync(join(dir, 'reference-packs.json'))
    ? (readJson(dir, 'reference-packs.json').items || []).filter((p) => okId(p.id) && p.brand)
      .map((p) => ({ ...p, genuine_marks: (p.genuine_marks || []).filter(okMark), fake_signs: (p.fake_signs || []).filter(okMark) }))
      .filter((p) => p.genuine_marks.length || p.fake_signs.length)
    : [];
  const maps = {};
  for (const [city, m] of Object.entries(manifest.maps || {})) if (m?.file && existsSync(join(dir, m.file.replace(/^data\//, '')))) maps[city] = readJson(dir, m.file);

  return {
    version: manifest.version,
    mode: 'list',   // real DRAP data, but not the full register: "not in list" never means "unregistered"
    medicines: list.medicines, prices: list.prices, byReg, pricesByReg,
    meta: { label: list.label, date: list.date, sources: list.sources },
    alerts, alertsMeta: { url: alertsJson.url, source: alertsJson.source, updated: alertsJson.updated },
    guides, packs, conditions, ref, refById, shop, refPacks,
    shopMeta: { checked: manifest.shop.checked || '', note: manifest.shop.note || '', shops: manifest.shop.shops || {} },
    refNote: manifest.ref.note || '', maps,
  };
}
// Scan flow: photo -> AI reads the pack -> DawaGuard's own checks decide the result.
// Stateless: follow-up steps (typed batch, corrected expiry) send back the "read" object.
import { VISION_PROMPT } from '../ai/prompts.js';
import { squash, cleanBatch, batchError, parseExpiry } from './text.js';

const STR_FIELDS = ['brand', 'generic_salt', 'strength', 'dosage_form', 'manufacturer', 'reg_no', 'batch_no', 'mfg_date', 'expiry', 'pack_size', 'batch_raw'];
const BOOL_FIELDS = ['retail_price_printed', 'is_loose', 'is_medicine_pack', 'batch_typed', 'expiry_typed'];

/* keep only known fields with sane sizes: the read object also comes back from the browser */
export function cleanRead(r) {
  const o = {}; if (!r || typeof r !== 'object') return o;
  for (const k of STR_FIELDS) if (r[k] != null && r[k] !== '') o[k] = String(r[k]).slice(0, 160);
  for (const k of BOOL_FIELDS) if (typeof r[k] === 'boolean') o[k] = r[k];
  if (Number.isFinite(+r.mrp_printed_pkr) && +r.mrp_printed_pkr > 0) o.mrp_printed_pkr = +r.mrp_printed_pkr;
  for (const k of ['physical_concerns', 'spelling_errors']) if (Array.isArray(r[k])) o[k] = r[k].filter((x) => typeof x === 'string').slice(0, 8).map((x) => x.slice(0, 200));
  return o;
}

/* the AI's reading, tidied: printed batch + name means a strip/box; batch format checked */
export function prepareRead(raw) {
  const read = cleanRead(raw);
  if (read.is_loose === true && read.batch_no && read.brand) read.is_loose = false;
  if (read.batch_no) { const bv = cleanBatch(read.batch_no).replace(/\s+/g, ''); if (batchError(bv, read)) { read.batch_raw = read.batch_no; delete read.batch_no; } else read.batch_no = bv; }
  return read;
}

const result = (med, read, info) => ({ status: 'result', read, info: info || null, ...med.runChecks(read), at: new Date().toISOString() });

export async function scanPhotos(ai, med, images, lang = 'en') {
  const out = await ai.json({ prompt: VISION_PROMPT(lang), images });
  const raw = out && typeof out === 'object' ? (out.read && typeof out.read === 'object' ? out.read : out) : {};
  const info = out?.info && typeof out.info === 'object' ? out.info : null;
  if (raw.is_medicine_pack === false || (!raw.brand && !raw.generic_salt && !raw.batch_no && !raw.reg_no)) return { status: 'no_pack', read: cleanRead(raw) };
  const read = prepareRead(raw);
  if (!read.batch_no && !med.isStrong(read) && !med.identified(read)) return { status: 'need_batch', read, info };
  return result(med, read, info);
}

/* user typed the batch number (or skipped with batch = '') */
export function withBatch(D, med, rawRead, typed) {
  const read = cleanRead(rawRead);
  if (typed) {
    const b = cleanBatch(typed); const err = batchError(b, read);
    if (err) return { status: 'batch_error', error: err, read };
    Object.assign(read, { batch_no: b, batch_typed: true }); delete read.batch_raw;
  }
  const batch = read.batch_no;
  const batchAlert = batch && D.alerts.some((a) => a.batch && squash(a.batch) === squash(batch));
  const batchKnown = batch && D.packs.some((k) => squash(k.batch) === squash(batch));
  if (med.isStrong(read) || med.identified(read) || batchAlert || batchKnown) return result(med, read, null);
  return { status: 'refused', read };
}

/* user corrected the expiry date the photo was read with */
export function withExpiry(med, rawRead, typed) {
  const read = cleanRead(rawRead);
  if (!parseExpiry(typed)) return { status: 'expiry_error', read };
  Object.assign(read, { expiry: String(typed).trim(), expiry_typed: true });
  return result(med, read, null);
}

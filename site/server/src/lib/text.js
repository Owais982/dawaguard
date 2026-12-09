// Small text helpers shared by the medicine logic.
export const lc = (s) => String(s ?? '').toLowerCase().normalize('NFC');
export const squash = (s) => lc(s).replace(/[^a-z0-9؀-ۿ]+/g, '');
export const normSalt = (s) => lc(s).split(/\s*(?:\+|,|&|\/|\band\b)\s*/).map(squash).filter(Boolean).sort().join('+');
export const arr = (x) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string' && s.trim()) : typeof x === 'string' && x.trim() ? [x] : []);
export const rs = (n) => 'Rs ' + Number(n).toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export function fieldMatch(a, b) { const x = squash(a), y = squash(b); return !x || !y ? null : x === y || x.includes(y) || y.includes(x); }

/* "625mg" = "500 mg + 125 mg", "5/160" = "5 mg + 160 mg": same numbers, or same total */
export function strengthMatch(a, b) {
  const f = fieldMatch(a, b); if (f !== false) return f;
  const n = (s) => (String(s).match(/\d+(?:\.\d+)?/g) || []).map(Number);
  const x = n(a), y = n(b); if (!x.length || !y.length) return null;
  const sum = (v) => Math.round(v.reduce((p, q) => p + q, 0) * 1000);
  return x.slice().sort().join() === y.slice().sort().join() || sum(x) === sum(y);
}

/* same word with one letter missing, extra or different */
export function oneEdit(a, b) {
  if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
}
/* names: one contains the other, or their first words differ by one letter (Entamizol DS / entamizole) */
export function nearName(a, b) {
  const A = squash(a), B = squash(b); if (!A || !B) return false; if (A.includes(B) || B.includes(A)) return true;
  const w = (x) => (String(x).toLowerCase().match(/[a-z]{3,}/) || [''])[0], x = w(a), y = w(b);
  return x.length >= 6 && y.length >= 6 && oneEdit(x, y);
}

const coName = (v) => String(v || '').toLowerCase().replace(/\(.*?\)/g, ' ')
  .replace(/\b(ltd|limited|pvt|private|pakistan|inc|co|company|corporation|corp|plc|llc|international|intl)\b\.?/g, ' ')
  .replace(/\blab(s|oratories|oratory)?\b/g, 'lab').replace(/\bpharm(a|aceuticals?|aceutica)?\b/g, 'pharma').replace(/[^a-z]/g, '');
/* Ltd./Limited, (Pvt.), (Pakistan), Labs/Laboratories, Pharma/Pharmaceuticals are the same company */
export const sameCompany = (a, b) => { const x = coName(a), y = coName(b); return !x || !y ? null : x === y || x.includes(y) || y.includes(x) || null; };

/* rough dosage-form family, used to keep alerts to the same kind of product */
export function formKind(txt) {
  const t = String(txt).toLowerCase();
  if (/inject|infusion|\biv\b|vial|ampoule/.test(t)) return 'inj';
  if (/capsule|\bcap\b/.test(t)) return 'cap';
  if (/tablet|caplet|\btab\b/.test(t)) return 'tab';
  if (/syrup|suspension|solution|liquid|drops|elixir/.test(t)) return 'liq';
  if (/cream|ointment|gel|lotion/.test(t)) return 'top';
  if (/sachet|powder|granule/.test(t)) return 'pow';
  return null;
}

/* expiry as printed -> last day of that month (UTC), or null */
export function parseExpiry(s) {
  if (!s) return null; const x = String(s).trim().replace(/^(exp(iry)?\.?|use before|best before)[:\s]*/i, '');
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  let y, m, mt;
  if ((mt = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/.exec(x))) { m = +mt[2]; y = +mt[3]; }
  else if ((mt = /^(\d{1,2})[\/.\-\s](\d{4}|\d{2})$/.exec(x))) { m = +mt[1]; y = +mt[2]; }
  else if ((mt = /^(\d{4})[\/.\-](\d{1,2})(?:[\/.\-]\d{1,2})?$/.exec(x))) { y = +mt[1]; m = +mt[2]; }
  else if ((mt = /^([a-z]{3})[a-z]*[\s\-\/.,]*(\d{2,4})$/i.exec(x))) { m = MON[mt[1].toLowerCase()]; y = +mt[2]; }
  else return null;
  if (y < 100) y += 2000; if (!m || m < 1 || m > 12 || y < 2000 || y > 2100) return null;
  return new Date(Date.UTC(y, m, 0));
}

/* Batch-number validation: returns an error key, or '' when the format looks like a real batch number. */
export function batchError(v, read = {}) {
  if (!v) return 'bErrEmpty';
  if (/\s/.test(v) || !/^[A-Z0-9][A-Z0-9\-\/.]*$/.test(v)) return 'bErrChars';
  if (v.length < 3 || v.length > 15) return 'bErrLen';
  if (!/\d/.test(v)) return 'bErrDigit';
  if (/^(.)\1+$/.test(v.replace(/[\-\/.]/g, '')) || ['NIL', 'NA', 'NONE', 'TEST', '123', '1234', '12345', '123456', '0123', '01234'].includes(v)) return 'bErrFake';
  if (/^\d{1,2}[\/.\-]\d{2,4}$/.test(v) || /^\d{4}[\/.\-]\d{1,2}([\/.\-]\d{1,2})?$/.test(v) || /^\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}$/.test(v)) return 'bErrDate';
  const reg = String(read.reg_no || '').toUpperCase().replace(/\s+/g, '');
  if (reg && reg === v) return 'bErrReg';
  return '';
}
export const cleanBatch = (v) => String(v || '').trim().toUpperCase().replace(/^(B\.?\s*NO\.?|BATCH(\s*NO\.?)?|LOT(\s*NO\.?)?)[:#\s]*/i, '').slice(0, 30);

/* number of units in a pack: "2 x 7's" -> 14, "20's" -> 20, "60ml" -> 60 */
export function packUnits(p) { const n = String(p).toLowerCase().match(/\d+(?:\.\d+)?/g); if (!n) return 0; return /\d\s*x\s*\d/.test(String(p).toLowerCase()) ? n.slice(0, 2).reduce((a, b) => a * b, 1) : +n[0]; }

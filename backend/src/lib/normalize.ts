/**
 * Field normalizers. Each returns { ok: true, value } or { ok: false, error }.
 * They never "guess": a value is either clearly valid or reported.
 */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T>(error: string): Result<T> => ({ ok: false, error });

/** Trim, Unicode-normalize (NFC), collapse internal whitespace. Empty -> null. */
export function text(raw: string | undefined): string | null {
  if (raw === undefined) return null;
  const s = raw.normalize('NFC').replace(/[ \s]+/g, ' ').trim();
  return s === '' ? null : s;
}

/**
 * DRAP registration number. Kept as TEXT exactly as written (leading zeros preserved).
 * Rejected: empty, contains spaces, scientific notation, decimals, or odd characters.
 */
export function regNo(raw: string | undefined): Result<string> {
  const s = (raw ?? '').normalize('NFC').replace(/ /g, ' ').trim();
  if (s === '') return fail('Registration number is empty');
  if (/\s/.test(s)) return fail('Registration number contains spaces');
  if (/^\d+(\.\d+)?e[+-]?\d+$/i.test(s)) return fail('Registration number is in scientific notation (Excel number formatting) - digits were lost');
  if (/^\d+\.\d+$/.test(s)) return fail('Registration number looks like a decimal number - check the source file');
  if (!/^[A-Za-z0-9][A-Za-z0-9/\-]*$/.test(s)) return fail('Registration number has unexpected characters');
  if (s.length > 20) return fail('Registration number is longer than 20 characters');
  return ok(s);
}

/** PKR amount. Accepts "Rs. 1,250.50", "PKR 300", "300". Must be > 0 unless allowZero. */
export function money(raw: string | undefined, opts: { allowZero?: boolean } = {}): Result<number | null> {
  const s = (raw ?? '').replace(/ /g, ' ').trim();
  if (s === '') return ok(null);
  const cleaned = s.replace(/^(rs\.?|pkr|₨)\s*/i, '').replace(/\s*(rs\.?|pkr|\/-)$/i, '').replace(/,/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return fail(`"${s}" is not a valid PKR amount`);
  const n = Number(cleaned);
  if (n === 0 && !opts.allowZero) return fail('Amount must be greater than 0');
  if (n >= 10_000_000) return fail(`Amount ${n} is implausibly large`);
  return ok(n);
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

/**
 * Date -> 'YYYY-MM-DD'. Accepts ISO (2026-03-05), Pakistani day-first (05/03/2026, 05-03-2026,
 * 05.03.2026), 05-Mar-2026 / 5 March 2026, and Excel serial numbers when the cell was numeric.
 * US month-first dates are NOT accepted (05/03/2026 always means 5 March).
 */
export function date(raw: string | undefined, opts: { excelSerial?: boolean } = {}): Result<string | null> {
  const s = (raw ?? '').trim();
  if (s === '') return ok(null);
  let y: number, m: number, d: number;
  let mt: RegExpExecArray | null;
  if (opts.excelSerial && /^\d+(\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    if (serial < 20000 || serial > 80000) return fail(`Excel date serial ${s} is out of range`);
    const dt = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
    return ok(dt.toISOString().slice(0, 10));
  } else if ((mt = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/.exec(s))) {
    [y, m, d] = [Number(mt[1]), Number(mt[2]), Number(mt[3])];
  } else if ((mt = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(s))) {
    [d, m, y] = [Number(mt[1]), Number(mt[2]), Number(mt[3])];
  } else if ((mt = /^(\d{1,2})[\s\-]([A-Za-z]{3,9})[\s\-,]+(\d{4})$/.exec(s))) {
    const mon = MONTHS[mt[2]!.toLowerCase().slice(0, mt[2]!.toLowerCase().startsWith('sept') ? 4 : 3)];
    if (!mon) return fail(`Unknown month in "${s}"`);
    [d, m, y] = [Number(mt[1]), mon, Number(mt[3])];
  } else {
    return fail(`"${s}" is not a recognised date (use YYYY-MM-DD or DD/MM/YYYY)`);
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return fail(`"${s}" is not a real calendar date`);
  if (y < 1990 || y > 2100) return fail(`Year ${y} in "${s}" is out of range`);
  return ok(dt.toISOString().slice(0, 10));
}

/** Pakistan Standard Time (no daylight saving). Used when a value carries no time zone. */
export const PK_OFFSET = '+05:00';

/**
 * Timestamp (for collected_at). Accepts a date or ISO date-time. A value without a time zone
 * (e.g. "2026-11-20" or "2026-11-20 14:30") is taken as Pakistan time, not UTC.
 */
export function timestamp(raw: string | undefined): Result<string | null> {
  const s = (raw ?? '').trim();
  if (s === '') return ok(null);
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:?\d{2})?$/i.exec(s);
  if (m) {
    const d = date(m[1]);
    if (!d.ok) return d;
    const t = Date.parse(`${m[1]}T${m[2]}${m[3] ?? PK_OFFSET}`);
    if (Number.isNaN(t)) return fail(`"${s}" is not a valid date-time`);
    return ok(new Date(t).toISOString());
  }
  const d = date(s);
  if (!d.ok) return d;
  return ok(d.value === null ? null : new Date(`${d.value}T00:00:00${PK_OFFSET}`).toISOString());
}

const TRUE = new Set(['yes', 'y', 'true', 't', '1', 'in stock', 'available', 'ہاں', 'haan', 'han']);
const FALSE = new Set(['no', 'n', 'false', 'f', '0', 'out of stock', 'unavailable', 'نہیں', 'nahi', 'nahin']);

export function bool(raw: string | undefined): Result<boolean | null> {
  const s = (raw ?? '').trim().toLowerCase();
  if (s === '') return ok(null);
  if (TRUE.has(s)) return ok(true);
  if (FALSE.has(s)) return ok(false);
  return fail(`"${raw}" is not yes/no`);
}

export function url(raw: string | undefined): Result<string | null> {
  const s = (raw ?? '').trim();
  if (s === '') return ok(null);
  try {
    const u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return fail(`URL must start with http:// or https:// ("${s}")`);
    return ok(u.toString());
  } catch {
    return fail(`"${s}" is not a valid URL`);
  }
}

export function coldChain(raw: string | undefined): Result<'yes' | 'no' | 'unknown'> {
  const s = (raw ?? '').trim().toLowerCase();
  if (s === '' || s === 'unknown' || s === '?') return ok('unknown');
  const b = bool(s);
  if (b.ok && b.value !== null) return ok(b.value ? 'yes' : 'no');
  return fail(`cold_chain must be yes, no or unknown ("${raw}")`);
}

export function list(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(/[;,|]/)
    .map((x) => text(x))
    .filter((x): x is string => x !== null);
}

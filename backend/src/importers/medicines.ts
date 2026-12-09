import * as N from '../lib/normalize.ts';
import { chunks, rowError, type Importer, type Validated } from './common.ts';

export interface MedicineRecord {
  reg_no: string;
  brand: string;
  generic_salt: string;
  strength: string | null;
  dosage_form: string | null;
  manufacturer: string | null;
  licence_no: string | null;
  category: string | null;
  is_essential: boolean | null;
}

const OPTIONAL = ['strength', 'dosage_form', 'manufacturer', 'licence_no', 'category', 'is_essential'] as const;

/**
 * Header aliases. DRAP's exact export headers are not confirmed yet; add aliases here once the
 * real drap_registered_medicines.csv is available.
 */
export const medicineColumns = [
  { field: 'reg_no', required: true, aliases: ['reg no', 'reg. no.', 'regno', 'registration no', 'registration number', 'reg number', 'drap reg no', 'reg #', 'registration #'] },
  { field: 'brand', required: true, aliases: ['brand name', 'product name', 'product', 'trade name', 'name'] },
  { field: 'generic_salt', required: true, aliases: ['generic', 'generic name', 'salt', 'composition', 'active ingredient', 'active ingredients', 'molecule', 'inn'] },
  { field: 'strength', aliases: ['strength', 'potency', 'dose'] },
  { field: 'dosage_form', aliases: ['dosage form', 'form', 'dosage'] },
  { field: 'manufacturer', aliases: ['manufacturer', 'manufactured by', 'company', 'firm', 'firm name', 'mfr'] },
  { field: 'licence_no', aliases: ['licence no', 'license no', 'licence number', 'license number', 'dml no', 'dml', 'drug manufacturing licence'] },
  { field: 'category', aliases: ['category', 'schedule', 'type', 'class', 'otc/rx'] },
  { field: 'is_essential', aliases: ['essential', 'neml', 'neml 2025', 'is essential', 'essential medicine'] },
];

export const medicinesImporter: Importer<MedicineRecord> = {
  kind: 'medicines',
  columns: medicineColumns,

  validate(row, ctx) {
    const r = N.regNo(row.raw('reg_no'));
    if (!r.ok) return rowError(ctx, row.line, 'reg_no', r.error, row.raw('reg_no'));
    if (row.cell('reg_no')?.storedAsNumber) {
      ctx.warnings.push({
        line: row.line,
        field: 'reg_no',
        value: r.value,
        message: 'Reg. No. was stored as a NUMBER in Excel - any leading zeros are already lost. Format the column as Text and re-export.',
      });
    }
    const brand = N.text(row.raw('brand'));
    if (!brand) return rowError(ctx, row.line, 'brand', 'Brand name is empty');
    const generic = N.text(row.raw('generic_salt'));
    if (!generic) return rowError(ctx, row.line, 'generic_salt', 'Generic/salt is empty');
    const ess = N.bool(row.raw('is_essential'));
    if (!ess.ok) return rowError(ctx, row.line, 'is_essential', ess.error, row.raw('is_essential'));
    return {
      line: row.line,
      key: `reg_no ${r.value}`,
      record: {
        reg_no: r.value,
        brand,
        generic_salt: generic,
        strength: N.text(row.raw('strength')),
        dosage_form: N.text(row.raw('dosage_form')),
        manufacturer: N.text(row.raw('manufacturer')),
        licence_no: N.text(row.raw('licence_no')),
        category: N.text(row.raw('category')),
        is_essential: row.has('is_essential') ? (ess.value ?? false) : null,
      },
    };
  },

  afterValidate(rows, ctx) {
    warnPossibleLostZeros(rows, ctx.warnings);
  },

  async write(db, rows, ctx) {
    const present = OPTIONAL.filter((f) => ctx.mapping.index.has(f));
    const cols = ['reg_no', 'brand', 'generic_salt', ...present];
    const types: Record<string, string> = { is_essential: 'boolean' };
    const recordDef = cols.map((c) => `${c} ${types[c] ?? 'text'}`).join(', ');
    const updatable = cols.filter((c) => c !== 'reg_no');

    for (const chunk of chunks(rows)) {
      const payload = chunk.map((r) => Object.fromEntries(cols.map((c) => [c, r.record[c as keyof MedicineRecord]])));

      // Read current values first so the report can list exactly what changed.
      const existing = await db.query<Record<string, unknown>>(
        `SELECT ${cols.join(', ')} FROM medicines WHERE reg_no IN (SELECT jsonb_array_elements_text($1::jsonb))`,
        [chunk.map((r) => r.record.reg_no)],
      );
      const before = new Map(existing.map((e) => [e.reg_no as string, e]));

      const res = await db.query<{ reg_no: string; inserted: boolean }>(
        `INSERT INTO medicines (${cols.join(', ')}, source, updated_at)
         SELECT ${cols.map((c) => (c === 'is_essential' ? 'coalesce(x.is_essential, false)' : `x.${c}`)).join(', ')}, $2, now()
         FROM jsonb_to_recordset($1::jsonb) AS x(${recordDef})
         ON CONFLICT (reg_no) DO UPDATE SET
           ${updatable.map((c) => `${c} = EXCLUDED.${c}`).join(', ')}, source = EXCLUDED.source, updated_at = now()
         WHERE (${updatable.map((c) => `medicines.${c}`).join(', ')}) IS DISTINCT FROM (${updatable.map((c) => `EXCLUDED.${c}`).join(', ')})
         RETURNING reg_no, (xmax = 0) AS inserted`,
        [payload, ctx.source],
      );
      const touched = new Map(res.map((r) => [r.reg_no, r.inserted]));
      for (const r of chunk) {
        const ins = touched.get(r.record.reg_no);
        if (ins === undefined) ctx.report.counts.unchanged++;
        else if (ins) ctx.report.counts.inserted++;
        else {
          ctx.report.counts.updated++;
          const old = before.get(r.record.reg_no) ?? {};
          for (const c of updatable) {
            const nv = r.record[c as keyof MedicineRecord];
            if ((old[c] ?? null) !== (nv ?? null) && ctx.report.changes.length < 500) {
              ctx.report.changes.push({ key: r.record.reg_no, field: c, old: old[c] ?? null, new: nv });
            }
          }
        }
      }
    }
    const missing = OPTIONAL.filter((f) => !ctx.mapping.index.has(f));
    if (missing.length) ctx.report.notes.push(`Columns not in this file (existing values kept): ${missing.join(', ')}`);
  },
};

/**
 * If most numeric reg. nos. have the same length (e.g. 6 digits) and some are shorter, those may
 * have lost leading zeros somewhere upstream. We only warn - we never pad, because we can't know.
 */
export function warnPossibleLostZeros(rows: Validated<{ reg_no: string }>[], warnings: { line: number; field?: string; value?: string; message: string }[]) {
  const numeric = rows.filter((r) => /^\d+$/.test(r.record.reg_no));
  if (numeric.length < 10) return;
  const byLen = new Map<number, number>();
  for (const r of numeric) byLen.set(r.record.reg_no.length, (byLen.get(r.record.reg_no.length) ?? 0) + 1);
  const [modeLen, modeCount] = [...byLen].sort((a, b) => b[1] - a[1])[0]!;
  if (modeCount / numeric.length < 0.6) return;
  const hasZeroPadded = numeric.some((r) => r.record.reg_no.startsWith('0') && r.record.reg_no.length === modeLen);
  for (const r of numeric) {
    if (r.record.reg_no.length < modeLen && hasZeroPadded) {
      warnings.push({
        line: r.line,
        field: 'reg_no',
        value: r.record.reg_no,
        message: `Reg. No. has ${r.record.reg_no.length} digits but most have ${modeLen} (with leading zeros) - leading zeros may have been lost. Imported as written; please check.`,
      });
    }
  }
}

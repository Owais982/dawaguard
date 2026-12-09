import * as N from '../lib/normalize.ts';
import { chunks, rowError, type Importer } from './common.ts';

export interface PriceRecord {
  reg_no: string;
  pack_size: string;
  mrp_pkr: number;
  effective_from: string;
}

export const pricesImporter: Importer<PriceRecord> = {
  kind: 'prices',
  columns: [
    { field: 'reg_no', required: true, aliases: ['reg no', 'reg. no.', 'regno', 'registration no', 'registration number'] },
    { field: 'pack_size', required: true, aliases: ['pack size', 'pack', 'packing', 'pack/size', 'presentation'] },
    { field: 'mrp_pkr', required: true, aliases: ['mrp', 'mrp (pkr)', 'mrp rs', 'retail price', 'max retail price', 'maximum retail price', 'price'] },
    { field: 'effective_from', required: true, aliases: ['effective from', 'effective date', 'w.e.f', 'wef', 'notification date', 'date'] },
  ],

  validate(row, ctx) {
    const r = N.regNo(row.raw('reg_no'));
    if (!r.ok) return rowError(ctx, row.line, 'reg_no', r.error, row.raw('reg_no'));
    if (row.cell('reg_no')?.storedAsNumber) {
      ctx.warnings.push({ line: row.line, field: 'reg_no', value: r.value, message: 'Reg. No. stored as a NUMBER in Excel - leading zeros may be lost' });
    }
    const pack = N.text(row.raw('pack_size'));
    if (!pack) return rowError(ctx, row.line, 'pack_size', 'Pack size is empty');
    const mrp = N.money(row.raw('mrp_pkr'));
    if (!mrp.ok) return rowError(ctx, row.line, 'mrp_pkr', mrp.error, row.raw('mrp_pkr'));
    if (mrp.value === null) return rowError(ctx, row.line, 'mrp_pkr', 'MRP is empty');
    const eff = N.date(row.raw('effective_from'), { excelSerial: row.cell('effective_from')?.storedAsNumber });
    if (!eff.ok) return rowError(ctx, row.line, 'effective_from', eff.error, row.raw('effective_from'));
    if (eff.value === null) return rowError(ctx, row.line, 'effective_from', 'Effective-from date is empty');
    return {
      line: row.line,
      key: `${r.value} / ${pack} / ${eff.value}`,
      record: { reg_no: r.value, pack_size: pack, mrp_pkr: mrp.value, effective_from: eff.value },
    };
  },

  async write(db, rows, ctx) {
    for (const chunk of chunks(rows)) {
      const known = new Set(
        (
          await db.query<{ reg_no: string }>(
            `SELECT reg_no FROM medicines WHERE reg_no IN (SELECT jsonb_array_elements_text($1::jsonb))`,
            [[...new Set(chunk.map((r) => r.record.reg_no))]],
          )
        ).map((x) => x.reg_no),
      );
      const ok = chunk.filter((r) => {
        if (known.has(r.record.reg_no)) return true;
        ctx.errors.push({ line: r.line, field: 'reg_no', value: r.record.reg_no, message: 'Reg. No. not found in medicines - import the DRAP medicines file first' });
        return false;
      });
      if (!ok.length) continue;

      // Same reg_no/pack/date already stored with a DIFFERENT MRP: keep both (history), but flag it.
      const clashes = await db.query<{ reg_no: string; pack_size: string; effective_from: string; mrp_pkr: number }>(
        `SELECT p.reg_no, p.pack_size, p.effective_from::text AS effective_from, p.mrp_pkr::float8 AS mrp_pkr
           FROM prices p JOIN jsonb_to_recordset($1::jsonb) AS x(reg_no text, pack_size text, mrp_pkr numeric, effective_from date)
             ON p.reg_no = x.reg_no AND p.pack_size = x.pack_size AND p.effective_from = x.effective_from AND p.mrp_pkr <> x.mrp_pkr`,
        [ok.map((r) => r.record)],
      );
      for (const c of clashes) {
        const r = ok.find((o) => o.record.reg_no === c.reg_no && o.record.pack_size === c.pack_size && o.record.effective_from === c.effective_from);
        ctx.warnings.push({
          line: r?.line ?? 0,
          field: 'mrp_pkr',
          message: `${c.reg_no} ${c.pack_size} effective ${c.effective_from} was already recorded at Rs ${c.mrp_pkr}; new value Rs ${r?.record.mrp_pkr} added as a separate history row (old row kept)`,
        });
      }

      const inserted = await db.query<{ id: number }>(
        `INSERT INTO prices (reg_no, pack_size, mrp_pkr, effective_from, source, collected_at)
         SELECT x.reg_no, x.pack_size, x.mrp_pkr, x.effective_from, $2, $3::timestamptz
         FROM jsonb_to_recordset($1::jsonb) AS x(reg_no text, pack_size text, mrp_pkr numeric, effective_from date)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [ok.map((r) => r.record), ctx.source, ctx.importStartedAt],
      );
      ctx.report.counts.inserted += inserted.length;
      ctx.report.counts.unchanged += ok.length - inserted.length;
    }
    if (ctx.report.counts.unchanged) ctx.report.notes.push(`${ctx.report.counts.unchanged} price row(s) were already recorded and were left as they are.`);
  },
};

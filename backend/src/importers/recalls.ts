import * as N from '../lib/normalize.ts';
import { rowError, type Importer } from './common.ts';

export interface RecallRecord {
  reg_no: string | null;
  product_name: string | null;
  batch_no: string | null;
  reason: string;
  alert_date: string;
  source_url: string | null;
}

export const recallsImporter: Importer<RecallRecord> = {
  kind: 'recalls',
  columns: [
    { field: 'reg_no', aliases: ['reg no', 'reg. no.', 'regno', 'registration no', 'registration number'] },
    { field: 'product_name', aliases: ['product', 'product name', 'brand', 'brand name', 'name'] },
    { field: 'batch_no', aliases: ['batch', 'batch no', 'batch no.', 'batch number', 'lot', 'lot no'] },
    { field: 'reason', required: true, aliases: ['reason', 'issue', 'defect', 'description', 'remarks'] },
    { field: 'alert_date', required: true, aliases: ['alert date', 'date', 'issue date', 'recall date'] },
    { field: 'source_url', aliases: ['source url', 'url', 'link', 'alert link'] },
  ],

  validate(row, ctx) {
    let reg: string | null = null;
    if (N.text(row.raw('reg_no'))) {
      const r = N.regNo(row.raw('reg_no'));
      if (!r.ok) return rowError(ctx, row.line, 'reg_no', r.error, row.raw('reg_no'));
      reg = r.value;
    }
    const product = N.text(row.raw('product_name'));
    if (!reg && !product) return rowError(ctx, row.line, 'reg_no', 'Need a Reg. No. or a product name');
    const reason = N.text(row.raw('reason'));
    if (!reason) return rowError(ctx, row.line, 'reason', 'Reason is empty');
    const d = N.date(row.raw('alert_date'), { excelSerial: row.cell('alert_date')?.storedAsNumber });
    if (!d.ok) return rowError(ctx, row.line, 'alert_date', d.error, row.raw('alert_date'));
    if (!d.value) return rowError(ctx, row.line, 'alert_date', 'Alert date is empty');
    const u = N.url(row.raw('source_url'));
    if (!u.ok) return rowError(ctx, row.line, 'source_url', u.error, row.raw('source_url'));
    const batch = N.text(row.raw('batch_no'));
    return {
      line: row.line,
      key: `${reg ?? product?.toLowerCase()} / batch ${batch ?? 'ALL'} / ${d.value}`,
      record: { reg_no: reg, product_name: product, batch_no: batch, reason, alert_date: d.value, source_url: u.value },
    };
  },

  async write(db, rows, ctx) {
    const regs = [...new Set(rows.map((r) => r.record.reg_no).filter(Boolean))];
    const known = new Set(
      (await db.query<{ reg_no: string }>(`SELECT reg_no FROM medicines WHERE reg_no IN (SELECT jsonb_array_elements_text($1::jsonb))`, [regs])).map((x) => x.reg_no),
    );
    for (const r of rows) {
      if (r.record.reg_no && !known.has(r.record.reg_no)) {
        ctx.warnings.push({ line: r.line, field: 'reg_no', value: r.record.reg_no, message: 'Reg. No. not in the medicines table (may be a spurious/unregistered product). Recall imported anyway.' });
      }
      if (!r.record.batch_no) ctx.warnings.push({ line: r.line, field: 'batch_no', message: 'No batch number: treated as applying to ALL batches' });
      const res = await db.query(
        `INSERT INTO recalls (reg_no, product_name, batch_no, reason, alert_date, source_url)
         VALUES ($1, $2, $3, $4, $5::date, $6) ON CONFLICT DO NOTHING RETURNING id`,
        [r.record.reg_no, r.record.product_name, r.record.batch_no, r.record.reason, r.record.alert_date, r.record.source_url],
      );
      if (res.length) ctx.report.counts.inserted++;
      else ctx.report.counts.unchanged++;
    }
  },
};

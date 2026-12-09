import type { Db } from '../db/index.ts';
import * as N from '../lib/normalize.ts';
import { rowError, type Importer } from './common.ts';

export interface ShopRecord {
  name: string;
  website: string | null;
  cities: string[];
  licence_no: string | null;
  physical_address: string | null;
  phone: string | null;
  prescription_policy: string | null;
  return_policy: string | null;
  cold_chain: 'yes' | 'no' | 'unknown';
  complaint_notes: string | null;
  last_reviewed: string | null;
}

export const SHOP_FIELDS = [
  'website', 'cities', 'licence_no', 'physical_address', 'phone', 'prescription_policy',
  'return_policy', 'cold_chain', 'complaint_notes', 'last_reviewed',
] as const;

export const shopColumns = [
  { field: 'name', required: true, aliases: ['shop', 'shop name', 'pharmacy', 'pharmacy name', 'store'] },
  { field: 'website', aliases: ['website', 'url', 'site'] },
  { field: 'cities', aliases: ['cities', 'city', 'delivers to', 'service areas'] },
  { field: 'licence_no', aliases: ['licence no', 'license no', 'drug sale licence', 'dsl', 'licence', 'license'] },
  { field: 'physical_address', aliases: ['address', 'physical address', 'store address'] },
  { field: 'phone', aliases: ['phone', 'contact', 'contact no', 'whatsapp', 'mobile'] },
  { field: 'prescription_policy', aliases: ['prescription policy', 'rx policy', 'prescription'] },
  { field: 'return_policy', aliases: ['return policy', 'returns', 'refund policy'] },
  { field: 'cold_chain', aliases: ['cold chain', 'cold_chain', 'refrigerated delivery'] },
  { field: 'complaint_notes', aliases: ['complaints', 'complaint notes', 'notes'] },
  { field: 'last_reviewed', aliases: ['last reviewed', 'reviewed on', 'review date'] },
];

/** Shared by the CSV importer and the admin form. */
export function parseShop(get: (field: string) => string | undefined): { record?: ShopRecord; errors: { field: string; message: string }[] } {
  const errors: { field: string; message: string }[] = [];
  const name = N.text(get('name'));
  if (!name) errors.push({ field: 'name', message: 'Shop name is empty' });
  const website = N.url(get('website'));
  if (!website.ok) errors.push({ field: 'website', message: website.error });
  const cold = N.coldChain(get('cold_chain'));
  if (!cold.ok) errors.push({ field: 'cold_chain', message: cold.error });
  const reviewed = N.date(get('last_reviewed'));
  if (!reviewed.ok) errors.push({ field: 'last_reviewed', message: reviewed.error });
  const phone = N.text(get('phone'));
  if (phone && !/^[+\d][\d\s\-()]{6,19}$/.test(phone)) errors.push({ field: 'phone', message: `"${phone}" does not look like a phone number` });
  if (errors.length || !name || !website.ok || !cold.ok || !reviewed.ok) return { errors };
  return {
    errors,
    record: {
      name,
      website: website.value,
      cities: N.list(get('cities')),
      licence_no: N.text(get('licence_no')),
      physical_address: N.text(get('physical_address')),
      phone,
      prescription_policy: N.text(get('prescription_policy')),
      return_policy: N.text(get('return_policy')),
      cold_chain: cold.value,
      complaint_notes: N.text(get('complaint_notes')),
      last_reviewed: reviewed.value,
    },
  };
}

/** Insert or update a shop by (case-insensitive) name. Only `fields` are written on update. */
export async function upsertShop(db: Db, s: ShopRecord, fields: readonly string[] = SHOP_FIELDS): Promise<{ id: number; inserted: boolean; changed: boolean }> {
  const cols = ['name', ...SHOP_FIELDS.filter((f) => fields.includes(f))];
  const vals = cols.map((c) => s[c as keyof ShopRecord]);
  const casts: Record<string, string> = { cities: '::text[]', last_reviewed: '::date' };
  const placeholders = cols.map((c, i) => (c === 'cities' ? `ARRAY(SELECT jsonb_array_elements_text($${i + 1}::jsonb))` : `$${i + 1}${casts[c] ?? ''}`));
  const upd = cols.filter((c) => c !== 'name');
  const res = await db.query<{ id: number; inserted: boolean }>(
    `INSERT INTO shops (${cols.join(', ')}) VALUES (${placeholders.join(', ')})
     ON CONFLICT ((lower(name))) DO UPDATE SET
       ${[...upd.map((c) => `${c} = EXCLUDED.${c}`), 'updated_at = now()'].join(', ')}
     WHERE ${upd.length ? `(${upd.map((c) => `shops.${c}`).join(', ')}) IS DISTINCT FROM (${upd.map((c) => `EXCLUDED.${c}`).join(', ')})` : 'false'}
     RETURNING id, (xmax = 0) AS inserted`,
    vals,
  );
  if (res[0]) return { id: res[0].id, inserted: res[0].inserted, changed: !res[0].inserted };
  const found = await db.query<{ id: number }>('SELECT id FROM shops WHERE lower(name) = lower($1)', [s.name]);
  return { id: found[0]!.id, inserted: false, changed: false };
}

export const shopsImporter: Importer<ShopRecord> = {
  kind: 'shops',
  columns: shopColumns,
  validate(row, ctx) {
    const p = parseShop((f) => row.raw(f));
    if (!p.record) {
      for (const e of p.errors) rowError(ctx, row.line, e.field, e.message, row.raw(e.field));
      return null;
    }
    if (!p.record.licence_no) ctx.warnings.push({ line: row.line, field: 'licence_no', message: 'No licence number - this lowers the shop trust score' });
    return { line: row.line, key: `shop "${p.record.name.toLowerCase()}"`, record: p.record };
  },
  async write(db, rows, ctx) {
    const fields = SHOP_FIELDS.filter((f) => ctx.mapping.index.has(f));
    for (const r of rows) {
      const res = await upsertShop(db, r.record, fields);
      if (res.inserted) ctx.report.counts.inserted++;
      else if (res.changed) ctx.report.counts.updated++;
      else ctx.report.counts.unchanged++;
    }
  },
};

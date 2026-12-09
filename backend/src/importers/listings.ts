import type { Db } from '../db/index.ts';
import * as N from '../lib/normalize.ts';
import { rowError, type Importer } from './common.ts';

export interface ListingRecord {
  shop: string; // shop name (resolved to shop_id on write)
  reg_no: string | null;
  listed_name: string;
  listed_strength: string | null;
  listed_pack_size: string | null;
  listed_manufacturer: string | null;
  price_pkr: number;
  delivery_fee: number | null;
  min_order: number | null;
  in_stock: boolean | null;
  description_text: string | null;
  instructions_text: string | null;
  url: string | null;
  collected_at: string | null; // null -> time of import / form submission
}

export const listingColumns = [
  { field: 'shop', required: true, aliases: ['shop', 'shop name', 'pharmacy', 'store', 'seller'] },
  { field: 'reg_no', aliases: ['reg no', 'reg. no.', 'regno', 'registration no', 'drap reg no'] },
  { field: 'listed_name', required: true, aliases: ['product', 'product name', 'name', 'title', 'listed name'] },
  { field: 'listed_strength', aliases: ['strength', 'listed strength'] },
  { field: 'listed_pack_size', aliases: ['pack size', 'pack', 'packing', 'listed pack size'] },
  { field: 'listed_manufacturer', aliases: ['manufacturer', 'company', 'brand owner', 'listed manufacturer'] },
  { field: 'price_pkr', required: true, aliases: ['price', 'price pkr', 'price (pkr)', 'sale price', 'selling price'] },
  { field: 'delivery_fee', aliases: ['delivery fee', 'delivery', 'shipping', 'delivery charges'] },
  { field: 'min_order', aliases: ['min order', 'minimum order', 'min order value'] },
  { field: 'in_stock', aliases: ['in stock', 'stock', 'availability', 'available'] },
  { field: 'description_text', aliases: ['description', 'details', 'description text'] },
  { field: 'instructions_text', aliases: ['instructions', 'directions', 'how to use', 'dosage instructions', 'instructions text'] },
  { field: 'url', aliases: ['url', 'link', 'product url'] },
  { field: 'collected_at', aliases: ['collected at', 'scraped at', 'date', 'checked at', 'as of'] },
];

type FieldError = { field: string; message: string };

/** Shared by the feed importer and the admin form - one set of rules for both. */
export function parseListing(get: (field: string) => string | undefined): { record?: ListingRecord; errors: FieldError[] } {
  const errors: FieldError[] = [];
  const shop = N.text(get('shop'));
  if (!shop) errors.push({ field: 'shop', message: 'Shop is empty' });
  let reg: string | null = null;
  if (N.text(get('reg_no'))) {
    const r = N.regNo(get('reg_no'));
    if (!r.ok) errors.push({ field: 'reg_no', message: r.error });
    else reg = r.value;
  }
  const name = N.text(get('listed_name'));
  if (!name) errors.push({ field: 'listed_name', message: 'Product name is empty' });
  const price = N.money(get('price_pkr'));
  if (!price.ok) errors.push({ field: 'price_pkr', message: price.error });
  else if (price.value === null) errors.push({ field: 'price_pkr', message: 'Price is empty' });
  const fee = N.money(get('delivery_fee'), { allowZero: true });
  if (!fee.ok) errors.push({ field: 'delivery_fee', message: fee.error });
  const minOrder = N.money(get('min_order'), { allowZero: true });
  if (!minOrder.ok) errors.push({ field: 'min_order', message: minOrder.error });
  const stock = N.bool(get('in_stock'));
  if (!stock.ok) errors.push({ field: 'in_stock', message: stock.error });
  const u = N.url(get('url'));
  if (!u.ok) errors.push({ field: 'url', message: u.error });
  const at = N.timestamp(get('collected_at'));
  if (!at.ok) errors.push({ field: 'collected_at', message: at.error });
  else if (at.value && Date.parse(at.value) > Date.now() + 86400000) errors.push({ field: 'collected_at', message: 'Collected date is in the future' });

  if (errors.length || !shop || !name || !price.ok || price.value === null || !fee.ok || !minOrder.ok || !stock.ok || !u.ok || !at.ok) {
    return { errors };
  }
  return {
    errors,
    record: {
      shop,
      reg_no: reg,
      listed_name: name,
      listed_strength: N.text(get('listed_strength')),
      listed_pack_size: N.text(get('listed_pack_size')),
      listed_manufacturer: N.text(get('listed_manufacturer')),
      price_pkr: price.value,
      delivery_fee: fee.value,
      min_order: minOrder.value,
      in_stock: stock.value,
      description_text: N.text(get('description_text')),
      instructions_text: N.text(get('instructions_text')),
      url: u.value,
      collected_at: at.value,
    },
  };
}

export interface InsertListingResult {
  id: number | null; // null = identical row already stored
  warnings: string[];
}

/** Append one listing observation (never updates an existing row). */
export async function insertListing(db: Db, l: ListingRecord, entryMethod: 'feed' | 'admin_form', defaultCollectedAt: string): Promise<InsertListingResult> {
  const warnings: string[] = [];
  const shop = await db.query<{ id: number }>('SELECT id FROM shops WHERE lower(name) = lower($1)', [l.shop]);
  if (!shop[0]) throw new UnknownShopError(l.shop);
  let reg = l.reg_no;
  if (reg) {
    const m = await db.query('SELECT 1 AS x FROM medicines WHERE reg_no = $1', [reg]);
    if (!m.length) {
      warnings.push(`Reg. No. ${reg} given by the shop is not in the DRAP medicines table - stored as unmatched (red flag for review)`);
      reg = null;
    }
  }
  const res = await db.query<{ id: number }>(
    `INSERT INTO shop_listings (shop_id, reg_no, listed_name, listed_strength, listed_pack_size, listed_manufacturer,
        price_pkr, delivery_fee, min_order, in_stock, description_text, instructions_text, url, collected_at, entry_method)
     VALUES ($1::bigint, $2, $3, $4, $5, $6, $7::numeric, $8::numeric, $9::numeric, $10::boolean, $11, $12, $13, $14::timestamptz, $15)
     ON CONFLICT DO NOTHING RETURNING id`,
    [shop[0].id, reg, l.listed_name, l.listed_strength, l.listed_pack_size, l.listed_manufacturer, l.price_pkr, l.delivery_fee,
      l.min_order, l.in_stock, l.description_text, l.instructions_text, l.url, l.collected_at ?? defaultCollectedAt, entryMethod],
  );
  return { id: res[0]?.id ?? null, warnings };
}

export class UnknownShopError extends Error {
  constructor(readonly shop: string) {
    super(`Shop "${shop}" is not in the shops table - add the shop first`);
  }
}

export const listingsImporter: Importer<ListingRecord> = {
  kind: 'listings',
  columns: listingColumns,
  validate(row, ctx) {
    const p = parseListing((f) => row.raw(f));
    if (!p.record) {
      for (const e of p.errors) rowError(ctx, row.line, e.field, e.message, row.raw(e.field));
      return null;
    }
    const r = p.record;
    return {
      line: row.line,
      key: `${r.shop.toLowerCase()} / ${r.url ?? ''} / ${r.listed_name.toLowerCase()} / ${r.listed_pack_size ?? ''} / ${r.collected_at ?? 'now'}`,
      record: r,
    };
  },
  async write(db, rows, ctx) {
    let noDate = 0;
    for (const r of rows) {
      if (!r.record.collected_at) noDate++;
      try {
        const res = await insertListing(db, r.record, 'feed', ctx.importStartedAt);
        for (const w of res.warnings) ctx.warnings.push({ line: r.line, field: 'reg_no', message: w });
        if (res.id) ctx.report.counts.inserted++;
        else ctx.report.counts.unchanged++;
      } catch (e) {
        if (e instanceof UnknownShopError) ctx.errors.push({ line: r.line, field: 'shop', value: e.shop, message: e.message });
        else throw e;
      }
    }
    if (noDate) ctx.report.notes.push(`${noDate} row(s) had no collected_at; the import time was used. Re-importing the same feed will add them again.`);
  },
};

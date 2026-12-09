import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Db } from '../src/db/index.ts';
import { importers, runImport } from '../src/importers/index.ts';
import { readTable, readTableFile } from '../src/lib/table.ts';
import { fixture, freshDb, skipDb } from './helpers.ts';

const csv = (text: string, name = 'inline.csv') => readTable(Buffer.from(text, 'utf8'), name);

describe('importers against PostgreSQL', { skip: skipDb }, () => {
  let db: Db;
  before(async () => {
    db = await freshDb();
  });
  after(async () => {
    await db?.close();
  });

  test('medicines: valid rows imported, problems reported', async () => {
    const r = await runImport(db, readTableFile(fixture('drap_registered_medicines.sample.csv')), importers.medicines!, { source: 'SAMPLE' });
    assert.equal(r.status, 'ok_with_errors');
    assert.equal(r.counts.rowsInFile, 21);
    assert.equal(r.counts.inserted, 14);
    assert.equal(r.counts.duplicatesSkipped, 1);
    assert.equal(r.counts.rejected, 6);
    const lines = (m: RegExp) => r.errors.filter((e) => m.test(e.message)).map((e) => e.line);
    assert.deepEqual(lines(/Conflicting duplicate/), [15, 16]);
    assert.deepEqual(lines(/scientific notation/), [17]);
    assert.deepEqual(lines(/Brand name is empty/), [18]);
    assert.deepEqual(lines(/contains spaces/), [19]);
    assert.deepEqual(lines(/not yes\/no/), [21]);
    assert.ok(r.warnings.some((w) => w.line === 20 && /leading zeros may have been lost/.test(w.message)));
  });

  test('medicines: leading zeros, Urdu and quotes stored exactly', async () => {
    const rows = await db.query<{ reg_no: string; brand: string; is_essential: boolean }>(
      `SELECT reg_no, brand, is_essential FROM medicines WHERE reg_no IN ('000101', '000119', '117') ORDER BY reg_no`,
    );
    assert.deepEqual(rows, [
      { reg_no: '000101', brand: 'Samplodol', is_essential: true },
      { reg_no: '000119', brand: 'ڈیمو سیرپ', is_essential: false },
      { reg_no: '117', brand: 'Shortno', is_essential: false },
    ]);
    const none = await db.query(`SELECT 1 AS x FROM medicines WHERE reg_no IN ('101', '113', '000113')`);
    assert.equal(none.length, 0, 'no zero-stripped or conflicting rows imported');
  });

  test('medicines: re-import is idempotent', async () => {
    const r = await runImport(db, readTableFile(fixture('drap_registered_medicines.sample.csv')), importers.medicines!, { source: 'SAMPLE' });
    assert.equal(r.counts.inserted, 0);
    assert.equal(r.counts.updated, 0);
    assert.equal(r.counts.unchanged, 14);
  });

  test('medicines: changed values are updated and listed; missing columns keep existing values', async () => {
    const r = await runImport(db, csv('Reg No,Brand,Generic,Manufacturer\n000101,Samplodol,Paracetamol,New Owner Pharma\n'), importers.medicines!);
    assert.equal(r.counts.updated, 1);
    assert.deepEqual(r.changes, [{ key: '000101', field: 'manufacturer', old: 'Testco Pharma (Pvt) Ltd', new: 'New Owner Pharma' }]);
    const [m] = await db.query<{ is_essential: boolean; licence_no: string; strength: string }>(`SELECT is_essential, licence_no, strength FROM medicines WHERE reg_no = '000101'`);
    assert.deepEqual(m, { is_essential: true, licence_no: '000512', strength: '500mg' });
  });

  test('missing required column rejects the file and writes nothing', async () => {
    const r = await runImport(db, csv('Brand,Generic\nX,Y\n'), importers.medicines!);
    assert.equal(r.status, 'rejected');
    assert.match(r.errors[0]!.message, /Missing required column\(s\): reg_no/);
  });

  test('dry run checks everything but writes nothing', async () => {
    const r = await runImport(db, csv('Reg No,Brand,Generic\n000900,Dryrun,Paracetamol\n'), importers.medicines!, { dryRun: true });
    assert.equal(r.counts.inserted, 1);
    assert.equal((await db.query(`SELECT 1 AS x FROM medicines WHERE reg_no = '000900'`)).length, 0);
  });

  test('strict mode rejects the whole file on any error', async () => {
    const r = await runImport(db, csv('Reg No,Brand,Generic\n000901,Good,Paracetamol\n,Bad,Paracetamol\n'), importers.medicines!, { strict: true });
    assert.equal(r.status, 'rejected');
    assert.equal((await db.query(`SELECT 1 AS x FROM medicines WHERE reg_no = '000901'`)).length, 0);
  });

  test('xlsx: number-typed reg no. is warned about; text keeps zeros', async () => {
    const r = await runImport(db, readTableFile(fixture('medicines.sample.xlsx')), importers.medicines!);
    assert.equal(r.counts.inserted, 4);
    assert.ok(r.warnings.some((w) => w.line === 3 && /stored as a NUMBER/.test(w.message)));
    assert.equal((await db.query(`SELECT 1 AS x FROM medicines WHERE reg_no = '000201'`)).length, 1);
  });

  test('prices: imported with history, unknown reg no. and bad values rejected', async () => {
    const r = await runImport(db, readTableFile(fixture('drap_prices.sample.csv')), importers.prices!);
    assert.equal(r.counts.inserted, 5);
    assert.equal(r.counts.duplicatesSkipped, 1);
    assert.deepEqual(r.errors.map((e) => e.line), [8, 9, 10, 11, 12]);
    const [p] = await db.query<{ mrp: string }>(`SELECT mrp_pkr::text AS mrp FROM prices WHERE reg_no = '000101' AND pack_size = '10x10''s'`);
    assert.equal(p!.mrp, '1250.00');
  });

  test('prices: xlsx date cell is converted correctly', async () => {
    await runImport(db, readTableFile(fixture('prices.sample.xlsx')), importers.prices!);
    const [p] = await db.query<{ d: string }>(`SELECT effective_from::text AS d FROM prices WHERE reg_no = '000201'`);
    assert.equal(p!.d, '2026-03-05');
  });

  test('prices: a new MRP is added as history; old price is never overwritten', async () => {
    const r = await runImport(db, csv('Reg No,Pack Size,MRP,Effective From\n000101,20\'s,290,2026-01-01\n000101,20\'s,275,01/07/2025\n'), importers.prices!);
    assert.equal(r.counts.inserted, 2);
    assert.ok(r.warnings.some((w) => /already recorded at Rs 260/.test(w.message)));
    const hist = await db.query<{ mrp: string; eff: string }>(
      `SELECT mrp_pkr::text AS mrp, effective_from::text AS eff FROM prices WHERE reg_no = '000101' AND pack_size = '20''s' ORDER BY effective_from, id`,
    );
    assert.deepEqual(hist, [
      { mrp: '260.00', eff: '2025-07-01' },
      { mrp: '275.00', eff: '2025-07-01' },
      { mrp: '290.00', eff: '2026-01-01' },
    ]);
  });

  test('prices: database blocks UPDATE and DELETE', async () => {
    await assert.rejects(db.query(`UPDATE prices SET mrp_pkr = 1`), /append-only/);
    await assert.rejects(db.query(`DELETE FROM prices`), /append-only/);
  });

  test('prices: deliberate admin correction is possible with the override', async () => {
    const n = await db.transaction(async (tx) => {
      await tx.query(`SET LOCAL dawaguard.allow_history_edit = 'on'`);
      return tx.query(`DELETE FROM prices WHERE reg_no = '000201' RETURNING id`);
    });
    assert.equal(n.length, 1);
    await assert.rejects(db.query(`DELETE FROM prices`), /append-only/, 'override does not leak outside the transaction');
  });

  test('recalls: with and without reg no.; bad rows rejected; re-import idempotent', async () => {
    const r = await runImport(db, readTableFile(fixture('drap_recalls.sample.csv')), importers.recalls!);
    assert.equal(r.counts.inserted, 3);
    assert.deepEqual(r.errors.map((e) => e.line), [5, 6]);
    assert.ok(r.warnings.some((w) => /ALL batches/.test(w.message)));
    const again = await runImport(db, readTableFile(fixture('drap_recalls.sample.csv')), importers.recalls!);
    assert.equal(again.counts.inserted, 0);
    assert.equal(again.counts.unchanged, 3);
    const [spurious] = await db.query<{ reg_no: null; product_name: string }>(`SELECT reg_no, product_name FROM recalls WHERE batch_no = 'FM001'`);
    assert.deepEqual(spurious, { reg_no: null, product_name: 'Fakemycin 500mg' });
  });

  test('shops: imported, invalid rejected, re-import unchanged', async () => {
    const r = await runImport(db, readTableFile(fixture('shops.sample.csv')), importers.shops!);
    assert.equal(r.counts.inserted, 2);
    assert.equal(r.counts.rejected, 1);
    const [s] = await db.query<{ cities: string[]; cold_chain: string }>(`SELECT cities, cold_chain FROM shops WHERE name = 'Sample Pharmacy Online'`);
    assert.deepEqual(s, { cities: ['Lahore', 'Karachi'], cold_chain: 'yes' });
    const again = await runImport(db, readTableFile(fixture('shops.sample.csv')), importers.shops!);
    assert.equal(again.counts.unchanged, 2);
  });

  test('listings: imported; unknown shop rejected; unknown reg no. stored unmatched', async () => {
    const r = await runImport(db, readTableFile(fixture('listings.sample.csv')), importers.listings!);
    assert.equal(r.counts.inserted, 3);
    assert.deepEqual(r.errors.map((e) => e.line), [5, 6]);
    assert.ok(r.warnings.some((w) => /123456.*not in the DRAP/.test(w.message)));
    const [m] = await db.query<{ reg_no: string | null }>(`SELECT reg_no FROM shop_listings WHERE listed_name = 'Mystery Tabs'`);
    assert.equal(m!.reg_no, null);
    const again = await runImport(db, readTableFile(fixture('listings.sample.csv')), importers.listings!);
    assert.equal(again.counts.inserted, 0, 'same feed with collected_at is not duplicated');
  });

  test('listings: price history kept; only reg_no (match result) may be updated', async () => {
    await runImport(db, csv('Shop,Product Name,Pack Size,Price,URL,Collected At\nSample Pharmacy Online,Samplodol 500mg Tablets,20\'s,240,https://sample-pharmacy.example/p/samplodol,2026-11-27T10:00:00Z\n'), importers.listings!);
    const hist = await db.query<{ price: string }>(`SELECT price_pkr::text AS price FROM shop_listings WHERE listed_name = 'Samplodol 500mg Tablets' ORDER BY collected_at`);
    assert.deepEqual(hist.map((h) => h.price), ['250.00', '240.00']);
    await assert.rejects(db.query(`UPDATE shop_listings SET price_pkr = 1`), /append-only/);
    await assert.rejects(db.query(`DELETE FROM shop_listings`), /append-only/);
    const upd = await db.query(`UPDATE shop_listings SET reg_no = '000101' WHERE listed_name = 'Samplodol Tabs' RETURNING id`);
    assert.equal(upd.length, 1);
  });

  test('every import run is logged with its report', async () => {
    const runs = await db.query<{ kind: string; status: string }>(`SELECT kind, status FROM import_runs ORDER BY id`);
    assert.ok(runs.length >= 15);
    assert.ok(runs.some((r) => r.status === 'rejected'));
  });
});

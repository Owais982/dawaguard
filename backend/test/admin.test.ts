import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { Db } from '../src/db/index.ts';
import { createAdminServer } from '../src/admin/server.ts';
import { freshDb, skipDb } from './helpers.ts';

describe('admin entry form', { skip: skipDb }, () => {
  let db: Db;
  let server: Server;
  let base = '';
  const auth = 'Basic ' + Buffer.from('admin:test-password-123').toString('base64');
  const get = (p: string, h: Record<string, string> = { authorization: auth }) => fetch(base + p, { headers: h, redirect: 'manual' });
  const post = (p: string, body: Record<string, string>, h: Record<string, string> = {}) =>
    fetch(base + p, { method: 'POST', redirect: 'manual', headers: { authorization: auth, 'content-type': 'application/x-www-form-urlencoded', ...h }, body: new URLSearchParams(body) });
  const token = async (p: string) => /name="_csrf" value="([^"]+)"/.exec(await (await get(p)).text())![1]!;

  before(async () => {
    db = await freshDb();
    await db.query(`INSERT INTO medicines (reg_no, brand, generic_salt, source) VALUES ('000101', 'Samplodol', 'Paracetamol', 'test')`);
    server = createAdminServer({ db, user: 'admin', password: 'test-password-123' });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  after(async () => {
    await new Promise((r) => server?.close(r));
    await db?.close();
  });

  test('refuses weak admin passwords', () => {
    assert.throws(() => createAdminServer({ db, user: 'a', password: 'short' }), /at least 12/);
  });

  test('requires login', async () => {
    assert.equal((await get('/admin', {})).status, 401);
    assert.equal((await get('/admin', { authorization: 'Basic ' + Buffer.from('admin:wrong').toString('base64') })).status, 401);
    assert.equal((await get('/admin')).status, 200);
  });

  test('pages send security headers', async () => {
    const r = await get('/admin');
    assert.match(r.headers.get('content-security-policy') ?? '', /default-src 'none'/);
    assert.equal(r.headers.get('cache-control'), 'no-store');
  });

  test('forms need a valid CSRF token and same origin', async () => {
    assert.equal((await post('/admin/shops', { name: 'X' })).status, 403);
    assert.equal((await post('/admin/shops', { name: 'X', _csrf: 'forged' })).status, 403);
    const t = await token('/admin/shops');
    assert.equal((await post('/admin/shops', { name: 'X', _csrf: t }, { origin: 'https://evil.example' })).status, 403);
  });

  test('add a shop, then a listing; invalid input is shown back with errors', async () => {
    const t = await token('/admin/shops');
    const bad = await post('/admin/shops', { _csrf: t, name: 'Form Pharmacy', website: 'not a url' });
    assert.equal(bad.status, 400);
    assert.match(await bad.text(), /not a valid URL/);
    const ok = await post('/admin/shops', { _csrf: t, name: 'Form Pharmacy', website: 'https://form.example', cities: 'Multan', cold_chain: 'no' });
    assert.equal(ok.status, 303);

    const lt = await token('/admin/listings');
    const badListing = await post('/admin/listings', { _csrf: lt, shop: 'Form Pharmacy', listed_name: 'Samplodol', price_pkr: 'free' });
    assert.equal(badListing.status, 400);
    const saved = await post('/admin/listings', {
      _csrf: lt, shop: 'Form Pharmacy', reg_no: '000101', listed_name: 'Samplodol <b>500</b>', price_pkr: 'Rs 99', in_stock: 'yes',
      instructions_text: '<script>alert(1)</script>',
    });
    assert.equal(saved.status, 303);
    const [row] = await db.query<{ entry_method: string; reg_no: string; price: string }>(
      `SELECT entry_method, reg_no, price_pkr::text AS price FROM shop_listings WHERE listed_name LIKE 'Samplodol%'`,
    );
    assert.deepEqual(row, { entry_method: 'admin_form', reg_no: '000101', price: '99.00' });
    const html = await (await get('/admin/listings')).text();
    assert.ok(html.includes('Samplodol &lt;b&gt;500&lt;/b&gt;'), 'output is HTML-escaped');
    assert.ok(!html.includes('<b>500</b>'));
  });

  test('locks out after repeated wrong passwords', async () => {
    const wrong = { authorization: 'Basic ' + Buffer.from('admin:nope').toString('base64') };
    for (let i = 0; i < 10; i++) await get('/admin', wrong);
    assert.equal((await get('/admin')).status, 429);
  });
});

// HTTP API: data, scanning, chat, accounts and profiles (against a real PostgreSQL test database).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, photo } from './helpers.js';

let A;
before(async () => { A = await startApp({ withDb: true }); });
after(async () => { await A.close(); });

test('health, config, meta, search, medicine page, alerts, price check', async () => {
  assert.equal((await A.call('GET', '/api/health')).data.ai, 'mock');
  assert.equal((await A.call('GET', '/api/config')).data.mapsKey, 'test-key');
  const meta = (await A.call('GET', '/api/meta')).data; assert.ok(meta.drap.products > 15000); assert.equal(meta.guides, 16);
  const s = (await A.call('GET', '/api/search?q=brufen')).data;
  assert.ok(s.drap.length && s.reference.length && s.shop.length);
  const m = (await A.call('GET', '/api/medicine/19364')).data;
  assert.equal(m.medicine.brand, 'Risek'); assert.ok(m.packs.length && m.substitutes.length && m.reference);
  assert.equal((await A.call('GET', '/api/medicine/99999999')).status, 404);
  assert.ok((await A.call('GET', '/api/alerts')).data.items.length >= 50);
  const pc = (await A.call('POST', '/api/price-check', { reg_no: '19364', pack_size: "2 x 7's", price: 1200 })).data;
  assert.equal(pc.status, 'ABOVE_MRP'); assert.equal(pc.mrp_pkr, 991.14);
  assert.equal((await A.call('GET', '/api/guides/ponstan-250mg-mefenamic-acid')).data.author, '@Nabia');
  assert.equal((await A.call('GET', '/api/nothing')).status, 404);
});

test('search by: brand, generic, manufacturer, batch number on DRAP alerts, DRAP reg. no.', async () => {
  const by = async (q, b) => (await A.call('GET', `/api/search?q=${encodeURIComponent(q)}&by=${b}`)).data;
  assert.ok((await by('panadol', 'name')).drap.every((m) => /panadol/i.test(m.brand)));
  assert.ok((await by('paracetamol', 'generic')).drap.every((m) => /paracetamol/i.test(m.generic_salt)));
  const mk = await by('haleon', 'maker'); assert.ok(mk.drap.length && mk.drap.every((m) => /haleon/i.test(m.manufacturer)));
  const bt = await by('8186', 'batch'); assert.deepEqual(bt.alerts.map((a) => a.brand), ['Preva-28F']); assert.equal(bt.drap.length, 0);
  assert.equal((await by('101138', 'reg')).drap[0].brand, 'Panadol');
  assert.equal((await by('panadol', 'nonsense')).by, 'all', 'unknown filter falls back to all');
});

test('chat can stream its answer as JSON lines', async () => {
  const r = await fetch(A.base + '/api/ai/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ stream: true, messages: [{ role: 'user', content: 'Panadol fever' }] }) });
  assert.match(r.headers.get('content-type'), /ndjson/);
  const lines = (await r.text()).trim().split('\n').map((l) => JSON.parse(l));
  const done = lines.find((l) => l.t === 'done'); assert.ok(done && done.text.includes('Test mode'));
  assert.equal((await A.call('POST', '/api/ai/chat', { messages: [{ role: 'user', content: 'Panadol' }] })).status, 200, 'plain JSON still works');
});

test('scan endpoints with the test-mode AI', async () => {
  let r = (await A.call('POST', '/api/ai/scan', { images: [photo({ brand: 'Ponstan', strength: '250mg', dosage_form: 'Capsule', expiry: '06/2028' })] })).data;
  assert.equal(r.status, 'result'); assert.equal(r.verdict, 'VERIFIED'); assert.equal(r.guide.title.startsWith('Ponstan'), true);
  r = (await A.call('POST', '/api/ai/scan', { images: [photo({ brand: 'Zyxorin', expiry: '06/2028' })] })).data;
  assert.equal(r.status, 'need_batch');
  const b = (await A.call('POST', '/api/ai/scan/batch', { read: r.read, batch: 'AB1234' })).data; assert.equal(b.status, 'refused');
  r = (await A.call('POST', '/api/ai/scan', { images: [photo({ is_medicine_pack: false })] })).data; assert.equal(r.status, 'no_pack');
  const real = await A.call('POST', '/api/ai/scan', { images: ['data:image/jpeg;base64,/9j/4AAQ'] });
  assert.equal(real.status, 503); assert.equal(real.data.error, 'test_mode');
  assert.equal((await A.call('POST', '/api/ai/scan', { images: [] })).data.error, 'no_image');
  assert.equal((await A.call('POST', '/api/ai/scan', { images: ['data:text/html;base64,PGI+'] })).data.error, 'bad_image_type');
  const e = (await A.call('POST', '/api/ai/scan/expiry', { read: { brand: 'Rigix', strength: '10mg', dosage_form: 'Tablet', expiry: '01/2024' }, expiry: '10/2028' })).data;
  assert.equal(e.verdict, 'VERIFIED');
});

test('chat endpoint (test mode) and emergency flag', async () => {
  const r = (await A.call('POST', '/api/ai/chat', { messages: [{ role: 'user', content: 'is nuberol forte real?' }] })).data;
  assert.match(r.text, /Test mode/); assert.match(r.text, /Nuberol Forte/); assert.ok(r.toolsUsed.includes('verified_medicine'));
  const bp = (await A.call('POST', '/api/ai/chat', { messages: [{ role: 'user', content: 'high bp tablet?' }] })).data; assert.match(bp.text, /Losartan/);
  assert.equal((await A.call('POST', '/api/ai/chat', { messages: [{ role: 'user', content: 'my child swallowed too many tablets' }] })).data.emergency, true);
  assert.equal((await A.call('POST', '/api/ai/chat', { messages: [] })).status, 400);
});

test('accounts: register, profile (health encrypted), medicines, scan history, export, delete', async () => {
  assert.equal((await A.call('GET', '/api/me/profile')).status, 401);
  // sign up with a Gmail + password: a code is emailed, the account exists only after the code
  const reg = await A.call('POST', '/api/auth/register', { email: 'Nabia@Gmail.com', password: 'correct horse 1', name: 'Nabia', language: 'rur' });
  assert.equal(reg.status, 202);
  const code = A.sent.at(-1).code;
  const ver = await A.call('POST', '/api/auth/verify', { email: 'nabia@gmail.com', code });
  assert.equal(ver.status, 201); assert.match(ver.headers.get('set-cookie'), /HttpOnly/i); assert.match(ver.headers.get('set-cookie'), /SameSite=Lax/i);
  assert.equal((await A.call('POST', '/api/auth/register', { email: 'nabia@gmail.com', password: 'correct horse 1' }, { useJar: false })).data.error, 'account_exists');
  assert.equal((await A.call('POST', '/api/auth/login', { email: 'x@gmail.com', password: 'whatever1' }, { useJar: false })).status, 401);

  // CSRF guard: a non-JSON body cannot change data
  assert.equal((await A.call('PUT', '/api/me/profile', 'name=x', { json: false })).status, 415);
  const p = (await A.call('PUT', '/api/me/profile', { name: 'Nabia K', city: 'Lahore', language: 'ur', birthYear: 1999, saveScans: true, health: { allergies: 'penicillin, sulfa', conditions: ['asthma'], notes: 'inhaler at night' } })).data.profile;
  assert.deepEqual(p.health.allergies, ['penicillin', 'sulfa']); assert.equal(p.city, 'Lahore');
  const raw = (await A.db.query("SELECT health_enc FROM profiles")).rows[0].health_enc;
  assert.ok(!raw.toString('utf8').includes('penicillin'), 'health details are encrypted at rest');
  assert.equal((await A.call('PUT', '/api/me/profile', { birthYear: 1800 })).data.error, 'bad_birth_year');

  const m = (await A.call('POST', '/api/me/medicines', { name: 'Risek 40', strength: '40mg', notes: 'before breakfast' })).data;
  assert.equal(m.notes, 'before breakfast'); assert.ok(m.verified); assert.ok(m.alerts.some((a) => a.batch === '059PA5'));
  assert.equal((await A.call('GET', '/api/me/medicines')).data.length, 1);

  await A.call('POST', '/api/ai/scan', { images: [photo({ brand: 'Rigix', strength: '10mg', dosage_form: 'Tablet', expiry: '06/2028' })] });
  const scans = (await A.call('GET', '/api/me/scans')).data; assert.equal(scans.length, 1); assert.equal(scans[0].verdict, 'VERIFIED');
  await A.call('PUT', '/api/me/profile', { name: 'Nabia K', saveScans: false });
  await A.call('POST', '/api/ai/scan', { images: [photo({ brand: 'Rigix', strength: '10mg', dosage_form: 'Tablet', expiry: '06/2028' })] });
  assert.equal((await A.call('GET', '/api/me/scans')).data.length, 1, 'scan history off -> not saved');

  const ex = await A.call('GET', '/api/me/export'); assert.match(ex.headers.get('content-disposition'), /attachment/); assert.equal(ex.data.medicines.length, 1);

  // log out / log in again
  await A.call('POST', '/api/auth/logout', {});
  assert.equal((await A.call('GET', '/api/auth/me')).data.user, null);
  assert.equal((await A.call('POST', '/api/auth/login', { email: 'NABIA@gmail.com', password: 'correct horse 1' })).status, 200);
  assert.equal((await A.call('GET', '/api/me/profile')).data.profile.name, 'Nabia K');

  assert.equal((await A.call('DELETE', '/api/me', { password: 'wrong' })).status, 401);
  assert.equal((await A.call('DELETE', '/api/me', { password: 'correct horse 1' })).status, 200);
  for (const t of ['users', 'profiles', 'saved_medicines', 'scans', 'sessions']) assert.equal((await A.db.query(`SELECT count(*)::int n FROM ${t}`)).rows[0].n, 0, t + ' emptied');
});

test('security headers: camera allowed only for this site, Google Maps frames only', async () => {
  const r = await A.call('GET', '/api/health');
  assert.match(r.headers.get('permissions-policy'), /camera=\(self\)/);
  assert.match(r.headers.get('content-security-policy'), /frame-src https:\/\/www\.google\.com/);
});

test('scan: Brexin photo is compared with the genuine reference pack (second AI look)', async () => {
  const p = (ref) => 'data:application/json;base64,' + Buffer.from(JSON.stringify({ read: { brand: 'Brexin', strength: '20 mg', dosage_form: 'Tablets', batch_no: 'BX1234', expiry: '06/2099', retail_price_printed: true }, ref })).toString('base64');
  let r = (await A.call('POST', '/api/ai/scan', { images: [p({ marks: [{ id: 'bml', seen: 'no', note: 'no BML on the front' }] })] })).data;
  assert.equal(r.status, 'result'); assert.equal(r.verdict, 'DO_NOT_USE'); assert.equal(r.read.ref_check.marks[0].seen, 'no');
  // the typed-batch step keeps the comparison
  const b = (await A.call('POST', '/api/ai/scan/batch', { read: r.read, batch: 'BX1234' })).data; assert.equal(b.verdict, 'DO_NOT_USE');
  r = (await A.call('POST', '/api/ai/scan', { images: [p({ marks: [{ id: 'bml', seen: 'yes' }] })] })).data;
  assert.notEqual(r.verdict, 'DO_NOT_USE'); assert.match(r.checks.map((c) => c.text).join('\n'), /like the genuine Brexin/);
});
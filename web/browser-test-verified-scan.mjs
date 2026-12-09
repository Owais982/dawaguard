// Scanner: medicines on DawaGuard's verified list (16 guides + recorded genuine packs) -> "Verified medicine" with NO batch number.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const BASE = 'http://127.0.0.1:8765/index.html'; let nav = 0; const U = (h = '') => `${BASE}?n=${++nav}${h}`;
const PACK = '/home/claude/webtest/pack.png';
const b = await chromium.launch(); const errors = [], results = [];
const ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  -> ' + x : ''}`);
const MOCK = () => { const sample = async () => ({ text: 'ok' });
  sample.json = async (p, o) => (o?.images ? { read: window.__read, info: null } : null); sample.limits = async () => ({ images: true });
  window.claude = { use: async (n) => (n === 'sample' ? sample : null) }; };
const ctx = await b.newContext({ viewport: { width: 1180, height: 900 } }); await ctx.addInitScript(MOCK);
const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
await page.goto(U('#scan')); await page.waitForTimeout(1500);
const scanAs = async (read) => { await page.evaluate((r) => (window.__read = r), read); await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]');
  await page.waitForSelector('.verdict'); const v = (await page.textContent('.verdict .word')).trim(), txt = await page.textContent('#view');
  const asked = !!(await page.$('#needbatchf')); const formOpen = await page.isVisible('#mbatch').catch(() => false);
  await page.click('[data-act=scanReset]').catch(() => {}); if (asked) await page.goto(U('#scan')), await page.waitForTimeout(500); return { v, txt, asked, formOpen }; };
const packs = [['Rigix', '10mg', 'Tablet'], ['Panadol Extra', '500mg + 65mg', 'Tablet'], ['Calpol', '500mg', 'Tablet'], ['Paracetamol', '500mg', 'Tablet', 'Pharmedic Laboratories'],
  ['Risek', '40mg', 'Capsule'], ['Brufen', '200mg', 'Tablet'], ['Motilium', '10mg', 'Tablet'], ['AZM', '250mg', 'Tablet'], ['Gravinate', '50mg', 'Tablet'], ['Zestril', '10mg', 'Tablet'],
  ['Rivotril', '2mg', 'Tablet'], ['Nuberol Forte', '650mg + 50mg', 'Tablet'], ['Bepsar', '50mg', 'Tablet'], ['Dicloran', '50mg', 'Tablet'], ['Nimesil', '100mg', 'Granules'], ['Ponstan', '250mg', 'Capsule']];
for (const [brand, strength, dosage_form, manufacturer] of packs) {
  const r = await scanAs({ brand, strength, dosage_form, manufacturer: manufacturer || null, reg_no: null, batch_no: null, expiry: '06/2028', retail_price_printed: true });
  ok(`${brand} ${strength}, no batch -> Verified medicine, batch not asked`, r.v === 'Verified medicine' && !r.asked && !r.formOpen && r.txt.includes('No batch number needed'), `${r.v}${r.asked ? ' (asked for batch)' : ''}`);
}
let r = await scanAs({ brand: 'Risek', strength: '40mg', reg_no: null, batch_no: null, expiry: '06/2028' });
ok('Risek 40 with form unreadable -> still Verified (guide is capsules, injection alert not applied)', r.v === 'Verified medicine', r.v);
r = await scanAs({ brand: 'Risek', strength: '40mg', dosage_form: 'IV injection', reg_no: null, batch_no: null, expiry: '06/2028' });
ok('Risek 40 IV injection without batch -> still Do not use (DRAP fake alert)', r.v === 'Do not use', r.v);
r = await scanAs({ brand: 'Rigix', strength: '10mg', dosage_form: 'Tablet', batch_no: null, expiry: null });
ok('Rigix, expiry unreadable -> Verified, with a reminder to check expiry', r.v === 'Verified medicine' && r.txt.includes('Check it on the pack'), r.v);
r = await scanAs({ brand: 'Rigix', strength: '10mg', dosage_form: 'Tablet', batch_no: null, expiry: '01/2024' });
ok('Rigix expired -> "Expired: do not use" (not "report to DRAP")', r.v === 'Expired: do not use' && !r.txt.includes('report it to DRAP'), r.v);
await page.goto(U('#scan')); await page.waitForTimeout(500);
await page.evaluate(() => (window.__read = { brand: 'Ginkgo Focus', generic_salt: 'Ginkgo Biloba Extract (BP), Panax Ginseng Extract (BP)', strength: 'Ginkgo Biloba Extract 120 mg, Panax Ginseng Extract 150 mg per tablet', dosage_form: 'Tablet', batch_no: 'GKF032', mfg_date: null, expiry: '10/2026', pack_size: '30 tablets', mrp_printed_pkr: 1150, physical_concerns: ['Photo is dark and slightly blurred'] }));
await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]'); await page.waitForSelector('.verdict');
{ const tx = await page.textContent('#view'), v = (await page.textContent('.verdict .word')).trim(), chip = (await page.textContent('.verdict .chip')).trim();
  ok('user Ginkgo Focus scan (exp 10/2026) -> "Expired: do not use", verified chip, no DRAP report, expiry box shown', v === 'Expired: do not use' && chip === 'On DawaGuard verified list' && tx.includes('(10/2026) has passed') && !tx.includes('report it to DRAP') && await page.isVisible('#mexp'), `${v} / ${chip}`); }
await page.screenshot({ path: '/home/claude/webtest/ginkgo_exp.png' });
await page.fill('#mexp', '10/2028'); await page.click('#expf button');
{ const v = (await page.textContent('.verdict .word')).trim(), tx = await page.textContent('#view');
  ok('type the real expiry 10/2028 -> Verified medicine, expiry marked "typed by you"', v === 'Verified medicine' && tx.includes('Not expired (expiry 2028-10)'), v); }
await page.fill('#mexp', 'abc').catch(() => {});
await page.goto(U('#scan')); await page.waitForTimeout(500);
r = await scanAs({ brand: 'Brufen', strength: '400mg', dosage_form: 'Tablet', batch_no: null, expiry: '06/2028' });
ok('Brufen 400 (guide is Brufen 200) -> not verified', r.v !== 'Verified medicine', r.v);
r = await scanAs({ brand: 'Panadol', strength: '500mg', dosage_form: 'Tablet', batch_no: null, expiry: '06/2028' });
ok('plain Panadol (guide is Panadol Extra) -> not verified', r.v !== 'Verified medicine', r.v);
r = await scanAs({ brand: 'Vitamax Women', batch_no: null, expiry: '06/2028' });
ok('Vitamax Women (recorded genuine pack), no batch -> Verified medicine', r.v === 'Verified medicine' && !r.asked, r.v);
r = await scanAs({ brand: 'Dicloran', strength: '50mg', dosage_form: 'Tablet', batch_no: null, expiry: '06/2028', physical_concerns: ['blurred print'] });
ok('Dicloran with blurred print -> still Verified medicine, with "Please also check" listing the blurred print', r.v === 'Verified medicine' && r.txt.includes('Please also check this on the pack') && r.txt.includes('blurred print'), r.v);
r = await scanAs({ brand: 'Nutrifactor Ginkgo Focus', batch_no: null, expiry: '06/2028', retail_price_printed: false });
ok('Nutrifactor Ginkgo Focus, no price seen -> Verified medicine + note, never "Not verified" next to "verified list"', r.v === 'Verified medicine' && !r.txt.includes('Not verified') && r.txt.includes('GKF032') && r.txt.includes('No retail price'), r.v);
r = await scanAs({ brand: 'Entamizol DS', strength: '500mg/400mg', dosage_form: 'Tablet', batch_no: '872624XV', reg_no: null, expiry: '06/2028' });
ok('"Entamizol DS" (one letter different from the recorded "entamizole") -> Verified, batch not called another product', r.v === 'Verified medicine' && !r.txt.includes('not for this product'), r.v);
r = await scanAs({ brand: 'Entamizole DS', strength: '500mg + 400mg', dosage_form: 'Tablet', batch_no: '872624 XV', expiry: '06/2028', manufacturer: 'Abbott Laboratories (Pakistan) Ltd.', reg_no: '008162' });
ok('Entamizole DS: batch read with a space + "Ltd." vs DRAP "Limited" -> Verified, no false warnings', r.v === 'Verified medicine' && !r.txt.includes('Please also check'), r.v);
r = await scanAs({ brand: 'Entamizole DS', strength: '500mg + 400mg', dosage_form: 'Tablet', batch_no: '872624XV', is_loose: true, expiry: '06/2028' });
ok('strip photo wrongly marked loose but batch printed -> treated as strip, Verified', r.v === 'Verified medicine', r.v);
r = await scanAs({ brand: 'Panadol', strength: '500mg', dosage_form: 'Tablet', batch_no: null, expiry: '06/2028', manufacturer: 'GSK' });
ok('near-name matching does not make plain Panadol verified', r.v !== 'Verified medicine', r.v);
await page.goto(U('#scan')); await page.waitForTimeout(500);
await page.evaluate(() => (window.__read = { brand: 'Ponstan', strength: '250mg', dosage_form: 'Capsule', batch_no: null, expiry: '06/2028' }));
await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]'); await page.waitForSelector('.verdict');
ok('result shows the Ponstan guide card', (await page.textContent('#view')).includes('Ponstan 250mg'));
await page.screenshot({ path: '/home/claude/webtest/verified.png', fullPage: false });
console.log(results.join('\n')); console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no page errors');
console.log(`${results.filter((x) => x.startsWith('PASS')).length}/${results.length} passed`); await b.close();

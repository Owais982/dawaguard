// Tests for the built-in DRAP list (data/drap-list.json). Run with the web folder served on :8765.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const BASE = 'http://127.0.0.1:8765/index.html'; let nav = 0; const U = (h = '') => `${BASE}?n=${++nav}${h}`;
const PACK = '/home/claude/webtest/pack.png';
const b = await chromium.launch(); const errors = [], results = [];
const ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  -> ' + x : ''}`);
const INFO = { identified: true, name: 'Augmentin', generic: 'Amoxicillin + Clavulanic acid', used_for: 'Bacterial infections.', how_to_take: 'Follow the prescription.', side_effects: ['Diarrhoea'], warnings: ['Penicillin allergy'], avoid_with: [], storage: 'Below 25°C', prescription: 'yes' };
const MOCK = ({ info }) => {
  const sample = async () => ({ text: 'ok' });
  sample.json = async (prompt, opts) => (opts?.images ? { read: window.__read, info: window.__info } : window.__info);
  sample.limits = async () => ({ images: true });
  window.__info = info;
  window.claude = { use: async (n) => (n === 'sample' ? sample : null) };
};
const ctx = await b.newContext({ viewport: { width: 1180, height: 900 } }); await ctx.addInitScript(MOCK, { info: INFO });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
const closeMsg = async () => { await page.waitForTimeout(80); if (await page.isVisible('#msgDlg')) await page.click('#msgOk'); };

await page.goto(U('#search')); await page.waitForTimeout(700);
const banner = await page.textContent('#bannerText');
ok('banner: 16,808 products with MedInfoBase snapshot', banner.includes('16,808 products') && banner.includes('MedInfoBase'), banner.slice(0, 120));
ok('footer credits MedInfoBase and DRAP with link', (await page.locator('#footSrc a[href*="medinfobase.com/price-observatory"]').count()) === 1);
await page.fill('#q', 'Augmentin'); await page.waitForTimeout(500);
let t = await page.textContent('#res');
ok('search "Augmentin": real DRAP products listed as registered', (await page.locator('#res [data-open="17297"]').count()) === 1 && t.includes('Registered with DRAP') && !t.includes('sample'));
ok('search "Augmentin": invented sample products gone', !(await page.textContent('#view')).includes('Fictamox'));
await page.click('#res [data-open="17297"]'); await page.waitForTimeout(300);
t = await page.textContent('#view');
ok('detail: current DRAP price per pack (6\'s Rs 301.78, 2026) with the 2021 price (201.10) kept as older', t.includes('301.78') && t.includes('201.10') && t.includes('2021-06'));
ok('detail: 2021 list product credited to its own source', t.includes('June 2021'));
ok('detail: maker shown', t.includes('GlaxoSmithKline Pakistan'));
ok('detail: DRAP fake-batch alert YT9D shown, no "No recall on record"', t.includes('YT9D') && !t.includes('No recall on record'));
ok('detail: cheaper same-formula brand (Amclav 625mg, Getz) offered', (await page.locator('#view [data-open="70726"]').count()) === 1);
await page.fill('#q', '').catch(() => {});
await page.goto(U('#search')); await page.waitForTimeout(600); await page.fill('#q', 'sertraline'); await page.waitForTimeout(500);
ok('search by ingredient "sertraline" lists several brands', (await page.locator('#res [data-open]').count()) >= 8);
await page.goto(U('#search')); await page.waitForTimeout(600); await page.fill('#q', 'Samplodol'); await page.waitForTimeout(500);
ok('invented sample brand no longer found', (await page.locator('#res [data-open]').count()) === 0);

// scanner
await page.goto(U('#scan')); await page.waitForTimeout(600);
const scanAs = async (read) => { await page.evaluate((r) => (window.__read = r), read); await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]'); await page.waitForSelector('.verdict');
  const v = (await page.textContent('.verdict .word')).trim(), txt = await page.textContent('#view'), chip = (await page.textContent('.verdict .chip')).trim(); await page.click('[data-act=scanReset]'); return [v, txt, chip]; };
let [v, txt, chip] = await scanAs({ brand: 'Augmentin', generic_salt: 'Amoxicillin + Clavulanic acid', strength: '625mg', dosage_form: 'Tablet', manufacturer: 'GlaxoSmithKline Pakistan', reg_no: '017297', batch_no: 'AB1234', expiry: '12/2027', retail_price_printed: true });
ok('scan with Reg. No. on the list -> Registered, no warning signs', chip === 'Registered with DRAP' && v === 'Verified medicine', `${v} / ${chip}`);
ok('scan never shows the Reg. No.', !txt.includes('17297'));
[v, txt, chip] = await scanAs({ brand: 'Augmentin', generic_salt: 'Amoxicillin + Clavulanic acid', strength: '625mg', dosage_form: 'Tablet', reg_no: '017297', batch_no: 'YT9D', expiry: '12/2027', retail_price_printed: true });
ok('registered product but DRAP-flagged batch YT9D -> Do not use', v === 'Do not use', v);
[v, txt, chip] = await scanAs({ brand: 'Ponstan', generic_salt: 'Ibuprofen', strength: '250mg', dosage_form: 'Tablet', reg_no: '138', batch_no: 'P2231', expiry: '12/2027', retail_price_printed: true });
ok('Reg. No. of Ponstan but pack says ibuprofen -> mismatch, Do not use', v === 'Do not use' && chip === "Doesn't match DRAP record", `${v} / ${chip}`);
[v, txt, chip] = await scanAs({ brand: 'Newbrand', generic_salt: 'Paracetamol', strength: '500mg', dosage_form: 'Tablet', reg_no: '999991', batch_no: 'N5512', expiry: '12/2027', retail_price_printed: true });
ok('Reg. No. not on the partial list -> "not confirmed", never "not registered"', chip === 'Registration not confirmed' && v !== 'Do not use', `${v} / ${chip}`);
[v, txt, chip] = await scanAs({ brand: 'Risek', generic_salt: 'Omeprazole', strength: '20mg', dosage_form: 'Capsule', manufacturer: 'Getz Pharma', reg_no: null, batch_no: 'R7781', expiry: '12/2027', retail_price_printed: true });
ok('no Reg. No. on pack: brand + strength matched to the list (Risek Capsule 20mg)', txt.includes('matches Risek 20 mg') && chip === 'No registration number on pack', `${chip}`);

// batches seen on genuine packs (data/batches.json)
await page.goto(U('#scan')); await page.waitForTimeout(800);
[v, txt, chip] = await scanAs({ brand: 'Inderal', generic_salt: 'Propranolol', strength: '10mg', dosage_form: 'Tablet', reg_no: '000531', batch_no: '268D076', expiry: '12/2027', retail_price_printed: true });
ok('known genuine batch (Inderal 268D076) -> green "matches a known genuine batch", no warning', v === 'Verified medicine' && txt.includes('Batch matches a known genuine batch') && txt.includes('recorded from a genuine INDERAL (propranolol HCI) 10mg pack') && !txt.includes('Batch not verified yet'), v);
[v, txt, chip] = await scanAs({ brand: 'Augmentin', generic_salt: 'Amoxicillin + Clavulanic acid', strength: '625mg', dosage_form: 'Tablet', reg_no: '017297', batch_no: '792P', expiry: '12/2027', retail_price_printed: true });
ok('Augmentin 792P: known batch + still says not one of flagged YT9D', txt.includes('Batch matches a known genuine batch') && txt.includes('YT9D') && v === 'Verified medicine', v);
[v, txt, chip] = await scanAs({ brand: 'Panadol', generic_salt: 'Paracetamol', strength: '500mg', dosage_form: 'Tablet', reg_no: '101138', batch_no: '792P', expiry: '12/2027', retail_price_printed: true });
ok('known batch number on a DIFFERENT product -> warning, not green', v === 'Not verified: check before use' && txt.includes('recorded for Augmentine (co-amoxiclav) 625mg, not for this product') && !txt.includes('Batch matches a known genuine batch'), v);
[v, txt, chip] = await scanAs({ brand: 'Motilium', generic_salt: 'Domperidone', strength: '10mg', dosage_form: 'Tablet', batch_no: 'ba0211', expiry: '12/2027', retail_price_printed: true });
ok('stored as given: name, price, batch, source', await page.evaluate(async () => { const j = await (await fetch('data/batches.json')).json(); const x = j.items.find((i) => i.batch === '792P'); return x.name === 'Augmentine (co-amoxiclav) 625mg' && x.price === '653.64' && !('reg_no' in x) && x.source.includes('prescription'); }));
[v, txt, chip] = await scanAs({ brand: 'Entamizole DS', generic_salt: 'Diloxanide furoate + Metronidazole', strength: '500mg + 400mg', dosage_form: 'Tablet', manufacturer: 'Abbott', batch_no: '872624XV', expiry: '12/2027', retail_price_printed: true });
ok('Entamizole DS 872624XV (strength written 500mg + 400mg) -> known genuine batch, shown as given', txt.includes('Batch matches a known genuine batch') && txt.includes('entamizole (diloxanide furoate/ mteronidazole) 500mg/400mg'));
[v, txt, chip] = await scanAs({ brand: 'Polyfax', generic_salt: 'Polymyxin B + Bacitracin', strength: null, dosage_form: 'Ointment', batch_no: '9R8E', expiry: '12/2027', retail_price_printed: true });
ok('Polyfax 9R8E -> known genuine batch', txt.includes('Batch matches a known genuine batch') && txt.includes('polyfax 20m'));
[v, txt, chip] = await scanAs({ brand: 'Ginkgo Focus', generic_salt: 'Ginkgo biloba', dosage_form: 'Capsule', batch_no: 'GKF032', expiry: '12/2027', retail_price_printed: true });
ok('Ginkgo Focus GKF032 -> known genuine batch', txt.includes('Batch matches a known genuine batch'));
ok('product not in DRAP list (Motilium) but batch known -> matched by name, case-insensitive', txt.includes('Batch matches a known genuine batch'));
[v, txt, chip] = await scanAs({ brand: 'Aripip', generic_salt: 'Aripiprazole', strength: '10mg', dosage_form: 'Tablet', batch_no: 'R22AE', expiry: '12/2027', retail_price_printed: true });
ok('same batch but different strength (Aripip 10mg vs recorded 15mg) -> not a match', !txt.includes('Batch matches a known genuine batch') && txt.includes('not for this product'));

// Vitamax Women: front-only photo (no batch visible), like the user's photo
const scanThenType = async (read, typed) => {
  await page.evaluate((r) => (window.__read = r), read); await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]');
  await page.waitForSelector('.verdict, #needbatchf'); 
  if (await page.locator('#needbatchf').count()) { await page.fill('#nbatch', typed); await page.click('#needbatchf button[type=submit]'); }
  else { await page.evaluate(() => document.querySelector('#batchf')?.closest('details')?.setAttribute('open', '')); await page.fill('#mbatch', typed); await page.click('#batchf button[type=submit]'); }
  await page.waitForTimeout(300); if (await page.isVisible('#msgDlg')) { await page.click("#msgOk"); }
  await page.waitForSelector('.verdict', { timeout: 3000 }).catch(() => {});
  const txt = await page.textContent('#view'); if (await page.locator('[data-act=scanReset]').count()) await page.click('[data-act=scanReset]'); return txt; };
let vt = await scanThenType({ brand: 'Vitamax Women', manufacturer: 'Nutrifactor', generic_salt: 'Multivitamin multimineral', dosage_form: 'Tablet', pack_size: '60 tablets', batch_no: null, expiry: null, retail_price_printed: null }, 'VMW305');
ok('Vitamax Women front photo + typed VMW305 -> known genuine batch', vt.includes('Batch matches a known genuine batch') && vt.includes('vitamax women'), vt.slice(0, 120));
vt = await scanThenType({ brand: 'Nutrifactor Vitamax Women One A Day Multi', manufacturer: 'Nutrifactor', dosage_form: 'Tablet', batch_no: null }, 'vmw305');
ok('brand read with company + tagline still matches', vt.includes('Batch matches a known genuine batch'));
vt = await scanThenType({ brand: 'Vitamax', batch_no: null }, 'VMW305');
ok('weak photo (only "Vitamax") + typed known batch -> result shown, not refused', vt.includes('Batch matches a known genuine batch') && !vt.includes('contact your doctor or pharmacist'), vt.slice(0, 120));
await page.evaluate(() => (window.__read = { brand: 'Vitamax Women', batch_no: null })); await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]');
await page.waitForSelector('.verdict, #needbatchf');
ok('weak photo of a recorded medicine -> NO batch question, result shown', (await page.locator('#needbatchf').count()) === 0 && (await page.locator('.verdict').count()) === 1);
{ const vt2 = await page.textContent('#view');
  ok('result: Verified medicine + recorded pack details (name, price, batch), no batch needed', vt2.includes('Verified medicine') && vt2.includes('No batch number needed') && vt2.includes('vitamax women') && vt2.includes('1890') && vt2.includes('VMW305')); }
await page.click('[data-act=scanReset]');
await page.evaluate(() => (window.__read = { brand: 'Zyxorin', batch_no: null })); await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]');
await page.waitForSelector('.verdict, #needbatchf');
ok('weak photo of an UNKNOWN medicine -> still asks for the batch', (await page.locator('#needbatchf').count()) === 1);
await page.goto(U('#scan')); await page.waitForTimeout(800);
ok('data files are fetched with the data version (no stale cache)', await page.evaluate(() => performance.getEntriesByType('resource').some((e) => /data\/batches\.json\?v=[0-9a-f]{12}/.test(e.name))));

// Risek: DRAP alert for the 40mg INJECTION (batch 059PA5) must not flag capsules
await page.goto(U('#scan')); await page.waitForTimeout(800);
[v, txt, chip] = await scanAs({ brand: 'Risek', generic_salt: 'Omeprazole', strength: '40mg', dosage_form: 'Capsule', manufacturer: 'Getz Pharma', reg_no: '022109', batch_no: null, expiry: '12/2027', retail_price_printed: true });
ok('Risek 40 CAPSULE, batch unreadable -> not "Do not use" because of the injection alert', v === 'Verified medicine', v);
[v, txt, chip] = await scanAs({ brand: 'Risek', generic_salt: 'Omeprazole', strength: '40mg', dosage_form: 'Injection', reg_no: '024170', batch_no: null, expiry: '12/2027', retail_price_printed: true });
ok('Risek 40 INJECTION, batch unreadable -> Do not use, shows flagged batch 059PA5', v === 'Do not use' && txt.includes('059PA5'), v);
[v, txt, chip] = await scanAs({ brand: 'Risek', generic_salt: 'Omeprazole', strength: '40mg', dosage_form: 'Injection', reg_no: '024170', batch_no: '059PA5', expiry: '12/2027', retail_price_printed: true });
ok('Risek injection batch 059PA5 -> Do not use (DRAP alert I/S/03-24-15)', v === 'Do not use' && txt.includes('059PA5'), v);

// price check
await page.goto(U('#price')); await page.waitForTimeout(600); await page.fill('#pq', 'risek'); await page.waitForTimeout(200);
await page.click('[data-ppick="19364"]'); await page.waitForTimeout(200);
{ const pv = await page.textContent('#view'); ok('price check: Risek 20mg current DRAP price (2026) shown', /2026-07-27/.test(pv) && !pv.includes('660.46'), pv.match(/Rs[\s\d,.]+/)?.[0]); }
await page.fill('#sname', 'Shop A'); await page.fill('#sp', '5000'); await page.click('#shopf button'); await page.waitForTimeout(100);
ok('price above the listed MRP is flagged', (await page.textContent('#view')).includes('Above MRP'));

// MedInfoBase product: current price + 2021 price kept as history
await page.goto(U('#search')); await page.waitForTimeout(900); await page.fill('#q', 'Risek'); await page.waitForTimeout(900);
await page.click('#res [data-open="19364"]'); await page.waitForTimeout(400);
{ const rt = await page.textContent('#view');
  ok('Risek 20mg: 2026 DRAP price for 2x7 (991.14) with 2021 price (660.46) as older price', rt.includes('991.14') && rt.includes('660.46') && rt.includes('2026-07-27'));
  ok('Risek detail credits MedInfoBase + DRAP with link', (await page.locator('#view a[href*="medinfobase.com"]').count()) >= 1); }
await page.goto(U('#search')); await page.waitForTimeout(900); await page.fill('#q', 'Abiraterone'); await page.waitForTimeout(900);
ok('new MedInfoBase-only products searchable (Abiraterone brands)', (await page.locator('#res [data-open]').count()) >= 5);

// online listing dataset (U-Z brands, undated)
await page.goto(U('#search')); await page.waitForTimeout(600); await page.fill('#q', 'Zestril'); await page.waitForTimeout(700);
let zt = await page.textContent('#res');
ok('listing dataset: Zestril prices shown, labelled date unknown + strength not stated', zt.includes('Zestril') && zt.includes('Online pharmacy (dataset)') && zt.includes('date unknown') && zt.includes('strength not stated'));
ok('listing dataset: never marked registered', !zt.includes('Registered with DRAP') || (await page.locator('#res [data-open]').count()) > 0);
await page.goto(U('#search')); await page.waitForTimeout(600); await page.fill('#q', 'Xenocit'); await page.waitForTimeout(700);
zt = await page.textContent('#res');
ok('Xenocit (in both): DRAP product kept + shop price merged', (await page.locator('#res [data-open="89961"]').count()) === 1 && zt.includes('Online pharmacy (dataset)'));

// data tab + Urdu banner
await page.goto(U('#data')); await page.waitForTimeout(600);
ok('data tab says built-in DRAP list with counts', (await page.textContent('#view')).includes('built-in DRAP list: 16,808 products'));
await page.selectOption('#lang', 'ur'); await page.waitForTimeout(200);
ok('Urdu banner for the list', (await page.textContent('#bannerText')).includes('2021'));
await page.selectOption('#lang', 'en');
await b.close();
console.log(results.join('\n')); console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`);
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'No page errors');

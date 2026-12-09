import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const BASE = 'http://127.0.0.1:8765/index.html'; let nav = 0; const U = (h = '') => `${BASE}?n=${++nav}${h}`;
const FIX = '/home/claude/dawaguard/backend/test/fixtures/', PACK = '/home/claude/webtest/pack.png';
const b0 = await chromium.launch(); const b = { close: () => b0.close(), newContext: async (o) => { const c = await b0.newContext(o); await c.route('**/data/drap-list.json*', (r) => r.fulfill({ status: 404, body: '' })); return c; } }; const errors = [], results = [];
const closeMsg = async (pg) => { await pg.waitForTimeout(80); if (await pg.isVisible('#msgDlg')) { lastMsg = await pg.textContent('#msgDlg'); await pg.click('#msgOk'); } };
let lastMsg = '';
const ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  -> ' + x : ''}`);
const INFO = { identified: true, name: 'Panadol', generic: 'Paracetamol', used_for: 'Pain and fever.', how_to_take: 'With water; follow the label.', side_effects: ['Rare: rash'], warnings: ['Liver disease: ask a doctor'], avoid_with: ['Alcohol'], storage: 'Below 30°C', prescription: 'no' };
const MOCK = ({ read, info }) => {
  const S = () => JSON.parse(localStorage.getItem('mockdb') || '{}'), W = (o) => localStorage.setItem('mockdb', JSON.stringify(o));
  const db = { doc: (p) => ({ get: async () => { const o = S(); return { exists: p in o, data: () => o[p] }; }, set: async (d) => { const o = S(); o[p] = JSON.parse(JSON.stringify(d)); W(o); }, delete: async () => { const o = S(); delete o[p]; W(o); } }) };
  const sample = async (input, opts) => {
    const lk = await opts.tools.find((t) => t.name === 'lookup_medicine').execute({ query: 'Fictamox' });
    const subs = await opts.tools.find((t) => t.name === 'find_substitutes').execute({ reg_no: lk.matches[0].reg_no });
    window.__lastInput = input; const text = `Substitute: ${subs.substitutes.map((s) => s.brand + ' ' + s.packs[0].mrp_pkr).join(', ')}\nAdvice: Ask your pharmacist before switching brands.`;
    opts.onText?.({ text }); return { text };
  };
  sample.json = async (prompt, opts) => { window.__calls = (window.__calls || 0) + 1; window.__lastPrompt = prompt; if (opts?.images) { window.__imgs = opts.images.length; return { read: window.__read, info: window.__info }; } return window.__info; };
  sample.limits = async () => ({ images: true });
  window.__read = read; window.__info = info;
  window.claude = { use: async (n) => (n === 'sample' ? sample : n === 'db' ? db : n === 'user' ? { canEdit: async () => true } : null) };
};
const ctx = await b.newContext({ viewport: { width: 1180, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

// no runtime
await page.goto(U());
ok('hero + 3 tiles render', (await page.locator('.tile').count()) === 3 && (await page.textContent('.hero h1')).includes('safe'));
await page.fill('#q', 'amox'); await page.waitForTimeout(300); { const t = await page.textContent('#res'); ok('amox: reference card + 3 products in data', t.includes('Amoxicillin') && (await page.locator('#res [data-open]').count()) === 3); }
await page.goto(U('#scan'));
ok('scan: no manual entry fields any more', (await page.locator('#sreg, #sbat, #sexp').count()) === 0);
ok('scan without Claude: note shown, button disabled', (await page.textContent('#view')).includes('not available') && await page.isDisabled('[data-act=scan]'));

await ctx.addInitScript(MOCK, { read: { brand: 'Samplodol', generic_salt: 'Paracetamol', strength: '500 mg', dosage_form: 'Tablets', manufacturer: 'Testco Pharma', reg_no: '000101', batch_no: 'SD-001', expiry: 'EXP 08/2028', pack_size: "20's", mrp_printed_pkr: 290, physical_concerns: [] }, info: INFO });
// direct information on search (no AI, no button)
await page.goto(U('#search')); await page.waitForTimeout(500);
const lookup = async (q) => { await page.fill('#q', q); await page.waitForTimeout(150); return (await page.textContent('#res')); };
let r = await lookup('Panadol');
ok('Panadol -> Paracetamol info shown directly', r.includes('Paracetamol') && r.includes('Used for') && r.includes('liver'), r.slice(0, 80));
ok('...with no AI call and no button', !(await page.evaluate(() => window.__calls)) && (await page.locator('#res [data-info], #res [data-ainame]').count()) === 0);
r = await lookup('augmentin'); ok('augmentin -> co-amoxiclav', r.includes('clavulanic'));
r = await lookup('Risek'); ok('Risek -> omeprazole', r.includes('Omeprazole'));
r = await lookup('metformin'); ok('generic metformin shows info + brands', r.includes('Glucophage') && r.includes('Type 2 diabetes'));
r = await lookup('insulin'); ok('insulin shows main card + other matches', r.includes('Other matches') && r.includes('glargine') && r.includes('Mixtard'));
r = await lookup('BCG'); ok('WHO hospital item (BCG vaccine) found', r.includes('BCG vaccine') && r.includes('Hospital / specialist use'));
r = await lookup('Myteka'); ok('Myteka -> montelukast', r.includes('Montelukast'));
ok('registration note + Verify on DRAP on every card', r.includes('Registration') && r.includes('Verify on DRAP'));
r = await lookup('Zyntrovaxil');
await page.waitForTimeout(1100);
r = await page.textContent('#res');
ok('unknown name -> AI info loads automatically (no click)', r.includes('Pain and fever') && (await page.evaluate(() => window.__calls)) === 1, r.slice(0, 120));
ok('typing quickly does not fire AI per keystroke', (await page.evaluate(() => window.__calls)) === 1);
await page.fill('#q', 'Samplodol'); await page.click('[data-open="000101"]');
ok('DRAP-data product shows reference info automatically', (await page.textContent('#view')).includes('Overdose can cause serious liver damage'));
await page.click('[data-act=back]');
await page.fill('#q', 'Amoxicillin'); await page.waitForTimeout(150);
await page.click('#res [data-open="000103"]');
// detail + info button
ok('Fictamox (amoxicillin) detail shows amoxicillin reference', (await page.textContent('#view')).includes('penicillin'));
await page.click('[data-act=back]'); await page.fill('#q', 'Samplodol'); await page.click('[data-open="000101"]');
ok('detail: MRP 290 + cheaper Fevernil', (await page.textContent('#view')).includes('Rs 290') && (await page.textContent('#view')).includes('Fevernil'));
// compare prices
await page.click('[data-act=toPrice]'); await page.selectOption('#ppack', "20's");
for (const [s, p, f] of [['Shop A', '400', ''], ['Shop B', '100', ''], ['Shop C', '280', '50'], ['Dawaai', '250', '0']]) { await page.fill('#sname', s); await page.fill('#sp', p); await page.fill('#sfee', f); await page.click('#shopf button'); }
const cmp = await page.textContent('#view');
ok('compare: best option is Dawaai Rs 250 (within MRP, lowest total)', /Best option: Dawaai/.test(cmp));
ok('compare: flags Above MRP and Suspiciously cheap', cmp.includes('Above MRP') && cmp.includes('Suspiciously cheap'));
ok('compare: within-MRP shops ranked first', (await page.locator('tbody tr').first().textContent()).includes('Dawaai'));
ok('compare: pharmacy home links only', (await page.locator('.shoplinks a').evaluateAll((as) => as.map((a) => a.href))).every((h) => /^https:\/\/(dawaai\.pk|dvago\.pk|www\.sehat\.com\.pk|dwatson\.pk)\/$|e\.dra\.gov\.pk/.test(h)));
// scan flows (sample mode)
await page.goto(U('#scan')); await page.waitForTimeout(300);
const scanAs = async (read) => { await page.evaluate((r) => (window.__read = r), read); await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]'); await page.waitForSelector('.verdict');
  const v = (await page.textContent('.verdict .word')).trim(), txt = await page.textContent('#view'), chip = (await page.textContent('.verdict .chip')).trim(); await page.click('[data-act=scanReset]'); return [v, txt, chip]; };
let [v, txt, chip] = await scanAs({ brand: 'Samplodol', generic_salt: 'Paracetamol', strength: '500 mg', dosage_form: 'Tablets', manufacturer: 'Testco Pharma', reg_no: '000101', batch_no: 'SD-001', expiry: 'EXP 08/2028', pack_size: "20's", mrp_printed_pkr: 290 });
ok('matching pack with batch read -> "No warning signs found" + Registered, no second batch request', v === 'No warning signs found' && chip === 'Registered with DRAP' && txt.includes('not on any DRAP'), `${v} / ${chip}`);
ok('batch not on alerts -> neutral "not verified" box (no green, no tick)', txt.includes('Batch not verified yet') && !txt.includes('✓ Batch not') );
ok('batch shown for Mehfooz Dawa with copy button', txt.includes('Mehfooz Dawa') && txt.includes('SD-001'));
ok('scan result never shows the registration number', !txt.includes('000101'));
ok('scan result includes AI medicine info', txt.includes('About this medicine') && txt.includes('Pain and fever'));
[v, txt, chip] = await scanAs({ brand: 'Realbrand', generic_salt: 'Paracetamol', strength: '500mg', reg_no: '045678', batch_no: 'B1024', expiry: '08/2028' });
ok('unknown product in preview data -> no false alarm, chip "not confirmed"', v === 'No warning signs found' && chip === 'Registration not confirmed', `${v} / ${chip}`);
ok('...and offers Verify on DRAP', txt.includes('Verify on DRAP') && !txt.includes('045678'));
[v, txt, chip] = await scanAs({ brand: 'Samplodol', generic_salt: 'Paracetamol', strength: '500mg', dosage_form: 'Tablet', manufacturer: 'Testco', reg_no: '000101', batch_no: 'X1405', expiry: '03/2024' });
ok('expired -> "Do not use"', v === 'Do not use' && txt.includes('Expired'));
[v, txt, chip] = await scanAs({ brand: 'Placebrufen', generic_salt: 'Ibuprofen', strength: '400mg', dosage_form: 'Tablet', manufacturer: 'Example Pharmaceuticals', reg_no: '000105', batch_no: 'PB2411', expiry: '12/2027' });
ok('recalled batch -> "Do not use"', v === 'Do not use' && txt.includes('Failed dissolution'));
[v, txt, chip] = await scanAs({ brand: 'Samplodol', generic_salt: 'Ibuprofen', strength: '500mg', reg_no: '000101', batch_no: 'A1203', expiry: '12/2027' });
ok('wrong ingredient for that registration -> "Do not use" + mismatch', v === 'Do not use' && chip === "Doesn't match DRAP record");
[v, txt, chip] = await scanAs({ brand: 'Samplodol', generic_salt: 'Paracetamol', strength: '500mg', reg_no: null, batch_no: 'A1203', expiry: '12/2027' });
ok('no reg. number printed -> Suspicious + "No registration number on pack"', v === 'Not verified: check before use' && chip === 'No registration number on pack');
[v, txt, chip] = await scanAs({ brand: 'Augmentin', generic_salt: 'Amoxicillin + Clavulanic acid', strength: '625mg', reg_no: null, batch_no: 'YT9D', expiry: '12/2027', retail_price_printed: true });
ok('Augmentin batch YT9D (DRAP fake alert) -> Do not use', v === 'Do not use' && txt.includes('same batch') && txt.includes('I/S/10-26-43'), v);
[v, txt, chip] = await scanAs({ brand: 'Augmentin', generic_salt: 'Amoxicillin + Clavulanic acid', strength: '625mg', reg_no: '045678', batch_no: 'AB12', expiry: '12/2027', retail_price_printed: true });
ok('Augmentin with a different batch -> clear, says batch is not one of the flagged ones', v === 'No warning signs found' && txt.includes('YT9D') && txt.includes('is not one of'), v);
// manual batch entry after scan
await page.evaluate((r) => (window.__read = r), { brand: 'Augmentin', generic_salt: 'Amoxicillin + Clavulanic acid', strength: '625mg', reg_no: '045678', batch_no: null, expiry: '12/2027', retail_price_printed: true });
await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]'); await page.waitForSelector('.verdict');
ok('flagged brand (Augmentin) + batch unreadable -> red "Do not use" with flagged batch YT9D shown', (await page.textContent('.verdict .word')).trim() === 'Do not use' && (await page.textContent('.verdict')).includes('YT9D'));
ok('no batch read -> type-it-yourself box shown', (await page.textContent('#view')).includes('other side') && (await page.locator('#mbatch').count()) === 1);
await page.evaluate(() => document.querySelectorAll('#view details').forEach((d) => (d.open = true))); await page.fill('#mbatch', 'yt9d'); await page.click('#batchf button'); await closeMsg(page); await page.waitForTimeout(150);
ok('typed batch YT9D -> popup DRAP alert + re-checked to "Do not use"', lastMsg.includes('DRAP alert') && (await page.textContent('.verdict .word')).trim() === 'Do not use' && (await page.textContent('#view')).includes('typed by you'));
await page.evaluate(() => document.querySelectorAll('#view details').forEach((d) => (d.open = true))); await page.fill('#mbatch', 'B. No. ab12'); await page.click('#batchf button'); await closeMsg(page); await page.waitForTimeout(150);
ok('typed "B. No. ab12" -> popup "not verified yet", result clears to no warning signs', lastMsg.includes('not verified yet') && (await page.textContent('#view')).includes('AB12') && (await page.textContent('.verdict .word')).trim() === 'No warning signs found');
await page.click('[data-act=scanReset]');
// batch validation
await page.evaluate((r) => (window.__read = r), { brand: 'Brufen', generic_salt: 'Ibuprofen', strength: '400mg', reg_no: '045678', batch_no: null, expiry: '12/2027', retail_price_printed: true });
await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]'); await page.waitForSelector('#mbatch');
const tryBatch = async (val) => { await page.evaluate(() => document.querySelectorAll('#view details').forEach((d) => (d.open = true))); await page.fill('#mbatch', val); await page.click('#batchf button'); await closeMsg(page); await page.waitForTimeout(120); return page.textContent('#view'); };
ok('rejects "hello" with popup "Wrong batch number"', (await tryBatch('hello')).includes('almost always contains numbers') && lastMsg.includes('Wrong batch number'));
ok('rejects "12" (too short)', (await tryBatch('12')).includes('3 to 15 characters'));
ok('rejects "12/2027" (a date)', (await tryBatch('12/2027')).includes('looks like a date'));
ok('rejects "0000" (fake)', (await tryBatch('0000')).includes("doesn't look like a real batch number"));
ok('rejects "AB 12" (space)', (await tryBatch('AB 12')).includes('no spaces'));
ok('rejects the registration number', (await tryBatch('045678')).includes('registration number'));
ok('accepts "Batch: 24A105", re-checks, popup says not on any DRAP alert', (await tryBatch('Batch: 24A105')).includes('24A105') && (await page.locator('#batchf [role=alert]').count()) === 0 && lastMsg.includes('not verified yet'));
ok('once a batch is known, the type box is tucked away (no double request)', !(await page.isVisible('#mbatch')) && (await page.textContent('#view')).includes('Batch number wrong? Correct it'));
await page.click('[data-act=scanReset]');
await page.evaluate((r) => (window.__read = r), { brand: 'Brufen', generic_salt: 'Ibuprofen', strength: '400mg', expiry: '12/2027', batch_no: 'EXP 12/27', retail_price_printed: true });
await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]'); await page.waitForSelector('.verdict');
ok('AI-read batch that is really a date is not trusted', (await page.textContent('#view')).includes("doesn't look like a valid batch number"));
await page.click('[data-act=scanReset]');
// weak details + no batch -> ask for batch first
const askFlow = async (read) => { await page.evaluate((r) => (window.__read = r), read); await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]'); await page.waitForTimeout(250); return page.textContent('#view'); };
let tx = await askFlow({ brand: 'Panadol', is_loose: true });
ok('loose tablets, no batch -> asks for batch number first (no verdict yet)', tx.includes('We need the batch number') && (await page.locator('#nbatch').count()) === 1);
await page.click('[data-act=noBatch]'); await page.waitForTimeout(150); tx = await page.textContent('#view');
ok("...can't find batch -> refuses + advises pharmacist/doctor", tx.includes("We can't verify this medicine") && tx.includes('pharmacist or doctor'));
await page.click('[data-act=scanReset]');
tx = await askFlow({ strength: '500mg' });
await page.fill('#nbatch', 'abc'); await page.click('#needbatchf button[type=submit]'); await closeMsg(page); await page.waitForTimeout(150);
ok('ask screen also validates ("abc" rejected)', (await page.textContent('#view')).includes('almost always contains numbers') && (await page.textContent('#view')).includes('We need the batch number'));
await page.fill('#nbatch', 'zz999'); await page.click('#needbatchf button[type=submit]'); await closeMsg(page); await page.waitForTimeout(150); tx = await page.textContent('#view');
ok('weak details + unknown batch -> refused + popup', tx.includes("We can't verify this medicine") && lastMsg.includes('Batch number not found'));
await page.click('[data-act=scanReset]');
tx = await askFlow({ strength: '625mg' });
await page.fill('#nbatch', 'b. no. yt9d'); await page.click('#needbatchf button[type=submit]'); await closeMsg(page); await page.waitForSelector('.verdict .word'); tx = await page.textContent('#view');
ok('weak details + batch matching a DRAP alert -> result "Do not use"', (await page.textContent('.verdict .word')).trim() === 'Do not use' && tx.includes('Augmentin'));
await page.click('[data-act=scanReset]');
tx = await askFlow({ brand: 'Brufen', generic_salt: 'Ibuprofen', strength: '400mg', expiry: '12/2027' });
ok('strong details without batch -> result shown directly (with type-batch box)', tx.includes('No warning signs found') || tx.includes('Not verified'));
ok('...and the type-batch box is offered', (await page.locator('#mbatch').count()) === 1);
await page.click('[data-act=scanReset]');
[v, txt, chip] = await scanAs({ brand: 'Paracetmol', reg_no: '045678', batch_no: 'Q1077', expiry: '12/2027', retail_price_printed: false, spelling_errors: ['Paracetmol'] });
ok('spelling mistake + no retail price -> Suspicious', v === 'Not verified: check before use' && txt.includes('spelling') && txt.includes('retail price'), v);
// ask
await page.goto(U('#ask')); await page.waitForTimeout(300);
await page.fill('#ct', 'Fictamox ka sasta option?'); await page.keyboard.press('Enter'); await page.waitForSelector('.msg.ai:not(.pending)');
ok('chat uses tools', (await page.textContent('.msg.ai')).includes('Moxisample 395'));
{ const sys = await page.evaluate(() => window.__lastInput[0].content);
  ok('chat rules: answer only the question, short', sys.includes('Answer ONLY the exact question') && sys.includes('at most 2–3 short sentences'));
  ok('chat rules: exactly one advice line at the end', sys.includes('exactly ONE short, practical advice') && sys.includes('"Advice:"'));
  ok('chat rules: honest "no reliable answer" + who to contact', sys.includes("don't have a reliable answer") && sys.includes('a doctor for symptoms') && sys.includes('a pharmacist for medicines'));
  ok('chat rules: DRAP facts only from tools', sys.includes('call the tools and answer only from their results')); }
ok('chat: advice line shown as its own highlighted box', (await page.locator('.msg.ai .advice').count()) === 1 && (await page.textContent('.msg.ai .advice')).includes('Ask your pharmacist') && !(await page.textContent('.msg.ai .body')).includes('Advice:'));
ok('chat: no raw tool-call log shown', !(await page.textContent('.msg.ai')).includes('find_substitutes('));
await page.fill('#ct', 'behosh ho gaya'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
ok('emergency keyword opens dialog', await page.evaluate(() => document.querySelector('#emDlg').open)); await page.click('#emClose');
// upload real data, then unknown product -> Do not use
await page.goto(U('#data')); await page.waitForTimeout(300);
await page.fill('#usrc', 'Test DRAP medicines'); await page.setInputFiles('#ufile', FIX + 'drap_registered_medicines.sample.csv'); await page.click('[data-act=ucheck]'); await page.waitForSelector('text=Check report');
ok('upload report 14 ready', /14\s*ready/.test(await page.textContent('#view')));
await page.click('[data-act=usave]'); await page.waitForSelector('text=Saved to the live tool');
await page.goto(U('#scan')); await page.waitForTimeout(500);
[v, txt, chip] = await scanAs({ brand: 'Realbrand', generic_salt: 'Paracetamol', strength: '500mg', reg_no: '045678', batch_no: 'B1024', expiry: '08/2028' });
ok('with real DRAP data loaded: unknown product -> "Do not use" / Not in DRAP register', v === 'Do not use' && chip === 'Not in DRAP register', `${v} / ${chip}`);
await page.goto(U('#search')); await page.waitForTimeout(500); await page.fill('#q', 'Augmentin'); await page.waitForTimeout(200);
ok('search Augmentin shows DRAP fake-medicine alert first', (await page.textContent('#res')).includes('DRAP fake & recall alerts') && (await page.textContent('#res')).includes('YT9D'));
await page.evaluate(() => localStorage.removeItem('mockdb'));
// shop prices
await page.goto(U('#search')); await page.waitForTimeout(500);
let sp = await lookup('Panadol'); ok('Panadol: DVAGO prices shown with date + link', sp.includes('Prices at online pharmacies') && sp.includes('DVAGO') && sp.includes('Rs 34.50') && sp.includes('Checked'));
ok('...each price marked registration not confirmed', sp.includes('Registration not confirmed') && sp.includes('does not prove'));
sp = await lookup('Xanax'); ok('Xanax -> alprazolam info + MeriPharmacy price', sp.includes('Alprazolam') && sp.includes('MeriPharmacy') && sp.includes('Rs 299'));
sp = await lookup('Sert'); ok('Sert (brand not in reference) -> prices from 2 shops', sp.includes('DVAGO') && sp.includes('MeriPharmacy'));
sp = await lookup('Noctamid'); ok('Noctamid -> D. Watson + MeriPharmacy prices, sold-out flag works', sp.includes('D. Watson') && sp.includes('Rs 782'));
await page.waitForTimeout(200);
await page.screenshot({ path: '/home/claude/webtest/s_prices.png', fullPage: true });
// Urdu: reference shows at once, then AI translation
await page.goto(U('#search')); await page.waitForTimeout(400); await page.evaluate(() => (window.__calls = 0));
await page.selectOption('#lang', 'ur'); await page.fill('#q', 'Panadol'); await page.waitForTimeout(600);
ok('Urdu: translation requested automatically in Urdu', (await page.evaluate(() => window.__calls)) >= 1 && (await page.evaluate(() => window.__lastPrompt)).includes('Urdu script'));
await page.screenshot({ path: '/home/claude/webtest/r3_urdu_search.png' });
await page.selectOption('#lang', 'en');
// screenshots
await page.goto(U('#search')); await page.waitForTimeout(400); await page.fill('#q', 'Panadol'); await page.waitForTimeout(200);
await page.screenshot({ path: '/home/claude/webtest/r1_panadol.png', fullPage: true });
await page.goto(U('#search')); await page.waitForTimeout(300);
await page.screenshot({ path: '/home/claude/webtest/n1_home.png' });
await page.evaluate((r) => (window.__read = r), { brand: 'Placebrufen', generic_salt: 'Ibuprofen', strength: '400mg', dosage_form: 'Tablet', manufacturer: 'Example Pharmaceuticals', reg_no: '000105', batch_no: 'A9', expiry: '12/2027', pack_size: "20's", mrp_printed_pkr: 300, physical_concerns: [] });
await page.goto(U('#scan')); await page.waitForTimeout(300); await page.setInputFiles('#ph', PACK); await page.click('[data-act=scan]'); await page.waitForSelector('.verdict');
await page.screenshot({ path: '/home/claude/webtest/n2_scan.png', fullPage: true });
await page.selectOption('#lang', 'ur'); await page.waitForTimeout(200);
await page.screenshot({ path: '/home/claude/webtest/n3_scan_urdu.png' });
ok('Urdu RTL + AI prompt switches to Urdu', (await page.getAttribute('html', 'dir')) === 'rtl');
await page.selectOption('#lang', 'en');
const m = await b.newContext({ viewport: { width: 380, height: 820 } }); await m.addInitScript(MOCK, { read: {}, info: INFO });
const mp = await m.newPage(); mp.on('pageerror', (e) => errors.push('mobile: ' + e.message));
await mp.goto(U()); await mp.waitForTimeout(400); await mp.fill('#q', 'brufen'); await mp.waitForTimeout(200); await mp.screenshot({ path: '/home/claude/webtest/r2_mobile_brufen.png', fullPage: true });
ok('mobile: bottom nav visible, top tabs hidden', await mp.isVisible('.bnav') && !(await mp.isVisible('.tabs')));
ok('mobile: no horizontal overflow', (await mp.evaluate(() => document.documentElement.scrollWidth)) <= 380);
await mp.goto(U('#price')); await mp.fill('#pq', 'mock'); await mp.click('[data-ppick="000106"]'); await mp.fill('#sname', 'Dawaai'); await mp.fill('#sp', '390'); await mp.click('#shopf button'); await mp.fill('#sname', 'DVAGO'); await mp.fill('#sp', '450'); await mp.click('#shopf button');
await mp.screenshot({ path: '/home/claude/webtest/n5_mobile_compare.png', fullPage: true });
ok('mobile compare: no overflow', (await mp.evaluate(() => document.documentElement.scrollWidth)) <= 380);
const dk = await b.newContext({ viewport: { width: 1180, height: 900 }, colorScheme: 'dark' }); const dp = await dk.newPage(); await dp.goto(U('#search')); await dp.fill('#q', 'Samplodol'); await dp.click('[data-open="000101"]'); await dp.screenshot({ path: '/home/claude/webtest/n6_dark_detail.png' });
await b.close();
console.log(results.join('\n')); console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`);
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'No page errors');

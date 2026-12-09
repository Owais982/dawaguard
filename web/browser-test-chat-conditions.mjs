// Ask AI data tools: run each tool the chatbot can call and check what it returns. Real web/ on :8765.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch(); const errors = [], results = [];
const ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  -> ' + x : ''}`);
const ctx = await b.newContext();
await ctx.addInitScript(() => {
  const sample = async (input, opts) => {               // pretend to be the AI: call the tools the test asked for
    const out = {};
    for (const [name, args] of window.__calls || []) { const t = opts.tools.find((x) => x.name === name); out[name + JSON.stringify(args)] = t ? await t.execute(args) : 'NO SUCH TOOL'; }
    window.__toolOut = out; window.__sys = input[0]?.content; return { text: 'ok\nAdvice: test.' };
  };
  sample.json = async () => null; sample.limits = async () => ({ images: true });
  window.claude = { use: async (n) => (n === 'sample' ? sample : null) };
});
const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://127.0.0.1:8765/index.html?t6=1#ask'); await page.waitForTimeout(1500);
const ask = async (calls) => { await page.evaluate((c) => { window.__calls = c; window.__toolOut = null; }, calls);
  await page.fill('#ct', 'test question'); await page.waitForFunction(() => !document.querySelector('#cf button')?.disabled); await page.click('#cf button'); await page.waitForFunction(() => window.__toolOut, null, { timeout: 15000 });
  return page.evaluate(() => window.__toolOut); };

const C = async (q) => Object.values(await ask([['medicines_for_condition', { condition: q }]]))[0];
const names = (r) => r.medicines.map((m) => m.generic);
for (const q of ['high blood pressure', 'bp high hai', 'ہائی بلڈ پریشر', 'sugar', 'bukhar', 'acidity', 'low bp', 'khansi', 'zzqqx']) {
  const r = await C(q); console.log(q.padEnd(20), '|', names(r).slice(0, 8).join(', '), '|', r.medicines.slice(0, 3).map((m) => (m.prescription_only ? 'Rx' : 'OTC') + (m.dawaguard_guides.length ? '+guide' : '')).join(' '));
}
let r = await C('high blood pressure');
ok('high BP -> losartan, lisinopril, amlodipine all listed', ['Losartan', 'Lisinopril', 'Amlodipine'].every((n) => names(r).includes(n)), names(r).join(', '));
ok('high BP -> guide medicines (Bepsar/Zestril) come first', r.medicines[0].dawaguard_guides.length > 0 && r.medicines[1].dawaguard_guides.length > 0, r.medicines.slice(0, 2).map((m) => m.dawaguard_guides).join(' | '));
ok('high BP -> all marked prescription-only, no hospital-only (nitroprusside) near top', r.medicines.slice(0, 6).every((m) => m.prescription_only && !m.hospital_only));
ok('high BP -> no low-BP drug (fludrocortisone) or sildenafil', !names(r).includes('Fludrocortisone') && !names(r).includes('Sildenafil'));
r = await C('bukhar'); ok('bukhar (Roman Urdu) -> paracetamol', names(r).some((n) => /paracetamol/i.test(n)), names(r).join(', '));
r = await C('sugar'); ok('sugar -> metformin', names(r).some((n) => /metformin/i.test(n)), names(r).join(', '));
r = await C('zzqqx'); ok('nonsense -> empty list (bot will say it has no reliable answer)', r.medicines.length === 0);
await ask([['medicine_guide', { query: 'x' }]]);
const sys = await page.evaluate(() => window.__sys);
ok('prompt: condition rule + BP example + never pick one/give dose', sys.includes('Which medicine for a problem: medicines_for_condition') && sys.includes('Bepsar, Cozaar') && sys.includes('never choose one for this person'));
console.log(results.join('\n')); console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no page errors');
console.log(`${results.filter((x) => x.startsWith('PASS')).length}/${results.length} passed`); await b.close();

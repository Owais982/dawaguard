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

const V = async (q) => Object.values(await ask([['verified_medicine', { query: q }]]))[0];
let r = await V('Ginkgo Focus');
ok('Ginkgo Focus -> verified, recorded pack Rs 1150, batch GKF032', r.on_verified_list && r.recorded_packs[0]?.price_on_pack_pkr === '1150' && r.recorded_packs[0].batch === 'GKF032', JSON.stringify(r.recorded_packs));
r = await V('Rigix 10mg');
ok('Rigix 10mg -> verified via guide', r.on_verified_list && r.guides[0]?.title === 'Rigix 10mg (Cetirizine)');
r = await V('Brufen 200');
ok('Brufen 200 -> verified', r.on_verified_list && r.guides[0]?.title.startsWith('Brufen 200'));
r = await V('Brufen 400 mg');
ok('Brufen 400 -> NOT verified, explains guide is for 200', !r.on_verified_list && /different strength/.test(r.not_matched_note || ''), JSON.stringify(r).slice(0, 160));
r = await V('Panadol');
ok('plain Panadol -> not verified', !r.on_verified_list);
r = await V('Risek 40');
ok('Risek 40 -> verified + lists DRAP fake injection alert 059PA5', r.on_verified_list && r.drap_alerts.some((a) => a.batch === '059PA5'));
r = await V('Augmentin 625');
ok('Augmentin 625 -> verified (recorded pack 792P) + DRAP fake batch YT9D listed', r.on_verified_list && r.recorded_packs.some((k) => k.batch === '792P') && r.drap_alerts.some((a) => a.batch === 'YT9D'));
r = await V('Motilium');
ok('Motilium -> guide and recorded pack BA0211 (price not known)', r.guides.length === 1 && r.recorded_packs[0]?.batch === 'BA0211');
r = await V('');
ok('empty query -> full list: 16 guides + 12 recorded packs', r.guides.length === 16 && r.recorded_packs.length === 12, `${r.guides.length}/${r.recorded_packs.length}`);
r = await V('Zyxorin');
ok('unknown medicine -> not verified, nothing invented', !r.on_verified_list && !r.guides.length && !r.recorded_packs.length);
await ask([['medicine_guide', { query: 'x' }]]);
const sys = await page.evaluate(() => window.__sys);
ok('system prompt: today\'s date + verified-list rule + expired != report to DRAP', sys.includes('Today is 2026-') && sys.includes('verified_medicine and check_recall') && sys.includes("don't tell them to report it to DRAP") && !/need NO batch/i.test(sys));
r = await V('nuberol forte');
ok('nuberol forte -> real, checked medicine; tool rule says mention batches only if asked', r.on_verified_list && /Mention batch numbers only if the user asked/.test(r.rule) && !/need NO batch/i.test(r.rule));
{ await ask([['medicine_guide', { query: 'x' }]]); const sy = await page.evaluate(() => window.__sys);
  ok('prompt: intent first, situations get practical steps, fake/real example has no batch talk, Searle as maker', sy.includes('UNDERSTAND THE REAL QUESTION') && sy.includes('never talk about batch numbers unless they ask') && sy.includes('missed a dose') && /nuberol forte medicine fake or real\?\nYou: [^\n]*Searle Pakistan[^\n]*\nAdvice: [^\n]*Scan tab/.test(sy) && !/nuberol forte medicine fake or real\?\nYou: [^\n]*batch/i.test(sy)); }
console.log(results.join('\n')); console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no page errors');
console.log(`${results.filter((x) => x.startsWith('PASS')).length}/${results.length} passed`); await b.close();

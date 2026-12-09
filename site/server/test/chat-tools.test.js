// Chatbot tools and prompt: same expectations as the artifact's Ask AI tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { D, med } from './helpers.js';
import { makeTools, runTool } from '../src/ai/tools.js';
import { SYSTEM, isEmergency } from '../src/ai/prompts.js';

const tools = makeTools(D, med);
const T = (n, i) => runTool(tools, n, i);

test('verified_medicine', async () => {
  let r = await T('verified_medicine', { query: 'Ginkgo Focus' });
  assert.ok(r.on_verified_list); assert.equal(r.recorded_packs[0].price_on_pack_pkr, '1150'); assert.equal(r.recorded_packs[0].batch, 'GKF032');
  assert.ok((await T('verified_medicine', { query: 'Rigix 10mg' })).guides[0].title.startsWith('Rigix'));
  r = await T('verified_medicine', { query: 'Brufen 400 mg' }); assert.ok(!r.on_verified_list); assert.match(r.not_matched_note, /different strength/);
  assert.ok(!(await T('verified_medicine', { query: 'Panadol' })).on_verified_list);
  r = await T('verified_medicine', { query: 'Risek 40' }); assert.ok(r.on_verified_list && r.drap_alerts.some((a) => a.batch === '059PA5'));
  r = await T('verified_medicine', { query: 'Augmentin 625' }); assert.ok(r.recorded_packs.some((k) => k.batch === '792P') && r.drap_alerts.some((a) => a.batch === 'YT9D'));
  r = await T('verified_medicine', {}); assert.equal(r.guides.length, 16); assert.equal(r.recorded_packs.length, 12);
  r = await T('verified_medicine', { query: 'nuberol forte' }); assert.match(r.rule, /Mention batch numbers only if the user asked/);
});

test('medicines_for_condition', async () => {
  const names = async (q) => (await T('medicines_for_condition', { condition: q })).medicines.map((m) => m.generic);
  const bp = await T('medicines_for_condition', { condition: 'high blood pressure' });
  const n = bp.medicines.map((m) => m.generic);
  for (const g of ['Losartan', 'Lisinopril', 'Amlodipine']) assert.ok(n.includes(g), g);
  assert.ok(bp.medicines[0].dawaguard_guides.length && bp.medicines[1].dawaguard_guides.length, 'guide medicines first');
  assert.ok(bp.medicines.slice(0, 6).every((m) => m.prescription_only && !m.hospital_only));
  assert.ok(!n.includes('Fludrocortisone'));
  assert.ok((await names('bukhar')).some((x) => /paracetamol/i.test(x)));
  assert.ok((await names('sugar')).some((x) => /metformin/i.test(x)));
  assert.ok(!(await names('sugar')).includes('Glucagon'));
  assert.ok((await names('ہائی بلڈ پریشر')).includes('Losartan'));
  assert.equal((await names('zzqqx')).length, 0);
});

test('guides, prices, batch, shop, reference', async () => {
  assert.ok((await T('medicine_guide', { query: 'ponstan' })).guides[0].text.length > 200);
  assert.equal((await T('medicine_guide', { query: 'panadol' })).guides.length, 0, 'plain Panadol has no guide');
  const p = await T('get_prices', { reg_no: '19364' }); assert.ok(p.prices.some((x) => x.mrp_pkr === 991.14));
  const sub = await T('find_substitutes', { reg_no: '19364' }); assert.ok(sub.substitutes.length > 0 && sub.substitutes.length <= 10);
  const b = await T('check_batch', { batch_no: 'gkf032', product_name: 'ginkgo focus' }); assert.equal(b.recorded_genuine_packs_with_this_batch[0].same_product_as_asked, true);
  assert.ok((await T('medicine_reference', { query: 'cozaar' })).matches[0].name.toLowerCase().includes('losartan'));
  assert.ok((await T('shop_prices', { query: 'panadol' })).items.length > 0);
  assert.deepEqual(await T('nope', {}), { error: 'unknown tool nope' });
});

test('prompt and emergency words', () => {
  const s = SYSTEM('2026-12-09');
  for (const x of ['Today is 2026-12-09', 'UNDERSTAND THE REAL QUESTION', 'never talk about batch numbers unless they ask', "don't tell them to report it to DRAP", 'Which medicine for a problem: medicines_for_condition', 'Searle Pakistan', 'Bepsar, Cozaar']) assert.ok(s.includes(x), x);
  assert.ok(isEmergency('my 3 year old swallowed too many tablets')); assert.ok(isEmergency('bachay ne zehar pi liya')); assert.ok(!isEmergency('i have high blood pressure'));
});

// Claude and Gemini adapters, tested with a fake HTTP layer (no real key needed): request shape,
// tool-call loop, JSON reading, error mapping, and that keys come only from the environment.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAi } from '../src/ai/index.js';
import { D, med } from './helpers.js';
import { makeTools } from '../src/ai/tools.js';

const tools = makeTools(D, med);
function fakeFetch(replies) {
  const calls = [];
  const f = async (url, init) => { calls.push({ url, headers: init.headers, body: JSON.parse(init.body) }); const r = replies.shift();
    return { ok: r.status ? r.status < 400 : true, status: r.status || 200, json: async () => r.body, text: async () => JSON.stringify(r.body || {}) }; };
  f.calls = calls; return f;
}

test('needs the key from the environment', () => {
  assert.throws(() => createAi({ AI_PROVIDER: 'anthropic' }), /ANTHROPIC_API_KEY/);
  assert.throws(() => createAi({ AI_PROVIDER: 'gemini' }), /GEMINI_API_KEY/);
  assert.throws(() => createAi({ AI_PROVIDER: 'other' }), /Unknown AI_PROVIDER/);
  assert.equal(createAi({}).name, 'mock');
});

test('Claude: tool loop + image JSON', async () => {
  const f = fakeFetch([
    { body: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'verified_medicine', input: { query: 'Rigix' } }] } },
    { body: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Rigix is a real medicine.\nAdvice: buy sealed packs.' }] } },
    { body: { content: [{ type: 'text', text: 'Here: {"read":{"brand":"Rigix"}}' }] } }]);
  const ai = createAi({ AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k-test', AI_MODEL: 'claude-sonnet-5-5' }, f);
  const out = await ai.chat({ system: 'S', messages: [{ role: 'user', content: 'is rigix real?' }], tools });
  assert.match(out.text, /real medicine/); assert.deepEqual(out.toolsUsed, ['verified_medicine']);
  assert.equal(f.calls[0].headers['x-api-key'], 'k-test'); assert.equal(f.calls[0].body.model, 'claude-sonnet-5-5'); assert.equal(f.calls[0].body.system, 'S');
  assert.ok(f.calls[0].body.tools.some((t) => t.name === 'medicines_for_condition' && t.input_schema));
  const tr = f.calls[1].body.messages[2].content[0]; assert.equal(tr.type, 'tool_result'); assert.equal(tr.tool_use_id, 't1'); assert.match(tr.content, /on_verified_list/);
  const j = await ai.json({ prompt: 'read', images: [{ mime: 'image/jpeg', data: 'AAAA' }] });
  assert.equal(j.read.brand, 'Rigix'); assert.equal(f.calls[2].body.messages[0].content[0].source.media_type, 'image/jpeg');
});

test('Gemini: function calling loop + image JSON', async () => {
  const f = fakeFetch([
    { body: { candidates: [{ content: { parts: [{ functionCall: { name: 'medicines_for_condition', args: { condition: 'bp' } } }] } }] } },
    { body: { candidates: [{ content: { parts: [{ text: 'Losartan, amlodipine.\nAdvice: see your doctor.' }] } }] } },
    { body: { candidates: [{ content: { parts: [{ text: '{"read":{"brand":"Bepsar"}}' }] } }] } }]);
  const ai = createAi({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'g-test' }, f);
  const out = await ai.chat({ system: 'S', messages: [{ role: 'user', content: 'bp tablet' }, { role: 'assistant', content: 'x' }, { role: 'user', content: 'bp?' }], tools });
  assert.match(out.text, /Losartan/); assert.equal(f.calls[0].headers['x-goog-api-key'], 'g-test');
  assert.equal(f.calls[0].body.contents[1].role, 'model');
  const fr = f.calls[1].body.contents.at(-1).parts[0].functionResponse; assert.equal(fr.name, 'medicines_for_condition'); assert.ok(fr.response.result.medicines.length);
  assert.ok(!('required' in f.calls[0].body.tools[0].functionDeclarations.find((d) => d.name === 'verified_medicine').parameters), 'no empty required list');
  assert.equal((await ai.json({ prompt: 'p', images: [{ mime: 'image/png', data: 'AA' }] })).read.brand, 'Bepsar');
});

test('HTTP errors become clear codes', async () => {
  for (const [status, code] of [[429, 'rate_limited'], [401, 'auth'], [500, 'unavailable']]) {
    const ai = createAi({ AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k' }, fakeFetch([{ status, body: {} }]));
    await assert.rejects(ai.json({ prompt: 'x' }), (e) => e.code === code);
  }
});

test('Gemini streaming: lookups requested together run at once, signatures go back unchanged, answer arrives in pieces', async () => {
  const sse = (events) => { const text = events.map((e) => `data: ${JSON.stringify(e)}\r\n\r\n`).join('');
    // split mid-line to prove partial chunks are joined correctly
    const bytes = new TextEncoder().encode(text); const cut = Math.floor(bytes.length / 2);
    return new ReadableStream({ start(c) { c.enqueue(bytes.slice(0, cut)); c.enqueue(bytes.slice(cut)); c.close(); } }); };
  const steps = [
    [{ candidates: [{ content: { parts: [{ functionCall: { name: 'check_recall', args: { query: 'Risek' } }, thoughtSignature: 'SIG-A' }, { functionCall: { name: 'get_prices', args: { query: 'Risek' } } }] } }] }],
    [{ candidates: [{ content: { parts: [{ text: 'Risek is ' }] } }] }, { candidates: [{ content: { parts: [{ text: 'a real medicine.' }] } }] }],
  ];
  const calls = [];
  const f = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 200, body: sse(steps.shift()) }; };
  const ai = createAi({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'g-test' }, f);
  const pieces = []; let resets = 0;
  const out = await ai.chat({ system: 'S', messages: [{ role: 'user', content: 'Risek?' }], tools, onText: (x) => pieces.push(x), onReset: () => resets++ });
  assert.equal(out.text, 'Risek is a real medicine.'); assert.deepEqual(pieces, ['Risek is ', 'a real medicine.']); assert.equal(resets, 0);
  assert.equal(out.steps, 2); assert.deepEqual(out.toolsUsed.sort(), ['check_recall', 'get_prices']);
  assert.match(calls[0].url, /:streamGenerateContent\?alt=sse$/);
  const back = calls[1].body.contents;
  assert.equal(back[1].parts[0].thoughtSignature, 'SIG-A', 'signature returned exactly where it came');
  assert.equal(back[2].parts.length, 2, 'both lookups answered in one turn');
  // HTTP errors map the same way as without streaming
  const busy = createAi({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'g-test' }, async () => ({ ok: false, status: 429, text: async () => '' }));
  await assert.rejects(busy.chat({ system: 'S', messages: [{ role: 'user', content: 'x' }], tools, onText: () => {} }), (e) => e.code === 'rate_limited');
});
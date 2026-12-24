// Google Gemini API provider (generateContent with function calling). The key comes only from the environment.
import { AiError, parseJsonText, postJson, postStream } from './util.js';
import { runTool } from './tools.js';

export function createGemini({ apiKey, model, timeoutMs, maxToolSteps, fetch }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const call = (body) => postJson(fetch, url, { 'x-goog-api-key': apiKey }, body, timeoutMs);
  const stream = (body, onEvent) => postStream(fetch, url.replace(':generateContent', ':streamGenerateContent') + '?alt=sse', { 'x-goog-api-key': apiKey }, body, timeoutMs, onEvent);
  const partsOf = (r) => r.candidates?.[0]?.content?.parts || [];
  const textOf = (r) => partsOf(r).filter((p) => typeof p.text === 'string').map((p) => p.text).join('');
  // Gemini's schema dialect: plain JSON-schema subset, no "required: []"
  const params = (s) => ({ type: 'OBJECT', properties: Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, { type: 'STRING', description: v.description }])), ...(s.required?.length ? { required: s.required } : {}) });

  async function json({ prompt, images = [] }) {
    const parts = [...images.map((im) => ({ inline_data: { mime_type: im.mime, data: im.data } })), { text: prompt }];
    const r = await call({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json' } });
    return parseJsonText(textOf(r));
  }

  /* onText(piece): stream the answer as it is written; onReset(): text shown so far was only a lead-in to lookups, clear it */
  async function chat({ system, messages, tools, onText, onReset }) {
    const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const decl = [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parameters: params(t.input_schema) })) }];
    const used = [];
    const isText = (p) => typeof p.text === 'string' && !p.thought;
    for (let step = 0; step <= maxToolSteps; step++) {
      const body = { systemInstruction: { parts: [{ text: system }] }, contents, tools: decl };
      let parts, shown = false;
      if (onText) {
        parts = [];   // keep every part exactly as received (function calls carry signatures Gemini wants back)
        await stream(body, (ev) => { for (const p of ev.candidates?.[0]?.content?.parts || []) { parts.push(p); if (isText(p) && p.text) { shown = true; onText(p.text); } } });
      } else parts = partsOf(await call(body));
      const calls = parts.filter((p) => p.functionCall);
      if (!calls.length) return { text: parts.filter(isText).map((p) => p.text).join('').trim(), toolsUsed: used, steps: step + 1 };
      if (shown) onReset?.();
      contents.push({ role: 'model', parts });
      // run all requested lookups at the same time
      const out = await Promise.all(calls.map(async ({ functionCall: c }) => { used.push(c.name); return { functionResponse: { name: c.name, response: { result: await runTool(tools, c.name, c.args) } } }; }));
      contents.push({ role: 'user', parts: out });
    }
    throw new AiError('bad_output', 'Too many tool steps');
  }
  return { name: 'gemini', model, json, chat };
}
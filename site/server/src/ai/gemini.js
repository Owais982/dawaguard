// Google Gemini API provider (generateContent with function calling). The key comes only from the environment.
import { AiError, parseJsonText, postJson } from './util.js';
import { runTool } from './tools.js';

export function createGemini({ apiKey, model, timeoutMs, maxToolSteps, fetch }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const call = (body) => postJson(fetch, url, { 'x-goog-api-key': apiKey }, body, timeoutMs);
  const partsOf = (r) => r.candidates?.[0]?.content?.parts || [];
  const textOf = (r) => partsOf(r).filter((p) => typeof p.text === 'string').map((p) => p.text).join('');
  // Gemini's schema dialect: plain JSON-schema subset, no "required: []"
  const params = (s) => ({ type: 'OBJECT', properties: Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, { type: 'STRING', description: v.description }])), ...(s.required?.length ? { required: s.required } : {}) });

  async function json({ prompt, images = [] }) {
    const parts = [...images.map((im) => ({ inline_data: { mime_type: im.mime, data: im.data } })), { text: prompt }];
    const r = await call({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json' } });
    return parseJsonText(textOf(r));
  }

  async function chat({ system, messages, tools }) {
    const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    const decl = [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parameters: params(t.input_schema) })) }];
    const used = [];
    for (let step = 0; step <= maxToolSteps; step++) {
      const r = await call({ systemInstruction: { parts: [{ text: system }] }, contents, tools: decl });
      const calls = partsOf(r).filter((p) => p.functionCall);
      if (!calls.length) return { text: textOf(r).trim(), toolsUsed: used };
      contents.push({ role: 'model', parts: partsOf(r) });
      const out = [];
      for (const { functionCall: c } of calls) { used.push(c.name); out.push({ functionResponse: { name: c.name, response: { result: await runTool(tools, c.name, c.args) } } }); }
      contents.push({ role: 'user', parts: out });
    }
    throw new AiError('bad_output', 'Too many tool steps');
  }
  return { name: 'gemini', model, json, chat };
}

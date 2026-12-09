// Claude API (Messages API) provider. The key comes only from the environment.
import { AiError, parseJsonText, postJson } from './util.js';
import { runTool } from './tools.js';

const URL = 'https://api.anthropic.com/v1/messages';

export function createAnthropic({ apiKey, model, timeoutMs, maxToolSteps, fetch }) {
  const headers = { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' };
  const call = (body) => postJson(fetch, URL, headers, { model, max_tokens: 1500, ...body }, timeoutMs);
  const textOf = (r) => (r.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');

  async function json({ prompt, images = [] }) {
    const content = [...images.map((im) => ({ type: 'image', source: { type: 'base64', media_type: im.mime, data: im.data } })), { type: 'text', text: prompt + '\nReturn only the JSON.' }];
    const r = await call({ max_tokens: 2000, messages: [{ role: 'user', content }] });
    return parseJsonText(textOf(r));
  }

  async function chat({ system, messages, tools }) {
    const msgs = messages.map((m) => ({ role: m.role, content: m.content }));
    const toolDefs = tools.map(({ name, description, input_schema }) => ({ name, description, input_schema }));
    const used = [];
    for (let step = 0; step <= maxToolSteps; step++) {
      const r = await call({ system, messages: msgs, tools: toolDefs });
      const calls = (r.content || []).filter((b) => b.type === 'tool_use');
      if (r.stop_reason !== 'tool_use' || !calls.length) return { text: textOf(r).trim(), toolsUsed: used };
      msgs.push({ role: 'assistant', content: r.content });
      const results = [];
      for (const c of calls) { used.push(c.name); results.push({ type: 'tool_result', tool_use_id: c.id, content: JSON.stringify(await runTool(tools, c.name, c.input)) }); }
      msgs.push({ role: 'user', content: results });
    }
    throw new AiError('bad_output', 'Too many tool steps');
  }
  return { name: 'anthropic', model, json, chat };
}

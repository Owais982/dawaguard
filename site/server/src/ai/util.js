// Shared AI helpers: error type, JSON extraction, HTTP call with timeout.
export class AiError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

export function parseJsonText(text) {
  const m = /\{[\s\S]*\}/.exec(String(text || ''));
  if (!m) throw new AiError('bad_output', 'The AI did not return JSON');
  try { return JSON.parse(m[0]); } catch { throw new AiError('bad_output', 'The AI returned invalid JSON'); }
}

function failOn(r, text) {
  if (r.status === 429) return new AiError('rate_limited', 'The AI service is busy');
  if (r.status === 401 || r.status === 403) return new AiError('auth', 'The AI key was refused');
  return new AiError('unavailable', `AI service error ${r.status}: ${String(text || '').slice(0, 300)}`);
}

/* POST and read a server-sent-events reply ("data: {...}" lines); calls onEvent for each JSON event */
export async function postStream(fetchImpl, url, headers, body, timeoutMs, onEvent) {
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let r;
    try { r = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal }); }
    catch (e) { throw new AiError(e?.name === 'AbortError' ? 'timeout' : 'unavailable', String(e?.message || e)); }
    if (!r.ok) throw failOn(r, await r.text().catch(() => ''));
    const reader = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    const line = (l) => { l = l.trim(); if (!l.startsWith('data:')) return; const d = l.slice(5).trim(); if (!d || d === '[DONE]') return; try { onEvent(JSON.parse(d)); } catch { /* partial or not JSON */ } };
    for (;;) {
      let chunk;
      try { chunk = await reader.read(); } catch (e) { throw new AiError(e?.name === 'AbortError' ? 'timeout' : 'unavailable', String(e?.message || e)); }
      if (chunk.done) break;
      buf += dec.decode(chunk.value, { stream: true });
      let i; while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i)); buf = buf.slice(i + 1); }
    }
    line(buf);
  } finally { clearTimeout(timer); }
}

/* fetch with a timeout; maps HTTP failures to AiError codes the routes understand */
export async function postJson(fetchImpl, url, headers, body, timeoutMs) {
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let r;
  try { r = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal }); }
  catch (e) { throw new AiError(e?.name === 'AbortError' ? 'timeout' : 'unavailable', String(e?.message || e)); }
  finally { clearTimeout(timer); }
  if (r.status === 429) throw new AiError('rate_limited', 'The AI service is busy');
  if (r.status === 401 || r.status === 403) throw new AiError('auth', 'The AI key was refused');
  if (!r.ok) throw new AiError('unavailable', `AI service error ${r.status}: ${(await r.text().catch(() => '')).slice(0, 300)}`);
  return r.json();
}
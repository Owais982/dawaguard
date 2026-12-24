// AI-backed endpoints: pack scanning, follow-up steps, chatbot, general medicine info.
import { Router } from 'express';
import { scanPhotos, withBatch, withExpiry } from '../lib/scan.js';
import { makeTools } from '../ai/tools.js';
import { SYSTEM, INFO_PROMPT, isEmergency } from '../ai/prompts.js';

const LANGS = new Set(['en', 'ur', 'rur']);
const MAX_IMAGES = 3, MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/* AI failures -> a short code the website turns into a message in the user's language */
function aiFail(res, e) {
  const code = e?.code || 'ai_failed';
  const status = { test_mode: 503, rate_limited: 429, auth: 502, timeout: 504, unavailable: 502, bad_output: 502 }[code] || 500;
  if (status >= 500 && code !== 'test_mode') console.error('[ai]', code, e?.message);
  res.status(status).json({ error: code });
}

/* images arrive as data URLs: "data:image/jpeg;base64,...." */
export function parseImages(list, allowText = false) {
  if (!Array.isArray(list) || !list.length) return { error: 'no_image' };
  if (list.length > MAX_IMAGES) return { error: 'too_many_images' };
  const out = [];
  for (const s of list) {
    const m = /^data:([\w.+-]+\/[\w.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(s || ''));
    if (!m) return { error: 'bad_image' };
    const ok = /^image\/(jpeg|png|webp)$/.test(m[1]) || (allowText && m[1] === 'application/json');
    if (!ok) return { error: 'bad_image_type' };
    if (m[2].length * 0.75 > MAX_IMAGE_BYTES) return { error: 'image_too_large' };
    out.push({ mime: m[1], data: m[2] });
  }
  return { images: out };
}

export function aiRoutes(D, med, ai, { onScanResult = async () => {} } = {}) {
  const r = Router();
  const tools = makeTools(D, med);
  const infoCache = new Map();
  const lang = (req) => (LANGS.has(req.body?.lang) ? req.body.lang : 'en');

  r.post('/scan', async (req, res) => {
    const { images, error } = parseImages(req.body?.images, ai.name === 'mock');
    if (error) return res.status(400).json({ error });
    try {
      const out = await scanPhotos(ai, med, images, lang(req));
      if (out.status === 'result') await onScanResult(req, out).catch((e) => console.error('[history]', e.message));
      res.json(out);
    } catch (e) { aiFail(res, e); }
  });

  r.post('/scan/batch', async (req, res) => {
    const out = withBatch(D, med, req.body?.read, String(req.body?.batch || '').slice(0, 40));
    if (out.status === 'result') await onScanResult(req, out).catch((e) => console.error('[history]', e.message));
    res.json(out);
  });
  r.post('/scan/expiry', async (req, res) => {
    const out = withExpiry(med, req.body?.read, String(req.body?.expiry || '').slice(0, 20));
    if (out.status === 'result') await onScanResult(req, out).catch((e) => console.error('[history]', e.message));
    res.json(out);
  });

  r.post('/chat', async (req, res) => {
    const msgs = Array.isArray(req.body?.messages) ? req.body.messages : [];
    const convo = msgs.filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
    while (convo.length && convo[0].role !== 'user') convo.shift();
    if (!convo.length || convo[convo.length - 1].role !== 'user') return res.status(400).json({ error: 'no_question' });
    const last = convo[convo.length - 1].content;
    const t0 = Date.now(), system = SYSTEM(new Date().toISOString().slice(0, 10));
    const log = (out, err) => console.log(`[ai] chat ${((Date.now() - t0) / 1000).toFixed(1)}s, ${out?.steps ?? '?'} round(s)${out?.toolsUsed?.length ? ', looked up: ' + out.toolsUsed.join(', ') : ''}${err ? ', failed: ' + (err.code || err.message) : ''}`);
    // stream: the answer arrives piece by piece as JSON lines {t:'delta'|'reset'|'done'|'error'}
    if (req.body?.stream === true) {
      res.status(200).set({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
      res.flushHeaders?.();
      const send = (o) => res.write(JSON.stringify(o) + '\n');
      try {
        const out = await ai.chat({ system, messages: convo, tools, onText: (text) => send({ t: 'delta', text }), onReset: () => send({ t: 'reset' }) });
        log(out); send({ t: 'done', text: out.text, toolsUsed: out.toolsUsed, emergency: isEmergency(last) });
      } catch (e) { log(null, e); send({ t: 'error', error: e?.code || 'ai_failed', emergency: isEmergency(last) }); }
      return res.end();
    }
    try {
      const out = await ai.chat({ system, messages: convo, tools });
      log(out); res.json({ text: out.text, toolsUsed: out.toolsUsed, emergency: isEmergency(last) });
    } catch (e) { log(null, e); if (isEmergency(last)) return res.json({ text: '', emergency: true, error: e?.code || 'ai_failed' }); aiFail(res, e); }
  });

  /* general patient information for any medicine name (cached per language) */
  r.post('/info', async (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 120); if (!name) return res.status(400).json({ error: 'no_name' });
    const key = lang(req) + '|' + name.toLowerCase();
    if (infoCache.has(key)) return res.json(infoCache.get(key));
    try { const v = await ai.json({ prompt: INFO_PROMPT(name, lang(req)) }); const out = v && typeof v === 'object' ? v : { identified: false };
      if (infoCache.size > 2000) infoCache.clear(); infoCache.set(key, out); res.json(out); }
    catch (e) { aiFail(res, e); }
  });
  return r;
}
// Free test mode: no AI account. Lets the whole site run and be tested before an AI service is chosen.
// - Pack reading: if the "photo" is a JSON text file ({"read": {...}, "ref": {...}}), that is used as what the AI read
//   ("ref": its answer to the reference-pack comparison)
//   (this is how the automated tests drive the scanner). A real photo gets "test mode" (nothing read).
// - Chat: finds the medicine data with the same tools the real AI uses and lists what it found.
import { runTool } from './tools.js';
import { AiError } from './util.js';

export function createMock() {
  async function json({ prompt = '', images = [] }) {
    const im = images[0];
    if (im && /json|text\/plain/.test(im.mime)) {
      let j = null; try { j = JSON.parse(Buffer.from(im.data, 'base64').toString('utf8')); } catch { /* fall through */ }
      // the reference-pack comparison: the test file's "ref" is what the AI answered
      if (j) return prompt.startsWith('REFERENCE CHECK') ? (j.ref || { marks: [], fake_signs: [] }) : j;
    }
    if (images.length) throw new AiError('test_mode', 'Test mode: no AI service is connected, so photos cannot be read yet.');
    return { identified: false };
  }

  async function chat({ messages, tools }) {
    const q = String(messages[messages.length - 1]?.content || '');
    const used = [], lines = [];
    const run = async (n, input) => { used.push(n); return runTool(tools, n, input); };
    const cond = await run('medicines_for_condition', { condition: q });
    const words = q.replace(/[^\p{L}\p{N}\s+]/gu, ' ').split(/\s+/).filter((w) => w.length >= 3);
    let guide = null, ver = null;
    for (let i = 0; i < words.length && !guide; i++) for (let n = Math.min(3, words.length - i); n >= 1 && !guide; n--) {
      const name = words.slice(i, i + n).join(' ');
      const g = await run('medicine_guide', { query: name }); if (g.guides?.length) guide = g.guides[0];
      if (!ver) { const v = await run('verified_medicine', { query: name }); if (v.on_verified_list) ver = v; }
    }
    if (guide) lines.push(`DawaGuard guide found: ${guide.title} (by ${guide.written_by}).`);
    if (ver) lines.push(`On DawaGuard's verified list${ver.drap_alerts.length ? `; DRAP alerts: ${ver.drap_alerts.map((a) => `${a.brand} ${a.batch}`).join(', ')}` : '; no DRAP alert'}.`);
    if (!guide && cond.medicines?.length) lines.push(`Medicines used for this: ${cond.medicines.slice(0, 5).map((m) => m.generic + (m.pakistani_brands?.length ? ` (${m.pakistani_brands.slice(0, 2).join(', ')})` : '')).join(', ')}.`);
    if (!lines.length) lines.push('No matching medicine data found.');
    return { text: `[Test mode: no AI service connected] ${lines.join(' ')}\nAdvice: Connect an AI service (see README) to get full answers.`, toolsUsed: [...new Set(used)] };
  }
  return { name: 'mock', model: 'test-mode', json, chat };
}
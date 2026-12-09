import { getApp } from '../server/src/vercel.js';
export default async function handler(req, res) {
  try { const app = await getApp(); return app(req, res); }
  catch (e) { console.error('[start]', e?.message || e); res.statusCode = 503; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ error: 'server_starting_failed' })); }
}

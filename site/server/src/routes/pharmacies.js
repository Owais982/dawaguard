// Pharmacies near a point or an area, from OpenStreetMap (cached on the server).
import { Router } from 'express';
import { CITIES } from '../lib/osm.js';

const num = (v) => (v === undefined || v === '' ? NaN : Number(v));
const fail = (res, e) => { const busy = e?.mapCode === 'map_busy'; console.error('[map]', e?.message); res.status(busy ? 503 : 502).json({ error: busy ? 'map_busy' : 'map_failed' }); };

export function pharmacyRoutes(osm) {
  const r = Router();
  r.get('/cities', (req, res) => res.json(Object.entries(CITIES).map(([id, [lat, lng]]) => ({ id, name: id[0].toUpperCase() + id.slice(1), lat, lng }))));

  // /api/map/near?lat=31.52&lng=74.35&radius=3000
  r.get('/near', async (req, res) => {
    const lat = num(req.query.lat), lng = num(req.query.lng), radius = num(req.query.radius) || 3000;
    if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) return res.status(400).json({ error: 'bad_location' });
    try { res.json(await osm.near(+lat.toFixed(5), +lng.toFixed(5), radius)); } catch (e) { fail(res, e); }
  });

  // /api/map/area?q=Gulberg, Lahore  -> the place + pharmacies around it
  r.get('/area', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) return res.status(400).json({ error: 'no_area' });
    try {
      const p = await osm.place(q);
      if (!p) return res.status(404).json({ error: 'area_not_found' });
      res.json({ place: p, ...(await osm.near(p.lat, p.lng, num(req.query.radius) || 3000)) });
    } catch (e) { fail(res, e); }
  });
  return r;
}
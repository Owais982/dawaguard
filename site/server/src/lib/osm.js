// Pharmacies from OpenStreetMap (free, open data, ODbL; credit "© OpenStreetMap contributors").
// - Overpass API: pharmacies around a point.
// - Nominatim: turns an area name ("Gulberg, Lahore") into a point. Its policy allows at most 1 request
//   a second, needs a real User-Agent and caching, so every lookup is cached and requests are queued.
// Results are cached for a day, so the same area is fetched once, not on every visit.

// public Overpass servers with the same OpenStreetMap data; if one is busy the next is tried
export const OVERPASS_SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const DAY = 864e5;

export const CITIES = {
  lahore: [31.5204, 74.3587], karachi: [24.8607, 67.0011], islamabad: [33.6844, 73.0479], rawalpindi: [33.5651, 73.0169],
  faisalabad: [31.4504, 73.135], multan: [30.1575, 71.5249], peshawar: [34.0151, 71.5249], quetta: [30.1798, 66.975],
  hyderabad: [25.396, 68.3578], sialkot: [32.4945, 74.5229], gujranwala: [32.1877, 74.1945], bahawalpur: [29.3956, 71.6836],
};

export function distanceM(a, b) {
  const R = 6371000, r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/* one OSM element -> the fields the website shows */
export function toPharmacy(el, from) {
  const tg = el.tags || {}; const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
  if (lat == null || lng == null) return null;
  const address = [tg['addr:housenumber'], tg['addr:street'], tg['addr:suburb'] || tg['addr:neighbourhood'], tg['addr:city']].filter(Boolean).join(', ') || tg['addr:full'] || '';
  const hours = tg.opening_hours || '';
  return { id: `${el.type}/${el.id}`, name: tg.name || tg['name:en'] || tg['name:ur'] || tg.brand || '', nameUr: tg['name:ur'] || '', lat, lng,
    distance_m: distanceM(from, [lat, lng]), address, phone: tg.phone || tg['contact:phone'] || '', hours, open24: /24\/7|00:00-24:00/.test(hours),
    dispensing: tg.dispensing === 'yes' ? true : tg.dispensing === 'no' ? false : null };
}

export function createOsm({ fetch = globalThis.fetch, userAgent = 'DawaGuard/1.0 (medicine safety website)', timeoutMs = 20000, hedgeMs = 4000, servers = OVERPASS_SERVERS } = {}) {
  const cache = new Map();
  const cached = (k) => { const v = cache.get(k); if (v && v.until > Date.now()) return v.value; cache.delete(k); return undefined; };
  const keep = (k, value, ttl = DAY) => { if (cache.size > 5000) cache.clear(); cache.set(k, { value, until: Date.now() + ttl }); return value; };
  let nominatimChain = Promise.resolve(), lastNominatim = 0;

  const err = (code, msg) => Object.assign(new Error(msg), { mapCode: code });
  async function get(url, init = {}, stop) {
    const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), timeoutMs);
    if (stop) { if (stop.aborted) ctrl.abort(); else stop.addEventListener('abort', () => ctrl.abort(), { once: true }); }
    let r;
    try { r = await fetch(url, { ...init, signal: ctrl.signal, headers: { 'User-Agent': userAgent, ...(init.headers || {}) } }); }
    catch (e) { throw err(e?.name === 'AbortError' ? 'map_busy' : 'map_failed', `${new URL(url).host}: ${e?.name === 'AbortError' ? 'no answer in time' : e?.message || e}`); }
    finally { clearTimeout(tm); }
    // 429 too many requests, 502/503/504 server overloaded: "busy", try again or another server
    if ([429, 502, 503, 504].includes(r.status)) throw err('map_busy', `${new URL(url).host}: busy (${r.status})`);
    if (!r.ok) throw err('map_failed', `${new URL(url).host}: error ${r.status}`);
    try { return await r.json(); } catch { throw err('map_busy', `${new URL(url).host}: incomplete answer`); }
  }
  /* ask the Overpass servers one after another, but don't wait long: if a server fails, or has not
     answered after hedgeMs, the next one is asked too. The first good answer wins; the rest are cancelled. */
  function overpass(query) {
    const init = { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: 'data=' + encodeURIComponent(query) };
    const stop = new AbortController(), tried = [];
    return new Promise((resolve, reject) => {
      let next = 0, running = 0, done = false, timer;
      const finish = () => { done = true; clearTimeout(timer); stop.abort(); };
      const launch = () => {
        clearTimeout(timer);
        if (done || next >= servers.length) return;
        const url = servers[next++]; running++;
        get(url, init, stop.signal).then((j) => { if (!done) { finish(); resolve(j); } }, (e) => {
          running--; if (done) return;
          tried.push(e.message);
          if (next < servers.length) launch();
          else if (running === 0) { finish(); reject(err('map_busy', 'all map data servers busy: ' + tried.join('; '))); }
        });
        if (next < servers.length) timer = setTimeout(launch, hedgeMs);
      };
      launch();
    });
  }

  /* pharmacies within radius (m) of a point, nearest first */
  async function near(lat, lng, radius = 3000) {
    const r = Math.min(8000, Math.max(500, Math.round(radius / 500) * 500));
    const key = `near:${lat.toFixed(3)},${lng.toFixed(3)},${r}`;   // ~100 m grid
    const hit = cached(key); if (hit) return hit;
    const q = `[out:json][timeout:25];(nwr["amenity"="pharmacy"](around:${r},${lat},${lng});nwr["healthcare"="pharmacy"](around:${r},${lat},${lng}););out center tags 200;`;
    const j = await overpass(q);
    const seen = new Set();
    const list = (j.elements || []).map((el) => toPharmacy(el, [lat, lng])).filter((p) => p && !seen.has(p.id) && seen.add(p.id)).sort((a, b) => a.distance_m - b.distance_m).slice(0, 150);
    return keep(key, { center: { lat, lng }, radius: r, pharmacies: list, source: '© OpenStreetMap contributors', fetchedAt: new Date().toISOString() });
  }

  /* area name -> point (Pakistan only); queued to 1 request a second */
  async function place(text) {
    const q = String(text || '').trim().slice(0, 120); if (!q) return null;
    const city = CITIES[q.toLowerCase().replace(/[^a-z]/g, '')];
    if (city) return { lat: city[0], lng: city[1], label: q };
    const key = 'place:' + q.toLowerCase();
    const hit = cached(key); if (hit !== undefined) return hit;
    const run = nominatimChain.then(async () => {
      const wait = lastNominatim + 1100 - Date.now(); if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
      lastNominatim = Date.now();
      const u = `${NOMINATIM}?format=jsonv2&limit=1&countrycodes=pk&q=${encodeURIComponent(q)}`;
      const j = await get(u, { headers: { 'Accept-Language': 'en', Accept: 'application/json' } });
      const p = Array.isArray(j) && j[0] ? { lat: +(+j[0].lat).toFixed(5), lng: +(+j[0].lon).toFixed(5), label: j[0].display_name } : null;
      return keep(key, p, p ? 30 * DAY : DAY);
    });
    nominatimChain = run.catch(() => {});
    return run;
  }
  return { near, place };
}
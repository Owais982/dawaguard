// OpenStreetMap pharmacies: parsing, distance order, caching, Nominatim queue, errors, API routes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOsm, toPharmacy, distanceM } from '../src/lib/osm.js';
import { startApp } from './helpers.js';
import { createAi } from '../src/ai/index.js';

const OVERPASS = { elements: [
  { type: 'node', id: 1, lat: 31.5300, lon: 74.3600, tags: { amenity: 'pharmacy', name: 'Far Pharmacy', opening_hours: 'Mo-Su 09:00-23:00' } },
  { type: 'node', id: 2, lat: 31.5206, lon: 74.3589, tags: { amenity: 'pharmacy', name: 'Near Medical Store', phone: '+92 42 1234567', opening_hours: '24/7', 'addr:street': 'Mall Road', 'addr:city': 'Lahore' } },
  { type: 'way', id: 3, center: { lat: 31.5250, lon: 74.3500 }, tags: { healthcare: 'pharmacy' } },
  { type: 'node', id: 2, lat: 31.5206, lon: 74.3589, tags: { amenity: 'pharmacy', name: 'Near Medical Store' } },
  { type: 'node', id: 4, tags: { amenity: 'pharmacy' } }] };

function fakeFetch() {
  const calls = [];
  const f = async (url, init = {}) => { calls.push({ url: String(url), init, at: Date.now() });
    const body = /overpass/.test(url) ? OVERPASS : /nominatim/.test(url) ? (/nowhere/i.test(url) ? [] : [{ lat: '31.5100', lon: '74.3400', display_name: 'Gulberg, Lahore, Punjab, Pakistan' }]) : {};
    return { ok: true, status: 200, json: async () => body }; };
  f.calls = calls; return f;
}

test('parse OSM elements: name, address, phone, 24/7, nearest first, duplicates and missing points dropped', async () => {
  const f = fakeFetch(); const osm = createOsm({ fetch: f });
  const r = await osm.near(31.5204, 74.3587, 3000);
  assert.deepEqual(r.pharmacies.map((p) => p.id), ['node/2', 'way/3', 'node/1']);
  const p = r.pharmacies[0];
  assert.equal(p.name, 'Near Medical Store'); assert.equal(p.address, 'Mall Road, Lahore'); assert.equal(p.phone, '+92 42 1234567'); assert.equal(p.open24, true);
  assert.ok(p.distance_m < 50); assert.equal(r.pharmacies[1].name, '');
  assert.equal(r.source, '© OpenStreetMap contributors');
  // query asks for both tag styles around the point, and sends a real User-Agent
  const body = decodeURIComponent(f.calls[0].init.body);
  assert.match(body, /"amenity"="pharmacy"\]\(around:3000,31.5204,74.3587\)/); assert.match(body, /"healthcare"="pharmacy"/);
  assert.match(f.calls[0].init.headers['User-Agent'], /DawaGuard/);
  // same ~100 m spot -> served from cache, no second request
  await osm.near(31.52041, 74.35871, 3000); assert.equal(f.calls.length, 1);
  assert.equal((await osm.near(31.52, 74.35, 99999)).radius, 8000, 'radius capped');
});

test('area lookup: cities need no request, Nominatim is cached and spaced 1 s apart, not found -> null', async () => {
  const f = fakeFetch(); const osm = createOsm({ fetch: f });
  assert.deepEqual(await osm.place('Lahore'), { lat: 31.5204, lng: 74.3587, label: 'Lahore' }); assert.equal(f.calls.length, 0);
  const [a, b] = await Promise.all([osm.place('Gulberg, Lahore'), osm.place('Johar Town Lahore')]);
  assert.equal(a.lat, 31.51); assert.match(f.calls[0].url, /countrycodes=pk/);
  assert.ok(f.calls[1].at - f.calls[0].at >= 1000, 'second Nominatim request waits at least 1 s');
  await osm.place('gulberg, lahore'); assert.equal(f.calls.length, 2, 'cached');
  assert.equal(await osm.place('nowhere place'), null);
});

test('busy and failing map services become clear errors', async () => {
  const osm = createOsm({ fetch: async () => ({ ok: false, status: 502, json: async () => ({}) }) });
  await assert.rejects(osm.near(31, 74), (e) => e.mapCode === 'map_busy' && /all map data servers busy/.test(e.message));
  // a timeout (fetch aborted) counts as busy, not as a failure
  const slow = createOsm({ timeoutMs: 50, fetch: (u, init) => new Promise((ok, no) => init.signal.addEventListener('abort', () => no(Object.assign(new Error('This operation was aborted'), { name: 'AbortError', code: 20 })))) });
  await assert.rejects(slow.near(31, 74), (e) => e.mapCode === 'map_busy');
  // first server busy, second answers -> pharmacies come from the second
  const hosts = []; const fb = createOsm({ fetch: async (u) => { hosts.push(new URL(u).host); return hosts.length === 1 ? { ok: false, status: 502, json: async () => ({}) } : { ok: true, status: 200, json: async () => OVERPASS }; } });
  assert.equal((await fb.near(31.5204, 74.3587)).pharmacies.length, 3); assert.deepEqual(hosts, ['overpass-api.de', 'overpass.private.coffee']);
  // first server silent: after hedgeMs the next one is asked too, and its answer is used
  const asked = []; const hedge = createOsm({ hedgeMs: 50, fetch: (u, init) => { asked.push(new URL(u).host); return asked.length === 1
    ? new Promise((ok, no) => init.signal.addEventListener('abort', () => no(Object.assign(new Error('aborted'), { name: 'AbortError' }))))
    : Promise.resolve({ ok: true, status: 200, json: async () => OVERPASS }); } });
  const t0 = Date.now(); assert.equal((await hedge.near(31.5204, 74.3587)).pharmacies.length, 3);
  assert.ok(Date.now() - t0 < 2000, 'did not wait for the silent server'); assert.deepEqual(asked, ['overpass-api.de', 'overpass.private.coffee']);
  assert.equal(distanceM([31.5204, 74.3587], [31.5204, 74.3587]), 0);
  assert.equal(toPharmacy({ type: 'node', id: 9, tags: {} }, [0, 0]), null);
});

test('API: /api/map/near, /api/map/area, /api/map/cities, bad input, tiles allowed by CSP', async () => {
  const f = fakeFetch();
  const A = await startApp({ ai: createAi({}) });
  // swap the app's map service for one using the fake network
  const { createApp } = await import('../src/app.js'); const { D, med } = await import('./helpers.js');
  const app = createApp({ D, med, ai: createAi({}), config: { rateLimitOff: true }, osm: createOsm({ fetch: f }) });
  const server = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); }); const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const near = await (await fetch(base + '/api/map/near?lat=31.5204&lng=74.3587')).json();
    assert.equal(near.pharmacies[0].name, 'Near Medical Store');
    const area = await (await fetch(base + '/api/map/area?q=Gulberg%2C%20Lahore')).json();
    assert.equal(area.place.label, 'Gulberg, Lahore, Punjab, Pakistan'); assert.ok(area.pharmacies.length);
    assert.equal((await fetch(base + '/api/map/area?q=nowhere%20place')).status, 404);
    assert.equal((await fetch(base + '/api/map/near?lat=abc&lng=1')).status, 400);
    assert.equal((await (await fetch(base + '/api/map/cities')).json()).length >= 8, true);
    const csp = (await fetch(base + '/api/health')).headers.get('content-security-policy');
    assert.match(csp, /img-src[^;]*https:\/\/tile\.openstreetmap\.org/);
  } finally { await new Promise((ok) => server.close(ok)); await A.close(); }
});
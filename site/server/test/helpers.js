// Test helpers: one data load, an app on a random port, mock "photos" as JSON, a clean test database.
import { loadData } from '../src/lib/data.js';
import { createMed } from '../src/lib/medicines.js';
import { createAi } from '../src/ai/index.js';
import { createApp } from '../src/app.js';
import { createDb, migrate } from '../src/db/index.js';
import { randomBytes } from 'node:crypto';

export const D = loadData();
export const med = createMed(D);
export const TEST_DB = process.env.TEST_DATABASE_URL || 'postgres://dg@localhost/dawaguard_test?host=/tmp&port=5433';

/* a fake photo for the test-mode AI: the JSON it "reads" */
export const photo = (read) => 'data:application/json;base64,' + Buffer.from(JSON.stringify({ read, info: null })).toString('base64');

export async function startApp({ withDb = false, ai = createAi({ AI_PROVIDER: 'mock' }) } = {}) {
  let db = null;
  const encryptionKey = randomBytes(32);
  if (withDb) {
    db = createDb(TEST_DB);
    await db.query('DROP TABLE IF EXISTS scans, saved_medicines, profiles, sessions, users, schema_migrations CASCADE');
    await migrate(db);
  }
  const app = createApp({ D, med, ai, db, config: { encryptionKey, rateLimitOff: true, mapsEmbedKey: 'test-key' } });
  const server = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const jar = { cookie: '' };
  const call = async (method, path, body, { json = true, useJar = true } = {}) => {
    const headers = {}; if (body !== undefined) headers['content-type'] = json ? 'application/json' : 'text/plain';
    if (useJar && jar.cookie) headers.cookie = jar.cookie;
    const r = await fetch(base + path, { method, headers, body: body === undefined ? undefined : json ? JSON.stringify(body) : body });
    const sc = r.headers.get('set-cookie'); if (useJar && sc) jar.cookie = sc.split(';')[0];
    const text = await r.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: r.status, data, headers: r.headers };
  };
  return { base, db, jar, call, close: async () => { await new Promise((ok) => server.close(ok)); if (db) await db.end(); } };
}

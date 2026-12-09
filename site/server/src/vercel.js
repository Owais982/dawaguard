// Builds the DawaGuard app for Vercel: done once per server instance and reused for every request.
// Same settings as server.js, all from environment variables (Vercel > Project > Settings > Environment Variables).
import { loadData } from './lib/data.js';
import { createMed } from './lib/medicines.js';
import { createAi } from './ai/index.js';
import { createDb, migrate, loadKey } from './db/index.js';
import { createApp } from './app.js';

let ready = null;
export function getApp(env = process.env) {
  if (!ready) ready = (async () => {
    const D = loadData();
    const med = createMed(D);
    const ai = createAi(env);
    let db = null, encryptionKey = null;
    if (env.DATABASE_URL) {
      encryptionKey = loadKey(env.DATA_ENCRYPTION_KEY);
      db = createDb(env.DATABASE_URL, { ssl: env.DATABASE_SSL === 'true', max: 3 });
      await migrate(db);
    }
    return createApp({ D, med, ai, db, config: { production: true, trustProxy: true, encryptionKey,
      mapsEmbedKey: env.GOOGLE_MAPS_EMBED_KEY || null, googleClientId: env.GOOGLE_CLIENT_ID || null, requireLogin: env.REQUIRE_LOGIN !== 'false' } });
  })().catch((e) => { ready = null; throw e; });   // a failed start (e.g. database down) is retried on the next request
  return ready;
}
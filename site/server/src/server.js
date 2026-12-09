// Start the DawaGuard server. All secrets come from environment variables (see .env.example).
import { loadData } from './lib/data.js';
import { createMed } from './lib/medicines.js';
import { createAi } from './ai/index.js';
import { createDb, migrate, loadKey } from './db/index.js';
import { createApp } from './app.js';

const env = process.env;
const production = env.NODE_ENV === 'production';

const D = loadData();
const med = createMed(D);
const ai = createAi(env);

let db = null, encryptionKey = null;
if (env.DATABASE_URL) {
  encryptionKey = loadKey(env.DATA_ENCRYPTION_KEY);   // health data must be encrypted: refuse to start without a key
  db = createDb(env.DATABASE_URL, { ssl: env.DATABASE_SSL === 'true' });
  const applied = await migrate(db);
  if (applied.length) console.log('Database migrations applied:', applied.join(', '));
} else console.warn('DATABASE_URL not set: accounts and profiles are switched off.');

const app = createApp({ D, med, ai, db, config: { production, trustProxy: env.TRUST_PROXY === 'true', encryptionKey, mapsEmbedKey: env.GOOGLE_MAPS_EMBED_KEY || null, googleClientId: env.GOOGLE_CLIENT_ID || null, requireLogin: env.REQUIRE_LOGIN !== 'false' } });
const port = +(env.PORT || 8080);
app.listen(port, () => {
  console.log(`DawaGuard on http://localhost:${port}  (AI: ${ai.name}${ai.model ? ' / ' + ai.model : ''}, data ${D.version}, ${D.medicines.length} DRAP products)`);
  if (db) console.log(`Accounts on. Google sign-in: ${env.GOOGLE_CLIENT_ID ? 'on' : 'off (set GOOGLE_CLIENT_ID)'}. Sign-up codes: ${env.SMTP_HOST ? 'sent by email' : production ? 'OFF (set SMTP_*)' : 'printed here (set SMTP_* to email them)'}.`);
});
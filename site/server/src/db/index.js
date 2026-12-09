// PostgreSQL connection + migrations + encryption of health data.
import pg from 'pg';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), 'migrations');

export function createDb(url, { ssl } = {}) {
  const pool = new pg.Pool({ connectionString: url, max: 10, ssl: ssl ? { rejectUnauthorized: false } : undefined });
  pool.on('error', (e) => console.error('[db]', e.message));
  return pool;
}

export async function migrate(pool) {
  await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  const done = new Set((await pool.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
  const applied = [];
  for (const f of readdirSync(MIGRATIONS).filter((x) => x.endsWith('.sql')).sort()) {
    if (done.has(f)) continue;
    const c = await pool.connect();
    try { await c.query('BEGIN'); await c.query(readFileSync(join(MIGRATIONS, f), 'utf8')); await c.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]); await c.query('COMMIT'); applied.push(f); }
    catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
  }
  return applied;
}

/* AES-256-GCM. Format: [1][12-byte IV][16-byte tag][ciphertext]. The context (e.g. "health:42") is bound
   as additional data, so a value copied into another user's row fails to decrypt. */
export function loadKey(b64) {
  const key = Buffer.from(String(b64 || ''), 'base64');
  if (key.length !== 32) throw new Error('DATA_ENCRYPTION_KEY must be 32 random bytes, base64-encoded (node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'base64\'))")');
  return key;
}
export function encrypt(text, context, key) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv); c.setAAD(Buffer.from(context));
  const ct = Buffer.concat([c.update(Buffer.from(String(text), 'utf8')), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), ct]);
}
export function decrypt(blob, context, key) {
  if (!blob) return null;
  if (blob.length < 29 || blob[0] !== 1) throw new Error('Unknown ciphertext format');
  const d = createDecipheriv('aes-256-gcm', key, blob.subarray(1, 13)); d.setAAD(Buffer.from(context)); d.setAuthTag(blob.subarray(13, 29));
  return Buffer.concat([d.update(blob.subarray(29)), d.final()]).toString('utf8');
}

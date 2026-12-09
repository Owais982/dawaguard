/**
 * Application-level encryption for health data and photos: AES-256-GCM.
 * Format: [version=1][12-byte IV][16-byte auth tag][ciphertext].
 * `context` is bound as additional authenticated data, so ciphertext copied into another
 * column/row (e.g. a scan photo pasted into someone else's profile) fails to decrypt.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '../config.ts';

const VERSION = 1;

export function loadKey(b64 = env('DATA_ENCRYPTION_KEY')): Buffer {
  const key = Buffer.from(b64, 'base64');
  if (key.length !== 32) throw new Error('DATA_ENCRYPTION_KEY must be 32 bytes, base64-encoded');
  return key;
}

export function encrypt(plain: Buffer | string, context: string, key = loadKey()): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(context, 'utf8'));
  const ct = Buffer.concat([c.update(typeof plain === 'string' ? Buffer.from(plain, 'utf8') : plain), c.final()]);
  return Buffer.concat([Buffer.from([VERSION]), iv, c.getAuthTag(), ct]);
}

export function decrypt(blob: Buffer, context: string, key = loadKey()): Buffer {
  if (blob.length < 29 || blob[0] !== VERSION) throw new Error('Unknown ciphertext format');
  const d = createDecipheriv('aes-256-gcm', key, blob.subarray(1, 13));
  d.setAAD(Buffer.from(context, 'utf8'));
  d.setAuthTag(blob.subarray(13, 29));
  return Buffer.concat([d.update(blob.subarray(29)), d.final()]);
}

/** Postgres returns bytea via row_to_json as '\\x...' hex text. */
export function byteaFromJson(v: unknown): Buffer {
  if (Buffer.isBuffer(v)) return v;
  if (typeof v === 'string' && v.startsWith('\\x')) return Buffer.from(v.slice(2), 'hex');
  throw new Error('Not a bytea value');
}

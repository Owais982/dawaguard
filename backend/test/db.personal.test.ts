import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { Db } from '../src/db/index.ts';
import { byteaFromJson, decrypt, encrypt } from '../src/lib/crypto.ts';
import { freshDb, skipDb } from './helpers.ts';

describe('personal data tables', { skip: skipDb }, () => {
  let db: Db;
  const key = randomBytes(32);
  before(async () => {
    db = await freshDb();
    await db.query(`INSERT INTO medicines (reg_no, brand, generic_salt, source) VALUES ('000101', 'Samplodol', 'Paracetamol', 'test')`);
  });
  after(async () => {
    await db?.close();
  });

  test('new users have location history OFF and Urdu as default language', async () => {
    const [u] = await db.query<{ location_history_enabled: boolean; language: string }>(
      `INSERT INTO users (phone) VALUES ('+923001234567') RETURNING location_history_enabled, language`,
    );
    assert.deepEqual(u, { location_history_enabled: false, language: 'ur' });
  });

  test('health notes and scan photos are stored only as ciphertext and decrypt back', async () => {
    const [u] = await db.query<{ id: string }>(`INSERT INTO users (phone) VALUES ('+923009999999') RETURNING id`);
    const notes = JSON.stringify({ allergies: ['penicillin'], pregnant: false });
    const [p] = await db.query<{ id: string }>(
      `INSERT INTO family_profiles (user_id, display_name, health_notes_enc) VALUES ($1::uuid, 'Ammi', $2::bytea) RETURNING id`,
      [u!.id, encrypt(notes, `family_profile:${u!.id}`, key)],
    );
    const photo = randomBytes(2048);
    const [s] = await db.query<{ id: string }>(`INSERT INTO scans (user_id, barcode_raw) VALUES ($1::uuid, '0123456789012') RETURNING id`, [u!.id]);
    await db.query(`INSERT INTO scan_photos (scan_id, side, mime_type, photo_enc) VALUES ($1::uuid, 'front', 'image/jpeg', $2::bytea)`, [s!.id, encrypt(photo, `scan:${s!.id}`, key)]);

    const [raw] = await db.query<{ enc: string; penc: string }>(
      `SELECT f.health_notes_enc AS enc, sp.photo_enc AS penc FROM family_profiles f, scan_photos sp WHERE f.id = $1::uuid AND sp.scan_id = $2::uuid`,
      [p!.id, s!.id],
    );
    const enc = byteaFromJson(raw!.enc);
    assert.ok(!enc.toString('utf8').includes('penicillin'), 'plaintext must not be in the database');
    assert.equal(decrypt(enc, `family_profile:${u!.id}`, key).toString(), notes);
    assert.deepEqual(decrypt(byteaFromJson(raw!.penc), `scan:${s!.id}`, key), photo);
  });

  test('deleting a user removes all their data (cascade)', async () => {
    const [u] = await db.query<{ id: string }>(`INSERT INTO users (email) VALUES ('del@example.org') RETURNING id`);
    const [fp] = await db.query<{ id: string }>(`INSERT INTO family_profiles (user_id, display_name) VALUES ($1::uuid, 'Child') RETURNING id`, [u!.id]);
    const [sm] = await db.query<{ id: string }>(
      `INSERT INTO saved_medicines (user_id, family_profile_id, reg_no, expiry_date, price_watch) VALUES ($1::uuid, $2::uuid, '000101', '2027-01-31', true) RETURNING id`,
      [u!.id, fp!.id],
    );
    await db.query(`INSERT INTO reminders (user_id, saved_medicine_id, kind, times_of_day) VALUES ($1::uuid, $2::uuid, 'dose', '{08:00,20:00}')`, [u!.id, sm!.id]);
    const [s] = await db.query<{ id: string }>(`INSERT INTO scans (user_id) VALUES ($1::uuid) RETURNING id`, [u!.id]);
    await db.query(`INSERT INTO scan_photos (scan_id, mime_type, photo_enc) VALUES ($1::uuid, 'image/jpeg', '\\x01')`, [s!.id]);

    await db.query(`DELETE FROM users WHERE id = $1::uuid`, [u!.id]);
    const [left] = await db.query<Record<string, number>>(
      `SELECT (SELECT count(*) FROM family_profiles WHERE user_id = $1::uuid)::int AS fp,
              (SELECT count(*) FROM saved_medicines WHERE user_id = $1::uuid)::int AS sm,
              (SELECT count(*) FROM reminders WHERE user_id = $1::uuid)::int AS rem,
              (SELECT count(*) FROM scans WHERE user_id = $1::uuid)::int AS scans,
              (SELECT count(*) FROM scan_photos WHERE scan_id = $2::uuid)::int AS photos`,
      [u!.id, s!.id],
    );
    assert.deepEqual(left, { fp: 0, sm: 0, rem: 0, scans: 0, photos: 0 });
  });

  test('constraints: bad language, bad verdict, reg_no with spaces', async () => {
    await assert.rejects(db.query(`INSERT INTO users (language) VALUES ('fr')`));
    await assert.rejects(db.query(`INSERT INTO scans (verdict) VALUES ('100% GENUINE')`));
    await assert.rejects(db.query(`INSERT INTO medicines (reg_no, brand, generic_salt, source) VALUES ('000 1', 'x', 'y', 't')`));
  });
});

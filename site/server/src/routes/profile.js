// The signed-in user's own data: profile, health details (encrypted), saved medicines, scan history,
// download my data, delete my account.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { jsonOnly, noDb, COOKIE } from './auth.js';
import { encrypt, decrypt } from '../db/index.js';

const s = (v, n) => String(v ?? '').trim().slice(0, n);
const list = (v, n = 20) => (Array.isArray(v) ? v : String(v || '').split(/\n|,/)).map((x) => s(x, 120)).filter(Boolean).slice(0, n);

/* called after every finished scan: kept only for signed-in users who allow it; never the photo */
export async function saveScanForUser(db, config, req, out) {
  if (!db || !req.user) return;
  const p = (await db.query('SELECT save_scans FROM profiles WHERE user_id = $1', [req.user.id])).rows[0];
  if (p && p.save_scans === false) return;
  const R = out.read || {};
  await db.query('INSERT INTO scans (user_id, verdict, brand, strength, batch_no, expiry, summary) VALUES ($1,$2,$3,$4,$5,$6,$7)',
    [req.user.id, out.verdict, R.brand || null, R.strength || null, R.batch_no || null, R.expiry || null, JSON.stringify({ read: R, checks: out.checks, verified: out.verified, medicine: out.medicine ? { reg_no: out.medicine.reg_no, brand: out.medicine.brand } : null })]);
}

export function profileRoutes(db, config, med) {
  const r = Router();
  const key = () => config.encryptionKey;
  r.use(noDb(db), jsonOnly, (req, res, next) => (req.user ? next() : res.status(401).json({ error: 'login_required' })));

  async function getProfile(uid) {
    const p = (await db.query('SELECT display_name, city, language, birth_year, save_scans, health_enc, updated_at FROM profiles WHERE user_id = $1', [uid])).rows[0];
    if (!p) return null;
    const health = p.health_enc ? JSON.parse(decrypt(p.health_enc, 'health:' + uid, key())) : { allergies: [], conditions: [], notes: '' };
    return { name: p.display_name, city: p.city, language: p.language, birthYear: p.birth_year, saveScans: p.save_scans, health, updatedAt: p.updated_at };
  }

  r.get('/profile', async (req, res) => {
    const u = (await db.query('SELECT password_hash IS NOT NULL AS has_password, google_sub IS NOT NULL AS google, created_at FROM users WHERE id = $1', [req.user.id])).rows[0];
    res.json({ email: req.user.email, hasPassword: !!u?.has_password, google: !!u?.google, memberSince: u?.created_at || null, profile: await getProfile(req.user.id) });
  });

  r.put('/profile', async (req, res) => {
    const b = req.body || {};
    const lang = ['en', 'ur', 'rur'].includes(b.language) ? b.language : 'en';
    const by = b.birthYear === '' || b.birthYear == null ? null : Math.trunc(+b.birthYear);
    if (by !== null && !(by >= 1900 && by <= new Date().getFullYear())) return res.status(400).json({ error: 'bad_birth_year' });
    const health = { allergies: list(b.health?.allergies), conditions: list(b.health?.conditions), notes: s(b.health?.notes, 1000) };
    await db.query(`INSERT INTO profiles (user_id, display_name, city, language, birth_year, save_scans, health_enc, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7, now())
      ON CONFLICT (user_id) DO UPDATE SET display_name = $2, city = $3, language = $4, birth_year = $5, save_scans = $6, health_enc = $7, updated_at = now()`,
    [req.user.id, s(b.name, 80), s(b.city, 60), lang, by, b.saveScans !== false, encrypt(JSON.stringify(health), 'health:' + req.user.id, key())]);
    res.json({ profile: await getProfile(req.user.id) });
  });

  /* my medicines */
  const medRow = (m) => ({ id: Number(m.id), name: m.name, regNo: m.reg_no, strength: m.strength, notes: m.notes_enc ? decrypt(m.notes_enc, `med:${m.user_id}:${m.id}`, key()) : '', createdAt: m.created_at,
    alerts: med.alertsFor(m.name).map(({ k, ...a }) => a), verified: med.verifiedMedicine(`${m.name} ${m.strength || ''}`).on_verified_list });
  r.get('/medicines', async (req, res) => res.json((await db.query('SELECT * FROM saved_medicines WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id])).rows.map(medRow)));
  r.post('/medicines', async (req, res) => {
    const name = s(req.body?.name, 120); if (!name) return res.status(400).json({ error: 'no_name' });
    const n = (await db.query('SELECT count(*)::int AS n FROM saved_medicines WHERE user_id = $1', [req.user.id])).rows[0].n;
    if (n >= 100) return res.status(400).json({ error: 'too_many' });
    const row = (await db.query('INSERT INTO saved_medicines (user_id, name, reg_no, strength) VALUES ($1,$2,$3,$4) RETURNING *', [req.user.id, name, s(req.body?.regNo, 20) || null, s(req.body?.strength, 60) || null])).rows[0];
    const notes = s(req.body?.notes, 500);
    if (notes) { row.notes_enc = encrypt(notes, `med:${req.user.id}:${row.id}`, key()); await db.query('UPDATE saved_medicines SET notes_enc = $1 WHERE id = $2', [row.notes_enc, row.id]); }
    res.status(201).json(medRow(row));
  });
  r.delete('/medicines/:id', async (req, res) => {
    const x = await db.query('DELETE FROM saved_medicines WHERE id = $1 AND user_id = $2', [Number(req.params.id) || 0, req.user.id]);
    res.status(x.rowCount ? 200 : 404).json({ ok: !!x.rowCount });
  });

  /* scan history */
  r.get('/scans', async (req, res) => res.json((await db.query('SELECT id, verdict, brand, strength, batch_no, expiry, summary, created_at FROM scans WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100', [req.user.id])).rows
    .map((x) => { const R = x.summary?.read || {};
      return { id: Number(x.id), verdict: x.verdict, brand: x.brand, strength: x.strength, batch: x.batch_no, expiry: x.expiry, checks: x.summary?.checks || [], createdAt: x.created_at,
        details: { manufacturer: R.manufacturer || null, mfgDate: R.mfg_date || null, generic: R.generic || R.generic_salt || null, dosageForm: R.dosage_form || null,
          regNo: x.summary?.medicine?.reg_no || R.reg_no || null } }; })));
  r.delete('/scans/:id', async (req, res) => { const x = await db.query('DELETE FROM scans WHERE id = $1 AND user_id = $2', [Number(req.params.id) || 0, req.user.id]); res.status(x.rowCount ? 200 : 404).json({ ok: !!x.rowCount }); });
  r.delete('/scans', async (req, res) => { await db.query('DELETE FROM scans WHERE user_id = $1', [req.user.id]); res.json({ ok: true }); });

  /* download everything we hold about me */
  r.get('/export', async (req, res) => {
    const meds = (await db.query('SELECT * FROM saved_medicines WHERE user_id = $1 ORDER BY created_at', [req.user.id])).rows.map(medRow).map(({ alerts, verified, ...m }) => m);
    const scans = (await db.query('SELECT verdict, brand, strength, batch_no, expiry, summary, created_at FROM scans WHERE user_id = $1 ORDER BY created_at', [req.user.id])).rows;
    res.set('Content-Disposition', 'attachment; filename="dawaguard-my-data.json"');
    res.json({ exportedAt: new Date().toISOString(), email: req.user.email, profile: await getProfile(req.user.id), medicines: meds, scans });
  });

  /* delete account and every row that belongs to it (ON DELETE CASCADE) */
  r.delete('/', async (req, res) => {
    const u = (await db.query('SELECT email, password_hash FROM users WHERE id = $1', [req.user.id])).rows[0];
    // password accounts confirm with the password; Google-only accounts (no password) by typing their email
    const ok = u && (u.password_hash ? await bcrypt.compare(String(req.body?.password || ''), u.password_hash)
      : String(req.body?.confirmEmail || '').trim().toLowerCase() === u.email.toLowerCase());
    if (!ok) return res.status(401).json({ error: u?.password_hash ? 'bad_password' : 'bad_confirm' });
    await db.query('DELETE FROM users WHERE id = $1', [req.user.id]);
    res.clearCookie(COOKIE, { path: '/' });
    res.json({ ok: true });
  });
  return r;
}
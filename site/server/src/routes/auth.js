// Accounts: sign up first, then sign in.
//  - Google: POST /google {credential, mode: 'signup'|'signin'}  (Google has already verified the Gmail)
//  - Gmail + password: POST /register -> 6-digit code emailed -> POST /verify {email, code} creates the account
//    POST /resend sends a new code; POST /login signs in.
//  - Forgot password: POST /forgot {email} emails a 6-digit code -> POST /reset {email, code, password} sets the new
//    password, signs out every other device and signs in here.
// Passwords: bcrypt. Codes: only their sha256 is stored, 15 minutes, 5 tries. Sessions: random token in an
// httpOnly cookie, only its sha256 is stored.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { randomBytes, randomInt, createHash } from 'node:crypto';

export const COOKIE = 'dg_session';
const SESSION_DAYS = 30, CODE_MINUTES = 15, MAX_TRIES = 5, RESEND_SECONDS = 60;
const sha = (t) => createHash('sha256').update(t).digest('hex');
const DUMMY_HASH = bcrypt.hashSync('dawaguard-timing-guard', 12);   // used when the email is unknown
/* 8-200 characters with at least one letter and one number */
export const passwordOk = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 200 && /\p{L}/u.test(p) && /\d/.test(p);
export const isGmail = (e) => /^[a-z0-9.+_-]{1,64}@(gmail|googlemail)\.com$/i.test(String(e || ''));
const LANGS = ['en', 'ur', 'rur'];

/* only JSON bodies may change data: a cross-site HTML form cannot send JSON, so this blocks CSRF together with SameSite cookies */
export function jsonOnly(req, res, next) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')) return res.status(415).json({ error: 'json_required' });
  next();
}
export const noDb = (db) => (req, res, next) => (db ? next() : res.status(503).json({ error: 'accounts_off' }));

/* attaches req.user = { id, email } when a valid session cookie is present */
export function loadUser(db) {
  return async (req, res, next) => {
    req.user = null;
    const tok = req.cookies?.[COOKIE];
    if (!db || !tok || tok.length > 100) return next();
    try {
      const r = await db.query('SELECT u.id, u.email, p.display_name FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN profiles p ON p.user_id = u.id WHERE s.token_hash = $1 AND s.expires_at > now()', [sha(tok)]);
      req.user = r.rows[0] ? { id: Number(r.rows[0].id), email: r.rows[0].email, name: r.rows[0].display_name || '' } : null;
    } catch (e) { console.error('[auth]', e.message); }
    next();
  };
}

export function authRoutes(db, config, { strict = (req, res, next) => next(), mailer, verifyGoogle, verifyGoogleAccess } = {}) {
  const r = Router();
  r.use(noDb(db), jsonOnly);
  const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: !!config.production, path: '/', maxAge: SESSION_DAYS * 864e5 };
  const codeHash = (email, code) => sha(`${email}:${code}`);
  const findByEmail = async (email) => (await db.query('SELECT id, email, password_hash, google_sub FROM users WHERE lower(email) = $1', [email])).rows[0];

  async function startSession(res, userId) {
    const tok = randomBytes(32).toString('base64url');
    await db.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '30 days')", [sha(tok), userId]);
    await db.query('DELETE FROM sessions WHERE user_id = $1 AND expires_at < now()', [userId]);
    await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [userId]);
    res.cookie(COOKIE, tok, cookieOpts);
  }
  async function createUser({ email, passwordHash = null, googleSub = null, name = '', language = 'en' }) {
    const c = await db.connect();
    try {
      await c.query('BEGIN');
      const u = await c.query('INSERT INTO users (email, password_hash, google_sub, email_verified, last_login_at) VALUES ($1, $2, $3, true, now()) ON CONFLICT DO NOTHING RETURNING id',
        [email, passwordHash, googleSub]);
      if (!u.rows[0]) { await c.query('ROLLBACK'); return null; }
      await c.query('INSERT INTO profiles (user_id, display_name, language) VALUES ($1, $2, $3)', [u.rows[0].id, name.slice(0, 80), LANGS.includes(language) ? language : 'en']);
      await c.query('COMMIT');
      return Number(u.rows[0].id);
    } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
  }
  async function sendCode(email, lang) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await db.query(`UPDATE pending_signups SET code_hash = $2, attempts = 0, sent_at = now(), expires_at = now() + interval '${CODE_MINUTES} minutes' WHERE email_lower = $1`, [email, codeHash(email, code)]);
    await mailer.sendCode(email, code, lang);
  }
  const fail = (res, status, error) => res.status(status).json({ error });

  r.get('/me', (req, res) => res.json({ user: req.user }));

  /* --- Google: sign up or sign in --- */
  r.post('/google', strict, async (req, res) => {
    const mode = req.body?.mode === 'signin' ? 'signin' : 'signup';
    let g;
    // our own button sends an access token; Google's ready-made button / One Tap send an ID token (credential)
    try { g = req.body?.accessToken ? await verifyGoogleAccess(String(req.body.accessToken)) : await verifyGoogle(String(req.body?.credential || '')); }
    catch (e) { console.error('[google]', req.body?.accessToken ? '(button)' : '(id token)', e.message); return fail(res, e.authCode === 'google_off' ? 503 : 401, e.authCode || 'google_failed'); }
    const bySub = (await db.query('SELECT id FROM users WHERE google_sub = $1', [g.sub])).rows[0];
    const byEmail = bySub ? null : await findByEmail(g.email);
    if (mode === 'signup') {
      if (bySub || byEmail) return fail(res, 409, 'account_exists');
      const id = await createUser({ email: g.email, googleSub: g.sub, name: String(req.body?.name || g.name), language: req.body?.language });
      if (!id) return fail(res, 409, 'account_exists');
      await db.query('DELETE FROM pending_signups WHERE email_lower = $1', [g.email]);
      await startSession(res, id);
      // welcome email to the Gmail they signed up with; never holds up or breaks the sign-up
      mailer.sendWelcome?.(g.email, String(req.body?.name || g.name), LANGS.includes(req.body?.language) ? req.body.language : 'en')?.catch((e) => console.error('[mail] welcome:', e.message));
      return res.status(201).json({ user: { id, email: g.email } });
    }
    let id = bySub ? Number(bySub.id) : null;
    if (!id && byEmail) {   // a Gmail+password account: Google has proved it's the same Gmail, so link it
      await db.query('UPDATE users SET google_sub = $1, email_verified = true WHERE id = $2', [g.sub, byEmail.id]); id = Number(byEmail.id);
    }
    if (!id) return fail(res, 404, 'no_account');
    await startSession(res, id);
    res.json({ user: { id, email: g.email } });
  });

  /* --- Gmail + password: step 1, send a code --- */
  r.post('/register', strict, async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase(), password = String(req.body?.password || '');
    const name = String(req.body?.name || '').trim().slice(0, 80), lang = LANGS.includes(req.body?.language) ? req.body.language : 'en';
    if (!isGmail(email)) return fail(res, 400, 'not_gmail');
    if (!passwordOk(password)) return fail(res, 400, 'weak_password');
    if (req.body?.confirm !== undefined && String(req.body.confirm) !== password) return fail(res, 400, 'password_mismatch');
    if (await findByEmail(email)) return fail(res, 409, 'account_exists');
    const prev = (await db.query('SELECT sent_at FROM pending_signups WHERE email_lower = $1', [email])).rows[0];
    if (prev && Date.now() - new Date(prev.sent_at).getTime() < RESEND_SECONDS * 1000) return fail(res, 429, 'wait_resend');
    await db.query(`INSERT INTO pending_signups (email_lower, name, language, password_hash, code_hash, expires_at) VALUES ($1, $2, $3, $4, '', now())
      ON CONFLICT (email_lower) DO UPDATE SET name = $2, language = $3, password_hash = $4`, [email, name, lang, await bcrypt.hash(password, 12)]);
    try { await sendCode(email, lang); } catch (e) { console.error('[mail]', e.message); return fail(res, 503, e.authCode || 'email_failed'); }
    res.status(202).json({ status: 'code_sent', email, minutes: CODE_MINUTES });
  });

  /* --- step 1b, send a new code --- */
  r.post('/resend', strict, async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const p = (await db.query('SELECT language, sent_at FROM pending_signups WHERE email_lower = $1', [email])).rows[0];
    if (!p) return fail(res, 404, 'no_pending');
    if (Date.now() - new Date(p.sent_at).getTime() < RESEND_SECONDS * 1000) return fail(res, 429, 'wait_resend');
    try { await sendCode(email, p.language); } catch (e) { console.error('[mail]', e.message); return fail(res, 503, e.authCode || 'email_failed'); }
    res.status(202).json({ status: 'code_sent', email, minutes: CODE_MINUTES });
  });

  /* --- step 2, the code creates the account and signs in --- */
  r.post('/verify', strict, async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase(), code = String(req.body?.code || '').replace(/\D/g, '');
    const p = (await db.query('SELECT *, expires_at < now() AS expired FROM pending_signups WHERE email_lower = $1', [email])).rows[0];
    if (!p) return fail(res, 404, 'no_pending');
    if (p.expired) return fail(res, 410, 'code_expired');
    if (p.attempts >= MAX_TRIES) return fail(res, 429, 'too_many_tries');
    if (code.length !== 6 || codeHash(email, code) !== p.code_hash) {
      await db.query('UPDATE pending_signups SET attempts = attempts + 1 WHERE email_lower = $1', [email]);
      return res.status(400).json({ error: 'bad_code', triesLeft: Math.max(0, MAX_TRIES - p.attempts - 1) });
    }
    const id = await createUser({ email, passwordHash: p.password_hash, name: p.name, language: p.language });
    await db.query('DELETE FROM pending_signups WHERE email_lower = $1', [email]);
    if (!id) return fail(res, 409, 'account_exists');
    await startSession(res, id);
    res.status(201).json({ user: { id, email } });
  });

  /* --- sign in with Gmail + password --- */
  r.post('/login', strict, async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase(), password = String(req.body?.password || '');
    const u = await findByEmail(email);
    if (u && !u.password_hash) return fail(res, 400, 'use_google');            // account made with Google: no password
    const ok = await bcrypt.compare(password, u?.password_hash || DUMMY_HASH);  // same work for unknown emails
    if (!u) {
      const pending = (await db.query('SELECT 1 FROM pending_signups WHERE email_lower = $1', [email])).rows[0];
      return fail(res, pending ? 403 : 401, pending ? 'not_verified' : 'bad_login');
    }
    if (!ok) return fail(res, 401, 'bad_login');
    await startSession(res, u.id);
    res.json({ user: { id: Number(u.id), email: u.email } });
  });

  /* --- forgot password: step 1, email a code. Same answer whether or not the Gmail has an account,
         so this can't be used to find out who has one. --- */
  r.post('/forgot', strict, async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase(), lang = LANGS.includes(req.body?.language) ? req.body.language : 'en';
    if (!isGmail(email)) return fail(res, 400, 'not_gmail');
    const answer = () => res.status(202).json({ status: 'code_sent', email, minutes: CODE_MINUTES });
    const u = await findByEmail(email);
    if (!u) return answer();
    const prev = (await db.query('SELECT sent_at FROM password_resets WHERE user_id = $1', [u.id])).rows[0];
    if (prev && Date.now() - new Date(prev.sent_at).getTime() < RESEND_SECONDS * 1000) return fail(res, 429, 'wait_resend');
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await db.query(`INSERT INTO password_resets (user_id, code_hash, attempts, sent_at, expires_at) VALUES ($1, $2, 0, now(), now() + interval '${CODE_MINUTES} minutes')
      ON CONFLICT (user_id) DO UPDATE SET code_hash = $2, attempts = 0, sent_at = now(), expires_at = now() + interval '${CODE_MINUTES} minutes'`, [u.id, codeHash('reset:' + email, code)]);
    try { await (mailer.sendResetCode || mailer.sendCode)(email, code, lang); }
    catch (e) { console.error('[mail]', e.message); await db.query('DELETE FROM password_resets WHERE user_id = $1', [u.id]); return fail(res, 503, e.authCode || 'email_failed'); }
    answer();
  });

  /* --- forgot password: step 2, the code sets a new password --- */
  r.post('/reset', strict, async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase(), code = String(req.body?.code || '').replace(/\D/g, ''), password = String(req.body?.password || '');
    if (!passwordOk(password)) return fail(res, 400, 'weak_password');
    if (req.body?.confirm !== undefined && String(req.body.confirm) !== password) return fail(res, 400, 'password_mismatch');
    const u = await findByEmail(email);
    const p = u && (await db.query('SELECT *, expires_at < now() AS expired FROM password_resets WHERE user_id = $1', [u.id])).rows[0];
    if (!p) return fail(res, 404, 'no_pending');
    if (p.expired) return fail(res, 410, 'code_expired');
    if (p.attempts >= MAX_TRIES) return fail(res, 429, 'too_many_tries');
    if (code.length !== 6 || codeHash('reset:' + email, code) !== p.code_hash) {
      await db.query('UPDATE password_resets SET attempts = attempts + 1 WHERE user_id = $1', [u.id]);
      return res.status(400).json({ error: 'bad_code', triesLeft: Math.max(0, MAX_TRIES - p.attempts - 1) });
    }
    await db.query('UPDATE users SET password_hash = $1, email_verified = true WHERE id = $2', [await bcrypt.hash(password, 12), u.id]);
    await db.query('DELETE FROM password_resets WHERE user_id = $1', [u.id]);
    await db.query('DELETE FROM sessions WHERE user_id = $1', [u.id]);   // anyone signed in with the old password is signed out
    await startSession(res, u.id);
    res.json({ user: { id: Number(u.id), email: u.email } });
  });

  r.post('/logout', async (req, res) => {
    const tok = req.cookies?.[COOKIE];
    if (tok) await db.query('DELETE FROM sessions WHERE token_hash = $1', [sha(tok)]);
    res.clearCookie(COOKIE, { ...cookieOpts, maxAge: undefined });
    res.json({ ok: true });
  });
  return r;
}
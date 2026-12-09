// Verifies a "Sign in with Google" ID token (a signed JWT) without extra libraries:
// checks Google's RS256 signature against Google's published keys, the audience (our client ID),
// the issuer, the expiry and that Google has verified the email.
import { createPublicKey, createVerify } from 'node:crypto';

const CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const b64 = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

export function createGoogleVerifier({ clientId, fetch = globalThis.fetch, now = () => Date.now() } = {}) {
  let keys = null, until = 0;
  async function getKeys(force) {
    if (keys && !force && until > now()) return keys;
    const r = await fetch(CERTS);
    if (!r.ok) throw Object.assign(new Error('Google keys unavailable'), { authCode: 'google_failed' });
    const maxAge = +((r.headers?.get?.('cache-control') || '').match(/max-age=(\d+)/)?.[1] || 3600);
    keys = Object.fromEntries((await r.json()).keys.map((k) => [k.kid, createPublicKey({ key: k, format: 'jwk' })]));
    until = now() + maxAge * 1000; return keys;
  }
  const bad = (why) => Object.assign(new Error('Invalid Google token: ' + why), { authCode: 'google_failed' });

  return async function verify(token) {
    if (!clientId) throw Object.assign(new Error('GOOGLE_CLIENT_ID not set'), { authCode: 'google_off' });
    const parts = String(token || '').split('.');
    if (parts.length !== 3) throw bad('format');
    let head, body; try { head = JSON.parse(b64(parts[0])); body = JSON.parse(b64(parts[1])); } catch { throw bad('json'); }
    if (head.alg !== 'RS256') throw bad('alg');
    let key = (await getKeys())[head.kid];
    if (!key) key = (await getKeys(true))[head.kid];          // Google rotates keys: refresh once
    if (!key) throw bad('unknown key');
    const ok = createVerify('RSA-SHA256').update(parts[0] + '.' + parts[1]).verify(key, b64(parts[2]));
    if (!ok) throw bad('signature');
    const t = now() / 1000;
    if (body.aud !== clientId) throw bad('audience');
    if (!ISSUERS.has(body.iss)) throw bad('issuer');
    if (!(body.exp > t - 60)) throw bad('expired');
    if (body.iat && body.iat > t + 300) throw bad('issued in the future');
    if (!body.email || body.email_verified !== true && body.email_verified !== 'true') throw bad('email not verified');
    return { sub: String(body.sub), email: String(body.email).toLowerCase(), name: String(body.name || ''), picture: body.picture || '' };
  };
}

/* Our own "Sign up with Google" button uses Google's token popup and sends us a short-lived access token.
   Check with Google that the token was issued to OUR client ID (so a token made for another app can't be
   replayed here), that it hasn't expired, then read the account's verified Gmail. */
export function createGoogleAccessVerifier({ clientId, fetch = globalThis.fetch } = {}) {
  const bad = (why) => Object.assign(new Error('Invalid Google access token: ' + why), { authCode: 'google_failed' });
  return async function verifyAccess(accessToken) {
    if (!clientId) throw Object.assign(new Error('GOOGLE_CLIENT_ID not set'), { authCode: 'google_off' });
    const tok = String(accessToken || '');
    if (!/^[\w.\-~+/]{20,4096}=*$/.test(tok)) throw bad('format');
    const info = await fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(tok));
    if (!info.ok) throw bad('rejected by Google');
    const ti = await info.json();
    if (ti.aud !== clientId && ti.azp !== clientId) throw bad('audience');
    if (!(+ti.expires_in > 0)) throw bad('expired');
    if (!String(ti.scope || '').split(' ').some((x) => x === 'email' || x.endsWith('/userinfo.email'))) throw bad('no email scope');
    const ui = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + tok } });
    if (!ui.ok) throw bad('userinfo failed');
    const u = await ui.json();
    if (!u.sub || (ti.sub && ti.sub !== u.sub)) throw bad('account mismatch');
    if (!u.email || (u.email_verified !== true && u.email_verified !== 'true')) throw bad('email not verified');
    return { sub: String(u.sub), email: String(u.email).toLowerCase(), name: String(u.name || ''), picture: u.picture || '' };
  };
}
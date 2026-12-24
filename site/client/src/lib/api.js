// Calls to the DawaGuard server. Errors come back as { error: code } with an HTTP status.
export class ApiError extends Error {
  constructor(code, status, data) { super(code); this.code = code; this.status = status; this.data = data; }
}

export async function api(path, { method = 'GET', body, signal } = {}) {
  let r;
  try {
    r = await fetch('/api' + path, { method, signal, credentials: 'same-origin',
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch (e) { if (e?.name === 'AbortError') throw e; throw new ApiError('network', 0); }
  let data = null; try { data = await r.json(); } catch { /* empty body */ }
  // signed out (or the session ran out): tell the app so it shows the sign-in page
  if (r.status === 401 && data?.error === 'login_required') window.dispatchEvent(new Event('dg:signed-out'));
  if (!r.ok) throw new ApiError(data?.error || 'server_error', r.status, data);
  return data;
}

/* POST and read a reply that arrives as JSON lines (the AI chat streams its answer this way) */
export async function apiStream(path, body, onEvent, { signal } = {}) {
  let r;
  try { r = await fetch('/api' + path, { method: 'POST', signal, credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
  catch (e) { if (e?.name === 'AbortError') throw e; throw new ApiError('network', 0); }
  if (!r.ok || !r.body) {
    let data = null; try { data = await r.json(); } catch { /* empty */ }
    if (r.status === 401 && data?.error === 'login_required') window.dispatchEvent(new Event('dg:signed-out'));
    throw new ApiError(data?.error || 'server_error', r.status, data);
  }
  const reader = r.body.getReader(), dec = new TextDecoder(); let buf = '';
  const line = (l) => { if (l.trim()) { try { onEvent(JSON.parse(l)); } catch { /* ignore a broken line */ } } };
  try {
    for (;;) { const { done, value } = await reader.read(); if (done) break; buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i)); buf = buf.slice(i + 1); } }
  } catch (e) { if (e?.name === 'AbortError') throw e; throw new ApiError('network', 0); }
  line(buf);
}

/* error code -> interface text key */
export const errKey = (e) => ({ network: 'errNetwork', rate_limited: 'aiBusy', test_mode: 'testMode', accounts_off: 'accountsOff', bad_login: 'badLogin', email_taken: 'emailTaken',
  weak_password: 'weakPassword', bad_email: 'badEmail', bad_password: 'badPassword', timeout: 'aiFail', unavailable: 'aiFail', auth: 'aiFail', bad_output: 'aiFail',
  not_gmail: 'notGmail', account_exists: 'accountExists', no_account: 'noAccount', use_google: 'useGoogle', bad_code: 'badCode', code_expired: 'codeExpired',
  too_many_tries: 'tooManyTries', wait_resend: 'waitResend', email_failed: 'emailFailed', email_off: 'emailFailed', google_failed: 'googleFailed', google_off: 'googleOff',
  not_verified: 'notVerified', password_mismatch: 'pwNoMatch', no_pending: 'codeExpired', bad_confirm: 'badConfirm' }[e?.code] || 'errGeneric');

/* photos are shrunk to at most 1600 px (JPEG) before upload: faster, cheaper to read, nothing stored */
export async function shrinkImage(source, max = 1600, quality = 0.85) {
  const bmp = source instanceof Blob ? await createImageBitmap(source) : source;
  const w = bmp.videoWidth || bmp.width, h = bmp.videoHeight || bmp.height;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}

export const rs = (n) => 'Rs ' + Number(n).toLocaleString('en-PK', { maximumFractionDigits: 2 });
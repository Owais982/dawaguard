// Log in / create account, and the profile page (profile, health details, my medicines, scan history, my data).
import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { api, errKey } from '../lib/api.js';
import { PageHead, Spinner } from '../components/ui.jsx';
import GoogleButton, { GoogleButtonOff } from '../components/GoogleButton.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

/* same rules as the server: 8+ characters, a letter and a number */
export const pwRules = (p) => ({ len: p.length >= 8, letter: /\p{L}/u.test(p), number: /\d/.test(p) });

export function AccountPage({ gate = false }) {
  const { t, lang, user, setUser, config } = useApp();
  const nav = useNavigate();
  const [mode, setMode] = useState('signup');          // signup | signin
  const [step, setStep] = useState('form');            // form | code
  const [email, setEmail] = useState('');
  const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);                 // seconds until "send a new code" is allowed
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [tried, setTried] = useState(false);
  useEffect(() => { if (wait <= 0) return; const id = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(id); }, [wait]);
  if (user) return <Navigate to="/profile" replace />;

  const show = (e) => setErr(e?.code === 'bad_code' ? t('badCode', { n: e.data?.triesLeft ?? 0 }) : t(errKey(e)));
  const done = (out) => { setUser(out.user); nav(gate ? (window.location.pathname === '/account' ? '/' : window.location.pathname + window.location.search) : '/', { replace: true }); };
  const switchMode = (m) => { setMode(m); setStep('form'); setErr(''); setInfo(''); setPw(''); setPw2(''); setTried(false); };
  const rules = pwRules(pw), pwValid = rules.len && rules.letter && rules.number, same = pw2.length > 0 && pw === pw2;
  async function run(fn) { setBusy(true); setErr(''); setInfo(''); try { await fn(); } catch (e) { show(e); } finally { setBusy(false); } }

  const google = (cred) => run(async () => {
    try { done(await api('/auth/google', { method: 'POST', body: { ...cred, mode, language: lang } })); }
    catch (e) { if (e.code === 'account_exists') setMode('signin'); if (e.code === 'no_account') setMode('signup'); throw e; }
  });
  const submit = (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget));
    if (mode === 'signup') { setTried(true); if (!pwValid) return setErr(t('weakPassword')); if (!same) return setErr(t('pwNoMatch')); }
    run(async () => {
      if (mode === 'signin') {
        try { done(await api('/auth/login', { method: 'POST', body: f })); }
        catch (e2) { if (e2.code === 'not_verified') { setEmail(String(f.email).trim().toLowerCase()); setStep('code'); } throw e2; }
        return;
      }
      try { const out = await api('/auth/register', { method: 'POST', body: { ...f, language: lang } }); setEmail(out.email); setStep('code'); setWait(60); }
      catch (e2) { if (e2.code === 'account_exists') setMode('signin'); if (e2.code === 'wait_resend') { setEmail(String(f.email).trim().toLowerCase()); setStep('code'); } throw e2; }
    }); };
  const verify = (e) => { e.preventDefault(); const code = new FormData(e.currentTarget).get('code');
    run(async () => done(await api('/auth/verify', { method: 'POST', body: { email, code } }))); };
  const resend = () => run(async () => { await api('/auth/resend', { method: 'POST', body: { email } }); setWait(60); setInfo(t('codeNewSent')); });

  return (
    <div className="mx-auto max-w-md">
      {gate && <div className="mb-6 flex items-center gap-3"><img src="/favicon.svg" alt="" className="size-12" /><div><div className="text-2xl font-extrabold text-plum-dark">DawaGuard</div><div className="text-sm muted">{t('heroSub')}</div></div></div>}
      <PageHead bg="/bg/account.jpg" title={mode === 'signup' ? t('signupTab') : t('signinTab')} sub={t('signupWhy')} />
      {!config.accounts && <p className="alert alert-warn mb-4">{t('accountsOff')}</p>}
      <div className="card grid gap-4">
        {step === 'form' && (
          <>
            <div className="grid grid-cols-2 rounded-xl border border-line bg-plum-50 p-1" role="tablist">
              {['signup', 'signin'].map((m) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
                className={`rounded-lg py-2 text-sm font-bold ${mode === m ? 'bg-white text-rose shadow-sm' : 'text-plum'}`}>{t(m === 'signup' ? 'signupTab' : 'signinTab')}</button>)}
            </div>
            {config.googleClientId ? <GoogleButton clientId={config.googleClientId} mode={mode} t={t} onCredential={google} onError={(k) => setErr(t(k || 'googleFailed'))} />
              : <GoogleButtonOff mode={mode} t={t} />}
            <div className="flex items-center gap-3 text-xs muted"><span className="h-px flex-1 bg-line" />{t('orGmail')}<span className="h-px flex-1 bg-line" /></div>
            <form className="grid gap-4" onSubmit={submit}>
              {mode === 'signup' && <div><label htmlFor="name" className="label">{t('yourName')}</label><input id="name" name="name" className="input" autoComplete="name" maxLength={80} /></div>}
              <div><label htmlFor="email" className="label">{t('gmailLbl')}</label><input id="email" name="email" type="email" required className="input" autoComplete="email" dir="ltr" placeholder={t('gmailPh')} defaultValue={email} /></div>
              <div><label htmlFor="password" className="label">{t('password')}</label>
                <PasswordInput id="password" name="password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); }} t={t} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  invalid={mode === 'signup' && tried && !pwValid} describedBy={mode === 'signup' ? 'pw-rules' : undefined} /></div>
              {mode === 'signup' && (
                <>
                  <div><label htmlFor="confirm" className="label">{t('confirmPassword')}</label>
                    <PasswordInput id="confirm" name="confirm" value={pw2} onChange={(e) => { setPw2(e.target.value); setErr(''); }} t={t} autoComplete="new-password" invalid={(tried || pw2.length >= pw.length) && pw2.length > 0 && !same} describedBy="pw-rules" /></div>
                  <ul id="pw-rules" className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm" aria-live="polite">
                    {[[rules.len, 'pwRule8'], [rules.letter, 'pwRuleLetter'], [rules.number, 'pwRuleNumber'], [same, 'pwRuleMatch']].map(([on, k]) => (
                      <li key={k} className={`flex items-center gap-1.5 ${on ? 'text-ok font-semibold' : tried ? 'text-bad' : 'text-muted'}`}><span aria-hidden="true">{on ? '✓' : '○'}</span>{t(k)}<span className="sr-only">{on ? ' ✓' : ''}</span></li>))}
                  </ul>
                </>
              )}
              {err && <p className="alert alert-bad" role="alert">{err}</p>}
              <button className="btn" disabled={busy}>{busy ? t('loading') : mode === 'signup' ? t('signupTab') : t('signinTab')}</button>
            </form>
            <p className="text-sm text-center">{mode === 'signin' ? t('noAcc') : t('haveAcc')}{' '}
              <button type="button" className="font-semibold text-rose underline" onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}>{mode === 'signin' ? t('signupTab') : t('signinTab')}</button></p>
          </>
        )}
        {step === 'code' && (
          <form className="grid gap-4" onSubmit={verify}>
            <h2 className="h2 mb-0">📩 {t('codeTitle')}</h2>
            <p>{t('codeSent', { email })}</p>
            {config.emailCodes === 'console' && <p className="alert alert-info text-xs">{t('codeDev')}</p>}
            <div><label htmlFor="code" className="label">{t('codeLbl')}</label>
              <input id="code" name="code" required className="input num text-center text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={7} pattern="[0-9 ]{6,7}" dir="ltr" autoFocus /></div>
            {err && <p className="alert alert-bad" role="alert">{err}</p>}
            {info && <p className="alert alert-ok" role="status">{info}</p>}
            <button className="btn" disabled={busy}>{busy ? t('loading') : t('verifyBtn')}</button>
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <button type="button" className="font-semibold text-rose underline disabled:text-muted disabled:no-underline" disabled={wait > 0 || busy} onClick={resend}>{wait > 0 ? t('resendIn', { s: wait }) : t('resend')}</button>
              <button type="button" className="text-muted underline" onClick={() => { setStep('form'); setErr(''); setInfo(''); }}>{t('changeEmail')}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const VLOOK = { VERIFIED: 'chip-ok', NO_WARNINGS: 'chip-ok', CAUTION: 'chip-warn', EXPIRED: 'chip-bad', DO_NOT_USE: 'chip-bad' };
const VWORD = { VERIFIED: 'vVERIFIED', NO_WARNINGS: 'vREGISTERED', CAUTION: 'vCAUTION', EXPIRED: 'vEXPIRED', DO_NOT_USE: 'vDO_NOT_USE' };

export function ProfilePage() {
  const { t, user, setUser, setLang } = useApp();
  const nav = useNavigate();
  const [p, setP] = useState(null); const [hasPw, setHasPw] = useState(true); const [meds, setMeds] = useState([]); const [scans, setScans] = useState([]);
  const [msg, setMsg] = useState(''); const [delErr, setDelErr] = useState('');
  useEffect(() => { if (!user) return;
    api('/me/profile').then((d) => { setP(d.profile); setHasPw(d.hasPassword); }).catch(() => {}); api('/me/medicines').then(setMeds).catch(() => {}); api('/me/scans').then(setScans).catch(() => {}); }, [user]);
  if (user === undefined) return <Spinner label={''} />;
  if (!user) return <Navigate to="/account" replace />;
  if (!p) return <Spinner label={t('loading')} />;

  async function saveProfile(e) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const body = { name: f.get('name'), city: f.get('city'), language: f.get('language'), birthYear: f.get('birthYear'), saveScans: f.get('saveScans') === 'on',
      health: { allergies: f.get('allergies'), conditions: f.get('conditions'), notes: f.get('notes') } };
    try { const d = await api('/me/profile', { method: 'PUT', body }); setP(d.profile); setLang(d.profile.language); setMsg('saved'); setTimeout(() => setMsg(''), 2500); }
    catch (e2) { setMsg(errKey(e2)); }
  }
  async function addMed(e) {
    e.preventDefault(); const form = e.currentTarget; const f = Object.fromEntries(new FormData(form));
    try { const m = await api('/me/medicines', { method: 'POST', body: f }); setMeds([m, ...meds]); form.reset(); } catch { /* ignore */ }
  }
  async function logout() { await api('/auth/logout', { method: 'POST', body: {} }).catch(() => {}); setUser(null); nav('/'); }
  async function del(e) {
    e.preventDefault(); setDelErr('');
    const v = new FormData(e.currentTarget).get('confirm');
    try { await api('/me', { method: 'DELETE', body: hasPw ? { password: v } : { confirmEmail: v } }); setUser(null); nav('/'); }
    catch (e2) { setDelErr(errKey(e2)); }
  }
  return (
    <>
      <PageHead bg="/bg/account.jpg" title={t('profileTitle')} sub={user.email}><button className="btn-ghost mt-3" onClick={logout}>{t('logout')}</button></PageHead>
      <div className="grid gap-5 lg:grid-cols-2">
        <form className="card grid gap-4 content-start" onSubmit={saveProfile}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="pn">{t('yourName')}</label><input id="pn" name="name" className="input" defaultValue={p.name} maxLength={80} /></div>
            <div><label className="label" htmlFor="pc">{t('city')}</label><input id="pc" name="city" className="input" defaultValue={p.city} maxLength={60} /></div>
            <div><label className="label" htmlFor="pl">{t('language')}</label><select id="pl" name="language" className="input" defaultValue={p.language}><option value="en">English</option><option value="ur">اردو</option><option value="rur">Roman Urdu</option></select></div>
            <div><label className="label" htmlFor="pb">{t('birthYear')}</label><input id="pb" name="birthYear" className="input num" inputMode="numeric" defaultValue={p.birthYear ?? ''} maxLength={4} /></div>
          </div>
          <fieldset className="rounded-xl border border-line p-4">
            <legend className="px-1 font-bold text-plum-dark">{t('healthTitle')}</legend><p className="text-xs muted mb-3">🔒 {t('healthPrivate')}</p>
            <label className="label" htmlFor="ha">{t('allergies')}</label><input id="ha" name="allergies" className="input" defaultValue={p.health.allergies.join(', ')} placeholder={t('listHint')} />
            <label className="label mt-3" htmlFor="hc">{t('conditions')}</label><input id="hc" name="conditions" className="input" defaultValue={p.health.conditions.join(', ')} placeholder={t('listHint')} />
            <label className="label mt-3" htmlFor="hn">{t('notes')}</label><textarea id="hn" name="notes" className="input min-h-20 py-2" defaultValue={p.health.notes} maxLength={1000} />
          </fieldset>
          <label className="flex items-center gap-2"><input type="checkbox" name="saveScans" defaultChecked={p.saveScans} className="size-5 accent-rose" />{t('saveScans')}</label>
          <div className="flex items-center gap-3"><button className="btn">{t('save')}</button>{msg && <span className={msg === 'saved' ? 'text-ok font-semibold' : 'text-bad'} role="status">{msg === 'saved' ? '✓ ' + t('saved') : t(msg)}</span>}</div>
        </form>

        <div className="grid gap-5 content-start">
          <div className="card">
            <h2 className="h2">{t('myMeds')}</h2>
            <form className="grid gap-2 sm:grid-cols-[1fr_110px]" onSubmit={addMed}>
              <input aria-label={t('medName')} name="name" required className="input" placeholder={t('medName')} maxLength={120} />
              <input aria-label={t('medStrength')} name="strength" className="input" placeholder={t('medStrength')} maxLength={60} />
              <input aria-label={t('medNotes')} name="notes" className="input sm:col-span-2" placeholder={t('medNotes')} maxLength={500} />
              <button className="btn sm:col-span-2">{t('addMed')}</button>
            </form>
            {meds.length ? <ul className="mt-4 divide-y divide-line">{meds.map((m) => (
              <li key={m.id} className="flex items-start gap-3 py-3">
                <div className="flex-1"><b>{m.name}</b> {m.strength && <span className="muted">{m.strength}</span>}
                  <div className="mt-1 flex flex-wrap gap-1">{m.verified && <span className="chip chip-ok">✓ {t('verifiedChip')}</span>}{m.alerts.length > 0 && <span className="chip chip-bad">⚠ {t('onAlert')}: {m.alerts.map((a) => a.batch || t('allBatches')).join(', ')}</span>}</div>
                  {m.notes && <p className="mt-1 text-sm muted">{m.notes}</p>}</div>
                <button className="text-sm text-rose underline" onClick={async () => { await api('/me/medicines/' + m.id, { method: 'DELETE', body: {} }); setMeds(meds.filter((x) => x.id !== m.id)); }}>{t('remove')}</button>
              </li>))}</ul> : <p className="mt-4 muted">{t('noMeds')}</p>}
          </div>
          <div className="card">
            <div className="flex items-center justify-between"><h2 className="h2 mb-0">{t('history')}</h2>
              {scans.length > 0 && <button className="text-sm text-rose underline" onClick={async () => { await api('/me/scans', { method: 'DELETE', body: {} }); setScans([]); }}>{t('clearHistory')}</button>}</div>
            {scans.length ? <ul className="mt-3 divide-y divide-line">{scans.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2 py-2.5"><span className={`chip ${VLOOK[s.verdict] || ''}`}>{t(VWORD[s.verdict] || 'vCAUTION')}</span>
                <b>{s.brand || '—'}</b> <span className="muted">{s.strength}</span>{s.batch && <span className="text-sm num">#{s.batch}</span>}
                <span className="ms-auto text-xs muted num">{new Date(s.createdAt).toLocaleDateString('en-GB')}</span></li>))}</ul> : <p className="mt-3 muted">{t('noHistory')}</p>}
          </div>
          <div className="card">
            <a className="btn-ghost" href="/api/me/export">{t('exportData')}</a>
            <details className="mt-4"><summary className="cursor-pointer font-semibold text-bad">{t('deleteAcc')}</summary>
              <form className="mt-3 grid gap-2" onSubmit={del}><p className="text-sm">{t('deleteText')}</p>
                {hasPw ? <input aria-label={t('password')} name="confirm" type="password" required className="input" autoComplete="current-password" dir="ltr" />
                  : <input aria-label={t('confirmEmailLbl')} placeholder={t('confirmEmailLbl')} name="confirm" type="email" required className="input" dir="ltr" />}
                {delErr && <p className="text-sm text-bad" role="alert">{t(delErr)}</p>}
                <button className="btn bg-bad hover:bg-bad/90">{t('deleteBtn')}</button></form></details>
          </div>
        </div>
      </div>
    </>
  );
}
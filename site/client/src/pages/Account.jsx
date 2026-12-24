// Log in / create account, and the profile page (profile, health details, my medicines, scan history, my data).
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { api, errKey } from '../lib/api.js';
import { PageHead, Spinner } from '../components/ui.jsx';
import GoogleButton, { GoogleButtonOff } from '../components/GoogleButton.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import ResetPassword from '../components/ResetPassword.jsx';
import { Logo } from '../components/art.jsx';
import { IconScan, IconChat, IconPin, IconTag, IconAlert, IconX, IconEdit, IconHeart, IconBookmark, IconFlag, IconLock, IconLogout, IconGlobe, IconChevron, IconHistory } from '../components/icons.jsx';

/* same rules as the server: 8+ characters, a letter and a number */
export const pwRules = (p) => ({ len: p.length >= 8, letter: /\p{L}/u.test(p), number: /\d/.test(p) });

export function AccountPage({ gate = false, modal = false, start = 'signup', next = null }) {
  const { t, lang, user, setUser, config } = useApp();
  const nav = useNavigate();
  const [mode, setMode] = useState(start);             // signup | signin
  const [step, setStep] = useState('form');            // form | code | forgot
  const [email, setEmail] = useState('');
  const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);                 // seconds until "send a new code" is allowed
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [tried, setTried] = useState(false);
  useEffect(() => { if (wait <= 0) return; const id = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(id); }, [wait]);
  if (user) return <Navigate to="/profile" replace />;

  const show = (e) => setErr(e?.code === 'bad_code' ? t('badCode', { n: e.data?.triesLeft ?? 0 }) : t(errKey(e)));
  const done = (out) => { setUser(out.user); nav(next ? next : gate ? (window.location.pathname === '/account' ? '/' : window.location.pathname + window.location.search) : '/', { replace: true }); };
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
      {modal ? <h2 id="auth-title" className="mb-4 flex items-center gap-2.5 text-2xl font-extrabold text-ink"><Logo className="h-9 w-auto shrink-0" />{step === 'forgot' ? t('resetTitle') : mode === 'signup' ? t('signupTab') : t('signinTab')}</h2> : <>
      {gate && <div className="mb-6 flex items-center gap-3"><Logo className="h-14 w-auto shrink-0" /><div className="min-w-0"><div className="text-2xl font-extrabold text-ink">DawaGuard</div><div className="text-sm text-slate-600">{t('heroSub')}</div></div></div>}
      <PageHead bg="/bg/account.jpg" title={step === 'forgot' ? t('resetTitle') : mode === 'signup' ? t('signupTab') : t('signinTab')} sub={t('signupWhy')} /></>}
      {!config.accounts && <p className="alert alert-warn mb-4">{t('accountsOff')}</p>}
      <div className={modal ? 'grid gap-4' : 'card grid gap-4'}>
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
                  invalid={mode === 'signup' && tried && !pwValid} describedBy={mode === 'signup' ? 'pw-rules' : undefined} />
                {mode === 'signin' && <button type="button" className="mt-2 text-sm font-semibold text-rose hover:underline" onClick={() => { setEmail(document.getElementById('email')?.value || email); setErr(''); setStep('forgot'); }}>{t('forgotPw')}</button>}</div>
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
        {step === 'forgot' && (
          <><h2 className="h2 mb-0">🔑 {t('resetTitle')}</h2>
            <ResetPassword email={email} onDone={done} onCancel={() => { setStep('form'); setErr(''); }} cancelLabel={t('backToSignin')} /></>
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

const VLOOK = { VERIFIED: 'chip-ok', NO_WARNINGS: 'chip-ok', REGISTERED: 'chip-ok', CAUTION: 'chip-warn', EXPIRED: 'chip-bad', DO_NOT_USE: 'chip-bad' };
const VWORD = { VERIFIED: 'vVERIFIED', NO_WARNINGS: 'vREGISTERED', REGISTERED: 'vREGISTERED', CAUTION: 'vCAUTION', EXPIRED: 'vEXPIRED', DO_NOT_USE: 'vDO_NOT_USE' };
// short words for the recent-scans list
const SHORT = { VERIFIED: 'chipSafe', NO_WARNINGS: 'chipSafe', REGISTERED: 'chipSafe', CAUTION: 'chipCheck', EXPIRED: 'chipExpired', DO_NOT_USE: 'chipUnsafe' };
const SAFE = new Set(['VERIFIED', 'NO_WARNINGS', 'REGISTERED']);
const UNSAFE = new Set(['DO_NOT_USE', 'EXPIRED']);
// DRAP asks the public to report suspected batches by email
const REPORT_MAIL = 'mailto:gsms@dra.gov.pk?subject=' + encodeURIComponent('Suspected fake medicine report');
const LANGS = [['en', 'English'], ['ur', 'اردو'], ['rur', 'Roman Urdu']];

function initials(name) {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] || '?') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}

/* ring showing the share of safe scans */
function SafeRing({ pct, label }) {
  const r = 52, c = 2 * Math.PI * r, off = pct == null ? c : c * (1 - pct / 100);
  return (
    <div className="relative grid size-36 shrink-0 place-items-center">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(255 255 255 / .2)" strokeWidth="11" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="#34D399" strokeWidth="11" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} style={{ transition: 'stroke-dashoffset .8s' }} />
      </svg>
      <div className="text-center"><div className="text-3xl font-extrabold num">{pct == null ? '—' : pct + '%'}</div><div className="text-xs text-white/80">{label}</div></div>
    </div>
  );
}

function Stat({ label, value, tone = '' }) {
  return <div className={`rounded-2xl px-4 py-3 ${tone || 'bg-white/12'}`}><div className="text-xs text-white/75">{label}</div><div className="text-2xl font-extrabold num">{value}</div></div>;
}

export function ProfilePage() {
  const { t, lang, user, setUser, setLang } = useApp();
  const nav = useNavigate();
  const [p, setP] = useState(null); const [d, setD] = useState(null);   // saved profile / the copy being edited
  const [info, setInfo] = useState({ hasPw: true, since: null });
  const [meds, setMeds] = useState([]); const [scans, setScans] = useState([]);
  const [panel, setPanel] = useState(null);   // which section is open: edit | health | meds | scans | privacy
  const [msg, setMsg] = useState(''); const [delErr, setDelErr] = useState(''); const [resetOpen, setResetOpen] = useState(false); const [pwDone, setPwDone] = useState(false);
  const panelRef = useRef(null);
  useEffect(() => { if (!user) return;
    api('/me/profile').then((x) => { setP(x.profile); setD(x.profile); setInfo({ hasPw: x.hasPassword, since: x.memberSince }); }).catch(() => {});
    api('/me/medicines').then(setMeds).catch(() => {}); api('/me/scans').then(setScans).catch(() => {}); }, [user]);
  useEffect(() => { if (panel) panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [panel]);
  if (user === undefined) return <Spinner label={''} />;
  if (!user) return <Navigate to="/account" replace />;
  if (!p || !d) return <Spinner label={t('loading')} />;

  const name = p.name || user.email.split('@')[0];
  const month = new Date(); const inMonth = scans.filter((s) => { const x = new Date(s.createdAt); return x.getMonth() === month.getMonth() && x.getFullYear() === month.getFullYear(); }).length;
  const unsafe = scans.filter((s) => UNSAFE.has(s.verdict)).length;
  const pct = scans.length ? Math.round((scans.filter((s) => SAFE.has(s.verdict)).length / scans.length) * 100) : null;
  const since = info.since ? new Date(info.since).toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { month: 'short', year: 'numeric' }) : '';
  const medAlert = meds.find((m) => m.alerts.length);
  const banner = medAlert ? t('alertMine', { name: medAlert.name, batch: medAlert.alerts.map((a) => a.batch || t('allBatches')).join(', ') })
    : scans.some((s) => s.verdict === 'DO_NOT_USE') ? t('alertScanBad', { n: scans.filter((s) => s.verdict === 'DO_NOT_USE').length }) : '';
  const set = (k, v) => setD({ ...d, [k]: v }); const setH = (k, v) => setD({ ...d, health: { ...d.health, [k]: v } });
  const toggle = (x) => setPanel(panel === x ? null : x);

  async function save(next = d) {
    const listOf = (v) => (Array.isArray(v) ? v.join(', ') : v);
    const body = { name: next.name, city: next.city, language: next.language, birthYear: next.birthYear ?? '', saveScans: next.saveScans,
      health: { allergies: listOf(next.health.allergies), conditions: listOf(next.health.conditions), notes: next.health.notes } };
    try { const x = await api('/me/profile', { method: 'PUT', body }); setP(x.profile); setD(x.profile); setLang(x.profile.language); setMsg('saved'); setTimeout(() => setMsg(''), 2500); }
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
    try { await api('/me', { method: 'DELETE', body: info.hasPw ? { password: v } : { confirmEmail: v } }); setUser(null); nav('/'); }
    catch (e2) { setDelErr(errKey(e2)); }
  }
  const saveRow = <div className="flex items-center gap-3"><button type="submit" className="btn">{t('save')}</button>{msg && <span className={msg === 'saved' ? 'text-ok font-semibold' : 'text-bad'} role="status">{msg === 'saved' ? '✓ ' + t('saved') : t(msg)}</span>}</div>;
  const onSave = (e) => { e.preventDefault(); save(); };
  const head = (title) => <div className="mb-4 flex items-center justify-between"><h2 className="h2 mb-0">{title}</h2><button type="button" className="grid size-9 place-items-center rounded-full hover:bg-plum-50 text-muted" aria-label={t('close')} onClick={() => setPanel(null)}><IconX className="size-5" /></button></div>;

  const quick = [['/scan', 'qScan', IconScan], ['/ask', 'qAsk', IconChat], ['/pharmacies', 'tabPharm', IconPin], ['/prices', 'qPrice', IconTag]];
  const tiles = [['health', IconHeart, 'healthTile', 'healthSub'], ['meds', IconBookmark, 'savedMeds', 'savedMedsSub']];

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
      {/* left: who I am, my numbers, warnings, quick actions */}
      <div className="grid content-start gap-5">
        <section className="banner banner-photo !px-5 !py-6 sm:!px-6">
          <img src="/bg/profile-title.png" alt="" className="banner-img" decoding="async" />
          <div className="banner-shade" aria-hidden="true" />
          <div className="flex items-start gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-full bg-sun text-2xl font-extrabold text-plum-dark" aria-hidden="true">{initials(name)}</span>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-extrabold">{name}</h1>
              <p className="truncate text-sm text-white/85" dir="ltr">{user.email}{p.city && <span> · {p.city}</span>}</p>
              {since && <p className="mt-0.5 text-xs text-white/70">{t('memberSince', { date: since })}</p>}
            </div>
            <button className="grid size-10 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25" aria-label={t('editProfile')} title={t('editProfile')} onClick={() => toggle('edit')}><IconEdit className="size-5" /></button>
          </div>
          <div className="mt-5 flex items-center gap-4">
            <SafeRing pct={pct} label={pct == null ? t('noScansYet') : t('safeScans')} />
            <div className="grid flex-1 grid-cols-2 gap-2">
              <Stat label={t('totalScans')} value={scans.length} />
              <Stat label={t('thisMonth')} value={inMonth} />
              <Stat label={t('unsafeFound')} value={unsafe} tone={unsafe ? 'bg-bad/45' : ''} />
              <Stat label={t('savedMeds')} value={meds.length} />
            </div>
          </div>
        </section>

        {banner && <div className="flex gap-3 rounded-2xl border border-warn/30 bg-warn-50 p-4 text-warn" role="alert"><IconAlert className="mt-0.5 size-6 shrink-0" /><p className="font-semibold">{banner}</p></div>}

        <div className="grid grid-cols-2 gap-3">
          {quick.map(([to, k, Ic]) => (
            <Link key={to} to={to} className="card flex flex-col items-center gap-2 !p-4 text-center hover:border-rose">
              <span className="grid size-11 place-items-center rounded-xl bg-rose-50 text-rose"><Ic className="size-6" /></span><span className="font-bold text-plum-dark">{t(k)}</span>
            </Link>))}
        </div>
      </div>

      {/* right: recent scans, my sections, settings, and the open section */}
      <div className="grid content-start gap-5">
        <div className="card">
          <div className="mb-2 flex items-center justify-between"><h2 className="h2 mb-0 flex items-center gap-2"><IconHistory className="size-5" />{t('recentScans')}</h2>
            {scans.length > 0 && <button className="text-sm font-semibold text-rose hover:underline" onClick={() => toggle('scans')}>{t('seeAll')}</button>}</div>
          {scans.length ? <ul className="divide-y divide-line">{scans.slice(0, 3).map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2.5"><span className="flex-1 truncate"><b>{s.brand || '—'}</b> <span className="muted">{s.strength}</span></span>
              <span className={`chip ${VLOOK[s.verdict] || ''}`}>{t(SHORT[s.verdict] || 'chipCheck')}</span></li>))}</ul>
            : <p className="py-2 muted">{t('noScansHint')} <Link to="/scan" className="font-semibold text-rose underline">{t('qScan')}</Link></p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          {tiles.map(([k, Ic, a, b]) => (
            <button key={k} onClick={() => toggle(k)} aria-expanded={panel === k} className={`card !p-4 text-start hover:border-rose ${panel === k ? 'border-rose ring-2 ring-rose/20' : ''}`}>
              <Ic className="size-6 text-rose" /><div className="mt-2 font-bold text-plum-dark">{t(a)}{k === 'meds' && meds.length > 0 && <span className="chip ms-2">{meds.length}</span>}</div><div className="text-sm muted">{t(b)}</div>
            </button>))}
        </div>

        <div className="card !p-0 overflow-hidden">
          <a href={REPORT_MAIL} className="flex items-center gap-3 px-5 py-4 hover:bg-plum-50"><IconFlag className="size-5 text-plum" /><span className="flex-1"><span className="block font-semibold">{t('reportFake')}</span><span className="block text-xs muted">{t('reportFakeSub')}</span></span><IconChevron className="size-5 text-muted rtl:rotate-180" /></a>
          <label className="flex items-center gap-3 border-t border-line px-5 py-4"><IconGlobe className="size-5 text-plum" /><span className="flex-1 font-semibold">{t('language')}</span>
            <select className="rounded-lg border border-line bg-white px-2 py-1.5 text-sm" value={d.language} onChange={(e) => { const next = { ...d, language: e.target.value }; setD(next); save(next); }}>
              {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <button onClick={() => toggle('privacy')} aria-expanded={panel === 'privacy'} className="flex w-full items-center gap-3 border-t border-line px-5 py-4 text-start hover:bg-plum-50"><IconLock className="size-5 text-plum" /><span className="flex-1 font-semibold">{t('privacyData')}</span><IconChevron className={`size-5 text-muted transition-transform ${panel === 'privacy' ? 'rotate-90' : 'rtl:rotate-180'}`} /></button>
          <button onClick={logout} className="flex w-full items-center gap-3 border-t border-line px-5 py-4 text-start font-semibold text-bad hover:bg-bad-50"><IconLogout className="size-5" />{t('logout')}</button>
        </div>

        <div ref={panelRef} className="scroll-mt-24">
          {panel === 'edit' && (
            <form className="card grid gap-4" onSubmit={onSave}>{head(t('personalInfo'))}
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="pn">{t('yourName')}</label><input id="pn" className="input" value={d.name || ''} onChange={(e) => set('name', e.target.value)} maxLength={80} /></div>
                <div><label className="label" htmlFor="pc">{t('city')}</label><input id="pc" className="input" value={d.city || ''} onChange={(e) => set('city', e.target.value)} maxLength={60} /></div>
                <div><label className="label" htmlFor="pb">{t('birthYear')}</label><input id="pb" className="input num" inputMode="numeric" value={d.birthYear ?? ''} onChange={(e) => set('birthYear', e.target.value.replace(/\D/g, ''))} maxLength={4} /></div>
              </div>{saveRow}
            </form>)}
          {panel === 'health' && (
            <form className="card grid gap-3" onSubmit={onSave}>{head(t('healthTitle'))}
              <p className="text-xs muted">🔒 {t('healthPrivate')}</p>
              <div><label className="label" htmlFor="ha">{t('allergies')}</label><input id="ha" className="input" value={Array.isArray(d.health.allergies) ? d.health.allergies.join(', ') : d.health.allergies} onChange={(e) => setH('allergies', e.target.value)} placeholder={t('listHint')} /></div>
              <div><label className="label" htmlFor="hc">{t('conditions')}</label><input id="hc" className="input" value={Array.isArray(d.health.conditions) ? d.health.conditions.join(', ') : d.health.conditions} onChange={(e) => setH('conditions', e.target.value)} placeholder={t('listHint')} /></div>
              <div><label className="label" htmlFor="hn">{t('notes')}</label><textarea id="hn" className="input min-h-20 py-2" value={d.health.notes} onChange={(e) => setH('notes', e.target.value)} maxLength={1000} /></div>
              {saveRow}
            </form>)}
          {panel === 'meds' && (
            <div className="card">{head(t('myMeds'))}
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
            </div>)}
          {panel === 'scans' && (
            <div className="card">{head(t('history'))}
              {scans.length ? <ul className="divide-y divide-line">{scans.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2 py-2.5"><span className={`chip ${VLOOK[s.verdict] || ''}`}>{t(VWORD[s.verdict] || 'vCAUTION')}</span>
                  <b>{s.brand || '—'}</b> <span className="muted">{s.strength}</span>{s.batch && <span className="text-sm num">#{s.batch}</span>}
                  <span className="ms-auto text-xs muted num">{new Date(s.createdAt).toLocaleDateString('en-GB')}</span></li>))}</ul> : <p className="muted">{t('noHistory')}</p>}
              {scans.length > 0 && <button className="mt-3 text-sm text-rose underline" onClick={async () => { await api('/me/scans', { method: 'DELETE', body: {} }); setScans([]); setPanel(null); }}>{t('clearHistory')}</button>}
            </div>)}
          {panel === 'privacy' && (
            <div className="card grid gap-4">{head(t('privacyData'))}
              <label className="flex items-center gap-2"><input type="checkbox" checked={d.saveScans} onChange={(e) => { const next = { ...d, saveScans: e.target.checked }; setD(next); save(next); }} className="size-5 accent-rose" />{t('saveScans')}</label>
              <div className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-2 font-semibold"><IconLock className="size-5 text-plum" />{t('resetTitle')}</span>
                  {!resetOpen && <button className="btn-ghost min-h-9 text-sm" onClick={() => { setResetOpen(true); setPwDone(false); }}>{info.hasPw ? t('resetTitle') : t('setPassword')}</button>}</div>
                {!info.hasPw && !resetOpen && <p className="mt-2 text-sm muted">{t('googlePwHint')}</p>}
                {pwDone && <p className="alert alert-ok mt-3" role="status">✓ {t('pwChanged')}</p>}
                {resetOpen && <div className="mt-3"><ResetPassword email={user.email} fixedEmail onCancel={() => setResetOpen(false)}
                  onDone={(out) => { setUser(out.user); setResetOpen(false); setPwDone(true); setInfo({ ...info, hasPw: true }); }} /></div>}
              </div>
              <a className="btn-ghost w-fit" href="/api/me/export">{t('exportData')}</a>
              <details><summary className="cursor-pointer font-semibold text-bad">{t('deleteAcc')}</summary>
                <form className="mt-3 grid gap-2" onSubmit={del}><p className="text-sm">{t('deleteText')}</p>
                  {info.hasPw ? <input aria-label={t('password')} name="confirm" type="password" required className="input" autoComplete="current-password" dir="ltr" />
                    : <input aria-label={t('confirmEmailLbl')} placeholder={t('confirmEmailLbl')} name="confirm" type="email" required className="input" dir="ltr" />}
                  {delErr && <p className="text-sm text-bad" role="alert">{t(delErr)}</p>}
                  <button className="btn bg-bad hover:bg-bad/90">{t('deleteBtn')}</button></form></details>
            </div>)}
        </div>
      </div>
    </div>
  );
}
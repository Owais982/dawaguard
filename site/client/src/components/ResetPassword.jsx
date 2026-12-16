// Forgot / reset password: step 1 emails a 6-digit code, step 2 sets the new password with it.
// Used on the sign-in page ("Forgot password?") and in the profile (Privacy and data).
import { useEffect, useState } from 'react';
import { useApp } from '../lib/app-state.jsx';
import { api, errKey } from '../lib/api.js';
import PasswordInput from './PasswordInput.jsx';

const rulesOf = (p) => ({ len: p.length >= 8, letter: /\p{L}/u.test(p), number: /\d/.test(p) });

export default function ResetPassword({ email: start = '', fixedEmail = false, onDone, onCancel, cancelLabel }) {
  const { t, lang, config } = useApp();
  const [step, setStep] = useState('ask');   // ask | code
  const [email, setEmail] = useState(start);
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [tried, setTried] = useState(false);
  const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false); const [wait, setWait] = useState(0);
  useEffect(() => { if (wait <= 0) return; const id = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(id); }, [wait]);
  const r = rulesOf(pw), valid = r.len && r.letter && r.number, same = pw2.length > 0 && pw === pw2;
  const show = (e) => setErr(e?.code === 'bad_code' ? t('badCode', { n: e.data?.triesLeft ?? 0 }) : t(errKey(e)));
  async function run(fn) { setBusy(true); setErr(''); setInfo(''); try { await fn(); } catch (e) { show(e); } finally { setBusy(false); } }

  const send = (e) => { e?.preventDefault(); const to = email.trim().toLowerCase();
    run(async () => {
      try { await api('/auth/forgot', { method: 'POST', body: { email: to, language: lang } }); setEmail(to); setStep('code'); setWait(60); if (e === 'again') setInfo(t('codeNewSent')); }
      catch (e2) { if (e2.code === 'wait_resend') { setEmail(to); setStep('code'); } throw e2; }
    }); };
  const reset = (e) => { e.preventDefault(); setTried(true);
    if (!valid) return setErr(t('weakPassword')); if (!same) return setErr(t('pwNoMatch'));
    const code = new FormData(e.currentTarget).get('code');
    run(async () => { const out = await api('/auth/reset', { method: 'POST', body: { email, code, password: pw, confirm: pw2 } }); onDone?.(out); }); };

  const msgs = <>{err && <p className="alert alert-bad" role="alert">{err}</p>}{info && <p className="alert alert-ok" role="status">{info}</p>}</>;
  if (step === 'ask') return (
    <form className="grid gap-4" onSubmit={send}>
      <p>{fixedEmail ? t('resetProfileHint', { email }) : t('resetIntro')}</p>
      {!fixedEmail && <div><label htmlFor="remail" className="label">{t('gmailLbl')}</label>
        <input id="remail" type="email" required className="input" autoComplete="email" dir="ltr" placeholder={t('gmailPh')} value={email} onChange={(e) => setEmail(e.target.value)} /></div>}
      {msgs}
      <div className="flex flex-wrap items-center gap-3"><button className="btn" disabled={busy}>{busy ? t('loading') : t('sendCode')}</button>
        {onCancel && <button type="button" className="text-sm text-muted underline" onClick={onCancel}>{cancelLabel || t('close')}</button>}</div>
    </form>
  );
  return (
    <form className="grid gap-4" onSubmit={reset}>
      <p>{t('resetSent', { email })}</p>
      {config.emailCodes === 'console' && <p className="alert alert-info text-xs">{t('codeDev')}</p>}
      <div><label htmlFor="rcode" className="label">{t('codeLbl')}</label>
        <input id="rcode" name="code" required className="input num text-center text-2xl tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={7} pattern="[0-9 ]{6,7}" dir="ltr" autoFocus /></div>
      <div><label htmlFor="rpw" className="label">{t('newPassword')}</label>
        <PasswordInput id="rpw" value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); }} t={t} autoComplete="new-password" invalid={tried && !valid} describedBy="rpw-rules" /></div>
      <div><label htmlFor="rpw2" className="label">{t('confirmPassword')}</label>
        <PasswordInput id="rpw2" value={pw2} onChange={(e) => { setPw2(e.target.value); setErr(''); }} t={t} autoComplete="new-password" invalid={(tried || pw2.length >= pw.length) && pw2.length > 0 && !same} describedBy="rpw-rules" /></div>
      <ul id="rpw-rules" className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm" aria-live="polite">
        {[[r.len, 'pwRule8'], [r.letter, 'pwRuleLetter'], [r.number, 'pwRuleNumber'], [same, 'pwRuleMatch']].map(([on, k]) => (
          <li key={k} className={`flex items-center gap-1.5 ${on ? 'text-ok font-semibold' : tried ? 'text-bad' : 'text-muted'}`}><span aria-hidden="true">{on ? '✓' : '○'}</span>{t(k)}</li>))}
      </ul>
      {msgs}
      <button className="btn" disabled={busy}>{busy ? t('loading') : t('setNewPw')}</button>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <button type="button" className="font-semibold text-rose underline disabled:text-muted disabled:no-underline" disabled={wait > 0 || busy} onClick={() => send('again')}>{wait > 0 ? t('resendIn', { s: wait }) : t('resend')}</button>
        {onCancel && <button type="button" className="text-muted underline" onClick={onCancel}>{cancelLabel || t('close')}</button>}
      </div>
    </form>
  );
}
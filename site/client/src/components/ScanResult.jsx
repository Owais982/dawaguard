// Scan result: verdict banner, batch/expiry follow-ups, alerts, guide, what we checked, what was read, medicine info.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { api, rs } from '../lib/api.js';
import { AlertsCard, MedInfo } from './ui.jsx';
import { IconExt } from './icons.jsx';

const DRAP_REG = 'https://eapp.dra.gov.pk/WebProductIndex.php';
const MEHFOOZ = 'https://play.google.com/store/search?q=Mehfooz%20Dawa&c=apps';
const LOOK = { VERIFIED: 'ok', NO_WARNINGS: 'ok', CAUTION: 'warn', EXPIRED: 'bad', DO_NOT_USE: 'bad' };
const WORD = { VERIFIED: 'vVERIFIED', NO_WARNINGS: 'vREGISTERED', CAUTION: 'vCAUTION', EXPIRED: 'vEXPIRED', DO_NOT_USE: 'vDO_NOT_USE' };
const SAY = { VERIFIED: 'sVERIFIED', NO_WARNINGS: 'sREGISTERED', CAUTION: 'sCAUTION', EXPIRED: 'sEXPIRED', DO_NOT_USE: 'sDO_NOT_USE' };
const REG = { verified: ['regVerified', 'ok'], registered: ['regRegistered', 'ok'], name_match: ['regInList', 'ok'], unconfirmed: ['regUnconfirmed', 'warn'], mismatch: ['regMismatch', 'bad'], no_number: ['regNoNumber', 'warn'] };
const MARK = { pass: ['✓', 'text-ok'], warn: ['!', 'text-warn'], fail: ['✕', 'text-bad'], info: ['i', 'text-info'] };
const BANNER = { ok: 'from-ok to-[#16a37f]', warn: 'from-warn to-[#c98a12]', bad: 'from-bad to-rose' };

function FixForm({ id, label, placeholder, onSubmit, error, busy, submit = 'checkBatch' }) {
  const { t } = useApp(); const [v, setV] = useState('');
  return (
    <form className="mt-3" onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSubmit(v.trim()); }}>
      <label htmlFor={id} className="label">{label}</label>
      <div className="flex gap-2"><input id={id} className="input max-w-56 num" dir="ltr" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} autoComplete="off" maxLength={30} />
        <button className="btn" disabled={busy}>{t(submit)}</button></div>
      {error && <p className="mt-2 text-sm font-semibold text-bad" role="alert">⚠ {t(error)}</p>}
    </form>
  );
}

export default function ScanResult({ r, onUpdate, onAgain }) {
  const { t, user } = useApp();
  const [err, setErr] = useState({ batch: '', expiry: '' });
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const R = r.read || {};
  const look = LOOK[r.verdict] || 'warn';
  const warns = r.checks.filter((c) => c.level === 'warn');
  const [regKey, regLook] = REG[r.regStatus] || REG.no_number;

  async function follow(path, body, field) {
    setBusy(true); setErr({ batch: '', expiry: '' });
    try { const out = await api(path, { method: 'POST', body: { read: R, ...body } });
      if (out.status === 'batch_error') setErr({ batch: out.error, expiry: '' });
      else if (out.status === 'expiry_error') setErr({ batch: '', expiry: 'expErr' });
      else { onUpdate(out); window.scrollTo({ top: 0 }); }
    } catch { setErr({ ...err, [field]: 'errGeneric' }); } finally { setBusy(false); }
  }
  async function saveMed() {
    try { await api('/me/medicines', { method: 'POST', body: { name: r.medicine?.brand || R.brand, strength: R.strength || r.medicine?.strength || '', regNo: r.medicine?.reg_no || '' } }); setSaved(true); } catch { /* shown as not saved */ }
  }

  const expiryForm = <FixForm id="fix-exp" label={R.expiry ? t('fixExpiry') : t('typeExpiry')} placeholder="MM/YYYY" submit="checkExpiry" busy={busy} error={err.expiry} onSubmit={(v) => follow('/ai/scan/expiry', { expiry: v }, 'expiry')} />;
  const rows = [['brand', 'brand'], ['generic', 'generic_salt'], ['strength', 'strength'], ['form', 'dosage_form'], ['maker', 'manufacturer'], ['regNo', 'reg_no'], ['batch', 'batch_no'], ['mfgRead', 'mfg_date'], ['Expiry', 'expiry'], ['pack', 'pack_size']];

  return (
    <div className="grid gap-5">
      <div className={`rounded-3xl bg-gradient-to-br ${BANNER[look]} p-6 text-white shadow-lg`} role="status">
        <div className="text-3xl font-extrabold verdict-word">{t(WORD[r.verdict])}</div>
        <p className="mt-1 text-white/90">{t(SAY[r.verdict], { date: R.expiry || '' })}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className={`chip chip-${regLook} reg-chip`}>{t(regKey)}</span>
          <a href={DRAP_REG} target="_blank" rel="noopener noreferrer" className="chip bg-white/20 text-white">{t('drapVerify')} <IconExt className="size-3" /></a>
        </div>
        {r.verdict === 'VERIFIED' && warns.length > 0 && (
          <div className="mt-4 rounded-xl bg-white/95 p-3 text-warn"><b>! {t('vfAlsoCheck')}</b><ul className="mt-1 list-disc ps-5">{warns.map((c, i) => <li key={i}>{c.text}</li>)}</ul></div>
        )}
        <div className="mt-4 flex flex-wrap gap-2"><button className="btn-sun" onClick={onAgain}>{t('scanAgain')}</button>
          {user && (r.medicine || R.brand) && <button className="btn-ghost" onClick={saveMed} disabled={saved}>{saved ? `✓ ${t('saved')}` : `+ ${t('myMeds')}`}</button>}</div>
      </div>

      {r.verdict === 'EXPIRED' && <div className="card">{expiryForm}{R.expiry && <p className="mt-2 text-sm muted">{t('expRead')}: <b className="num">{R.expiry}</b>{R.mfg_date && <> · {t('mfgRead')}: <b className="num">{R.mfg_date}</b></>}</p>}</div>}

      <div className="card">
        <h2 className="h2">{!R.batch_no && r.verified ? t('batchWord') : t('mdTitle')}</h2>
        {!R.batch_no && r.verified ? (
          <div className="alert alert-ok"><b>✓ {t('vfTitle')}</b><p>{t('vfText', { name: r.verified.name })}</p>
            {r.verified.pack && <p className="mt-1">{t('kbRecorded')}: {r.verified.pack.name}{r.verified.pack.price && r.verified.pack.price !== 'not known' ? ` · Rs ${r.verified.pack.price}` : ''}{r.verified.pack.batch && <> · {t('batch')} <b className="num">{r.verified.pack.batch}</b></>}</p>}</div>
        ) : R.batch_no ? (
          <>
            <p>{t('mdText')}</p>
            <div className="mt-3 flex items-center gap-2"><code className="rounded-lg bg-plum-50 px-3 py-2 text-xl font-bold num">{R.batch_no}</code>
              <button className="btn-ghost min-h-10" onClick={() => navigator.clipboard?.writeText(R.batch_no).then(() => setCopied(true)).catch(() => {})}>{copied ? t('copied') : t('copy')}</button></div>
            {r.knownPack && <div className="alert alert-ok mt-3"><b>✓ {t('kbTitle')}</b> {r.knownPack.name} ({r.knownPack.added})</div>}
          </>
        ) : <p>{t('mdNoBatch')}</p>}
        {!(r.verified && !R.batch_no) && <a href={MEHFOOZ} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-3">{t('getApp')} <IconExt className="size-4" /></a>}
        <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-rose">{R.batch_no ? t('fixBatchToggle') : r.verified ? t('vfAddBatch') : t('typeBatch')}</summary>
          <FixForm id="fix-batch" label={t('typeBatch')} placeholder={t('typeBatchPh')} busy={busy} error={err.batch} onSubmit={(v) => follow('/ai/scan/batch', { batch: v }, 'batch')} /></details>
      </div>

      {r.verdict !== 'EXPIRED' && (!R.expiry || R.expiry_typed) && <div className="card">{expiryForm}</div>}
      <AlertsCard items={r.alerts} />
      {r.guide && <Link to={`/guides/${r.guide.id}`} className="card flex items-center gap-3 hover:border-rose"><span className="text-3xl">📘</span><b className="text-plum-dark">{t('guideTitle')}: {r.guide.title}</b></Link>}

      <div className="card">
        <h2 className="h2">{t('checks')}</h2>
        <ul className="space-y-2">{r.checks.map((c, i) => { const [m, cls] = MARK[c.level]; return (
          <li key={i} className="flex gap-3"><b className={`grid size-6 shrink-0 place-items-center rounded-full bg-plum-50 text-sm ${cls}`}>{m}</b><span>{c.text}</span></li>); })}</ul>
      </div>

      <div className="card">
        <h2 className="h2">{t('onPack')}</h2>
        <table className="tbl"><tbody>{rows.map(([k, f]) => (
          <tr key={f}><th className="w-40">{t(k)}</th><td>{R[f] ? <span className={f === 'batch_no' || f === 'expiry' || f === 'reg_no' ? 'num' : ''}>{R[f]}</span> : <span className="muted">{t('notRead')}</span>}
            {(f === 'batch_no' && R.batch_typed) || (f === 'expiry' && R.expiry_typed) ? <span className="chip ms-2">{t('typedByYou')}</span> : null}</td></tr>))}
          {R.mrp_printed_pkr && <tr><th>MRP</th><td className="num">{rs(R.mrp_printed_pkr)}</td></tr>}</tbody></table>
      </div>

      {r.info?.identified && <div className="card"><h2 className="h2">{t('aiAbout')} {r.info.name}</h2><MedInfo info={r.info} note={t('aiNote')} /></div>}
      <p className="text-sm muted lg:hidden">{t('disclaimer')}</p>
    </div>
  );
}
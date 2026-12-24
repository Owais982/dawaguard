// Home: the hero picture (client/public/images/DawaGuard-BG2.jpg) fills the screen behind the top bar (drawn in Layout).
// A search from the top bar (/?q=...) shows its results here.
// The dashboard below (Hero, Dashboard) is kept, unused, so it can be brought back by rendering <Dashboard /> again.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { api, rs } from '../lib/api.js';
import { AlertsCard, GuideLink, ShopTable } from '../components/ui.jsx';
import { HeroShield, Capsules, Skyline } from '../components/art.jsx';
import { IconSearch, IconScan, IconTag, IconChat, IconStore, IconScale, IconChevron, IconArrow, IconBell, IconAlert, IconBan, IconCheck,
  IconBarcode, IconCal, IconHourglass, IconBuilding, IconFlask, IconShield, IconClock, IconInfo, IconBookmark } from '../components/icons.jsx';

const BY = [['all', 'byName', 'phAll'], ['generic', 'byGeneric', 'phGeneric'], ['maker', 'byMaker', 'phMaker'], ['batch', 'byBatch', 'phBatch'], ['reg', 'byReg', 'phReg']];
// scan verdict -> look and words (same words as the scan page)
const LOOK = { VERIFIED: 'ok', NO_WARNINGS: 'ok', REGISTERED: 'ok', CAUTION: 'warn', EXPIRED: 'bad', DO_NOT_USE: 'bad' };
const WORD = { VERIFIED: 'vVERIFIED', NO_WARNINGS: 'vREGISTERED', REGISTERED: 'vREGISTERED', CAUTION: 'vCAUTION', EXPIRED: 'vEXPIRED', DO_NOT_USE: 'vDO_NOT_USE' };
const SAY = { VERIFIED: 'sVERIFIED', NO_WARNINGS: 'sREGISTERED', REGISTERED: 'sREGISTERED', CAUTION: 'sCAUTION', EXPIRED: 'sEXPIRED', DO_NOT_USE: 'sDO_NOT_USE' };
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/* months from now until an expiry like "02/2028", "FEB 2028" or "2028-02"; null if it can't be read */
export function monthsLeft(exp) {
  const s = String(exp || '').toLowerCase(); let m, y, x;
  if ((x = s.match(/(\d{4})[-/.](\d{1,2})/))) { y = +x[1]; m = +x[2]; }
  else if ((x = s.match(/(\d{1,2})\s*[-/.\s]\s*(\d{2,4})/))) { m = +x[1]; y = +x[2]; }
  else if ((x = s.match(/([a-z]{3})[a-z]*[\s\-/.]*(\d{2,4})/)) && MONTHS.includes(x[1])) { m = MONTHS.indexOf(x[1]) + 1; y = +x[2]; }
  if (!m || !y || m > 12) return null; if (y < 100) y += 2000;
  const now = new Date(); return y * 12 + m - (now.getFullYear() * 12 + now.getMonth() + 1);
}
const alertLook = (type) => (/unregist/i.test(type || '') ? 'warn' : 'bad');

function AlertRow({ a }) {
  const { lang } = useApp(); const look = alertLook(a.type);
  return (
    <li className="flex gap-3 py-3">
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${look === 'bad' ? 'bg-rose-50 text-rose-600' : 'bg-amber-50 text-amber-500'}`}><IconAlert className="size-6" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5"><b className="text-[17px] text-ink">{a.brand}</b><span className={`chip ${look === 'bad' ? 'chip-bad' : 'chip-warn'}`}>{a.type}</span></div>
        <p className="truncate text-sm text-slate-600">{a.batch ? `Batch ${a.batch}` : a.product}{a.maker ? ` · ${a.maker}` : ''}</p>
      </div>
      <span className="shrink-0 text-sm text-slate-500 num">{new Date(a.date).toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { day: 'numeric', month: 'short' })}</span>
    </li>
  );
}

function CardHead({ title, to, icon: Ic }) {
  const { t } = useApp();
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-lg font-bold text-ink">{Ic && <span className="grid size-9 place-items-center rounded-full bg-gradient-to-b from-emerald-500 to-emerald-700 text-white shadow"><Ic className="size-[18px]" /></span>}{title}</h2>
      {to && <Link to={to} className="flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-bold text-emerald-700 hover:underline">{t('viewAll')} <IconArrow className="size-4 rtl:rotate-180" /></Link>}
    </div>
  );
}

function Hero({ input, setInput, by, setBy, onSubmit, meta }) {
  const { t } = useApp();
  const ph = (BY.find((b) => b[0] === by) || BY[0])[2];
  return (
    <section className="px-1">
      <div className="flex justify-center"><HeroShield className="h-44 w-auto sm:h-52" /></div>
      <span className="chip chip-sun -mt-1 mb-3"><IconShield className="size-3.5" /> DRAP data · <span className="num">{meta ? meta.drap.products.toLocaleString() : '…'}</span></span>
      <h1 className="text-[2.1rem] font-extrabold leading-[1.12] tracking-tight text-ink">{t('heroA')}<br /><span className="text-emerald-700">{t('heroB')}</span></h1>
      <p className="mt-3 text-[15px] leading-relaxed text-slate-700">{t('heroSub2')}</p>
      <form role="search" onSubmit={onSubmit} className="glass-strong mt-5 flex items-center gap-2 !rounded-full p-1.5 ps-4 focus-within:ring-4 focus-within:ring-emerald-100">
        <IconSearch className="size-6 shrink-0 text-slate-600" />
        <label htmlFor="q" className="sr-only">{t(ph)}</label>
        <input id="q" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t(ph)} autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-base font-medium text-ink outline-none placeholder:text-slate-500" dir={by === 'batch' || by === 'reg' ? 'ltr' : undefined} />
        <button className="btn !rounded-full">{t('inspect')}<IconChevron className="size-4 rtl:rotate-180" /></button>
      </form>
      <div className="mt-4 flex flex-wrap items-center gap-2" role="radiogroup" aria-label={t('searchBy')}>
        <span className="text-sm font-medium text-slate-700">{t('searchBy')}</span>
        {BY.map(([v, k]) => (
          <button key={v} type="button" role="radio" aria-checked={by === v} onClick={() => setBy(v)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold shadow-sm transition ${by === v ? 'border-transparent bg-gradient-to-b from-emerald-600 to-emerald-700 text-white' : 'border-white/80 bg-white/75 text-ink backdrop-blur hover:bg-white'}`}>{t(k)}</button>
        ))}
      </div>
      <ul className="mt-5 grid gap-2 text-[15px] text-ink">
        {['trust1', 'trust2', 'trust3'].map((k) => <li key={k} className="flex items-center gap-2.5"><span className="grid size-5 place-items-center rounded-full bg-emerald-500 text-white"><IconCheck className="size-3" strokeWidth="4" /></span>{t(k)}</li>)}
      </ul>
    </section>
  );
}

function Detail({ label, value, sub, icon: Ic }) {
  const { t } = useApp();
  return (
    <div className="tile relative p-3.5">
      <Ic className="absolute end-3 top-3.5 size-6 text-emerald-700" />
      <dt className="pe-7 text-[13px] text-slate-600">{label}</dt>
      <dd className={`mt-0.5 pe-7 text-[17px] font-bold leading-snug ${value ? 'text-ink' : 'text-slate-400'}`}>{value || t('notOnPack')}</dd>
      {sub && <dd className="text-[13px] text-slate-600">{sub}</dd>}
    </div>
  );
}
const BANNER = { ok: 'from-emerald-700 via-emerald-600 to-emerald-500 text-white', warn: 'from-amber-500 via-amber-400 to-amber-300 text-amber-950', bad: 'from-rose-700 via-rose-600 to-rose-500 text-white' };
const MARK = { pass: ['bg-emerald-500', '✓'], warn: ['bg-amber-500', '!'], fail: ['bg-rose-600', '✕'], info: ['bg-sky-500', 'i'] };

/* the newest scan, in full */
function LastInspection({ s }) {
  const { t, lang } = useApp();
  const [saved, setSaved] = useState(false);
  const look = LOOK[s.verdict] || 'warn', d = s.details || {}, left = monthsLeft(s.expiry);
  const when = new Date(s.createdAt).toLocaleString(lang === 'ur' ? 'ur-PK' : 'en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const save = async () => { try { await api('/me/medicines', { method: 'POST', body: { name: s.brand || '—', strength: s.strength || '', regNo: d.regNo || '' } }); setSaved(true); } catch { /* ignore */ } };
  return (
    <section className="glass overflow-hidden">
      <div className={`relative overflow-hidden bg-gradient-to-br px-5 pb-6 pt-5 ${BANNER[look]}`}>
        <div className="pointer-events-none absolute -end-10 -top-16 size-48 rounded-full bg-white/10 blur-2xl" />
        <div className="relative z-10 flex items-start gap-3 pe-6">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20 ring-1 ring-white/40">{look === 'bad' ? <IconBan className="size-8" /> : look === 'warn' ? <IconAlert className="size-8" /> : <IconShield className="size-8" />}</span>
          <div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-wide opacity-90">{t('lastInspection')}</p><p className="text-[22px] font-extrabold leading-tight">{t(WORD[s.verdict] || 'vCAUTION')}</p>
            <p className="flex items-center gap-1 text-sm opacity-90"><IconClock className="size-3.5" />{when}</p></div>
          {s.verdict === 'VERIFIED' && <span className="chip border-white/70 bg-white text-emerald-700 shadow"><IconCheck className="size-3.5" /> {t('authentic')}</span>}
        </div>
        <Capsules className="pointer-events-none absolute -bottom-4 end-0 h-16 w-auto opacity-60" />
      </div>
      <div className="p-5">
        <h3 className="text-[26px] font-extrabold tracking-tight text-ink">{s.brand || '—'} {s.strength && <span className="font-bold">{s.strength}</span>}</h3>
        {(d.dosageForm || d.manufacturer) && <p className="text-slate-600">{[d.dosageForm, d.manufacturer].filter(Boolean).join(' · ')}</p>}
        <dl className="mt-4 grid grid-cols-2 gap-2.5">
          <Detail label={t('dBatch')} value={s.batch} sub={s.batch ? t('readFromPack') : null} icon={IconBarcode} />
          <Detail label={t('dMfg')} value={d.mfgDate} icon={IconCal} />
          <Detail label={t('dExpiry')} value={s.expiry} sub={left == null ? null : left < 0 ? t('expiredShort') : t('monthsLeft', { n: left })} icon={IconHourglass} />
          <Detail label={t('dMaker')} value={d.manufacturer} icon={IconBuilding} />
          <Detail label={t('dIngredient')} value={d.generic} icon={IconFlask} />
          <Detail label={t('dReg')} value={d.regNo} icon={IconShield} />
        </dl>
        {s.checks?.length > 0 && (
          <div className="tile mt-4 p-4"><p className="text-[17px] font-bold text-ink">{t('checks')}</p>
            <ul className="mt-2 grid gap-1.5 text-[15px] text-ink">{s.checks.slice(0, 4).map((c, i) => { const [bg, m] = MARK[c.level] || MARK.info; return (
              <li key={i} className="flex gap-2.5"><span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold text-white ${bg}`}>{m}</span><span>{c.text}</span></li>); })}</ul></div>
        )}
        <div className={`mt-3 flex gap-3 rounded-2xl border p-4 text-sm text-ink ${look === 'ok' ? 'border-emerald-200 bg-emerald-50/90' : look === 'warn' ? 'border-amber-200 bg-amber-50/90' : 'border-rose-200 bg-rose-50/90'}`}>
          <IconInfo className={`size-5 shrink-0 ${look === 'ok' ? 'text-emerald-700' : look === 'warn' ? 'text-amber-600' : 'text-rose-600'}`} /><p>{t(SAY[s.verdict] || 'sCAUTION', { date: s.expiry || '' })}</p>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-[1.35fr_1fr]">
          <button className="btn whitespace-nowrap !px-3 text-sm" onClick={save} disabled={saved}><IconBookmark className="size-5" />{saved ? '✓ ' + t('saved') : t('saveToMine')}</button>
          <Link to={d.regNo ? `/medicine/${d.regNo}` : `/ask?q=${encodeURIComponent(`How to take ${s.brand || ''}`)}`} className="btn-ghost whitespace-nowrap !px-3 text-sm"><IconInfo className="size-5" />{t('howToTake')}</Link>
        </div>
      </div>
    </section>
  );
}

/* a smaller scan card for the recent-scans column */
function ScanCard({ s }) {
  const { t } = useApp(); const look = LOOK[s.verdict] || 'warn', left = monthsLeft(s.expiry);
  const head = { ok: 'from-emerald-200 to-emerald-100 text-emerald-900', warn: 'from-amber-200 to-amber-100 text-amber-900', bad: 'from-rose-200 to-rose-100 text-rose-900' }[look];
  return (
    <section className="glass overflow-hidden">
      <div className={`flex items-center gap-3 bg-gradient-to-r px-4 py-3 ${head}`}>
        <span className={`grid size-10 place-items-center rounded-full text-white shadow ${look === 'ok' ? 'bg-emerald-600' : look === 'warn' ? 'bg-amber-500' : 'bg-rose-600'}`}>{look === 'bad' ? <IconBan className="size-6" /> : look === 'warn' ? <IconAlert className="size-6" /> : <IconCheck className="size-6" />}</span>
        <p className="text-[17px] font-extrabold leading-tight">{t(WORD[s.verdict] || 'vCAUTION')}</p>
      </div>
      <div className="p-4">
        <p className="text-[17px] font-bold text-ink">{s.brand || '—'} {s.strength}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="tile p-3"><p className="text-[13px] text-slate-600">{t('dBatch')}</p><p className="font-bold text-ink num">{s.batch || '—'}</p></div>
          <div className="tile p-3"><p className="text-[13px] text-slate-600">{t('dExpiry')}</p><p className="font-bold text-ink num">{s.expiry || '—'}</p>
            {left != null && <p className="text-[13px] text-slate-600">{left < 0 ? t('expiredShort') : t('monthsLeft', { n: left })}</p>}</div>
        </div>
      </div>
    </section>
  );
}

function Dashboard({ hero }) {
  const { t, user } = useApp();
  const [alerts, setAlerts] = useState(null); const [scans, setScans] = useState(null);
  useEffect(() => { api('/alerts').then((a) => setAlerts([...a.items].sort((x, y) => String(y.date).localeCompare(String(x.date))))).catch(() => setAlerts([])); }, []);
  useEffect(() => { if (user) api('/me/scans').then(setScans).catch(() => setScans([])); else setScans([]); }, [user]);
  const quick = [['/scan', 'qScan', 'qScanSub', IconScan, 'from-emerald-300 to-emerald-600'], ['/prices', 'qPrice', 'qPriceSub', IconTag, 'from-teal-300 to-teal-600'],
    ['/ask', 'qAsk', 'qAskSub', IconChat, 'from-sky-400 to-sky-700'], ['/pharmacies', 'tabPharm', 'qPharmSub', IconStore, 'from-emerald-300 to-emerald-600']];
  const skel = <div className="glass space-y-3 p-5" aria-busy="true"><div className="skel h-5 w-40" /><div className="skel h-14" /><div className="skel h-14" /></div>;
  const last = scans?.[0];
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-[1fr_1fr_1.12fr_0.9fr]">
      <div className="flex min-w-0 flex-col gap-5">
        {hero}
        {alerts === null ? skel : alerts[0] && <section className="glass p-5"><CardHead title={t('latestAlert')} to="/alerts" /><ul className="mt-1"><AlertRow a={alerts[0]} /></ul></section>}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        {alerts === null ? skel : alerts.length > 1 && <section className="glass p-5"><CardHead title={t('recentBatches')} to="/alerts" icon={IconBell} />
          <ul className="mt-1 divide-y divide-slate-200/70">{alerts.slice(1, 4).map((a, i) => <AlertRow key={i} a={a} />)}</ul></section>}
        {quick.map(([to, a, b, Ic, grad]) => (
          <Link key={to} to={to} className="glass group flex items-center gap-4 p-3.5 pe-5 transition duration-200 hover:-translate-y-0.5 hover:bg-white/85">
            <span className={`grid size-16 shrink-0 place-items-center rounded-full bg-gradient-to-b text-white shadow-[0_8px_18px_-6px_rgba(0,0,0,.35),inset_0_2px_0_rgba(255,255,255,.45)] ${grad}`}><Ic className="size-8" strokeWidth="2.4" /></span>
            <span className="min-w-0 flex-1"><span className="block text-lg font-bold text-ink">{t(a)}</span><span className="block text-[15px] text-slate-600">{t(b)}</span></span>
            <IconChevron className="size-7 text-ink transition group-hover:translate-x-0.5 rtl:rotate-180" strokeWidth="2.6" />
          </Link>
        ))}
        {last && <section className="glass p-4"><div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold text-ink">{t('inspectionResult')}</h2><Link to="/profile" className="text-sm font-bold text-emerald-700">{t('seeAll')}</Link></div>
          <div className={`mt-3 flex items-center gap-3 rounded-2xl border p-3 ${LOOK[last.verdict] === 'ok' ? 'border-emerald-200 bg-emerald-50/80' : LOOK[last.verdict] === 'warn' ? 'border-amber-200 bg-amber-50/80' : 'border-rose-200 bg-rose-50/80'}`}>
            <span className={`grid size-12 shrink-0 place-items-center rounded-full text-white shadow-md ${LOOK[last.verdict] === 'ok' ? 'bg-emerald-600' : LOOK[last.verdict] === 'warn' ? 'bg-amber-500' : 'bg-rose-600'}`}><IconCheck className="size-7" /></span>
            <div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase text-slate-600">{last.brand} {last.strength}</p><p className="font-bold leading-tight text-ink">{t(WORD[last.verdict] || 'vCAUTION')}</p></div>
          </div></section>}
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        {scans === null ? skel : last ? <LastInspection s={last} /> : (
          <section className="glass grid place-items-center p-8 text-center">
            <span className="grid size-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"><IconScan className="size-8" /></span>
            <p className="mt-4 text-xl font-bold text-ink">{t('noScansYet')}</p><p className="mt-1 text-slate-600">{t('noScanText')}</p>
            <Link to="/scan" className="btn mt-5"><IconScan className="size-5" />{t('qScan')}</Link>
          </section>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <Link to="/prices" className="glass flex items-center gap-4 p-3.5 pe-5 hover:bg-white/85"><span className="grid size-14 place-items-center rounded-full bg-gradient-to-b from-emerald-100 to-emerald-200 text-emerald-800 shadow-inner"><IconScale className="size-7" /></span>
          <span className="flex-1"><span className="block text-[17px] font-bold text-ink">{t('qPrice')}</span><span className="block text-sm text-slate-600">{t('qPriceSub')}</span></span><IconChevron className="size-7 text-ink rtl:rotate-180" strokeWidth="2.6" /></Link>
        {scans?.length > 1 && <><h2 className="-mb-1 px-1 text-lg font-bold text-ink">{t('recentScans')}</h2>{scans.slice(1, 3).map((s) => <ScanCard key={s.id} s={s} />)}</>}
        <section className="relative h-40 overflow-hidden rounded-3xl border border-white/60 shadow-[0_10px_40px_-12px_rgba(2,6,23,.45)]"><Skyline />
          <p className="relative p-5 text-[22px] font-extrabold leading-tight text-white drop-shadow">{t('saferA')}<br />{t('saferB')}</p></section>
      </div>
    </div>
  );
}

export default function Home() {
  const { t } = useApp();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '', by = sp.get('by') || 'all';
  const [input, setInput] = useState(q);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState(null);
  useEffect(() => { api('/meta').then(setMeta).catch(() => {}); }, []);
  useEffect(() => { setInput(q); }, [q]);
  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return; }
    const ctrl = new AbortController(); setBusy(true);
    api(`/search?q=${encodeURIComponent(q)}${by !== 'all' ? '&by=' + by : ''}`, { signal: ctrl.signal }).then(setRes).catch(() => {}).finally(() => setBusy(false));
    return () => ctrl.abort();
  }, [q, by]);
  const go = (text, b = by) => setSp(text.trim() ? { q: text.trim(), ...(b !== 'all' ? { by: b } : {}) } : (b !== 'all' ? { by: b } : {}), { replace: true });
  // search as you type, after a short pause
  useEffect(() => { const id = setTimeout(() => { if (input !== q) go(input); }, 300); return () => clearTimeout(id); }, [input]); // eslint-disable-line react-hooks/exhaustive-deps
  const hero = <Hero input={input} setInput={setInput} by={by} setBy={(b) => go(input, b)} onSubmit={(e) => { e.preventDefault(); go(input); }} meta={meta} />;

  void hero; void Dashboard;   // kept for later (see top of file)
  if (!q) return (
    <section aria-label="DawaGuard">
      <h1 className="sr-only">DawaGuard: {t('heroA')} {t('heroB')}</h1>
    </section>
  );
  return (
    <div className="mx-auto grid max-w-5xl content-start gap-5">
      <h1 className="text-2xl font-extrabold text-ink">{t('tabSearch')}: <span className="text-emerald-700">{q}</span></h1>
      <div className="grid content-start gap-5" aria-live="polite" aria-busy={busy}>
        {busy && !res && <div className="glass space-y-3 p-6"><div className="skel h-5 w-48" /><div className="skel h-16" /><div className="skel h-16" /><div className="skel h-16" /></div>}
        {res && <Results res={res} />}
      </div>
    </div>
  );
}

function Results({ res }) {
  const { t } = useApp();
  if (res.by === 'batch') return res.alerts.length ? <AlertsCard items={res.alerts} /> : <p className="alert alert-ok">✓ {t('batchNoAlert', { q: res.q })}</p>;
  const nothing = !res.drap.length && !res.reference.length && !res.guides.length && !res.alerts.length;
  return (
    <>
      {res.verified && (
        <div className="alert alert-ok"><b>✓ {t('verifiedListTitle')}:</b>{' '}
          {[...res.verified.guides.map((g) => g.title), ...res.verified.recorded_packs.map((p) => `${p.name}${p.price_on_pack_pkr ? ` (Rs ${p.price_on_pack_pkr})` : ''}`)].join(' · ')}</div>
      )}
      <AlertsCard items={res.alerts} />
      {res.guides.map((g) => <GuideLink key={g.id} g={g} />)}
      {res.reference.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {res.reference.slice(0, 4).map((x) => (
            <Link key={x.id} to={`/reference/${x.id}`} className="card transition hover:-translate-y-0.5 hover:bg-white/85">
              <div className="text-xs font-semibold uppercase text-emerald-700">{x.category}</div>
              <div className="text-lg font-bold text-ink">{x.matched_brand || x.name}</div>
              {x.matched_brand && <div className="text-sm muted">{x.name}</div>}
              <div className="mt-2 flex flex-wrap gap-1">{x.brands.slice(0, 4).map((b) => <span key={b} className="chip">{b}</span>)}{x.hospital_only && <span className="chip chip-warn">{t('hospOnly')}</span>}</div>
            </Link>
          ))}
        </div>
      )}
      {res.drap.length > 0 && (
        <div className="card">
          <h2 className="h2">{t('inData')}</h2>
          <ul className="divide-y divide-slate-200/70">
            {res.drap.map((m) => (
              <li key={m.reg_no}><Link to={`/medicine/${m.reg_no}`} className="flex items-center gap-3 py-3 transition hover:text-emerald-700">
                <span className="flex-1"><b>{m.brand}</b> {m.strength && <span className="muted">{m.strength}</span>}
                  <span className="block text-sm muted">{m.generic_salt} · {m.dosage_form} · {m.manufacturer} · <span className="num">Reg. {m.reg_no}</span></span></span>
                {m.from_pkr != null && <span className="text-end"><b className="num">{rs(m.from_pkr)}</b><span className="block text-xs muted">{m.from_pack}</span></span>}
              </Link></li>
            ))}
          </ul>
        </div>
      )}
      <ShopTable items={res.shop} />
      {nothing && (
        <div className="glass grid place-items-center p-8 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-500"><IconSearch className="size-7" /></span>
          <p className="mt-3 font-semibold text-ink">{t('noResults')}</p>
          <Link className="mt-3 font-semibold text-emerald-700 underline" to={`/ask?q=${encodeURIComponent(res.q)}`}>{t('aiAboutAny')} {res.q}</Link>
          <Link to="/scan" className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><IconScan className="size-4" />{t('qScan')}</Link>
        </div>
      )}
    </>
  );
}
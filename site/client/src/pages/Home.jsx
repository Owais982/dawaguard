// Home: hero, quick actions, and medicine search (DRAP products, reference, guides, verified, alerts, shop prices).
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { api, rs } from '../lib/api.js';
import { AlertsCard, GuideLink, ShopTable, Spinner } from '../components/ui.jsx';
import { IconSearch, IconScan, IconTag, IconChat, IconPin, IconShield } from '../components/icons.jsx';

const POPULAR = ['Panadol', 'Augmentin', 'Risek', 'Brufen', 'Rigix', 'Glucophage', 'Norvasc', 'Bepsar'];

export default function Home() {
  const { t } = useApp();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') || '';
  const [input, setInput] = useState(q);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState(null);
  useEffect(() => { api('/meta').then(setMeta).catch(() => {}); }, []);
  useEffect(() => { setInput(q); }, [q]);
  useEffect(() => {
    if (q.trim().length < 2) { setRes(null); return; }
    const ctrl = new AbortController(); setBusy(true);
    api('/search?q=' + encodeURIComponent(q), { signal: ctrl.signal }).then(setRes).catch(() => {}).finally(() => setBusy(false));
    return () => ctrl.abort();
  }, [q]);
  // search as you type, after a short pause
  useEffect(() => { const id = setTimeout(() => { if (input !== q) setSp(input.trim() ? { q: input } : {}, { replace: true }); }, 300); return () => clearTimeout(id); }, [input]); // eslint-disable-line react-hooks/exhaustive-deps

  const quick = [['/scan', 'qScan', 'qScanSub', IconScan], ['/prices', 'qPrice', 'qPriceSub', IconTag], ['/ask', 'qAsk', 'qAskSub', IconChat], ['/pharmacies', 'tabPharm', 'mapsSub', IconPin]];
  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-plum px-6 py-8 sm:px-10 sm:py-12 text-white">
        <div className="absolute -end-16 -top-16 size-64 rounded-full bg-rose/50" aria-hidden="true" />
        <div className="absolute end-10 bottom-[-60px] size-40 rounded-full bg-sun/25" aria-hidden="true" />
        <div className="relative max-w-2xl">
          <span className="chip chip-sun"><IconShield className="size-3.5" /> DRAP data · {meta ? meta.drap.products.toLocaleString() : '…'}</span>
          <h1 className="mt-3 text-4xl sm:text-5xl font-extrabold tracking-tight">{t('heroTitle')}</h1>
          <p className="mt-3 text-lg text-white/85">{t('heroSub')}</p>
          <form className="mt-6 flex gap-2" role="search" onSubmit={(e) => { e.preventDefault(); setSp(input.trim() ? { q: input } : {}); }}>
            <label htmlFor="q" className="sr-only">{t('searchPh')}</label>
            <input id="q" className="input text-ink" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('searchPh')} autoComplete="off" />
            <button className="btn-sun shrink-0" aria-label={t('tabSearch')}><IconSearch /></button>
          </form>
        </div>
      </section>

      {!q && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {quick.map(([to, a, b, Ic]) => (
              <Link key={to} to={to} className="card flex flex-col gap-2 hover:border-rose">
                <span className="grid size-11 place-items-center rounded-xl bg-rose-50 text-rose"><Ic className="size-6" /></span>
                <span className="font-bold text-plum-dark">{t(a)}</span><span className="text-sm muted">{t(b)}</span>
              </Link>
            ))}
          </div>
          <div className="mt-6"><h2 className="h2">{t('popular')}</h2>
            <div className="flex flex-wrap gap-2">{POPULAR.map((p) => <button key={p} className="btn-ghost min-h-9 text-sm" onClick={() => setSp({ q: p })}>{p}</button>)}</div>
          </div>
          {meta && <p className="mt-6 alert alert-info">{t('listBanner', { n: meta.drap.products.toLocaleString() })}</p>}
        </>
      )}

      {q && (
        <div className="mt-6 grid gap-5">
          {busy && !res && <Spinner label={t('loading')} />}
          {res && <Results res={res} />}
        </div>
      )}
    </>
  );
}

function Results({ res }) {
  const { t } = useApp();
  const nothing = !res.drap.length && !res.reference.length && !res.guides.length;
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
            <Link key={x.id} to={`/reference/${x.id}`} className="card hover:border-rose">
              <div className="text-xs font-semibold uppercase text-rose">{x.category}</div>
              <div className="text-lg font-bold text-plum-dark">{x.matched_brand || x.name}</div>
              {x.matched_brand && <div className="text-sm muted">{x.name}</div>}
              <div className="mt-2 flex flex-wrap gap-1">{x.brands.slice(0, 4).map((b) => <span key={b} className="chip">{b}</span>)}{x.hospital_only && <span className="chip chip-warn">{t('hospOnly')}</span>}</div>
            </Link>
          ))}
        </div>
      )}
      {res.drap.length > 0 && (
        <div className="card">
          <h2 className="h2">{t('inData')}</h2>
          <ul className="divide-y divide-line">
            {res.drap.map((m) => (
              <li key={m.reg_no}><Link to={`/medicine/${m.reg_no}`} className="flex items-center gap-3 py-3 hover:text-rose">
                <span className="flex-1"><b>{m.brand}</b> {m.strength && <span className="muted">{m.strength}</span>}
                  <span className="block text-sm muted">{m.generic_salt} · {m.dosage_form} · {m.manufacturer}</span></span>
                {m.from_pkr != null && <span className="text-end"><b className="num">{rs(m.from_pkr)}</b><span className="block text-xs muted">{m.from_pack}</span></span>}
              </Link></li>
            ))}
          </ul>
        </div>
      )}
      <ShopTable items={res.shop} />
      {nothing && <p className="alert alert-warn">{t('noResults')} <Link className="font-semibold text-rose underline" to={`/ask?q=${encodeURIComponent(res.q)}`}>{t('aiAboutAny')} {res.q}</Link></p>}
    </>
  );
}

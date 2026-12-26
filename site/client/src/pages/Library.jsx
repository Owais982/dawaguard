// DRAP alerts list, medicine guides list and one guide.
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { api } from '../lib/api.js';
import { AlertsCard, PageHead, Spinner, ErrorBox } from '../components/ui.jsx';

export function AlertsPage() {
  const { t } = useApp();
  const [d, setD] = useState(null); const [f, setF] = useState('');
  useEffect(() => { api('/alerts').then(setD).catch(() => setD({ items: [] })); }, []);
  const items = useMemo(() => { const s = f.trim().toLowerCase(); return (d?.items || []).filter((a) => !s || `${a.brand} ${a.product} ${a.batch} ${a.maker}`.toLowerCase().includes(s)); }, [d, f]);
  return (
    <>
      <PageHead photo="/bg/alerts-title.png" title={t('allAlerts')} sub={t('alertsNote')} />
      <label htmlFor="af" className="sr-only">{t('searchPh')}</label>
      <input id="af" className="input mb-4 max-w-md" value={f} onChange={(e) => setF(e.target.value)} placeholder={t('searchPh')} />
      {!d ? <Spinner label={t('loading')} /> : <AlertsCard items={items} />}
      {d?.url && <p className="mt-3 text-sm muted">{t('source')}: <a className="underline" href={d.url} target="_blank" rel="noopener noreferrer">{t('alertSrc')}</a></p>}
    </>
  );
}

export function GuidesPage() {
  const { t } = useApp();
  const [g, setG] = useState(null); const [v, setV] = useState(null);
  useEffect(() => { api('/guides').then(setG).catch(() => setG([])); api('/verified').then(setV).catch(() => {}); }, []);
  return (
    <>
      <PageHead photo="/bg/guides-title.png" title={t('allGuides')} sub={t('guidesSub')} />
      {!g ? <Spinner label={t('loading')} /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{g.map((x) => (
          <Link key={x.id} to={`/guides/${x.id}`} className="card hover:border-rose"><span className="text-2xl" aria-hidden="true">📘</span>
            <div className="mt-1 font-bold text-plum-dark">{x.title}</div><div className="text-sm muted">{t('guideBy')} {x.author} · {x.date}</div></Link>))}</div>
      )}
      {v?.recorded_packs?.length > 0 && (
        <div className="card mt-6"><h2 className="h2">{t('recordedPacks')}</h2>
          <ul className="divide-y divide-line">{v.recorded_packs.map((p) => (
            <li key={p.name + '|' + p.batch} className="flex flex-wrap items-center gap-x-4 py-2"><b className="flex-1">{p.name}</b>
              {p.price_on_pack_pkr && p.price_on_pack_pkr !== 'not known' && <span className="num">Rs {p.price_on_pack_pkr}</span>}{p.batch && <span className="text-sm muted">{t('batch')} <b className="num">{p.batch}</b></span>}</li>))}</ul></div>
      )}
    </>
  );
}

export function GuidePage() {
  const { id } = useParams(); const { t } = useApp();
  const [g, setG] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api('/guides/' + encodeURIComponent(id)).then(setG).catch(() => setErr('noResults')); }, [id]);
  if (err) return <ErrorBox error={err} />;
  if (!g) return <Spinner label={t('loading')} />;
  return (
    <article className="card max-w-3xl">
      <Link to="/guides" className="text-sm text-rose underline">← {t('allGuides')}</Link>
      <h1 className="h1 mt-2">📘 {g.title}</h1>
      <p className="mt-1 text-sm muted">{t('guideBy')} {g.author} · {g.date}</p>
      <div className="mt-5 space-y-2 leading-relaxed" dir="auto">{g.text.split('\n').map((l, i) => (l.trim() ? <p key={i}>{l}</p> : null))}</div>
      <p className="mt-6 text-sm muted lg:hidden">{t('disclaimer')}</p>
    </article>
  );
}
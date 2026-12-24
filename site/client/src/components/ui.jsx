// Shared bits: page heading, alert tables, guide card, shop prices, medicine info, loading.
import { Link } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { rs } from '../lib/api.js';
import { IconExt } from './icons.jsx';

// the page picture is behind the whole page (Layout); the header is a see-through plum panel over it
// photo: optional title picture (client/public/bg/*-title.png) shown behind the title with a plum shade
export const PageHead = ({ title, sub, bg, photo, children }) => bg || photo ? (
  <section className={`banner mb-6 ${photo ? 'banner-photo' : ''}`}>
    {photo && <><img src={photo} alt="" className="banner-img" decoding="async" /><div className="banner-shade" aria-hidden="true" /></>}
    <div className="relative max-w-2xl"><h1 className="h1 text-white">{title}</h1>{sub && <p className="mt-2 text-lg text-white/85">{sub}</p>}{children}</div>
  </section>
) : (
  <div className="mb-6"><h1 className="h1">{title}</h1>{sub && <p className="mt-2 max-w-2xl text-muted text-lg">{sub}</p>}{children}</div>
);
export const Spinner = ({ label }) => (
  <div className="flex items-center gap-3 py-6 text-muted" role="status"><span className="size-5 animate-spin rounded-full border-2 border-rose border-t-transparent" />{label}</div>
);
export function ErrorBox({ error }) { const { t } = useApp(); return error ? <p className="alert alert-bad" role="alert">{t(error)}</p> : null; }

export function AlertsCard({ items }) {
  const { t } = useApp();
  if (!items?.length) return null;
  return (
    <div className="card border-bad/30 bg-bad-50">
      <h2 className="h2 text-bad">⚠ {t('alertsTitle')}</h2>
      <p className="text-sm mb-3">{t('alertsNote')}</p>
      <div className="overflow-x-auto"><table className="tbl tbl-stack"><thead><tr><th>{t('medicine')}</th><th>{t('batchWord')}</th><th>{t('status')}</th><th>{t('effective')}</th></tr></thead>
        <tbody>{items.map((a, i) => (
          <tr key={i}><td><b>{a.brand}</b><div className="text-xs muted">{a.product}{a.maker ? ' · ' + a.maker : ''}</div></td>
            <td data-label={t('batchWord')}><b className="num">{a.batch || t('notStated')}</b></td><td data-label={t('status')}><span className="chip chip-bad">{a.type}</span></td>
            <td data-label={t('effective')}><span className="num whitespace-nowrap">{a.date}</span>{a.alert && <div className="text-xs muted">{a.alert}</div>}</td></tr>))}</tbody></table></div>
    </div>
  );
}

export function GuideLink({ g }) {
  const { t } = useApp();
  return (
    <Link to={`/guides/${g.id}`} className="card flex items-center gap-4 hover:border-rose">
      <span className="text-3xl" aria-hidden="true">📘</span>
      <span><span className="block font-bold text-plum-dark">{t('guideTitle')}: {g.title}</span><span className="text-sm muted">{t('guideBy')} {g.author} · {g.date}</span></span>
    </Link>
  );
}

export function ShopTable({ items, checked }) {
  const { t } = useApp();
  if (!items?.length) return null;
  return (
    <div className="card">
      <h2 className="h2">{t('shopPricesTitle')}</h2>
      <p className="text-sm muted mb-3">{checked ? `${t('checkedOn')} ${checked} · ` : ''}{t('shopNote')}</p>
      <div className="overflow-x-auto"><table className="tbl tbl-stack"><thead><tr><th>{t('shopName')}</th><th>{t('medicine')}</th><th className="text-end">{t('price')}</th><th /></tr></thead>
        <tbody>{items.map((x) => (
          <tr key={x.id}><td><b>{x.shop}</b>{x.undated && <div className="text-xs muted">{t('dateUnknown')}</div>}</td><td data-label={t('medicine')}>{x.name}{x.stock === false && <span className="chip chip-bad ms-2">{t('soldOut')}</span>}</td>
            <td data-label={t('price')} className="text-end"><b className="num">{rs(x.price)}</b>{x.regular > x.price && <div className="text-xs muted"><s className="num">{rs(x.regular)}</s></div>}</td>
            <td>{/^https:\/\//.test(x.url) && <a className="chip" href={x.url} target="_blank" rel="noopener noreferrer">{t('view')} <IconExt className="size-3" /></a>}</td></tr>))}</tbody></table></div>
      <p className="mt-3 text-xs muted">{t('shopOrigNote')}</p>
    </div>
  );
}

const list = (x) => (Array.isArray(x) ? x : x ? [x] : []);
export function MedInfo({ info, note }) {
  const { t } = useApp();
  if (!info) return null;
  const sec = (k, v) => (list(v).length ? <section key={k}><h3 className="font-bold text-plum-dark mb-1">{t(k)}</h3>{Array.isArray(v) ? <ul className="list-disc ps-5 space-y-0.5">{v.map((s, i) => <li key={i}>{s}</li>)}</ul> : <p>{v}</p>}</section> : null);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {sec('usedFor', info.used_for)}{sec('howTo', info.how_to_take)}{sec('sideFx', info.side_effects)}{sec('warnings', info.warnings)}{sec('avoidWith', info.avoid_with)}{sec('storage', info.storage)}
      {note && <p className="sm:col-span-2 text-xs muted">{note}</p>}
    </div>
  );
}
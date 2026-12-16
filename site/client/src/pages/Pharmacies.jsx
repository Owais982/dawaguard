// Pharmacies near you. Without a Google key: an OpenStreetMap map inside the page with pharmacy pins and a list.
// With GOOGLE_MAPS_EMBED_KEY set on the server: the Google Maps embed instead.
import { lazy, Suspense, useEffect, useState } from 'react';
import { useApp } from '../lib/app-state.jsx';
import { api } from '../lib/api.js';
import { PageHead, Spinner } from '../components/ui.jsx';
import { IconPin, IconExt } from '../components/icons.jsx';

const OsmMap = lazy(() => import('../components/OsmMap.jsx'));
const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta'];
export const embedUrl = (key, { q, lat, lng }) => {
  const u = new URL('https://www.google.com/maps/embed/v1/search');
  u.searchParams.set('key', key);
  if (lat != null) { u.searchParams.set('q', 'pharmacy'); u.searchParams.set('center', `${lat},${lng}`); u.searchParams.set('zoom', '15'); }
  else u.searchParams.set('q', `pharmacy in ${q}, Pakistan`);
  return u.toString();
};
export const mapsLink = ({ q, lat, lng }) => (lat != null ? `https://www.google.com/maps/search/pharmacy/@${lat},${lng},15z` : `https://www.google.com/maps/search/${encodeURIComponent(`pharmacy in ${q}, Pakistan`)}`);
const fmtDist = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

export default function Pharmacies() {
  const { t, config } = useApp();
  const [where, setWhere] = useState({ q: 'Lahore' });     // { q } = city/area, { lat, lng } = my location
  const [input, setInput] = useState('');
  const [note, setNote] = useState('');
  const [locating, setLocating] = useState(false);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [selected, setSelected] = useState(null);
  const google = !!config.mapsKey;

  // OpenStreetMap mode: fetch pharmacies for the chosen place
  useEffect(() => {
    if (google) return;
    const c = new AbortController(); setBusy(true); setErr(''); setSelected(null);
    const path = where.lat != null ? `/map/near?lat=${where.lat}&lng=${where.lng}` : `/map/area?q=${encodeURIComponent(where.q)}`;
    api(path, { signal: c.signal }).then((d) => setData({ ...d, me: where.lat != null ? where : null }))
      .catch((e) => { if (e?.name !== 'AbortError') setErr(e?.code === 'area_not_found' ? 'mapAreaNotFound' : e?.code === 'map_busy' || e?.code === 'rate_limited' ? 'mapBusy' : 'mapFail'); })
      .finally(() => setBusy(false));
    return () => c.abort();
  }, [where, google]);

  function nearMe() {
    if (!navigator.geolocation) { setNote(t('mapsLocDenied')); return; }
    setLocating(true); setNote('');
    navigator.geolocation.getCurrentPosition((p) => { setWhere({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }); setLocating(false); },
      () => { setNote(t('mapsLocDenied')); setLocating(false); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }
  const list = data?.pharmacies || [];
  return (
    <>
      <PageHead photo="/bg/pharmacies-title.png" title={t('mapsTitle')} sub={t(google ? 'mapsSub' : 'mapsSubOsm')} />
      <div className="card">
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={nearMe} disabled={locating}><IconPin className="size-5" />{locating ? t('loading') : t('mapsNear')}</button>
          <form className="flex flex-1 gap-2 min-w-64" onSubmit={(e) => { e.preventDefault(); if (input.trim()) setWhere({ q: input.trim() }); }}>
            <label htmlFor="area" className="sr-only">{t('mapsSearchPh')}</label>
            <input id="area" className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t('mapsSearchPh')} />
            <button className="btn-ghost">{t('mapsSearch')}</button>
          </form>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">{CITIES.map((c) => <button key={c} className={`chip ${where.q === c ? 'chip-sun' : ''}`} onClick={() => setWhere({ q: c })}>{c}</button>)}</div>
        {note && <p className="alert alert-warn mt-3">{note}</p>}

        {google ? (
          <div className="mt-4 overflow-hidden rounded-xl border border-line">
            <iframe title={t('mapsTitle')} src={embedUrl(config.mapsKey, where)} className="h-[60vh] min-h-80 w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
          </div>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
            <div className="relative">
              {data ? (
                <Suspense fallback={<Spinner label={t('mapLoading')} />}>
                  <OsmMap center={data.center} me={data.me} pharmacies={list} selected={selected} onSelect={setSelected} t={t} label={t('mapsTitle')} />
                </Suspense>
              ) : <div className="grid h-[55vh] min-h-80 place-items-center rounded-xl border border-line bg-plum-50">{busy ? <Spinner label={t('mapLoading')} /> : <p className="muted p-6 text-center">{t(err || 'mapPick')}</p>}</div>}
              {busy && data && <div className="absolute inset-0 z-[500] grid place-items-center rounded-xl bg-white/60"><Spinner label={t('mapLoading')} /></div>}
            </div>
            <div className="min-w-0">
              {err && data && <p className="alert alert-warn mb-3">{t(err)}</p>}
              {data && <h2 className="h2">{list.length ? t('mapNear', { n: list.length, km: data.radius / 1000 }) : t('noNear')}</h2>}
              {data?.place?.label && <p className="-mt-2 mb-3 text-xs muted">{data.place.label}</p>}
              <ul className="max-h-[50vh] divide-y divide-line overflow-y-auto rounded-xl border border-line" aria-label={t('nearest')}>
                {list.slice(0, 40).map((p) => (
                  <li key={p.id} className={selected === p.id ? 'bg-rose-50' : ''}>
                    <button className="w-full px-3 py-2.5 text-start hover:bg-plum-50" onClick={() => setSelected(p.id)} aria-label={`${t('showOnMap')}: ${p.name || t('unnamed')}`}>
                      <span className="flex items-baseline gap-2"><b className="flex-1 text-plum-dark">{p.name || t('unnamed')}</b><span className="num text-sm muted">{fmtDist(p.distance_m)}</span></span>
                      {p.address && <span className="block text-xs muted">{p.address}</span>}
                      <span className="mt-1 flex flex-wrap gap-1">{p.open24 && <span className="chip chip-ok">{t('open24')}</span>}{p.phone && <span className="chip num">☎ {p.phone}</span>}</span>
                    </button>
                    {selected === p.id && <a className="mx-3 mb-2.5 inline-flex items-center gap-1 text-sm font-semibold text-rose underline" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`} target="_blank" rel="noopener noreferrer">{t('directions')} <IconExt className="size-3.5" /></a>}
                  </li>))}
              </ul>
              <p className="mt-3 text-xs muted">{t('osmNote')}</p>
            </div>
          </div>
        )}
        <a className="btn-sun mt-4" href={mapsLink(where)} target="_blank" rel="noopener noreferrer">{t('mapsOpenGoogle')} <IconExt className="size-4" /></a>
        <p className="mt-4 text-sm muted">{t('mapsTip')}</p>
      </div>
    </>
  );
}
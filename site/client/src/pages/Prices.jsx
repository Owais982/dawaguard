// Compare prices: pick a DRAP product and pack, enter what shops charge, see which is within DRAP's MRP and the best deal.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { api, rs } from '../lib/api.js';
import { PageHead } from '../components/ui.jsx';

const FAR_BELOW = 0.6;
const SHOPS = [['Dawaai', 'https://dawaai.pk/'], ['DVAGO', 'https://dvago.pk/'], ['Sehat', 'https://www.sehat.com.pk/'], ['D. Watson', 'https://dwatson.pk/']];
export const priceStatus = (mrp, p) => (p > mrp * 1.0001 ? 'ABOVE_MRP' : p < mrp * FAR_BELOW ? 'FAR_BELOW_MRP' : 'WITHIN_MRP');

export default function Prices() {
  const { t } = useApp();
  const [sp, setSp] = useSearchParams();
  const reg = sp.get('reg') || '';
  const [q, setQ] = useState('');
  const [hits, setHits] = useState([]);
  const [d, setD] = useState(null);
  const [pack, setPack] = useState('');
  const [shops, setShops] = useState([]);
  const [form, setForm] = useState({ name: '', price: '', delivery: '' });

  useEffect(() => { if (q.trim().length < 2) return setHits([]); const c = new AbortController();
    const id = setTimeout(() => api('/search?q=' + encodeURIComponent(q), { signal: c.signal }).then((r) => setHits(r.drap.filter((m) => m.packs > 0).slice(0, 8))).catch(() => {}), 250);
    return () => { clearTimeout(id); c.abort(); }; }, [q]);
  useEffect(() => { if (!reg) { setD(null); return; } api('/medicine/' + reg).then((x) => { setD(x); setPack(x.packs[0]?.pack_size || ''); setShops([]); }).catch(() => setD(null)); }, [reg]);

  const mrp = d?.packs.find((p) => p.pack_size === pack)?.mrp_pkr;
  const rows = shops.map((s) => ({ ...s, status: priceStatus(mrp, s.price), total: s.price + (s.delivery || 0) }));
  const best = rows.filter((r) => r.status === 'WITHIN_MRP').sort((a, b) => a.total - b.total)[0];
  const look = { WITHIN_MRP: 'chip-ok', ABOVE_MRP: 'chip-bad', FAR_BELOW_MRP: 'chip-warn' };

  return (
    <>
      <PageHead photo="/bg/prices-title.png" title={t('priceHero')} sub={t('priceHeroSub')} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <div className="card h-fit">
          <label htmlFor="pq" className="label">{t('pickMed')}</label>
          <input id="pq" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPh')} autoComplete="off" />
          {hits.length > 0 && <ul className="mt-2 divide-y divide-line rounded-xl border border-line">{hits.map((m) => (
            <li key={m.reg_no}><button className="w-full px-3 py-2 text-start hover:bg-plum-50" onClick={() => { setSp({ reg: m.reg_no }); setQ(''); }}>
              <b>{m.brand}</b> <span className="muted">{m.strength}</span><span className="block text-xs muted">{m.generic_salt} · {m.manufacturer}</span></button></li>))}</ul>}
          {d && (
            <div className="mt-4">
              <div className="rounded-xl bg-plum-50 p-3"><b>{d.medicine.brand}</b> {d.medicine.strength}<div className="text-sm muted">{d.medicine.generic_salt}</div></div>
              <label htmlFor="pack" className="label mt-3">{t('pack')}</label>
              <select id="pack" className="input" value={pack} onChange={(e) => setPack(e.target.value)}>{d.packs.map((p) => <option key={p.pack_size} value={p.pack_size}>{p.pack_size} · {rs(p.mrp_pkr)}</option>)}</select>
              {mrp != null && <p className="mt-3 text-sm">{t('mrp')}: <b className="num text-lg">{rs(mrp)}</b> <span className="muted">({d.packs.find((p) => p.pack_size === pack)?.effective_from})</span></p>}
            </div>
          )}
        </div>
        <div className="grid content-start gap-4">
          {d && mrp != null ? (
            <div className="card">
              <h2 className="h2">{t('addShop')}</h2>
              <form className="grid gap-2 sm:grid-cols-[1fr_140px_140px_auto]" onSubmit={(e) => { e.preventDefault(); const price = +form.price; if (!(price > 0)) return;
                setShops([...shops, { id: Date.now(), name: form.name.trim() || `${t('shopName')} ${shops.length + 1}`, price, delivery: +form.delivery || 0 }]); setForm({ name: '', price: '', delivery: '' }); }}>
                <input aria-label={t('shopName')} className="input" placeholder={t('shopName')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <input aria-label={t('shopPrice')} className="input num" inputMode="decimal" placeholder={t('shopPrice')} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                <input aria-label={t('delivery')} className="input num" inputMode="decimal" placeholder={t('delivery')} value={form.delivery} onChange={(e) => setForm({ ...form, delivery: e.target.value })} />
                <button className="btn">{t('add')}</button>
              </form>
              <p className="mt-2 text-xs muted">{t('shopsHint')} {SHOPS.map(([n, u], i) => <span key={n}>{i ? ' · ' : ''}<a className="underline text-rose" href={u} target="_blank" rel="noopener noreferrer">{n}</a></span>)}</p>
              {rows.length > 0 ? (
                <div className="mt-4 overflow-x-auto"><table className="tbl tbl-stack"><thead><tr><th>{t('shopName')}</th><th className="text-end">{t('price')}</th><th className="text-end">{t('total')}</th><th>{t('status')}</th><th /></tr></thead>
                  <tbody>{rows.map((r) => (
                    <tr key={r.id} className={best?.id === r.id ? 'bg-ok-50' : ''}><td><b>{r.name}</b>{best?.id === r.id && <span className="chip chip-ok ms-2">{t('best')}</span>}</td>
                      <td data-label={t('price')} className="text-end num">{rs(r.price)}</td><td data-label={t('total')} className="text-end num">{rs(r.total)}</td>
                      <td data-label={t('status')}><span className={`chip ${look[r.status]}`}>{t('p' + r.status)}</span>{r.status !== 'WITHIN_MRP' && <div className="text-xs muted mt-1">{t('s' + r.status)}</div>}</td>
                      <td><button className="text-sm text-rose underline" onClick={() => setShops(shops.filter((x) => x.id !== r.id))}>{t('remove')}</button></td></tr>))}</tbody></table></div>
              ) : <p className="mt-4 muted">{t('cmpEmpty')}</p>}
            </div>
          ) : <p className="alert alert-info">{t('pickMed')}</p>}
        </div>
      </div>
    </>
  );
}
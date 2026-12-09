// DRAP product page (/medicine/:reg) and reference page (/reference/:id).
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../lib/app-state.jsx';
import { api, rs } from '../lib/api.js';
import { AlertsCard, GuideLink, MedInfo, ShopTable, Spinner, ErrorBox } from '../components/ui.jsx';
import { IconExt } from '../components/icons.jsx';

const DRAP_REG = 'https://eapp.dra.gov.pk/WebProductIndex.php';

function useLoad(path) {
  const [state, set] = useState({ data: null, error: null });
  useEffect(() => { set({ data: null, error: null }); api(path).then((data) => set({ data, error: null })).catch((e) => set({ data: null, error: e.status === 404 ? 'noResults' : 'errGeneric' })); }, [path]);
  return state;
}

export function MedicinePage() {
  const { reg } = useParams(); const { t } = useApp();
  const { data: d, error } = useLoad('/medicine/' + encodeURIComponent(reg));
  if (error) return <ErrorBox error={error} />;
  if (!d) return <Spinner label={t('loading')} />;
  const m = d.medicine;
  return (
    <div className="grid gap-5">
      <div className="card bg-gradient-to-br from-plum to-rose text-white border-0">
        <div className="text-sm text-white/80">{m.generic_salt}</div>
        <h1 className="text-3xl font-extrabold">{m.brand} {m.strength && <span className="text-sun">{m.strength}</span>}</h1>
        <div className="mt-2 flex flex-wrap gap-2 text-sm"><span className="chip chip-sun">{m.dosage_form}</span><span className="chip bg-white/15 text-white">{m.manufacturer}</span>
          {d.verified && <span className="chip chip-ok">✓ {t('verifiedChip')}</span>}</div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={`/prices?reg=${m.reg_no}`} className="btn-sun">{t('checkPriceBtn')}</Link>
          <Link to={`/ask?q=${encodeURIComponent(m.brand + ' ' + (m.strength || ''))}`} className="btn-ghost">{t('askBtn')}</Link>
          <a href={DRAP_REG} target="_blank" rel="noopener noreferrer" className="btn-ghost">{t('drapVerify')} <IconExt className="size-4" /></a>
        </div>
      </div>
      <AlertsCard items={d.alerts} />
      {d.guides.map((g) => <GuideLink key={g.id} g={g} />)}
      <div className="card">
        <h2 className="h2">{t('mrpTitle')}</h2>
        {d.packs.length ? (
          <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>{t('pack')}</th><th className="text-end">{t('mrp')}</th><th>{t('effective')}</th></tr></thead>
            <tbody>{d.packs.map((p) => (
              <tr key={p.pack_size}><td>{p.pack_size}</td><td className="text-end"><b className="num">{rs(p.mrp_pkr)}</b><div className="text-xs muted num">{rs(p.per_unit_pkr)} / unit</div></td>
                <td><span className="num">{p.effective_from}</span><div className="text-xs muted">{p.source}</div>
                  {p.history.length > 1 && <details className="text-xs"><summary className="cursor-pointer text-rose">{t('older')}</summary>{p.history.slice(1).map((h, i) => <div key={i} className="num">{h.effective_from}: {rs(h.mrp_pkr)}</div>)}</details>}</td></tr>))}</tbody></table></div>
        ) : <p className="muted">{t('noPrice')}</p>}
        {m.source && <p className="mt-3 text-xs muted">{t('source')}: {m.source.url ? <a className="underline" href={m.source.url} target="_blank" rel="noopener noreferrer">{m.source.credit || m.source.name}</a> : m.source.name} ({m.source.date})</p>}
      </div>
      {d.substitutes.length > 0 && (
        <div className="card">
          <h2 className="h2">{t('subs')}</h2><p className="text-sm muted mb-3">{t('subsNote')}</p>
          <ul className="divide-y divide-line">{d.substitutes.map((s) => (
            <li key={s.reg_no}><Link to={`/medicine/${s.reg_no}`} className="flex items-center gap-3 py-2.5 hover:text-rose">
              <span className="flex-1"><b>{s.brand}</b> <span className="text-sm muted">{s.manufacturer}</span></span>
              {s.per_unit_pkr != null && <span className="num text-sm">{rs(s.per_unit_pkr)} / unit</span>}</Link></li>))}</ul>
        </div>
      )}
      {d.reference && <div className="card"><h2 className="h2">{t('aiAbout')} {d.reference.name}</h2><MedInfo info={d.reference} /></div>}
      <p className="text-sm muted lg:hidden">{t('disclaimer')}</p>
    </div>
  );
}

export function ReferencePage() {
  const { id } = useParams(); const { t } = useApp();
  const { data: x, error } = useLoad('/reference/' + encodeURIComponent(id));
  if (error) return <ErrorBox error={error} />;
  if (!x) return <Spinner label={t('loading')} />;
  return (
    <div className="grid gap-5">
      <div className="card">
        <div className="text-xs font-semibold uppercase text-rose">{x.category}</div>
        <h1 className="h1">{x.name}</h1>
        <div className="mt-2 flex flex-wrap gap-2">{x.who_essential && <span className="chip chip-sun">★ {t('whoEssential')}</span>}
          {x.prescription && <span className="chip">{t({ yes: 'rxYes', no: 'rxNo', varies: 'rxVaries' }[x.prescription] || 'rxVaries')}</span>}{x.hospital_only && <span className="chip chip-warn">{t('hospOnly')}</span>}</div>
        {x.brands.length > 0 && <div className="mt-4 flex flex-wrap items-center gap-1.5"><span className="text-sm muted">{t('brands')}:</span>{x.brands.map((b) => <Link key={b} to={`/?q=${encodeURIComponent(b)}`} className="chip hover:bg-rose-50">{b}</Link>)}</div>}
        <div className="mt-5"><MedInfo info={x} note={x.note} /></div>
        <div className="alert alert-warn mt-5"><b>{t('regCheckTitle')}: </b>{t('regCheckText')}</div>
      </div>
      <AlertsCard items={x.alerts} />
      {x.guides.map((g) => <GuideLink key={g.id} g={g} />)}
      <ShopTable items={x.shop} />
    </div>
  );
}
// Medicine data API: search, product pages, reference, guides, alerts, prices.
import { Router } from 'express';
import { squash, packUnits } from '../lib/text.js';

export function medicineRoutes(D, med) {
  const r = Router();
  const priceSummary = (m) => { const packs = med.latestByPack(m.reg_no); const cheapest = packs.slice().sort((a, b) => a.mrp_pkr - b.mrp_pkr)[0];
    return { ...med.brief(m), packs: packs.length, from_pkr: cheapest?.mrp_pkr ?? null, from_pack: cheapest?.pack_size ?? null }; };
  const guideBrief = (g) => ({ id: g.id, title: g.title, author: g.author, date: g.date });

  r.get('/meta', (req, res) => res.json({ dataVersion: D.version, drap: { products: D.medicines.length, prices: D.prices.length, source: D.meta.label, date: D.meta.date, sources: D.meta.sources },
    alerts: { count: D.alerts.length, url: D.alertsMeta.url }, reference: { count: D.ref.length, note: D.refNote }, guides: D.guides.length, recordedPacks: D.packs.length,
    shop: { count: D.shop.length, ...D.shopMeta }, cities: Object.keys(D.maps) }));

  // by: all (default) | name | generic | maker | batch | reg; batch looks only at DRAP alert batch numbers
  r.get('/search', (req, res) => {
    const q = String(req.query.q || '').slice(0, 80);
    const by = ['name', 'generic', 'maker', 'batch', 'reg'].includes(req.query.by) ? req.query.by : 'all';
    const none = { q, by, drap: [], reference: [], guides: [], verified: null, alerts: [], shop: [] };
    if (squash(q).length < 2) return res.json(none);
    if (by === 'batch') return res.json({ ...none, alerts: med.alertsByBatch(q).map(({ k, ...a }) => a) });
    if (by === 'maker' || by === 'reg') return res.json({ ...none, drap: med.search(q, 25, by).map(priceSummary), alerts: by === 'maker' ? med.alertsByMaker(q).map(({ k, ...a }) => a) : [] });
    const ref = med.refSearch(q, 6);
    const verified = med.verifiedMedicine(q);
    res.json({ q, by,
      drap: med.search(q, 25, by).map(priceSummary),
      reference: ref.map(({ x, via }) => ({ id: x.id, name: x.n, category: x.c, matched_brand: via || null, brands: x.b.slice(0, 6), prescription: x.rx, hospital_only: !!x.hosp })),
      guides: med.guidesFor(q).map(guideBrief),
      verified: verified.on_verified_list ? { guides: verified.guides, recorded_packs: verified.recorded_packs.map(({ bought, ...p }) => p) } : null,
      alerts: med.alertsFor(q).map(({ k, ...a }) => a),
      shop: med.shopFor(q).slice(0, 12) });
  });

  r.get('/medicine/:reg', (req, res) => {
    const m = med.findReg(req.params.reg); if (!m) return res.status(404).json({ error: 'not_found' });
    const packs = med.latestByPack(m.reg_no).map(({ src, history, ...p }) => ({ ...p, per_unit_pkr: +(p.mrp_pkr / (packUnits(p.pack_size) || 1)).toFixed(2), history: history.map(({ src, ...h }) => h) }));
    const ref = med.refForGeneric(m.generic_salt);
    res.json({ medicine: { ...med.brief(m), composition: m.composition, source: m.src ? { name: m.src.name, date: m.src.date, url: m.src.url, credit: m.src.credit } : null }, packs,
      substitutes: med.substitutes(m.reg_no, 15).map((s) => ({ ...med.brief(s.m), per_unit_pkr: Number.isFinite(s.perUnit) ? +s.perUnit.toFixed(2) : null, packs: s.packs.map(({ src, history, ...p }) => p) })),
      alerts: med.alertsFor(m.brand).map(({ k, ...a }) => a), guides: med.guidesFor(`${m.brand} ${m.strength || ''} ${m.generic_salt}`).map(guideBrief),
      verified: (() => { const v = med.verifiedMedicine(`${m.brand} ${m.strength || ''}`); return v.on_verified_list ? { guides: v.guides, recorded_packs: v.recorded_packs.map(({ bought, ...p }) => p) } : null; })(),
      reference: ref ? med.refPublic(ref) : null });
  });

  r.get('/reference/:id', (req, res) => { const x = D.refById.get(req.params.id); if (!x) return res.status(404).json({ error: 'not_found' });
    res.json({ ...med.refPublic(x), note: D.refNote, guides: med.guidesFor(x.n).map(guideBrief), shop: med.shopFind(x.n, x).slice(0, 12), alerts: x.b.flatMap((b) => med.alertsFor(b)).map(({ k, ...a }) => a) }); });

  r.get('/guides', (req, res) => res.json(D.guides.map(guideBrief)));
  r.get('/guides/:id', (req, res) => { const g = D.guides.find((x) => x.id === req.params.id); if (!g) return res.status(404).json({ error: 'not_found' }); res.json(g); });
  r.get('/alerts', (req, res) => res.json({ source: D.alertsMeta.source, url: D.alertsMeta.url, items: D.alerts.map(({ k, ...a }) => a) }));
  r.get('/verified', (req, res) => res.json(med.verifiedMedicine('')));
  r.get('/conditions', (req, res) => res.json(med.medsForCondition(String(req.query.q || '').slice(0, 80))));

  /* is a shop charging more than DRAP's maximum retail price? */
  r.post('/price-check', (req, res) => {
    const { reg_no, pack_size, price } = req.body || {}; const m = med.findReg(reg_no); const p = +price;
    if (!m) return res.status(404).json({ error: 'not_found' });
    if (!(p > 0)) return res.status(400).json({ error: 'bad_price' });
    const pack = med.latestByPack(m.reg_no).find((x) => x.pack_size === pack_size);
    if (!pack) return res.status(400).json({ error: 'unknown_pack', packs: med.latestByPack(m.reg_no).map((x) => x.pack_size) });
    const status = p > pack.mrp_pkr * 1.0001 ? 'ABOVE_MRP' : p < pack.mrp_pkr * 0.6 ? 'VERY_LOW' : 'OK';
    res.json({ status, medicine: med.brief(m), pack_size, mrp_pkr: pack.mrp_pkr, effective_from: pack.effective_from, source: pack.source, price_pkr: p, difference_pkr: +(p - pack.mrp_pkr).toFixed(2) });
  });

  /* pharmacy map data (OpenStreetMap exports), if any were built */
  r.get('/pharmacies/:city', (req, res) => { const m = D.maps[req.params.city]; if (!m) return res.status(404).json({ error: 'not_found' }); res.json(m); });
  return r;
}
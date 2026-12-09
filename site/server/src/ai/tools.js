// The chatbot's tools: the AI can only get registration, prices, alerts and guides through these,
// never from its own memory. Same tools as the DawaGuard artifact.
import { squash } from '../lib/text.js';

export function makeTools(D, med) {
  const dataTag = { data_source: D.meta.label, as_of: D.meta.date };
  const t = (name, description, properties, required, run) => ({ name, description, input_schema: { type: 'object', properties, required }, run });
  return [
    t('medicine_guide', "Detailed medicine guides written by the DawaGuard team (full product information, dosing tables, FAQ answers and safety rules), e.g. Rigix 10mg (cetirizine). Call this FIRST for any question about a medicine; if it returns a guide, it is your main source.",
      { query: { type: 'string', description: 'brand or ingredient name' } }, ['query'],
      ({ query }) => { const g = med.guidesFor(String(query || ''));
        return g.length ? { guides: g.map((x) => ({ title: x.title, written_by: x.author, date: x.date, text: x.text })) } : { guides: [], note: 'No detailed guide for this medicine; use medicine_reference and lookup_medicine.' }; }),
    t('medicine_reference', "DawaGuard's built-in medicine reference (WHO Essential Medicines List 2025 + medicines commonly sold in Pakistan, with Pakistani brand names). Use for what a medicine or brand is, its uses, how to take it, side effects, warnings and interactions. It does NOT show registration or prices.",
      { query: { type: 'string' } }, ['query'],
      ({ query }) => ({ source: 'DawaGuard medicine reference (WHO EML 2025 + common in Pakistan); general information, not DRAP data',
        matches: med.refSearch(String(query || ''), 3).map(({ x, via }) => ({ ...med.refPublic(x), matched_brand: via || null })) })),
    t('lookup_medicine', "Find medicines in DawaGuard's DRAP data by brand, generic/salt name, or Reg. No. Use first for any registration question.",
      { query: { type: 'string' } }, ['query'],
      ({ query }) => ({ ...dataTag, matches: med.search(String(query || ''), 8).map(med.brief) })),
    t('get_prices', 'DRAP maximum retail prices (MRP) for one Reg. No., by pack size, newest first.',
      { reg_no: { type: 'string' } }, ['reg_no'],
      ({ reg_no }) => ({ ...dataTag, reg_no, prices: med.pricesFor(String(reg_no)).slice(0, 12).map((p) => ({ pack_size: p.pack_size, mrp_pkr: p.mrp_pkr, effective_from: p.effective_from, source: p.source })) })),
    t('find_substitutes', 'Other registered brands with the same salt, strength and dosage form as a Reg. No., cheapest per unit first, with their latest MRP per pack.',
      { reg_no: { type: 'string' } }, ['reg_no'],
      ({ reg_no }) => ({ ...dataTag, for_reg_no: reg_no, substitutes: med.substitutes(String(reg_no), 10).map((s) => ({ ...med.brief(s.m), packs: s.packs.map((p) => ({ pack_size: p.pack_size, mrp_pkr: p.mrp_pkr, effective_from: p.effective_from })) })) })),
    t('check_recall', 'DRAP fake (spurious) and recall alerts for a product name or Reg. No., with an optional batch number. If drap_alerts lists the same batch, tell the user not to use it.',
      { reg_no: { type: 'string' }, batch_no: { type: 'string' }, product_name: { type: 'string' } }, [],
      ({ reg_no, batch_no, product_name }) => ({ source: D.alertsMeta.source || 'DRAP Rapid and Recall Alerts',
        drap_alerts: med.alertsFor(product_name || med.findReg(reg_no)?.brand || '').map((a) => ({ brand: a.brand, product: a.product, batch: a.batch || 'ALL batches', type: a.type, date: a.date, alert_no: a.alert, maker: a.maker,
          same_batch_as_asked: !!(batch_no && a.batch && squash(a.batch) === squash(batch_no)) })) })),
    t('check_batch', "Check one batch number: DRAP fake/recall alerts with that batch, and batches DawaGuard recorded from genuine packs (bought on prescription from a registered pharmacy). A genuine-pack match is good evidence but not proof: batch numbers can be copied.",
      { batch_no: { type: 'string' }, product_name: { type: 'string' } }, ['batch_no'],
      ({ batch_no, product_name }) => { const b = squash(batch_no || '');
        return { batch_no, drap_alerts_with_this_batch: D.alerts.filter((a) => a.batch && squash(a.batch) === b).map((a) => ({ brand: a.brand, product: a.product, type: a.type, date: a.date, alert_no: a.alert })),
          recorded_genuine_packs_with_this_batch: D.packs.filter((k) => squash(k.batch) === b).map((k) => ({ name: k.name, price_on_pack: k.price, source: k.source, added: k.added, same_product_as_asked: product_name ? med.packSameProduct(k, product_name, null, null) : null })),
          other_recorded_batches_for_this_product: product_name ? D.packs.filter((k) => squash(k.batch) !== b && med.packSameProduct(k, product_name, null, null)).map((k) => ({ name: k.name, batch: k.batch })) : [] }; }),
    t('medicines_for_condition', "Medicines in DawaGuard's reference that are used for a condition or symptom (e.g. 'high blood pressure', 'sugar', 'bukhar'), with Pakistani brand names, whether they need a prescription, and any DawaGuard guide. Call this for 'which medicine/tablet for X?' questions.",
      { condition: { type: 'string' } }, ['condition'],
      ({ condition }) => med.medsForCondition(condition)),
    t('verified_medicine', "Is a medicine on DawaGuard's VERIFIED list (medicines with a DawaGuard guide, and packs the DawaGuard team bought on prescription from a registered pharmacy)? Returns the guide, the recorded packs (name, price on the pack, batch, where bought, date) and any DRAP alerts. Call for questions like 'is X genuine/verified/safe/original', 'do I need to check the batch of X', a price when DRAP has none, or with an empty query to list every verified medicine.",
      { query: { type: 'string', description: 'brand name with strength if known, e.g. "Brufen 200" or "Ginkgo Focus"; empty to list all' } }, [],
      ({ query }) => med.verifiedMedicine(query)),
    t('shop_prices', 'Selling prices seen at Pakistani online pharmacies (DVAGO, D. Watson, MeriPharmacy, an online-pharmacy dataset). These are shop prices, NOT DRAP prices; dataset rows have no date.',
      { query: { type: 'string' } }, ['query'],
      ({ query }) => ({ note: D.shopMeta.note || 'Shop prices, checked ' + (D.shopMeta.checked || 'date unknown'), checked: D.shopMeta.checked,
        items: med.shopFor(String(query || '')).slice(0, 12).map((x) => ({ shop: x.shop, name: x.name, price_pkr: x.price, regular_pkr: x.regular, in_stock: x.stock, date: x.undated ? 'unknown' : D.shopMeta.checked, link: x.url })) })),
  ];
}

/* run one tool call safely; tool errors go back to the AI as data, never crash the request */
export async function runTool(tools, name, input) {
  const tool = tools.find((x) => x.name === name);
  if (!tool) return { error: `unknown tool ${name}` };
  try { return await tool.run(input || {}); } catch (e) { return { error: String(e?.message || e) }; }
}

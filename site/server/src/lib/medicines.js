// All medicine logic, ported from the DawaGuard artifact so the website behaves the same way.
// createMed(D) binds the functions to the loaded data (see data.js).
import { lc, squash, normSalt, arr, rs, fieldMatch, strengthMatch, nearName, sameCompany, formKind, parseExpiry, packUnits, cleanBatch } from './text.js';

const COND_WORDS = [
  [/low\s*(bp|blood\s*pressure)|\bhypotension|bp\s*low|kam\s*bp|لو\s*بلڈ/i, ['low blood pressure', 'hypotension']],
  [/\bbp\b|blood\s*pressure|hypertens|fishar|بلڈ\s*پریشر|فشار/i, ['blood pressure', 'hypertension']],
  [/sugar|diabet|ذیابیطس|شوگر|شکر/i, ['diabetes', 'blood sugar']],
  [/fever|bukhar|بخار/i, ['fever']], [/head\s*ache|sar\s*dard|سر\s*درد|migraine/i, ['headache', 'migraine', 'pain']],
  [/pain|dard|درد/i, ['pain']], [/cough|khansi|کھانسی/i, ['cough']], [/cold|nazla|zukam|flu\b|نزلہ|زکام/i, ['cold', 'runny nose', 'flu']],
  [/allerg|kharish|itch|خارش|الرجی/i, ['allerg', 'itch']], [/acid|tezab|heart\s*burn|gas\b|ulcer|reflux|تیزابیت|گیس|معدہ/i, ['acid', 'heartburn', 'ulcer', 'reflux']],
  [/diarr|dast|loose\s*motion|دست|اسہال/i, ['diarrh']], [/vomit|ulti|nausea|qay|متلی|الٹی|قے/i, ['vomit', 'nausea']],
  [/constipat|qabz|قبض/i, ['constipation']], [/infection|antibiotic|انفیکشن/i, ['infection']], [/anxi|ghabrah|گھبراہٹ/i, ['anxiety']],
  [/depress|udaasi|ڈپریشن/i, ['depress']], [/sleep|neend|insomnia|نیند/i, ['sleep', 'insomnia']], [/cholest|چکنائی|کولیسٹرول/i, ['cholesterol']],
  [/asthma|dama|دمہ/i, ['asthma']], [/thyroid|تھائیرائیڈ/i, ['thyroid']], [/malaria|ملیریا/i, ['malaria']], [/worm|keeray|کیڑے/i, ['worm']],
  [/period|menstru|حیض|ماہواری/i, ['period', 'menstrual']], [/fung|daad|داد/i, ['fung']], [/epilep|fits|mirgi|مرگی/i, ['epilep', 'seizure']],
  [/heart\s*fail|angina|chest\s*pain|دل/i, ['heart', 'angina']], [/urine|peshab|uti\b|پیشاب/i, ['urinary', 'urine']], [/travel|motion\s*sick|safar/i, ['motion sickness', 'travel']],
];

export function createMed(D) {
  const nameStr = (m) => m.brand + (m.strength && !squash(m.brand).includes(squash(m.strength)) ? ' ' + m.strength : '');
  const brief = (m) => ({ reg_no: m.reg_no, brand: m.brand, generic_salt: m.generic_salt, strength: m.strength, dosage_form: m.dosage_form, manufacturer: m.manufacturer });

  /* ---- DRAP list */
  /* by: all | name (brand) | generic | maker (manufacturer) | reg (DRAP registration number) */
  function search(q, n = 25, by = 'all') {
    q = String(q || ''); const s = lc(q).trim(), sq = squash(q);
    if (!sq) return [];
    const out = [], on = (k) => by === 'all' || by === k;
    for (const m of D.medicines) {
      let sc = 0; const b = lc(m.brand), g = lc(m.generic_salt);
      if (on('reg')) { if (m.reg_no === q.trim()) sc = 100; else if (squash(m.reg_no).includes(sq) && /^\d/.test(sq)) sc = 70; }
      if (on('name')) { if (b.startsWith(s)) sc = Math.max(sc, 90); else if (squash(b).includes(sq)) sc = Math.max(sc, 70); }
      if (on('generic')) { if (g.startsWith(s)) sc = Math.max(sc, 65); else if (squash(g).includes(sq)) sc = Math.max(sc, 55); }
      if (by === 'maker') { const mk = lc(m.manufacturer); if (mk.startsWith(s)) sc = 80; else if (squash(mk).includes(sq)) sc = 60; }
      if (sc) out.push([sc, m]);
    }
    return out.sort((a, b) => b[0] - a[0] || lc(a[1].brand).localeCompare(lc(b[1].brand))).slice(0, n).map((x) => x[1]);
  }
  const pricesFor = (reg) => (D.pricesByReg.get(reg) || []).slice().sort((a, b) => lc(a.pack_size).localeCompare(lc(b.pack_size)) || b.effective_from.localeCompare(a.effective_from));
  function latestByPack(reg) {
    const m = new Map();
    for (const p of pricesFor(reg)) { const cur = m.get(p.pack_size); if (!cur) m.set(p.pack_size, { ...p, history: [p] }); else cur.history.push(p); }
    return [...m.values()];
  }
  function substitutes(reg, n = 15) {
    const m = D.byReg.get(reg); if (!m) return [];
    return D.medicines.filter((x) => x.reg_no !== reg && normSalt(x.generic_salt) === normSalt(m.generic_salt) && squash(x.strength) === squash(m.strength) && squash(x.dosage_form) === squash(m.dosage_form))
      .map((x) => { const packs = latestByPack(x.reg_no); const per = packs.map((p) => p.mrp_pkr / (packUnits(p.pack_size) || 1)).filter(Number.isFinite); return { m: x, packs, perUnit: per.length ? Math.min(...per) : Infinity }; })
      .sort((a, b) => a.perUnit - b.perUnit).slice(0, n);
  }
  const findReg = (reg) => { const r = String(reg || '').replace(/\s+/g, ''); if (!r) return null;
    return D.byReg.get(r) || (/^\d+$/.test(r) ? D.medicines.find((x) => /^\d+$/.test(x.reg_no) && x.reg_no.replace(/^0+/, '') === r.replace(/^0+/, '')) : null) || null; };

  /* ---- DRAP alerts */
  /* DRAP alerts for a batch number (exact, or part of it from 3 characters) or a manufacturer name */
  function alertsByBatch(q) {
    const s = squash(q); if (s.length < 2) return [];
    return D.alerts.filter((a) => String(a.batch || '').split(/[,;/]+/).map(squash).some((b) => b && (b === s || (s.length >= 3 && b.includes(s)))));
  }
  function alertsByMaker(q) { const s = squash(q); return s.length < 3 ? [] : D.alerts.filter((a) => squash(a.maker).includes(s)); }
  function alertsFor(name) {
    const s = squash(name); if (s.length < 4) return [];
    return D.alerts.filter((a) => a.k.length >= 4 && (s.startsWith(a.k) || a.k.startsWith(s)));
  }

  /* ---- team guides */
  function guidesFor(q) {
    const s = squash(q); if (s.length < 4) return [];
    // the question must name the whole brand ("Panadol Extra", not just "Panadol") or every ingredient of a combination
    return D.guides.filter((g) => [...g.brands, ...g.generics].some((n) => n.split('+').map(squash).filter(Boolean).every((k) => k.length >= 4 && s.includes(k))));
  }
  /* a scanned pack whose brand (and strength) is one of the guides: a verified medicine, no batch needed */
  function verifiedGuide(read) {
    if (!read || read.is_loose === true || !read.brand) return null;
    const s = squash([read.brand, read.strength, read.generic_salt, read.manufacturer].filter(Boolean).join(' '));
    return D.guides.find((g) => g.brands.some((n) => n.split('+').map(squash).filter(Boolean).every((k) => k.length >= 3 && s.includes(k)))
      && (() => { const mg = /(\d+(?:\.\d+)?)mg/.exec(g.id); return !mg || !read.strength || strengthMatch(read.strength, mg[1] + 'mg') !== false; })()) || null;
  }

  /* ---- recorded genuine packs (bought on prescription from a registered pharmacy) */
  function packSameProduct(k, brand, strength, m) {
    if (k.reg_no && m && String(m.reg_no) === String(k.reg_no)) return true;
    if (!squash(k.brand) || ![brand, m?.brand].filter((x) => squash(x).length >= 3).some((b) => nearName(k.brand, b))) return false;
    return !k.strength || !(strength || m?.strength) || strengthMatch(k.strength, strength || m?.strength) !== false;
  }
  function knownBatch(batch, brand, strength, m) {
    if (!batch) return { same: null, other: null, unknown: null };
    const hits = D.packs.filter((k) => squash(k.batch) === squash(batch));
    if (!squash(brand || m?.brand || '')) return { same: null, other: null, unknown: hits[0] || null };
    return { same: hits.find((k) => packSameProduct(k, brand, strength, m)) || null, other: hits.find((k) => !packSameProduct(k, brand, strength, m)) || null, unknown: null };
  }
  const packsForProduct = (read) => D.packs.filter((k) => packSameProduct(k, read.brand, read.strength, null));

  /* is a medicine (by name) on DawaGuard's verified list? Used by search and the chatbot. */
  function verifiedMedicine(query) {
    const q = squash(query || '');
    const rule = "on_verified_list = this is a real medicine that DawaGuard has checked (a team guide or a pack bought on prescription from a registered pharmacy). A pack is still unsafe if it is expired, damaged or unsealed, or if drap_alerts lists that product, form or batch. DawaGuard can't see the user's own pack: to check it they can scan it in the Scan tab. Mention batch numbers only if the user asked about a batch.";
    if (!q) return { rule, guides: D.guides.map((g) => g.title), recorded_packs: D.packs.map((k) => ({ name: k.name, price_on_pack_pkr: k.price, batch: k.batch, added: k.added })) };
    let g = D.guides.filter((x) => x.brands.some((n) => n.split('+').map(squash).filter(Boolean).every((k) => k.length >= 3 && q.includes(k))));
    const g2 = g.filter((x) => { const mg = /(\d+(?:\.\d+)?)mg/.exec(x.id), qs = /(\d+(?:\.\d+)?)\s*mg/.exec(String(query)); return !mg || !qs || mg[1] === qs[1]; });
    const qb = q.replace(/\d.*$/, '');
    const k = D.packs.filter((x) => { const b = squash(x.brand).replace(/e$/, ''); return b.length >= 3 && (q.includes(b) || (qb.length >= 4 && b.includes(qb)))
      && (!x.strength || !/\d/.test(String(query)) || strengthMatch(x.strength, String(query).match(/\d+(?:\.\d+)?\s*mg/i)?.[0] || '') !== false); });
    if (!g2.length && !g.length) g = D.guides.filter((x) => x.brands.some((n) => { const base = squash(n.replace(/\d.*$/, '')); return base.length >= 3 && q.includes(base); }));
    return { query, on_verified_list: g2.length + k.length > 0, rule,
      guides: g2.map((x) => ({ title: x.title, written_by: x.author, date: x.date, note: 'call medicine_guide for the full text' })),
      recorded_packs: k.map((x) => ({ name: x.name, price_on_pack_pkr: x.price, batch: x.batch, bought: x.source, added: x.added })),
      not_matched_note: !g2.length && g.length ? `Guide exists only for ${g.map((x) => x.title).join(', ')} (different strength), so this strength is not on the verified list.` : undefined,
      drap_alerts: alertsFor(String(query || '')).map((a) => ({ brand: a.brand, product: a.product, batch: a.batch || 'ALL batches', type: a.type, date: a.date })) };
  }

  /* ---- medicine reference (WHO EML 2025 + common in Pakistan) */
  function refSearch(q, n = 10) {
    const s = squash(q); if (s.length < 2) return [];
    const out = [];
    for (const x of D.ref) {
      let sc = 0, via = '';
      for (const b of x.b) { const k = squash(b); if (k === s) { sc = 100; via = b; } else if (k.startsWith(s) && sc < 88) { sc = 88; via = b; } }
      for (const k of x.keys) { if (k === s) sc = Math.max(sc, 98); else if (k.startsWith(s)) sc = Math.max(sc, 86); else if (s.length >= 4 && k.includes(s)) sc = Math.max(sc, 62); }
      if (!sc && s.length >= 4 && squash(x.c).includes(s)) sc = 40;
      if (sc) out.push({ sc: sc - (x.hosp ? 6 : 0), x, via: sc >= 88 ? via : '' });
    }
    return out.sort((a, b) => b.sc - a.sc).slice(0, n);
  }
  function refForGeneric(generic) {
    const g = squash(generic); if (!g) return null;
    const parts = lc(generic).split(/\s*(?:\+|,|&|\/)\s*/).map(squash).filter(Boolean);
    let best = null;
    for (const x of D.ref) { if (x.hosp) continue;
      if (x.keys.includes(g) || x.keys.some((k) => k.length >= 6 && (g === k || (parts.length === 1 && g.startsWith(k))))) return x;
      if (!best && parts.length > 1 && x.keys.some((k) => k === squash(parts.join('')))) best = x; }
    return best;
  }
  const refPublic = (x) => ({ id: x.id, name: x.n, category: x.c, brands: x.b, used_for: x.u, how_to_take: x.h, side_effects: x.s, warnings: x.w, avoid_with: x.a, storage: x.st, prescription: x.rx, who_essential: !!x.who, hospital_only: !!x.hosp });

  /* ---- online shop prices (not DRAP prices) */
  function shopFind(q, refItem) {
    const s = squash(q);
    return D.shop.filter((x) => (refItem && x.g === refItem.id) || (s.length >= 3 && x.k.includes(s)))
      .sort((a, b) => !!a.undated - !!b.undated || a.name.localeCompare(b.name) || a.price - b.price).slice(0, 24)
      .map(({ k, ...x }) => x);
  }
  const shopFor = (q) => { const top = refSearch(q)[0]; return shopFind(q, top && squash(top.via || top.x.n) === squash(q) ? top.x : null); };

  /* ---- "which medicines are used for X?" */
  function medsForCondition(text) {
    const q = String(text || '').toLowerCase(); let terms = [];
    for (const [re, ts] of COND_WORDS) if (re.test(q)) { terms = ts; break; }
    if (!terms.length) terms = q.split(/[^a-z]+/).filter((w) => w.length >= 4);
    const low = terms.includes('low blood pressure'), seen = new Set(), out = [];
    for (const [id, n, c, u, b, rx, hosp] of D.conditions) {
      if (seen.has(id)) continue; const C = c.toLowerCase(), U = u.toLowerCase().replace(/hay fever/g, 'hay-allergy');
      let sc = 0; for (const t of terms) { if (C.includes(t)) sc += 3; else if (U.split(/[.,;]/)[0].includes(t)) sc += 2; else if (U.includes(t)) sc += 1; }
      if (!low && /low blood (pressure|sugar)|hypoglyc/.test(U.split(/[.;]/)[0]) && !/high blood|diabetes\b(?! emerg)/.test(U.split(/[.;]/)[0].replace(/low blood sugar in diabetes/, ''))) sc = 0;
      if (sc) { seen.add(id); out.push({ sc, generic: n, category: c, used_for: u, pakistani_brands: b, prescription_only: rx === 'yes', hospital_only: hosp, dawaguard_guides: guidesFor(n).map((g) => g.title) }); }
    }
    out.sort((a, b) => (a.hospital_only - b.hospital_only) || (b.sc - a.sc) || (b.dawaguard_guides.length - a.dawaguard_guides.length));
    return { condition_terms: terms, medicines: out.slice(0, 14).map(({ sc, ...x }) => x) };
  }

  /* ---- scanner: does the photo name a medicine DawaGuard knows? enough detail to check? */
  // the name as printed often carries the strength or form ("Panadol 500mg Tablets"): match without them too
  const brandKeys = (b) => { const full = squash(b); const bare = squash(String(b || '').replace(/\b(film[- ]?coated|tablets?|caplets?|capsules?|tabs?|caps?)\b/gi, ' ').replace(/\s\d[\d.,/+\s]*(mg|mcg|g|ml|iu|%)?.*$/i, ''));
    return [...new Set([full, bare].filter((k) => k.length >= 3))]; };
  const sameName = (x, keys) => keys.includes(squash(x.brand)) || keys.includes(squash(x.base));
  const refByBrand = (b) => { const keys = brandKeys(b); return keys.length ? D.ref.find((x) => x.b.some((n) => keys.includes(squash(n)))) || null : null; };
  // the genuine reference pack for what the photo shows (same name; same strength and form when both are known)
  function refPackFor(read) {
    if (!read?.brand || !D.refPacks?.length) return null;
    const keys = brandKeys(read.brand);
    return D.refPacks.find((p) => keys.includes(squash(p.brand))
      && (!read.strength || !p.strength || strengthMatch(read.strength, p.strength) !== false)
      && (!read.dosage_form || !p.form || !formKind(read.dosage_form) || !formKind(p.form) || formKind(read.dosage_form) === formKind(p.form))) || null;
  }
  function identified(read) {
    if (read.is_loose === true || !read.brand) return false;
    const keys = brandKeys(read.brand);
    return !!verifiedGuide(read) || packsForProduct(read).length > 0 || D.medicines.some((x) => sameName(x, keys)) || !!refByBrand(read.brand);
  }
  function isStrong(read) {
    const n = ['brand', 'generic_salt', 'strength', 'dosage_form', 'manufacturer', 'reg_no', 'expiry'].filter((k) => read[k]).length;
    return read.is_loose !== true && !!(read.brand || read.generic_salt) && n >= 3;
  }

  /* ---- scanner checks. Registration is decided ONLY from DRAP data, never from the AI's memory. */
  function runChecks(read, now = Date.now()) {
    const checks = []; const add = (level, text, kind) => checks.push(kind ? { level, text, kind } : { level, text });
    const reg = read.reg_no ? String(read.reg_no).replace(/\s+/g, '') : '';
    let m = null, regStatus;
    if (reg) {
      m = findReg(reg);
      if (m) { regStatus = 'registered'; add('pass', `Found in DawaGuard's DRAP list: ${nameStr(m)} by ${m.manufacturer ?? 'the listed manufacturer'}.`); }
      else { regStatus = 'unconfirmed'; add('info', "This registration number is not in DawaGuard's DRAP list (the list is not complete, so this does not mean it is unregistered). Check it on DRAP's Mehfooz Dawa app."); }
    } else {
      regStatus = 'no_number';
      add('warn', 'No registration number could be read on the pack. Every medicine registered in Pakistan must print one; check the box again.');
    }
    if (!m) {
      const keys = read.brand ? brandKeys(read.brand) : [], rb = keys[keys.length - 1] || '', rs_ = squash(read.strength);
      let byName = keys.length ? D.medicines.filter((x) => sameName(x, keys)) : [];
      // one letter off (Augmentine / Augmentin), but the rest of the name must agree: "Panadol Advance" is not "Panadol CF"
      const rest = (v) => squash(String(v).replace(/^\W*[a-z]+/i, ''));
      if (!byName.length && rb.length >= 6) byName = D.medicines.filter((x) => nearName(x.brand, read.brand) && Math.abs(squash(x.brand).length - rb.length) <= 1 && rest(x.brand) === rest(read.brand));
      // "Caplets" and "Film-coated tablets" are tablets
      const sameForm = (x) => { if (!read.dosage_form || !x.dosage_form) return true; const a = formKind(read.dosage_form), b = formKind(x.dosage_form); return a && b ? a === b : fieldMatch(read.dosage_form, x.dosage_form) !== false; };
      let ex = byName.filter((x) => (!rs_ || strengthMatch(read.strength, x.strength) || squash(x.brand).includes(rs_)) && sameForm(x));
      if (ex.length > 1 && rs_) { const st = ex.filter((x) => strengthMatch(read.strength, x.strength)); if (st.length) ex = st; }
      if (ex.length === 1) { m = ex[0];
        // found by its name: a missing registration number in the photo is usually just the angle, not a warning sign
        const rn = !reg && checks.find((c) => c.level === 'warn' && c.text.startsWith('No registration number could be read'));
        if (rn) { rn.level = 'info'; rn.text = `No registration number in the photo. The genuine pack prints DRAP Reg. No. ${m.reg_no}: check that it is on the box.`; regStatus = 'name_match'; }
        add('info', `The name matches ${nameStr(m)} by ${m.manufacturer ?? ''} in DawaGuard's DRAP list${reg ? ` (DRAP Reg. No. ${m.reg_no}). Compare that number with the one on the pack` : ''}.`); }
      else if (ex.length > 1) add('info', `The name matches ${ex.length} products in DawaGuard's DRAP list (${ex.slice(0, 3).map((x) => x.brand).join(', ')}${ex.length > 3 ? '…' : ''}). Check the strength on the pack.`);
      else if (read.brand) { const r = refByBrand(read.brand);
        if (r) add('info', `${read.brand} (${r.n}) is in DawaGuard's medicine information, but not yet in its DRAP list, so its registration can't be confirmed here. Check it on DRAP's Mehfooz Dawa app.`); }
    }
    if (m && regStatus === 'registered') {
      for (const [f, label, lvl] of [['brand', 'Brand', 'fail'], ['generic_salt', 'Active ingredient', 'fail'], ['strength', 'Strength', 'warn'], ['dosage_form', 'Dosage form', 'warn'], ['manufacturer', 'Manufacturer', 'warn']]) {
        const r = f === 'manufacturer' ? (read[f] && m[f] ? sameCompany(read[f], m[f]) : null) : f === 'generic_salt' ? (read[f] && m[f] ? normSalt(read[f]) === normSalt(m[f]) || fieldMatch(read[f], m[f]) : null) : f === 'strength' ? strengthMatch(read[f], m[f]) : fieldMatch(read[f], m[f]);
        if (r === false) { add(lvl, `${label} on the pack ("${read[f]}") does not match the DRAP record ("${m[f]}").`); if (lvl === 'fail') regStatus = 'mismatch'; }
        else if (r === true && f !== 'dosage_form') add('pass', `${label} matches the DRAP record.`);
      }
    }
    const batch = read.batch_no || '';
    if (read.batch_raw) add('warn', `The text read as the batch number ("${read.batch_raw}") doesn't look like a valid batch number. Type the batch number from the pack below.`);
    if (batch && !read.brand && !m) for (const a of D.alerts.filter((a) => a.batch && squash(a.batch) === squash(batch))) add('fail', `DRAP alert (${a.date}): batch ${a.batch} belongs to ${a.type.toLowerCase()} ${a.brand}. Do not use this pack; report it to DRAP.`);
    add('info', batch ? `No recall on record for batch ${batch} (this does not verify the batch).` : 'Batch number not readable, so batch recalls could not be checked.');
    const exp = parseExpiry(read.expiry);
    // a medicine DawaGuard has identified: an expiry just not in the photo is a reminder, not a warning sign
    if (!read.expiry) add(m ? 'info' : 'warn', m ? 'Expiry date not in the photo. Check it on the pack before use, or type it below.' : 'Expiry date not readable. Check it on the pack before use.');
    else if (!exp) add('warn', `Could not understand the expiry "${read.expiry}". Check it on the pack.`);
    else { const days = Math.floor((exp - now) / 864e5); const d = exp.toISOString().slice(0, 7);
      if (days < 0) add('fail', `Expired (${d}). Do not use.`, 'expired'); else if (days < 90) add('warn', `Expires soon (${d}).`); else add('pass', `Not expired (expiry ${d}).`); }
    if (m && read.mrp_printed_pkr) {
      const same = latestByPack(m.reg_no).find((p) => read.pack_size && fieldMatch(p.pack_size, read.pack_size));
      if (same && read.mrp_printed_pkr > same.mrp_pkr * 1.001) add('warn', `Printed price ${rs(read.mrp_printed_pkr)} is above the DRAP price ${rs(same.mrp_pkr)} for ${same.pack_size}.`);
      else if (same) add('pass', `Printed price ${rs(read.mrp_printed_pkr)} is within the DRAP price for ${same.pack_size}.`);
    }
    // an alert for another dosage form (e.g. Risek injection) does not flag a capsule pack, unless the batch itself matches
    const vg = verifiedGuide(read), vk = !vg && read.is_loose !== true ? packsForProduct(read)[0] || null : null;
    const packForm = formKind(read.dosage_form || m?.dosage_form || (vg ? vg.title + ' ' + vg.text.slice(0, 400) : ''));
    const sameBatch = (a) => a.batch && batch && squash(a.batch) === squash(batch);
    const al = alertsFor(read.brand || m?.brand || '').filter((a) => sameBatch(a) || !packForm || !formKind(a.product) || formKind(a.product) === packForm);
    const batchHit = al.some(sameBatch) || (!read.brand && !m && D.alerts.some((a) => a.batch && squash(a.batch) === squash(batch)));
    const dropNoRecall = () => { const i = checks.findIndex((c) => c.text.startsWith('No recall on record for batch')); if (i >= 0) checks.splice(i, 1); };
    if (al.some(sameBatch)) dropNoRecall();
    for (const a of al.filter(sameBatch)) add('fail', `DRAP alert (${a.date}): ${a.brand} batch ${a.batch} was declared ${a.type.toLowerCase()}. This pack has the same batch. Do not use it; report it to DRAP.`);
    const otherAl = al.filter((a) => !sameBatch(a));
    const wholeProduct = otherAl.filter((a) => !a.batch), batchAl = otherAl.filter((a) => a.batch);
    for (const a of wholeProduct) add('fail', `DRAP alert (${a.date}): ${a.brand} was declared ${a.type.toLowerCase()}. Do not use it; report it to DRAP.`);
    if (batchAl.length && !batch) add('fail', `DRAP has found fake or unsafe ${batchAl[0].brand} (batch ${batchAl.map((a) => a.batch).join(', ')}). This pack's batch number could not be read, so do not use it until you have confirmed it is not one of these batches.`);
    else if (batchAl.length) add('info', `Your batch ${batch} is not one of the ${batchAl[0].brand} batches flagged by DRAP (${batchAl.map((a) => a.batch).join(', ')}).`);
    const kb = batchHit ? { same: null, other: null, unknown: null } : knownBatch(batch, read.brand, read.strength, m);
    if (kb.same) {
      dropNoRecall();
      const rn = checks.find((c) => c.level === 'warn' && c.text.startsWith('No registration number could be read'));
      if (rn) { rn.level = 'info'; rn.text = 'No registration number could be read on the pack, but its batch matches a recorded genuine pack.'; }
      add('pass', batchAl.length ? `Batch ${batch} also matches a batch DawaGuard recorded from a genuine ${kb.same.name} pack (${kb.same.added}).`
        : `Batch ${batch} matches a batch DawaGuard recorded from a genuine ${kb.same.name} pack (${kb.same.added}). Batch numbers can be copied, so also check it on Mehfooz Dawa.`);
    } else if (kb.unknown) add('info', `Batch ${batch} is recorded for a genuine ${kb.unknown.name} pack. The medicine name on your pack couldn't be read: if it is ${kb.unknown.name}, the batch matches.`);
    else if (kb.other) add('warn', `Batch ${batch} is recorded for ${kb.other.name}, not for this product. Check the pack carefully.`);
    else if (batch && !batchHit && !batchAl.length) add('info', `Batch ${batch} is not on any DRAP fake or recall alert, but it has not been verified.`);
    if (read.is_loose === true) add('warn', 'These look like loose tablets without the original strip or box. Loose tablets cannot be identified safely from a photo; ask for the original pack.');
    else if (read.retail_price_printed === false) add('warn', 'No retail price could be found on the pack. Medicines sold in Pakistan normally print the retail price.');
    for (const e of arr(read.spelling_errors)) add('warn', `Spelling or grammar mistake on the pack: ${e}. Genuine packs are carefully proofread; this is a common sign of a fake.`);
    for (const c of arr(read.physical_concerns)) add('warn', `Packaging or print quality: ${c}`);
    for (const c of arr(read.expiry_concerns)) add('warn', `The expiry or batch may have been changed: ${c}. Do not use it until a pharmacist has checked it.`);
    for (const c of arr(read.seal_concerns)) add('warn', `Seal or blister: ${c}. Do not use a pack that may have been opened or tampered with.`);
    for (const c of arr(read.registration_concerns)) add('warn', `Registration details: ${c}.`);
    for (const c of arr(read.parts_disagree)) add('warn', `The parts of the pack don't agree: ${c}.`);
    // every batch number and expiry printed on the pack must be the same (box and strip)
    const ocr = (v) => squash(v).replace(/o/g, '0').replace(/[il]/g, '1');      // O/0 and I/1 are easy to misread
    const batches = [...new Map(arr(read.batch_numbers_seen).concat(batch ? [batch] : []).map((b) => [ocr(cleanBatch(b)), cleanBatch(b)])).entries()].filter(([k]) => k.length >= 3);
    if (batches.length > 1) add('warn', `Different batch numbers are printed on this pack (${batches.map(([, v]) => v).join(', ')}). The box and the strip of a genuine pack carry the same batch number. Check the pack with a pharmacist.`);
    const exps = [...new Set(arr(read.expiry_dates_seen).concat(read.expiry ? [read.expiry] : []).map(parseExpiry).filter(Boolean).map((d) => d.toISOString().slice(0, 7)))];
    if (exps.length > 1) add('warn', `Different expiry dates are printed on this pack (${exps.join(', ')}). A genuine pack has one expiry date everywhere. Check the pack with a pharmacist.`);
    const mfg = parseExpiry(read.mfg_date);
    if (mfg && exp) {
      const yrs = (exp - mfg) / (365.25 * 864e5);
      if (yrs <= 0) add('fail', `The expiry date (${read.expiry}) is not after the manufacturing date (${read.mfg_date}). This is a sign of a changed or fake date. Do not use it.`);
      else if (yrs > 5.1) add('warn', `The expiry date is more than 5 years after manufacture (${read.mfg_date} to ${read.expiry}). Most medicines last 2 to 3 years, so the date may have been changed.`);
    }
    if (mfg && mfg - now > 31 * 864e5) add('warn', `The manufacturing date (${read.mfg_date}) is in the future. Check the dates on the pack.`);
    // comparison with DawaGuard's genuine reference pack
    const rp = read.ref_check && D.refPacks?.find((p) => p.id === read.ref_check.id);
    let refOk = null;   // every genuine detail seen, no fake sign: matches DawaGuard's genuine pack
    if (rp) {
      const label = `${rp.brand}${rp.strength ? ' ' + rp.strength : ''}`;
      if (read.ref_check.failed) add('info', `DawaGuard has a genuine ${label} pack to compare with, but the comparison could not be run this time. Scan again to compare.`);
      else {
        const seen = new Map(read.ref_check.marks.map((x) => [x.id, x])), signs = new Map(read.ref_check.fake_signs.map((x) => [x.id, x]));
        for (const k of rp.genuine_marks) {
          const r = seen.get(k.id)?.seen || 'unclear';
          if (r === 'yes') add('pass', `Has ${k.text} (${k.where || 'on the pack'}), like the genuine ${label} pack.`);
          else if (r === 'no') add('fail', `Missing a detail of the genuine ${label} pack: ${k.text} (${k.where || 'on the pack'}). This pack does not match the genuine one. Do not use it; show it to a pharmacist and report it to DRAP.`);
          else add('warn', `Could not check one detail of the genuine ${label} pack: ${k.text} (${k.where || 'on the pack'}). Take a clear photo of that part and scan again.`);
        }
        for (const k of rp.fake_signs) if (signs.get(k.id)?.seen === 'yes') add('fail', `This pack shows a sign found on known fake ${label} packs: ${k.text} (${k.where || 'on the pack'}). Do not use it; report it to DRAP.`);
        // every genuine detail seen: a batch that couldn't be read is something to check, not a reason to call it fake
        const allSeen = rp.genuine_marks.every((k) => seen.get(k.id)?.seen === 'yes') && !rp.fake_signs.some((k) => signs.get(k.id)?.seen === 'yes');
        if (allSeen && rp.genuine_marks.length) {
          refOk = { name: label, by: 'DawaGuard', date: rp.added, ref: true };
          const nb = checks.find((c) => c.level === 'fail' && c.text.includes("This pack's batch number could not be read"));
          if (nb) { nb.level = 'info'; nb.text = `DRAP has found fake ${rp.brand} with batch ${batchAl.map((a) => a.batch).join(', ')}. Check that your pack's batch number is not one of these.`; }
        }
        add('info', `Compared with DawaGuard's record of a genuine ${label} pack (${rp.source}, ${rp.added}).`);
      }
    }
    // verified list: medicines with a team guide or a recorded genuine pack need no batch or reg. number
    const vf = vg ? { name: vg.title, by: vg.author, date: vg.date, guideId: vg.id } : vk ? { name: vk.name, by: 'DawaGuard', date: vk.added, pack: { name: vk.name, price: vk.price, batch: vk.batch } } : refOk;
    const realFail = checks.some((c) => c.level === 'fail' && c.kind !== 'expired');
    if (vf && !realFail) {
      for (const c of checks) {
        if (c.text.startsWith('No registration number could be read')) { c.level = 'info'; c.text = "No registration number read. Not needed: this medicine is on DawaGuard's verified list."; }
        else if (c.text.startsWith('Batch number not readable')) c.text = "Batch number not needed: this medicine is on DawaGuard's verified list.";
        else if (c.text.startsWith('Expiry date not readable')) { c.level = 'info'; c.text = 'Expiry date not readable in the photo. Check it on the pack before use.'; }
        else if (c.text.startsWith('The text read as the batch number')) c.level = 'info';
      }
      checks.unshift({ level: 'pass', text: vf.ref ? `Verified: this pack matches DawaGuard's genuine ${vf.name} pack.` : `Verified: ${vf.name} is on DawaGuard's verified medicine list (added by ${vf.by}, ${vf.date}). No batch number needed.` });
      if (regStatus === 'no_number' || regStatus === 'unconfirmed' || regStatus === 'name_match') regStatus = 'verified';
    }
    const verdict = realFail ? 'DO_NOT_USE' : checks.some((c) => c.kind === 'expired') ? 'EXPIRED' : vf ? 'VERIFIED' : checks.some((c) => c.level === 'warn') ? 'CAUTION' : 'NO_WARNINGS';
    return { verdict, checks, regStatus, medicine: m ? { ...brief(m), packs: latestByPack(m.reg_no).map(({ history, src, ...p }) => p) } : null,
      knownPack: kb.same ? { name: kb.same.name, price: kb.same.price, batch: kb.same.batch, added: kb.same.added } : null,
      verified: vf && !realFail ? vf : null, alerts: alertsFor(read.brand || m?.brand || '').map(({ k, ...a }) => a),
      guide: vg ? { id: vg.id, title: vg.title } : null };
  }

  return { refPackFor, search, pricesFor, latestByPack, substitutes, findReg, alertsFor, alertsByBatch, alertsByMaker, guidesFor, verifiedGuide, packSameProduct, knownBatch, packsForProduct,
    verifiedMedicine, refSearch, refForGeneric, refPublic, shopFind, shopFor, medsForCondition, identified, isStrong, runChecks, brief, nameStr };
}
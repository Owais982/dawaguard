// Scanner rules: the same cases the DawaGuard artifact was tested with.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { med } from './helpers.js';
import { prepareRead, withBatch, withExpiry } from '../src/lib/scan.js';
import { D } from './helpers.js';

const NOW = Date.UTC(2026, 11, 9);
const scan = (read) => med.runChecks(prepareRead(read), NOW);
const texts = (r) => r.checks.map((c) => c.text).join('\n');
const base = { dosage_form: 'Tablet', expiry: '06/2028', retail_price_printed: true };

const GUIDE_PACKS = [['Rigix', '10mg', 'Tablet'], ['Panadol Extra', '500mg + 65mg', 'Tablet'], ['Calpol', '500mg', 'Tablet'], ['Paracetamol', '500mg', 'Tablet', 'Pharmedic Laboratories'],
  ['Risek', '40mg', 'Capsule'], ['Brufen', '200mg', 'Tablet'], ['Motilium', '10mg', 'Tablet'], ['AZM', '250mg', 'Tablet'], ['Gravinate', '50mg', 'Tablet'], ['Zestril', '10mg', 'Tablet'],
  ['Rivotril', '2mg', 'Tablet'], ['Nuberol Forte', '650mg + 50mg', 'Tablet'], ['Bepsar', '50mg', 'Tablet'], ['Dicloran', '50mg', 'Tablet'], ['Nimesil', '100mg', 'Granules'], ['Ponstan', '250mg', 'Capsule']];

test('all 16 guide medicines without a batch -> VERIFIED, no batch needed', () => {
  for (const [brand, strength, dosage_form, manufacturer] of GUIDE_PACKS) {
    const r = scan({ brand, strength, dosage_form, manufacturer, expiry: '06/2028', retail_price_printed: true });
    assert.equal(r.verdict, 'VERIFIED', `${brand} ${strength}: ${r.verdict}\n${texts(r)}`);
    assert.match(texts(r), /No batch number needed/);
  }
});

test('verified list limits: strength, plain names, DRAP alerts, expiry', () => {
  assert.notEqual(scan({ ...base, brand: 'Brufen', strength: '400mg' }).verdict, 'VERIFIED', 'Brufen 400 is not the Brufen 200 guide');
  assert.notEqual(scan({ ...base, brand: 'Panadol', strength: '500mg', manufacturer: 'GSK' }).verdict, 'VERIFIED', 'plain Panadol is not Panadol Extra');
  assert.equal(scan({ brand: 'Risek', strength: '40mg', expiry: '06/2028' }).verdict, 'VERIFIED', 'Risek 40 with form unreadable: capsule guide, injection alert not applied');
  assert.equal(scan({ brand: 'Risek', strength: '40mg', dosage_form: 'IV injection', expiry: '06/2028' }).verdict, 'DO_NOT_USE', 'Risek 40 injection: DRAP fake batch alert');
  const exp = scan({ ...base, brand: 'Rigix', strength: '10mg', expiry: '01/2024' });
  assert.equal(exp.verdict, 'EXPIRED'); assert.ok(exp.verified, 'still shown as a verified medicine');
  assert.doesNotMatch(texts(exp), /report it to DRAP/);
  const noExp = scan({ ...base, brand: 'Rigix', strength: '10mg', expiry: null });
  assert.equal(noExp.verdict, 'VERIFIED'); assert.match(texts(noExp), /Check it on the pack/);
  const blurred = scan({ ...base, brand: 'Dicloran', strength: '50mg', physical_concerns: ['blurred print'] });
  assert.equal(blurred.verdict, 'VERIFIED'); assert.ok(blurred.checks.some((c) => c.level === 'warn' && /blurred print/.test(c.text)), 'smaller problem listed as a warning');
});

test('recorded genuine packs: Vitamax, Ginkgo Focus (expired), Augmentin batch', () => {
  assert.equal(scan({ brand: 'Vitamax Women', expiry: '06/2028' }).verdict, 'VERIFIED');
  const g = scan({ brand: 'Ginkgo Focus', strength: 'Ginkgo Biloba Extract 120 mg, Panax Ginseng Extract 150 mg per tablet', dosage_form: 'Tablet', batch_no: 'GKF032', expiry: '10/2026', mrp_printed_pkr: 1150 });
  assert.equal(g.verdict, 'EXPIRED'); assert.equal(g.regStatus, 'verified'); assert.ok(g.knownPack);
  const fixed = withExpiry(med, g.read || { brand: 'Ginkgo Focus', batch_no: 'GKF032', expiry: '10/2026' }, '10/2028');
  assert.equal(fixed.verdict, 'VERIFIED'); assert.equal(fixed.read.expiry_typed, true);
  assert.equal(withExpiry(med, { brand: 'Ginkgo Focus' }, 'abc').status, 'expiry_error');
  const aug = scan({ ...base, brand: 'Augmentin', strength: '625mg', batch_no: '792P' });
  assert.equal(aug.verdict, 'VERIFIED'); assert.ok(aug.knownPack);
  assert.equal(scan({ ...base, brand: 'Augmentin', strength: '625mg' }).verdict, 'DO_NOT_USE', 'no batch + DRAP fake Augmentin batches -> confirm first');
});

test('Entamizole: near names, spaces in batch, Ltd vs Limited, strip marked loose', () => {
  for (const read of [
    { ...base, brand: 'Entamizole DS', generic_salt: 'Diloxanide Furoate, Metronidazole', strength: 'Diloxanide Furoate 500mg, Metronidazole 400mg', batch_no: '872624XV', reg_no: '008162', manufacturer: 'Abbott Laboratories (Pakistan) Ltd.' },
    { ...base, brand: 'Entamizol DS', strength: '500mg/400mg', batch_no: '872624XV' },
    { ...base, brand: 'Entamizole DS', strength: '500mg + 400mg', batch_no: '872624 XV' },
    { ...base, brand: 'Entamizole DS', strength: '500mg + 400mg', batch_no: '872624XV', is_loose: true }]) {
    const r = scan(read);
    assert.equal(r.verdict, 'VERIFIED', `${JSON.stringify(read)}\n${texts(r)}`);
    assert.doesNotMatch(texts(r), /not for this product|does not match the DRAP record/);
  }
});

test('registered product checks and price above DRAP MRP', () => {
  const r = scan({ ...base, brand: 'Risek', strength: '20 mg', dosage_form: 'Capsule', generic_salt: 'Omeprazole', reg_no: '019364', expiry: '06/2028', pack_size: "2 x 7's", mrp_printed_pkr: 1500 });
  assert.equal(r.regStatus, 'registered'); assert.equal(r.medicine.brand, 'Risek');
  assert.match(texts(r), /above the DRAP price/);
  const bad = scan({ ...base, brand: 'Risek', generic_salt: 'Ibuprofen', reg_no: '19364' });
  assert.equal(bad.verdict, 'DO_NOT_USE'); assert.equal(bad.regStatus, 'mismatch');
});

test('typed batch flow: refused for unknown products, accepted for strong reads and alert batches', () => {
  assert.equal(withBatch(D, med, { brand: 'Zyxorin' }, 'AB1234').status, 'refused');
  assert.equal(withBatch(D, med, { brand: 'Zyxorin' }, '12/2027').status, 'batch_error');
  const alertBatch = D.alerts.find((a) => a.batch).batch;
  assert.equal(withBatch(D, med, { expiry: '06/2028' }, alertBatch).verdict, 'DO_NOT_USE', 'name unreadable + DRAP alert batch');
  assert.equal(withBatch(D, med, { brand: 'Zyxorin', generic_salt: 'Paracetamol', strength: '500mg', expiry: '06/2028' }, 'AB1234').status, 'result');
});

test('Panadol 500 found by name however the pack prints it; Panadol Ultra known from medicine info', () => {
  const base = { generic_salt: 'Paracetamol', strength: '500mg', expiry: '12/2099' };
  for (const r of [{ brand: 'Panadol', dosage_form: 'Tablets' }, { brand: 'Panadol 500mg', dosage_form: 'Tablet' }, { brand: 'Panadol', dosage_form: 'Caplets' }, { brand: 'Panadol', dosage_form: 'Film coated tablets', reg_no: '000498' }]) {
    const o = med.runChecks({ ...base, ...r });
    assert.equal(o.medicine?.reg_no, '101138', JSON.stringify(r));
    assert.ok(med.identified({ ...base, ...r }));
  }
  assert.equal(med.runChecks({ ...base, brand: 'Panadol', reg_no: '000498' }).regStatus, 'unconfirmed');
  const adv = med.runChecks({ ...base, brand: 'Panadol Advance', dosage_form: 'Tablets' });
  assert.equal(adv.medicine, null, 'a different Panadol product is not matched by its first word');
  const u = { brand: 'Panadol Ultra', generic_salt: 'Paracetamol + Ibuprofen', strength: '250mg + 125mg', dosage_form: 'Tablets', expiry: '12/2099' };
  assert.ok(med.identified(u));
  const o = med.runChecks(u);
  assert.equal(o.medicine, null);
  assert.ok(o.checks.some((c) => /Panadol Ultra \(Paracetamol \+ ibuprofen\) is in DawaGuard's medicine information/.test(c.text)));
  assert.equal(med.refSearch('panadol ultra')[0].x.n, 'Paracetamol + ibuprofen');
});

test('pack checks: spelling, changed expiry, seals, registration, parts that disagree, batch and expiry on box vs strip, dates', () => {
  const r = scan({ ...base, brand: 'Dicloran', strength: '50mg', batch_no: 'DC1234', mfg_date: '01/2026',
    spelling_errors: ['"Tablts"'], expiry_concerns: ['sticker over the expiry date'], seal_concerns: ['flap re-glued'],
    registration_concerns: ['Reg. No. label but no number'], parts_disagree: ['strip says Dicloran, box says Dicloren'],
    batch_numbers_seen: ['DC1234', 'DC9876'], expiry_dates_seen: ['06/2028', '06/2027'] });
  const t = texts(r);
  for (const re of [/Spelling or grammar mistake on the pack: "Tablts"/, /expiry or batch may have been changed: sticker/, /Seal or blister: flap re-glued/,
    /Registration details: Reg. No. label/, /parts of the pack don't agree/, /Different batch numbers .*DC1234, DC9876/, /Different expiry dates .*2028-06, 2027-06/]) assert.match(t, re);
  assert.notEqual(r.verdict, 'DO_NOT_USE');
  // O/0 and I/1 misreads are not a different batch
  assert.doesNotMatch(texts(scan({ ...base, brand: 'Dicloran', strength: '50mg', batch_no: 'DC1O34', batch_numbers_seen: ['DC1034', 'dc1o34'] })), /Different batch numbers/);
  // expiry before manufacture: do not use; 7 years: warning
  assert.equal(scan({ ...base, brand: 'Dicloran', strength: '50mg', mfg_date: '08/2028', expiry: '06/2028' }).verdict, 'DO_NOT_USE');
  assert.match(texts(scan({ ...base, brand: 'Dicloran', strength: '50mg', mfg_date: '01/2021', expiry: '06/2028' })), /more than 5 years after manufacture/);
});

test('reference pack (Brexin): genuine mark seen, missing, unclear; other medicines untouched', () => {
  const b = { brand: 'Brexin', generic_salt: 'Piroxicam-beta-cyclodextrin', strength: '20 mg', dosage_form: 'Tablets', manufacturer: 'Chiesi', batch_no: 'BX1234', expiry: '06/2028', retail_price_printed: true };
  assert.equal(med.refPackFor(b)?.id, 'brexin-20mg-tablet');
  assert.equal(med.refPackFor({ ...b, strength: '10 mg' }), null, 'another strength has no reference');
  assert.equal(med.refPackFor({ brand: 'Panadol' }), null);
  const withMark = (seen) => scan({ ...b, ref_check: { id: 'brexin-20mg-tablet', marks: [{ id: 'bml', seen }], fake_signs: [] } });
  const yes = withMark('yes'); assert.notEqual(yes.verdict, 'DO_NOT_USE'); assert.match(texts(yes), /Has the letters "BML" .* like the genuine Brexin 20 mg pack/);
  const no = withMark('no'); assert.equal(no.verdict, 'DO_NOT_USE'); assert.match(texts(no), /Missing a detail of the genuine Brexin 20 mg pack/);
  const un = withMark('unclear'); assert.notEqual(un.verdict, 'DO_NOT_USE'); assert.match(texts(un), /Could not check one detail .* Take a clear photo/);
  assert.match(texts(scan({ ...b, ref_check: { id: 'brexin-20mg-tablet', failed: true } })), /comparison could not be run/);
  // a DRAP fake batch of Brexin is still caught
  assert.equal(scan({ ...b, batch_no: 'W68C', ref_check: { id: 'brexin-20mg-tablet', marks: [{ id: 'bml', seen: 'yes' }] } }).verdict, 'DO_NOT_USE');
});

test('genuine Brexin with the batch not in the photo: check the batch, not "do not use"; fake look-alike stays "do not use"', () => {
  const b = { brand: 'Brexin', strength: '20 mg', dosage_form: 'Scored tablets', manufacturer: 'Chiesi', retail_price_printed: true };
  const real = scan({ ...b, ref_check: { id: 'brexin-20mg-tablet', marks: [{ id: 'bml', seen: 'yes' }] } });
  assert.equal(real.verdict, 'VERIFIED', texts(real)); assert.equal(real.regStatus, 'verified');
  assert.match(texts(real), /Verified: this pack matches DawaGuard's genuine Brexin 20 mg pack/); assert.match(texts(real), /fake Brexin with batch W68C, 1207863. Check that your pack/);
  const fake = scan({ ...b, ref_check: { id: 'brexin-20mg-tablet', marks: [{ id: 'bml', seen: 'no' }] } });
  assert.equal(fake.verdict, 'DO_NOT_USE'); assert.match(texts(fake), /DRAP has found fake or unsafe Brexin .* do not use it/);
  const unsure = scan({ ...b, ref_check: { id: 'brexin-20mg-tablet', marks: [{ id: 'bml', seen: 'unclear' }] } });
  assert.equal(unsure.verdict, 'DO_NOT_USE', 'nothing seen and fake batches exist: as before');
  // Panadol found by name: no warning for a registration number the photo didn't show
  const p = scan({ brand: 'Panadol', strength: '500mg', dosage_form: 'Tablets', expiry: '06/2028', retail_price_printed: true });
  assert.match(texts(p), /genuine pack prints DRAP Reg. No. 101138/); assert.doesNotMatch(texts(p), /Every medicine registered in Pakistan must print one/);
  assert.equal(p.verdict, 'NO_WARNINGS', texts(p)); assert.equal(p.regStatus, 'name_match');
  // a medicine nobody can identify still gets the warnings
  assert.equal(scan({ brand: 'Zyxorin', strength: '5mg', dosage_form: 'Tablets', retail_price_printed: true }).verdict, 'CAUTION');
});

test('packs bought from a verified pharmacy (2026-12-26) show as verified', () => {
  for (const r of [{ brand: 'Ebak', strength: '10mg', dosage_form: 'Tablets' }, { brand: 'Kestine', strength: '10mg', dosage_form: 'Film-coated tablets' },
    { brand: 'Nogerd', strength: '50mg', batch_no: '4498', mfg_date: '08/2025', expiry: '07/2030' }, { brand: 'Myteka', strength: '10mg', batch_no: '160872', expiry: '10/2028' },
    { brand: 'Cosome', dosage_form: 'Syrup', batch_no: '44940', expiry: '10/2028' }, { brand: 'Surbex Z', batch_no: '872470XV', expiry: '06/2027' },
    { brand: 'D-Save', generic_salt: 'Cholecalciferol', strength: '5mg/ml', dosage_form: 'Injection' }]) {
    const o = scan({ retail_price_printed: true, ...r }); assert.equal(o.verdict, 'VERIFIED', r.brand + ': ' + texts(o));
  }
  assert.notEqual(scan({ brand: 'Ebak', strength: '20mg', dosage_form: 'Tablets' }).verdict, 'VERIFIED', 'another strength is not the recorded pack');
});
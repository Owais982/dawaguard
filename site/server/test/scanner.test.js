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

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv, decodeText } from '../src/lib/csv.ts';
import { readXlsx } from '../src/lib/xlsx.ts';
import { readTable } from '../src/lib/table.ts';
import * as N from '../src/lib/normalize.ts';
import { mapColumns } from '../src/importers/common.ts';
import { medicineColumns } from '../src/importers/medicines.ts';
import { parseListing } from '../src/importers/listings.ts';
import { parseShop } from '../src/importers/shops.ts';
import { encrypt, decrypt } from '../src/lib/crypto.ts';
import { interpolate, sqlLiteral } from '../src/db/index.ts';
import { randomBytes } from 'node:crypto';
import { fixture } from './helpers.ts';

describe('CSV parser', () => {
  test('quotes, escaped quotes, embedded newline, CRLF and BOM', () => {
    const rows = parseCsv('﻿a,b,c\r\n1,"x, y","say ""hi"""\r\n2,"line1\nline2",\r\n');
    assert.deepEqual(rows.map((r) => r.fields), [['a', 'b', 'c'], ['1', 'x, y', 'say "hi"'], ['2', 'line1\nline2', '']]);
    assert.deepEqual(rows.map((r) => r.line), [1, 2, 3]);
  });
  test('leading zeros are kept as text', () => {
    assert.equal(parseCsv('reg\n000101\n')[1]!.fields[0], '000101');
  });
  test('detects semicolon and tab delimiters', () => {
    assert.deepEqual(parseCsv('a;b\n1;2')[1]!.fields, ['1', '2']);
    assert.deepEqual(parseCsv('a\tb\n1\t2')[1]!.fields, ['1', '2']);
  });
  test('unclosed quote is an error, not silent data loss', () => {
    assert.throws(() => parseCsv('a,b\n1,"oops\n'), /Unclosed quote/);
  });
  test('non-UTF-8 input falls back to Windows-1252 and says so', () => {
    const d = decodeText(Buffer.from([0x63, 0x61, 0x66, 0xe9])); // "café" in cp1252
    assert.equal(d.encoding, 'windows-1252');
    assert.equal(d.text, 'café');
    assert.equal(decodeText(Buffer.from('ڈیمو', 'utf8')).encoding, 'utf-8');
  });
});

describe('XLSX reader', () => {
  const x = readXlsx(readFileSync(fixture('medicines.sample.xlsx')));
  test('reads the first sheet and reports cell types', () => {
    assert.equal(x.sheet, 'Registered');
    assert.deepEqual(x.rows[1]!.cells[0], { value: '000201', type: 'string' });
    assert.deepEqual(x.rows[2]!.cells[0], { value: '202', type: 'number' });
  });
  test('Urdu text and XML entities survive', () => {
    assert.equal(x.rows[3]!.cells[1]!.value, 'ڈیمو گولی');
    assert.equal(x.rows[5]!.cells[1]!.value, 'Spare & "Quoted" <Name>');
  });
  test('table loader drops blank rows', () => {
    const t = readTable(readFileSync(fixture('medicines.sample.xlsx')), 'm.xlsx');
    assert.equal(t.rows.length, 4);
    assert.equal(t.rows[1]!.cells[0]!.storedAsNumber, true);
  });
  test('named sheet and missing sheet', () => {
    assert.equal(readXlsx(readFileSync(fixture('medicines.sample.xlsx')), 'Notes').rows[0]!.cells[0]!.value, 'This sheet must be ignored');
    assert.throws(() => readXlsx(readFileSync(fixture('medicines.sample.xlsx')), 'Nope'), /not found/);
  });
  test('rejects old .xls and non-zip input', () => {
    assert.throws(() => readTable(Buffer.from('x'), 'old.xls'), /Save As/);
    assert.throws(() => readXlsx(Buffer.from('not a zip at all, definitely not.')), /Not a valid .xlsx/);
  });
});

describe('normalizers', () => {
  test('regNo keeps leading zeros and rejects damaged values', () => {
    assert.deepEqual(N.regNo(' 000101 '), { ok: true, value: '000101' });
    assert.equal(N.regNo('1.01E+05').ok, false);
    assert.equal(N.regNo('101883.0').ok, false);
    assert.equal(N.regNo('000 116').ok, false);
    assert.equal(N.regNo('').ok, false);
    assert.equal(N.regNo('12;DROP').ok, false);
    assert.deepEqual(N.regNo('DRAP-0123/A'), { ok: true, value: 'DRAP-0123/A' });
  });
  test('money', () => {
    assert.deepEqual(N.money('Rs. 1,250.50'), { ok: true, value: 1250.5 });
    assert.deepEqual(N.money('PKR 300'), { ok: true, value: 300 });
    assert.deepEqual(N.money('300/-'), { ok: true, value: 300 });
    assert.deepEqual(N.money(''), { ok: true, value: null });
    assert.equal(N.money('0').ok, false);
    assert.deepEqual(N.money('0', { allowZero: true }), { ok: true, value: 0 });
    assert.equal(N.money('-5').ok, false);
    assert.equal(N.money('12.345').ok, false);
    assert.equal(N.money('abc').ok, false);
  });
  test('dates are day-first (Pakistan) and validated', () => {
    assert.deepEqual(N.date('05/03/2026'), { ok: true, value: '2026-03-05' });
    assert.deepEqual(N.date('05-03-2026'), { ok: true, value: '2026-03-05' });
    assert.deepEqual(N.date('2026-03-05'), { ok: true, value: '2026-03-05' });
    assert.deepEqual(N.date('5-Mar-2026'), { ok: true, value: '2026-03-05' });
    assert.deepEqual(N.date('5 September 2026'), { ok: true, value: '2026-09-05' });
    assert.deepEqual(N.date('46086', { excelSerial: true }), { ok: true, value: '2026-03-05' });
    assert.equal(N.date('46086').ok, false); // a bare number in a CSV is not a date
    assert.equal(N.date('31/02/2026').ok, false);
    assert.equal(N.date('03/15/2026').ok, false); // US order is rejected, not guessed
  });
  test('timestamps without a zone are Pakistan time; explicit zones respected', () => {
    assert.deepEqual(N.timestamp('2026-11-20'), { ok: true, value: '2026-11-19T19:00:00.000Z' });
    assert.deepEqual(N.timestamp('20/11/2026'), { ok: true, value: '2026-11-19T19:00:00.000Z' });
    assert.deepEqual(N.timestamp('2026-11-20 14:30'), { ok: true, value: '2026-11-20T09:30:00.000Z' });
    assert.deepEqual(N.timestamp('2026-11-20T10:00:00Z'), { ok: true, value: '2026-11-20T10:00:00.000Z' });
    assert.equal(N.timestamp('2026-02-30 10:00').ok, false);
  });
  test('booleans incl. Urdu / Roman Urdu', () => {
    assert.deepEqual(N.bool('Yes'), { ok: true, value: true });
    assert.deepEqual(N.bool('out of stock'), { ok: true, value: false });
    assert.deepEqual(N.bool('ہاں'), { ok: true, value: true });
    assert.deepEqual(N.bool('nahi'), { ok: true, value: false });
    assert.equal(N.bool('maybe').ok, false);
  });
  test('url, cold chain, list, text', () => {
    assert.equal(N.url('javascript:alert(1)').ok, false);
    assert.equal(N.url('ftp://x.example').ok, false);
    assert.deepEqual(N.url('https://a.example/p?q=1'), { ok: true, value: 'https://a.example/p?q=1' });
    assert.deepEqual(N.coldChain(''), { ok: true, value: 'unknown' });
    assert.deepEqual(N.coldChain('Yes'), { ok: true, value: 'yes' });
    assert.deepEqual(N.list('Lahore; Karachi, Islamabad'), ['Lahore', 'Karachi', 'Islamabad']);
    assert.equal(N.text('  a    b  '), 'a b');
    assert.equal(N.text('   '), null);
  });
});

describe('column mapping', () => {
  test('maps DRAP-style headers via aliases and reports missing/ignored', () => {
    const m = mapColumns(['Reg. No.', 'Product Name', 'Composition', 'Colour'], medicineColumns);
    assert.equal(m.index.get('reg_no'), 0);
    assert.equal(m.index.get('brand'), 1);
    assert.equal(m.index.get('generic_salt'), 2);
    assert.deepEqual(m.ignored, ['Colour']);
    assert.deepEqual(m.missing, []);
    assert.deepEqual(mapColumns(['Brand'], medicineColumns).missing, ['reg_no', 'generic_salt']);
  });
});

describe('shared form/feed validators', () => {
  test('listing: valid and invalid', () => {
    const ok = parseListing((f) => ({ shop: 'S', listed_name: 'P', price_pkr: 'Rs 100', in_stock: 'yes', reg_no: '000101' })[f]);
    assert.equal(ok.record?.price_pkr, 100);
    assert.equal(ok.record?.reg_no, '000101');
    const bad = parseListing((f) => ({ shop: '', listed_name: 'P', price_pkr: '0', url: 'javascript:x' })[f]);
    assert.equal(bad.record, undefined);
    assert.deepEqual(bad.errors.map((e) => e.field).sort(), ['price_pkr', 'shop', 'url']);
  });
  test('listing: future collected_at rejected', () => {
    const r = parseListing((f) => ({ shop: 'S', listed_name: 'P', price_pkr: '1', collected_at: '2099-01-01' })[f]);
    assert.equal(r.errors[0]?.field, 'collected_at');
  });
  test('shop: bad phone and website', () => {
    const r = parseShop((f) => ({ name: 'X', phone: 'call me', website: 'x.example' })[f]);
    assert.deepEqual(r.errors.map((e) => e.field).sort(), ['phone', 'website']);
  });
});

describe('encryption', () => {
  const key = randomBytes(32);
  test('round trip; different ciphertext each time', () => {
    const a = encrypt('allergic to penicillin', 'profile:1', key);
    const b = encrypt('allergic to penicillin', 'profile:1', key);
    assert.notDeepEqual(a, b);
    assert.equal(decrypt(a, 'profile:1', key).toString(), 'allergic to penicillin');
  });
  test('tampering, wrong context, or wrong key fails', () => {
    const c = encrypt(Buffer.from([1, 2, 3]), 'scan:1', key);
    const t = Buffer.from(c);
    t[t.length - 1]! ^= 1;
    assert.throws(() => decrypt(t, 'scan:1', key));
    assert.throws(() => decrypt(c, 'scan:2', key));
    assert.throws(() => decrypt(c, 'scan:1', randomBytes(32)));
  });
});

describe('psql fallback adapter literal escaping', () => {
  test('quotes are doubled; NUL rejected; bytea hex', () => {
    assert.equal(sqlLiteral("O'Brien'); DROP TABLE x;--"), "'O''Brien''); DROP TABLE x;--'");
    assert.equal(sqlLiteral(null), 'NULL');
    assert.equal(sqlLiteral(Buffer.from([0xde, 0xad])), "'\\xdead'");
    assert.throws(() => sqlLiteral('a\u0000b'));
    assert.equal(interpolate('SELECT $1, $2, $10', [1, 'b', 3, 4, 5, 6, 7, 8, 9, 'ten']), "SELECT '1', 'b', 'ten'");
    assert.throws(() => interpolate('SELECT $2', [1]));
  });
});

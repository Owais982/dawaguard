/**
 * Minimal, dependency-free .xlsx reader (first worksheet, or a named one).
 * Reads shared strings, inline strings, numbers and booleans. It reports each cell's stored type
 * so importers can warn when a registration number was saved as a NUMBER in Excel (which
 * silently drops leading zeros).
 */
import { inflateRawSync } from 'node:zlib';

export interface XlsxCell {
  value: string;
  type: 'string' | 'number' | 'boolean' | 'error' | 'empty';
}
export interface XlsxRow {
  line: number; // Excel row number
  cells: XlsxCell[];
}

function unzip(buf: Buffer): Map<string, Buffer> {
  // Locate End Of Central Directory record.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Not a valid .xlsx file (zip directory not found)');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map<string, Buffer>();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Corrupt .xlsx (bad central directory)');
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const start = localOff + 30 + lNameLen + lExtraLen;
    const data = buf.subarray(start, start + compSize);
    if (method === 0) files.set(name, data);
    else if (method === 8) files.set(name, inflateRawSync(data));
    else throw new Error(`Unsupported zip compression method ${method} in ${name}`);
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

function decodeXml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_m, e: string) => {
    const k = e.toLowerCase();
    if (k === 'amp') return '&';
    if (k === 'lt') return '<';
    if (k === 'gt') return '>';
    if (k === 'quot') return '"';
    if (k === 'apos') return "'";
    return String.fromCodePoint(k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  });
}

/** Concatenate all <t> runs inside an element (handles rich text). */
function textOf(xml: string): string {
  let out = '';
  for (const m of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t(?:\s[^>]*)?\/>/g)) out += decodeXml(m[1] ?? '');
  return out;
}

function colIndex(ref: string): number {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? 'A';
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export function readXlsx(buf: Buffer, sheetName?: string): { sheet: string; rows: XlsxRow[] } {
  const files = unzip(buf);
  const get = (n: string) => files.get(n)?.toString('utf8');
  const workbook = get('xl/workbook.xml');
  if (!workbook) throw new Error('Not a valid .xlsx file (xl/workbook.xml missing)');

  const sheets = [...workbook.matchAll(/<sheet\b[^>]*\/?>/g)].map((m) => ({
    name: decodeXml(/\bname="([^"]*)"/.exec(m[0])?.[1] ?? ''),
    rid: /\br:id="([^"]*)"/.exec(m[0])?.[1] ?? /\bid="([^"]*)"/.exec(m[0])?.[1] ?? '',
  }));
  const chosen = sheetName ? sheets.find((s) => s.name === sheetName) : sheets[0];
  if (!chosen) throw new Error(sheetName ? `Sheet "${sheetName}" not found` : 'Workbook has no sheets');

  const rels = get('xl/_rels/workbook.xml.rels') ?? '';
  let target = '';
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    if (/\bId="([^"]*)"/.exec(m[0])?.[1] === chosen.rid) target = /\bTarget="([^"]*)"/.exec(m[0])?.[1] ?? '';
  }
  const sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  const sheetXml = get(sheetPath);
  if (!sheetXml) throw new Error(`Worksheet file ${sheetPath} missing`);

  const shared = [...(get('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]!));

  const rows: XlsxRow[] = [];
  for (const rm of sheetXml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b([^>]*)\/>/g)) {
    const attrs = rm[1] ?? rm[3] ?? '';
    const line = Number(/\br="(\d+)"/.exec(attrs)?.[1] ?? rows.length + 1);
    const cells: XlsxCell[] = [];
    let next = 0;
    for (const cm of (rm[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ca = cm[1] ?? '';
      const body = cm[2] ?? '';
      const ref = /\br="([A-Z]+\d+)"/.exec(ca)?.[1];
      const idx = ref ? colIndex(ref) : next;
      const t = /\bt="([^"]*)"/.exec(ca)?.[1] ?? 'n';
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let cell: XlsxCell;
      if (t === 's') cell = { value: shared[Number(v)] ?? '', type: 'string' };
      else if (t === 'inlineStr') cell = { value: textOf(body), type: 'string' };
      else if (t === 'str') cell = { value: decodeXml(v ?? ''), type: 'string' };
      else if (t === 'b') cell = { value: v === '1' ? 'TRUE' : 'FALSE', type: 'boolean' };
      else if (t === 'e') cell = { value: decodeXml(v ?? ''), type: 'error' };
      else cell = v === undefined ? { value: '', type: 'empty' } : { value: v, type: 'number' };
      while (cells.length < idx) cells.push({ value: '', type: 'empty' });
      cells[idx] = cell;
      next = idx + 1;
    }
    rows.push({ line, cells });
  }
  return { sheet: chosen.name, rows };
}

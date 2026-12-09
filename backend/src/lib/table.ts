import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { decodeText, parseCsv } from './csv.ts';
import { readXlsx } from './xlsx.ts';

/** One cell, with whether the spreadsheet stored it as a number (XLSX only). */
export interface Cell {
  value: string;
  storedAsNumber: boolean;
}
export interface TableRow {
  line: number;
  cells: Cell[];
}
export interface Table {
  fileName: string;
  sha256: string;
  format: 'csv' | 'xlsx';
  encoding?: string;
  sheet?: string;
  headers: string[];
  headerLine: number;
  rows: TableRow[];
}

export function readTableFile(file: string, opts: { sheet?: string } = {}): Table {
  const buf = readFileSync(file);
  return readTable(buf, path.basename(file), opts);
}

export function readTable(buf: Buffer, fileName: string, opts: { sheet?: string } = {}): Table {
  const sha256 = createHash('sha256').update(buf).digest('hex');
  const ext = path.extname(fileName).toLowerCase();

  let raw: TableRow[];
  let format: Table['format'];
  let encoding: string | undefined;
  let sheet: string | undefined;

  if (ext === '.xlsx' || ext === '.xlsm') {
    const x = readXlsx(buf, opts.sheet);
    format = 'xlsx';
    sheet = x.sheet;
    raw = x.rows.map((r) => ({
      line: r.line,
      cells: r.cells.map((c) => ({ value: c.value, storedAsNumber: c.type === 'number' })),
    }));
  } else if (ext === '.csv' || ext === '.txt' || ext === '.tsv') {
    const d = decodeText(buf);
    format = 'csv';
    encoding = d.encoding;
    raw = parseCsv(d.text, ext === '.tsv' ? '\t' : undefined).map((r) => ({
      line: r.line,
      cells: r.fields.map((f) => ({ value: f, storedAsNumber: false })),
    }));
  } else if (ext === '.xls') {
    throw new Error('Old .xls (Excel 97-2003) files are not supported. Open in Excel and "Save As" .xlsx or .csv (UTF-8).');
  } else {
    throw new Error(`Unsupported file type "${ext}". Use .csv or .xlsx.`);
  }

  const nonEmpty = raw.filter((r) => r.cells.some((c) => c.value.trim() !== ''));
  const header = nonEmpty[0];
  if (!header) throw new Error('File is empty');
  return {
    fileName,
    sha256,
    format,
    encoding,
    sheet,
    headers: header.cells.map((c) => c.value.trim()),
    headerLine: header.line,
    rows: nonEmpty.slice(1),
  };
}

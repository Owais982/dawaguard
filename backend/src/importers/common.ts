import type { Db } from '../db/index.ts';
import type { Cell, Table, TableRow } from '../lib/table.ts';

export interface Issue {
  line: number; // line/row number in the source file (header is the first line)
  field?: string;
  message: string;
  value?: string;
}

export interface ImportReport {
  kind: string;
  fileName: string;
  sha256: string;
  source: string;
  dryRun: boolean;
  status: 'ok' | 'ok_with_errors' | 'rejected' | 'failed';
  format: string;
  encoding?: string;
  sheet?: string;
  columnMap: Record<string, string>; // field -> header used
  ignoredColumns: string[];
  counts: {
    rowsInFile: number;
    valid: number;
    inserted: number;
    updated: number;
    unchanged: number;
    duplicatesSkipped: number;
    rejected: number;
  };
  errors: Issue[];
  warnings: Issue[];
  duplicates: Issue[];
  changes: { key: string; field: string; old: unknown; new: unknown }[];
  notes: string[];
}

export interface ColumnSpec {
  field: string;
  aliases: string[];
  required?: boolean;
}

const norm = (h: string) => h.normalize('NFC').toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, '');

export interface ColumnMapping {
  index: Map<string, number>;
  missing: string[];
  ignored: string[];
  ambiguous: string[];
  used: Record<string, string>;
}

export function mapColumns(headers: string[], spec: ColumnSpec[]): ColumnMapping {
  const index = new Map<string, number>();
  const used: Record<string, string> = {};
  const ambiguous: string[] = [];
  const taken = new Set<number>();
  for (const col of spec) {
    const names = new Set([col.field, ...col.aliases].map(norm));
    const hits = headers.map((h, i) => [norm(h), i] as const).filter(([h]) => names.has(h));
    if (hits.length > 1) ambiguous.push(`${col.field} (columns: ${hits.map(([, i]) => `"${headers[i]}"`).join(', ')})`);
    const hit = hits[0];
    if (hit && !taken.has(hit[1])) {
      index.set(col.field, hit[1]);
      used[col.field] = headers[hit[1]]!;
      taken.add(hit[1]);
    }
  }
  return {
    index,
    used,
    ambiguous,
    missing: spec.filter((c) => c.required && !index.has(c.field)).map((c) => c.field),
    ignored: headers.filter((h, i) => h !== '' && !taken.has(i)),
  };
}

export class RowView {
  constructor(
    readonly row: TableRow,
    private mapping: ColumnMapping,
  ) {}
  get line() {
    return this.row.line;
  }
  cell(field: string): Cell | undefined {
    const i = this.mapping.index.get(field);
    return i === undefined ? undefined : this.row.cells[i];
  }
  raw(field: string): string | undefined {
    return this.cell(field)?.value;
  }
  has(field: string): boolean {
    return this.mapping.index.has(field);
  }
}

export interface Validated<R> {
  line: number;
  key: string; // duplicate-detection key
  record: R;
}

export interface Importer<R> {
  kind: string;
  columns: ColumnSpec[];
  /** Validate one row. Push to ctx.errors and return null to reject it. */
  validate(row: RowView, ctx: ValidateCtx): Validated<R> | null;
  /** Optional file-level checks after all rows are validated (e.g. leading-zero heuristics). */
  afterValidate?(rows: Validated<R>[], ctx: ValidateCtx): void;
  /** Write to the DB. Runs inside a transaction (rolled back on dry-run). */
  write(db: Db, rows: Validated<R>[], ctx: WriteCtx): Promise<void>;
}

export interface ValidateCtx {
  mapping: ColumnMapping;
  errors: Issue[];
  warnings: Issue[];
  table: Table;
}

export interface WriteCtx extends ValidateCtx {
  source: string;
  report: ImportReport;
  importStartedAt: string;
}

export interface RunOptions {
  source?: string;
  dryRun?: boolean;
  /** Reject the whole file if any row has an error. */
  strict?: boolean;
}

class DryRunRollback extends Error {}

const sameRecord = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export async function runImport<R>(db: Db, table: Table, importer: Importer<R>, opts: RunOptions = {}): Promise<ImportReport> {
  const startedAt = new Date().toISOString();
  const mapping = mapColumns(table.headers, importer.columns);
  const report: ImportReport = {
    kind: importer.kind,
    fileName: table.fileName,
    sha256: table.sha256,
    source: opts.source ?? table.fileName,
    dryRun: !!opts.dryRun,
    status: 'ok',
    format: table.format,
    encoding: table.encoding,
    sheet: table.sheet,
    columnMap: mapping.used,
    ignoredColumns: mapping.ignored,
    counts: { rowsInFile: table.rows.length, valid: 0, inserted: 0, updated: 0, unchanged: 0, duplicatesSkipped: 0, rejected: 0 },
    errors: [],
    warnings: [],
    duplicates: [],
    changes: [],
    notes: [],
  };
  if (table.encoding === 'windows-1252') {
    report.warnings.push({ line: 0, message: 'File is not valid UTF-8; read as Windows-1252. Urdu text may be garbled - please export as "CSV UTF-8".' });
  }
  for (const a of mapping.ambiguous) report.warnings.push({ line: table.headerLine, message: `Several columns match ${a}; the first was used` });

  if (mapping.missing.length) {
    report.status = 'rejected';
    report.errors.push({
      line: table.headerLine,
      message: `Missing required column(s): ${mapping.missing.join(', ')}. Found headers: ${table.headers.join(' | ')}`,
    });
    return finish(db, report, startedAt);
  }

  const ctx: ValidateCtx = { mapping, errors: report.errors, warnings: report.warnings, table };
  const validated: Validated<R>[] = [];
  for (const row of table.rows) {
    const v = importer.validate(new RowView(row, mapping), ctx);
    if (v) validated.push(v);
  }
  importer.afterValidate?.(validated, ctx);

  // Duplicates inside the file: identical -> keep first; conflicting -> reject all copies.
  const groups = new Map<string, Validated<R>[]>();
  for (const v of validated) groups.set(v.key, [...(groups.get(v.key) ?? []), v]);
  const unique: Validated<R>[] = [];
  for (const [key, g] of groups) {
    const first = g[0]!;
    if (g.length === 1) {
      unique.push(first);
      continue;
    }
    if (g.every((x) => sameRecord(x.record, first.record))) {
      unique.push(first);
      for (const d of g.slice(1)) {
        report.duplicates.push({ line: d.line, message: `Exact duplicate of line ${first.line} (${key}); skipped` });
        report.counts.duplicatesSkipped++;
      }
    } else {
      const lines = g.map((x) => x.line).join(', ');
      for (const d of g) {
        report.errors.push({ line: d.line, message: `Conflicting duplicate for ${key} on lines ${lines}; none imported - fix the source file` });
      }
    }
  }
  unique.sort((a, b) => a.line - b.line);

  const errorLines = () => new Set(report.errors.filter((e) => e.line > 0).map((e) => e.line));
  if (opts.strict && report.errors.length) {
    report.status = 'rejected';
    report.notes.push('Strict mode: file rejected because it has errors. Nothing was written.');
    report.counts.rejected = errorLines().size;
    return finish(db, report, startedAt);
  }

  const wctx: WriteCtx = { ...ctx, source: report.source, report, importStartedAt: startedAt };
  try {
    await db.transaction(async (tx) => {
      await importer.write(tx, unique, wctx);
      if (opts.dryRun) throw new DryRunRollback();
    });
  } catch (e) {
    if (!(e instanceof DryRunRollback)) {
      report.status = 'failed';
      report.errors.push({ line: 0, message: `Database error, nothing was written: ${(e as Error).message}` });
      report.counts.inserted = report.counts.updated = report.counts.unchanged = 0;
      return finish(db, report, startedAt);
    }
    report.notes.push('Dry run: all checks ran inside a transaction that was rolled back. Nothing was written.');
  }
  report.counts.rejected = errorLines().size;
  report.counts.valid = report.counts.inserted + report.counts.updated + report.counts.unchanged;
  report.status = report.errors.length ? 'ok_with_errors' : 'ok';
  return finish(db, report, startedAt);
}

async function finish(db: Db, report: ImportReport, startedAt: string): Promise<ImportReport> {
  report.errors.sort((a, b) => a.line - b.line);
  report.warnings.sort((a, b) => a.line - b.line);
  try {
    await db.query(
      `INSERT INTO import_runs (kind, file_name, file_sha256, source, dry_run, status, counts, report, started_at)
       VALUES ($1, $2, $3, $4, $5::boolean, $6, $7::jsonb, $8::jsonb, $9::timestamptz)`,
      [report.kind, report.fileName, report.sha256, report.source, report.dryRun, report.status, report.counts, report, startedAt],
    );
  } catch (e) {
    report.notes.push(`Could not save the import report to import_runs: ${(e as Error).message}`);
  }
  return report;
}

/** Helper: push an error for a field and return null. */
export function rowError(ctx: ValidateCtx, line: number, field: string, message: string, value?: string): null {
  ctx.errors.push({ line, field, message, value });
  return null;
}

export function chunks<T>(arr: T[], size = 500): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

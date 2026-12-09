/**
 * Usage:
 *   npm run import -- <kind> <file.csv|file.xlsx> [--source "DRAP list Nov 2026"] [--dry-run] [--strict]
 *                     [--sheet "Sheet1"] [--json report.json]
 * kinds: medicines | prices | recalls | shops | listings
 * Exit code: 0 ok, 1 imported with row errors, 2 rejected/failed.
 */
import { writeFileSync } from 'node:fs';
import { connect } from '../db/index.ts';
import { importers, runImport, type ImportReport } from '../importers/index.ts';
import { readTableFile } from '../lib/table.ts';

function parseArgs(argv: string[]) {
  const pos: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const v = argv[i + 1];
      if (['source', 'sheet', 'json'].includes(k) && v !== undefined) {
        flags[k] = v;
        i++;
      } else flags[k] = true;
    } else pos.push(a);
  }
  return { pos, flags };
}

export function formatReport(r: ImportReport, limit = 20): string {
  const L: string[] = [];
  const c = r.counts;
  L.push(`\n=== Import report: ${r.kind} from ${r.fileName}${r.dryRun ? '  [DRY RUN]' : ''} ===`);
  L.push(`Status: ${r.status.toUpperCase()}   Format: ${r.format}${r.encoding ? ` (${r.encoding})` : ''}${r.sheet ? `, sheet "${r.sheet}"` : ''}`);
  L.push(`Source label: ${r.source}`);
  L.push(`Columns used: ${Object.entries(r.columnMap).map(([f, h]) => `${f}<-"${h}"`).join(', ')}`);
  if (r.ignoredColumns.length) L.push(`Ignored columns: ${r.ignoredColumns.join(', ')}`);
  L.push(
    `Rows in file: ${c.rowsInFile} | inserted: ${c.inserted} | updated: ${c.updated} | unchanged: ${c.unchanged} | ` +
      `duplicates skipped: ${c.duplicatesSkipped} | rows rejected: ${c.rejected}`,
  );
  const section = (title: string, items: { line: number; field?: string; message: string; value?: string }[]) => {
    if (!items.length) return;
    L.push(`\n${title} (${items.length}):`);
    for (const i of items.slice(0, limit)) {
      L.push(`  line ${i.line || '-'}${i.field ? ` [${i.field}]` : ''}: ${i.message}${i.value !== undefined ? `  (value: "${i.value}")` : ''}`);
    }
    if (items.length > limit) L.push(`  ... and ${items.length - limit} more (use --json for the full list)`);
  };
  section('ERRORS', r.errors);
  section('DUPLICATES', r.duplicates);
  section('WARNINGS', r.warnings);
  if (r.changes.length) {
    L.push(`\nCHANGED VALUES (${r.changes.length}):`);
    for (const ch of r.changes.slice(0, limit)) L.push(`  ${ch.key} ${ch.field}: ${JSON.stringify(ch.old)} -> ${JSON.stringify(ch.new)}`);
  }
  for (const n of r.notes) L.push(`Note: ${n}`);
  return L.join('\n');
}

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2));
  const [kind, file] = pos;
  const importer = kind ? importers[kind] : undefined;
  if (!importer || !file) {
    console.error(`Usage: npm run import -- <${Object.keys(importers).join('|')}> <file> [--source "..."] [--dry-run] [--strict] [--sheet name] [--json out.json]`);
    process.exit(2);
  }
  const table = readTableFile(file, { sheet: typeof flags.sheet === 'string' ? flags.sheet : undefined });
  const db = await connect();
  try {
    const report = await runImport(db, table, importer, {
      source: typeof flags.source === 'string' ? flags.source : undefined,
      dryRun: !!flags['dry-run'],
      strict: !!flags.strict,
    });
    console.log(formatReport(report));
    if (typeof flags.json === 'string') writeFileSync(flags.json, JSON.stringify(report, null, 2));
    process.exitCode = report.status === 'ok' ? 0 : report.status === 'ok_with_errors' ? 1 : 2;
  } finally {
    await db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(`Import failed: ${(e as Error).message}`);
    process.exit(2);
  });
}

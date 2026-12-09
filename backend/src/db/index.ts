/**
 * Database access.
 *
 * All application code talks to the small `Db` interface below. Two adapters implement it:
 *  - PgDb   (production): the `pg` driver with a connection pool.
 *  - PsqlDb (dev/test fallback): one long-lived `psql` process. Used automatically when the `pg`
 *           package isn't installed. Values are sent as escaped SQL literals.
 *
 * To make both adapters return identical JS values, every row-returning statement is wrapped as
 *   WITH q AS (<sql>) SELECT row_to_json(q)::text FROM q
 * so rows arrive as JSON (booleans, numbers, nulls preserved; timestamps as ISO strings).
 */
import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { env, optionalEnv } from '../config.ts';

export type Row = Record<string, unknown>;

export interface Db {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
  /** Run a multi-statement SQL script (migrations). No parameters. */
  execScript(sql: string): Promise<void>;
  close(): Promise<void>;
}

export class DbError extends Error {
  constructor(message: string, readonly sqlstate?: string) {
    super(message);
  }
}

function returnsRows(sql: string): boolean {
  const s = sql.trim().replace(/^\(+/, '').toLowerCase();
  return s.startsWith('select') || s.startsWith('with') || s.startsWith('values') || /\breturning\b/i.test(sql);
}

function wrap(sql: string): string {
  const body = sql.trim().replace(/;\s*$/, '');
  return returnsRows(body) ? `WITH q AS (${body}) SELECT row_to_json(q)::text AS j FROM q` : body;
}

// ---------------------------------------------------------------- pg adapter (production)

class PgDb implements Db {
  constructor(private pool: any, private client?: any) {}

  async query<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
    const target = this.client ?? this.pool;
    try {
      const res = await target.query(wrap(sql), params.map(pgParam));
      return returnsRows(sql) ? res.rows.map((r: { j: string }) => JSON.parse(r.j) as T) : [];
    } catch (e: any) {
      throw new DbError(e.message, e.code);
    }
  }

  async transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
    if (this.client) return fn(this); // already inside a transaction
    const client = await this.pool.connect();
    const tx = new PgDb(this.pool, client);
    try {
      await client.query('BEGIN');
      const out = await fn(tx);
      await client.query('COMMIT');
      return out;
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  }

  async execScript(sql: string): Promise<void> {
    try {
      await (this.client ?? this.pool).query(sql);
    } catch (e: any) {
      throw new DbError(e.message, e.code);
    }
  }

  async close(): Promise<void> {
    if (!this.client) await this.pool.end();
  }
}

function pgParam(v: unknown): unknown {
  if (v !== null && typeof v === 'object' && !(v instanceof Date) && !Buffer.isBuffer(v)) return JSON.stringify(v);
  return v;
}

// ---------------------------------------------------------------- psql adapter (dev/test fallback)

export function sqlLiteral(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? "'true'" : "'false'";
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new DbError(`Cannot send non-finite number ${v}`);
    return `'${v}'`;
  }
  if (v instanceof Date) return `'${v.toISOString()}'`;
  if (Buffer.isBuffer(v)) return `'\\x${v.toString('hex')}'`;
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  if (s.includes('\u0000')) throw new DbError('Text values cannot contain NUL bytes');
  return `'${s.replace(/'/g, "''")}'`;
}

export function interpolate(sql: string, params: unknown[]): string {
  return sql.replace(/\$(\d+)/g, (_m, n: string) => {
    const i = Number(n) - 1;
    if (i < 0 || i >= params.length) throw new DbError(`Missing parameter $${n}`);
    return sqlLiteral(params[i]);
  });
}

const END = '__DG_END__';
const ERR = '__DG_ERR__';

class PsqlDb implements Db {
  private proc: ChildProcessWithoutNullStreams;
  private buf = '';
  private waiting: ((lines: string[]) => void) | null = null;
  private lines: string[] = [];
  private chain: Promise<unknown> = Promise.resolve();
  private inTx = false;

  constructor(private url: string) {
    this.proc = spawn('psql', ['-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=0', url], { stdio: 'pipe' });
    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (d: string) => this.onData(d));
    this.proc.stderr.on('data', () => {}); // errors are read via :LAST_ERROR_MESSAGE
    this.proc.stdin.write("SET standard_conforming_strings = on;\nSET client_encoding = 'UTF8';\n\\pset pager off\n");
  }

  private onData(d: string) {
    this.buf += d;
    let idx: number;
    while ((idx = this.buf.indexOf('\n')) >= 0) {
      const line = this.buf.slice(0, idx);
      this.buf = this.buf.slice(idx + 1);
      if (line === END) {
        const done = this.waiting;
        const out = this.lines;
        this.lines = [];
        this.waiting = null;
        done?.(out);
      } else {
        this.lines.push(line);
      }
    }
  }

  private run(sql: string): Promise<string[]> {
    const task = this.chain.then(
      () =>
        new Promise<string[]>((resolve) => {
          this.waiting = resolve;
          this.proc.stdin.write(`${sql}\n;\n\\echo ${ERR} :ERROR :LAST_ERROR_SQLSTATE :LAST_ERROR_MESSAGE\n\\echo ${END}\n`);
        }),
    );
    this.chain = task.catch(() => {});
    return task;
  }

  async query<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
    const lines = await this.run(wrap(interpolate(sql, params)));
    const status = lines.find((l) => l.startsWith(ERR + ' '));
    const rows = lines.filter((l) => !l.startsWith(ERR + ' ') && l.trim() !== '');
    if (status) {
      const [, flag, sqlstate, ...msg] = status.split(' ');
      if (flag === 'true') throw new DbError(msg.join(' '), sqlstate);
    }
    return rows.map((l) => JSON.parse(l) as T);
  }

  async transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
    if (this.inTx) return fn(this);
    this.inTx = true;
    try {
      await this.query('BEGIN');
      const out = await fn(this);
      await this.query('COMMIT');
      return out;
    } catch (e) {
      await this.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      this.inTx = false;
    }
  }

  async execScript(sql: string): Promise<void> {
    const r = spawnSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', this.url], { input: sql, encoding: 'utf8' });
    if (r.status !== 0) throw new DbError((r.stderr || 'psql failed').trim());
  }

  async close(): Promise<void> {
    await this.chain;
    this.proc.stdin.end('\\q\n');
    await new Promise((res) => this.proc.once('exit', res));
  }
}

// ---------------------------------------------------------------- factory

export async function connect(url = env('DATABASE_URL')): Promise<Db> {
  const driver = optionalEnv('DB_DRIVER');
  if (driver !== 'psql') {
    try {
      const mod: any = await import('pg' as string);
      const Pool = mod.Pool ?? mod.default?.Pool;
      return new PgDb(new Pool({ connectionString: url, max: 10 }));
    } catch (e) {
      if (driver === 'pg') throw e;
      // pg not installed: fall through to psql fallback.
    }
  }
  const check = spawnSync('psql', ['--version'], { encoding: 'utf8' });
  if (check.status !== 0) throw new Error('Neither the "pg" package nor the psql client is available. Run npm install.');
  if (driver !== 'psql') console.warn('[db] "pg" package not installed - using the psql fallback adapter (dev only).');
  return new PsqlDb(url);
}

export function readSql(file: string): string {
  return readFileSync(file, 'utf8');
}

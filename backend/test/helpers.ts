import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect, type Db } from '../src/db/index.ts';
import { migrate } from '../src/db/migrate.ts';

export const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');
export const fixture = (name: string) => path.join(FIXTURES, name);

/** TEST_DATABASE_URL must point at a throwaway database: it is wiped on every run. */
export const TEST_DB_URL = process.env.TEST_DATABASE_URL;
export const skipDb = TEST_DB_URL ? false : 'set TEST_DATABASE_URL to run database tests';

export async function freshDb(): Promise<Db> {
  if (!TEST_DB_URL) throw new Error('TEST_DATABASE_URL not set');
  if (!/test/i.test(TEST_DB_URL)) throw new Error('Refusing to wipe a database whose URL does not contain "test"');
  const db = await connect(TEST_DB_URL);
  await db.execScript('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await migrate(db);
  return db;
}

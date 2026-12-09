import { connect } from '../db/index.ts';
import { migrate } from '../db/migrate.ts';

const db = await connect();
try {
  const applied = await migrate(db);
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
} finally {
  await db.close();
}

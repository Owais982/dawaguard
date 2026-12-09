// npm run migrate  (uses DATABASE_URL)
import { createDb, migrate } from './index.js';

if (!process.env.DATABASE_URL) { console.error('Set DATABASE_URL first.'); process.exit(1); }
const pool = createDb(process.env.DATABASE_URL, { ssl: process.env.DATABASE_SSL === 'true' });
try { const applied = await migrate(pool); console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.'); }
catch (e) { console.error('Migration failed:', e.message); process.exitCode = 1; }
finally { await pool.end(); }

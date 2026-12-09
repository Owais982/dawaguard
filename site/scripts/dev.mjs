// npm run dev: starts the API server (:8080) and the website (:5173, live reload) together.
// Reads settings from site/.env if it exists. Ctrl+C stops both.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env };
const envFile = join(root, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    const v = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (v !== '' && env[m[1]] === undefined) env[m[1]] = v;   // real environment wins; empty values are skipped
  }
} else console.log('[dev] no .env file: running with defaults (test-mode AI, accounts off). Copy .env.example to .env to change this.');
if (!env.API_URL) env.API_URL = `http://localhost:${env.PORT || 8080}`;   // where the website sends /api in development
if (env.NODE_ENV === 'production') env.NODE_ENV = 'development';   // dev cookies work on http://localhost

const npm = 'npm';
const kids = [
  // server without file-watching: on some Windows PCs antivirus/indexing makes the watcher restart it endlessly.
  // After changing a server file, stop (Ctrl+C) and run npm run dev again. Set DEV_WATCH=1 to watch anyway.
  ['server', ['--prefix', 'server', 'run', process.env.DEV_WATCH === '1' ? 'dev' : 'start'], '\x1b[35m'],
  ['site  ', ['--prefix', 'client', 'run', 'dev'], '\x1b[36m'],
].map(([name, args, color]) => {
  // Windows runs npm through the shell: pass one command string (no separate args), which avoids Node's DEP0190 warning
  const p = process.platform === 'win32' ? spawn(`npm ${args.join(' ')}`, { cwd: root, env, shell: true }) : spawn(npm, args, { cwd: root, env });
  const out = (s) => s.toString().split('\n').filter(Boolean).forEach((l) => console.log(`${color}[${name}]\x1b[0m ${l}`));
  p.stdout.on('data', out); p.stderr.on('data', out);
  p.on('exit', (code) => { console.log(`[${name.trim()}] stopped (${code ?? 'signal'})`); stopAll(); });
  return p;
});
let stopping = false;
function stopAll() { if (stopping) return; stopping = true; for (const k of kids) if (k.exitCode === null) k.kill('SIGTERM'); setTimeout(() => process.exit(0), 500); }
process.on('SIGINT', stopAll); process.on('SIGTERM', stopAll);
console.log(`[dev] website: http://localhost:5173   (API: ${env.API_URL})`);
// Express app: API routes + (in production) the built React website.
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { medicineRoutes } from './routes/medicines.js';
import { aiRoutes } from './routes/ai.js';
import { authRoutes, loadUser } from './routes/auth.js';
import { profileRoutes, saveScanForUser } from './routes/profile.js';
import { pharmacyRoutes } from './routes/pharmacies.js';
import { createOsm } from './lib/osm.js';
import { createMailer } from './lib/mailer.js';
import { createGoogleVerifier, createGoogleAccessVerifier } from './lib/google.js';

const CLIENT_DIST = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'client', 'dist');

export function createApp({ D, med, ai, db = null, config = {}, osm = createOsm(), mailer = createMailer(), verifyGoogle = createGoogleVerifier({ clientId: config.googleClientId }), verifyGoogleAccess = createGoogleAccessVerifier({ clientId: config.googleClientId }) }) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: { directives: {
      'default-src': ["'self'"], 'img-src': ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org'], 'media-src': ["'self'", 'blob:'],
      // Google Maps embed + the "Sign in with Google" button (Google Identity Services)
      'frame-src': ['https://www.google.com', 'https://accounts.google.com/gsi/'], 'connect-src': ["'self'", 'https://accounts.google.com/gsi/'],
      'script-src': ["'self'", 'https://accounts.google.com/gsi/client'], 'style-src': ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
      'font-src': ["'self'", 'data:'], 'object-src': ["'none'"], 'base-uri': ["'self'"], 'form-action': ["'self'"], 'frame-ancestors': ["'none'"],
      'upgrade-insecure-requests': config.production ? [] : null } },
    crossOriginEmbedderPolicy: false,
    // "Sign in with Google" opens a Google popup and checks which site it was opened from
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }));
  // the live scanner needs the camera on this site only; nothing else may use it
  app.use((req, res, next) => { res.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(self)'); next(); });
  app.use(express.json({ limit: '20mb' }));
  app.use(cookieParser());
  app.use(loadUser(db, config));

  const limit = (max) => rateLimit({ windowMs: 60_000, limit: config.rateLimitOff ? 1e9 : max, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'rate_limited' } });
  app.get('/api/health', (req, res) => res.json({ ok: true, ai: ai.name, model: ai.model, database: !!db, dataVersion: D.version }));
  app.get('/api/config', (req, res) => res.json({ mapsKey: config.mapsEmbedKey || null, ai: ai.name, accounts: !!db, requireLogin: !!db && config.requireLogin !== false, googleClientId: db ? config.googleClientId || null : null, emailCodes: mailer.kind }));
  // when accounts are on, the tool is for signed-in users only (sign-up/sign-in, settings and health stay open)
  const requireLogin = !!db && config.requireLogin !== false;
  app.use('/api', (req, res, next) => {
    if (!requireLogin || req.user || /^\/(auth\/|config$|health$)/.test(req.path)) return next();
    res.status(401).json({ error: 'login_required' });
  });
  app.use('/api/map', limit(40), pharmacyRoutes(osm));   // OpenStreetMap is shared: keep it light
  app.use('/api', limit(240), medicineRoutes(D, med));
  app.use('/api/ai', limit(30), aiRoutes(D, med, ai, { onScanResult: (req, out) => saveScanForUser(db, config, req, out) }));
  app.use('/api/auth', limit(240), authRoutes(db, config, { strict: limit(10), mailer, verifyGoogle, verifyGoogleAccess }));   // login/sign-up: 10 tries a minute
  app.use('/api/me', limit(120), profileRoutes(db, config, med));
  app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));

  if (existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
    app.get('/{*splat}', (req, res) => res.sendFile(join(CLIENT_DIST, 'index.html')));
  }
  app.use((err, req, res, next) => {
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'too_large' });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'bad_json' });
    console.error('[error]', err); res.status(500).json({ error: 'server_error' });
  });
  return app;
}
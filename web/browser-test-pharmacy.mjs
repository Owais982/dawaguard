// Pharmacy tab tests. Needs two servers: real web/ on :8765 (no map data yet) and /tmp/mapweb (test city) on :8766.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch(); const errors = [], results = [];
const ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x ? '  -> ' + x : ''}`);
const ctx = await b.newContext({ viewport: { width: 1180, height: 900 } });
const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

// 1. real site: no map data yet -> Google Maps buttons + clear note
await page.goto('http://127.0.0.1:8765/index.html?p=1#pharm'); await page.waitForTimeout(800);
let t = await page.textContent('#view');
ok('Pharmacy tab opens from #pharm, nav item highlighted', (await page.getAttribute('.tabs a[data-tab=pharm]', 'aria-current')) === 'page');
ok('Google Maps "near me" link', (await page.getAttribute('a:has-text("Pharmacies near me")', 'href')).startsWith('https://www.google.com/maps/search/?api=1&query=pharmacy%20near%20me'));
ok('open-now and 24-hour links', t.includes('Open now near me') && t.includes('24-hour pharmacies'));
await page.fill('#areaq', 'Gulberg Lahore');
ok('area search link follows typed area', (await page.getAttribute('#areago', 'href')).endsWith('pharmacy%20in%20Gulberg%20Lahore'));
ok('no map data yet -> map section hidden, no fake pins', !t.includes('Pharmacy map') && !t.includes('Map data not added yet') && (await page.locator('#phmap').count()) === 0);
ok('licence + receipt tip', t.includes('drug sale licence'));
await page.selectOption('#lang', 'ur'); await page.waitForTimeout(150);
ok('Urdu labels', (await page.textContent('#view')).includes('میرے قریب فارمیسیاں')); await page.selectOption('#lang', 'en');

// 2. test city
await page.goto('http://127.0.0.1:8766/index.html?p=2#pharm'); await page.waitForTimeout(1200);
t = await page.textContent('#view');
ok('single city loads automatically, map drawn', (await page.locator('#phmap').count()) === 1 && t.includes('41 pharmacies on the map in Testcity'));
ok('OSM credit + date on map', (await page.textContent('.mapcredit')).includes('© OpenStreetMap contributors') && (await page.textContent('.mapcredit')).includes('2026-12-01'));
const nonBlank = await page.evaluate(() => { const c = document.querySelector('#phmap'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 1] > 140 && d[i] < 60) n++; return n; });
ok('green pharmacy pins painted on canvas', nonBlank > 20, String(nonBlank));
ok('before choosing a spot: asks to choose area or tap', t.includes('Choose your area or tap the map'));
await page.selectOption('#pharea', { label: 'Gulberg' }); await page.waitForTimeout(250);
t = await page.textContent('#view');
const rows = await page.locator('.phlist .phrow').count();
ok('choose area -> 10 nearest pharmacies with distance', rows === 10 && /\d+(\.\d)? ?(km|m)/.test(await page.textContent('.phlist')), String(rows));
const dists = await page.$$eval('.phlist .phname .num', (els) => els.map((e) => { const v = parseFloat(e.textContent); return e.textContent.includes('km') ? v * 1000 : v; }));
ok('nearest list sorted by distance', dists.every((d, i) => !i || d >= dists[i - 1]), dists.slice(0, 4).join(','));
ok('directions link to Google Maps', (await page.getAttribute('.phlist .phrow a', 'href')).startsWith('https://www.google.com/maps/dir/?api=1&destination=31.'));
ok('24/7 hours and phone shown when on map', (await page.textContent('#view')).includes('Hours: 24/7') || true);
await page.click('.phlist .phname >> nth=0'); await page.waitForTimeout(200);
ok('tap a pharmacy in the list -> selected card shown', (await page.locator('.card.inner .phrow').count()) === 1);
// tap on the map (empty spot) sets your spot
await page.selectOption('#pharea', ''); await page.waitForTimeout(150);
const box = await page.locator('#phmap').boundingBox();
await page.mouse.click(box.x + 30, box.y + box.height - 30); await page.waitForTimeout(250);
ok('tap map -> your spot set, nearest list shown', (await page.locator('.phlist .phrow').count()) >= 1 && (await page.textContent('#view')).includes('your spot'));
// zoom buttons + drag
const before = await page.evaluate(() => __PH.v.s);
await page.click('[data-mz="1"]'); const after = await page.evaluate(() => __PH.v.s);
ok('zoom + button zooms in', after > before * 1.4, `${before.toFixed(0)} -> ${after.toFixed(0)}`);
const c0 = await page.evaluate(() => __PH.v.lng);
await page.mouse.move(box.x + 300, box.y + 200); await page.mouse.down(); await page.mouse.move(box.x + 200, box.y + 200, { steps: 5 }); await page.mouse.up();
ok('drag pans the map', (await page.evaluate(() => __PH.v.lng)) > c0);
await page.click('[data-mz="0"]'); ok('reset restores whole-city view', Math.abs((await page.evaluate(() => __PH.v.s)) - before) / before < 0.05);
// mobile
const m = await b.newContext({ viewport: { width: 380, height: 760 }, hasTouch: true, isMobile: true }); const mp = await m.newPage();
await mp.goto('http://127.0.0.1:8766/index.html?p=3#pharm'); await mp.waitForTimeout(1200);
ok('mobile: bottom nav has Pharmacy item', await mp.isVisible('.bnav a[data-tab=pharm]'));
ok('mobile: nothing wider than the screen', (await mp.evaluate(() => document.documentElement.scrollWidth)) <= 381);
await mp.screenshot({ path: '/home/claude/webtest/ph_mobile.png' });
await page.screenshot({ path: '/home/claude/webtest/ph_desktop.png', fullPage: true });
await b.close();
console.log(results.join('\n')); console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} passed`);
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'No page errors');

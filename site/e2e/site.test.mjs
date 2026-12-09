// End-to-end browser tests of the whole website (server + React), test-mode AI.
// Photos the browser sends are swapped for a JSON "reading" on the way to the server, so the real
// server checks run; the test also confirms the browser really sent a JPEG photo.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://127.0.0.1:8092';
const results = [], errors = [];
const ok = (n, c, x = '') => results.push(`${c ? 'PASS' : 'FAIL'}  ${n}${x && !c ? '  -> ' + x : ''}`);
const photo = (read) => 'data:application/json;base64,' + Buffer.from(JSON.stringify({ read, info: null })).toString('base64');

const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=/tmp/pack.y4m'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['camera', 'geolocation'], geolocation: { latitude: 31.5204, longitude: 74.3587 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });

// swap the photo for a JSON reading; remember what the browser sent
let nextRead = null, sentImages = [];
await page.route('**/api/ai/scan', async (route) => {
  const body = JSON.parse(route.request().postData() || '{}'); sentImages = body.images || [];
  if (nextRead) body.images = [photo(nextRead)];
  await route.continue({ postData: JSON.stringify(body) });
});

// --- home + search + medicine page
await page.goto(BASE + '/'); await page.waitForFunction(() => /16,8\d\d/.test(document.querySelector('main')?.textContent || ''));
ok('home loads with hero and DRAP count', (await page.textContent('h1')).includes('Is your medicine safe?') && /16,8\d\d/.test(await page.textContent('header + main')));
await page.fill('#q', 'risek'); await page.waitForSelector('text=Products in DawaGuard DRAP data');
ok('search shows DRAP products, DRAP alert and guide', (await page.textContent('main')).includes('Getz Pharma') && (await page.textContent('main')).includes('059PA5') && (await page.textContent('main')).includes('Risek 40'));
await page.click('a[href="/medicine/19364"]'); await page.waitForURL('**/medicine/19364'); await page.waitForSelector('table >> text=Rs 991.14');
ok('medicine page: MRP, substitutes, reference info', (await page.textContent('main')).includes('2 x 7') && (await page.textContent('main')).includes('Omeprazole'));
await page.screenshot({ path: '/tmp/e2e-medicine.png' });

// --- language
await page.selectOption('#lang', 'ur'); await page.waitForTimeout(200);
ok('Urdu switches the page to right-to-left', await page.evaluate(() => document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ur'));
await page.selectOption('#lang', 'rur'); await page.waitForTimeout(100);
ok('Roman Urdu is left-to-right', await page.evaluate(() => document.documentElement.dir === 'ltr'));
await page.selectOption('#lang', 'en');

// --- live scanner: fake camera shows a still pack -> auto-capture -> result
nextRead = { brand: 'Ponstan', strength: '250mg', dosage_form: 'Capsule', expiry: '06/2028', retail_price_printed: true };
await page.goto(BASE + '/scan');
ok('scan page shows test-mode note', (await page.textContent('main')).includes('Test mode'));
await page.click('text=Start camera');
await page.waitForSelector('video', { state: 'visible' });
const t0 = Date.now();
await page.waitForSelector('.verdict-word', { timeout: 20000 });
ok('live camera auto-captures a steady pack (no button press)', true, '');
ok('browser sent one JPEG photo, shrunk', sentImages.length === 1 && sentImages[0].startsWith('data:image/jpeg;base64,') && sentImages[0].length < 2_500_000, sentImages[0]?.slice(0, 30));
ok('live result: Verified medicine + Ponstan guide link', (await page.textContent('.verdict-word')).includes('Verified medicine') && (await page.textContent('main')).includes('Ponstan 250mg'));
ok('camera stops when leaving the result screen for the result', await page.evaluate(() => !document.querySelector('video')));
await page.screenshot({ path: '/tmp/e2e-live-result.png', fullPage: false });
console.log('   live capture took', Date.now() - t0, 'ms');

// --- need batch -> add the back of the pack with the camera (two photos sent)
nextRead = { brand: 'Zyxorin', expiry: '06/2028' };
await page.click('text=Scan another pack'); await page.click('text=Start camera');
await page.waitForSelector('text=We need the batch number', { timeout: 20000 });
ok('unknown medicine without batch -> asks for the batch', true);
nextRead = { brand: 'Zyxorin', batch_no: 'AB1234', expiry: '06/2028' };
// move the "camera" so the scanner re-arms, then hold still again
await page.evaluate(() => { const v = document.querySelector('video'); v.style.transform = 'scale(1.0)'; });
await page.click('text=Take photo now');
await page.waitForSelector('.verdict-word', { timeout: 20000 });
ok('second capture sends front + back photos', sentImages.length === 2, String(sentImages.length));
ok('back of pack read -> result (batch not verified, Not verified: check)', (await page.textContent('.verdict-word')).includes('Not verified'));

// --- typed batch refused, expiry correction
nextRead = { brand: 'Zyxorin', expiry: '06/2028' };
await page.click('text=Scan another pack'); await page.click('text=Upload a photo');
await page.setInputFiles('input[type=file]', '/tmp/pack.png');
await page.waitForSelector('#batch'); await page.fill('#batch', 'AB1234'); await page.click('form:has(#batch) button');
await page.waitForSelector('text=We can\'t verify this medicine');
ok('upload + typed batch for an unknown medicine -> refused with what to do', (await page.textContent('main')).includes('Don\'t take it until'));
nextRead = { brand: 'Rigix', strength: '10mg', dosage_form: 'Tablet', expiry: '01/2024' };
await page.click('text=Scan another pack'); await page.click('text=Upload a photo'); await page.setInputFiles('input[type=file]', '/tmp/pack.png');
await page.waitForSelector('.verdict-word');
ok('expired verified medicine -> Expired: do not use, chip still verified', (await page.textContent('.verdict-word')).includes('Expired') && (await page.textContent('.reg-chip')).includes('verified'));
await page.fill('#fix-exp', '10/2028'); await page.click('form:has(#fix-exp) button'); await page.waitForTimeout(400);
ok('typing the real expiry -> Verified medicine', (await page.textContent('.verdict-word')).includes('Verified medicine'));
nextRead = { is_medicine_pack: false };
await page.click('text=Scan another pack'); await page.click('text=Upload a photo'); await page.setInputFiles('input[type=file]', '/tmp/pack.png');
await page.waitForSelector('text=No medicine pack found in the photo');
ok('photo without a pack -> clear message', true);
nextRead = null;
await page.goto(BASE + '/scan'); await page.click('text=Upload a photo'); await page.setInputFiles('input[type=file]', '/tmp/pack.png');
await page.waitForSelector('.alert-bad');
ok('real photo in test mode -> test-mode message, no crash', (await page.textContent('.alert-bad')).includes('Test mode'));

// --- ask AI
await page.goto(BASE + '/ask'); await page.fill('#ask', 'is nuberol forte real?'); await page.click('text=Send');
await page.waitForSelector('text=Advice:');
ok('chat answer + advice box (test mode)', (await page.textContent('main')).includes('Nuberol Forte') && (await page.textContent('main')).includes('Checked: '));
await page.fill('#ask', 'my child swallowed too many tablets'); await page.click('text=Send');
await page.waitForSelector('dialog[open]');
ok('emergency question opens the Rescue 1122 / Edhi 115 dialog', (await page.textContent('dialog[open]')).includes('1122'));
await page.click('dialog[open] >> text=Close');

// --- pharmacies (Google Maps embed)
await page.goto(BASE + '/pharmacies');
await page.waitForSelector('iframe', { timeout: 8000 }).catch(async () => console.log('NO IFRAME. config:', await page.evaluate(() => fetch('/api/config').then((r) => r.text())), 'main:', (await page.textContent('main')).slice(0, 200)));
let src = await page.$eval('iframe', (f) => f.getAttribute('src'));
ok('map: Google Maps embed with key from the server', src.startsWith('https://www.google.com/maps/embed/v1/search?key=test-maps-key') && src.includes('Lahore'));
await page.click('text=Use my location'); await page.waitForTimeout(500);
src = await page.$eval('iframe', (f) => f.getAttribute('src'));
ok('near me uses the location (centre + zoom)', src.includes('center=31.5204%2C74.3587') && src.includes('zoom=15'), src);
await page.fill('#area', 'Gulberg Lahore'); await page.click('form:has(#area) button'); await page.waitForTimeout(200);
ok('area search updates the map and the Google Maps link', (await page.$eval('iframe', (f) => f.getAttribute('src'))).includes('Gulberg') && (await page.getAttribute('a:has-text("Open in Google Maps")', 'href')).includes('Gulberg'));

// --- prices
await page.goto(BASE + '/prices?reg=19364'); await page.waitForSelector('#pack');
await page.fill('input[aria-label="Shop"]', 'Shop A'); await page.fill('input[aria-label="Price per pack (Rs)"]', '1200'); await page.click('form >> text=Add');
await page.fill('input[aria-label="Shop"]', 'Shop B'); await page.fill('input[aria-label="Price per pack (Rs)"]', '950'); await page.click('form >> text=Add');
ok('price compare: above MRP flagged, best shop marked', (await page.textContent('main')).includes('Above MRP') && (await page.textContent('tr.bg-ok-50')).includes('Shop B'));

// --- accounts + profile + history
await page.goto(BASE + '/account'); await page.click('text=Create account');
await page.fill('#name', 'Nabia'); await page.fill('#email', 'e2e@example.com'); await page.fill('#password', 'correct horse');
await page.click('form button:has-text("Create account")'); await page.waitForURL('**/profile'); await page.waitForSelector('#pn');
ok('register -> profile page', (await page.textContent('main')).includes('e2e@example.com'));
await page.fill('#pc', 'Lahore'); await page.fill('#ha', 'penicillin, sulfa'); await page.click('button:text-is("Save")'); await page.waitForSelector('text=✓ Saved');
await page.fill('input[name="name"][aria-label="Medicine name"]', 'Risek 40'); await page.click('button:has-text("Add")'); await page.waitForSelector('text=DRAP alert:');
ok('my medicine Risek 40 shows Verified + DRAP alert batch', (await page.textContent('main')).includes('059PA5'));
nextRead = { brand: 'Bepsar', strength: '50mg', dosage_form: 'Tablet', expiry: '06/2028' };
await page.goto(BASE + '/scan'); await page.click('text=Upload a photo'); await page.setInputFiles('input[type=file]', '/tmp/pack.png'); await page.waitForSelector('.verdict-word');
await page.click('text=+ My medicines'); await page.waitForSelector('text=✓ Saved');
await page.goto(BASE + '/profile'); await page.waitForSelector('text=Scan history');
ok('scan saved to history; scanned medicine added to my medicines', (await page.textContent('main')).includes('Bepsar') && (await page.$$('ul >> text=Verified medicine')).length >= 1);
await page.screenshot({ path: '/tmp/e2e-profile.png', fullPage: true });
await page.reload(); await page.waitForSelector('#ha');
ok('health details saved (decrypted for the owner)', (await page.inputValue('#ha')) === 'penicillin, sulfa');
await page.click('text=Log out'); await page.waitForURL(BASE + '/');
await page.goto(BASE + '/profile'); await page.waitForURL('**/account');
ok('logged out -> profile needs login', true);
await page.fill('#email', 'e2e@example.com'); await page.fill('#password', 'wrong password'); await page.click('form button:has-text("Log in")');
await page.waitForSelector('text=Wrong email or password.');
await page.fill('#password', 'correct horse'); await page.click('form button:has-text("Log in")'); await page.waitForURL('**/profile');
await page.click('text=Delete my account'); await page.fill('input[aria-label="Password"]', 'correct horse'); await page.click('text=Delete everything'); await page.waitForURL(BASE + '/');
ok('wrong password refused, then account deleted', true);

// --- guides + alerts + mobile layout
await page.goto(BASE + '/guides'); await page.waitForSelector('a[href^="/guides/"]'); ok('16 guides listed', (await page.$$('a[href^="/guides/"]')).length === 16);
await page.click('a[href="/guides/nimesil-100mg-nimesulide"]'); await page.waitForSelector('article');
ok('guide page shows the guide text', (await page.textContent('article')).length > 1500);
await page.goto(BASE + '/alerts'); await page.fill('#af', 'augmentin'); ok('alerts filter', (await page.textContent('main')).includes('YT9D'));
const m = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await m.newPage(); mp.on('pageerror', (e) => errors.push(e.message));
await mp.goto(BASE + '/'); await mp.waitForTimeout(400);
ok('phone: bottom navigation, no sideways scroll', await mp.isVisible('nav[aria-label="Main"] >> nth=1') && await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await mp.screenshot({ path: '/tmp/e2e-phone.png' });
await mp.selectOption('#lang', 'ur'); await mp.waitForTimeout(300); await mp.screenshot({ path: '/tmp/e2e-phone-ur.png' });

console.log(results.join('\n')); console.log(errors.length ? 'PAGE ERRORS: ' + [...new Set(errors)].join(' | ') : 'no page errors');
console.log(`${results.filter((x) => x.startsWith('PASS')).length}/${results.length} passed`);
await b.close();

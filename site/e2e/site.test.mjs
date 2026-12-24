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
await page.goto(BASE + '/'); await page.waitForSelector('img[src="/images/DawaGuard-BG2.jpg"]');
ok('home shows only the hero picture between the top bar and the footer', (await page.$$('main section')).length === 1 && !(await page.$('main form')));
await page.click('header button[aria-label="Search"]'); await page.fill('#top-q', 'risek'); await page.press('#top-q', 'Enter'); await page.waitForSelector('text=Products in DawaGuard DRAP data');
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
await page.goto(BASE + '/scan'); await page.waitForSelector('text=Test mode');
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

// --- pharmacies: OpenStreetMap map inside the page (no Google key). The map data is faked here (no internet in tests).
const PH = (lat, lng) => ({ center: { lat, lng }, radius: 3000, source: '© OpenStreetMap contributors', pharmacies: [
  { id: 'node/2', name: 'Near Medical Store', lat: lat + 0.0003, lng: lng + 0.0002, distance_m: 40, address: 'Mall Road, Lahore', phone: '+92 42 1234567', hours: '24/7', open24: true },
  { id: 'node/1', name: 'Far Pharmacy', lat: lat + 0.009, lng: lng + 0.002, distance_m: 1050, address: '', phone: '', hours: 'Mo-Su 09:00-23:00', open24: false },
  { id: 'way/3', name: '', lat: lat - 0.004, lng: lng - 0.008, distance_m: 900, address: '', phone: '', hours: '', open24: false }] });
let mapCalls = [];
await page.route('**/api/map/**', async (route) => { const u = new URL(route.request().url()); mapCalls.push(u.pathname + u.search);
  if (u.pathname.endsWith('/near')) return route.fulfill({ json: PH(+u.searchParams.get('lat'), +u.searchParams.get('lng')) });
  if (/nowhere/i.test(u.searchParams.get('q'))) return route.fulfill({ status: 404, json: { error: 'area_not_found' } });
  return route.fulfill({ json: { place: { lat: 31.51, lng: 74.34, label: u.searchParams.get('q') + ', Pakistan' }, ...PH(31.51, 74.34) } }); });
await page.goto(BASE + '/pharmacies');
await page.waitForSelector('.leaflet-container');
await page.waitForSelector('.leaflet-interactive');
ok('map inside the page (OpenStreetMap), Lahore by default, no Google iframe', !(await page.$('iframe')) && mapCalls[0].includes('/area?q=Lahore'));
ok('3 pharmacy pins + list sorted by distance with 24-hour chip and phone', (await page.$$('path.leaflet-interactive')).length === 3 && (await page.textContent('ul[aria-label="Nearest pharmacies"]')).startsWith('Near Medical Store'));
ok('OpenStreetMap credit shown on the map', (await page.textContent('.leaflet-control-attribution')).includes('OpenStreetMap'));
ok('unnamed pharmacy shown as "Pharmacy (name not listed)"', (await page.textContent('main')).includes('Pharmacy (name not listed)'));
await page.click('button[aria-label="Show on map: Far Pharmacy"]'); await page.waitForSelector('.leaflet-popup-content');
ok('choosing a pharmacy in the list opens its popup with Directions', (await page.textContent('.leaflet-popup-content')).includes('Far Pharmacy') && (await page.$eval('.leaflet-popup-content a', (a) => a.href)).includes('destination='));
await page.click('text=Use my location'); await page.waitForFunction(() => document.querySelector('ul[aria-label="Nearest pharmacies"]'));
await page.waitForTimeout(400);
ok('near me asks the server for pharmacies around my location', mapCalls.some((c) => c.includes('/near?lat=31.5204&lng=74.3587')));
await page.fill('#area', 'Gulberg Lahore'); await page.click('form:has(#area) button'); await page.waitForTimeout(400);
ok('area search loads that area + Google Maps link follows it', mapCalls.at(-1).includes('Gulberg') && (await page.$eval('a:has-text("Open in Google Maps")', (a) => a.href)).includes('Gulberg'));
await page.fill('#area', 'nowhere place'); await page.click('form:has(#area) button'); await page.waitForSelector('text=That area wasn\'t found');
ok('unknown area -> clear message', true);
ok('map stays under the sticky header (no overlap)', await page.evaluate(() => { const m = document.querySelector('.leaflet-container'); return getComputedStyle(m).zIndex === '0'; }));
await page.screenshot({ path: '/tmp/e2e-map.png' });

// --- prices
await page.goto(BASE + '/prices?reg=19364'); await page.waitForSelector('#pack');
await page.fill('input[aria-label="Shop"]', 'Shop A'); await page.fill('input[aria-label="Price per pack (Rs)"]', '1200'); await page.click('form >> text=Add');
await page.fill('input[aria-label="Shop"]', 'Shop B'); await page.fill('input[aria-label="Price per pack (Rs)"]', '950'); await page.click('form >> text=Add');
ok('price compare: above MRP flagged, best shop marked', (await page.textContent('main')).includes('Above MRP') && (await page.textContent('tr.bg-ok-50')).includes('Shop B'));

// --- accounts: sign up (Gmail + password + emailed code), profile, history
const { readFileSync } = await import('node:fs');
const codeFor = (email) => { const m = [...readFileSync('/tmp/e2e-srv.log', 'utf8').matchAll(new RegExp(`Sign-up code for ${email.replace('.', '\\.')}: (\\d{6})`, 'g'))]; return m.at(-1)?.[1]; };
await page.goto(BASE + '/account'); await page.waitForSelector('#email');
ok('account page opens on Sign up with Google note + Gmail form', (await page.textContent('main')).includes('Sign up with Google') && (await page.textContent('main')).includes('Available once Google sign-in is set up'));
await page.click('role=tab[name="Sign in"]'); await page.fill('#email', 'e2e@gmail.com'); await page.fill('#password', 'correct horse 1'); await page.click('main form button.btn');
await page.waitForSelector('text=New here? Sign up first.');
ok('sign in before sign up -> "New here? Sign up first."', true);
await page.click('role=tab[name="Sign up"]');
await page.fill('#name', 'Nabia'); await page.fill('#email', 'e2e@gmail.com'); await page.fill('#password', 'correcthorse'); await page.fill('#confirm', 'correcthorse');
await page.click('main form button.btn'); await page.waitForSelector('text=Use at least 8 characters, with a letter and a number.');
ok('password without a number refused before sending', (await page.textContent('#pw-rules')).includes('A number'));
await page.fill('#password', 'correct horse 1'); await page.fill('#confirm', 'correct horse 2'); await page.click('main form button.btn');
await page.waitForSelector("text=The passwords don't match.");
ok('confirm password must match', true);
ok('password hidden by default', (await page.getAttribute('#password', 'type')) === 'password');
await page.click('button[aria-label="Show password"][aria-controls="password"]');
ok('eye button shows the password', (await page.getAttribute('#password', 'type')) === 'text');
await page.click('button[aria-label="Hide password"][aria-controls="password"]');
await page.fill('#confirm', 'correct horse 1');
ok('all four rules ticked, old error cleared', (await page.$$('#pw-rules li.text-ok')).length === 4 && !(await page.$('.alert-bad')));
await page.screenshot({ path: '/tmp/e2e-signup-form.png' });
await page.fill('#email', 'e2e@yahoo.com'); await page.click('main form button.btn');
await page.waitForSelector('text=Please use a Gmail address');
ok('non-Gmail address refused', true);
await page.fill('#email', 'e2e@gmail.com'); await page.click('main form button.btn');
await page.waitForSelector('#code');
ok('code screen: "Check your Gmail" + where the code is on this computer', (await page.textContent('main')).includes('e2e@gmail.com') && (await page.textContent('main')).includes('PowerShell'));
await page.fill('#code', '000000'); await page.click('main form button.btn'); await page.waitForSelector('text=tries left');
ok('wrong code -> tries left', true);
await page.fill('#code', codeFor('e2e@gmail.com')); await page.click('main form button.btn'); await page.waitForURL('**/profile'); await page.click('button[aria-label="Edit profile"]'); await page.waitForSelector('#pn');
ok('right code -> account created and signed in', (await page.textContent('main')).includes('e2e@gmail.com') && (await page.inputValue('#pn')) === 'Nabia');
await page.hover('button[aria-haspopup="menu"]'); await page.waitForSelector('role=menuitem[name="Log out"]', { state: 'visible' });
ok('profile menu opens on hover with the name, Profile and Log out', (await page.textContent('[role=menu]')).includes('e2e@gmail.com') && await page.isVisible('role=menuitem[name="Profile"]'));
await page.waitForTimeout(300); await page.screenshot({ path: '/tmp/e2e-profile-menu.png', clip: { x: 740, y: 0, width: 540, height: 360 } });
await page.mouse.move(300, 600); await page.waitForSelector('role=menuitem[name="Log out"]', { state: 'hidden' });
ok('profile menu closes when the mouse leaves', true);
await page.fill('#pc', 'Lahore'); await page.click('button:has-text("Health info")'); await page.fill('#ha', 'penicillin, sulfa'); await page.click('button:text-is("Save")'); await page.waitForSelector('text=✓ Saved');
ok('profile header shows name, city and member since', (await page.textContent('main')).includes('Lahore') && (await page.textContent('main')).includes('Member since'));
await page.click('button:has-text("Saved medicines")'); await page.fill('input[name="name"][aria-label="Medicine name"]', 'Risek 40'); await page.click('button:has-text("Add")'); await page.waitForSelector('text=DRAP alert:');
ok('my medicine Risek 40 shows Verified + DRAP alert batch', (await page.textContent('main')).includes('059PA5'));
nextRead = { brand: 'Bepsar', strength: '50mg', dosage_form: 'Tablet', expiry: '06/2028' };
await page.goto(BASE + '/scan'); await page.click('text=Upload a photo'); await page.setInputFiles('input[type=file]', '/tmp/pack.png'); await page.waitForSelector('.verdict-word');
await page.click('text=+ My medicines'); await page.waitForSelector('text=✓ Saved');
await page.goto(BASE + '/profile'); await page.waitForSelector('text=Recent scans'); await page.click('text=See all'); await page.waitForSelector('text=Scan history');
ok('scan saved to history; scanned medicine added to my medicines', (await page.textContent('main')).includes('Bepsar') && (await page.$$('ul >> text=Verified medicine')).length >= 1);
await page.screenshot({ path: '/tmp/e2e-profile.png', fullPage: true });
await page.reload(); await page.click('button:has-text("Health info")'); await page.waitForSelector('#ha');
ok('health details saved (decrypted for the owner)', (await page.inputValue('#ha')) === 'penicillin, sulfa');
await page.click('main >> text=Log out'); await page.waitForURL(BASE + '/');
await page.goto(BASE + '/profile'); await page.waitForURL('**/account');
ok('logged out -> profile needs login', true);
await page.click('role=tab[name="Sign in"]'); await page.fill('#email', 'e2e@gmail.com'); await page.fill('#password', 'wrong password'); await page.click('main form button.btn');
await page.waitForSelector('text=Wrong Gmail or password.');
const resetFor = (email) => [...readFileSync('/tmp/e2e-srv.log', 'utf8').matchAll(new RegExp(`Password reset code for ${email.replace('.', '\\.')}: (\\d{6})`, 'g'))].at(-1)?.[1];
await page.click('text=Forgot password?'); await page.waitForSelector('#remail');
ok('forgot password: the Gmail typed on sign-in is carried over', (await page.inputValue('#remail')) === 'e2e@gmail.com');
await page.click('button:has-text("Send code")'); await page.waitForSelector('#rcode'); await page.waitForTimeout(300);
await page.fill('#rcode', resetFor('e2e@gmail.com')); await page.fill('#rpw', 'new horse 22'); await page.fill('#rpw2', 'new horse 22');
await page.click('button:has-text("Set new password")'); await page.waitForURL(BASE + '/');
await page.goto(BASE + '/profile'); await page.waitForSelector('text=Recent scans');
ok('forgot password: code + new password signs in', true);
await page.click('button:has-text("Privacy and data")'); await page.click('text=Delete my account'); await page.fill('input[aria-label="Password"]', 'correct horse 1'); await page.click('text=Delete everything');
await page.waitForSelector('text=Wrong password.'); ok('old password no longer works after reset', true);
await page.fill('input[aria-label="Password"]', 'new horse 22'); await page.click('text=Delete everything'); await page.waitForURL(BASE + '/');
ok('wrong password refused, then account deleted', true);

// --- guides + alerts + mobile layout
await page.goto(BASE + '/guides'); await page.waitForSelector('a[href^="/guides/"]'); ok('16 guides listed', (await page.$$('a[href^="/guides/"]')).length === 16);
await page.click('a[href="/guides/nimesil-100mg-nimesulide"]'); await page.waitForSelector('article');
ok('guide page shows the guide text', (await page.textContent('article')).length > 1500);
await page.goto(BASE + '/alerts'); await page.fill('#af', 'augmentin'); ok('alerts filter', (await page.textContent('main')).includes('YT9D'));
const m = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await m.newPage(); mp.on('pageerror', (e) => errors.push(e.message));
await mp.goto(BASE + '/'); await mp.waitForTimeout(400);
ok('phone: no sideways scroll, no bottom bar', await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !(await mp.isVisible('nav[aria-label="Main"]')));
await mp.click('button[aria-label="Menu"]'); await mp.waitForSelector('[role=dialog] nav[aria-label="Main"] >> text=Scan');
ok('phone: the menu button opens the side menu with every page', (await mp.textContent('[role=dialog] nav')).includes('Profile'));
await mp.keyboard.press('Escape'); await mp.waitForTimeout(200);
await mp.screenshot({ path: '/tmp/e2e-phone.png' });
await mp.selectOption('#lang', 'ur'); await mp.waitForTimeout(300); await mp.screenshot({ path: '/tmp/e2e-phone-ur.png' });

console.log(results.join('\n')); console.log(errors.length ? 'PAGE ERRORS: ' + [...new Set(errors)].join(' | ') : 'no page errors');
console.log(`${results.filter((x) => x.startsWith('PASS')).length}/${results.length} passed`);
await b.close();
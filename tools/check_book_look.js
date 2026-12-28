// Self-checks for how a booking page looks (Ro, 2026-12-26): /book/<name> wearing an inspector's own website, or a copy
// of the booking form that website has; and the card on /booking where the inspector picks. The booking, booking-look and
// sync functions are stood in for here: nothing is asked of a server or booked. Every company and site is made up.
// usage: node tools/serve.js &   then   node tools/check_book_look.js      (SHOTS=<folder> keeps pictures)
const fs = require('fs'), path = require('path');
const playwright = require('playwright');
const HOME = (process.env.URL || 'http://localhost:4173/').replace(/\/+$/, '');
const FN = 'https://btxlrfvqifnrnxffohsz.supabase.co/functions/v1/';
const ME = '11111111-1111-4111-8111-111111111111';
const SITE = path.join(__dirname, '..', 'coming-soon');
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (cond || extra === undefined ? '' : '  [' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) + ']')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name + '.png'), fullPage: true }); };

const LOGO = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60" viewBox="0 0 200 60"><rect x="4" y="10" width="40" height="40" rx="8" fill="#e8772e"/><rect x="56" y="22" width="136" height="16" fill="#ffffff"/></svg>').toString('base64');
const LOOK = {
  v: 1, site: 'https://riverahomeinspections.com', logo: { src: LOGO, width: 200, height: 60 },
  header: { bg: '#0f3d5c', ink: '#ffffff' }, footer: { bg: '#0a2a40', ink: '#dfe7ee' }, page: { bg: '#ffffff', ink: '#333333', heading: '#0f3d5c' }, band: null,
  button: { bg: '#e8772e', ink: '#ffffff', radius: 6, caps: true }, heading: { font: 'montserrat', kind: 'sans', weight: 700, caps: false }, body: { font: 'open-sans', kind: 'sans' },
};
const ask = (id, label, kind, more) => Object.assign({ t: 'ask', id, label, kind, required: false, wide: 12 }, more);
const FORM = {
  v: 1, title: 'Schedule your inspection', button: 'Request inspection',
  style: { labels: 'above', box: { bg: '#fafafa', ink: '#222222', line: '#c9ced6', edge: 1, radius: 4, under: false }, panel: null, button: { bg: '#e8772e', ink: '#ffffff', radius: 6, caps: true } },
  items: [
    ask('q1', 'First Name', 'text', { required: true, wide: 6, to: 'client.first' }), ask('q2', 'Last Name', 'text', { required: true, wide: 6, to: 'client.last' }),
    ask('q3', 'Email', 'email', { required: true, wide: 6, to: 'client.email' }), ask('q4', 'Phone', 'phone', { wide: 6, to: 'client.phone' }),
    ask('q5', 'Property Address', 'text', { required: true, to: 'street' }), ask('q6', 'Square Footage', 'text', { to: 'sqft' }),
    ask('q7', 'Is the home vacant or occupied?', 'choice', { required: true, options: ['Vacant', 'Occupied'], example: 'Please choose' }),
    { t: 'head', text: 'Getting in' }, ask('q8', 'Gate or lockbox code', 'text'), ask('q9', 'Who will be there?', 'ticks', { options: ['Buyer', 'Agent'] }),
    ask('q10', 'Preferred Date', 'date', { to: 'when' }), ask('q11', 'Comments', 'long', { to: 'notes' })],
};
const T0 = Date.UTC(2026, 11, 2, 14);
const PAGE = {
  state: 'open', timeZone: 'America/New_York', inspector: { name: 'Marco Rivera', company: 'Rivera Home Inspections', phone: '(512) 555-0100' },
  services: [{ id: 'home', name: 'Full home inspection', description: '', feeCents: 45000, minutes: 180, parentId: null, asks: [] }, { id: 'radon', name: 'Radon test', description: '', feeCents: 15000, minutes: 30, parentId: 'home', asks: [] }],
  questions: [], length: 180, days: [{ date: '2026-12-02', times: [T0, T0 + 3 * 3600000] }], look: LOOK, form: null, extra: null,
};

async function book(browser, answer, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 1280, height: 900 }, timezoneId: 'America/New_York' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errs = [], away = [], calls = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.route((u) => !u.href.startsWith(HOME) && !u.href.startsWith('data:'), async (route) => {
    const u = route.request().url();
    if (u !== FN + 'booking') { away.push(u); return route.abort(); }
    const b = JSON.parse(route.request().postData() || '{}');
    calls.push(b);
    const reply = (body) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (b.action === 'page') return reply(Object.assign({}, PAGE, answer));
    if (b.action === 'times') return reply({ state: 'open', length: 180, days: answer.days || PAGE.days });
    if (b.action === 'quote' && o.quote) { const q = o.quote(b); if (q) return route.fulfill({ status: q.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(q.body) }); }
    if (b.action === 'quote') return reply({ state: 'open', quote: { lines: [{ kind: 'service', id: 'home', name: 'Full home inspection', cents: 45000 }], totalCents: 45000, minutes: 180, discount: false }, pay: null });
    if (b.action === 'save') return reply({ state: 'saved', draftKey: 'a'.repeat(32) });
    return reply({ state: 'booked', startsAt: b.startsAt, endsAt: b.startsAt + 1, totalCents: 45000 });
  });
  await page.goto(HOME + (o.path || '/book/rivera'));
  await page.waitForSelector('[data-state="open"]:not([hidden])');
  return { ctx, page, errs, away, calls };
}
const css = (page, sel, prop) => page.$eval(sel, (e, p) => getComputedStyle(e)[p], prop);

const state = (more) => Object.assign({
  mode: 'site', website: null, address: 'https://riverahomeinspections.com', status: 'ok', readAt: 1, reading: false, look: LOOK, logo: LOOK.logo, other: null, own: [],
  form: { url: 'https://riverahomeinspections.com/book', title: FORM.title, dropped: [{ label: 'Upload your contract', why: 'file' }], questions: [
    { id: 'q3', label: 'Email', required: true, on: true, needed: true, ours: true, sometimes: false }, { id: 'q8', label: 'Gate or lockbox code', required: false, on: true, needed: false, ours: false, sometimes: false },
    { id: 'q9', label: 'Agent\'s name', required: false, on: false, needed: false, ours: false, sometimes: true }, { id: 'q10', label: 'Preferred Date', required: false, on: true, needed: true, ours: true, sometimes: false, swap: 'calendar' }] },
}, more);
async function settings(browser, answers, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 1100, height: 900 } });
  await ctx.addInitScript((s) => localStorage.setItem('inspyx.signin', JSON.stringify(s)), { access: 'test-access', renew: 'test-renew', ends: Date.now() + 3600e3, id: ME, email: 'dave@example.com' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errs = [], asks = [], pushes = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const reply = (route, body, status) => route.fulfill({ status: status || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  await page.route('**/functions/v1/**', (route) => reply(route, {}));
  const rows = [{ kind: 'booking_settings', id: 'booking', updated_at: 1, deleted_at: null, data: { id: 'booking', ownerAccountId: ME, slug: 'rivera', on: !o.off, timeZone: 'America/New_York', maxPerDay: 2, minNoticeHours: 24, daysAhead: 60, gapMinutes: 30, week: [], updatedAt: 1, deletedAt: null } }];
  await page.route('**/functions/v1/sync', (route) => { pushes.push(...(JSON.parse(route.request().postData()).push || [])); return reply(route, { rows, next: null, more: false, skipped: [] }); });
  await page.route('**/functions/v1/booking-look', (route) => {
    const b = JSON.parse(route.request().postData()); if (!b.zone) asks.push('no time zone'); delete b.zone; asks.push(b);
    const a = typeof answers === 'function' ? answers(b, asks.length) : answers;
    return reply(route, a.body, a.status);
  });
  await page.goto(HOME + '/booking');
  await page.waitForSelector('[data-form]:not([hidden])');
  return { ctx, page, errs, asks, pushes };
}

(async () => {
  const browser = await playwright.chromium.launch();

  await group('the lettering', async () => {
    const sheet = fs.readFileSync(path.join(SITE, 'assets/book-fonts.css'), 'utf8');
    const { ctx, page } = await book(browser, {});
    const names = await page.evaluate(() => window.BookLook.fonts);
    const files = [...sheet.matchAll(/url\(["']?\/assets\/fonts\/look\/([^)"']+)/g)].map((m) => m[1]);
    ok('every lettering a look can name is served, and every file it needs is here', names.length > 40 && names.every((n) => sheet.includes('"look-' + n + '"') || sheet.includes("'look-" + n + "'")) && files.length > 0 && files.every((f) => fs.existsSync(path.join(SITE, 'assets/fonts/look', f))), names.filter((n) => !sheet.includes('look-' + n)));
    await ctx.close();
  });

  await group('their website\'s look', async () => {
    const { ctx, page, errs, away } = await book(browser, {});
    await page.waitForSelector('[data-logo]:not([hidden])');
    ok('the top bar, the button and the headings are theirs', (await css(page, '.bk-top', 'backgroundColor')) === 'rgb(15, 61, 92)' && (await css(page, '[data-book]', 'backgroundColor')) === 'rgb(232, 119, 46)' && (await css(page, '[data-book]', 'textTransform')) === 'uppercase' &&
      (await css(page, '[data-state="open"] h1', 'fontFamily')).includes('look-montserrat') && (await css(page, 'body', 'fontFamily')).includes('look-open-sans'));
    ok('their logo leads to their website, their phone is a tap away', (await page.getAttribute('[data-home]', 'href')) === 'https://riverahomeinspections.com' && (await page.getAttribute('[data-call]', 'href')) === 'tel:5125550100');
    ok('the page still asks our own steps', (await page.locator('.cf').count()) === 0 && (await page.locator('.bk-step:visible').count()) >= 3);
    ok('nothing else is asked for, and nothing goes wrong', errs.length === 0 && away.length === 0, errs.concat(away));
    await shot(page, 'look'); await ctx.close();
  });

  await group('no website, and a wrong answer', async () => {
    const plain = await book(browser, { look: { v: 1, header: { bg: '#ffffff', ink: '#111318' }, button: { bg: '#0f766e', ink: '#ffffff', radius: 10, caps: false }, logo: null } });
    ok('plain: the company\'s name stands where the logo would, the button in its own color', (await plain.page.isVisible('[data-name]')) && (await css(plain.page, '[data-book]', 'backgroundColor')) === 'rgb(15, 118, 110)');
    await shot(plain.page, 'plain'); await plain.ctx.close();
    const bad = await book(browser, { look: { header: { bg: 'red;} body{display:none', ink: 5 }, button: 'x', site: 'javascript:alert(1)', heading: { font: '"},*{color:red', weight: 9e9 }, logo: { src: 'https://elsewhere.example/a.png' }, page: null } });
    ok('a wrong or hostile look leaves a plain page that works', (await bad.page.isVisible('[data-book]')) && !String(await bad.page.getAttribute('[data-home]', 'href')).startsWith('javascript') && bad.away.length === 0 && bad.errs.length === 0, bad.errs.concat(bad.away));
    await bad.ctx.close();
    const extra = await book(browser, { extra: [ask('x1', 'Is there a gate code?', 'text', { required: true })] });
    ok('a question the inspector added is on our own form too', await extra.page.isVisible('text=Is there a gate code?'));
    const saves = () => extra.calls.filter((c) => c.action === 'save');
    await extra.page.fill('#bk-email', 'jordan@example.com'); await extra.page.locator('#bk-email').blur(); await extra.page.waitForSelector('[data-saved]:not([hidden])');
    const before = saves().length;
    await extra.page.fill('.cf input[type="text"]', '4411'); await extra.page.locator('.cf input[type="text"]').blur(); await extra.page.waitForTimeout(2000);
    ok('its answer alone is kept with the rest of what they typed', saves().length > before && JSON.stringify(saves().pop()).includes('4411'), saves());
    await extra.ctx.close();
    const as = await book(browser, {}, { path: '/book/rivera?as=copy' });
    ok('a preview asks for that way by name, and nothing else in the address is passed on', as.calls[0].as === 'copy');
    await as.ctx.close();
    const no = await book(browser, {}, { path: '/book/rivera?as=wild' });
    ok('an unknown way is not passed on', no.calls[0].as === undefined);
    await no.ctx.close();
  });

  await group('their own form, and a home larger than any price', async () => {
    const services = [Object.assign({}, PAGE.services[0], { asks: ['squareFeet'] })];
    const { ctx, page, calls } = await book(browser, { form: FORM, services }, { quote: (b) => ((b.facts || {}).squareFeet > 3000 ? { status: 409, body: { error: 'size', most: 3000 } } : null) });
    await page.fill('#bk-sqft', '4100'); await page.check('input[name="bk-main"][value="home"]'); await page.click('.bk-time >> nth=0');
    await page.waitForSelector('[data-size]', { state: 'visible' });
    ok('it says who to ask, where it can be read', (await page.textContent('[data-size]')).includes('3,000 square feet') && (await page.isHidden('[data-quote]')) && !calls.some((c) => c.action === 'book'));
    ok('the size is asked once', (await page.locator('#bk-sqft:visible').count()) === 1 && (await page.isHidden('[data-ask="squareFeet"]')));
    await page.fill('#bk-sqft', '2100'); await page.locator('#bk-sqft').blur();
    await page.waitForSelector('[data-quote]', { state: 'visible' });
    ok('a home that has a price gets it, and the line goes', await page.isHidden('[data-size]'));
    await ctx.close();
  });

  await group('their own form, which asks for no phone', async () => {
    const { ctx, page, calls, errs } = await book(browser, { form: Object.assign({}, FORM, { items: FORM.items.filter((i) => i.id !== 'q4' && i.id !== 'q7') }) });
    ok('no phone is asked for until they want texts', await page.isHidden('#bk-phone'));
    await page.fill('.cf input[autocomplete="given-name"]', 'Jordan'); await page.fill('.cf input[autocomplete="family-name"]', 'Lee'); await page.fill('#bk-email', 'jordan@example.com');
    for (const [id, v] of [['street', '1842 Willow Creek Dr'], ['city', 'Austin'], ['state', 'TX'], ['zip', '78704']]) await page.fill('#bk-' + id, v);
    await page.check('input[name="bk-main"][value="home"]'); await page.click('.bk-time >> nth=0');
    await page.check('#bk-sms');
    ok('a yes to texts asks for the number, right under it', await page.isVisible('#bk-phone') && await page.evaluate(() => document.querySelector('.bk-consent').contains(document.querySelector('#bk-phone'))));
    await page.click('[data-book]');
    ok('without one it says so', (await page.isVisible('[data-say="phone"]')) && !calls.some((c) => c.action === 'book'));
    await page.fill('#bk-phone', '512-555-0188'); await page.click('[data-book]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])');
    const b = calls.filter((c) => c.action === 'book').pop();
    ok('and with one it books, the yes and the number together', b.details.client.smsOk === true && b.details.client.phone === '512-555-0188' && errs.length === 0, [b.details.client, errs]);
    await ctx.close();
  });

  for (const w of [1280, 390]) await group('their own form, ' + w + ' wide', async () => {
    const { ctx, page, errs, calls } = await book(browser, { form: FORM }, { w });
    const labels = await page.$$eval('.cf .cf-label', (l) => l.map((e) => e.textContent.replace(' *', '')));
    ok(w + ': their questions in their order and words, with only what a booking lacks added', JSON.stringify(labels.filter((l) => FORM.items.some((i) => i.label === l))) === JSON.stringify(FORM.items.filter((i) => i.t === 'ask').map((i) => i.label)) && labels.length === 15, labels);
    ok(w + ': their title and their button', (await page.textContent('.bk-band h1')) === FORM.title && (await page.textContent('[data-book]')) === FORM.button);
    ok(w + ': nothing wider than the screen', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (w > 1000) {
      const [a, b] = await page.$$eval('.cf input[autocomplete="given-name"], .cf input[autocomplete="family-name"]', (l) => l.map((e) => e.getBoundingClientRect().top));
      ok('first and last name side by side, as theirs are', a === b, [a, b]);
    }
    await shot(page, 'copy-' + w);
    await page.click('[data-qform] summary');
    ok(w + ': a question can still be asked, under their form', (await page.isVisible('#ask-message')) && await page.evaluate(() => document.querySelector('[data-qform]').getBoundingClientRect().top > document.querySelector('[data-book]').getBoundingClientRect().bottom));
    await page.click('[data-qform] summary');
    const box = (label) => page.getByLabel(label, { exact: false }).first();
    await box('First Name').fill('Jordan'); await box('Last Name').fill('Lee'); await box('Email').fill('jordan@example.com'); await box('Property Address').fill('1842 Willow Creek Dr');
    await page.fill('#bk-city', 'Austin'); await page.fill('#bk-state', 'TX'); await page.fill('#bk-zip', '78704');
    await box('Square Footage').fill('2150');
    await page.check('input[name="bk-main"][value="home"]'); await page.click('.bk-time >> nth=0');
    await page.click('[data-book]');
    ok(w + ': a question of theirs that must be answered holds the booking', (await page.isVisible('[data-say="asked"]')) && !calls.some((c) => c.action === 'book'));
    await box('Is the home vacant').selectOption('Vacant'); await box('Gate or lockbox').fill('#42'); await page.check('.cf input[value="Buyer"]'); await box('Comments').fill('Call first.');
    await page.click('[data-book]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])');
    const b = calls.filter((c) => c.action === 'book').pop();
    ok(w + ': it books for real: the time, the name as one, and each answer by its question', b.startsAt === T0 && b.details.client.name === 'Jordan Lee' && b.details.notes === 'Call first.' && JSON.stringify(b.answers) === '{"q7":"Vacant","q8":"#42","q9":"Buyer"}' && b.home.sqft === '2150', b);
    const off = await page.$eval('[data-state="booked"]', (e) => { const r = e.getBoundingClientRect(); return Math.round((r.left + r.right) / 2 - document.documentElement.clientWidth / 2); });
    ok(w + ': "You\'re booked" sits in the middle of the page', Math.abs(off) <= 1, off);
    ok(w + ': no errors', errs.length === 0, errs);
    await ctx.close();
  });

  await group('what came over from their website', async () => {
    const sat = T0 + 3 * 86400000, home = Object.assign({}, PAGE.services[0], { asks: ['squareFeet'] });
    const about = { about: 'Marco has looked at homes since 2011.', areas: ['Austin', 'Round Rock'], faq: [{ q: 'Should I be there?', a: 'Come for the last half hour.' }], reviews: [{ text: 'Found a leak nobody saw.', by: 'Dana W.' }], fees: ['Saturday appointments add $50.'], address: '1 Main St, Austin, TX 78704', email: null, phone: null, license: '1234', associations: [] };
    const { ctx, page, calls, errs } = await book(browser, { services: [home], dayFees: true, about, days: [{ date: '2026-12-02', times: [T0] }, { date: '2026-12-05', times: [sat] }] }, {
      quote: (b) => b.facts.squareFeet > 4000 ? { status: 409, body: { error: 'size', most: 4000 } } : b.startsAt === sat ? { status: 200, body: { state: 'open', quote: { lines: [{ kind: 'service', id: 'home', name: 'Full home inspection', cents: 45000 }, { kind: 'add_on', id: 'day:6', name: 'Saturday appointment', cents: 5000 }], totalCents: 50000, minutes: 180 }, pay: null } } : null });
    ok('their fees, area, answers, reviews and about, in their words', await page.$eval('[data-about]', (e) => ['add $50.', 'Round Rock', 'Should I be there?', 'last half hour', 'Found a leak nobody saw.', 'Dana W.', 'since 2011'].every((t) => e.textContent.includes(t))));
    ok('their address and license at the foot', (await page.textContent('[data-foot-more]')) === '1 Main St, Austin, TX 78704 · License 1234');
    await page.check('input[name="bk-main"][value="home"]'); await page.click('.bk-day-tab >> nth=1'); await page.click('.bk-day-active .bk-time');
    await page.waitForFunction(() => document.querySelector('[data-v="total"]').textContent === '$500');
    ok('a Saturday adds its fee once that time is picked', (await page.textContent('[data-lines]')).includes('Saturday appointment'));
    await page.fill('#bk-sqft', '5200'); await page.locator('#bk-sqft').blur();
    await page.waitForSelector('[data-size]:not([hidden])');
    ok('a home larger than any price is asked about, with no total', (await page.textContent('[data-size]')).includes('4,000 square feet') && (await page.isHidden('[data-quote]')));
    await page.fill('#bk-name', 'Jordan Lee'); await page.fill('#bk-email', 'jordan@example.com'); await page.fill('#bk-street', '1842 Willow Creek Dr'); await page.fill('#bk-city', 'Austin'); await page.fill('#bk-state', 'TX'); await page.fill('#bk-zip', '78704');
    await page.click('[data-book]'); await page.waitForTimeout(400);
    ok('and it can\'t be booked', !calls.some((c) => c.action === 'book'));
    ok('no errors but the refused price', errs.every((e) => /409/.test(e)), errs);
    await ctx.close();
    const week = [1, 2, 3, 4, 5].map((day) => ({ day, from: '08:00', to: '17:00' })).concat([{ day: 6, from: '09:00', to: '13:30' }]);
    const offer = { services: [
      { key: 'home', name: 'Home inspection', cents: 39500, sizes: 2, under: false, tiers: [{ from: null, to: 1500, cents: 39500 }, { from: 1501, to: 2500, cents: 44500 }, { from: 2501, to: null, cents: 52500 }], minutes: 180, timed: false, check: false, adds: ['Built 1949 or earlier: +$100', 'Travel past 40 miles: +$1.50 a mile'] },
      { key: 'radon>home', name: 'Radon test', cents: 16500, sizes: 0, under: true, tiers: [], minutes: 30, timed: false, check: true },
      { key: 'sewer', name: 'Sewer scope', cents: 27500, sizes: 0, under: false, tiers: [], minutes: 90, timed: true, check: false, said: ['Sewer scope $275 (worth $400)'] }],
      discounts: [{ code: 'THANKS25', kind: 'amount', value: 2500 }], week, closed: ['christmas', '2027-01-11/2027-01-13'],
      extras: [], areas: 2, faq: 0, reviews: 0, about: false, contact: 2, fees: [], left: [{ what: 'Pool inspection: starting at $95', why: 'from' }, { what: 'A free thermal scan: $150', why: 'unclear' }], prices: true, hours: true,
      check: [{ what: 'Radon test: $165 or $185', at: 'prices' }, { what: 'Your hours', at: 'hours' }], untimed: 2, usual: { perDay: true, noticeHours: false, daysAhead: true } };
    const card = await settings(browser, { body: state({ offer }) }, { off: true });
    await card.page.waitForSelector('[data-offer]:not([hidden])');
    const said = await card.page.textContent('[data-offer-list]');
    ok('the settings say what else came over', ['THANKS25 ($25)', 'Christmas Day', 'January 11, 2027'].every((t) => said.includes(t)), said);
    ok('and what has no set price', (await card.page.textContent('[data-offer-left]')) === 'Pool inspection: starting at $95');
    ok('and the amounts that didn\'t read as a price, apart', (await card.page.textContent('[data-offer-skipped]')) === 'A free thermal scan: $150' && (await card.page.isVisible('[data-offer-skipped-box]')));
    const rows = await card.page.$$eval('[data-offer-prices] tr', (l) => l.map((tr) => [tr.querySelector('[data-name]').textContent, [...tr.querySelectorAll('[data-price] span')].map((x) => x.textContent).join(' | '), tr.querySelector('[data-long]').textContent, !tr.querySelector('[data-flag]').hidden, !tr.querySelector('[data-addon]').hidden]));
    ok('every price is shown as it was read, by size, with how long it takes', JSON.stringify(rows) === JSON.stringify([
      ['Home inspection', 'Up to 1,500 sq ft: $395 | 1,501 – 2,500 sq ft: $445 | Over 2,500 sq ft: $525 | Built 1949 or earlier: +$100 | Travel past 40 miles: +$1.50 a mile', '3 hr', false, false],
      ['Radon test', '$165', '30 min', true, true], ['Sewer scope', '$275 | Your website: “Sewer scope $275 (worth $400)”', '1 hr 30 min', false, false]]), JSON.stringify(rows));
    const first = await card.page.$$eval('[data-offer-check] li', (l) => l.map((li) => [li.querySelector('[data-what]').textContent, [...li.querySelectorAll('a')].filter((a) => !a.hidden).map((a) => a.textContent + ' ' + a.getAttribute('href')).join()]));
    ok('what the two readings disagreed on is first, each with where to fix it', (await card.page.isVisible('[data-offer-check-box]')) && JSON.stringify(first) === JSON.stringify([['Radon test: $165 or $185', 'Fix it in Prices /prices'], ['Your hours', 'Fix it below #hours']]), JSON.stringify(first));
    const hours = await card.page.$$eval('[data-offer-hours] li', (l) => l.map((li) => li.textContent));
    ok('the hours are shown as a week', JSON.stringify(hours) === JSON.stringify(['Monday to Friday: 8 AM to 5 PM', 'Saturday: 9 AM to 1:30 PM', 'Sunday: Closed']), JSON.stringify(hours));
    ok('what the website doesn\'t say is named, never passed off as theirs', (await card.page.isVisible('[data-offer-untimed]')) && (await card.page.textContent('[data-offer-usual]')) === 'Your website doesn\u2019t say how many inspections you take a day or how far ahead clients can book, so we set our usual. Change it under Limits below.', await card.page.textContent('[data-offer-usual]'));
    ok('the page is off, and says so', (await card.page.isVisible('[data-offer-off]')) && !(await card.page.isChecked('[data-f="on"]')) && (await card.page.textContent('[data-offer-turn]')).includes('Only let clients book when I\u2019m free'));
    ok('the hours link lands on the hours', (await card.page.$('#hours [data-days]')) !== null);
    await card.page.click('[data-offer-on]');
    await card.page.waitForFunction(() => document.querySelector('[data-offer-turn]').hidden);
    const pushed = card.pushes.filter((r) => r.kind === 'booking_settings').pop();
    ok('one tap turns it on and saves it', !!pushed && pushed.data.on === true && pushed.data.slug === 'rivera' && (await card.page.isChecked('[data-f="on"]')) && (await card.page.isHidden('[data-offer-off]')), JSON.stringify(pushed && pushed.data));
    ok('no errors on the look screen', card.errs.length === 0, card.errs);
    await card.ctx.close();
    // Not shown to be theirs: its colors, a plain word why, and nothing to turn on.
    const stranger = await settings(browser, { body: state({ unproven: true, offer: null, form: null, prove: { mails: [], sent: null } }) }, { off: true });
    await stranger.page.waitForSelector('[data-look-unproven]:not([hidden])');
    ok('a website not shown to be theirs gives colors and says how to show it is', (await stranger.page.textContent('[data-look-unproven]')).includes('Put your booking button on your website') && (await stranger.page.isHidden('[data-offer]')) && (await stranger.page.isHidden('[data-offer-turn]')));
    ok('with no address shown on the website, only the button way is offered', (await stranger.page.isVisible('[data-prove="none"]')) && (await stranger.page.isHidden('[data-prove="ask"]')) && (await stranger.page.isHidden('[data-prove="sent"]')) && (await stranger.page.isHidden('[data-prove="save"]')));
    await stranger.ctx.close();
    // Proving it with a code: the addresses the website shows, the code's box, what can go wrong, and everything coming over.
    let codeSays = [429, { error: 'slow' }];
    const proving = { mails: ['info@riverahomeinspections.com', 'marco.rivera.with.a.rather.long.name@riverahomeinspections.com'], sent: null };
    const owner = await settings(browser, (b) => {
      if (b.action === 'prove') { if (codeSays) { const [status, body] = codeSays; codeSays = null; return { status, body }; } proving.sent = { to: b.to, until: Date.now() + 1800000 }; }
      if (b.action === 'code' && b.code !== '123456') return { status: 400, body: { error: 'code' } };
      if (b.action === 'code') return { body: state({ unproven: false, offer: null, form: null, prove: null }) };
      if (b.action === 'read') return { body: state({ offer }) };
      return { body: state({ unproven: true, offer: null, form: null, prove: proving }) };
    }, { off: true, w: 390 });
    const op = owner.page;
    await op.waitForSelector('[data-prove="ask"]:not([hidden])');
    ok('a code is offered to each address the website shows, and nothing runs off a phone', (await op.$$eval('[data-prove-mails] button', (b) => b.map((x) => x.textContent))).join('|') === 'Email a code to ' + proving.mails[0] + '|Email a code to ' + proving.mails[1] && (await op.evaluate(() => document.documentElement.scrollWidth)) <= 390);
    await op.click('[data-prove-mails] button');
    await op.waitForSelector('[data-look-say="wait"]:not([hidden])');
    ok('asked too soon: said, and the page is as it was', await op.isVisible('[data-prove="ask"]'));
    await op.click('[data-prove-mails] button');
    await op.waitForSelector('[data-prove="sent"]:not([hidden])');
    ok('then the box for the code, and where it went', (await op.textContent('[data-prove-to]')) === proving.mails[0] && (await op.isHidden('[data-prove="ask"]')) && (await op.isHidden('[data-look-say="wait"]')));
    await shot(op, 'prove-code');
    await op.click('[data-prove-again]');
    ok('another code can be asked for', await op.isVisible('[data-prove="ask"]'));
    await op.click('[data-prove-mails] button');
    await op.waitForSelector('[data-prove="sent"]:not([hidden])');
    await op.fill('[data-prove-code]', '000000'); await op.click('[data-prove-go]');
    await op.waitForSelector('[data-look-say="code"]:not([hidden])');
    await op.fill('[data-prove-code]', '123456'); await op.press('[data-prove-code]', 'Enter');
    await op.waitForSelector('[data-offer]:not([hidden])');
    ok('the right code brings everything over by itself', (await op.isHidden('[data-look-unproven]')) && (await op.isHidden('[data-look-say="code"]')) && owner.asks.filter((a) => a.action).map((a) => a.action).slice(-2).join() === 'code,read', owner.asks);
    ok('no errors while proving', owner.errs.length === 0, owner.errs);
    await owner.ctx.close();
    // What the website is made with opens that maker's steps; a pick of their own stays; and the page found on it is said.
    const wix = await settings(browser, { body: state({ offer, builder: 'wix', linked: true }) });
    await wix.page.waitForFunction(() => document.querySelector('[data-made]').value === 'wix');
    const steps = () => wix.page.$$eval('[data-made-for]', (els) => [...new Set(els.filter((e) => !e.hidden).map((e) => e.getAttribute('data-made-for')))].join());
    ok('their website builder is picked for them, with only its steps, and no code where Wix needs none', (await steps()) === 'wix' && (await wix.page.isHidden('[data-embed-copy="frame"]')) && (await wix.page.isVisible('[data-embed-found]')));
    await wix.page.selectOption('[data-made]', 'squarespace');
    ok('another one can be picked', (await steps()) === 'squarespace' && (await wix.page.isVisible('[data-embed-copy="frame"]')));
    await shot(wix.page, 'install'); await wix.ctx.close();
    // The website changed later: said, and nothing touched until they ask.
    const later = await settings(browser, { body: state({ offer, changed: true }) });
    await later.page.waitForSelector('[data-look-changed]:not([hidden])');
    ok('a website that changed later is said, with Look again', (await later.page.textContent('[data-look-changed]')).includes('Nothing here was changed') && (await later.page.isHidden('[data-offer-turn]')), 'the page is on: no Turn on');
    await later.ctx.close();
  });

  await group('the settings card', async () => {
    let now = state(), fails = false;
    const { ctx, page, errs, asks, pushes } = await settings(browser, (b) => {
      if (fails) return { status: 503, body: { error: 'database' } };
      if (b.action === 'set') { if (b.website === 'nope') return { status: 400, body: { error: 'website' } }; now = Object.assign({}, now, b.mode ? { mode: b.mode } : {}, b.own ? { own: b.own.map((q, i) => Object.assign({ id: 'x' + (i + 1) }, q)) } : {}); }
      return { body: now };
    });
    await page.waitForSelector('[data-look]:not([hidden])');
    ok('it says which website it matched, and "site" is picked with nothing to set up', (await page.textContent('[data-look-address]')) === 'riverahomeinspections.com' && (await page.isChecked('[data-look-mode][value="site"]')) && (await page.isHidden('[data-look-questions]')));
    ok('"See your page" opens the page as this choice shows it', (await page.getAttribute('[data-look-see]', 'href')) === '/book/rivera?as=site');
    await page.check('[data-look-mode][value="copy"]');
    await page.waitForSelector('[data-look-questions]:not([hidden])');
    ok('a choice is kept as it is made, apart from the page\'s own Save', JSON.stringify(asks[1]) === '{"action":"set","mode":"copy"}' && pushes.length === 0 && (await page.getAttribute('[data-look-see]', 'href')) === '/book/rivera?as=copy');
    await page.click('[data-look-questions] summary');
    ok('each copied question can be turned off, but one a booking needs', JSON.stringify(await page.$$eval('[data-look-list] [data-on]', (l) => l.map((c) => [c.checked, c.disabled]))) === '[[true,true],[true,false],[false,false]]');
    ok('what was changed or left out is said', (await page.textContent('[data-look-changes]')).includes('Preferred Date: your clients pick from your real open times') && (await page.textContent('[data-look-changes]')).includes('Upload your contract: files'));
    await page.click('[data-look-list] li:nth-child(2) input');
    await page.waitForFunction(() => !document.querySelector('[data-look-list] li:nth-child(2) input').disabled);
    ok('turning one off sends every switch, so none is lost', JSON.stringify(asks[2]) === '{"action":"set","switched":{"q8":false,"q9":false}}', asks[2]);
    await page.click('[data-look-own] summary');
    await page.click('[data-own-add]');
    ok('an empty question is not sent', (await page.isVisible('[data-look-say="own"]')) && asks.length === 3);
    await page.fill('[data-own="label"]', 'Who pays?'); await page.selectOption('[data-own="kind"]', 'pick'); await page.fill('[data-own="options"]', 'Buyer\n\n Seller '); await page.check('[data-own="required"]');
    await page.click('[data-own-add]');
    await page.waitForSelector('[data-look-own-list] li');
    ok('a question of their own, with its list', JSON.stringify(asks[3]) === '{"action":"set","own":[{"label":"Who pays?","kind":"pick","required":true,"options":["Buyer","Seller"]}]}' && (await page.inputValue('[data-own="label"]')) === '', asks[3]);
    fails = true;
    await page.click('[data-look-mode][value="plain"]');
    await page.waitForSelector('[data-look-say="failed"]:not([hidden])');
    ok('a choice that couldn\'t be kept is taken back, and it says so', await page.isChecked('[data-look-mode][value="copy"]'));
    fails = false; asks.pop();
    await page.fill('[data-look-website]', 'nope'); await page.click('[data-look-again]');
    await page.waitForSelector('[data-look-say="website"]:not([hidden])');
    ok('a wrong address is said so, and stays to be put right', (await page.inputValue('[data-look-website]')) === 'nope' && JSON.stringify(asks[4]) === '{"action":"set","website":"nope"}');
    ok('no errors', errs.length === 0, errs);
    await shot(page, 'settings'); await ctx.close();
  });

  await group('the settings card, when asking how the reading went fails once', async () => {
    let gets = 0;
    const { ctx, page } = await settings(browser, (b) => { gets += b.action === 'get'; return gets === 2 ? { status: 503, body: { error: 'down' } } : { body: state({ reading: gets < 3 }) }; });
    await page.waitForSelector('[data-look-state="reading"]:not([hidden])');
    await page.waitForSelector('[data-look-state="reading"]', { state: 'hidden' });
    ok('it asks again, and shows what was found', gets === 3 && (await page.isEnabled('[data-look-again]')), gets);
    await ctx.close();
  });

  await group('the settings card, other ways it can go', async () => {
    const other = await settings(browser, { body: state({ form: null, other: 'Spectora' }) }, { w: 390 });
    await other.page.waitForSelector('[data-look]:not([hidden])');
    ok('another company\'s form can\'t be picked, and it says why', (await other.page.isDisabled('[data-look-mode][value="copy"]')) && (await other.page.textContent('[data-look-why="other"]')).includes('books through Spectora') && (await other.page.isVisible('[data-look-why="other"]')) && (await other.page.isHidden('[data-look-why="none"]')));
    ok('nothing wider than a phone', await other.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot(other.page, 'settings-phone'); await other.ctx.close();
    const none = await settings(browser, { body: state({ form: null, look: null, logo: null, address: null, status: null }) });
    await none.page.waitForSelector('[data-look]:not([hidden])');
    ok('no website known: it asks for the address', await none.page.isVisible('[data-look-state="none"]'));
    await none.ctx.close();
    // A website that couldn't be read: the inspector is told which way it went wrong, in one plain line, never a bare card.
    for (const why of ['refused', 'down', 'empty', 'address']) {
      const miss = await settings(browser, { body: state({ form: null, look: null, logo: null, status: why, offer: null }) });
      await miss.page.waitForSelector('[data-look]:not([hidden])');
      const shown = await miss.page.$$eval('[data-look-state]:not([hidden])', (els) => els.map((e) => e.getAttribute('data-look-state')));
      ok(why + ': one plain line says the website couldn\'t be read', shown.length === 1 && shown[0] === why && (await miss.page.textContent('[data-look-state="' + why + '"]')).trim().length > 40, shown);
      if (why === 'refused' || why === 'empty') await shot(miss.page, 'settings-' + why);
      await miss.ctx.close();
    }
    for (const status of [403, 404]) {
      const off = await settings(browser, { status, body: { error: 'role' } });
      await off.page.waitForTimeout(300);
      ok(status + ': the card isn\'t shown', (await off.page.isHidden('[data-look]')) && (await off.page.isHidden('[data-look-only]')));
      await off.ctx.close();
    }
  });

  await browser.close();
  console.log('');
  console.log(failed ? failed + ' CHECK(S) FAILED' : 'every check passed');
  process.exit(failed ? 1 : 0);
})();

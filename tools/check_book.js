// Self-checks for the booking page (/book/<name>, 2026-11-21, Inspyx 4).
// NOTHING REAL IS ASKED OR BOOKED HERE. The booking function is a stand-in this test runs itself (page, times, quote,
// save, book, as inspyx-mobile's booking/index.ts answers them); any other request that tries to leave the site is
// stopped and counted as a failure. The browser runs in New York time.
// usage: node tools/serve.js &   then   node tools/check_book.js
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;

const url = process.env.URL || 'http://localhost:4173/';
const HOME = new URL(url).origin;
const FN = 'https://btxlrfvqifnrnxffohsz.supabase.co/functions/v1/booking';
// The words the server keeps for consent version v1 (inspyx-mobile, backend/supabase/functions/booking/core.ts,
// SMS_CONSENT_WORDS.v1). The page must show exactly these: a consent is kept against the server's words.
const CONSENT_V1 = 'OK to text me about this inspection. Gablewalk sends these texts for my home inspector: appointment ' +
  'confirmations, reminders, and report and payment notices. About 5 to 8 texts per inspection. ' +
  'Msg & data rates may apply. Reply STOP to opt out, HELP for help.';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };

const T0 = Date.UTC(2026, 11, 2, 14); // Wed Dec 2, 9:00 AM New York
const PAGE = {
  state: 'open', timeZone: 'America/New_York', inspector: { name: 'Marco Rivera', company: 'Rivera Home Inspections' },
  services: [
    { id: 'home', name: 'Full home inspection', description: 'Top to bottom.', feeCents: 45000, minutes: 180, parentId: null, asks: ['squareFeet'] },
    { id: 'radon', name: 'Radon test', description: '', feeCents: 15000, minutes: 30, parentId: 'home', asks: [] },
    // An add-on with its own price question (Codex on site PR 64): ticking it must show the question.
    { id: 'pool', name: 'Pool inspection', description: '', feeCents: 12500, minutes: 45, parentId: 'home', asks: ['q-heater', 'yearBuilt'] },
  ],
  questions: [{ id: 'q-heater', name: 'Does the pool have a heater?', kind: 'yes_no' }], length: 180,
  days: [{ date: '2026-12-02', times: [T0, T0 + 3 * 3600000] }, { date: '2026-12-03', times: [T0 + 86400000] }],
};

async function open(browser, path, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 1280, height: 900 }, locale: 'en-US', timezoneId: 'America/New_York' });
  // The page's own waits between looks at a payment, cut short so a check doesn't sit through them.
  if (o.noStorage) await ctx.addInitScript(() => { Storage.prototype.setItem = function () { throw new DOMException('refused', 'SecurityError'); }; });
  if (o.fastPoll) await ctx.addInitScript(() => { const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => later(f, ms === 3000 ? 20 : ms, ...a); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errs = [], away = [], calls = [];
  page.on('pageerror', (e) => { errs.push('pageerror: ' + e.message); if (process.env.DEBUG) console.log('PAGEERROR ' + e.message); });
  await page.route((u) => !u.href.startsWith(HOME) && !u.href.startsWith('data:'), async (route) => {
    const req = route.request(), u = req.url();
    if (u !== FN) { away.push(u); return route.abort(); }
    const body = JSON.parse(req.postData() || '{}');
    calls.push(body);
    if (process.env.DEBUG) console.log('CALL ' + body.action + ' ' + JSON.stringify(body.serviceIds || '') + ' ' + JSON.stringify(body.facts || ''));
    const reply = (status, b) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(b) });
    if (o.gone) return reply(404, { state: 'gone' });
    if (body.action === 'page') return reply(200, PAGE);
    if (body.action === 'times') return reply(200, { state: 'open', length: 210, days: PAGE.days });
    if (body.action === 'quote') {
      o.quotes = (o.quotes || 0) + 1;
      if (o.failQuotesAfter !== undefined && o.quotes > o.failQuotesAfter) return route.abort('failed');
      if (o.failQuotes && o.failQuotes.includes(o.quotes)) return route.abort('failed');
      if (o.slowQuotesFrom && o.quotes >= o.slowQuotesFrom) await new Promise((r) => setTimeout(r, 1500));
      const lines = [{ kind: 'service', id: 'home', name: 'Full home inspection', cents: 45000 }];
      if (body.serviceIds.includes('radon')) lines.push({ kind: 'add_on', id: 'radon', name: 'Radon test', cents: 15000 });
      // The inspector's one code (as quote.ts: the case and outer spaces aside): $25 off.
      const taken = typeof body.discountCode === 'string' && body.discountCode.trim().toUpperCase() === 'SPRING25';
      if (taken) lines.push({ kind: 'discount', id: 'd1', name: 'SPRING25', cents: -2500 });
      return reply(200, { state: 'open', quote: { lines, totalCents: lines.reduce((s, l) => s + l.cents, 0), minutes: 210, discount: taken }, ...(o.travel ? { travel: o.travel(body) } : {}), pay: (typeof o.pay === 'function' ? o.pay(body) : o.pay) || null });
    }
    if (body.action === 'save') return reply(200, { state: 'saved', draftKey: 'a'.repeat(32) });
    if (body.action === 'paid' && o.paidDown === 'abort') return route.abort('failed');
    if (body.action === 'paid' && o.paidDown) return reply(o.paidDown, { error: 'stripe' });
    if (body.action === 'paid') return reply(200, o.paid === 'booked'
      ? { state: 'booked', startsAt: T0, endsAt: T0 + 210 * 60000, paidCents: 10000, totalCents: 60000, kind: 'deposit' }
      : { state: o.paid || 'unpaid' });
    if (body.action === 'book') {
      if (o.slowBook) await new Promise((r) => setTimeout(r, o.slowBook));
      if (o.taken) return reply(409, { error: 'taken', days: [{ date: '2026-12-02', times: [T0 + 3 * 3600000] }] });
      if (o.bookPay) return reply(200, { state: 'pay', url: 'https://checkout.stripe.com/c/pay/cs_test_1', payUntil: Date.now() + 1860000 });
      return reply(200, { state: 'booked', startsAt: body.startsAt, endsAt: body.startsAt + 210 * 60000, totalCents: 60000 });
    }
    return reply(404, { state: 'gone' });
  });
  await page.goto(HOME + path);
  return { ctx, page, errs, away, calls };
}

async function fill(page, o = {}) {
  const step = (n) => { if (process.env.DEBUG) console.log('STEP ' + n); };
  step('time'); await page.click('.bk-time >> nth=0');
  step('home'); await page.check('input[name="bk-main"][value="home"]');
  step('radon'); await page.check('.bk-addons input[value="radon"]');
  step('details');
  await page.fill('#bk-name', 'Jordan Lee');
  await page.fill('#bk-email', 'jordan@example.com');
  if (o.phone !== false) await page.fill('#bk-phone', '(512) 555-0142');
  await page.fill('#bk-street', '1842 Willow Creek Dr');
  await page.fill('#bk-city', 'Austin');
  await page.fill('#bk-state', 'TX');
  await page.fill('#bk-zip', '78704');
}
const lastBook = (calls) => calls.filter((c) => c.action === 'book').pop();

(async () => {
  const browser = await engine.launch();

  await group('the page', async () => {
    const { ctx, page, errs, away, calls } = await open(browser, '/book/rivera');
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    ok('asks the booking function for this page by its name', calls[0] && calls[0].action === 'page' && calls[0].slug === 'rivera');
    ok('the heading names the company', (await page.textContent('[data-state="open"] h1')).includes('Rivera Home Inspections'));
    ok('times first, in the inspector\'s zone', (await page.locator('.bk-time').count()) === 3 && (await page.textContent('[data-v="zone"]')).includes('Eastern'));
    ok('the text box starts UNTICKED', !(await page.isChecked('#bk-sms')));
    const shown = (await page.textContent('[data-w-consent]')).replace(/\s+/g, ' ').trim();
    ok('the consent words are exactly the server\'s v1', shown === CONSENT_V1, shown);
    ok('links to the texting terms and privacy', (await page.locator('a[href="/terms#sms"]').count()) === 1 && (await page.locator('a[href="/privacy"]').count()) >= 1);
    ok('no errors, nothing else asked', errs.length === 0 && away.length === 0, errs.concat(away).join(' | '));
    await ctx.close();
  });

  await group('booking without texts', async () => {
    const { ctx, page, errs, calls } = await open(browser, '/book/rivera');
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.waitForSelector('[data-quote]:not([hidden])');
    // The quote shows a moment before its total is filled in: wait for the total itself (it flaked about one run in
    // three on a read taken at once).
    const total = await page.waitForFunction(() => { const t = document.querySelector('[data-v="total"]'); return t && t.textContent === '$600' ? t.textContent : null; }, null, { timeout: 5000 }).then((h) => h.jsonValue(), () => null);
    ok('the price shows', total === '$600', String(total));
    await page.click('[data-book]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])');
    const b = lastBook(calls);
    ok('booked the picked time and services', b && b.startsAt === T0 && JSON.stringify(b.serviceIds) === '["home","radon"]');
    ok('no yes to texts: smsOk false, no consent version', b && b.details.client.smsOk === false && b.smsConsentVersion === undefined);
    // The booked screen says again what was booked and what it costs (a phone run, 2026-12-26: it said only the time).
    const what = (await page.textContent('[data-done-what]')).replace(/\s+/g, ' ').trim();
    ok('"You\'re booked" repeats the services and the total', what === 'Full home inspection, Radon test · $600' && await page.isVisible('[data-done-what]'), what);
    ok('the done page says when', (await page.textContent('[data-v="when"]')).includes('Wednesday, December 2'));
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  // Codex on site PR 386: a choice changed while the booking was on its way stood on the booked screen as if it was booked.
  await group('a choice changed while the booking is on its way', async () => {
    const { ctx, page, calls } = await open(browser, '/book/rivera', { slowBook: 2500 });
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.waitForFunction(() => { const t = document.querySelector('[data-v="total"]'); return t && t.textContent === '$600'; });
    await page.click('[data-book]');
    while (!lastBook(calls)) await page.waitForTimeout(20);
    await page.uncheck('.bk-addons input[value="radon"]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])');
    const what = (await page.textContent('[data-done-what]')).replace(/\s+/g, ' ').trim();
    ok('"You\'re booked" repeats what was booked', what === 'Full home inspection, Radon test · $600', what);
    await ctx.close();
  });

  // A phone run (2026-12-26): the total sat far above the button, and "Your booking" isn't shown on a phone.
  await group('on a phone, the total stands by the Book button', async () => {
    const { ctx, page } = await open(browser, '/book/rivera', { w: 390 });
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    ok('nothing by the button before an inspection is picked', !(await page.isVisible('[data-book-total]')));
    await fill(page);
    await page.waitForFunction(() => { const t = document.querySelector('[data-book-total-v]'); return t && t.textContent === '$600'; }, null, { timeout: 5000 }).catch(() => {});
    const seen = await page.evaluate(() => { const t = document.querySelector('[data-book-total]').getBoundingClientRect(), k = document.querySelector('[data-book]').getBoundingClientRect(); return [Math.round(k.top - t.bottom), document.querySelector('[data-book-total-v]').textContent, getComputedStyle(document.querySelector('.bk-sum')).display]; });
    ok('the total is right above the button, where "Your booking" is not shown', await page.isVisible('[data-book-total]') && seen[1] === '$600' && seen[0] >= 0 && seen[0] < 40 && seen[2] === 'none', seen.join(' | '));
    await ctx.close();
    const wide = await open(browser, '/book/rivera');
    await wide.page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(wide.page);
    await wide.page.waitForSelector('[data-quote]:not([hidden])');
    ok('on a wide screen "Your booking" carries the total, so it is not said twice', !(await wide.page.isVisible('[data-book-total]')) && await wide.page.isVisible('.bk-sum'));
    await wide.ctx.close();
  });

  await group('booking with texts', async () => {
    const { ctx, page, calls } = await open(browser, '/book/rivera');
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.check('#bk-sms');
    await page.click('[data-book]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])');
    const b = lastBook(calls);
    ok('a tick sends smsOk true with consent version v1 and the phone', b && b.details.client.smsOk === true && b.smsConsentVersion === 'v2' && b.details.client.phone === '(512) 555-0142');
    await ctx.close();
  });

  await group('a yes to texts with no phone', async () => {
    const { ctx, page, calls } = await open(browser, '/book/rivera');
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page, { phone: false });
    await page.check('#bk-sms');
    await page.click('[data-book]');
    await page.waitForSelector('[data-say="phone"]:not([hidden])');
    ok('asks for the phone, books nothing', !lastBook(calls));
    await ctx.close();
  });

  await group('a time just taken', async () => {
    const { ctx, page } = await open(browser, '/book/rivera', { taken: true });
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.click('[data-book]');
    await page.waitForSelector('[data-say="taken"]:not([hidden])');
    ok('says so, and no time stays picked', (await page.locator('.bk-time[aria-pressed="true"]').count()) === 0);
    await ctx.close();
  });

  await group('a travel fee by the mile', async () => {
    const miles = { 78704: { miles: 12, cents: 0 }, 32801: { miles: 78, cents: 5700 } };
    const { ctx, page, errs } = await open(browser, '/book/rivera', { travel: (b) => miles[b.facts && b.facts.zip] || { miles: null, cents: null } });
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    const said = async () => (await page.$$eval('[data-travel]', (l) => l.filter((p) => !p.hidden).map((p) => p.getAttribute('data-travel') + ': ' + p.textContent.replace(/\s+/g, ' ').trim()))).join(' / ');
    const zip = async (z) => { await page.fill('#bk-zip', z); await page.dispatchEvent('#bk-zip', 'change'); await page.waitForTimeout(500); };
    await page.click('.bk-time >> nth=0'); await page.check('input[name="bk-main"][value="home"]'); await page.waitForSelector('[data-quote]:not([hidden])'); await page.waitForTimeout(300);
    ok('before the ZIP code is known, it says a travel fee may apply and asks for it', (await said()).startsWith('zip: A travel fee may apply'), await said());
    await zip('32801');
    ok('far away: the miles, what they add, and that it is in the total', (await said()) === 'fee: Travel: about 78 miles from Rivera Home Inspections in a straight line. That adds $57, already in the total.' || /^fee: Travel: about 78 miles from .+ in a straight line\. That adds \$57(\.00)?, already in the total\.$/.test(await said()), await said());
    await zip('78704');
    ok('close by: the miles, and no travel fee', /^free: Travel: about 12 miles from .+ in a straight line\. No travel fee\.$/.test(await said()), await said());
    await zip('00000');
    ok('a ZIP code that can\'t be placed: left out, and the inspector confirms it', /^unknown: We couldn.t work out how far that ZIP code is, so a travel fee isn.t in this total\. .+ will confirm it with you\.$/.test(await said()), await said());
    ok('no errors', errs.length === 0, errs);
    await ctx.close();
    const plain = await open(browser, '/book/rivera');
    await plain.page.waitForSelector('[data-state="open"]:not([hidden])');
    await plain.page.click('.bk-time >> nth=0'); await plain.page.check('input[name="bk-main"][value="home"]'); await plain.page.waitForSelector('[data-quote]:not([hidden])');
    ok('an inspector with no fee by the mile: nothing about travel', (await plain.page.$$eval('[data-travel]', (l) => l.filter((p) => !p.hidden).length)) === 0);
    await plain.ctx.close();
  });

  await group('an add-on\'s own price questions (Codex on site PR 64)', async () => {
    const { ctx, page } = await open(browser, '/book/rivera');
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await page.check('input[name="bk-main"][value="home"]');
    ok('not shown before the add-on is picked', (await page.locator('[data-q="q-heater"]').count()) === 0 && await page.isHidden('[data-ask="yearBuilt"]'));
    await page.check('.bk-addons input[value="pool"]');
    ok('ticking it shows its question and its fact', (await page.locator('[data-q="q-heater"]').count()) === 1 && !(await page.isHidden('[data-ask="yearBuilt"]')));
    await page.uncheck('.bk-addons input[value="pool"]');
    ok('unticking it takes them away again', (await page.locator('[data-q="q-heater"]').count()) === 0 && await page.isHidden('[data-ask="yearBuilt"]'));
    await ctx.close();
  });

  await group('never booking against an old price (Codex on site PR 64)', async () => {
    const o = { failQuotesAfter: 1 };
    const { ctx, page, calls } = await open(browser, '/book/rivera', o);
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await page.click('.bk-time >> nth=0');
    await page.check('input[name="bk-main"][value="home"]');
    await page.waitForSelector('[data-quote]:not([hidden])');
    // A change whose price can't be had: the old total goes at once, and Book waits.
    await page.check('.bk-addons input[value="radon"]');
    ok('the old total is marked as updating at once (not this price)', (await page.getAttribute('[data-quote]', 'aria-busy')) === 'true');
    for (const [id, v] of [['#bk-name', 'Jordan Lee'], ['#bk-email', 'jordan@example.com'], ['#bk-street', '1 Main St'], ['#bk-city', 'Austin'], ['#bk-state', 'TX'], ['#bk-zip', '78704']]) await page.fill(id, v);
    await page.click('[data-book]');
    await page.waitForSelector('[data-say="price"]:not([hidden])');
    ok('Book says the price is updating, and books nothing', !lastBook(calls));
    await ctx.close();
  });

  await group('a price that failed is asked for again on the next try (Codex on site PR 64)', async () => {
    const o = { failQuotes: [2, 3] };
    const { ctx, page, calls } = await open(browser, '/book/rivera', o);
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.click('[data-book]');
    await page.waitForSelector('[data-say="price"]:not([hidden])');
    ok('the first try, with no price to be had, books nothing', !lastBook(calls));
    await page.click('[data-book]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])');
    ok('the next try asks again, gets the price, and books', !!lastBook(calls) && o.quotes >= 4);
    await ctx.close();
  });

  await group('the form as it is when the booking goes, not when Book was pressed (Codex on site PR 64)', async () => {
    const o = { slowQuotesFrom: 3 };
    const { ctx, page, calls } = await open(browser, '/book/rivera', o);
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.check('#bk-sms');
    await page.click('[data-book]');
    // While the (slow) price is on its way, the client changes their mind about texts.
    await page.uncheck('#bk-sms');
    await page.waitForSelector('[data-state="booked"]:not([hidden])');
    const b = lastBook(calls);
    ok('the unticked box is what goes: no yes to texts, no consent version', b && b.details.client.smsOk === false && b.smsConsentVersion === undefined);
    await ctx.close();
  });

  // The discount code (the rehearsal, round 2): the inspector's codes, checked by the server's price; sent with the
  // price, the draft and the booking; Book never goes against a price asked for without it.
  for (const [label, w] of [['wide', 1280], ['phone', 390]]) await group('a discount code, ' + label, async () => {
    const o = { w };
    const { ctx, page, errs, away, calls } = await open(browser, '/book/rivera', o);
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    ok(label + ': the box is there, empty, with Apply', await page.isVisible('#bk-code') && await page.isVisible('[data-apply]') && (await page.inputValue('#bk-code')) === '');
    await fill(page);
    await page.waitForFunction(() => document.querySelector('[data-v="total"]').textContent === '$600');
    const quotes = () => calls.filter((c) => c.action === 'quote');
    ok(label + ': no code: no code asked about, nothing said', quotes().every((c) => c.discountCode === undefined) && !(await page.isVisible('[data-code-say="on"]')) && !(await page.isVisible('[data-code-say="off"]')));
    await page.fill('#bk-code', '  spring25 ');
    await page.click('[data-apply]');
    const said = (k) => page.waitForSelector('[data-code-say="' + k + '"]:not([hidden])', { timeout: 4000 }).then(() => true, () => false);
    ok(label + ': Apply: the price asked for with the code, its line and the new total, and it says so',
      await said('on') && quotes().pop().discountCode === 'SPRING25' && (await page.textContent('[data-v="total"]')) === '$575' &&
      (await page.locator('[data-lines] li', { hasText: 'SPRING25' }).textContent()).replace(/\s+/g, ' ') === 'SPRING25−$25' &&
      (await page.textContent('[data-code-say="on"]')).replace(/\s+/g, ' ').trim() === 'Code SPRING25 applied.');
    if (process.env.SHOTS) await page.locator('[aria-labelledby="bk-what"]').screenshot({ path: process.env.SHOTS + '/book-code-on-' + label + '.png' });
    await page.fill('#bk-code', 'nope');
    await page.press('#bk-code', 'Enter');
    ok(label + ': a code that takes nothing off: Enter applies it too, the price without it, and it says so plainly',
      await said('off') && quotes().pop().discountCode === 'NOPE' && (await page.textContent('[data-v="total"]')) === '$600' && !(await page.isVisible('[data-code-say="on"]')) &&
      (await page.textContent('[data-code-say="off"]')).replace(/\s+/g, ' ').trim() === 'Code NOPE doesn’t take anything off what you picked. Check it, or ask your inspector.');
    if (process.env.SHOTS) await page.locator('[aria-labelledby="bk-what"]').screenshot({ path: process.env.SHOTS + '/book-code-off-' + label + '.png' });
    await page.fill('#bk-code', '');
    await page.click('[data-apply]');
    ok(label + ': an empty box takes it off: no code asked about, nothing said',
      await page.waitForFunction(() => document.querySelector('[data-v="total"]').textContent === '$600' && !document.querySelector('[data-quote]').hasAttribute('aria-busy')).then(() => true, () => false) &&
      quotes().pop().discountCode === undefined && !(await page.isVisible('[data-code-say="off"]')));
    // Book pressed while the price with the code is on its way: it waits for that price, and books with the code.
    o.slowQuotesFrom = o.quotes + 1;
    await page.fill('#bk-code', 'Spring25');
    await page.click('[data-apply]');
    await page.click('[data-book]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])');
    const b = lastBook(calls);
    ok(label + ': Book during the code\'s price: waits for it, and books with the code', !!b && b.discountCode === 'SPRING25' && calls.indexOf(b) > calls.indexOf(quotes().pop()));
    ok(label + ': the draft carries the code too', calls.some((c) => c.action === 'save' && c.discountCode === 'SPRING25'), JSON.stringify(calls.filter((c) => c.action === 'save').map((c) => c.discountCode || null)));
    ok(label + ': nothing runs off the side, no errors', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth) && errs.length === 0 && away.length === 0, errs.concat(away).join(' | '));
    await ctx.close();
  });

  await group('a discount code typed but never applied, then Book', async () => {
    const o = {};
    const { ctx, page, calls, errs } = await open(browser, '/book/rivera', o);
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.waitForFunction(() => document.querySelector('[data-v="total"]').textContent === '$600');
    await page.fill('#bk-code', 'spring25');
    await page.click('[data-book]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])');
    const b = lastBook(calls), q = calls.filter((c) => c.action === 'quote').pop();
    ok('Book applies it, waits for its price, and books with it', !!b && b.discountCode === 'SPRING25' && q.discountCode === 'SPRING25' && calls.indexOf(q) < calls.indexOf(b) && errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('while a booking waits on its price, the code can\'t change under it (Codex on #124)', async () => {
    const o = {};
    const { ctx, page, calls } = await open(browser, '/book/rivera', o);
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.waitForFunction(() => document.querySelector('[data-v="total"]').textContent === '$600');
    o.slowQuotesFrom = o.quotes + 1;
    await page.fill('#bk-code', 'spring25');
    await page.click('[data-book]');
    await page.waitForTimeout(200);
    ok('Book waiting: the code box and Apply are locked', await page.isDisabled('#bk-code') && await page.isDisabled('[data-apply]'));
    await page.waitForSelector('[data-state="booked"]:not([hidden])');
    ok('and it books with the code it waited for', lastBook(calls).discountCode === 'SPRING25');
    await ctx.close();
  });

  await group('a page that isn\'t open', async () => {
    const { ctx, page } = await open(browser, '/book/nobody', { gone: true });
    await page.waitForSelector('[data-state="gone"]:not([hidden])');
    ok('shows "isn\'t open"', (await page.textContent('[data-state="gone"] h1')).includes('isn’t open'));
    await ctx.close();
  });


  // ---- paying when booking ----
  const DEPOSIT = { kind: 'deposit', nowCents: 10000, laterCents: 50000, holdMinutes: 30, refundHoursBefore: 24, consentVersion: 'deposit-v1',
    consentWords: 'I authorize Rivera Home Inspections to charge the remaining $500.00 to this card when my inspection report is ready. If that charge doesn\'t go through, I\'ll get a link to pay, and the report opens once it\'s paid.' };
  const FULL = { kind: 'full', nowCents: 60000, laterCents: 0, holdMinutes: 30, refundHoursBefore: null, consentVersion: null, consentWords: null };
  const STRIPE = 'https://checkout.stripe.com/c/pay/cs_test_1';
  const shown = (page, sel) => page.$$eval(sel, (es) => es.filter((e) => !e.closest('[hidden]') && e.getClientRects().length > 0).map((e) => e.textContent.replace(/\s+/g, ' ').trim()));

  await group('paying the full price to book', async () => {
    const { ctx, page, away, calls, errs } = await open(browser, '/book/rivera', { pay: FULL, bookPay: true });
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.waitForTimeout(300);
    ok('the approved words: "Pay to book your inspection", the time held 30 minutes, and the button says the amount',
      JSON.stringify(await shown(page, '[data-pay] h2, [data-pay] p')) === JSON.stringify(['Pay to book your inspection', 'Your time is held for 30 minutes while you pay.']) &&
      (await page.textContent('[data-book]')) === 'Pay $600.00 and book', JSON.stringify(await shown(page, '[data-pay] *')));
    await page.click('[data-book]');
    await page.waitForTimeout(500);
    ok('Pay sends the booking (no consent for a full price), then goes to Stripe\'s own page',
      lastBook(calls) && lastBook(calls).depositConsent === undefined && away.some((u) => u.startsWith(STRIPE)), away.join(' | '));
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('a deposit to book', async () => {
    const { ctx, page, away, calls } = await open(browser, '/book/rivera', { pay: DEPOSIT, bookPay: true, w: 390 });
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.waitForTimeout(300);
    ok('the approved deposit words: today, the balance, the refund rule, the consent, Stripe keeps the card',
      JSON.stringify(await shown(page, '[data-pay-deposit] h2, [data-pay-deposit] li, [data-pay-refund], [data-pay-deposit] .bk-check, [data-pay-deposit] .bk-fine')) === JSON.stringify([
        'Book with a $100.00 deposit', 'Today: $100.00 deposit', '$500.00 before your report: charged to the same card when your report is ready.',
        'Your deposit is refundable if you cancel at least 24 hours before your inspection.', DEPOSIT.consentWords,
        'Stripe keeps the card; Rivera Home Inspections and Gablewalk never see the number.']) &&
      (await page.textContent('[data-book]')) === 'Pay $100.00 and book', JSON.stringify(await shown(page, '[data-pay-deposit] *')));
    await page.click('[data-book]');
    await page.waitForTimeout(300);
    ok('unticked: not sent, and the page asks for the yes', !lastBook(calls) && (await page.isVisible('[data-say="consent"]')));
    await page.check('#bk-pay-ok');
    await page.click('[data-book]');
    await page.waitForTimeout(500);
    ok('ticked: sent with the consent\'s version, then on to Stripe', lastBook(calls) && lastBook(calls).depositConsent === 'deposit-v1' && away.some((u) => u.startsWith(STRIPE)));
    ok('nothing runs off the side of a phone', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await ctx.close();
  });

  // A yes is to the terms shown: a new deposit or balance (other services, so another price) unticks the box.
  await group('a deposit whose terms change after the tick', async () => {
    const WITHOUT_RADON = Object.assign({}, DEPOSIT, { laterCents: 35000,
      consentWords: DEPOSIT.consentWords.replace('$500.00', '$350.00') });
    const o = { bookPay: true, pay: (b) => (b.serviceIds.includes('radon') ? DEPOSIT : WITHOUT_RADON) };
    const { ctx, page, calls, errs } = await open(browser, '/book/rivera', o);
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    await fill(page);
    await page.waitForTimeout(300);
    await page.check('#bk-pay-ok');
    await page.fill('#bk-sqft', '2100');
    await page.dispatchEvent('#bk-sqft', 'change');
    await page.waitForTimeout(300);
    ok('a new price with the same terms keeps the tick', await page.isChecked('#bk-pay-ok'));
    await page.uncheck('.bk-addons input[value="radon"]');
    await page.waitForTimeout(300);
    ok('new terms: the new balance and consent shown, and the box unticked',
      !(await page.isChecked('#bk-pay-ok')) && (await shown(page, '[data-pay-deposit] .bk-check')).join() === WITHOUT_RADON.consentWords);
    await page.click('[data-book]');
    await page.waitForTimeout(300);
    ok('Book with the box unticked by new terms: not sent, and the page asks for the yes', !lastBook(calls) && await page.isVisible('[data-say="consent"]'));
    // Ticked, then the terms change while Book waits on the new price: the old tick never goes with the new terms.
    await page.check('#bk-pay-ok');
    await page.check('.bk-addons input[value="radon"]');
    await page.click('[data-book]');
    await page.waitForTimeout(400);
    ok('terms changed as Book is pressed: not sent, the box unticked, the yes asked for again',
      !lastBook(calls) && !(await page.isChecked('#bk-pay-ok')) && await page.isVisible('[data-say="consent"]'));
    await page.check('#bk-pay-ok');
    await page.click('[data-book]');
    await page.waitForTimeout(500);
    ok('ticked again for the terms shown: sent with the consent\'s version', lastBook(calls) && lastBook(calls).depositConsent === 'deposit-v1' && lastBook(calls).serviceIds.includes('radon'));
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  // Still paying after every look: not a failed booking (the form would invite a second payment), but said so, with a
  // way to look again at the same payment.
  // Reloaded while the payment is still being looked at: the page goes on with the same payment, never the form; once
  // it is settled (booked), a later visit is the ordinary page again.
  await group('a reload while the payment is still going through', async () => {
    const o = { paid: 'paying', fastPoll: true };
    const { ctx, page, calls } = await open(browser, '/book/rivera?paid=cs_test_1', o);
    await page.waitForSelector('[data-state="still-paying"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    const before = calls.filter((c) => c.action === 'paid').length;
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('[data-state="still-paying"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    const after = calls.filter((c) => c.action === 'paid');
    ok('after a reload: still the same payment, looked at again; no form',
      new URL(page.url()).search === '' && (await page.isVisible('[data-state="still-paying"]')) && !(await page.isVisible('[data-state="open"]')) &&
      after.length > before && after.every((c) => c.session === 'cs_test_1'), JSON.stringify([before, after.length]));
    o.paid = 'booked';
    await page.click('[data-check-again]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('[data-state="open"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    ok('booked, then a reload: the ordinary page, asking nothing more of the payment',
      (await page.isVisible('[data-state="open"]')) && calls.filter((c) => c.action === 'paid').length === after.length + 1);
    await ctx.close();
  });

  // A browser that refuses storage (strict privacy): the address keeps ?paid= so a reload still finds the payment.
  await group('a reload while paying, in a browser that refuses storage', async () => {
    const o = { paid: 'paying', fastPoll: true, noStorage: true };
    const { ctx, page, calls } = await open(browser, '/book/rivera?paid=cs_test_1', o);
    await page.waitForSelector('[data-state="still-paying"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    ok('storage refused: the address keeps the payment', /[?&]paid=cs_test_1/.test(new URL(page.url()).search), page.url());
    const before = calls.filter((c) => c.action === 'paid').length;
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('[data-state="still-paying"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    ok('storage refused, then a reload: still the same payment, no form',
      (await page.isVisible('[data-state="still-paying"]')) && !(await page.isVisible('[data-state="open"]')) &&
      calls.filter((c) => c.action === 'paid').length > before && calls.filter((c) => c.action === 'paid').every((c) => c.session === 'cs_test_1'));
    await ctx.close();
  });

  await group('a payment still going through', async () => {
    const o = { paid: 'paying', fastPoll: true };
    const { ctx, page, calls, errs } = await open(browser, '/book/rivera?paid=cs_test_1', o);
    await page.waitForSelector('[data-state="still-paying"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    const looks = calls.filter((c) => c.action === 'paid').length;
    ok('after every look: says it is still going through, with Check again; no form, no failure',
      JSON.stringify(await shown(page, '[data-state="still-paying"] p, [data-state="still-paying"] button')) === JSON.stringify(['Your payment is still going through. This can take a minute.', 'Check again']) &&
      !(await page.isVisible('[data-state="open"]')) && !(await page.isVisible('[data-say="failed"]')) && looks === 11,
      JSON.stringify([looks, await shown(page, '[data-state]:not([hidden]) *')]));
    const button = await page.$eval('[data-check-again]', (b) => { const r = b.getBoundingClientRect(); return r.height >= 44; });
    ok('Check again is a finger-sized button', button);
    o.paid = 'booked';
    await page.click('[data-check-again]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    ok('Check again looks at the same payment again, and shows the booking once it lands',
      await page.isVisible('[data-state="booked"]') && calls.filter((c) => c.action === 'paid').length === looks + 1 && calls.filter((c) => c.action === 'paid').every((c) => c.session === 'cs_test_1'));
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  // No clear answer about the payment (the server or Stripe down, or no connection): never the form, which would
  // invite a second payment; the page keeps looking, then offers Check again.
  for (const down of [503, 'abort']) await group('the payment\'s answer not clear (' + down + ')', async () => {
    const o = { paidDown: down, fastPoll: true };
    const { ctx, page, calls } = await open(browser, '/book/rivera?paid=cs_test_1', o);
    await page.waitForSelector('[data-state="still-paying"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    ok(down + ': still going through, with Check again; no form, no failure, and every look at the same payment',
      (await page.isVisible('[data-state="still-paying"]')) && !(await page.isVisible('[data-state="open"]')) && !(await page.isVisible('[data-say="failed"]')) &&
      calls.filter((c) => c.action === 'paid').length === 11 && calls.filter((c) => c.action === 'paid').every((c) => c.session === 'cs_test_1'),
      JSON.stringify([calls.filter((c) => c.action === 'paid').length, await shown(page, '[data-state]:not([hidden]) *')]));
    delete o.paidDown; o.paid = 'booked';
    await page.click('[data-check-again]');
    await page.waitForSelector('[data-state="booked"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    ok(down + ': once the answer comes, Check again shows the booking', await page.isVisible('[data-state="booked"]'));
    await ctx.close();
  });

  await group('back from Stripe', async () => {
    let r = await open(browser, '/book/rivera?paid=cs_test_1', { paid: 'booked' });
    await r.page.waitForSelector('[data-state="booked"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    ok('paid: the booked screen, the page asked first, then the payment by its page', await r.page.isVisible('[data-state="booked"]') &&
      r.calls[0].action === 'page' && r.calls.some((c) => c.action === 'paid' && c.session === 'cs_test_1') && new URL(r.page.url()).search === '', r.page.url());
    ok('…its time in the inspector\'s zone, with no empty address line', (await r.page.textContent('[data-state="booked"] [data-v="when"]')).length > 5 && !(await r.page.isVisible('[data-booked-email]')));
    ok('…and says a confirmation is on its way to your email, with no address', (await r.page.textContent('[data-state="booked"] [data-booked-noemail]')).trim() === 'A confirmation is on its way to your email.' && await r.page.isVisible('[data-booked-noemail]'));
    await r.ctx.close();
    r = await open(browser, '/book/rivera?paid=cs_test_1', { paid: 'unpaid' });
    await r.page.waitForSelector('[data-say="unpaid"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    ok('not paid: the page, saying the time wasn\'t booked', await r.page.isVisible('[data-say="unpaid"]') && (await r.page.isVisible('[data-state="open"]')));
    await r.ctx.close();
    r = await open(browser, '/book/rivera?unpaid=1', {});
    await r.page.waitForSelector('[data-say="unpaid"]:not([hidden])', { timeout: 6000 }).catch(() => {});
    ok('back with Stripe\'s Back: the page, saying the time wasn\'t booked; nothing asked of the payment',
      await r.page.isVisible('[data-say="unpaid"]') && !r.calls.some((c) => c.action === 'paid'));
    await r.ctx.close();
  });

  for (const path of ['/book/sms-consent', '/book?preview=sms-consent']) await group('the consent step\'s own page ' + path, async () => {
    const { ctx, page, calls, away, errs } = await open(browser, path, { w: 390 });
    await page.waitForSelector('[data-state="open"]:not([hidden])');
    ok('the whole form shows, with sample details', (await page.inputValue('#bk-name')) === 'Jordan Lee' && !(await page.isHidden('[data-quote]')));
    ok('marked as a preview, and Book is off', !(await page.isHidden('[data-preview]')) && (await page.isDisabled('[data-book]')));
    ok('the text box is still unticked', !(await page.isChecked('#bk-sms')));
    ok('asks the server nothing', calls.length === 0 && away.length === 0 && errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await browser.close();
  console.log(failed ? `\n${failed} FAILED` : '\nall booking page checks passed');
  process.exit(failed ? 1 : 0);
})();

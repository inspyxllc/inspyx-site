// Self-checks for putting a booking page on an inspector's own website (2026-12-17): /book/<name> shown in a frame by
// another site, the frame growing to the page's height through assets/embed.js, and the two guards that keep it safe
// (a frame is told its height only by gablewalk.com, and only by itself; no other page can be framed).
// Nothing real is asked: the site is served by tools/serve.js and shown to the browser as https://gablewalk.com, the
// inspector's own site is a made-up https://inspector-site.example, and the booking function is a stand-in.
// usage: node tools/serve.js &   then   node tools/check_embed.js
//        (served somewhere else: URL=http://localhost:4174/ node tools/check_embed.js)
const fs = require('fs');
const path = require('path');
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;

const LOCAL = (process.env.URL || 'http://localhost:4173/').replace(/\/+$/, '');
const SITE = 'https://gablewalk.com';
const HOST = 'https://inspector-site.example';
const FN = 'https://btxlrfvqifnrnxffohsz.supabase.co/functions/v1/booking';
let failed = 0;
const originOf = (u) => { try { return new URL(u).origin; } catch (e) { return ''; } };
const pathOf = (u) => { try { return new URL(u).pathname; } catch (e) { return ''; } };
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };

const T0 = Date.UTC(2026, 11, 2, 14);
const PAGE = {
  state: 'open', timeZone: 'America/New_York', inspector: { name: 'Marco Rivera', company: 'Rivera Home Inspections' },
  services: [{ id: 'home', name: 'Full home inspection', description: 'Top to bottom.', feeCents: 45000, minutes: 180, parentId: null, asks: [] }],
  questions: [], length: 180, days: [{ date: '2026-12-02', times: [T0, T0 + 3 * 3600000] }],
};

// The inspector's own page: the embed code exactly as /booking gives it (two frames, to prove which one is told what).
const HOST_PAGE = '<!DOCTYPE html><html><body><h1>Rivera Home Inspections</h1>' +
  '<iframe id="a" data-gablewalk src="' + SITE + '/book/morales" style="width:100%;min-height:900px;border:0" title="Book an inspection" loading="lazy"></iframe>' +
  '<iframe id="b" data-gablewalk src="' + SITE + '/book/other" style="width:100%;min-height:100px;border:0" title="Second" ></iframe>' +
  '<iframe id="c" src="' + SITE + '/pricing" style="width:300px;height:200px;border:0" title="Not allowed"></iframe>' +
  '<script src="' + SITE + '/assets/embed.js" async></script></body></html>';

// The late-loading inspector's page: the same frame, and the embed script added only after the frame has loaded and said
// its height (the message that would then be lost).
const LATE_PAGE = '<!DOCTYPE html><html><body><iframe id="a" data-gablewalk src="' + SITE + '/book/morales" style="width:100%;min-height:900px;border:0" title="Book"></iframe>' +
  '<script>setTimeout(function () { var s = document.createElement("script"); s.src = "' + SITE + '/assets/embed.js"; document.body.appendChild(s); }, 2500);</script></body></html>';
// A long website around the form, on a phone: many services make the form one tall column.
const LONG_PAGE = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div style="height:700px">Menu</div>' +
  '<iframe id="a" data-gablewalk src="' + SITE + '/book/morales" style="width:100%;min-height:900px;border:0" title="Book"></iframe><script src="' + SITE + '/assets/embed.js" async></script>' +
  '<div style="height:900px">Footer</div></body></html>';
// A website builder's own box, as Wix makes it ("Embed a site"): a sandboxed frame of a set height with no embed.js.
const boxPage = (height) => '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"><div style="height:700px">Menu</div>' +
  '<iframe id="a" src="' + SITE + '/book/morales" sandbox="allow-same-origin allow-forms allow-popups allow-modals allow-scripts allow-pointer-lock" style="width:100%;height:' + height + 'px;border:0" title="Book"></iframe>' +
  '<div style="height:900px">Footer</div></body></html>';
const FULL = { kind: 'full', nowCents: 60000, laterCents: 0, holdMinutes: 30, refundHoursBefore: null, consentVersion: null, consentWords: null };

async function newContext(browser, opts) {
  const o = opts || {};
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 }, locale: 'en-US', timezoneId: 'America/New_York' });
  const stray = [];
  // gablewalk.com is the local site; the booking function answers; the inspector's site is one page; nothing else leaves.
  await ctx.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (route.request().url() === FN) {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
      const body = JSON.parse(route.request().postData() || '{}');
      const reply = (b) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
      if (body.action === 'times') return reply({ state: 'open', length: 180, days: PAGE.days });
      if (body.action === 'quote') {
        if (o.quoteDelay) await new Promise((r) => setTimeout(r, o.quoteDelay));
        const lines = [{ kind: 'service', id: 'home', name: 'Full home inspection', cents: 45000 }];
        return reply({ state: 'open', quote: { lines, totalCents: 45000, minutes: 180, discount: false }, pay: o.pay || null });
      }
      if (body.action === 'save') return reply({ state: 'saved', draftKey: 'a'.repeat(32) });
      if (body.action === 'book') {
        // Slow, as the real one is: by the time it answers, the click's own moment to open a tab is long gone.
        await new Promise((r) => setTimeout(r, 800));
        if (o.booked) return reply({ state: 'booked', startsAt: T0, endsAt: T0 + 180 * 60000, totalCents: 45000 });
        return reply({ state: 'pay', url: 'https://checkout.stripe.com/c/pay/cs_test_1', payUntil: Date.now() + 1860000 });
      }
      if (o.many) {
        const more = Array.from({ length: 12 }, (_, i) => ({ id: 's' + i, name: 'Service number ' + (i + 1), description: 'What this one covers, in a line or two for the client to read.', feeCents: 10000, minutes: 60, parentId: null, asks: [] }));
        return reply(Object.assign({}, PAGE, { services: PAGE.services.concat(more) }));
      }
      return reply(PAGE);
    }
    if (u.origin === 'https://checkout.stripe.com') return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Stripe stand-in</title>' });
    if (u.origin === HOST && u.pathname === '/late') return route.fulfill({ status: 200, contentType: 'text/html', body: LATE_PAGE });
    if (u.origin === HOST && u.pathname === '/long') return route.fulfill({ status: 200, contentType: 'text/html', body: LONG_PAGE });
    if (u.origin === HOST && u.pathname === '/box') return route.fulfill({ status: 200, contentType: 'text/html', body: boxPage(Number(u.searchParams.get('h'))) });
    if (u.origin === HOST) return route.fulfill({ status: 200, contentType: 'text/html', body: HOST_PAGE });
    if (u.origin === SITE) {
      const r = await fetch(LOCAL + u.pathname + u.search);
      const headers = {};
      r.headers.forEach((v, k) => { if (!/^(content-length|content-encoding|transfer-encoding|connection)$/i.test(k)) headers[k] = v; });
      return route.fulfill({ status: r.status, headers, body: Buffer.from(await r.arrayBuffer()) });
    }
    stray.push(route.request().url());
    return route.abort();
  });
  return { ctx, stray };
}

(async () => {
  const browser = await engine.launch();

  // ---- embed.js: the guard, read as written, so a loosened guard fails even where no browser could forge the case
  const src = fs.readFileSync(path.join(__dirname, '..', 'coming-soon', 'assets', 'embed.js'), 'utf8');
  ok('embed.js believes only gablewalk.com, and only the frame the message came from', /event\.origin !== ORIGIN\) return/.test(src) && /ORIGIN = 'https:\/\/gablewalk\.com'/.test(src) && /contentWindow === event\.source/.test(src) && /iframe\[data-gablewalk\]/.test(src));
  ok('embed.js clamps the height to 400 to 12000, has no dependencies and writes no markup', /MIN = 400, MAX = 12000/.test(src) && !/require|import |innerHTML|eval\(|document\.write/.test(src));
  const bookJs = fs.readFileSync(path.join(__dirname, '..', 'coming-soon', 'assets', 'book.js'), 'utf8');
  ok('book.js sends Stripe through leave() (the top window, never the frame), and nowhere else assigns the address', /leave\(r\.body\.url\)/.test(bookJs) && !/top\.location\.assign|top\.location\)/.test(bookJs));

  // ---- the page inside the inspector's own site
  {
    const { ctx, stray } = await newContext(browser);
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    if (process.env.DEBUG) { page.on('console', (m) => console.log('CONSOLE', m.text())); page.on('requestfailed', (r) => console.log('FAILED', r.url())); page.on('request', (r) => console.log('REQ', r.method(), r.url().slice(0, 100))); }
    await page.goto(HOST + '/');
    const frameOf = (id) => page.frames().find((f) => f.parentFrame() && originOf(f.url()) === SITE && pathOf(f.url()) === '/book/' + (id === 'a' ? 'morales' : 'other'));
    const fa = frameOf('a');
    await fa.waitForSelector('.bk-open:not([hidden])', { timeout: 6000 }).catch(async (e) => { console.log('DEBUG', fa.url(), (await fa.evaluate(() => document.body.innerText).catch((x) => String(x))).slice(0, 200), stray); throw e; });
    ok('a booking page loads inside another site\'s frame, with its services', (await fa.locator('.bk-open').count()) === 1 && (await fa.textContent('body')).includes('Rivera Home Inspections'));
    ok('inside a frame the page takes its compact look (and the page alone, not the site)', await fa.evaluate(() => document.documentElement.classList.contains('bk-framed') && getComputedStyle(document.body).minHeight === '0px' && parseFloat(getComputedStyle(document.querySelector('.bk')).paddingBottom) <= 24));
    await page.waitForTimeout(600);
    const h = await fa.evaluate(() => Math.ceil(document.querySelector('[data-bk]').getBoundingClientRect().height));
    const ha = await page.evaluate(() => parseInt(document.getElementById('a').style.height, 10));
    ok('the frame is set to the page\'s own height (within 400 to 12000)', ha === Math.min(12000, Math.max(400, h)) && h > 0, JSON.stringify({ h, ha }));
    // The page changes size: the frame follows.
    const before = ha;
    await fa.evaluate(() => { const d = document.createElement('div'); d.style.height = '1500px'; document.querySelector('[data-bk]').appendChild(d); });
    await page.waitForTimeout(500);
    const grown = await page.evaluate(() => parseInt(document.getElementById('a').style.height, 10));
    ok('when the page grows, the frame grows with it', grown >= before + 1400 && grown <= 12000, JSON.stringify({ before, grown }));
    ok('a link that leaves the page (Terms, Privacy) opens in a new tab, not inside the frame', await fa.evaluate(() => [].slice.call(document.querySelectorAll('[data-bk] a[href]')).filter((a) => a.getAttribute('href').charAt(0) !== '#').every((a) => a.target === '_blank' && /noopener/.test(a.rel))));

    // The guards: wrong origin, wrong frame, size limits.
    const fb = frameOf('b');
    await fb.waitForSelector('.bk-open:not([hidden])', { timeout: 10000 });
    await page.waitForTimeout(400);
    const sizeOf = (id) => page.evaluate((i) => parseInt(document.getElementById(i).style.height, 10) || 0, id);
    const aNow = await sizeOf('a');
    await page.evaluate(() => window.postMessage({ type: 'gablewalk-height', height: 3333 }, '*'));
    await page.waitForTimeout(200);
    ok('a message from the inspector\'s own page (not gablewalk.com) changes nothing', (await sizeOf('a')) === aNow && (await sizeOf('b')) !== 3333);
    await fb.evaluate(() => parent.postMessage({ type: 'gablewalk-height', height: 1234 }, '*'));
    await page.waitForTimeout(200);
    ok('a frame is told its height by itself alone: the other frame is left as it was', (await sizeOf('b')) === 1234 && (await sizeOf('a')) === aNow, JSON.stringify([await sizeOf('a'), await sizeOf('b')]));
    await fb.evaluate(() => parent.postMessage({ type: 'gablewalk-height', height: 99999 }, '*'));
    await page.waitForTimeout(150);
    const big = await sizeOf('b');
    await fb.evaluate(() => parent.postMessage({ type: 'gablewalk-height', height: 5 }, '*'));
    await page.waitForTimeout(150);
    const small = await sizeOf('b');
    await fb.evaluate(() => parent.postMessage({ type: 'something-else', height: 2222 }, '*'));
    await fb.evaluate(() => parent.postMessage({ type: 'gablewalk-height', height: 'tall' }, '*'));
    await fb.evaluate(() => parent.postMessage('gablewalk-height', '*'));
    await page.waitForTimeout(150);
    ok('the height is held between 400 and 12000, and other messages are ignored', big === 12000 && small === 400 && (await sizeOf('b')) === 400, JSON.stringify([big, small, await sizeOf('b')]));

    // Only a booking page may be framed.
    const fc = page.frames().find((f) => f.parentFrame() && f.url().includes('pricing'));
    const shown = fc ? await fc.evaluate(() => (document.body ? document.body.innerText : '').length).catch(() => 0) : 0;
    ok('another page of Gablewalk (pricing) is still refused in a frame', !fc || shown === 0 || fc.url().startsWith('chrome-error'), fc ? fc.url() + ' ' + shown : 'no frame');
    ok('the inspector\'s page threw nothing and nothing else left', errs.length === 0 && stray.length === 0, JSON.stringify({ errs, stray }));
    await ctx.close();
  }


  // ---- the embed script starts after the frame has already said its height: it asks, and the frame answers
  {
    const { ctx, stray } = await newContext(browser);
    const page = await ctx.newPage();
    await page.goto(HOST + '/late');
    const f = page.frames().find((x) => x.parentFrame() && x.url().includes('/book/morales'));
    await f.waitForSelector('.bk-open:not([hidden])', { timeout: 10000 });
    await page.waitForTimeout(500);
    const early = await page.evaluate(() => document.getElementById('a').style.height);
    await page.waitForFunction(() => parseInt(document.getElementById('a').style.height, 10) >= 400, null, { timeout: 8000 }).catch(() => {});
    const late = await page.evaluate(() => parseInt(document.getElementById('a').style.height, 10) || 0);
    ok('a frame that spoke before the embed script started is still sized (the script asks, the page answers)', early === '' && late >= 400, JSON.stringify({ early, late }));
    await ctx.close();
  }

  // ---- booking from inside another site's page (2026-12-26, found on a real test website): the frame shrinks when the
  // form gives way to "You're booked", and the client, down at the Book button, was left looking at an empty space.
  for (const size of [{ width: 1000, height: 760 }, { width: 390, height: 700 }]) {
    const { ctx, stray } = await newContext(browser, { booked: true, many: size.width < 500 });
    const page = await ctx.newPage();
    await page.setViewportSize(size);
    await page.goto(HOST + '/long');
    const f = page.frames().find((x) => x.parentFrame() && x.url().includes('/book/morales'));
    await f.waitForSelector('.bk-open:not([hidden])', { timeout: 10000 });
    await page.waitForTimeout(400);
    const at = size.width + ' wide';
    // Where a part of the framed page is on the client's own screen.
    const onScreen = async (sel) => {
      const b = await f.evaluate((q) => { const r = [].slice.call(document.querySelectorAll(q)).filter((e) => e.offsetParent !== null)[0]; if (!r) return null; const c = r.getBoundingClientRect(); return { top: c.top, bottom: c.bottom }; }, sel);
      const top = await page.evaluate(() => document.getElementById('a').getBoundingClientRect().top);
      return b && { top: Math.round(top + b.top), bottom: Math.round(top + b.bottom) };
    };
    const inView = (b) => !!b && b.top >= 0 && b.bottom <= size.height;
    if (size.width < 500) {
      // A browser holds back a frame that is off the screen; it says its height as the client reaches it.
      await page.evaluate(() => document.getElementById('a').scrollIntoView());
      await page.waitForTimeout(500);
      const s = await page.evaluate(() => parseInt(document.getElementById('a').style.height, 10));
      const need = await f.evaluate(() => Math.ceil(document.querySelector('[data-bk]').getBoundingClientRect().height));
      ok('on a phone a long list of services still fits the frame whole, past 4000 (' + at + ')', need > 4000 && s === need, JSON.stringify({ need, s }));
    }
    await f.click('[data-book]');
    await page.waitForTimeout(700);
    const missing = await onScreen('[data-say]:not([hidden])');
    ok('Book with nothing filled in: what is missing is said on the client\'s screen (' + at + ')', inView(missing), JSON.stringify(missing));
    await f.click('.bk-time >> nth=0');
    await f.check('input[name="bk-main"][value="home"]');
    for (const [id, v] of [['name', 'Jordan Lee'], ['email', 'jordan@example.com'], ['phone', '(512) 555-0142'], ['street', '1842 Willow Creek Dr'], ['city', 'Austin'], ['state', 'TX'], ['zip', '78704']]) await f.fill('#bk-' + id, v);
    await page.waitForTimeout(400);
    await f.click('[data-book]');
    await f.waitForSelector('[data-state="booked"]:not([hidden])', { timeout: 6000 });
    await page.waitForTimeout(500);
    const done = await onScreen('[data-state="booked"] h1');
    const frameH = await page.evaluate(() => Math.round(document.getElementById('a').getBoundingClientRect().height));
    ok('after booking, "You\'re booked" is on the client\'s screen (' + at + ')', inView(done), JSON.stringify(done));
    ok('...and the frame shrinks to it, with no empty space the size of the form (' + at + ')', frameH <= 600, String(frameH));
    ok('...and nothing else left (' + at + ')', stray.length === 0, stray.join(' '));
    await ctx.close();
  }

  // ---- paying from inside another site's frame: Stripe opens in a new tab, never in the frame. The real booking flow is
  // driven (time, service, details, Book) with the booking function's stand-in asking for a full payment.
  for (const mode of ['tab', 'no-tab', 'pending-quote']) {
    const { ctx, stray } = await newContext(browser, { pay: FULL, quoteDelay: mode === 'pending-quote' ? 1500 : 0 });
    const page = await ctx.newPage();
    await page.goto(HOST + '/');
    const f = page.frames().find((x) => x.parentFrame() && x.url().includes('/book/morales'));
    await f.waitForSelector('.bk-open:not([hidden])', { timeout: 10000 });
    await f.click('.bk-time >> nth=0');
    await f.check('input[name="bk-main"][value="home"]');
    await f.fill('#bk-name', 'Jordan Lee');
    await f.fill('#bk-email', 'jordan@example.com');
    await f.fill('#bk-phone', '(512) 555-0142');
    await f.fill('#bk-street', '1842 Willow Creek Dr');
    await f.fill('#bk-city', 'Austin');
    await f.fill('#bk-state', 'TX');
    await f.fill('#bk-zip', '78704');
    if (mode !== 'pending-quote') await page.waitForTimeout(400);
    // no-tab: the browser refuses the new tab, so the next way is tried (the top window, else a link to tap).
    if (mode === 'no-tab') await f.evaluate(() => { window.open = () => null; });
    const popup = mode !== 'no-tab' ? ctx.waitForEvent('page', { timeout: 6000 }).catch(() => null) : Promise.resolve(null);
    await f.click('[data-book]');
    const tab = await popup;
    await page.waitForTimeout(2500);
    const top0 = page.url(), frameUrl = f.url();
    if (mode !== 'no-tab') {
      await tab.waitForLoadState().catch(() => {});
      ok('paying from a frame on another site' + (mode === 'pending-quote' ? ' (Book pressed while the price was still on its way)' : '') + ': the payment page opens in a new tab', !!tab && originOf(tab.url()) === 'https://checkout.stripe.com', tab ? tab.url() : 'no tab');
      ok('...and that tab has no link back to the booking page (window.opener is null)', await tab.evaluate(() => window.opener === null), '');
      ok('...and the frame itself never goes to Stripe, nor does the inspector\'s page', originOf(frameUrl) === SITE && pathOf(frameUrl) === '/book/morales' && originOf(page.url()) === HOST, frameUrl + ' ' + page.url());
    } else {
      const link = await f.evaluate(() => { const a = document.querySelector('[data-pay-open]'); return { shown: !a.closest('[data-pay-open-box]').hidden, href: a.href, target: a.target }; }).catch(() => ({ detached: true }));
      const top = page.url();
      ok('when no tab can be opened: the top window is taken to the payment page, or a link to it is shown (target=_blank)', (originOf(top) === 'https://checkout.stripe.com') || (link.shown && originOf(link.href) === 'https://checkout.stripe.com' && link.target === '_blank'), JSON.stringify({ top, link }));
      ok('...and the frame is never the one that goes to Stripe', link.detached ? originOf(top) === 'https://checkout.stripe.com' : originOf(frameUrl) === SITE, frameUrl + ' ' + top);
    }
    await ctx.close();
  }

  // ---- in a website builder's own box (Wix): the box can't grow or scroll for us, taller or shorter than the form
  for (const [width, height, h, pay] of [[1000, 800, 2600, null], [1000, 800, 700, null], [390, 780, 3600, null], [390, 780, 640, null], [1000, 800, 2600, FULL]]) {
    const { ctx } = await newContext(browser, { booked: !pay, pay, quoteDelay: 600 });
    const page = await ctx.newPage();
    await page.setViewportSize({ width, height });
    await page.goto(HOST + '/box?h=' + h);
    await page.evaluate(() => document.getElementById('a').scrollIntoView());
    await page.waitForTimeout(300);
    const f = page.frames().find((x) => x.parentFrame() && x.url().includes('/book/morales'));
    await f.waitForSelector('.bk-open:not([hidden])', { timeout: 10000 });
    await f.click('.bk-time >> nth=0');
    await f.check('input[name="bk-main"][value="home"]');
    for (const [id, v] of [['name', 'Jordan Lee'], ['email', 'jordan@example.com'], ['phone', '(512) 555-0142'], ['street', '1842 Willow Creek Dr'], ['city', 'Austin'], ['state', 'TX'], ['zip', '78704']]) await f.fill('#bk-' + id, v);
    const at = width + ' wide, a box ' + h + ' tall';
    // Pressed while the price is still on its way, so a tab for paying is held ready and must be let go of.
    await f.click('[data-book]');
    if (pay) {
      await page.waitForTimeout(2500);
      const urls = ctx.pages().slice(1).map((x) => x.url());
      ok('in a builder\'s box, paying opens the payment page in its tab (' + at + ')', urls.length === 1 && originOf(urls[0]) === 'https://checkout.stripe.com', JSON.stringify(urls));
      ok('...and that tab has no link back to the booking page', urls.length === 1 && await ctx.pages()[1].evaluate(() => window.opener === null));
    } else {
      await f.waitForSelector('[data-state="booked"]:not([hidden])', { timeout: 6000 });
      await page.waitForTimeout(500);
      const b = await f.evaluate(() => { const c = document.querySelector('[data-state="booked"] h1').getBoundingClientRect(); return { top: c.top, bottom: c.bottom, inner: window.innerHeight }; });
      const top = await page.evaluate(() => document.getElementById('a').getBoundingClientRect().top);
      ok('in a builder\'s box, "You\'re booked" comes up where the client is looking (' + at + ')', top + b.top >= 0 && top + b.bottom <= height && b.top >= 0 && b.bottom <= b.inner, JSON.stringify({ top: Math.round(top + b.top), bottom: Math.round(top + b.bottom), inFrame: Math.round(b.top) }));
      ok('...and no empty tab is left open (' + at + ')', ctx.pages().length === 1, String(ctx.pages().length));
    }
    await ctx.close();
  }

  // ---- not in a frame: nothing changes
  {
    const { ctx, stray } = await newContext(browser);
    const page = await ctx.newPage();
    const posts = [];
    await page.addInitScript(() => { const orig = window.postMessage; window.__posted = 0; window.addEventListener('message', (e) => { if (e.data && e.data.type === 'gablewalk-height') window.__posted++; }); });
    await page.goto(SITE + '/book/morales');
    await page.waitForSelector('.bk-open:not([hidden])', { timeout: 10000 });
    await page.waitForTimeout(400);
    const s = await page.evaluate(() => ({ framed: document.documentElement.classList.contains('bk-framed'), posted: window.__posted, minH: getComputedStyle(document.body).minHeight, targets: [].slice.call(document.querySelectorAll('[data-bk] a[href]')).filter((a) => a.target === '_blank' && !a.hasAttribute('data-pay-open') && !a.closest('.bk-powered')).length }));
    ok('opened on its own, the booking page has no compact look, tells no one its height and keeps its links', !s.framed && s.posted === 0 && s.minH !== '0px' && s.targets === 0, JSON.stringify(s));
    ok('and reached nothing outside the site and its booking function', stray.length === 0, stray.join(' '));
    await ctx.close();
  }

  await browser.close();
  console.log(failed === 0 ? 'all checks passed' : failed + ' CHECK(S) FAILED');
  process.exit(failed === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });

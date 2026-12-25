// Self-checks for the home page: the form, the calculator, Stripe's return messages, the keyboard,
// tap targets, sideways scroll, motion turned off and the report's product shot. No sign-up is ever sent: the waitlist
// call is caught here and answered by the test. The four videos have their own checks, tools/check_home-rows.js.
// usage: node tools/serve.js &   then   node tools/check_home.js
//        (the page served somewhere else: URL=http://localhost:4174/ node tools/check_home.js)
//        (in Safari's engine instead of Chrome's: BROWSER=webkit node tools/check_home.js)
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;

const url = process.env.URL || 'http://localhost:4173/';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };

async function open(browser, opts) {
  const o = opts || {};
  const ctx = await browser.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: 1, hasTouch: !o.desktop, isMobile: !o.desktop, reducedMotion: o.still ? 'reduce' : 'no-preference' });
  if (o.init) await ctx.addInitScript(o.init);
  const page = await ctx.newPage();
  const errs = [], calls = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.route('**/rest/v1/rpc/join_waitlist', async (route) => {
    const req = route.request();
    calls.push({ body: req.postDataJSON(), headers: req.headers() });
    const mode = o.answer ? o.answer() : 'ok';
    if (mode === 'http500') return route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"x"}' });
    if (mode === 'offline') return route.abort('failed');
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(mode) });
  });
  await page.goto(url + (o.query || ''), { waitUntil: 'load' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
  await page.waitForTimeout(500);
  return { ctx, page, errs, calls };
}

(async () => {
  const browser = await engine.launch();
  console.log('browser: ' + engine.name() + ' ' + browser.version());

  // ---- the page loads clean, and its head carries what search and link previews need
  {
    const { ctx, page, errs } = await open(browser);
    ok('loads with no errors in the console', errs.length === 0, errs.join(' | '));
    const head = await page.evaluate(() => {
      const m = (sel, attr) => { const e = document.querySelector(sel); return e ? e.getAttribute(attr || 'content') : null; };
      let ld = null; try { ld = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent); } catch (e) { ld = 'broken'; }
      return { title: document.title, desc: m('meta[name=description]'), canon: m('link[rel=canonical]', 'href'), ogt: m('meta[property="og:title"]'), ogi: m('meta[property="og:image"]'), card: m('meta[name="twitter:card"]'), ld: ld && ld['@graph'] ? ld['@graph'].map((x) => x['@type']).join(',') : String(ld), h1: document.querySelectorAll('.site h1').length, lang: document.documentElement.lang };
    });
    ok('title, description, canonical link and link-preview tags are present', !!(head.title && head.desc && head.canon === 'https://gablewalk.com/' && head.ogt && head.ogi && head.card), JSON.stringify(head));
    ok('structured data parses (Organization, WebSite, MobileApplication, WebPage)', head.ld === 'Organization,WebSite,MobileApplication,WebPage', head.ld);
    // Search engines and AI answers learn from this block that Inspyx is an iPhone app, and where to get it:
    // its install link must be the App Store link the page's own button uses. Bing keeps inspyx.com
    // verified only while its msvalidate.01 tag stays on the home page.
    const app = await page.evaluate(() => {
      const ld = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'].find((x) => x['@type'] === 'MobileApplication') || {};
      const store = [...document.querySelectorAll('a[href*="apps.apple.com/"]')].map((a) => a.getAttribute('href'));
      return { install: ld.installUrl, os: ld.operatingSystem, cat: ld.applicationCategory, offers: Array.isArray(ld.offers) && ld.offers.length > 0 && ld.offers.every((o) => o['@type'] === 'Offer' && !!o.price) ? 'ok' : 'bad', store, bing: (document.querySelector('meta[name="msvalidate.01"]') || {}).content || null };
    });
    ok('the app block names the App Store link the page links to, iOS and a business app', !!app.install && app.store.includes(app.install) && /^iOS /.test(app.os || '') && app.cat === 'BusinessApplication' && app.offers === 'ok', JSON.stringify(app));
    const founder = await page.evaluate(() => { const o = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'].find((x) => x['@type'] === 'Organization') || {}; return o.founder || null; });
    ok('the Organization block names Moises Avila as founder', !!founder && founder['@type'] === 'Person' && founder.name === 'Moises Avila', JSON.stringify(founder));
    ok('the Bing site-verification tag is on the home page', /^[0-9A-F]{32}$/.test(app.bing || ''), String(app.bing));
    ok('one main heading, and the page says it is in English', head.h1 === 1 && head.lang === 'en');
    for (const f of ['favicon.ico', 'assets/favicon-192.png', 'assets/share.jpg', 'assets/favicon.svg', 'assets/favicon-32.png', 'assets/apple-touch-icon.png', 'robots.txt', 'llms.txt', 'ecd1d6f9572fff5a8988265dde30ba8d.txt', 'sitemap.xml', 'assets/report-web.webp', 'assets/report-web.jpg', 'assets/report-leak.webp', 'assets/report-leak.jpg', 'assets/report-signature.png']) {
      const r = await page.request.get(url + f);
      ok('file is served: ' + f, r.status() === 200, String(r.status()));
    }
    // The icon beside our name in Google (2026-12-16: search showed a blank globe). Google reads it from the home page
    // only, its list of kinds has no SVG, and it asks for a square picture larger than 48 pixels.
    const icons = await page.evaluate(() => Promise.all([...document.querySelectorAll('link[rel="icon"]')].map(async (l) => {
      // "?check": while a check catches requests, Playwright drops any address that ends in /favicon.ico
      const i = new Image(); i.src = l.href + '?check'; await i.decode().catch(() => {});
      return { href: l.getAttribute('href'), kind: l.href.split('.').pop(), w: i.naturalWidth, h: i.naturalHeight };
    })));
    ok('the home page names an icon Google can show: not an SVG, square, larger than 48 pixels', icons.some((i) => ['png', 'ico'].includes(i.kind) && i.w === i.h && i.w > 48), JSON.stringify(icons));
    ok('the icon Google reads first is one it can show', !!icons[0] && icons[0].kind !== 'svg' && icons[0].w > 0 && icons[0].w === icons[0].h, JSON.stringify(icons[0]));
    const nf = await page.request.get(url + 'no-such-page');
    ok('a wrong address gets the page-not-found page', nf.status() === 404 && (await nf.text()).includes("That page isn't here."));
    await ctx.close();
  }

  // ---- the promise on the home page has its terms written down (approved by Moises on 2026-11-12, W9 and W10)
  {
    const { ctx, page } = await open(browser);
    const flat = (t) => t.replace(/\s+/g, ' ');
    const home = flat(await page.evaluate(() => document.querySelector('.site').textContent));
    const pricing = flat(await (await page.request.get(url + 'pricing')).text());
    const terms = flat(await (await page.request.get(url + 'terms')).text());
    const said = (home.match(/Faster reports, or three months free\./g) || []).length;
    const w9 = ['<h2>Faster reports, or three months free</h2>', 'Our promise is less time to a finished report.', "It's measured against your own starting numbers: how long your reports take you today, written down with you when you start.", 'The clock starts when an inspection ends and stops when the finished report is ready to send. Your reports during your 30 free days are timed the same way.', "If your reports don't take less time, you choose: three months free, or walk away.", 'The promise covers inspection businesses Gablewalk sets up. We can only stand behind a setup we did and checked ourselves.', "It isn't a promise of a certain number of minutes or a certain percentage.", 'To use it, write to <a href="mailto:support@gablewalk.com">support@gablewalk.com</a> or call <a href="tel:+18887722919">(888) 772-2919</a>.'];
    const missing = w9.filter((line) => !pricing.includes(line));
    const w10 = 'The one promise we make on top of this is the faster-reports promise on our <a href="/pricing">pricing page</a>, on the conditions written there.';
    ok('the promise on the home page has its terms on the pricing page, word for word, and the Terms name it', said === 2 && missing.length === 0 && terms.includes(w10), 'said on the home page ' + said + ' times; missing from the pricing page: ' + (missing.join(' | ') || 'nothing') + '; in the Terms: ' + terms.includes(w10));
    await ctx.close();
  }

  // ---- header button takes you to pricing, as the first screen's does
  {
    const { ctx, page } = await open(browser);
    await Promise.all([page.waitForURL('**/pricing'), page.click('.bar .btn')]);
    const at = await page.evaluate(() => location.pathname);
    ok('"Start your plan" in the header opens /pricing', at === '/pricing', at);
    await ctx.close();
  }

  // ---- opened at its waitlist (where the pricing page's button goes): no run through the whole page first
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const see = () => page.evaluate(() => ({ top: Math.round(document.querySelector('#waitlist').getBoundingClientRect().top), y: Math.round(window.scrollY), arrive: document.documentElement.hasAttribute('data-arrive'), glide: getComputedStyle(document.documentElement).scrollBehavior }));
    await page.goto(url + '#waitlist', { waitUntil: 'load' });
    const at = await see();
    await page.waitForTimeout(900);
    const later = await see();
    await page.goto(url, { waitUntil: 'load' });
    const plain = await see();
    ok('opened at /#waitlist the page stands at the waitlist at once, then glides again for its own buttons; a plain visit starts at the top', Math.abs(at.top) <= 4 && at.y > 3000 && Math.abs(later.top) <= 4 && later.glide === 'smooth' && !later.arrive && !plain.arrive && plain.y === 0 && plain.glide === 'smooth', JSON.stringify([at, later, plain]));
    await ctx.close();
  }

  // ---- the header: Pricing on wide screens only; Sign in on every screen, phones too (inspectors sign in from their
  //      phones: 2026-11-15, Moises, "Unhide the web dash"). No Sign up: the waitlist stays until the app is out.
  {
    const shown = async (o) => { const { ctx, page } = await open(browser, o); const r = await page.evaluate(() => [...document.querySelectorAll('.bar a')].filter((a) => a.getClientRects().length > 0).map((a) => (a.getAttribute('aria-label') || a.textContent.trim()) + ' > ' + a.getAttribute('href'))); await ctx.close(); return r; };
    const phone = await shown({}), wide = await shown({ w: 1280, h: 800, desktop: true });
    ok('the header: the logo, Sign in and Start your plan on a phone; Pricing too on a wide screen', JSON.stringify(phone) === JSON.stringify(['Gablewalk, home > /', 'Sign in > /signin', 'Start your plan > /pricing']) && JSON.stringify(wide) === JSON.stringify(['Gablewalk, home > /', 'Pricing > /pricing', 'Sign in > /signin', 'Start your plan > /pricing']), JSON.stringify([phone, wide]));
  }
  // ---- the first screen's three buttons: "Start your plan", "Try Spex now" and "Try Mia now", at every size. In the
  //      narrow layout the three share one row, inside it, each label on one line in letters of 13 px or
  //      more, the buttons at least 40 px tall and apart from each other. Under 346 px wide three labels of 13 px do not
  //      fit one row: there "Try Mia now" stands under it. On every phone width from 320 to 430 px, and at a short phone's height.
  {
    const got = [];
    for (const [w, h] of [[320, 568], [344, 700], [346, 700], [360, 780], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932], [393, 659], [375, 553], [820, 1180], [1440, 900]]) {
      const desktop = w >= 960;
      const { ctx, page, errs } = await open(browser, { w, h, desktop });
      await page.waitForTimeout(800); // the opening has set the buttons down
      const r = await page.evaluate(async () => {
        const cta = document.querySelector('.cta'), m = cta.querySelector(':scope > [data-try-mia]'), row = cta.getBoundingClientRect();
        const kids = [...cta.children], bs = kids.map((e) => e.getBoundingClientRect());
        // (each label's own words: the text before the small line; one line when its box makes one rect)
        const lines = kids.map((e) => { const t = e.querySelector('span') ? e.querySelector('span').firstChild : e.firstChild, rg = document.createRange(); rg.selectNodeContents(t); return [...rg.getClientRects()].filter((q) => q.width > 0).length; });
        return { mia: !!m && m.getClientRects().length > 0, label: m ? m.textContent.replace(/\s+/g, ' ').trim() : '', order: kids.map((e) => e.getAttribute('href') || (e.matches('[data-try]') ? 'spex' : e.matches('[data-try-mia]') ? 'mia' : '?')).join(' '),
          rows: [...new Set(bs.map((b) => Math.round(b.top)))].length, lines, inside: bs.every((b) => b.left >= row.left - 1 && b.right <= row.right + 1),
          apart: bs.every((b, k) => k === 0 || Math.round(b.top) !== Math.round(bs[k - 1].top) || b.left >= bs[k - 1].right + 2), miaUnder: bs[2].top >= bs[1].bottom, px: Math.min(...kids.map((e) => parseFloat(getComputedStyle(e).fontSize))),
          tall: Math.min(...bs.map((b) => b.height)), wide: Math.min(...bs.map((b) => b.width)) };
      });
      got.push(Object.assign({ at: w + 'x' + h, w, desktop, errs: errs.length }, r));
      await ctx.close();
    }
    ok('the first screen carries "Start your plan", "Try Spex now" and "Try Mia now" (Call our AI receptionist) at every size; in the narrow layout the three share one row (under 346 px wide "Try Mia now" goes under it), inside it and apart, each label on one line in letters of 13 px or more, each button at least 40 px tall and 44 px wide',
      got.every((r) => r.mia && r.label === 'Try Mia now Call our AI receptionist' && r.order === '/pricing spex mia' && r.errs === 0 && r.tall >= 40 && r.wide >= 44 && (r.desktop || (r.rows === (r.w < 346 ? 2 : 1) && r.miaUnder === (r.w < 346) && r.lines.every((n) => n === 1) && r.inside && r.apart && r.px >= 13))), JSON.stringify(got));
  }
  // ---- the header on a phone, from the smallest (320 px) up: the logo, Sign in and the button side by side, each
  //      whole on one line, inside the bar, at least 44 px, and none over another. The logo's name shows from 390 px
  //      (iPhones since the 12); below that its house mark alone leaves the room.
  for (const w of [320, 360, 375, 390, 393, 430]) {
    const { ctx, page, errs } = await open(browser, { w, h: 700 });
    const r = await page.evaluate(() => {
      const bar = document.querySelector('.bar').getBoundingClientRect();
      const logo = document.querySelector('.bar .logo'), name = logo.querySelector('span');
      const parts = [logo, ...document.querySelectorAll('.bar-r a')].filter((a) => a.getClientRects().length > 0).map((a) => { const b = a.getBoundingClientRect(); return { t: a.getAttribute('aria-label') || a.textContent.trim(), l: b.left, r: b.right, h: b.height, w: b.width, lines: a.getClientRects().length, sw: a.scrollWidth, cw: a.clientWidth }; });
      return { bar: { l: bar.left, r: bar.right }, name: name.getClientRects().length > 0, parts, sw: document.documentElement.scrollWidth };
    });
    const p = r.parts, inside = p.every((x) => x.l >= r.bar.l && x.r <= r.bar.r), apart = p.every((x, i) => i === 0 || x.l >= p[i - 1].r + 2);
    const whole = p.every((x) => x.h >= 44 && x.w >= 44 && x.lines === 1 && x.sw <= x.cw + 1);
    ok(w + ' px: the header holds the logo, Sign in and Start your plan, whole, side by side, inside the bar, each at least 44 px', p.map((x) => x.t).join(' | ') === 'Gablewalk, home | Sign in | Start your plan' && inside && apart && whole && r.sw <= w && r.name === (w >= 390) && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  // ---- the colour a phone's browser gives its own top bar: the page's grounds and the theme-color tag name one colour
  {
    const SKY = 'rgb(247, 248, 248)';
    const { ctx, page } = await open(browser, {});
    const on = await page.evaluate(() => {
      const tag = document.querySelector('meta[name="theme-color"]');
      return { html: getComputedStyle(document.documentElement).backgroundColor, body: getComputedStyle(document.body).backgroundColor, media: window.matchMedia(tag.getAttribute('media')).matches, tint: tag.getAttribute('content') };
    });
    await ctx.close();
    for (const [w, h] of [[390, 844], [375, 667]]) {
      const t = await open(browser, { w, h });
      await t.page.waitForTimeout(900);
      const shot = (await t.page.screenshot({ clip: { x: 0, y: 0, width: w, height: 1 } })).toString('base64');
      // read in an empty page: the home page's own rule would not load the picture
      const blank = await browser.newPage();
      const row = await blank.evaluate(async (b64) => {
        const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
        const c = document.createElement('canvas'); c.width = i.width; c.height = 1; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
        return [0.01, 0.5, 0.99].map((x) => Array.from(g.getImageData(Math.floor(i.width * x), 0, 1, 1).data).slice(0, 3));
      }, shot);
      await blank.close();
      const far = Math.max(...row.map((p) => Math.max(Math.abs(p[0] - 247), Math.abs(p[1] - 248), Math.abs(p[2] - 248))));
      ok(w + 'x' + h + ': the top row of the first screen is the named colour, so the bar and the wall meet without a line', far <= 6, row.map((p) => p.join(',')).join(' | ') + '; furthest channel ' + far);
      await t.ctx.close();
    }
    ok('on a phone the page names the wall\'s colour wherever a browser may read its top bar\'s colour: the theme-color tag and both grounds', on.html === SKY && on.body === SKY && on.media && on.tint.toUpperCase() === '#F7F8F8', JSON.stringify(on));
    const wideCtx = await open(browser, { w: 1440, h: 900, desktop: true });
    const off = await wideCtx.page.evaluate(() => ({ html: getComputedStyle(document.documentElement).backgroundColor, media: window.matchMedia(document.querySelector('meta[name="theme-color"]').getAttribute('media')).matches }));
    await wideCtx.ctx.close();
    ok('on a wide screen the root\'s ground is the wall\'s colour and the page names no bar colour', off.html === SKY && off.media === false, JSON.stringify(off));
    // the page as it is served, before any script has run
    const served = await (await browser.newContext()).request.get(url);
    const tag = ((await served.text()).match(/<meta name="theme-color"[^>]*>/) || [''])[0];
    ok('the tag is in the page itself, before any script runs', /media="\(max-width: 520px\)"/.test(tag) && /content="#F7F8F8"/.test(tag), tag);
  }

  // ---- calculator (Concept A · Idea 2: Morning Sky + Sleek Bottom Switch Bar)
  {
    const { ctx, page } = await open(browser);
    const val = (k) => page.textContent('[data-v="' + k + '"]');
    const html = await (await page.request.get(url)).text();
    const inPage = (k) => { const m = html.match(new RegExp('data-v="' + k + '"[^>]*>([^<]*)<')); return m ? m[1] : null; };
    ok('calculator starts at Spectora ($109/mo): 3 hrs/wk, $200/wk, Save $54/mo ($649/yr)',
      (await val('insp')) === '3 / wk' && (await val('hrs')) === '1 hr' && (await val('calls')) === '1 / wk' && (await val('fee')) === '$400' && (await val('hoursNum')) === '3' && (await val('revNum')) === '$200' && (await val('savNum')) === 'Save $54/mo' && (await val('savYr')) === '($649/yr on Founding $54.95/mo)',
      [await val('hoursNum'), await val('revNum'), await val('savNum'), await val('savYr')].join(' | '));
    ok('the page carries the same starting numbers before its script runs', ['insp', 'hrs', 'calls', 'fee', 'hoursNum', 'revNum', 'savNum'].map(inPage).join(' | ') === '3 / wk | 1 hr | 1 / wk | $400 | 3 | $200 | Save $54/mo', ['insp', 'hrs', 'calls', 'fee', 'hoursNum', 'revNum', 'savNum'].map(inPage).join(' | '));
    // vendor dropdown + Mia toggle
    await page.selectOption('[data-vendor-sel]', 'homegauge');
    ok('HomeGauge ($89/mo) saves $34/mo on Founding', (await val('savNum')) === 'Save $34/mo' && (await val('savYr')) === '($409/yr on Founding $54.95/mo)', (await val('savNum')) + ' ' + (await val('savYr')));
    await page.click('[data-mia]');
    ok('Add Mia toggle updates savings to $9/mo vs HomeGauge and surfaces Mia perk', (await val('savNum')) === 'Save $9/mo' && (await val('tag0')) === 'Mia 24/7 receptionist', (await val('savNum')) + ' | ' + (await val('tag0')));
    await page.selectOption('[data-vendor-sel]', 'fresh');
    ok('Starting fresh ($0/mo) with Mia shows $79.90/mo cleanly (no negative savings)', (await val('savNum')) === '$79.90/mo', await val('savNum'));
    await page.click('[data-mia]');
    ok('Starting fresh ($0/mo) without Mia shows $54.95/mo cleanly', (await val('savNum')) === '$54.95/mo', await val('savNum'));
    await page.selectOption('[data-vendor-sel]', 'palmtech');
    ok('PalmTech ($50/mo) shows honest +$5/mo difference', (await val('savNum')) === '+$5/mo', await val('savNum'));
    // sliders + Year + All close rate
    await page.selectOption('[data-vendor-sel]', 'spectora');
    await page.locator('[data-range="insp"]').evaluate((el) => { el.value = '6'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.locator('[data-range="hrs"]').evaluate((el) => { el.value = '1.5'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.locator('[data-range="calls"]').evaluate((el) => { el.value = '3'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.locator('[data-range="fee"]').evaluate((el) => { el.value = '450'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.click('[data-period="year"]');
    await page.click('[data-rate="1"]');
    ok('6 insp x 1.5 hrs + 3 calls x $450 (Year + All): 468 hrs/yr, $70,200/yr',
      (await val('hoursNum')) === '468' && (await val('revNum')) === '$70,200',
      [await val('hoursNum'), await val('revNum')].join(' | '));
    // singular grammar: 1 inspection x 1 hr -> "1 hr / wk", 0.5 -> "0.5 hrs / wk"
    await page.click('[data-period="week"]');
    await page.locator('[data-range="insp"]').evaluate((el) => { el.value = '1'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.locator('[data-range="hrs"]').evaluate((el) => { el.value = '1'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    const one = (await val('hoursNum')) + ' ' + (await val('hoursUnit'));
    await page.locator('[data-range="hrs"]').evaluate((el) => { el.value = '0.5'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    const half = (await val('hoursNum')) + ' ' + (await val('hoursUnit'));
    ok('one hour reads "1 hr / wk" and half an hour reads "0.5 hrs / wk"', one === '1 hr / wk' && half === '0.5 hrs / wk', one + ' | ' + half);
    await ctx.close();
  }
  // ---- narrow desktop (960px) and mobile (320px): max Yearly values + switch bar never overflow their cards
  for (const w of [320, 960, 1024, 1440]) {
    const { ctx, page } = await open(browser, { w, h: 900, desktop: w >= 960 });
    await page.locator('[data-range="insp"]').evaluate((el) => { el.value = '20'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.locator('[data-range="hrs"]').evaluate((el) => { el.value = '8'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.locator('[data-range="calls"]').evaluate((el) => { el.value = '40'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.locator('[data-range="fee"]').evaluate((el) => { el.value = '1500'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.click('[data-period="year"]');
    await page.click('[data-rate="1"]');
    await page.selectOption('[data-vendor-sel]', 'stack');
    const fit = await page.evaluate(() => {
      const out = document.querySelector('.calc-out');
      const sw = document.querySelector('.calc-sw');
      return { sw: document.documentElement.scrollWidth, outOver: out.scrollWidth > out.clientWidth + 1, barOver: sw.scrollWidth > sw.clientWidth + 1 };
    });
    ok('calculator @ ' + w + ' px: max Yearly results & switch bar stay inside their cards with no sideways scroll', fit.sw <= w && !fit.outOver && !fit.barOver, JSON.stringify(fit));
    await ctx.close();
  }

  // ---- the last section (launch day, 2026-12-11): the waitlist form is gone; the plan buttons, BYO AI learn more, and App Store link stay
  {
    const { ctx, page, calls } = await open(browser);
    const s = await page.evaluate(() => {
      const sec = document.getElementById('waitlist');
      const links = sec ? Array.from(sec.querySelectorAll('a')).map((a) => a.getAttribute('href')) : [];
      return { sec: !!sec, labelled: sec && sec.getAttribute('aria-labelledby'), links: links.join(' '), form: !!document.querySelector('[data-join], [data-joined]'), email: !!document.getElementById('ix-email'),
        text: sec ? sec.textContent.replace(/\s+/g, ' ') : '' };
    });
    ok('the last section keeps its #waitlist anchor, BYO AI Learn more link, its two plan buttons and two plan links, and the App Store link', s.sec && s.labelled === 'wait-h' &&
      s.links === '/connect-ai /signup?want=plan /signup?want=both /signup?want=ownai /signup?want=mia https://apps.apple.com/app/id6834978525', s.links);
    ok('the waitlist form, its taps and its "on the list" message are gone, and the page sends nothing to the waitlist', !s.form && !s.email && !/waitlist|on the list|pilot opens/i.test(s.text) && calls.length === 0, s.text.slice(0, 120));
    ok('the promise and its terms sit under the buttons', /Faster reports, or three months free\./.test(s.text) && /you choose: three months free, or walk away\./.test(s.text));
    await ctx.close();
  }

  // ---- Stripe's return messages
  for (const [q, h, p] of [['done', "You're all set.", 'Your Gablewalk plan has started. Tap ✓ at the top to go back to the app.'], ['back', 'All done.', 'Tap ✓ at the top to go back to Gablewalk.'], ['canceled', 'No charge was made.', 'Tap ✓ at the top to go back to Gablewalk.']]) {
    const { ctx, page, errs } = await open(browser, { query: '?billing=' + q });
    const s = await page.evaluate(() => {
      const vis = (e) => !!e && e.getClientRects().length > 0;
      const msgs = Array.from(document.querySelectorAll('.rv-msg')).filter(vis);
      return { site: vis(document.querySelector('.site')), n: msgs.length, h: msgs[0] ? msgs[0].querySelector('h2').textContent : '', p: msgs[0] ? msgs[0].querySelector('p').textContent : '', links: Array.from(document.querySelectorAll('.rv-foot nav a')).map((a) => a.getAttribute('href')).join(',') };
    });
    ok('?billing=' + q + ' shows only its message, word for word', !s.site && s.n === 1 && s.h === h && s.p === p && s.links === '/about,/support,/pricing,/refunds,/terms,/privacy,/signin' && errs.length === 0, JSON.stringify(s));
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, { query: '?billing=other' });
    const site = await page.evaluate(() => document.querySelector('.site').getClientRects().length > 0 && document.querySelector('.rv').getClientRects().length === 0);
    ok('any other ?billing value shows the normal page', site);
    await ctx.close();
  }

  // ---- sideways scroll and tap targets on phones
  for (const [w, h] of [[320, 568], [360, 640], [390, 844], [430, 932]]) {
    const { ctx, page } = await open(browser, { w, h });
    const r = await page.evaluate(() => {
      const small = [];
      for (const e of document.querySelectorAll('.site a, .site button, .site input, .site select')) {
        if (e.closest('.hp') || e.classList.contains('skip')) continue;
        const b = e.getBoundingClientRect();
        if (b.width === 0 && b.height === 0) continue;
        if (b.width < 43.5 || b.height < 43.5) small.push((e.textContent || e.name || '').trim().slice(0, 24) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
      }
      return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, small };
    });
    ok(w + ' px wide: no sideways scroll', r.sw <= r.iw, 'page ' + r.sw + ' px, screen ' + r.iw + ' px');
    ok(w + ' px wide: every link, button and field is at least 44 px', r.small.length === 0, r.small.join(' ; '));
    await ctx.close();
  }

  // ---- keyboard: every control can be reached, and shows where you are
  {
    const { ctx, page } = await open(browser, { w: 1280, h: 800, desktop: true });
    const seen = [];
    let ring = true;
    // Safari's Tab key stops at the boxes only, and Option+Tab stops at everything (its own long-standing way), as in
    // check_signin.js: the full round is walked with the key that makes it.
    const tab = engine.name() === 'webkit' ? 'Alt+Tab' : 'Tab';
    for (let i = 0; i < 95; i++) {
      await page.keyboard.press(tab);
      const a = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); return { t: (e.getAttribute('aria-label') || e.textContent || e.name || e.id || '').trim().slice(0, 30), o: cs.outlineStyle + ' ' + cs.outlineWidth }; });
      if (!a) break;
      if (seen.length && a.t === seen[0]) break;
      seen.push(a.t);
      if (!/^solid 3px/.test(a.o)) ring = false;
    }
    const want = ['Skip to content', 'Gablewalk, home', 'Pricing', 'Sign in', 'Start your plan', 'Start your plan', 'Try Spex now Talk to the app, ', 'Try Mia now Call our AI recept', 'Call Mia', 'Meet the Booker', 'See a finished report', 'You', 'Play the video', 'Hear Mia', 'Play the video', 'Play the video', 'Hear Spex', 'Play the video', 'Download on the App Store', 'Play the video', 'Play the video', 'Play the video', 'Sources and licenses', 'calc-r-insp', 'calc-r-hrs', 'calc-r-calls', 'calc-r-fee', '1 in 4', 'Half', 'All', 'Week', 'Month', 'Year', 'Start your plan', 'Switching from', 'Add Mia +$24.95/mo', 'Best for solo inspectors', 'Spectora alternative', 'Best AI home inspection softwa', 'AI answering service', 'Voice-to-report', 'iPhone app', 'Cost guide', 'Florida', 'Texas', 'California', 'Home inspection software by st', 'Learn more', 'Start Gablewalk plan', 'Start plan + Mia', 'Your own AI ($19.99/mo)', 'Get Mia only ($24.95/mo)', 'Download on the App Store', 'Gablewalk, home', 'Instagram', 'YouTube', 'Facebook', 'LinkedIn', 'X', 'Threads', 'Pricing', 'Switch to Gablewalk', 'Inspect by voice', 'AI receptionist', 'AI inspection software', 'Report writing software', 'Comment library', 'About', 'Support', 'Sign in', 'support@gablewalk.com', '(888) 772-2919', 'badge', 'badge', 'badge', 'badge', 'badge', 'badge', 'Terms', 'Privacy', 'Cancellation and refunds'];
    const norm = seen.map((t) => (t === '' ? 'badge' : t === 'Pause the video' ? 'Play the video' : t));
    ok('Tab reaches every control in page order (' + seen.length + ' stops)', JSON.stringify(norm) === JSON.stringify(want), norm.join(' > '));
    ok('each stop shows a focus ring', ring);
    await ctx.close();
  }

  // ---- the wide layout: the first screen's wall runs from edge to edge, the words stand on it on the left
  for (const [w, h] of [[960, 600], [1280, 600], [1440, 900], [1920, 1080], [2560, 1440], [1600, 1900]]) {
    const { ctx, page, errs } = await open(browser, { w, h, desktop: true });
    const r = await page.evaluate(() => {
      const wall = document.querySelector('.hero-bg'), b = wall.getBoundingClientRect(), words = document.querySelector('.hero-in').getBoundingClientRect();
      return { left: Math.round(b.left), width: Math.round(b.width), cw: document.documentElement.clientWidth, loaded: [...document.querySelectorAll('.bd img')].every((i) => i.complete && i.naturalWidth > 0), words: Math.round(words.right), sw: document.documentElement.scrollWidth };
    });
    ok('wide screen (' + w + ' x ' + h + '): the wall spans the window, the board\'s pictures load, the words keep to the left, nothing scrolls sideways', r.left === 0 && r.width === r.cw && r.loaded && r.words < r.cw * 0.7 && r.sw === w && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  // ---- the office In/Out board
  await require('./check_board.js')(browser, url, ok);
  await require('./check_reload.js')(browser, url, ok);

  // ---- the report section: the web report on a phone that stands at an angle, with three cards floating beside it
  {
    // what is on the stage, measured as the screen shows it (a box turned in 3D is measured as it is drawn)
    const stage = () => {
      const box = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
      // words count only where they can be seen
      const t = (q) => { const e = document.querySelector(q); return e && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== 'hidden' ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
      const shot = document.querySelector('[data-shot]');
      const imgs = [...shot.querySelectorAll('img')];
      return {
        imgs: imgs.map((i) => ({ src: (i.currentSrc || i.src).replace(/^.*\/assets\//, ''), nw: i.complete ? i.naturalWidth : 0, alt: i.alt, all: [i.getAttribute('src')].concat(i.parentElement.tagName === 'PICTURE' ? [i.parentElement.querySelector('source').getAttribute('srcset')] : []) })),
        ph: box('.ph-body'), clip: box('.fl-clip'), sign: box('.fl-sign'), pdf: box('.fl-pdf'), sheet: box('.sheet'),
        turn: getComputedStyle(document.querySelector('.ph')).transform, cards: ['.fl-clip', '.fl-sign', '.fl-pdf'].map((q) => getComputedStyle(document.querySelector(q)).transform),
        drift: getComputedStyle(document.querySelector('.fl-clip')).animationName, ease: getComputedStyle(document.querySelector('.ph')).transitionDuration,
        p: shot.style.getPropertyValue('--p'), mx: shot.style.getPropertyValue('--mx'),
        words: [t('.fl-kind'), t('.fl-time'), t('.fl-clip figcaption'), t('.fl-lab'), t('.fl-sign figcaption'), t('.fl-pdf')],
        say: t('.pages-say'), tag: t('.pages-tag'), note: t('.pages-note'), sw: document.documentElement.scrollWidth, iw: window.innerWidth, vh: window.innerHeight,
      };
    };
    // puts the stage's top edge this far below the top of the screen
    const bring = async (page, down) => { await page.evaluate((down) => { const e = document.querySelector('[data-shot]'); window.scrollTo(0, e.getBoundingClientRect().top + window.pageYOffset - down); }, down); };
    const whole = (r, wide) => [r.ph, r.clip, r.sign, r.pdf].every((b) => b && b.l >= 0 && b.r <= wide && b.w > 0) && r.sw <= wide && r.iw === wide;
    const places = (r) => ['ph', 'clip', 'sign', 'pdf'].map((k) => k + ' ' + Math.round(r[k].l) + '..' + Math.round(r[k].r)).join(', ') + '; page ' + r.sw + ' wide, screen ' + r.iw;

    // -- on a phone
    const { ctx, page, errs } = await open(browser, {});
    const wide = page.viewportSize().width;
    // on its way in: a stage that has just come up from the bottom of the screen
    await bring(page, 844 - 150); await page.waitForTimeout(600);
    const way = await page.evaluate(stage);
    await bring(page, 120); await page.waitForTimeout(900);
    const r = await page.evaluate(stage);
    // a browser takes the WebP and never asks for the JPEG that stands behind it: every address is asked for here
    const all = [];
    for (const i of r.imgs) for (const a of i.all) all.push(a + ' ' + (await page.request.get(new URL(a, url).href)).status());
    ok('the report section shows three pictures that load: the web report on a phone, the photo of a finding, the inspector\'s signature', r.imgs.length === 3 && /^report-web\./.test(r.imgs[0].src) && r.imgs[0].nw === 600 && /^report-leak\./.test(r.imgs[1].src) && r.imgs[1].nw === 480 && /^report-signature\.(webp|png)$/.test(r.imgs[2].src) && r.imgs[2].nw === 560 && errs.length === 0, r.imgs.map((i) => i.src + ' ' + i.nw).join(', ') + (errs.length ? ' | ' + errs.join(' | ') : ''));
    ok('every address those pictures name is served: the WebP and the JPEG behind it, twice, and the signature', all.length === 5 && all.every((b) => / 200$/.test(b)), all.join(', '));
    ok('each of the three says what it shows, for people who can\'t see it', /web page on a phone/.test(r.imgs[0].alt) && /with his picture/.test(r.imgs[0].alt) && /leak/.test(r.imgs[1].alt) && /signature/.test(r.imgs[2].alt), r.imgs.map((i) => i.alt.slice(0, 40)).join(' | '));
    const area = (b) => b.w * b.h;
    ok('the phone stands at an angle with the three cards floating in front of it, all drawn in 3D, and the phone is the largest', /^matrix3d/.test(r.turn) && r.cards.every((c) => /^matrix3d/.test(c)) && [r.clip, r.sign, r.pdf].every((b) => area(b) < area(r.ph)) && r.drift === 'shot-drift', 'phone ' + r.turn.slice(0, 9) + ', cards ' + r.cards.map((c) => c.slice(0, 9)).join(' ') + ', drift ' + r.drift);
    ok('on a phone, at rest: the phone and the three cards are whole on the screen, and the page does not scroll sideways', whole(r, wide), places(r));
    ok('the cards\' words can be read: a video of 12 seconds, the finding, the inspector of record, the PDF', JSON.stringify(r.words) === JSON.stringify(['Video', '0:12', 'RecommendationActive leakAttic', 'Inspector of record', 'Moises AvilaLicense HI18352', 'Download the PDF']), r.words.join(' | '));
    ok('the section\'s words, each where it can be seen: what the web report does, that it is available now, and where the sample comes from', r.say === 'Your client opens the report as a web page, with the PDF one tap away. A dripping leak plays as video, a flickering light in slow motion.' && r.tag === 'Available now' && r.note === 'From a real Gablewalk report, with the details anonymized.', [r.say, r.tag, r.note].join(' | '));
    ok('the phone turns toward the reader as the stage scrolls in, and the page stays as wide as the screen on the way', parseFloat(way.p) > 0 && parseFloat(way.p) < 0.5 && r.p === '1.000' && way.turn !== r.turn && way.sw <= wide && way.iw === wide, 'on the way in --p ' + way.p + ', at rest ' + r.p + '; page ' + way.sw + ' wide on the way');
    await page.mouse.move(300, 400); await page.waitForTimeout(120);
    const touch = await page.evaluate(stage);
    ok('on a touch screen nothing leans toward a pointer', touch.mx === '', 'mx ' + JSON.stringify(touch.mx));
    await ctx.close();

    // -- on a small phone
    {
      const { ctx, page } = await open(browser, { w: 320, h: 568 });
      await bring(page, 30); await page.waitForTimeout(900);
      const s = await page.evaluate(stage);
      ok('on a small phone, at rest: the phone and the three cards are whole on the screen, and the page does not scroll sideways', s.p === '1.000' && whole(s, 320), '--p ' + s.p + '; ' + places(s));
      await ctx.close();
    }

    // -- on a wide screen, with a mouse
    {
      const { ctx, page, errs } = await open(browser, { w: 1440, h: 900, desktop: true });
      await bring(page, 80); await page.waitForTimeout(900);
      const w = await page.evaluate(stage);
      ok('on a wide screen: the stage is whole, inside the sheet (the phone does not stand out above it), with no sideways scroll', whole(w, 1440) && w.ph.t >= w.sheet.t && w.ph.w > 280 && errs.length === 0, places(w) + '; phone top ' + Math.round(w.ph.t) + ', sheet top ' + Math.round(w.sheet.t));
      await page.mouse.move(w.ph.r + 180, w.ph.b - 60); await page.waitForTimeout(500);
      const lean = await page.evaluate(stage);
      await page.mouse.move(700, 5); await page.waitForTimeout(500);
      const back = await page.evaluate(stage);
      ok('a mouse over the stage leans the scene toward it, and it settles back when the mouse leaves', parseFloat(lean.mx) > 0.2 && lean.turn !== w.turn && back.mx === '0' && back.turn === w.turn, 'mx over ' + lean.mx + ', after leaving ' + back.mx);
      await ctx.close();
    }

    // -- on the narrowest desk screen: the stage's own cut must not shave the side cards
    {
      const { ctx, page } = await open(browser, { w: 960, h: 600, desktop: true });
      await bring(page, 40); await page.waitForTimeout(900);
      const n = await page.evaluate(() => { const b = (q) => document.querySelector(q).getBoundingClientRect(); const s = b('[data-shot]'); return { l: Math.round(s.left), r: Math.round(s.right), sign: Math.round(b('.fl-sign').left), clip: Math.round(b('.fl-clip').right), sw: document.documentElement.scrollWidth }; });
      ok('on the narrowest desk screen (960 x 600) the side cards are whole: neither stands out past the stage, which cuts off what does', n.sign >= n.l && n.clip <= n.r && n.sw <= 960, JSON.stringify(n));
      await ctx.close();
    }

    // -- with motion turned off
    {
      const { ctx, page } = await open(browser, { still: true });
      await bring(page, 844 - 150); await page.waitForTimeout(500);
      const q = await page.evaluate(stage);
      ok('motion off: the phone rests in its final pose from the start, and the cards do not drift', q.p === '' && q.turn === r.turn && q.drift === 'none' && q.ease === '0s', '--p ' + JSON.stringify(q.p) + ', drift ' + q.drift + ', easing ' + q.ease);
      await ctx.close();
    }
  }

  // The closing sections (2026-12-21, his "Build them"): touch rows of at least 44 px, five price rows, no footer close on the home
  // page, and the columns of the page share their left edges.
  for (const [w, h] of [[390, 844], [820, 1180]]) {
    const { ctx, page, errs } = await open(browser, { w, h });
    const r = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('.guides-home a, .wait-more a'));
      const short = links.filter((a) => a.getBoundingClientRect().height < 44).map((a) => a.textContent.trim().slice(0, 24) + ' ' + Math.round(a.getBoundingClientRect().height));
      return { n: links.length, short, plans: document.querySelectorAll('ul.plans li').length, cta: document.querySelectorAll('footer.sf .sf-cta').length };
    });
    ok(w + ' x ' + h + ': every guides and "own AI / Mia only" link is at least 44 px tall, the price list has 5 rows, and the footer has no close block', r.n >= 13 && r.short.length === 0 && r.plans === 5 && r.cta === 0 && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }
  {
    const { ctx, page, errs } = await open(browser, { w: 1440, h: 900, desktop: true });
    const r = await page.evaluate(() => {
      const L = (q) => { const e = document.querySelector(q); return e ? Math.round(e.getBoundingClientRect().left * 10) / 10 : null; };
      return { def: L('.def p'), guides: L('.guides-text'), calc: L('.calc'), wait: L('.wait-main'), foot: L('footer.sf .sf-in') };
    });
    const near = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 1;
    ok('a wide screen: the summary, the guides text and the calculator share a left edge, and the plans share the footer\'s', near(r.def, r.guides) && near(r.def, r.calc) && near(r.wait, r.foot) && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  // The guides list draws its own white ground, on a phone, the tablet's column and a wide
  // screen, wherever the page is (2026-12-21: left clear, it showed the body's ground, which turned black for
  // the waitlist and the dark footer, and its words stood dark on black).
  // Its words keep room to read in every layout: the tablet's column and a short wide window cap it to the column, where
  // side padding of a percentage would be of the whole window (Codex on #300: at 1440 x 500 it left no room at all).
  for (const [w, h, desktop] of [[390, 844, false], [768, 1024, false], [900, 1100, false], [1440, 500, true], [1440, 900, true]]) {
    const { ctx, page, errs } = await open(browser, { w, h, desktop });
    const room = await page.evaluate(() => { const g = document.querySelector('.guides-home'), cs = getComputedStyle(g); return Math.round(g.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)); });
    const seen = [];
    // 2026-12-23: `head` brings the heading to mid-screen, so "on top" is checked at every size
    for (const stop of ['guides', 'head', 'end']) {
      seen.push(await page.evaluate(async (stop) => {
        const g = document.querySelector('.guides-home');
        const y = stop === 'end' ? document.documentElement.scrollHeight : stop === 'head' ? (() => { const r = g.querySelector('h2').getBoundingClientRect(); return r.top + r.height / 2 + window.pageYOffset - window.innerHeight / 2; })() : g.getBoundingClientRect().bottom + window.pageYOffset - window.innerHeight;
        window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 200));
        // 2026-12-23: the heading counts as in view only when the point sampled (its vertical middle) is on screen
        const b = g.querySelector('h2').getBoundingClientRect(), top = document.elementFromPoint(b.left + 4, b.top + b.height / 2);
        return stop + ':' + getComputedStyle(g).backgroundColor + (b.top + b.height / 2 > 0 && b.top + b.height / 2 < window.innerHeight ? (g.contains(top) ? ' on top' : ' under ' + (top ? top.tagName + '.' + top.className : 'nothing')) : '');
      }, stop));
    }
    ok(w + ' x ' + h + ': the guides list has its own white ground at its place and at the end of the page, and its words have room', seen.every((s) => /^\w+:rgb\(255, 255, 255\)( on top)?$/.test(s)) && /^head:rgb\(255, 255, 255\) on top$/.test(seen[1]) && room >= Math.min(472, w - 48) && errs.length === 0, seen.join(' | ') + ' | words ' + room + ' px wide');
    await ctx.close();
  }

  // ---- between the two: a tablet held upright, or a narrow window (up to 959 px wide: the wide layout starts at 960)
  for (const [w, h] of [[768, 1024], [900, 700], [959, 700]]) {
    const { ctx, page, errs } = await open(browser, { w, h });
    const r = await page.evaluate(() => {
      const edge = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return Math.round(b.left) + '-' + Math.round(b.right); };
      return { rows: edge('.nrows'), sheet: edge('.sheet'), wait: edge('.wait'), foot: edge('.foot'), sw: document.documentElement.scrollWidth };
    });
    const col = Math.round((w - 520) / 2) + '-' + Math.round((w + 520) / 2);
    ok('tablet' + (w === 768 ? '' : ' (' + w + ' x ' + h + ')') + ': the videos\' band runs edge to edge; the report sheet, the waitlist and the footer share one centred column', r.rows === '0-' + w && r.sheet === col && r.wait === col && r.foot === col && r.sw === w && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  await browser.close();
  console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

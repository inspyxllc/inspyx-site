// Self-checks for the home page: the form, the calculator, Stripe's return messages, the keyboard,
// tap targets, sideways scroll, motion turned off, and the three scenes with a sequence in them. No sign-up is ever sent: the waitlist call is
// caught here and answered by the test.
// usage: node tools/serve.js &   then   node tools/check_home.js
//        (the page served somewhere else: URL=http://localhost:4174/ node tools/check_home.js)
//        (in Safari's engine instead of Chrome's: BROWSER=webkit node tools/check_home.js)
//        (with the attic's cards drawn on the canvas instead of as page elements: CARDS=canvas node tools/check_home.js)
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;

const url = process.env.URL || 'http://localhost:4173/';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };

async function open(browser, opts) {
  const o = opts || {};
  const ctx = await browser.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: 1, hasTouch: !o.desktop, isMobile: !o.desktop, reducedMotion: o.still ? 'reduce' : 'no-preference' });
  // (`init`: something set up before the page's own scripts run, such as a held clock for the film)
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
  // CARDS=canvas (or page) runs every check with that renderer of the attic's cards; `plain` opens the page as asked
  const cq = process.env.CARDS && !o.plain ? (o.query ? '&' : '?') + 'cards=' + process.env.CARDS : '';
  await page.goto(url + (o.query || '') + cq, { waitUntil: 'load' });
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
    const film = await page.evaluate(() => { const c = document.querySelector('canvas[data-film]'); const d = c.getContext('2d').getImageData(Math.floor(c.width / 2), Math.floor(c.height * 0.7), 1, 1).data; return { w: c.width, h: c.height, a: d[3] }; });
    ok('the film is drawing', film.w > 0 && film.a === 255, JSON.stringify(film));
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

  // ---- opened at its waitlist (where the pricing page's button goes): no run through the whole film first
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
  //      narrow layout the three share the film's one row, inside it, each label on one line in letters of 13 px or
  //      more, the buttons at least 40 px tall and apart from each other, so the row ends where the film's row of two
  //      ended and the man on the roof stays clear of the buttons and their rings (as the film's `short` part
  //      measures it). Under 346 px wide three labels of 13 px do not fit one row: there "Try Mia now" stands under
  //      it. On every phone width from 320 to 430 px, and at a short phone's height.
  {
    const got = [];
    for (const [w, h] of [[320, 568], [344, 700], [346, 700], [360, 780], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932], [393, 659], [375, 553], [820, 1180], [1440, 900]]) {
      const desktop = w >= 960;
      const { ctx, page, errs } = await open(browser, { w, h, desktop, init: () => { window.__inspyxClock = { now: () => 5000, mode: 'hold' }; } });
      const r = await page.evaluate(async () => {
        const f = window.__inspyxFilm; f.settle(); await f.rest();
        const cta = document.querySelector('.cta'), m = cta.querySelector(':scope > [data-try-mia]'), row = cta.getBoundingClientRect(), cr = f._cv.getBoundingClientRect(), man = f._manNow && f._manNow.roof;
        const kids = [...cta.children], bs = kids.map((e) => e.getBoundingClientRect());
        // (each label's own words: the text before the small line; one line when its box makes one rect)
        const lines = kids.map((e) => { const t = e.querySelector('span') ? e.querySelector('span').firstChild : e.firstChild, rg = document.createRange(); rg.selectNodeContents(t); return [...rg.getClientRects()].filter((q) => q.width > 0).length; });
        return { mia: !!m && m.getClientRects().length > 0, label: m ? m.textContent.replace(/\s+/g, ' ').trim() : '', order: kids.map((e) => e.getAttribute('href') || (e.matches('[data-try]') ? 'spex' : e.matches('[data-try-mia]') ? 'mia' : '?')).join(' '),
          rows: [...new Set(bs.map((b) => Math.round(b.top)))].length, lines, inside: bs.every((b) => b.left >= row.left - 1 && b.right <= row.right + 1),
          apart: bs.every((b, k) => k === 0 || Math.round(b.top) !== Math.round(bs[k - 1].top) || b.left >= bs[k - 1].right + 2), miaUnder: bs[2].top >= bs[1].bottom, px: Math.min(...kids.map((e) => parseFloat(getComputedStyle(e).fontSize))),
          tall: Math.min(...bs.map((b) => b.height)), wide: Math.min(...bs.map((b) => b.width)), room: !man ? null : Math.round((man.top + cr.top - row.bottom - 6) * 10) / 10 };
      });
      got.push(Object.assign({ at: w + 'x' + h, w, desktop, errs: errs.length }, r));
      await ctx.close();
    }
    ok('the first screen carries "Start your plan", "Try Spex now" and "Try Mia now" (Call our AI receptionist) at every size; in the narrow layout the three share one row (under 346 px wide "Try Mia now" goes under it), inside it and apart, each label on one line in letters of 13 px or more, each button at least 40 px tall and 44 px wide, the man on the roof clear of the row (320 to 430 px wide)',
      got.every((r) => r.mia && r.label === 'Try Mia now Call our AI receptionist' && r.order === '/pricing spex mia' && r.errs === 0 && r.tall >= 40 && r.wide >= 44 && (r.desktop || (r.rows === (r.w < 346 ? 2 : 1) && r.miaUnder === (r.w < 346) && r.lines.every((n) => n === 1) && r.inside && r.apart && r.px >= 13 && r.room != null && r.room >= 0))), JSON.stringify(got));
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

  // ---- the colour a phone's browser gives its own top bar: every part of the page it may read names the sky's blue
  {
    const SKY = 'rgb(148, 178, 203)';
    const { ctx, page } = await open(browser, {});
    const on = await page.evaluate(() => {
      const film = document.querySelector('.film');
      // the grounds as the stylesheet gives them: the script's own inline colour on the body is put aside for the reading
      const inline = document.body.style.backgroundColor; document.body.style.backgroundColor = '';
      const r = { html: getComputedStyle(document.documentElement).backgroundColor, body: getComputedStyle(document.body).backgroundColor, film: getComputedStyle(film).backgroundColor, filmTop: Math.round(film.getBoundingClientRect().top), filmW: Math.round(film.getBoundingClientRect().width), pos: getComputedStyle(film).position, media: window.matchMedia(document.querySelector('meta[name="theme-color"]').getAttribute('media')).matches, tint: document.querySelector('meta[name="theme-color"]').getAttribute('content') };
      document.body.style.backgroundColor = inline;
      return r;
    });
    // the bar meets the film at the film's top row: as the page opens, that row must be the named blue (within what an eye can tell)
    await page.waitForTimeout(600);
    const row = await page.evaluate(() => { const c = document.querySelector('canvas[data-film]'), g = c.getContext('2d'); return [0.03, 0.5, 0.97].map((x) => Array.from(g.getImageData(Math.round(c.width * x), 0, 1, 1).data).slice(0, 3)); });
    const far = Math.max(...row.map((p) => Math.max(Math.abs(p[0] - 148), Math.abs(p[1] - 178), Math.abs(p[2] - 203))));
    ok('the named blue is the colour of the film\'s top row as the page opens, so the bar and the sky meet without a band', far <= 6, 'top row ' + row.map((p) => p.join(',')).join(' | ') + '; named 148,178,203; furthest channel ' + far);
    await ctx.close();
    ok('on a phone the page names the sky\'s blue wherever a browser may read its top bar\'s colour: the theme-color tag, both grounds, and the film\'s box pinned to the top edge', on.html === SKY && on.body === SKY && on.film === SKY && on.pos === 'fixed' && on.filmTop === 0 && on.filmW === 390 && on.media && on.tint.toUpperCase() === '#94B2CB', JSON.stringify(on));
    const wideCtx = await open(browser, { w: 1440, h: 900, desktop: true });
    const off = await wideCtx.page.evaluate(() => ({ html: getComputedStyle(document.documentElement).backgroundColor, media: window.matchMedia(document.querySelector('meta[name="theme-color"]').getAttribute('media')).matches }));
    await wideCtx.ctx.close();
    ok('on a wide screen the root\'s ground is the sky\'s blue and the page names no bar colour', off.html === 'rgb(148, 178, 203)' && off.media === false, JSON.stringify(off));
    // the page as it is served, before any script has run
    const served = await (await browser.newContext()).request.get(url);
    const tag = ((await served.text()).match(/<meta name="theme-color"[^>]*>/) || [''])[0];
    ok('the tag is in the page itself, before any script runs', /media="\(max-width: 520px\)"/.test(tag) && /content="#94B2CB"/.test(tag), tag);
  }

  // ---- the lid: on an iPhone a strip pinned to the top edge takes the colour of what lies under it, and Safari
  //      colours its own top bar from it. These checks hold the page's part; what Safari then does was measured by
  //      hand in the iOS simulator (26.4 and 27.0) and no check here can see it.
  {
    const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: UA });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url, { waitUntil: 'load' }); await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' }); await page.waitForTimeout(900);
    const lid = () => page.evaluate(() => { const l = document.querySelector('[data-lid]'), s = getComputedStyle(l), b = l.getBoundingClientRect(), c = document.querySelector('canvas[data-film]'), d = c.getContext('2d').getImageData(Math.round(c.width / 2), 0, 1, 1).data; return { show: s.display, pos: s.position, col: s.backgroundColor, top: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), z: s.zIndex, film: [d[0], d[1], d[2]] }; });
    const near = (col, rgb, by) => { const m = (col.match(/\d+/g) || []).map(Number); return m.length >= 3 && Math.max(Math.abs(m[0] - rgb[0]), Math.abs(m[1] - rgb[1]), Math.abs(m[2] - rgb[2])) <= by; };
    const at = async (js) => { await page.evaluate(async (js) => { const f = window.__inspyxFilm; window.scrollTo(0, eval(js)); f.settle(); await f.rest(); }, js); return lid(); };
    const top = await lid();
    const attic = await at('window.__inspyxFilm.talkScroll(0.319)');
    const sheet = await at('document.querySelector("[data-sheet]").getBoundingClientRect().top + window.pageYOffset + 200');
    const wait = await at('document.querySelector("#waitlist").getBoundingClientRect().top + window.pageYOffset + 60');
    ok('on an iPhone a strip is pinned to the top edge of the screen: 12 px deep, full width, over everything', top.show === 'block' && top.pos === 'fixed' && top.top === 0 && top.w === 390 && top.h === 12 && top.z === '7' && errs.length === 0, JSON.stringify(top) + (errs.length ? ' | ' + errs.join(' | ') : ''));
    ok('the strip has the colour of the film\'s top row: the sky at the top of the page, the dark in the attic', near(top.col, top.film, 6) && top.film[2] > 180 && near(attic.col, attic.film, 6) && attic.film[0] < 70, 'top ' + top.col + ' over ' + top.film.join(',') + '; attic ' + attic.col + ' over ' + attic.film.join(','));
    ok('past the film the strip is white over the white sheet and black over the waitlist', sheet.col === 'rgb(255, 255, 255)' && wait.col === 'rgb(0, 0, 0)', 'sheet ' + sheet.col + ' | waitlist ' + wait.col);
    await ctx.close();
    const other = await open(browser, {});
    const off = await other.page.evaluate(() => getComputedStyle(document.querySelector('[data-lid]')).display + ' ' + document.documentElement.classList.contains('lid-on'));
    await other.ctx.close();
    ok('on a phone that is not an iPhone there is no strip (no browser there reads it)', off === 'none false', off);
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
      return { site: vis(document.querySelector('.site')), n: msgs.length, h: msgs[0] ? msgs[0].querySelector('h2').textContent : '', p: msgs[0] ? msgs[0].querySelector('p').textContent : '', film: !!window.__inspyxFilm, links: Array.from(document.querySelectorAll('.rv-foot nav a')).map((a) => a.getAttribute('href')).join(',') };
    });
    ok('?billing=' + q + ' shows only its message, word for word', !s.site && s.n === 1 && s.h === h && s.p === p && !s.film && s.links === '/about,/support,/pricing,/refunds,/terms,/privacy,/signin' && errs.length === 0, JSON.stringify(s));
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
    const want = ['Skip to content', 'Gablewalk, home', 'Pricing', 'Sign in', 'Start your plan', 'Start your plan', 'Try Spex now Talk to the app, ', 'Try Mia now Call our AI recept', 'Skip the story', 'Play the voices', 'Download on the App Store', 'Play the recording', 'Pick the address Type “12 Palm', 'Get the house facts Tap Get ho', 'Set your booking hours You set', 'Set services and prices You ad', 'Spex takes you there Ask for t', 'Ask about a photo Add a photo ', 'Mark up a photo Drag an arrow ', 'Polish a finding Pick Make it ', 'Speak a finding Say the dishwa', 'Send the report Tap Send repor', 'Sign the agreement Tap Sign no', 'Lock the report Your client se', 'Bring your template Send your ', 'Bring your business Paste the ', 'Play the recording', 'calc-r-insp', 'calc-r-hrs', 'calc-r-calls', 'calc-r-fee', '1 in 4', 'Half', 'All', 'Week', 'Month', 'Year', 'Start your plan', 'Switching from', 'Add Mia +$24.95/mo', 'Best for solo inspectors', 'Spectora alternative', 'Best AI home inspection softwa', 'AI answering service', 'Voice-to-report', 'iPhone app', 'Cost guide', 'Florida', 'Texas', 'California', 'Home inspection software by st', 'Learn more', 'Start Gablewalk plan', 'Start plan + Mia', 'Your own AI ($19.99/mo)', 'Get Mia only ($24.95/mo)', 'Download on the App Store', 'Gablewalk, home', 'Instagram', 'YouTube', 'Facebook', 'LinkedIn', 'Pricing', 'Switch to Gablewalk', 'Inspect by voice', 'AI receptionist', 'AI inspection software', 'Report writing software', 'Comment library', 'About', 'Support', 'Sign in', 'support@gablewalk.com', '(888) 772-2919', 'badge', 'badge', 'badge', 'badge', 'badge', 'badge', 'Terms', 'Privacy', 'Cancellation and refunds'];
    const norm = seen.map((t) => (t === '' ? 'badge' : t));
    ok('Tab reaches every control in page order (' + seen.length + ' stops)', JSON.stringify(norm) === JSON.stringify(want), norm.join(' > '));
    ok('each stop shows a focus ring', ring);
    await ctx.close();
  }

  // ---- motion turned off
  {
    const { ctx, page, errs } = await open(browser, { still: true });
    const T = [];
    // (Mia's stretch is 1,300 px: the places in the scenes after it lie 1,000 px higher than they did; her first mark
    // is 480 px into it, so its start is looked at 420 px in)
    for (const y of [0, 420, 900, 2000, 2300, 4661]) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(250);
      T.push(await page.evaluate(() => Math.round(window.__inspyxFilm._lastT * 1000) / 1000));
    }
    ok('motion off: each scene holds still at its start, then at its end', JSON.stringify(T) === JSON.stringify([1, 1, 1.995, 2, 2.995, 3.995]) && errs.length === 0, T.join(', '));
    await ctx.close();
  }

  // ---- the wide layout: the window is the film, the words stand over it on the left
  for (const [w, h] of [[960, 600], [1280, 600], [1440, 900], [1920, 1080], [2560, 1440], [1600, 1900]]) {
    const { ctx, page, errs } = await open(browser, { w, h, desktop: true });
    const r = await page.evaluate(async () => {
      const fl = document.querySelector('.film'), f = fl.getBoundingClientRect(), film = window.__inspyxFilm;
      film.settle(); await film.rest();
      const cs = getComputedStyle(fl);
      // (the headline's longest line's right edge, and the house's left wall at the first screen's rest)
      const rg = document.createRange(); rg.selectNodeContents(document.querySelector('.hero-in h1'));
      let hr = 0; for (const q of rg.getClientRects()) hr = Math.max(hr, q.right);
      return { pos: cs.position, box: [f.left, f.top, f.width, f.height].map(Math.round).join(','), radius: cs.borderTopLeftRadius, shadow: cs.boxShadow, cw: document.documentElement.clientWidth, ih: window.innerHeight, sw: document.documentElement.scrollWidth, hr: Math.round(hr), gable: Math.round(film._pt(1, -408, -128)[0]) };
    });
    ok('wide screen (' + w + ' x ' + h + '): the film is fixed to the whole window, with no corners and no shadow, nothing scrolls sideways, and on the first screen the house stands to the right of the headline', r.pos === 'fixed' && r.box === '0,0,' + r.cw + ',' + r.ih && r.radius === '0px' && r.shadow === 'none' && r.sw === w && r.gable >= r.hr && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  // ---- the phone call in Mia's scene: three moments on the film's clock (it rings and Mia picks up, the price, the
  //      booking). What the checks read is what the latest moment reached rests on, or, with the clock held and a
  //      pose of `moment` seconds into it, what that picture shows: three rest lists and four posed mid-states.
  const Q1 = '“How much for a 2,000-square-foot house?”', A1 = '“A house that size is $425.”';
  const Q2 = '“Can you come tomorrow morning?”', A2 = '“Yes. You’re booked for 9:00 AM.”';
  const CALL_AT = [[0, 0.5], [0, null], [1, 1.0], [1, null], [2, 0.5], [2, 1.5], [2, null]];
  const HELD = () => { window.__inspyxClock = { now: () => 5000, mode: 'hold' }; };
  const callAt = async (page, k, x) => page.evaluate(async ([k, x]) => {
    const f = window.__inspyxFilm, fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.__inspyxClock.pose = x == null ? null : { moment: x };
    window.scrollTo(0, 0); await fr(); window.scrollTo(0, f.callMoment(k)); await fr(); f.settle(); await fr();
    return f._callLive.join(' | ');
  }, [k, x]);
  {
    const { ctx, page, errs } = await open(browser, { init: HELD });
    const w = await page.evaluate(() => { const f = window.__inspyxFilm, c = f._call; return { say: c.say.map((l) => l.who + ' / ' + l.label + ': ' + l.text), small: [c.ring, c.answered, c.booked[0], c.booked[1]].join(' / '), booked: document.querySelector('[data-call]').getAttribute('data-booked'), when: document.querySelector('[data-desk] [data-row]').getAttribute('data-when'), from: f._desk.rows[0].from, text: document.querySelector('[data-call]').textContent.replace(/\s+/g, ' ').trim() }; });
    ok('Mia\'s scene: two questions, two answers and the small cards, read from the page\'s own words',
      w.say.length === 4 && w.say[0] === 'call / Caller: How much for a 2,000-square-foot house?' && w.say[1] === 'mia / Mia: A house that size is $425.'
      && w.say[2] === 'call / Caller: Can you come tomorrow morning?' && w.say[3] === 'mia / Mia: Yes. You\'re booked for 9:00 AM.'
      && w.small === 'Incoming call / Mia answered / Tomorrow, 9:00 AM / Booked on your calendar', w.say.join(' | ') + ' || ' + w.small);
    ok('the time Mia books (the call\'s data-booked) is the calendar\'s first line in the next scene (its first data-when), marked Phone', w.booked === w.when && w.booked === 'Tomorrow, 9:00 AM' && w.from === 'Phone', w.booked + ' / ' + w.when + ' / ' + w.from);
    ok('the same call is in the page as text, for people who can\'t see the film', /your phone rings while you are on the roof, and Mia answers it\. The caller: How much for a 2,000-square-foot house\? Mia: A house that size is \$425\./.test(w.text) && /Booked on your calendar: tomorrow at 9:00 AM\./.test(w.text), w.text.slice(0, 120));
    const seen = [];
    for (const [k, x] of CALL_AT) seen.push(await callAt(page, k, x));
    ok('it rings ("Incoming call") and the same pill turns into "Mia answered"; the caller asks the price and Mia gives it', seen[0] === 'Incoming call' && seen[1] === 'Mia answered' && seen[2] === Q1 && seen[3] === Q1 + ' | ' + A1 && errs.length === 0, seen.slice(0, 4).join(' || '));
    ok('then the caller asks for tomorrow morning, and Mia books it', seen[4] === Q2 && seen[5] === Q2 + ' | ' + A2, seen.slice(4, 6).join(' || '));
    ok('it ends with the job on the calendar, under Mia\'s last words', seen[6] === A2 + ' | Tomorrow, 9:00 AM', seen[6]);
    const T = await page.evaluate(() => { const f = window.__inspyxFilm, s = f._scn; return [Math.round(f._lastT * 1000) / 1000, Math.round(f._callU * 100) / 100, f._deskU, s[0].h, s[1].top - s[0].top]; });
    ok('Mia\'s stretch of page is 1,300 px and the film\'s clock runs straight through it: resting on the booking it is short of the next scene', T[0] > 1.7 && T[0] < 2 && T[1] > 0.73 && T[1] < 1 && T[2] === 0 && T[3] === 1300 && T[4] === 1300, T.join(', '));
    await ctx.close();
  }
  {
    // the caller's words on a white card and Mia's on a black one: the page's own pixels, 12 px inside each card's
    // right edge, half way down, summed over the three channels (paper above 600, glass under 150), at the rests of
    // the price and of the booking (the result is paper)
    const { ctx, page } = await open(browser, { init: HELD });
    const px = async (x, y) => { const b = await page.screenshot({ clip: { x: Math.round(x), y: Math.round(y), width: 1, height: 1 } }); const zlib = require('zlib'); let o = 8, idat = []; while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('ascii', o + 4, o + 8); if (t === 'IDAT') idat.push(b.slice(o + 8, o + 8 + n)); o += 12 + n; } const raw = zlib.inflateSync(Buffer.concat(idat)); return raw[1] + raw[2] + raw[3]; };
    const ink = [];
    for (const k of [1, 2]) {
      await callAt(page, k, null);
      const cards = await page.evaluate(() => { const f = window.__inspyxFilm, C = f._cards.cards; return Object.keys(C).filter((k) => /^call\./.test(k) && C[k].el.classList.contains('on')).map((k) => { const c = C[k], b = c.el.getBoundingClientRect(); return [k, c.el.classList.contains('fc-glass') ? 'glass' : 'paper', b.right - 12, (b.top + b.bottom) / 2]; }); });
      const got = [];
      for (const [key, kind, x, y] of cards) { const v = await px(x, y); got.push(key.slice(5) + ':' + kind + ':' + (kind === 'glass' ? (v < 150 ? 'black' : v) : (v > 600 ? 'white' : v))); }
      ink.push(got.join(' '));
    }
    ok('the caller\'s words show on a white card and Mia\'s on a black one, and the result on white, read from the page at rest', ink.join(' | ') === 'pop0:paper:white pop1:glass:black | pop3:glass:black booked:paper:white', ink.join(' | '));
    await ctx.close();
  }
  // at every size, at the three rests and the four posed mid-states: the cards stay on the screen, below the page's
  // own card and the eave he kneels on, and clear of the phone on the dash; on a wide screen inside the free part
  // beside the words (8 px or more right of its left edge, so never in the words' column, inside its right edge, and
  // 104 px or more down, so never under the header)
  for (const [w, h, desktop, roomy] of [[390, 844, false, true], [390, 664, false, true], [375, 667, false, true], [360, 640, false, true], [430, 932, false, true], [320, 568, false, false], [768, 1024, false, true], [960, 600, true, true], [1280, 600, true, true], [1280, 620, true, true], [1440, 900, true, true], [1920, 1080, true, true], [2560, 1440, true, true]]) {
    const { ctx, page, errs } = await open(browser, { w, h, desktop, init: HELD });
    const bad = [];
    let count = '';
    for (const [k, x] of CALL_AT) {
      await callAt(page, k, x);
      const u = k + '/' + x;
      const r = await page.evaluate(() => {
        const f = window.__inspyxFilm, G = f._G, kk = f._cam.z * G.k;
        const phone = f._pt(G.k, G.xF + 106, G.yG - 69), eave = f._pt(1, 0, -139)[1];
        return { boxes: f._callBoxes, W: f._W, H: f._Hh, top: Math.max(f._isWide ? 103.5 : f._tops[1] + 13, eave + 7), phoneTop: phone[1] - 4.8 * kk, phoneBottom: phone[1] + 4.8 * kk, roomy: f._callRoomy, s: f._sB, fr: f._isWide ? f._frC : null };
      });
      count += r.boxes.length;
      if (r.roomy !== roomy) bad.push(u + ': roomy ' + r.roomy);
      if (r.phoneBottom > r.H - 4) bad.push(u + ': the phone on the dash is off the screen');
      if (r.s < 0.78) bad.push(u + ': the cards are drawn too small, ' + r.s.toFixed(2));
      if (desktop && !r.fr) bad.push(u + ': not the wide layout');
      for (const b of r.boxes) {
        if (r.fr ? b[1] < r.fr[0] + 7.5 || b[1] + b[3] > r.fr[2] + 0.5 : b[1] < 11.5 || b[1] + b[3] > r.W - 11.5) bad.push(u + ': ' + b[0] + ' runs off the side' + (r.fr ? ' of the free part ' + r.fr.map(Math.round).join(',') + ': ' + Math.round(b[1]) + ' to ' + Math.round(b[1] + b[3]) : ''));
        if (b[2] < r.top - 0.5) bad.push(u + ': ' + b[0] + ' sits too high');
        if (b[2] + b[4] > r.phoneTop + 0.5) bad.push(u + ': ' + b[0] + ' covers the phone on the dash');
      }
      for (let i = 1; i < r.boxes.length; i++) if (r.boxes[i][2] < r.boxes[i - 1][2] + r.boxes[i - 1][4] - 0.5) bad.push(u + ': ' + r.boxes[i][0] + ' lies over ' + r.boxes[i - 1][0]);
    }
    ok(w + ' x ' + h + ': through the whole call the cards keep to their place' + (roomy ? ', a question over its answer' : ', one at a time'), bad.length === 0 && count === (roomy ? '1112122' : '1111111') && errs.length === 0, bad.join(' ; ') + ' cards: ' + count);
    await ctx.close();
  }
  {
    // a phone with its browser bars showing: the truck sits lower, so the cards keep their full size
    const { ctx, page } = await open(browser, { w: 390, h: 664, init: HELD });
    await callAt(page, 1, null);
    const r = await page.evaluate(() => { const f = window.__inspyxFilm, G = f._G; return { s: f._sB, ground: f._pt(G.k, 0, G.yG)[1], H: f._Hh }; });
    ok('a phone with its bars showing: the cards keep their full size, and the truck still stands on the screen', r.s > 0.95 && r.ground < r.H, JSON.stringify(r));
    await ctx.close();
  }
  {
    // motion off: each of the three moments is a still, its rest (and nothing before the first)
    const { ctx, page, errs } = await open(browser, { still: true });
    const seen = [];
    for (const u of [0.03, 0.2, 0.6, 0.9]) {
      await page.evaluate((v) => window.scrollTo(0, window.__inspyxFilm.callScroll(v)), u);
      await page.waitForTimeout(250);
      seen.push(await page.evaluate(() => window.__inspyxFilm._callLive.join(' | ')));
    }
    ok('motion off: the call is three stills, each its moment\'s rest', JSON.stringify(seen) === JSON.stringify(['', 'Mia answered', Q1 + ' | ' + A1, A2 + ' | Tomorrow, 9:00 AM']) && errs.length === 0, seen.join(' || '));
    await ctx.close();
  }

  // ---- the two requests in the Spex Business scene
  {
    const { ctx, page, errs } = await open(browser, {});
    const w = await page.evaluate(() => { const d = window.__inspyxFilm._desk; return { say: d.say.map((l) => l.who + ' / ' + l.label + ': ' + l.text), rows: d.rows.map((r) => r.when + ' / ' + r.from), title: d.title, count: d.count, text: document.querySelector('[data-desk]').textContent.replace(/\s+/g, ' ').trim() }; });
    ok('the Spex Business scene: two requests, two replies and three calendar lines, read from the page\'s own words',
      w.say.length === 4 && w.say[0] === 'mail / Email from Dana, an agent: Can you inspect 412 Palm Ave on Friday afternoon?' && w.say[1] === 'biz / Spex Business replied: Friday at 2:00 PM is open. The inspection is $425.'
      && w.say[2] === 'form / Your website form, from Marcus: I need a pre-listing inspection early next week.' && w.say[3] === 'biz / Spex Business replied: Monday at 10:00 AM is open. The inspection is $375.'
      && JSON.stringify(w.rows) === JSON.stringify(['Tomorrow, 9:00 AM / Phone', 'Friday, 2:00 PM / Email', 'Monday, 10:00 AM / Website']) && w.title === 'Your calendar' && w.count === 'booked', w.say.join(' | ') + ' || ' + w.rows.join(' | '));
    ok('the same story is in the page as text, for people who can\'t see the film', /An email from Dana, an agent: Can you inspect 412 Palm Ave on Friday afternoon\? Spex Business replies: Friday at 2:00 PM is open\./.test(w.text) && /Booked on your calendar: Monday at 10:00 AM\./.test(w.text), w.text.slice(0, 120));
    await ctx.close();
  }
  // ---- the office: three moments on the film's clock (the calendar with the call's job; the email and its reply,
  //      booked; the form and its reply, booked). What the checks read is the latest moment's rest, or, with the
  //      clock held and a pose of `moment` seconds into it, what that picture shows: three rests and four mid-states
  //      at three sizes (on 375 x 667 the reply takes the request's place)
  {
    const RQ1 = '“Can you inspect 412 Palm Ave on Friday afternoon?”', RR1 = '“Friday at 2:00 PM is open. The inspection is $425.”';
    const RQ2 = '“I need a pre-listing inspection early next week.”', RR2 = '“Monday at 10:00 AM is open. The inspection is $375.”';
    const J1 = 'Tomorrow, 9:00 AM', J2 = J1 + ' | Friday, 2:00 PM', J3 = J2 + ' | Monday, 10:00 AM';
    const DESK_AT = [[0, null], [1, 0.8], [1, 2.2], [1, null], [2, 1.0], [2, 3.0], [2, null], [3, null]];
    const roomy = [J1, RQ1 + ' | ' + J1, RQ1 + ' | ' + RR1 + ' | ' + J1, RQ1 + ' | ' + RR1 + ' | ' + J2, RQ2 + ' | ' + J2, RQ2 + ' | ' + RR2 + ' | ' + J2, RQ2 + ' | ' + RR2 + ' | ' + J3, ''];
    const tight = [J1, RQ1 + ' | ' + J1, RR1 + ' | ' + J1, RR1 + ' | ' + J2, RQ2 + ' | ' + J2, RR2 + ' | ' + J2, RR2 + ' | ' + J3, ''];
    for (const [w, h, desktop, isTight] of [[393, 852, false, false], [375, 667, false, true], [1440, 900, true, false]]) {
      const { ctx, page, errs } = await open(browser, { w, h, desktop, init: HELD });
      const seen = [], bad = [];
      for (const [k, x] of DESK_AT) {
        const r = await page.evaluate(async ([k, x]) => {
          const f = window.__inspyxFilm, fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          window.__inspyxClock.pose = x == null ? null : { moment: x };
          window.scrollTo(0, 0); await fr(); window.scrollTo(0, f.deskMoment(k)); await fr(); f.settle(); await fr();
          const n = f._deskNow;
          return { live: f._deskLive.join(' | '), boxes: f._deskBoxes, tight: n ? n.tight : null, tab: n ? n.tab : null, W: f._W, top: f._isWide ? 103.5 : f._tops[2] + 13, fr: f._isWide ? f._frC : null };
        }, [k, x]);
        seen.push(r.live);
        const u = k + '/' + x;
        if (r.tight != null && r.tight !== isTight) bad.push(u + ': tight ' + r.tight);
        if (desktop && !r.fr) bad.push(u + ': not the wide layout');
        for (const b of r.boxes) {
          if (r.fr ? b[1] < r.fr[0] + 7.5 || b[1] + b[3] > r.fr[2] + 0.5 : b[1] < 11.5 || b[1] + b[3] > r.W - 11.5) bad.push(u + ': ' + b[0] + ' runs off the side');
          if (b[2] < r.top - 0.5) bad.push(u + ': ' + b[0] + ' sits under the page\'s card');
          if (r.tab && b[2] + b[4] > r.tab[1] + 0.5) bad.push(u + ': ' + b[0] + ' covers the tablet');
        }
        for (let i = 1; i < r.boxes.length; i++) if (r.boxes[i][2] < r.boxes[i - 1][2] + r.boxes[i - 1][4] - 0.5) bad.push(u + ': ' + r.boxes[i][0] + ' lies over ' + r.boxes[i - 1][0]);
      }
      await page.evaluate(() => { window.__inspyxClock.pose = null; });
      const want = isTight ? tight : roomy;
      ok(w + ' x ' + h + ': the office\'s three rests and four mid-states, the email, then its reply' + (isTight ? ' in its place' : ' under it') + ', then the job on the calendar; the form the same; the put-away takes all; every card on the screen, under the page\'s card, over the tablet and clear of the others',
        JSON.stringify(seen) === JSON.stringify(want) && bad.length === 0 && errs.length === 0, bad.join(' ; ') + ' || ' + seen.join(' || '));
      if (w === 393) {
        const T = await page.evaluate(async () => { const f = window.__inspyxFilm, s = f._scn, fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); window.scrollTo(0, f.deskMoment(2)); await fr(); return [Math.round(f._lastT * 1000) / 1000, f._talkU, s[1].h, s[2].top - s[1].top]; });
        ok('the office\'s stretch of page is 1,300 px and the film\'s clock runs straight through it: resting on the last booking it is short of the next scene', T[0] > 2.75 && T[0] < 3 && T[1] === 0 && T[2] === 1300 && T[3] === 1300, T.join(', '));
      }
      await ctx.close();
    }
  }
  {
    // motion off: each of the three moments is a still, its rest (and nothing before the first)
    const { ctx, page, errs } = await open(browser, { still: true, w: 393, h: 852 });
    const seen = [];
    for (const y of ['before', 0, 1, 2]) {
      await page.evaluate((y) => { const f = window.__inspyxFilm; window.scrollTo(0, y === 'before' ? f.deskMoment(0) - 150 : f.deskMoment(y)); }, y);
      await page.waitForTimeout(250);
      seen.push(await page.evaluate(() => window.__inspyxFilm._deskLive.join(' | ')));
    }
    const J1 = 'Tomorrow, 9:00 AM';
    ok('motion off: the office is three stills, each its moment\'s rest', JSON.stringify(seen) === JSON.stringify(['', J1, '“Can you inspect 412 Palm Ave on Friday afternoon?” | “Friday at 2:00 PM is open. The inspection is $425.” | ' + J1 + ' | Friday, 2:00 PM',
      '“I need a pre-listing inspection early next week.” | “Monday at 10:00 AM is open. The inspection is $375.” | ' + J1 + ' | Friday, 2:00 PM | Monday, 10:00 AM']) && errs.length === 0, seen.join(' || '));
    await ctx.close();
  }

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
        ph: box('.ph-body'), clip: box('.fl-clip'), sign: box('.fl-sign'), pdf: box('.fl-pdf'), sheet: box('[data-sheet]'),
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
    // and then every 24 px of the way up, the phone against the film's last card
    const covers = [];
    for (let down = 844; down >= 40; down -= 24) {
      await bring(page, down); await page.waitForTimeout(50);
      const c = await page.evaluate(() => { const k = document.querySelector('[data-scene="4"] [data-card]').getBoundingClientRect(), p = document.querySelector('.ph-body').getBoundingClientRect(), o = parseFloat(getComputedStyle(document.querySelector('[data-scene="4"] [data-card]')).opacity); return { over: o > 0.05 && k.bottom > 0 && p.top < k.bottom - 1 && p.bottom > k.top && p.left < k.right && p.right > k.left, by: Math.round(k.bottom - p.top) }; });
      if (c.over) covers.push(down + ' px down: by ' + c.by + ' px');
    }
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
    ok('on its way in, the phone never covers the film\'s last card', covers.length === 0, covers.slice(0, 3).join('; '));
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
      ok('on a wide screen: the stage is whole, inside the sheet (the phone does not stand out over the film), with no sideways scroll', whole(w, 1440) && w.ph.t >= w.sheet.t && w.ph.w > 280 && errs.length === 0, places(w) + '; phone top ' + Math.round(w.ph.t) + ', sheet top ' + Math.round(w.sheet.t));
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

  // ---- the conversation in the Spex scene
  {
    const { ctx, page, errs } = await open(browser, {});
    const w = await page.evaluate(() => { const f = window.__inspyxFilm; return { say: f._say.map((l) => l.label + ': ' + l.text), filed: f._filed, caption: f._caption, text: document.querySelector('[data-talk]').textContent.replace(/\s+/g, ' ').trim() }; });
    ok('the Spex scene: nine lines of conversation, the caption on the photo and the "filed" card, read from the page\'s own words', w.say.length === 9 && w.say[0] === 'You: Hey Spex, open the camera.' && w.say[1] === 'Spex: Camera open.' && w.say[2] === 'You: Put the flash on, put the light on, and zoom in 4\u00D7.' && w.say[4] === 'You: Okay, now take it.' && w.say[5] === 'Spex: Got it.' && w.say[6] === 'You: Draw a circle around the pipe.' && w.say[7] === 'You: Change it to white.' && w.say[8] === 'You: Add a caption: water stain at the vent pipe.' && w.caption === 'Water stain at the vent pipe' && w.filed && w.filed[0] === 'Filed under Attic', w.say.join(' | ') + ' | ' + w.caption);
    ok('the same conversation is in the page as text, for people who can\'t see the film', /You: Hey Spex, open the camera\. Spex: Camera open\./.test(w.text) && /Filed under Attic\./.test(w.text), w.text.slice(0, 110));
    // each place is jumped to (settle: its moment lands finished) and read once the film is at rest, never after a fixed wait
    const at = async (u) => page.evaluate(async (v) => { const f = window.__inspyxFilm; window.scrollTo(0, f.talkScroll(v)); f.settle(); await f.rest(); return f._talkLive.join(' | '); }, u);
    // what each of the three moments rests on: nothing before the first; then his words with Spex's answer, each time
    const z = await at(0.009), a = await at(0.105), c = await at(0.265), d0 = await at(0.45), d1 = await at(0.7), d = await at(1);
    ok('scrolling: each moment rests on his words with Spex\'s answer', z === '' && a === '\u201CHey Spex, open the camera.\u201D | \u201CCamera open.\u201D' && c === '\u201CPut the flash on, put the light on, and zoom in 4\u00D7.\u201D | \u201CFlash on, light on, 4\u00D7.\u201D' && errs.length === 0, [z, a, c].join(' || '));
    ok('then the photo is taken, he asks for a circle and for white, and it ends with his caption and the photo filed', d0 === '\u201COkay, now take it.\u201D | \u201CGot it.\u201D' && d1 === '\u201CChange it to white.\u201D' && d === '\u201CAdd a caption: water stain at the vent pipe.\u201D | Filed under Attic', [d0, d1, d].join(' || '));
    // the wake word once: he wakes Spex in his first line and then talks to it plainly, so a line of his that begins
    // "Hey Spex" or "Spex," stands first and nowhere else, in the page's text, in the film's own words and in every
    // card the film rests on through the scene
    {
      const wake = (s) => /^“?(Hey Spex\b|Spex,)/.test(s);
      const hidden = await page.evaluate(() => Array.from(document.querySelectorAll('[data-talk] [data-who="you"] q')).map((q) => q.textContent.replace(/\s+/g, ' ').trim()));
      const film = w.say.filter((l) => l.startsWith('You: ')).map((l) => l.slice(5));
      const drawn = [];
      for (let u = 0.02; u < 1.01; u += 0.02) for (const s of (await at(u)).split(' | ')) if (s && !drawn.includes(s)) drawn.push(s);
      const once = (L) => L.length >= 6 && wake(L[0]) && L.filter(wake).length === 1;
      const first = '“' + film[0] + '”', woke = drawn.filter(wake);
      ok('the wake word once: his first line wakes Spex ("Hey Spex"), and no later line of his begins "Hey Spex" or "Spex," in the page\'s text, in the film\'s words or in any card the film rests on',
        once(hidden) && once(film) && hidden.join('|') === film.join('|') && /^Hey Spex, /.test(film[0]) && woke.length === 1 && woke[0] === first && drawn.length >= 6,
        JSON.stringify({ hidden: hidden.filter(wake), film: film.filter(wake), drawn: woke, cards: drawn.length }));
    }
    const T = [];
    for (const u of [0, 0.5, 1]) { await at(u); T.push(await page.evaluate(() => { const f = window.__inspyxFilm; return Math.round(f._lastT * 1000) / 1000; })); }
    ok('the film\'s clock does not stop in the attic: it moves on all through the conversation and stays inside the scene', T[0] > 3.5 && T[1] > T[0] + 0.02 && T[2] > T[1] + 0.02 && T[2] < 4, T.join(', '));
    // the attic is dark until Spex's light; the light opens a patch of it; the flash lights all of it for an instant.
    // Brightness is read from the film itself: just above the stain, where the light falls, and at the film's
    // lower left corner, on the floor away from the light.
    // (each place is read as it rests: the moment reached is put in its finished picture)
    const lum = async (u) => {
      await page.evaluate(async (v) => { const f = window.__inspyxFilm; window.scrollTo(0, f.talkScroll(v)); f.settle(); await f.rest(); }, u);
      return page.evaluate(() => {
        const f = window.__inspyxFilm, cv = f._cv, g = cv.getContext('2d'), k = cv.width / window.innerWidth, p = f._atticSpot;
        const mean = (x, y, w, h) => { const d = g.getImageData(Math.round(x * k), Math.round(y * k), Math.round(w * k), Math.round(h * k)).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; return Math.round(s / (d.length / 4)); };
        return { spot: mean(p[0] - 12, p[1] - 58, 24, 20), away: mean(8, cv.height / k - 40, 24, 24) };
      });
    };
    const dark = await lum(0.159), lit = await lum(0.319);
    // The flash goes off by itself, by the film's clock (since 2026-11-26). For reading how bright it is, it is held at its peak.
    await page.evaluate(() => { window.__inspyxFilm._force = { flash: 1 }; });
    const fl = await lum(0.401);
    await page.evaluate(() => { window.__inspyxFilm._force = null; });
    ok('the attic is dark before the light comes on, where the light will fall and away from it', dark.spot < 50 && dark.away < 50, JSON.stringify(dark));
    ok('Spex\'s light opens a patch of the attic: bright where it falls, half-dark away from it', lit.spot > dark.spot + 60 && lit.spot > lit.away + 40 && lit.away < 90, JSON.stringify(lit));
    ok('the flash lights the whole attic for an instant', fl.away > lit.away + 60 && fl.spot > lit.spot, JSON.stringify(fl));
    // ...and it is an instant: it fires once, by itself, after he says "Okay, now take it.", at full strength, is over within a second
    // and a half, and does not fire on the way back up.
    const shot = await page.evaluate(async () => {
      const f = window.__inspyxFilm, at = (u) => window.scrollTo(0, f.talkScroll(u));
      const watch = async (ms) => { let top = 0; const t0 = performance.now(); while (performance.now() - t0 < ms) { await new Promise((r) => requestAnimationFrame(r)); top = Math.max(top, f._flashNow || 0); } return top; };
      at(0.292); f.settle(); await f.rest();
      at(0.372); const peak = await watch(1600);
      await f.rest(); const over = f._flashNow || 0;
      at(0.292); const back = await watch(500);
      return { peak: Math.round(peak * 100) / 100, over: over, back: back };
    });
    ok('the flash goes off by itself after "Okay, now take it.", is over within a second and a half, and stays off on the way back up', shot.peak > 0.9 && shot.over === 0 && shot.back === 0, JSON.stringify(shot));
    await ctx.close();
  }
  {
    const { ctx, page, errs } = await open(browser, { still: true });
    const seen = [];
    // (each place in the middle of its still's band: the stills are tenths of the sequence, so 0.5 would lie on the
    // line between two of them, and an engine's scroll rounding would pick either)
    for (const u of [0.05, 0.55, 0.95]) {
      await page.evaluate(async (v) => { const f = window.__inspyxFilm; window.scrollTo(0, f.talkScroll(v)); await f.rest(); }, u);
      seen.push(await page.evaluate(() => window.__inspyxFilm._talkStill + ':' + window.__inspyxFilm._talkLive.length));
    }
    ok('motion off: the conversation is a row of stills, one line at a time', JSON.stringify(seen) === JSON.stringify(['0:1', '5:2', '9:2']) && errs.length === 0, seen.join(', '));
    await ctx.close();
  }

  // ---- the attic's cards as page elements (the card layer; "The film's cards as objects" in the manual)
  {
    // the switch: page elements by default, the canvas when the address asks for it
    const sw = {};
    for (const q of ['', '?cards=canvas']) {
      const { ctx, page, errs } = await open(browser, { query: q, plain: true });
      sw[q || 'default'] = await page.evaluate(() => ({ page: window.__inspyxFilm._cards.page, layer: document.querySelectorAll('.film-cards').length }));
      sw[q || 'default'].errs = errs.length;
      await ctx.close();
    }
    ok('the attic\'s cards: page elements by default, the canvas when the address says ?cards=canvas', sw.default.page === true && sw.default.layer === 1 && sw['?cards=canvas'].page === false && sw['?cards=canvas'].layer === 0 && !sw.default.errs && !sw['?cards=canvas'].errs, JSON.stringify(sw));
  }
  if (!process.env.CARDS || process.env.CARDS === 'page') {
    const { ctx, page, errs } = await open(browser, {});
    // built once from the page's own words: one card a line and one for the result, each word its own span, the
    // words identical to the page's and in the same order; hidden from screen readers and never selected
    const built = await page.evaluate(() => {
      const f = window.__inspyxFilm, L = document.querySelector('.film-cards'), C = f._cards.cards, out = [];
      const lines = Array.from(document.querySelectorAll('[data-talk] [data-who]')).map((p) => p.getAttribute('data-label') + ' ' + p.querySelector('q').textContent.trim());
      // (his three lines while the photo is marked are the three sets of words of one card)
      for (let i = 0; i < lines.length; i++) { const j = [6, 7, 8].indexOf(i), c = j >= 0 ? C['talk.ask'] && C['talk.ask'].sets[j] : C['talk.pop' + i], el = c && (j >= 0 ? c.txt : c.el); out.push(el ? el.querySelector('.fc-label').firstChild.textContent + ' ' + Array.from(el.querySelectorAll('.fc-words .w')).map((w) => w.textContent).join(' ') : '(none)'); }
      const t = document.querySelector('[data-talk]'), fc = C['talk.pop6'];
      // (Mia's call: its four lines, the pill's two lines and the result, from the page's words)
      const cl = Array.from(document.querySelectorAll('[data-call] [data-who]')).map((p) => p.getAttribute('data-label') + ' ' + p.querySelector('q').textContent.trim());
      const cc = [0, 1, 2, 3].map((i) => { const c = C['call.pop' + i]; return c ? c.el.querySelector('.fc-label').firstChild.textContent + ' ' + Array.from(c.el.querySelectorAll('.fc-words .w')).map((w) => w.textContent).join(' ') : '(none)'; });
      const d = document.querySelector('[data-call]'), pill = C['call.pill'], res = C['call.booked'];
      const small = (pill ? Array.from(pill.el.querySelectorAll('.fc-ptxt')).map((e) => e.textContent).join(' / ') : '') + ' / ' + (res ? res.el.querySelector('.fc-title').textContent + ' / ' + res.el.querySelector('.fc-note').textContent : '');
      const callWant = [d.getAttribute('data-ring'), d.getAttribute('data-answered'), d.getAttribute('data-booked'), d.getAttribute('data-booked-note')].join(' / ');
      return { callLines: cl, callCards: cc, small, callWant, lines, cards: out, spans: Array.from(L.querySelectorAll('.fc-words')).every((w) => w.querySelectorAll('.w').length === w.textContent.trim().split(/\s+/).length), filed: fc ? fc.el.querySelector('.fc-title').textContent + ' | ' + fc.el.querySelector('.fc-note').textContent : '', want: t.getAttribute('data-filed') + ' | ' + t.getAttribute('data-filed-note'), n: L.children.length, hidden: L.getAttribute('aria-hidden') === 'true' && !!L.closest('[aria-hidden="true"]'), select: getComputedStyle(L).userSelect || getComputedStyle(L).webkitUserSelect };
    });
    ok('the attic\'s cards are built from the page\'s own words, a span a word, identical and in order, the result too', built.lines.length === 9 && JSON.stringify(built.cards) === JSON.stringify(built.lines) && built.spans && built.filed === built.want && errs.length === 0, JSON.stringify(built.cards) + ' ' + built.filed);
    ok('Mia\'s call\'s cards are built from the page\'s own words, a span a word, identical and in order, the pill\'s two lines and the result too', built.callLines.length === 4 && JSON.stringify(built.callCards) === JSON.stringify(built.callLines) && built.small === built.callWant, JSON.stringify(built.callCards) + ' ' + built.small);
    ok('the card layer holds twenty-one cards (the attic\'s six lines, one for his three lines while the photo is marked, the result and the photo; the call\'s four lines, its pill and its result; the office\'s calendar, its four lines and the capsule; never more than eight show, see the attic\'s, the call\'s and the office\'s stages), is hidden from screen readers and cannot be selected', built.n === 21 && built.hidden && built.select === 'none', JSON.stringify({ n: built.n, hidden: built.hidden, select: built.select }));
    // at each of the three rests: two cards (three with the result), and every string's card end lies inside its
    // card's box as the page shows it, at least 4 px above its lower edge (it runs 6 px in under the card)
    const rests = [];
    for (const u of [0.105, 0.265, 0.45, 0.7, 0.95]) {
      rests.push(await page.evaluate(async (u) => {
        const f = window.__inspyxFilm, fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        window.scrollTo(0, f.talkScroll(u)); await fr(); f.settle(); await fr();
        const shown = Object.keys(f._cards.cards).filter((k) => f._cards.cards[k].el.classList.contains('on')).sort();
        const bad = f._talkStrings.filter(([k, x, y]) => { const b = f._cards.cards[k].el.getBoundingClientRect(); return !(x > b.left + 4 && x < b.right - 4 && y > b.top + 4 && y < b.bottom - 4); });
        // (the photo lies behind the cards at rest; his card of three lines shows one of them)
        const ph = f._cards.cards['talk.photo'], ask = f._cards.cards['talk.ask'];
        const z = ph && ph.el.classList.contains('on') ? getComputedStyle(ph.el).zIndex : '-', lines = ask && ask.el.classList.contains('on') ? ask.sets.filter((o) => +(o.txt.style.opacity || 0) > 0).length : '-';
        return { u, shown: shown.join(','), strings: f._talkStrings.length, z, lines, bad: bad.map((s) => s.map((v) => (typeof v === 'number' ? Math.round(v) : v)).join(' ')) };
      }, u));
    }
    ok('at each rest the cards show as page elements (the photo behind them, his card of three lines showing one), and every string runs in under its own card', rests[0].shown === 'talk.pop0,talk.pop1' && rests[1].shown === 'talk.pop2,talk.pop3' && rests[2].shown === 'talk.photo,talk.pop4,talk.pop5' && rests[3].shown === 'talk.ask,talk.photo' && rests[4].shown === 'talk.ask,talk.pop6' && rests.map((r) => r.strings).join() === '2,2,2,1,1' && rests.map((r) => r.z + '/' + r.lines).join() === '-/-,-/-,-1/-,-1/1,-/1' && rests.every((r) => r.bad.length === 0), JSON.stringify(rests));
    await ctx.close();
    // the card ink, read from the page as it shows (12 px inside each card's right edge, half way down, summed over
    // the three channels): his words and the result on paper above 600, Spex's glass under 150, in the dark, under
    // the torch and at the flash's peak
    {
      const { ctx, page } = await open(browser, {});
      const px = async (x, y) => { const b = await page.screenshot({ clip: { x: Math.round(x), y: Math.round(y), width: 1, height: 1 } }); const zlib = require('zlib'); let o = 8, idat = []; while (o < b.length) { const n = b.readUInt32BE(o), t = b.toString('ascii', o + 4, o + 8); if (t === 'IDAT') idat.push(b.slice(o + 8, o + 8 + n)); o += 12 + n; } const raw = zlib.inflateSync(Buffer.concat(idat)); return raw[1] + raw[2] + raw[3]; };
      const ink = [];
      for (const [name, u, force] of [['dark', 0.159, null], ['torch', 0.319, null], ['flash', 0.401, { flash: 1 }]]) {
        const cards = await page.evaluate(async ([u, force]) => {
          const f = window.__inspyxFilm, fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          f._force = force; window.scrollTo(0, f.talkScroll(u)); await fr(); f.settle(); await fr();
          // (the photo is a picture, not ink on paper)
          return Object.keys(f._cards.cards).filter((k) => k !== 'talk.photo' && f._cards.cards[k].el.classList.contains('on')).map((k) => { const c = f._cards.cards[k], b = c.el.getBoundingClientRect(); return [c.el.classList.contains('fc-glass') ? 'glass' : 'paper', b.right - 12, (b.top + b.bottom) / 2]; });
        }, [u, force]);
        const got = [];
        for (const [kind, x, y] of cards) { const v = await px(x, y); got.push(kind + ':' + (kind === 'glass' ? (v < 150 ? 'black' : v) : (v > 600 ? 'white' : v))); }
        ink.push(name + ' ' + got.join(' '));
      }
      await page.evaluate(() => { window.__inspyxFilm._force = null; });
      ok('the attic\'s card ink: paper stays white (above 600) and Spex\'s glass black (under 150) in the dark, under the torch and in the flash', ink.join(' | ') === 'dark paper:white glass:black | torch paper:white glass:black | flash paper:white glass:black', ink.join(' | '));
      await ctx.close();
    }
  }

  // ---- the film's clock, its moments, and when it draws: these checks are in tools/check_film.js (which can also be
  //      run by itself, for a quick round while working on the film)
  await require('./check_film.js')(browser, url, ok);

  // ---- under the film: what an iPhone shows behind Safari's own bar
  {
    // five places of the film (the first screen, the middle of the call, of the office, of the attic and the evening)
    // and the way into the attic where the camera is at the vent's boards (700 px past where the street's camera path
    // hands over to the way in), on a phone and on a small one (where a wheel of the truck lies in those rows during
    // the call, and the sidewalk in the office): each reached by an instant jump and read once the page is there, so
    // each is its own place
    // The clock is held: the camera's breath goes with the film's life time, which a live page has run for as long as
    // its load took, so a live read stood at a breath of its own on every load. At dusk on 375x667 the tablet's lit
    // calendar lies in the rows read, and a breath of a few px moved its lines across the 6 px read there, between
    // 148,112,92 and 124,88,68 or 160,124,92 from load to load. Held, every load reads the same picture.
    const seen = [], errAll = [];
    for (const [w, h] of [[390, 844], [375, 667]]) {
      const { ctx, page, errs } = await open(browser, { w, h, init: HELD });
      for (const stop of ['top', 'call', 'desk', 'way', 'talk', 'last']) {
        seen.push(await page.evaluate(async ([stop, w, h]) => {
          const f = window.__inspyxFilm, fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const y = stop === 'top' ? 0 : stop === 'last' ? f._scn[3].top - f._V + 900 : stop === 'way' ? Math.round(f._ckAt.spex + 700) : f.seqScroll({ call: 1, desk: 2, talk: 3 }[stop], 0.5);
          window.scrollTo({ top: y, behavior: 'instant' });
          for (let i = 0; i < 120 && Math.abs(window.pageYOffset - y) > 1; i++) await fr();
          f.settle(); await f.rest(); f.settle();
          // the film's last rows at its right-hand end, away from the man (forty rows, so that the insulation's humps on
          // the attic floor in the Spex scene average out)
          const c = f._cv, d = c.getContext('2d').getImageData(c.width - 14, c.height - 40, 6, 40).data, film = [0, 0, 0];
          for (let i = 0; i < d.length; i += 4) { film[0] += d[i]; film[1] += d[i + 1]; film[2] += d[i + 2]; }
          const g = (getComputedStyle(document.querySelector('[data-story]')).backgroundColor.match(/[\d.]+/g) || []).map(Number);
          return { stop: w + 'x' + h + ' ' + stop, at: Math.round(window.pageYOffset), want: y, ground: g, film: film.map((v) => Math.round(v / (d.length / 4))) };
        }, [stop, w, h]));
      }
      errAll.push(...errs);
      await ctx.close();
    }
    const far = seen.filter((r) => r.ground.length !== 3 || Math.max(...r.ground.map((v, i) => Math.abs(v - r.film[i]))) > 20);
    // (each place read where it was asked for, and no two the same)
    const places = seen.every((r) => Math.abs(r.at - r.want) <= 1) && new Set(seen.map((r) => r.stop.split(' ')[0] + r.at)).size === seen.length;
    ok('a phone: the page\'s ground under the film takes the colour of the film\'s last rows, scene by scene and on the way into the attic, on 390x844 and 375x667',
      far.length === 0 && places && errAll.length === 0, seen.map((r) => r.stop + ' @' + r.at + ' ' + r.ground.join(',') + ' / ' + r.film.join(',')).join(' ; '));
  }
  {
    // with Safari's bar tucked away, an iPhone shows the body's background under the page: it follows whatever
    // lies at the bottom of the screen
    const { ctx, page, errs } = await open(browser, {});
    const seen = [];
    for (const stop of ['top', 'call', 'talk', 'last', 'sheet', 'wait', 'end']) {
      seen.push(await page.evaluate(async (stop) => {
        const f = window.__inspyxFilm, top = (sel) => document.querySelector(sel).getBoundingClientRect().top + window.pageYOffset;
        const y = stop === 'top' ? 0 : stop === 'last' ? f._scn[3].top - f._V + 900 : stop === 'sheet' ? top('.sheet') + 500 - window.innerHeight : stop === 'wait' ? top('.wait') + 200 - window.innerHeight : stop === 'end' ? document.documentElement.scrollHeight : f.seqScroll({ call: 1, talk: 3 }[stop], 0.5);
        window.scrollTo(0, y); f.settle(); await f.rest();
        const body = getComputedStyle(document.body).backgroundColor, story = getComputedStyle(document.querySelector('[data-story]')).backgroundColor;
        return stop + ':' + (body === story ? 'film' : body === 'rgb(255, 255, 255)' ? 'white' : body === 'rgb(0, 0, 0)' ? 'black' : body);
      }, stop));
    }
    ok('a phone: the body\'s ground follows what lies at the bottom of the screen (the film, the white sheet, the black waitlist, the black footer)', seen.join(' ') === 'top:film call:film talk:film last:film sheet:white wait:black end:black' && errs.length === 0, seen.join(' '));
    await ctx.close();
  }
  for (const [w, h, desktop, want] of [[1440, 900, true, 'rgb(148, 178, 203)'], [768, 1024, false, 'rgb(11, 11, 12)']]) {
    const { ctx, page } = await open(browser, { w, h, desktop });
    await page.evaluate(() => window.scrollTo(0, window.__inspyxFilm.callScroll(0.5)));
    await page.waitForTimeout(300);
    const g = await page.evaluate(() => getComputedStyle(document.querySelector('[data-story]')).backgroundColor + ' / ' + getComputedStyle(document.body).backgroundColor + ' / ' + (document.body.style.backgroundColor || 'unset'));
    ok(w + ' px wide: the story and the body keep the grounds the stylesheet gives them', g === 'rgba(0, 0, 0, 0) / ' + want + ' / unset', g);
    await ctx.close();
  }

  {
    // on a wide screen the body's ground is the sky's blue under the film, and below it follows what lies at the
    // bottom of the window: the white sheet, the black waitlist, the black footer (black since 2026-12-21: the dark footer)
    const { ctx, page, errs } = await open(browser, { w: 1440, h: 900, desktop: true });
    const seen = [];
    for (const stop of ['top', 'talk', 'sheet', 'wait', 'end']) {
      seen.push(await page.evaluate(async (stop) => {
        const f = window.__inspyxFilm, top = (sel) => document.querySelector(sel).getBoundingClientRect().top + window.pageYOffset;
        const y = stop === 'top' ? 0 : stop === 'talk' ? f.talkScroll(0.5) : stop === 'sheet' ? top('.sheet') + 500 - window.innerHeight : stop === 'wait' ? top('.wait') + 200 - window.innerHeight : document.documentElement.scrollHeight;
        window.scrollTo(0, y); f.settle(); await f.rest();
        const body = getComputedStyle(document.body).backgroundColor, html = getComputedStyle(document.documentElement).backgroundColor;
        return stop + ':' + (body === 'rgb(148, 178, 203)' && html === body ? 'sky' : body === 'rgb(255, 255, 255)' ? 'white' : body === 'rgb(0, 0, 0)' ? 'black' : body + '/' + html);
      }, stop));
    }
    ok('a wide screen: the root\'s ground is the sky\'s blue under the film and follows the white sheet, the black waitlist and the black footer below', seen.join(' ') === 'top:sky talk:sky sheet:white wait:black end:black' && errs.length === 0, seen.join(' '));
    await ctx.close();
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

  // The guides list draws its own white ground and stands over the film, on a phone, the tablet's column and a wide
  // screen, wherever the page is (2026-12-21: left clear, it showed the body's ground, which the film turns black for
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
        const f = window.__inspyxFilm, g = document.querySelector('.guides-home');
        const y = stop === 'end' ? document.documentElement.scrollHeight : stop === 'head' ? (() => { const r = g.querySelector('h2').getBoundingClientRect(); return r.top + r.height / 2 + window.pageYOffset - window.innerHeight / 2; })() : g.getBoundingClientRect().bottom + window.pageYOffset - window.innerHeight;
        window.scrollTo(0, y); if (f) { f.settle(); await f.rest(); }
        // 2026-12-23: the heading counts as in view only when the point sampled (its vertical middle) is on screen
        const b = g.querySelector('h2').getBoundingClientRect(), top = document.elementFromPoint(b.left + 4, b.top + b.height / 2);
        return stop + ':' + getComputedStyle(g).backgroundColor + (b.top + b.height / 2 > 0 && b.top + b.height / 2 < window.innerHeight ? (g.contains(top) ? ' on top' : ' under ' + (top ? top.tagName + '.' + top.className : 'nothing')) : '');
      }, stop));
    }
    ok(w + ' x ' + h + ': the guides list has its own white ground, over the film, at its place and at the end of the page, and its words have room', seen.every((s) => /^\w+:rgb\(255, 255, 255\)( on top)?$/.test(s)) && /^head:rgb\(255, 255, 255\) on top$/.test(seen[1]) && room >= Math.min(472, w - 48) && errs.length === 0, seen.join(' | ') + ' | words ' + room + ' px wide');
    await ctx.close();
  }

  // ---- a very tall window (a large monitor, or one turned upright): each sequence still plays out inside its own stretch
  for (const [w, h] of [[1600, 1900], [1200, 2300]]) {
    const { ctx, page, errs } = await open(browser, { w, h, desktop: true });
    const seen = [];
    for (const [n, live] of [[1, '_callLive'], [2, '_deskLive'], [3, '_talkLive']]) {
      seen.push(await page.evaluate(async ([n, live]) => {
        const f = window.__inspyxFilm, s = f._scn.find((x) => x.n === n), sp = f._seqSpan(n, f._V, s.h), out = [];
        // (the moments play on the film's clock, and one waits for the one before it to put its cards away: each place
        // is looked at once the film has come to rest there, for up to 6 s)
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        for (const u of (n === 1 ? [0, 0.6, 1] : [0, 0.5, 1])) { window.scrollTo(0, f.seqScroll(n, u)); await sleep(250); for (let i = 0; i < 60 && f._moving; i++) await sleep(100); out.push(f[live].length); }
        return { n, inside: sp[0] >= 0 && sp[1] <= s.h - 149, long: Math.round(sp[1] - sp[0]), T: Math.round(f._lastT * 100) / 100, shown: out.join('') };
      }, [n, live]));
    }
    // how many pieces show at the start, the middle and the end: the call (nothing, a question with its answer, Mia's last words with the job),
    // the office (nothing, the email and its reply with two lines, the form and its reply with three lines), the conversation (nothing, two lines, his caption line with the card)
    const want = ['022', '045', '022'];
    // (the call's three moments are marks at fixed places of its 1,300 px stretch, 480 to 991 px into it; its middle
    // is looked at in the price's moment, 0.6 of its part; the office's likewise, 715 px on, its middle in its second moment)
    ok(w + ' x ' + h + ': each sequence plays from its start to its end inside its own stretch of page', seen.every((r, i) => r.inside && r.long >= (r.n === 1 ? 550 : r.n === 2 ? 400 : 900) && r.T < r.n + 1 && r.shown === want[i]) && errs.length === 0, JSON.stringify(seen));
    await ctx.close();
  }

  // ---- between the two: a tablet held upright, or a narrow window (up to 959 px wide: the wide layout starts at 960)
  for (const [w, h] of [[768, 1024], [900, 700], [959, 700]]) {
    const { ctx, page, errs } = await open(browser, { w, h });
    const r = await page.evaluate(() => {
      const edge = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return Math.round(b.left) + '-' + Math.round(b.right); };
      return { film: edge('.film'), sheet: edge('.sheet'), wait: edge('.wait'), foot: edge('.foot'), sw: document.documentElement.scrollWidth, pos: getComputedStyle(document.querySelector('.film')).position };
    });
    const col = Math.round((w - 520) / 2) + '-' + Math.round((w + 520) / 2);
    ok('tablet' + (w === 768 ? '' : ' (' + w + ' x ' + h + ')') + ': the film, the report sheet, the waitlist and the footer share one centred column', r.pos === 'fixed' && r.film === col && r.sheet === r.film && r.wait === r.film && r.foot === r.film && r.sw === w && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  await browser.close();
  console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

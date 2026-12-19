// Self-checks for the home page: the form, the calculator, Stripe's return messages, the keyboard,
// tap targets, sideways scroll, motion turned off, and the three scenes with a sequence in them. No sign-up is ever sent: the waitlist call is
// caught here and answered by the test.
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
    ok('structured data parses (Organization, WebSite, MobileApplication)', head.ld === 'Organization,WebSite,MobileApplication', head.ld);
    // Search engines and AI answers learn from this block that Inspyx is an iPhone app, and where to get it:
    // its install link must be the App Store link the page's own button uses. Bing keeps inspyx.com
    // verified only while its msvalidate.01 tag stays on the home page.
    const app = await page.evaluate(() => {
      const ld = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'].find((x) => x['@type'] === 'MobileApplication') || {};
      const store = [...document.querySelectorAll('a[href*="apps.apple.com/"]')].map((a) => a.getAttribute('href'));
      return { install: ld.installUrl, os: ld.operatingSystem, cat: ld.applicationCategory, offers: ld.offers && ld.offers['@type'], store, bing: (document.querySelector('meta[name="msvalidate.01"]') || {}).content || null };
    });
    ok('the app block names the App Store link the page links to, iOS and a business app', !!app.install && app.store.includes(app.install) && /^iOS /.test(app.os || '') && app.cat === 'BusinessApplication' && app.offers === 'AggregateOffer', JSON.stringify(app));
    const founder = await page.evaluate(() => { const o = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'].find((x) => x['@type'] === 'Organization') || {}; return o.founder || null; });
    ok('the Organization block names Moises Avila as founder', !!founder && founder['@type'] === 'Person' && founder.name === 'Moises Avila', JSON.stringify(founder));
    ok('the Bing site-verification tag is on the home page', /^[0-9A-F]{32}$/.test(app.bing || ''), String(app.bing));
    ok('one main heading, and the page says it is in English', head.h1 === 1 && head.lang === 'en');
    const film = await page.evaluate(() => { const c = document.querySelector('canvas[data-film]'); const d = c.getContext('2d').getImageData(Math.floor(c.width / 2), Math.floor(c.height * 0.7), 1, 1).data; return { w: c.width, h: c.height, a: d[3] }; });
    ok('the film is drawing', film.w > 0 && film.a === 255, JSON.stringify(film));
    for (const f of ['favicon.ico', 'assets/favicon-192.png', 'assets/share.jpg', 'assets/favicon.svg', 'assets/favicon-32.png', 'assets/apple-touch-icon.png', 'assets/film-faces.jpg', 'robots.txt', 'llms.txt', 'ecd1d6f9572fff5a8988265dde30ba8d.txt', 'sitemap.xml', 'assets/report-web.webp', 'assets/report-web.jpg', 'assets/report-leak.webp', 'assets/report-leak.jpg', 'assets/report-signature.png']) {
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

  // ---- header button takes you to sign-up
  {
    const { ctx, page } = await open(browser);
    await Promise.all([page.waitForURL('**/signup'), page.click('.bar .btn')]);
    const at = await page.evaluate(() => location.pathname);
    ok('"Get started" in the header opens /signup', at === '/signup', at);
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
    ok('the header: the logo, Sign in and Get started on a phone; Pricing too on a wide screen', JSON.stringify(phone) === JSON.stringify(['Gablewalk, home > /', 'Sign in > /signin', 'Get started > /signup']) && JSON.stringify(wide) === JSON.stringify(['Gablewalk, home > /', 'Pricing > /pricing', 'Sign in > /signin', 'Get started > /signup']), JSON.stringify([phone, wide]));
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
    ok(w + ' px: the header holds the logo, Sign in and Get started, whole, side by side, inside the bar, each at least 44 px', p.map((x) => x.t).join(' | ') === 'Gablewalk, home | Sign in | Get started' && inside && apart && whole && r.sw <= w && r.name === (w >= 390) && errs.length === 0, JSON.stringify(r));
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
    ok('on a wide screen the page keeps its own ground and names no bar colour', off.html === 'rgb(245, 245, 247)' && off.media === false, JSON.stringify(off));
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
    const at = async (js) => { await page.evaluate((js) => window.scrollTo(0, eval(js)), js); await page.waitForTimeout(800); return lid(); };
    const top = await lid();
    const attic = await at('window.__inspyxFilm.talkScroll(0.6)');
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

  // ---- calculator
  {
    const { ctx, page } = await open(browser);
    const val = (k) => page.textContent('[data-v="' + k + '"]');
    // what the page itself carries, before any script has run: the same starting numbers
    const html = await (await page.request.get(url)).text();
    const inPage = (k) => { const m = html.match(new RegExp('data-v="' + k + '"[^>]*>([^<]*)<')); return m ? m[1] : null; };
    ok('calculator starts at 3 inspections, 1 hour, 1 call, $400: 3 hours and $1,600', (await val('insp')) === '3' && (await val('hrs')) === '1' && (await val('calls')) === '1' && (await val('fee')) === '$400' && (await val('hoursWeek')) === '3' && (await val('dollars')) === '$1,600');
    ok('the page carries the same starting numbers before its script runs', ['insp', 'hrs', 'calls', 'fee', 'hoursWeek', 'dollars'].map(inPage).join(' ') === '3 1 1 $400 3 $1,600', ['insp', 'hrs', 'calls', 'fee', 'hoursWeek', 'dollars'].map(inPage).join(' '));
    await page.click('[data-step="insp"][data-d="1"]');
    await page.click('[data-step="hrs"][data-d="1"]');
    ok('more inspections and longer reports: 4 x 1.5 = 6 hours', (await val('insp')) === '4' && (await val('hrs')) === '1.5' && (await val('hoursWeek')) === '6');
    await page.click('[data-step="fee"][data-d="-1"]');
    ok('fee steps by $25: 4 calls a month x $375 = $1,500', (await val('fee')) === '$375' && (await val('dollars')) === '$1,500');
    for (let i = 0; i < 6; i++) await page.click('[data-step="calls"][data-d="-1"]', { force: true }).catch(() => {});
    const minusOff = await page.isDisabled('[data-step="calls"][data-d="-1"]');
    ok('calls stop at 0, the minus button switches off, and the dollars read $0', (await val('calls')) === '0' && minusOff && (await val('dollars')) === '$0');
    for (let i = 0; i < 20; i++) await page.click('[data-step="insp"][data-d="1"]', { force: true }).catch(() => {});
    ok('inspections stop at 20 and the plus button switches off', (await val('insp')) === '20' && (await page.isDisabled('[data-step="insp"][data-d="1"]')));
    // one hour is "1 hour", not "1 hours": 1 inspection x 1 hour
    for (let i = 0; i < 22; i++) await page.click('[data-step="insp"][data-d="-1"]', { force: true }).catch(() => {});
    await page.click('[data-step="hrs"][data-d="-1"]');
    const one = (await val('hoursWeek')) + ' ' + (await page.textContent('.fig-l'));
    await page.click('[data-step="hrs"][data-d="-1"]');
    const half = (await val('hoursWeek')) + ' ' + (await page.textContent('.fig-l'));
    ok('one inspection of one hour reads "1 hour a week", and half an hour "0.5 hours a week"', one === '1 hour a week writing reports' && half === '0.5 hours a week writing reports', one + ' | ' + half);
    await ctx.close();
  }

  // ---- the last section (launch day, 2026-12-11): the waitlist form is gone; the plan buttons and the App Store link stay
  {
    const { ctx, page, calls } = await open(browser);
    const s = await page.evaluate(() => {
      const sec = document.getElementById('waitlist');
      const links = sec ? Array.from(sec.querySelectorAll('a')).map((a) => a.getAttribute('href')) : [];
      return { sec: !!sec, labelled: sec && sec.getAttribute('aria-labelledby'), links: links.join(' '), form: !!document.querySelector('[data-join], [data-joined]'), email: !!document.getElementById('ix-email'),
        text: sec ? sec.textContent.replace(/\s+/g, ' ') : '' };
    });
    ok('the last section keeps its #waitlist anchor and its four plan buttons (including Your own AI), and adds the App Store link', s.sec && s.labelled === 'wait-h' &&
      s.links === '/signup?want=plan /signup?want=both /signup?want=ownai /signup?want=mia https://apps.apple.com/app/id6834978525', s.links);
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
      for (const e of document.querySelectorAll('.site a, .site button, .site input')) {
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

  // ---- the action grid leaves room for the job. Check the actual
  //      projected inspector and wheel positions after the opening move.
  for (const [w,h] of [[320,568],[375,667],[390,844],[430,932],[1280,720]]) {
    const {ctx,page,errs} = await open(browser,{w,h,desktop:w>800,still:true});
    const stage = await page.evaluate(() => {
      const b = (q) => document.querySelector(q).getBoundingClientRect();
      const [a,v,s,m] = ['.hero-actions .btn','[data-watch]','[data-try]','[data-try-mia]'].map(b);
      const f = window.__inspyxFilm;
      const roof = f._pt(1,75,-197)[1], truck = f._pt(f._G.k,86,f._G.yG)[1];
      return {grid:a.right<v.left && s.right<m.left && a.bottom<s.top && v.bottom<m.top,
        clear:f._isWide || (Math.max(s.bottom,m.bottom)<roof && truck<=b('.hint').top),
        roof,truck,sw:document.documentElement.scrollWidth};
    });
    ok(w+' px: the four actions and the inspector have separate space',stage.grid && stage.clear && stage.sw<=w && !errs.length,JSON.stringify(stage));
    await ctx.close();
  }
  for (const still of [false,true]) {
    const {ctx,page,errs} = await open(browser,{still});
    const seek = '[data-cinema] input', play = '[data-toggle]';
    await page.click('[data-watch]');
    await page.waitForFunction(() => document.querySelector('[data-cinema] input').valueAsNumber>0);
    await page.click(play);
    const paused = await page.getAttribute(play,'aria-label');
    await page.locator(seek).focus();
    await page.keyboard.press('End');
    const end = await page.evaluate(() => {
      const cv=document.querySelector('[data-screen]');
      return [document.querySelector('[data-toggle]').getAttribute('aria-label'),
        cv.getContext('2d').getImageData(cv.width/2,cv.height/2,1,1).data[3],
        window.__inspyxFilm._watching];
    });
    await page.click(play);
    const replay = await page.locator(seek).evaluate(el=>el.valueAsNumber<2);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__inspyxFilm._watching);
    const closed = await page.evaluate(() => !document.querySelector('[data-cinema]').open &&
      document.activeElement===document.querySelector('[data-watch]') && window.scrollY===0);
    ok('watch, pause, seek, replay and return to the same spot, reduced motion '+still,
      paused==='Play' && end[0]==='Replay' && end[1]===255 && end[2] && replay && closed && !errs.length,errs.join(' | '));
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
    for (let i = 0; i < 48; i++) {
      await page.keyboard.press(tab);
      const a = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); return { t: (e.getAttribute('aria-label') || e.textContent || e.name || e.id || '').trim().slice(0, 30), o: cs.outlineStyle + ' ' + cs.outlineWidth }; });
      if (!a) break;
      if (seen.length && a.t === seen[0]) break;
      seen.push(a.t);
      if (!/^solid 3px/.test(a.o)) ring = false;
    }
    const want = ['Skip to content', 'Gablewalk, home', 'Pricing', 'Sign in', 'Get started', 'Start your plan', 'Watch film, 45 seconds', 'Try Spex now Talk to the app, ', 'Try Mia now Call our AI recept', 'Fewer inspections a week', 'More inspections a week', 'Fewer hours per report', 'More hours per report', 'Fewer calls to voicemail', 'More calls to voicemail', 'Lower average fee', 'Higher average fee', 'Start your plan', 'Start Gablewalk plan', 'Start plan + Mia', 'Your own AI ($19.99/mo)', 'Get Mia only ($24.95/mo)', 'Download on the App Store', 'Pricing', 'About', 'Support', 'Switch to Gablewalk', 'Inspect by voice', 'AI receptionist', 'AI inspection software', 'Report writing software', 'Comment library', 'Sign in', 'Instagram', 'YouTube', 'Facebook', 'LinkedIn', 'Terms', 'Privacy', 'Cancellation and refunds', 'support@gablewalk.com', '(888) 772-2919'];
    const norm = seen.map((t) => (t === '' ? 'email' : t));
    ok('Tab reaches every control in page order (' + seen.length + ' stops)', JSON.stringify(norm) === JSON.stringify(want), norm.join(' > '));
    ok('each stop shows a focus ring', ring);
    await ctx.close();
  }

  // ---- motion turned off
  {
    const { ctx, page, errs } = await open(browser, { still: true });
    const T = [];
    for (const y of [0, 600, 1200, 5200, 5900, 10000]) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(250);
      T.push(await page.evaluate(() => Math.round(window.__inspyxFilm._lastT * 1000) / 1000));
    }
    ok('motion off: each scene holds still at its start, then at its end', JSON.stringify(T) === JSON.stringify([1, 1, 1.995, 2, 2.995, 3.995]) && errs.length === 0, T.join(', '));
    await ctx.close();
  }

  // ---- the wide layout
  {
    const { ctx, page, errs } = await open(browser, { w: 1440, h: 900, desktop: true });
    const r = await page.evaluate(() => { const f = document.querySelector('.film').getBoundingClientRect(); const t = document.querySelector('.hero h1').getBoundingClientRect(); return { pos: getComputedStyle(document.querySelector('.film')).position, fx: Math.round(f.left), fw: Math.round(f.width), fh: Math.round(f.height), tr: Math.round(t.right), sw: document.documentElement.scrollWidth }; });
    ok('wide screen: the film plays in its own window, to the right of the words', r.pos === 'sticky' && r.tr < r.fx && r.sw === 1440 && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  // ---- the phone call in Mia's scene
  const Q1 = 'How much for 2,000 sq ft?', A1 = 'That’s $425.';
  const Q2 = 'Tomorrow morning?', A2 = 'You’re booked for 9 AM.';
  const CALL_AT = [0.09, 0.2, 0.33, 0.47, 0.62, 0.77, 1];
  const callAt = async (page, u) => { await page.evaluate((v) => window.scrollTo(0, window.__inspyxFilm.callScroll(v)), u); await page.waitForTimeout(250); return page.evaluate(() => window.__inspyxFilm._callLive.join(' | ')); };
  {
    const { ctx, page, errs } = await open(browser, {});
    const w = await page.evaluate(() => { const f = window.__inspyxFilm, c = f._call; return { say: c.say.map((l) => l.who + ' / ' + l.label + ': ' + l.text), small: [c.ring, c.answered, c.booked[0], c.booked[1]].join(' / '), next: f._desk.rows[0].when + ' / ' + f._desk.rows[0].from, text: document.querySelector('[data-call]').textContent.replace(/\s+/g, ' ').trim() }; });
    ok('Mia\'s scene: two questions, two answers and the small cards, read from the page\'s own words',
      w.say.length === 4 && w.say[0] === 'call / Caller: How much for a 2,000-square-foot house?' && w.say[1] === 'mia / Mia: A house that size is $425.'
      && w.say[2] === 'call / Caller: Can you come tomorrow morning?' && w.say[3] === 'mia / Mia: Yes. You\'re booked for 9:00 AM.'
      && w.small === 'Incoming call / Mia answered / Tomorrow, 9:00 AM / Booked on your calendar', w.say.join(' | ') + ' || ' + w.small);
    ok('the job Mia books is the first line of the calendar in the next scene, marked Phone', w.next === 'Tomorrow, 9:00 AM / Phone' && w.small.includes(' / Tomorrow, 9:00 AM / '), w.next);
    ok('the same call is in the page as text, for people who can\'t see the film', /your phone rings while you are on the roof, and Mia answers it\. The caller: How much for a 2,000-square-foot house\? Mia: A house that size is \$425\./.test(w.text) && /Booked on your calendar: tomorrow at 9:00 AM\./.test(w.text), w.text.slice(0, 120));
    const seen = [];
    for (const u of CALL_AT) seen.push(await callAt(page, u));
    ok('scrolling: the phone rings, Mia answers, the caller asks the price and Mia gives it', seen[0] === 'Incoming call' && seen[1] === 'Mia answered' && seen[2] === Q1 && seen[3] === Q1 + ' | ' + A1 && errs.length === 0, seen.slice(0, 4).join(' || '));
    ok('then the caller asks for tomorrow morning, and Mia books it', seen[4] === Q2 && seen[5] === Q2 + ' | ' + A2, seen.slice(4, 6).join(' || '));
    ok('the booking replaces the conversation', seen[6] === 'Tomorrow, 9:00 AM', seen[6]);
    const T = await page.evaluate(() => { const f = window.__inspyxFilm; return [Math.round(f._lastT * 1000) / 1000, f._callU, f._deskU]; });
    ok('the film\'s clock waits through the call, and runs on afterwards', T[1] === 1 && T[0] > 1.6 && T[0] < 2 && T[2] === 0, T.join(', '));
    // Measure settled captions over both extremes without changing the running film.
    const tint = await page.evaluate(() => {
      const cv = document.createElement('canvas');
      cv.width = 400; cv.height = 100;
      const f = new window.__inspyxFilm.constructor(cv), g = cv.getContext('2d');
      f._dpr = 1;
      function sample(background, solid, x=330) {
        f._solidCaptions = { matches: solid };
        g.fillStyle = background; g.fillRect(0, 0, 400, 100);
        f._shade(g, 65, 20, 270, 60, 1, 1);
        // Sample under the text, in the feathered edge and beyond it.
        return Array.from(g.getImageData(x, 50, 1, 1).data).slice(0, 3);
      }
      const light = sample('#fff', false), dark = sample('#000', false);
      function luminance(rgb) {
        const linear=rgb.map((v) => v/255).map((v) => v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
        return .2126*linear[0]+.7152*linear[1]+.0722*linear[2]+.05;
      }
      const inks = [[255,255,255], [172,255,230], [194,232,255], [255,240,206]];
      const contrast = Math.min(...inks.map(rgb => luminance(rgb)/luminance(light)));
      return { light, dark, contrast, edge:sample('#fff',false,44), outside:sample('#fff',false,3),
        solid:[sample('#fff',true),sample('#000',true)] };
    });
    ok('light and dark scenery both show through the caption', tint.light.every((v, i) => v > tint.dark[i] + 45), JSON.stringify(tint));
    ok('white and accent lettering stay legible on the brightest scenery', tint.contrast >= 4.5, JSON.stringify(tint));
    ok('the shade fades back into the unmodified scene', tint.outside.every((v,i) => v===255 && v>tint.edge[i] && tint.edge[i]>tint.light[i]), JSON.stringify(tint));
    ok('the reduced transparency option blocks the scenery', tint.solid[0].every((v, i) => v === tint.solid[1][i] && v < 70), JSON.stringify(tint));
    await ctx.close();
  }
  // at every size, through the whole call: the cards stay on the screen, below the page's own card and the
  // eave he kneels on, and clear of the phone on the dash
  for (const [w, h, desktop, roomy] of [[390, 844, false, true], [390, 664, false, true], [375, 667, false, true], [360, 640, false, true], [430, 932, false, true], [320, 568, false, true], [768, 1024, false, true], [1440, 900, true, true], [1280, 620, true, true]]) {
    const { ctx, page, errs } = await open(browser, { w, h, desktop });
    const bad = [];
    let count = '';
    for (const u of CALL_AT) {
      await callAt(page, u);
      const r = await page.evaluate(() => {
        const f = window.__inspyxFilm, G = f._G, k = f._cam.z * G.k;
        const phone = f._pt(G.k, G.xF + 106, G.yG - 69), eave = f._pt(1, 0, -139)[1];
        return { boxes: f._callBoxes, W: f._W, H: f._Hh, top: Math.max(f._tops[1] + 13, eave + 7), phoneTop: phone[1] - 4.8 * k, phoneBottom: phone[1] + 4.8 * k, roomy: f._callRoomy, s: f._sB };
      });
      count += r.boxes.length;
      if (r.roomy !== roomy) bad.push(u + ': roomy ' + r.roomy);
      if (r.phoneBottom > r.H - 4) bad.push(u + ': the phone on the dash is off the screen');
      if (r.s < 0.78) bad.push(u + ': the cards are drawn too small, ' + r.s.toFixed(2));
      for (const b of r.boxes) {
        if (b[1] < 11.5 || b[1] + b[3] > r.W - 11.5) bad.push(u + ': ' + b[0] + ' runs off the side');
        if (b[2] < r.top - 0.5) bad.push(u + ': ' + b[0] + ' sits too high');
        if (b[2] + b[4] > r.phoneTop + 0.5) bad.push(u + ': ' + b[0] + ' covers the phone on the dash');
      }
    }
    ok(w + ' x ' + h + ': through the whole call the cards keep to their place' + (roomy ? ', a question over its answer' : ', one at a time'), bad.length === 0 && count === (roomy ? '1112121' : '1111111') && errs.length === 0, bad.join(' ; ') + ' cards: ' + count);
    await ctx.close();
  }
  {
    // a phone with its browser bars showing: the truck sits lower, so the cards keep their full size
    const { ctx, page } = await open(browser, { w: 390, h: 664 });
    await callAt(page, 0.47);
    const r = await page.evaluate(() => { const f = window.__inspyxFilm, G = f._G; return { s: f._sB, ground: f._pt(G.k, 0, G.yG)[1], H: f._Hh }; });
    ok('a phone with its bars showing: the cards keep their full size, and the truck still stands on the screen', r.s > 0.95 && r.ground < r.H, JSON.stringify(r));
    await ctx.close();
  }
  {
    const { ctx, page, errs } = await open(browser, { still: true });
    const seen = [];
    for (const u of [0.05, 0.5, 0.95]) {
      await page.evaluate((v) => window.scrollTo(0, window.__inspyxFilm.callScroll(v)), u);
      await page.waitForTimeout(250);
      seen.push(await page.evaluate(() => window.__inspyxFilm._callU + ':' + window.__inspyxFilm._callLive.length));
    }
    ok('motion off: the call is a row of stills, one piece at a time', JSON.stringify(seen) === JSON.stringify(['0.09:1', '0.47:2', '1:1']) && errs.length === 0, seen.join(', '));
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
    const at = async (u) => { await page.evaluate((v) => window.scrollTo(0, window.__inspyxFilm.deskScroll(v)), u); await page.waitForTimeout(250); return page.evaluate(() => window.__inspyxFilm._deskLive.join(' | ')); };
    const a = await at(0.12), b = await at(0.27), c = await at(0.42), d = await at(0.6), reply = await at(0.72), e = await at(1);
    const Q1 = '412 Palm Ave this Friday?', R1 = 'Friday at 2 PM · $425';
    const Q2 = 'Pre-listing next week?', R2 = 'Monday at 10 AM · $375';
    ok('the email and reply appear before the calendar', a === Q1 && b === Q1 + ' | ' + R1 && errs.length === 0, [a, b].join(' || '));
    ok('the calendar gives way to the website request and reply', c === 'Tomorrow, 9:00 AM | Friday, 2:00 PM' && d === Q2 && reply === Q2 + ' | ' + R2, [c, d, reply].join(' || '));
    ok('it ends with three jobs on the calendar alone', e === 'Tomorrow, 9:00 AM | Friday, 2:00 PM | Monday, 10:00 AM', e);
    const T = await page.evaluate(() => { const f = window.__inspyxFilm; return [Math.round(f._lastT * 1000) / 1000, f._deskU, f._talkU]; });
    ok('the film\'s clock waits while the requests come in, and runs on afterwards', T[1] === 1 && T[0] > 2.65 && T[0] < 3 && T[2] === 0, T.join(', '));
    await ctx.close();
  }
  {
    // On shorter phones the reply takes the place of the request.
    const { ctx, page, errs } = await open(browser, { w: 320, h: 568 });
    const at = async (u) => { await page.evaluate((v) => window.scrollTo(0, window.__inspyxFilm.deskScroll(v)), u); await page.waitForTimeout(250); return page.evaluate(() => window.__inspyxFilm._deskLive.length + ':' + window.__inspyxFilm._deskLive[0].slice(0, 6)); };
    const seen = [await at(0.12), await at(0.27), await at(1)];
    ok('a shorter phone: one speaker at a time, then the calendar', JSON.stringify(seen) === JSON.stringify(['1:412 Pa', '1:Friday', '3:Tomorr']) && errs.length === 0, seen.join(', '));
    await ctx.close();
  }
  {
    // a small phone: once a job is booked, the calendar moves up and shows every line
    const { ctx, page, errs } = await open(browser, { w: 320, h: 568 });
    await page.evaluate(() => window.scrollTo(0, window.__inspyxFilm.deskScroll(1)));
    await page.waitForTimeout(250);
    const live = await page.evaluate(() => window.__inspyxFilm._deskLive.join(' | '));
    ok('a small phone: it ends on the calendar alone, with all three jobs', live === 'Tomorrow, 9:00 AM | Friday, 2:00 PM | Monday, 10:00 AM' && errs.length === 0, live);
    await ctx.close();
  }
  {
    const { ctx, page, errs } = await open(browser, { still: true });
    const seen = [];
    for (const u of [0.05, 0.5, 0.95]) {
      await page.evaluate((v) => window.scrollTo(0, window.__inspyxFilm.deskScroll(v)), u);
      await page.waitForTimeout(250);
      seen.push(await page.evaluate(() => window.__inspyxFilm._deskU + ':' + window.__inspyxFilm._deskLive.length));
    }
    ok('motion off: the requests are a row of stills, one piece at a time', JSON.stringify(seen) === JSON.stringify(['0.12:1', '0.6:1', '1:3']) && errs.length === 0, seen.join(', '));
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
    ok('the report section shows three pictures that load: the web report on a phone, the photo of a finding, the inspector\'s signature', r.imgs.length === 3 && /^report-web\./.test(r.imgs[0].src) && r.imgs[0].nw === 600 && /^report-leak\./.test(r.imgs[1].src) && r.imgs[1].nw === 480 && /^report-signature\.png$/.test(r.imgs[2].src) && r.imgs[2].nw === 560 && errs.length === 0, r.imgs.map((i) => i.src + ' ' + i.nw).join(', ') + (errs.length ? ' | ' + errs.join(' | ') : ''));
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
      const { ctx, page } = await open(browser, { w: 860, h: 700, desktop: true });
      await bring(page, 40); await page.waitForTimeout(900);
      const n = await page.evaluate(() => { const b = (q) => document.querySelector(q).getBoundingClientRect(); const s = b('[data-shot]'); return { l: Math.round(s.left), r: Math.round(s.right), sign: Math.round(b('.fl-sign').left), clip: Math.round(b('.fl-clip').right), sw: document.documentElement.scrollWidth }; });
      ok('on the narrowest desk screen (860 px) the side cards are whole: neither stands out past the stage, which cuts off what does', n.sign >= n.l && n.clip <= n.r && n.sw <= 860, JSON.stringify(n));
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
    const w = await page.evaluate(() => { const f = window.__inspyxFilm; return { say: f._say.map((l) => l.label + ': ' + l.text), filed: f._filed, text: document.querySelector('[data-talk]').textContent.replace(/\s+/g, ' ').trim() }; });
    ok('the Spex scene: six lines of conversation and the "filed" card, read from the page\'s own words', w.say.length === 6 && w.say[0] === 'You: Spex, open the camera.' && w.say[1] === 'Spex: Camera open.' && w.say[4] === 'You: Take it.' && w.say[5] === 'Spex: Got it.' && w.filed && w.filed[0] === 'Filed under Attic', w.say.join(' | '));
    ok('the same conversation is in the page as text, for people who can\'t see the film', /You: Spex, open the camera\. Spex: Camera open\./.test(w.text) && /Filed under Attic\./.test(w.text), w.text.slice(0, 110));
    const at = async (u) => { await page.evaluate((v) => window.scrollTo(0, window.__inspyxFilm.talkScroll(v)), u); await page.waitForTimeout(250); return page.evaluate(() => window.__inspyxFilm._talkLive.join(' | ')); };
    const a = await at(0.12), b = await at(0.27), c = await at(0.6), photo = await at(0.84), d = await at(1);
    ok('scrolling: he speaks, then Spex answers, each time', a === 'Spex, open the camera.' && b === a + ' | Camera open.' && c === 'Flash and light on. Zoom to 4×. | Ready at 4×.' && photo === 'Take it. | Got it.' && errs.length === 0, [a, b, c, photo].join(' || '));
    ok('the filed photo replaces the conversation', d === 'Filed under Attic', d);
    const T = await page.evaluate(() => { const f = window.__inspyxFilm; return [Math.round(f._lastT * 1000) / 1000, f._talkU]; });
    ok('the film\'s clock waits while they talk, and runs on afterwards', T[1] === 1 && T[0] > 3.56 && T[0] < 4, T.join(', '));
    // the attic is dark until Spex's light; the light opens a patch of it; the flash lights all of it for an instant.
    // Brightness is read from the film itself: just above the stain, where the light falls, and at the film's
    // lower left corner, on the floor away from the light.
    const lum = async (u) => {
      await page.evaluate((v) => window.scrollTo(0, window.__inspyxFilm.talkScroll(v)), u); await page.waitForTimeout(250);
      return page.evaluate(() => {
        const f = window.__inspyxFilm, cv = f._cv, g = cv.getContext('2d'), k = cv.width / window.innerWidth, p = f._atticSpot;
        const mean = (x, y, w, h) => { const d = g.getImageData(Math.round(x * k), Math.round(y * k), Math.round(w * k), Math.round(h * k)).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; return Math.round(s / (d.length / 4)); };
        return { spot: mean(p[0] - 12, p[1] - 58, 24, 20), away: mean(8, cv.height / k - 40, 24, 24) };
      });
    };
    const dark = await lum(0.3), lit = await lum(0.6), fl = await lum(0.755);
    ok('the attic is dark before the light comes on, where the light will fall and away from it', dark.spot < 50 && dark.away < 50, JSON.stringify(dark));
    ok('Spex\'s light opens a patch of the attic: bright where it falls, half-dark away from it', lit.spot > dark.spot + 60 && lit.spot > lit.away + 40 && lit.away < 90, JSON.stringify(lit));
    ok('the flash lights the whole attic for an instant', fl.away > lit.away + 60 && fl.spot > lit.spot, JSON.stringify(fl));
    await ctx.close();
  }
  {
    const { ctx, page, errs } = await open(browser, { still: true });
    const seen = [];
    for (const u of [0.05, 0.5, 0.95]) {
      await page.evaluate((v) => window.scrollTo(0, window.__inspyxFilm.talkScroll(v)), u);
      await page.waitForTimeout(250);
      seen.push(await page.evaluate(() => window.__inspyxFilm._talkU + ':' + window.__inspyxFilm._talkLive.length));
    }
    ok('motion off: the conversation is a row of stills, one line at a time', JSON.stringify(seen) === JSON.stringify(['0.12:1', '0.6:2', '1:1']) && errs.length === 0, seen.join(', '));
    await ctx.close();
  }

  // ---- under the film: what an iPhone shows behind Safari's own bar
  {
    const { ctx, page, errs } = await open(browser, {});
    const seen = [];
    for (const stop of ['top', 'call', 'desk', 'talk', 'last']) {
      seen.push(await page.evaluate(async (stop) => {
        const f = window.__inspyxFilm;
        const y = stop === 'top' ? 0 : stop === 'last' ? f._scn[3].top - f._V + 1250 : f.seqScroll({ call: 1, desk: 2, talk: 3 }[stop], 0.5);
        window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 300));
        // the film's last rows at its right-hand end, away from the truck and the man (forty rows, so that the
        // insulation's humps on the attic floor in the Spex scene average out)
        const c = f._cv, d = c.getContext('2d').getImageData(c.width - 14, c.height - 40, 6, 40).data, film = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) { film[0] += d[i]; film[1] += d[i + 1]; film[2] += d[i + 2]; }
        const g = (getComputedStyle(document.querySelector('[data-story]')).backgroundColor.match(/[\d.]+/g) || []).map(Number);
        return { stop, ground: g, film: film.map((v) => Math.round(v / (d.length / 4))) };
      }, stop));
    }
    const far = seen.filter((r) => r.ground.length !== 3 || Math.max(...r.ground.map((v, i) => Math.abs(v - r.film[i]))) > 20);
    ok('a phone: the page\'s ground under the film takes the colour of the film\'s last rows, scene by scene', far.length === 0 && errs.length === 0, seen.map((r) => r.stop + ' ' + r.ground.join(',') + ' / ' + r.film.join(',')).join(' ; '));
    await ctx.close();
  }
  {
    // with Safari's bar tucked away, an iPhone shows the body's background under the page: it follows whatever
    // lies at the bottom of the screen
    const { ctx, page, errs } = await open(browser, {});
    const seen = [];
    for (const stop of ['top', 'call', 'talk', 'last', 'sheet', 'wait', 'end']) {
      seen.push(await page.evaluate(async (stop) => {
        const f = window.__inspyxFilm, top = (sel) => document.querySelector(sel).getBoundingClientRect().top + window.pageYOffset;
        const y = stop === 'top' ? 0 : stop === 'last' ? f._scn[3].top - f._V + 1250 : stop === 'sheet' ? top('.sheet') + 500 - window.innerHeight : stop === 'wait' ? top('.wait') + 200 - window.innerHeight : stop === 'end' ? document.documentElement.scrollHeight : f.seqScroll({ call: 1, talk: 3 }[stop], 0.5);
        window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 300));
        const body = getComputedStyle(document.body).backgroundColor, story = getComputedStyle(document.querySelector('[data-story]')).backgroundColor;
        return stop + ':' + (body === story ? 'film' : body === 'rgb(255, 255, 255)' ? 'white' : body === 'rgb(0, 0, 0)' ? 'black' : body);
      }, stop));
    }
    ok('a phone: the body\'s ground follows what lies at the bottom of the screen (the film, the white sheet, the black waitlist, the white footer)', seen.join(' ') === 'top:film call:film talk:film last:film sheet:white wait:black end:white' && errs.length === 0, seen.join(' '));
    await ctx.close();
  }
  for (const [w, h, desktop, want] of [[1440, 900, true, 'rgb(245, 245, 247)'], [768, 1024, false, 'rgb(11, 11, 12)']]) {
    const { ctx, page } = await open(browser, { w, h, desktop });
    await page.evaluate(() => window.scrollTo(0, window.__inspyxFilm.callScroll(0.5)));
    await page.waitForTimeout(300);
    const g = await page.evaluate(() => getComputedStyle(document.querySelector('[data-story]')).backgroundColor + ' / ' + getComputedStyle(document.body).backgroundColor + ' / ' + (document.body.style.backgroundColor || 'unset'));
    ok(w + ' px wide: the story and the body keep the grounds the stylesheet gives them', g === 'rgba(0, 0, 0, 0) / ' + want + ' / unset', g);
    await ctx.close();
  }

  // ---- a very tall window (a large monitor, or one turned upright): each sequence still plays out inside its own stretch
  for (const [w, h] of [[1600, 1900], [1200, 2300]]) {
    const { ctx, page, errs } = await open(browser, { w, h, desktop: true });
    const seen = [];
    for (const [n, live] of [[1, '_callLive'], [2, '_deskLive'], [3, '_talkLive']]) {
      seen.push(await page.evaluate(async ([n, live]) => {
        const f = window.__inspyxFilm, s = f._scn.find((x) => x.n === n), sp = f._seqSpan(n, f._V, s.h), out = [];
        for (const u of [0, n === 2 ? 0.42 : 0.5, 1]) { window.scrollTo(0, f.seqScroll(n, u)); await new Promise((r) => setTimeout(r, 250)); out.push(f[live].length); }
        return { n, inside: sp[0] >= 0 && sp[1] <= s.h - 149, long: Math.round(sp[1] - sp[0]), T: Math.round(f._lastT * 100) / 100, shown: out.join('') };
      }, [n, live]));
    }
    // Each scene opens on the illustration. Confirmations replace the dialogue.
    // The calendar shows two jobs between requests, then three at the end.
    const want = ['021', '023', '021'];
    ok(w + ' x ' + h + ': each sequence plays from its start to its end inside its own stretch of page', seen.every((r, i) => r.inside && r.long >= 2100 && r.T < r.n + 1 && r.shown === want[i]) && errs.length === 0, JSON.stringify(seen));
    await ctx.close();
  }

  // ---- scroll pacing: every animated caption beat keeps comfortable scroll runway on phone and desktop
  for (const [w, h, desktop] of [[390, 844, false], [1440, 900, true]]) {
    const { ctx, page, errs } = await open(browser, { w, h, desktop });
    const spans = await page.evaluate(() => {
      const f = window.__inspyxFilm;
      return [[1, 7], [2, 6], [3, 7]].map(([n, beats]) => {
        const s = f._scn.find((x) => x.n === n), sp = f._seqSpan(n, f._V, s.h), span = Math.round(sp[1] - sp[0]);
        return { n, span, perBeat: Math.round(span / beats) };
      });
    });
    ok(w + ' x ' + h + ': each animated sequence gives at least 420 px per beat of scroll room', spans.every((r) => r.perBeat >= 420) && errs.length === 0, JSON.stringify(spans));
    await ctx.close();
  }

  // ---- between the two: a tablet held upright, or a narrow window
  {
    const { ctx, page, errs } = await open(browser, { w: 768, h: 1024 });
    const r = await page.evaluate(() => {
      const edge = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return Math.round(b.left) + '-' + Math.round(b.right); };
      return { film: edge('.film'), sheet: edge('.sheet'), wait: edge('.wait'), foot: edge('.foot'), sw: document.documentElement.scrollWidth, pos: getComputedStyle(document.querySelector('.film')).position };
    });
    ok('tablet: the film, the report sheet, the waitlist and the footer share one centred column', r.pos === 'fixed' && r.film === '124-644' && r.sheet === r.film && r.wait === r.film && r.foot === r.film && r.sw === 768 && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  await browser.close();
  console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

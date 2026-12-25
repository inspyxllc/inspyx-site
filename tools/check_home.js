// Self-checks for the home page: the form, Stripe's return messages, the keyboard,
// tap targets, sideways scroll, motion turned off and the pieces that were taken off the page. No sign-up is ever sent: the waitlist
// call is caught here and answered by the test. The page's videos have their own checks, tools/check_home-rows.js.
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
      return { install: ld.installUrl, os: ld.operatingSystem, cat: ld.applicationCategory, store, bing: (document.querySelector('meta[name="msvalidate.01"]') || {}).content || null };
    });
    ok('the app block names the App Store link the page links to, iOS and a business app', !!app.install && app.store.includes(app.install) && /^iOS /.test(app.os || '') && app.cat === 'BusinessApplication', JSON.stringify(app));
    const founder = await page.evaluate(() => { const o = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'].find((x) => x['@type'] === 'Organization') || {}; return o.founder || null; });
    ok('the Organization block names Moises Avila as founder', !!founder && founder['@type'] === 'Person' && founder.name === 'Moises Avila', JSON.stringify(founder));
    ok('the Bing site-verification tag is on the home page', /^[0-9A-F]{32}$/.test(app.bing || ''), String(app.bing));
    ok('one main heading, and the page says it is in English', head.h1 === 1 && head.lang === 'en');
    for (const f of ['favicon.ico', 'assets/favicon-192.png', 'assets/share.jpg', 'assets/favicon.svg', 'assets/favicon-32.png', 'assets/apple-touch-icon.png', 'robots.txt', 'llms.txt', 'ecd1d6f9572fff5a8988265dde30ba8d.txt', 'sitemap.xml']) {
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

  // ---- the savings calculator is gone from the page
  {
    const { ctx, page } = await open(browser);
    const n = await page.evaluate(() => document.querySelectorAll('[data-calc], .calc').length);
    ok('the page has no savings calculator', n === 0, String(n));
    await ctx.close();
  }

  // ---- the last section (launch day, 2026-12-11): the waitlist form is gone; the plan buttons, plan links, and App Store link stay
  {
    const { ctx, page, calls } = await open(browser);
    const s = await page.evaluate(() => {
      const sec = document.getElementById('waitlist');
      const links = sec ? Array.from(sec.querySelectorAll('a')).map((a) => a.getAttribute('href')) : [];
      return { sec: !!sec, labelled: sec && sec.getAttribute('aria-labelledby'), links: links.join(' '), form: !!document.querySelector('[data-join], [data-joined]'), email: !!document.getElementById('ix-email'),
        text: sec ? sec.textContent.replace(/\s+/g, ' ') : '' };
    });
    ok('the last section keeps its #waitlist anchor, its two plan buttons, the pricing link and two plan links, and the App Store link', s.sec && s.labelled === 'wait-h' &&
      s.links === '/signup?want=plan /signup?want=both /pricing /signup?want=ownai /signup?want=mia https://apps.apple.com/app/id6834978525', s.links);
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
    const want = ['Skip to content', 'Gablewalk, home', 'Pricing', 'Sign in', 'Start your plan', 'Start your plan', 'Try Spex now Talk to the app, ', 'Try Mia now Call our AI recept', 'Call Mia', 'Meet the Booker', 'See a finished report', 'You', 'Play the video', 'Hear Mia', 'Play the video', 'Play the video', 'Hear Spex', 'Play the video', 'See a sample report', 'Best for solo inspectors', 'Spectora alternative', 'Best AI home inspection softwa', 'AI answering service', 'Voice-to-report', 'iPhone app', 'Cost guide', 'Florida', 'Texas', 'California', 'Home inspection software by st', 'Start Gablewalk plan', 'Start plan + Mia', 'See pricing', 'Bring your own AI', 'Get Mia only', 'Download on the App Store', 'Gablewalk, home', 'Instagram', 'YouTube', 'Facebook', 'LinkedIn', 'X', 'Threads', 'Pricing', 'Switch to Gablewalk', 'Inspect by voice', 'AI receptionist', 'AI inspection software', 'Report writing software', 'Comment library', 'About', 'Support', 'Sign in', 'support@gablewalk.com', '(888) 772-2919', 'Terms', 'Privacy', 'Cancellation and refunds'];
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

  // ---- taken off the page on the owner's word (2026-12-25): the product shot, the price list, the one-paragraph
  // definition, the "Featured on" badges and the videos' status tags; then "Inside the app" and the finished report's row,
  // replaced by the agents and who-it-is-for sections
  {
    const { ctx, page } = await open(browser);
    const left = await page.evaluate(() => ['[data-shot]', '.plans', '.def', '.sf-feat', '.nr .tag', '.tour', '#report-h'].filter((q) => document.querySelector(q)));
    ok('no product shot, price list, definition paragraph, "Featured on", status tag, "Inside the app" or finished-report row is on the page', left.length === 0, left.join(', '));
    await ctx.close();
  }

  // For agents and their clients, and who Gablewalk is for (2026-12-25, Ro)
  for (const [w, h] of [[390, 844], [820, 1180], [1440, 900]]) {
    const { ctx, page, errs } = await open(browser, { w, h, desktop: w >= 960 });
    const pics = page.locator('.agents .ag-in img');
    for (let i = 0; i < await pics.count(); i++) {
      await pics.nth(i).scrollIntoViewIfNeeded();
      await pics.nth(i).evaluate((e) => e.decode().catch(() => {}));
    }
    const r = await page.evaluate(() => ({ sections: ['.agents', '.who'].filter((q) => { const e = document.querySelector(q); return e && e.getBoundingClientRect().height > 0; }).length,
      loaded: [...document.querySelectorAll('.agents .ag-in img')].filter((i) => i.complete && i.naturalWidth > 0).length,
      to: (document.querySelector('.agents .ag-go a') || { getAttribute: () => null }).getAttribute('href'), sw: document.documentElement.scrollWidth }));
    const stop = await page.evaluate(() => { const e = document.querySelector('.ag-tiles'); return [e.getAttribute('tabindex'), e.getAttribute('aria-label')]; });
    ok(w + ' x ' + h + (w < 960 ? ': the tile row, which scrolls, is a named Tab stop' : ': the tile row, which does not scroll, is no extra Tab stop'), JSON.stringify(stop) === JSON.stringify(w < 960 ? ['0', 'What agents get in the report'] : [null, null]), JSON.stringify(stop));
    ok(w + ' x ' + h + ': the agents and who-it-is-for sections are on the page, the three pictures load, the sample button goes to /sample, nothing scrolls sideways', r.sections === 2 && r.loaded === 3 && r.to === '/sample' && r.sw === w && errs.length === 0, JSON.stringify(r) + ' ' + errs.join(' | '));
    // on phones and tablets the three tiles are one row to swipe: the third can be brought into view, the page stays put
    if (w < 960) {
      const row = page.locator('.ag-tiles');
      await row.scrollIntoViewIfNeeded();
      await row.evaluate((e) => e.scrollTo({ left: 0, behavior: 'instant' }));   // (loading the pictures above swiped it)
      await page.waitForTimeout(300);
      const s = await row.evaluate(async (e) => {
        const third = e.children[2], seen = () => { const a = third.getBoundingClientRect(); return a.left >= -1 && a.right <= document.documentElement.clientWidth + 1; };
        const before = seen();
        e.scrollTo({ left: e.scrollWidth, behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 300));
        return { wider: e.scrollWidth > e.clientWidth, before, after: seen(), moved: Math.round(e.scrollLeft), x: window.scrollX, sw: document.documentElement.scrollWidth };
      });
      ok(w + ' x ' + h + ': the tile row scrolls sideways to show the third tile, and the page itself does not', s.wider && !s.before && s.after && s.moved > 0 && s.x === 0 && s.sw === w, JSON.stringify(s));
      // and the keyboard: Tab stops on the row, with a focus ring, and the arrow keys move it
      if (engine.name() === 'chromium') {
        await row.evaluate((e) => e.scrollTo({ left: 0, behavior: 'instant' }));
        await page.locator('#agents-h').focus();
        await page.keyboard.press('Tab');
        const at = await page.evaluate(() => ({ on: document.activeElement.classList.contains('ag-tiles'), o: getComputedStyle(document.activeElement).outlineStyle }));
        for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(350); }
        const left = await row.evaluate((e) => Math.round(e.scrollLeft));
        ok(w + ' x ' + h + ': the keyboard reaches the tile row, sees it, and scrolls it', at.on && at.o !== 'none' && left > 0, JSON.stringify(at) + ' scrolled ' + left);
      }
    }
    await ctx.close();
  }

  // The closing sections (2026-12-21, his "Build them"): touch rows of at least 44 px, no footer close on the home
  // page, and the plan buttons stand in one centred column.
  for (const [w, h] of [[390, 844], [820, 1180]]) {
    const { ctx, page, errs } = await open(browser, { w, h });
    const r = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('.guides-home a, .wait-more a'));
      const short = links.filter((a) => a.getBoundingClientRect().height < 44).map((a) => a.textContent.trim().slice(0, 24) + ' ' + Math.round(a.getBoundingClientRect().height));
      return { n: links.length, short, cta: document.querySelectorAll('footer.sf .sf-cta').length };
    });
    ok(w + ' x ' + h + ': every guides and "See pricing / own AI / Mia only" link is at least 44 px tall, and the footer has no close block', r.n >= 13 && r.short.length === 0 && r.cta === 0 && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }
  {
    const { ctx, page, errs } = await open(browser, { w: 1440, h: 900, desktop: true });
    const r = await page.evaluate(() => ['.wait h2', '.wait-side', '.wait-more a:nth-child(2)'].map((q) => { const b = document.querySelector(q).getBoundingClientRect(); return Math.round(b.left + b.width / 2 - document.documentElement.clientWidth / 2); }));
    ok('a wide screen: the closing heading, buttons and links stand in one centred column', Math.abs(r[0]) <= 1 && Math.abs(r[1]) <= 1 && Math.abs(r[2]) <= 60 && errs.length === 0, JSON.stringify(r));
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

// Self-checks for the home page's additions (assets/home-more.css, 2026-12-22): the header's button,
// the app banner, the App Store button, the plan's condition and the tour's words.
// usage: node tools/serve.js &   then   node tools/check_home-more.js
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const url = process.env.URL || 'http://localhost:4173/';
const STORE = 'https://apps.apple.com/app/id6834978525';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };

async function open(browser, w, h, more) {
  const desktop = w >= 960;
  const ctx = await browser.newContext(Object.assign({ viewport: { width: w, height: h }, hasTouch: !desktop, isMobile: !desktop }, more || {}));
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  return { ctx, page, errs };
}

(async () => {
  const browser = await engine.launch();
  for (const [w, h] of [[375, 812], [1280, 800]]) {
    const at = w + ' px: ';
    const { ctx, page, errs } = await open(browser, w, h);
    const top = await page.evaluate(() => {
      const b = document.querySelector('.bar .btn');
      const m = document.querySelector('meta[name="apple-itunes-app"]');
      return { btn: b.textContent.trim() + ' > ' + b.getAttribute('href'),
        banner: m && m.getAttribute('content') };
    });
    ok(at + 'the header button says "Start your plan" and opens /pricing', top.btn === 'Start your plan > /pricing', top.btn);
    ok(at + 'the Smart App Banner tag names the app', top.banner === 'app-id=6834978525', String(top.banner));

    const store = await page.evaluate(() => { const a = document.querySelector('.tour .tm-store a'); return a.textContent + ' > ' + a.getAttribute('href') + ' ' + a.getBoundingClientRect().height; });
    ok(at + 'the tour has "Download on the App Store"', store.startsWith('Download on the App Store > ' + STORE + ' ') && parseFloat(store.split(' ').pop()) >= 44, store);

    const tour = await page.evaluate(() => ({ h3: [...document.querySelectorAll('.tour h3')].map((e) => e.textContent), rows: document.querySelectorAll('.tour [data-row-video] video').length, note: document.querySelector('.tour-note').textContent }));
    ok(at + 'the tour is three recordings (check_home-rows.js plays them)', tour.rows === 3 && JSON.stringify(tour.h3) === JSON.stringify(['Say it once. Spex does the rest.', 'One tap. The house facts fill in.', "Drop in the day's photos. Spex sorts them."]) && tour.note === 'Recorded in Gablewalk. Waiting time cut.', JSON.stringify(tour));

    const plan = await page.$eval('.plans li .plan-s', (e) => e.textContent.replace(/\s+/g, ' ').trim());
    ok(at + 'the founding row states its condition, with its spots pill', plan.startsWith('30 days free. For inspectors who share their first-month app numbers.') && await page.$('.plans li [data-places="founder"]') !== null, plan);
    ok(at + 'no console errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  // the header's one row
  for (const [w, h] of [[320, 568], [360, 780], [375, 667], [390, 844], [414, 896], [428, 926], [768, 1024], [1024, 768], [1280, 800]]) {
    const { ctx, page, errs } = await open(browser, w, h);
    const r = await page.evaluate(() => {
      const bar = document.querySelector('.bar').getBoundingClientRect();
      const links = [...document.querySelectorAll('.bar a')].filter((a) => a.getClientRects().length);
      const parts = links.map((a) => a.getBoundingClientRect());
      const mid = (p) => (p.top + p.bottom) / 2;
      return { sw: document.documentElement.scrollWidth,
        bar: parts.every((p, i) => p.left >= bar.left && p.right <= bar.right && Math.abs(mid(p) - mid(parts[0])) < 4 && (!i || p.left >= parts[i - 1].right) && links[i].scrollWidth <= links[i].clientWidth + 1 && p.height >= 44),
        names: links.map((a) => a.getAttribute('aria-label') || a.textContent.trim()).join(' | ') };
    });
    ok(w + ' px: no sideways scroll; the header holds one row', r.sw <= w && r.bar && r.names === 'Gablewalk, home | ' + (w >= 760 && r.names.includes('Pricing') ? 'Pricing | ' : '') + 'Sign in | Start your plan' && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }
  // the commonest iPhone widths: the header's button keeps its side padding, in one row, inside the bar
  for (const w of [390, 393, 398, 402]) {
    const { ctx, page } = await open(browser, w, 844);
    const r = await page.evaluate(() => {
      const bar = document.querySelector('.bar').getBoundingClientRect(), btn = document.querySelector('.bar .btn'), b = btn.getBoundingClientRect(), cs = getComputedStyle(btn);
      const parts = [...document.querySelectorAll('.bar a')].filter((a) => a.getClientRects().length).map((a) => a.getBoundingClientRect());
      return { pad: Math.min(parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight)), links: parts.length, row: parts.every((p) => Math.abs(p.top + p.bottom - parts[0].top - parts[0].bottom) < 4), inside: Math.round(10 * (bar.right - b.right)) / 10, clip: btn.scrollWidth > btn.clientWidth };
    });
    ok(w + ' px: the header button has 8 px or more at each side and stands inside the bar, in one row with the logo and "Sign in"', r.pad >= 7.99 && r.links === 3 && r.row && r.inside >= 3 && !r.clip, JSON.stringify(r));
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? failed + ' FAILED' : 'all passed');
  process.exit(failed ? 1 : 0);
})();

// Self-checks for the home page's additions (assets/home-more.css, 2026-12-22): the header's button,
// the app banner, the Report Writer's row and the Spex Photo Walk section.
// usage: node tools/serve.js &   then   node tools/check_home-more.js
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const url = process.env.URL || 'http://localhost:4173/';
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

    // "Inside the app" is gone (2026-12-25); of its three recordings the Report Writer's stays, as the last of the rows
    const rows = await page.evaluate(() => ({ tour: document.querySelectorAll('.tour, .tm-store').length, n: document.querySelectorAll('.nrows [data-row-video] video').length,
      all: document.querySelectorAll('[data-row-video]').length, last: ([...document.querySelectorAll('.nrows [data-row-video] h2')].pop() || {}).textContent }));
    ok(at + 'no "Inside the app"; four rows of video, the Report Writer\'s last (check_home-rows.js plays them)', rows.tour === 0 && rows.n === 4 && rows.all === 4 && rows.last === 'Drop in your photos and walk away.', JSON.stringify(rows));

    const walk = await page.evaluate(async () => {
      const s = document.querySelector('.walk'), pics = [...s.querySelectorAll('img')], pp = s.querySelector('.walk-pp');
      pics.forEach((i) => { i.loading = 'eager'; });
      await Promise.all(pics.map((i) => i.decode().catch(() => {})));
      s.scrollIntoView({ block: 'center', behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 1200));
      const last = s.querySelector('li:last-child h3'), playing = pp.getAttribute('aria-label') === 'Pause' && getComputedStyle(last).opacity === '0' && getComputedStyle(s.querySelector('.walk-q')).opacity === '1';
      pp.click(); await new Promise((r) => setTimeout(r, 100));
      const parts = [...s.querySelectorAll('.walk-q,img,.walk-ft > *')], box = s.getBoundingClientRect(), b = pp.getBoundingClientRect();
      const stopped = pp.getAttribute('aria-label') === 'Play' && parts.every((e) => getComputedStyle(e).opacity === '1');
      return { h: s.querySelector('h2').textContent, sub: s.querySelector('.walk-sub').textContent, pairs: s.querySelectorAll('.walk-pairs li').length, playing, stopped, button: b.width >= 44 && b.height >= 44,
        pics: pics.length === 3 && pics.every((i) => i.naturalWidth === 720 && i.alt.length > 10),
        text: [...s.querySelectorAll('h2,h3,p')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= box.left + 16 && r.right <= box.right - 16 && e.scrollWidth <= e.clientWidth + 1; }),
        clear: [...s.querySelectorAll('.walk-note span')].every((e) => { const r = e.getBoundingClientRect(); return r.right <= b.left || r.bottom <= b.top; }), next: s.nextElementSibling.className };
    });
    ok(at + 'the Spex Photo Walk section stands before the agents, plays, and shows all three findings when paused', walk.h === 'The new way to inspect.' && walk.sub === 'Walk and talk. Spex writes it up.' && walk.pairs === 3 && walk.playing && walk.stopped && walk.button && walk.pics && walk.text && walk.clear && walk.next === 'agents', JSON.stringify(walk));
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
  for (const w of [390, 393, 397, 398, 402, 409, 410, 412, 414, 429, 430]) {
    const { ctx, page } = await open(browser, w, 844);
    const r = await page.evaluate(() => {
      const bar = document.querySelector('.bar').getBoundingClientRect(), btn = document.querySelector('.bar .btn'), b = btn.getBoundingClientRect(), cs = getComputedStyle(btn);
      const parts = [...document.querySelectorAll('.bar a')].filter((a) => a.getClientRects().length).map((a) => a.getBoundingClientRect());
      return { pad: Math.min(parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight)), links: parts.length, row: parts.every((p) => Math.abs(p.top + p.bottom - parts[0].top - parts[0].bottom) < 4), inside: Math.round(10 * (bar.right - b.right)) / 10, clip: btn.scrollWidth > btn.clientWidth };
    });
    ok(w + ' px: the header button has 8 px or more at each side and stands 6 px or more inside the bar, in one row with the logo and "Sign in"', r.pad >= 7.99 && r.links === 3 && r.row && r.inside >= 6 && !r.clip, JSON.stringify(r));
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? failed + ' FAILED' : 'all passed');
  process.exit(failed ? 1 : 0);
})();

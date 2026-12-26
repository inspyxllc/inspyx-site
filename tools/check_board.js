// The office In/Out board on the home page's first screen (2026-12-24): its final state without script and with
// "reduce motion", the opening, the badges' swing and jobs, rest, and that it never lies over the words.
// Run by tools/check_home.js; alone:  node tools/serve.js &  then  node tools/check_board.js  (BROWSER=webkit too)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* width, height, then what is expected: 'side' beside the words, 'under' them, 'tall' the tall board under them,
   'held' the tall board at the right of a phone held sideways, 'none' only the wall */
const SIZES = [[1024, 768, 'side'], [1280, 720, 'side'], [1440, 900, 'side'], [1920, 1080, 'side'], [2560, 1440, 'side'],
  [960, 961, 'under'], [1000, 1000, 'under'], [1200, 1300, 'under'], [1024, 1366, 'under'], [768, 1024, 'under'],
  [390, 844, 'tall'], [375, 667, 'tall'], [360, 640, 'tall'], [320, 568, 'tall'], [844, 390, 'held'], [700, 320, 'held'], [667, 375, 'none']];

/* what the board shows: each tag's picture, and whether anything is turned */
const shows = (page) => page.evaluate(() => {
  const seen = (e) => getComputedStyle(e).visibility === 'visible';
  return {
    tags: [...document.querySelectorAll('.bd-tag')].map((t) => [t.querySelector('.bd-in'), t.querySelector('.bd-out')].map((s, i) => (seen(s) ? ['IN', 'OUT'][i] : '')).join('')).join(' '),
    turned: [...document.querySelectorAll('.bd-badge, .bd-sh, .bd-tag')].filter((e) => getComputedStyle(e).transform !== 'none').length,
    moving: document.querySelector('.bd').hasAttribute('data-moving'),
  };
});
const DONE = 'IN IN IN OUT';
const final = (s) => s.tags === DONE && s.turned === 0 && !s.moving;

module.exports = async function (browser, url, ok) {
  async function open(w, h, o) {
    o = o || {};
    const touch = w < 960 && !o.mouse;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, reducedMotion: o.still ? 'reduce' : 'no-preference', javaScriptEnabled: !o.noscript });
    /* counts the frames asked for, so that "at rest" means nothing is being drawn */
    await ctx.addInitScript(() => { window.__frames = 0; const real = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { window.__frames++; return real.call(window, f); }; });
    const page = await ctx.newPage();
    const errs = [], asked = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('request', (r) => asked.push(r.url()));
    if (o.route) await page.route(o.route[0], o.route[1]);
    await page.goto(url, { waitUntil: 'load' });
    return { ctx, page, errs, asked };
  }

  for (const [w, h] of [[1440, 900], [390, 844]]) {
    for (const [name, o] of [['no script', { noscript: true }], ['reduce motion', { still: true }]]) {
      const { ctx, page, errs } = await open(w, h, o);
      await sleep(900);
      const s = await shows(page);
      const me = await page.evaluate(() => document.querySelector('.bd-me').hidden);
      ok('board ' + w + 'x' + h + ', ' + name + ': the staff are in, you are out, nothing is turned', final(s) && me && errs.length === 0, JSON.stringify(s));
      if (o.still) {
        const c = await page.locator('.bd-card').nth(1).boundingBox();
        await page.mouse.move(c.x - 5, c.y + c.height / 2); await page.mouse.move(c.x + c.width, c.y + c.height / 2, { steps: 8 });
        await sleep(200);
        ok('board ' + w + 'x' + h + ', reduce motion: a mouse moves nothing', final(await shows(page)));
      }
      await ctx.close();
    }
  }

  {
    const { ctx, page, errs, asked } = await open(1440, 900);
    const first = await shows(page);
    ok('board: the opening starts with the staff out and you in', first.tags === 'OUT OUT OUT IN', first.tags);
    await sleep(8500);
    const end = await shows(page);
    ok('board: the opening ends with the staff in, you out, everything still', final(end), JSON.stringify(end));
    const frames = await page.evaluate(() => window.__frames);
    await sleep(700);
    const rest = await page.evaluate(() => ({ frames: window.__frames, anims: document.querySelector('.bd').getAnimations({ subtree: true }).length }));
    ok('board: nothing animates once at rest', rest.frames === frames && rest.anims === 0, frames + ' ' + JSON.stringify(rest));

    const c = await page.locator('.bd-card').nth(1).boundingBox(), y = c.y + c.height / 2;
    await page.mouse.move(c.x - 20, y);
    for (let i = 0; i <= 12; i++) { await page.mouse.move(c.x + c.width * i / 12, y); await sleep(16); }
    const pushed = await page.evaluate(() => {
      const b = [...document.querySelectorAll('.bd-badge')];
      return { turned: b.map((e) => e.style.transform !== ''), top: b.map((e) => Number(getComputedStyle(e).zIndex)), peg: Number(getComputedStyle(document.querySelector('.bd-peg')).zIndex) };
    });
    ok('board: a mouse push swings that badge, on top of its neighbours and under the pegs', pushed.turned[1] && !pushed.turned[0] && !pushed.turned[2] && pushed.top[1] > pushed.top[0] && pushed.top[1] > pushed.top[2] && pushed.peg > pushed.top[1], JSON.stringify(pushed));
    await page.mouse.move(5, 890);
    await sleep(8000);
    ok('board: the pushed badge comes to rest', final(await shows(page)));

    await page.locator('.bd-me').click();
    await sleep(500);
    const inn = (await shows(page)).tags;
    await sleep(1500);
    const out = (await shows(page)).tags;
    ok('board: pressing You slides your tag in, then out again', inn === 'IN IN IN IN' && out === DONE, inn + ' / ' + out);

    const tips = await page.evaluate(() => [...document.querySelectorAll('.bd-card')].map((b) => b.getAttribute('aria-label') + '/' + getComputedStyle(b.querySelector('.bd-tip')).visibility));
    ok('board: three badges, named, their labels not shown until pointed at', tips.join(' ') === 'Call Mia/hidden Meet the Booker/hidden See a finished report/hidden', tips.join(' '));
    for (const [i, id] of [[1, 'office-h'], [2, 'agents-h']]) {
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await sleep(300);
      await page.locator('.bd-card').nth(i).click();
      await sleep(1800);
      const at = await page.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return { id: e.id, top: r.top, bottom: r.bottom, h: innerHeight }; });
      ok('board: badge ' + (i + 1) + ' goes to its row and puts the focus on its heading', at.id === id && at.top > 0 && at.bottom < at.h, JSON.stringify(at));
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await sleep(300);
    ok('board: no errors', errs.length === 0, errs.join(' | '));
    /* last, because from a local server Mia's own call to her server is refused, and the console says so */
    const before = asked.some((u) => /mia-app\.js/.test(u));
    await page.locator('.bd-card').nth(0).click();
    await sleep(1500);
    ok('board: "Call Mia" opens what "Try Mia now" opens', !before && asked.some((u) => /mia-app\.js/.test(u)));
    await ctx.close();
  }

  {
    const { ctx, page } = await open(1440, 900, { route: ['**/assets/home.min.*.js', (r) => r.abort()] });
    await sleep(7000);
    const s = await shows(page);
    ok('board: if the page\'s script does not come, the tags go to their final state', s.tags === DONE, s.tags);
    await ctx.close();
  }

  /* "reduce motion" switched on during the visit: everything at once where it belongs, and nothing moves it again */
  {
    const { ctx, page } = await open(1440, 900);
    await sleep(900);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await sleep(150);
    const at = await shows(page);
    ok('board: "reduce motion" switched on during the opening ends it at once', final(at), JSON.stringify(at));
    await page.evaluate(() => scrollTo({ top: 3000, behavior: 'instant' }));
    await sleep(400);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await sleep(400);
    const c = await page.locator('.bd-card').nth(1).boundingBox(), y = c.y + c.height / 2;
    await page.mouse.move(c.x - 20, y);
    for (let i = 0; i <= 8; i++) { await page.mouse.move(c.x + c.width * i / 8, y); await sleep(16); }
    const mouse = await shows(page);
    await page.evaluate(() => document.querySelector('.bd-card').dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true })));
    await sleep(100);
    const touch = await shows(page);
    await page.evaluate(() => document.querySelector('.bd-me').click());
    await sleep(400);
    const me = await shows(page);
    ok('board: after that neither a mouse, nor a finger, nor pressing You moves anything', final(mouse) && final(touch) && final(me), JSON.stringify([mouse, touch, me]));
    await ctx.close();
  }

  /* each badge reached with the keyboard: it and its label are whole, inside the window and under the header */
  for (const [w, h] of [[1440, 900], [960, 961], [768, 1024], [844, 390], [700, 320], [390, 844], [375, 667], [320, 568]]) {
    const { ctx, page } = await open(w, h, { mouse: true });
    await sleep(900);
    await page.locator('.try-btn-mia').focus();
    const bad = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press(browser.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab');
      await sleep(700);
      const r = await page.evaluate(() => {
        const e = document.activeElement, tip = e.querySelector('.bd-tip');
        if (!tip) return { name: e.className };
        const q = tip.getBoundingClientRect(), c = e.getBoundingClientRect();
        return { name: e.getAttribute('aria-label'), seen: getComputedStyle(tip).visibility === 'visible', whole: q.left >= 0 && q.right <= document.documentElement.clientWidth && q.bottom <= innerHeight && q.top >= document.querySelector('.bar').getBoundingClientRect().bottom && c.bottom <= innerHeight + 1,
          tip: [q.left, q.top, q.right, q.bottom].map(Math.round), inner: tip.scrollWidth <= tip.clientWidth };
      });
      if (!r.seen || !r.whole || !r.inner) bad.push(r);
    }
    ok('board ' + w + 'x' + h + ': a badge reached with the keyboard shows its whole label inside the window', bad.length === 0, JSON.stringify(bad));
    await ctx.close();
  }

  /* the headings and their coloured phrases are never cut off, also with the headings' letters at twice their size */
  for (const [w, times] of [[320, 1], [320, 2], [390, 1], [390, 2], [960, 1], [960, 2], [1000, 1], [1050, 1], [1280, 1], [1280, 2]]) {
    const { ctx, page } = await open(w, 800);
    const cut = await page.evaluate((times) => {
      const all = [...new Set([...document.querySelectorAll('h2 .k, h3 .k')].map((e) => e.parentElement))];
      if (times > 1) for (const e of all) { e.style.fontSize = times * parseFloat(getComputedStyle(e).fontSize) + 'px'; }
      const room = document.documentElement.clientWidth;
      return all.filter((e) => e.getClientRects().length).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return { t: e.textContent, by: Math.round(Math.max(...[...r.getClientRects()].map((q) => q.right)) - Math.min(room, e.getBoundingClientRect().right)) }; }).filter((q) => q.by > 1);
    }, times);
    ok('headings ' + w + ' px wide, letters x' + times + ': no heading is cut off', cut.length === 0, JSON.stringify(cut));
    await ctx.close();
  }

  /* a high-contrast screen (Chromium can play one): the highlighted words are still told from the page behind them */
  if (browser.browserType().name() === 'chromium') {
    const { ctx, page } = await open(1280, 720);
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
    const c = await page.evaluate(() => { const g = (q) => getComputedStyle(document.querySelector(q)); return { hl: g('.hl').color, h1: g('.hero h1').color, bg: g('.hl').backgroundImage }; });
    ok('high contrast: the highlighted words have the colour of the rest of the headline', c.hl === c.h1 && c.bg === 'none', JSON.stringify(c));
    await ctx.close();
  }

  for (const [w, h, kind] of SIZES) {
    const { ctx, page, errs } = await open(w, h);
    await sleep(3800);
    const r = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect();
      const words = [...document.querySelectorAll('.hero-in h1 span, .hero-in h1 .hl, .hero-in .sub > span, .hero-in .cta > *')].map(box).filter((q) => q.width);
      document.querySelectorAll('.hero-in .promise').forEach((e) => { const g = document.createRange(); g.selectNodeContents(e); words.push(...g.getClientRects()); });
      const bd = document.querySelector('.bd'), shown = getComputedStyle(bd.parentNode).display !== 'none';
      const parts = shown ? [...bd.querySelectorAll('.bd-rail, .bd-card')].map(box) : [];
      let gap = 1e9;
      parts.forEach((a) => words.forEach((q) => { gap = Math.min(gap, Math.max(q.left - a.right, a.left - q.right, q.top - a.bottom, a.top - q.bottom)); }));
      const head = [...document.querySelectorAll('.hero h1 span')].map(box);
      const rail = parts[0], cards = parts.slice(1);
      return { shown, gap, sw: document.documentElement.scrollWidth, bar: box(document.querySelector('.bar')).bottom, barRight: box(document.querySelector('.bar')).right,
        head: Math.max(...head.map((q) => q.right)) - Math.min(...head.map((q) => q.left)), wordsRight: Math.max(...words.map((q) => q.right)), wordsBottom: Math.max(...words.map((q) => q.bottom)),
        l: rail && rail.left, r: rail && rail.right, t: rail && rail.top, b: cards.length ? Math.max(...cards.map((q) => q.bottom)) : 0, w: shown ? box(bd).width : 0,
        hero: box(document.querySelector('.hero')).bottom, bd: shown ? box(bd).bottom : 0 };
    });
    let good = r.sw === w && errs.length === 0;
    if (kind === 'none') good = good && !r.shown;
    else {
      good = good && r.shown && r.gap > 8 && r.l >= 0 && r.r <= w && r.t >= r.bar + 11;
      /* (the rail's picture has a clear margin of 0.1 cm at each end of the wood, so it may reach that far past) */
      if (kind === 'side') good = good && r.gap >= 28 && r.w <= 961 && r.w <= 1.5 * r.head && r.r - 0.1 * r.w / 43.7 <= r.barRight + 1 && r.l > r.wordsRight && r.b <= h;
      if (kind === 'held') good = good && r.l > r.wordsRight && r.r - r.l >= 230 && r.b <= h;
      if (kind === 'under') good = good && r.t > r.wordsBottom && r.w <= 761 && r.b <= h;
      /* (the tall board is the window's width less 12 px each side; on a phone too short for the words with their two rows of
         buttons it is drawn smaller, centred, no less than 80% of that, and on phones 620 px high or more it is whole on
         the first screen, 2026-12-26) */
      if (kind === 'tall') good = good && r.t > r.wordsBottom && r.l >= 10 && Math.abs(r.l - (w - r.r)) <= 2 && r.r - r.l >= 0.8 * (w - 24) && (h < 620 || r.b <= h) && r.hero - r.bd >= 31;
    }
    ok('board ' + w + 'x' + h + ' (' + kind + '): in its place, clear of the words, nothing scrolls sideways', good, JSON.stringify(r) + ' ' + errs.join(' | '));
    await ctx.close();
  }
};

if (require.main === module) {
  const playwright = require('playwright');
  let failed = 0;
  const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra && !cond ? '  [' + extra + ']' : '')); };
  (async () => {
    const browser = await playwright[process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'].launch();
    await module.exports(browser, process.env.URL || 'http://localhost:4173/', ok);
    await browser.close();
    console.log(failed ? failed + ' FAILED' : 'all passed');
    process.exit(failed ? 1 : 0);
  })().catch((e) => { console.error(e); process.exit(1); });
}

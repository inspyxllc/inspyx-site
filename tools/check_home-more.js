// Self-checks for the home page's additions (assets/home-more.js and home-more.css, 2026-12-22): the header's button,
// "Skip the story", the Spex Photo Walk section, the app banner, the App Store button, the plan's condition, the turning phones and the recording.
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
  const errs = [], mp4 = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('request', (r) => { if (/\.mp4(\?|$)/.test(r.url())) mp4.push(r.url()); });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  return { ctx, page, errs, mp4, desktop };
}

(async () => {
  const browser = await engine.launch();
  for (const [w, h] of [[375, 812], [1280, 800]]) {
    const at = w + ' px: ';
    const { ctx, page, errs, mp4, desktop } = await open(browser, w, h);
    const top = await page.evaluate(() => {
      const b = document.querySelector('.bar .btn'), hint = document.querySelector('.hint').getBoundingClientRect();
      const a = document.querySelector('.hint-skip'), r = a.getBoundingClientRect();
      const m = document.querySelector('meta[name="apple-itunes-app"]');
      return { btn: b.textContent.trim() + ' > ' + b.getAttribute('href'), text: a.innerText.trim(), name: a.getAttribute('aria-label'), href: a.getAttribute('href'),
        h: r.height, row: Math.abs((r.top + r.bottom) / 2 - (hint.top + hint.bottom) / 2) < 2 && r.left >= hint.right && r.right <= innerWidth - 8 && a.getClientRects().length === 1,
        banner: m && m.getAttribute('content') };
    });
    ok(at + 'the header button says "Start your plan" and opens /pricing', top.btn === 'Start your plan > /pricing', top.btn);
    ok(at + 'the skip link, named "Skip the story", stands to the right of the scroll hint, in one row, 44 px tall', top.text === (w < 480 ? 'Skip' : 'Skip the story') && top.name === 'Skip the story' && top.href === '#walk-h' && top.h >= 44 && top.row, JSON.stringify(top));
    ok(at + 'the Smart App Banner tag names the app', top.banner === 'app-id=6834978525', String(top.banner));

    await page.focus('.hint-skip');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(700);
    const jumped = await page.evaluate(() => {
      const t = document.getElementById('walk-h').getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect(), s = document.querySelector('[data-snd]');
      const hit = document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2);
      return { top: Math.round(t.top), bar: Math.round(bar.bottom), seen: !!hit && !!hit.closest('#walk-h'), focus: document.activeElement.id, snd: s.getAttribute('aria-pressed'), arrive: document.documentElement.hasAttribute('data-arrive') };
    });
    ok(at + 'the skip link lands on the Spex Photo Walk heading, clear of the header, with nothing over it and no sound started', jumped.top > jumped.bar && jumped.top < 160 && jumped.seen && jumped.focus === 'walk-h' && jumped.snd === 'false' && !jumped.arrive, JSON.stringify(jumped));

    const walk = await page.evaluate(async () => {
      const s = document.querySelector('.walk'), pics = [...s.querySelectorAll('img')];
      pics.forEach((i) => { i.loading = 'eager'; });
      await Promise.all(pics.map((i) => i.decode().catch(() => {})));
      const box = s.getBoundingClientRect();
      return { h: s.querySelector('h2').textContent, sub: s.querySelector('.walk-sub').textContent, pairs: s.querySelectorAll('.walk-pairs li').length, go: s.querySelector('.walk-go a').getAttribute('href'),
        pics: pics.length === 3 && pics.every((i) => i.naturalWidth === 720 && i.alt.length > 10),
        text: [...s.querySelectorAll('h2,h3,p,li')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= box.left + 16 && r.right <= box.right - 16 && e.scrollWidth <= e.clientWidth + 1; }),
        next: s.nextElementSibling.className };
    });
    ok(at + 'the Spex Photo Walk section stands before the tour with its headline, three pictured findings and the sample report, every word inside it', walk.h === 'The new way to inspect.' && walk.sub === 'Walk and talk. Spex writes it up.' && walk.pairs === 3 && walk.go === '/sample' && walk.pics && walk.text && walk.next === 'tour', JSON.stringify(walk));

    const store = await page.evaluate(() => { const a = document.querySelector('.tour .tm-store a'); return a.textContent + ' > ' + a.getAttribute('href') + ' ' + a.getBoundingClientRect().height; });
    ok(at + 'the tour has "Download on the App Store"', store.startsWith('Download on the App Store > ' + STORE + ' ') && parseFloat(store.split(' ').pop()) >= 44, store);

    const panels = await page.$$('.tour-bd');
    const turned = [];
    for (const bd of panels) {
      await bd.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(150);
      const b = await bd.boundingBox(), x = b.x + b.width * 0.3, y = b.y + b.height * 0.6;
      const read = () => bd.evaluate((e) => { const t = e.querySelector('.tm-tilt'); return { ry: parseFloat(t.style.getPropertyValue('--ry')) || 0, rx: parseFloat(t.style.getPropertyValue('--rx')) || 0, m: getComputedStyle(t).transform, pan: getComputedStyle(e).touchAction }; });
      await page.mouse.move(x, y); await page.mouse.down();
      await page.mouse.move(x + 60, y - 10, { steps: 4 }); await page.mouse.move(x + 220, y - 140, { steps: 4 });
      const mid = await read();
      await page.mouse.up(); await page.mouse.move(1, 1);
      await page.waitForTimeout(700);
      const end = await read();
      turned.push({ mid: [mid.ry, mid.rx, mid.m.slice(0, 8)], end: [end.ry, end.rx], pan: mid.pan, ok: mid.ry > 8 && mid.ry <= 18 && Math.abs(mid.rx) <= 8 && mid.m.startsWith('matrix3d') && end.ry === 0 && end.rx === 0 && mid.pan === 'pan-y' });
    }
    ok(at + 'each of the four phone groups turns on a drag, within 18 and 8 degrees, and settles back', turned.length === 4 && turned.every((t) => t.ok), JSON.stringify(turned));

    await page.$eval('.tour-2 .tour-bd', (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(400);
    const still = await page.evaluate(() => ({ video: !!document.querySelector('.tour video'), label: document.querySelector('.tm-play').getAttribute('aria-label'), text: document.querySelector('.tm-play').textContent.trim() }));
    ok(at + 'before the press the recording is not asked for and the still shows', mp4.length === 0 && !still.video && still.label === 'Play the recording' && still.text === 'Watch the recording', JSON.stringify([still, mp4]));
    await page.click('.tm-play');
    await page.waitForFunction(() => { const v = document.querySelector('.tour video'); return v && v.currentTime > 0.3; }, null, { timeout: 8000 }).catch(() => {});
    const playing = await page.evaluate(() => {
      const v = document.querySelector('.tour video'), b = document.querySelector('.tour-2 .tour-bd').getBoundingClientRect(), r = v && v.getBoundingClientRect();
      return v && { t: v.currentTime, muted: v.muted, inline: v.playsInline, src: v.getAttribute('src'), say: v.getAttribute('aria-label').length, label: document.querySelector('.tm-play').getAttribute('aria-label'), whole: r.top >= b.top - 1 && r.bottom <= b.bottom + 1 };
    });
    ok(at + 'a press plays the recording, muted and inline, its whole screen in view', !!playing && playing.t > 0 && playing.muted && playing.inline && playing.src === '/assets/show/spex-hey.mp4' && playing.say > 40 && playing.label === 'Pause the recording' && playing.whole && mp4.length > 0, JSON.stringify(playing));
    await page.click('.tm-play');
    const after = await page.evaluate(() => ({ video: !!document.querySelector('.tour video'), label: document.querySelector('.tm-play').getAttribute('aria-label') }));
    ok(at + 'a second press brings the still back', !after.video && after.label === 'Play the recording', JSON.stringify(after));
    await page.click('.tm-play');
    await page.$eval('.tour video', (v) => v.dispatchEvent(new Event('ended')));
    ok(at + 'when the recording ends the still returns', await page.evaluate(() => !document.querySelector('.tour video')));

    const plan = await page.$eval('.plans li .plan-s', (e) => e.textContent.replace(/\s+/g, ' ').trim());
    ok(at + 'the founding row states its condition, with its spots pill', plan.startsWith('30 days free. For inspectors who share their first-month app numbers.') && await page.$('.plans li [data-places="founder"]') !== null, plan);
    ok(at + 'no console errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  // the header's one row, and the scroll hint where it always was: in the middle of a narrow screen, at the words'
  // left edge on a wide one, with the skip pill clear of it
  for (const [w, h] of [[320, 568], [360, 780], [375, 667], [390, 844], [414, 896], [428, 926], [768, 1024], [1024, 768], [1280, 800]]) {
    const { ctx, page, errs } = await open(browser, w, h);
    const r = await page.evaluate(() => {
      const bar = document.querySelector('.bar').getBoundingClientRect();
      const links = [...document.querySelectorAll('.bar a')].filter((a) => a.getClientRects().length);
      const parts = links.map((a) => a.getBoundingClientRect());
      const mid = (p) => (p.top + p.bottom) / 2;
      const hint = document.querySelector('.hint').getBoundingClientRect(), skip = document.querySelector('.hint-skip').getBoundingClientRect();
      return { sw: document.documentElement.scrollWidth,
        bar: parts.every((p, i) => p.left >= bar.left && p.right <= bar.right && Math.abs(mid(p) - mid(parts[0])) < 4 && (!i || p.left >= parts[i - 1].right) && links[i].scrollWidth <= links[i].clientWidth + 1 && p.height >= 44),
        names: links.map((a) => a.getAttribute('aria-label') || a.textContent.trim()).join(' | '),
        off: Math.round(10 * ((hint.left + hint.right) / 2 - document.documentElement.clientWidth / 2)) / 10, col: Math.round(hint.left - document.querySelector('.hero-in').getBoundingClientRect().left),
        clear: Math.round(skip.left - hint.right), edge: Math.round(innerWidth - skip.right), skipH: skip.height };
    });
    const wide = w >= 960;
    ok(w + ' px: no sideways scroll; the header holds one row', r.sw <= w && r.bar && r.names === 'Gablewalk, home | ' + (w >= 760 && r.names.includes('Pricing') ? 'Pricing | ' : '') + 'Sign in | Start your plan' && errs.length === 0, JSON.stringify(r));
    ok(w + ' px: the scroll hint stands where it did (' + (wide ? "at the words' left edge" : 'centred') + ') and the skip pill is clear of it, 8 px or more from the edge', (wide ? r.col === 0 : Math.abs(r.off) <= 1) && r.clear >= 0 && r.edge >= 8 && r.skipH >= 44, JSON.stringify(r));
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
  {
    const { ctx, page } = await open(browser, 1280, 800, { reducedMotion: 'reduce' });
    await page.$eval('.tour-1 .tour-bd', (e) => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const b = await (await page.$('.tour-1 .tour-bd')).boundingBox();
    await page.mouse.move(b.x + 40, b.y + 40); await page.mouse.move(b.x + 90, b.y + 90);
    ok('motion off: the phones do not follow the pointer', await page.$eval('.tour-1 .tm-tilt', (e) => !e.getAttribute('style')));
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? failed + ' FAILED' : 'all passed');
  process.exit(failed ? 1 : 0);
})();

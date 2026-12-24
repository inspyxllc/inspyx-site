// The home page film's checks: the story told with rendered pictures (assets/film/) and live cards over them.
// Run by tools/check_home.js, or by itself:  URL=http://localhost:4173/ node tools/check_film.js [part]
// What they protect is what a visitor gets: a picture in every shot, the real app on every device, cards that cover
// neither a screen nor the inspector, no doubled picture at rest, the words and their order, the keyboard, motion off,
// the Skip link, the sound button, a still page as it loads, and its weight. The whole of it takes under five minutes.
const fs = require('fs'), path = require('path');
const playwright = require('playwright');
const VOICE = require('./check_voice.js');

const ROOT = path.join(__dirname, '..', 'coming-soon');
const SIZES = [[390, 844, false], [375, 667, false], [1280, 720, true], [1440, 900, true]];

async function open(browser, url, o) {
  o = o || {};
  const desktop = !!o.desktop;
  const ctx = await browser.newContext(Object.assign({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: 1, hasTouch: !desktop, isMobile: !desktop && browser.browserType().name() !== 'firefox' }, o.more || {}));
  const page = await ctx.newPage(), errs = [], asked = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('request', (r) => { const u = r.url(); if (u.includes('/assets/film/')) asked.push(u.split('/assets/film/')[1].split('?')[0]); });
  await page.route('**/rest/v1/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.route('**/_vercel/**', (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: '' }));
  if (o.init) await page.addInitScript(o.init);
  await page.goto(url, { waitUntil: 'load' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
  await page.waitForFunction(() => window.__inspyxFilm && window.__inspyxFilm._shotNow, null, { timeout: 15000 });
  return { ctx, page, errs, asked };
}

// Run in the page: what a visitor sees now.
const LOOK = () => {
  const f = window.__inspyxFilm, s = f._shotNow, sn = f._screenNow, cv = f._cv, box = cv.getBoundingClientRect();
  const out = { shot: s && s.shot.id, u: s && s.u, bad: [], cards: 0, screen: sn && sn.screen, w: sn ? sn.w : 0, a: sn ? sn.a : 0 };
  // the picture itself: opaque all over, and not one flat colour
  const c = document.createElement('canvas'); c.width = 16; c.height = 16;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, 0, 0, 16, 16);
  const d = g.getImageData(0, 0, 16, 16).data;
  let lo = 255, hi = 0, clear = 0;
  for (let i = 0; i < d.length; i += 4) { const v = (d[i] + d[i + 1] + d[i + 2]) / 3; lo = Math.min(lo, v); hi = Math.max(hi, v); if (d[i + 3] < 250) clear++; }
  if (clear || hi - lo < 6) out.bad.push('blank picture (' + clear + ' clear, spread ' + Math.round(hi - lo) + ')');
  // the device: where the frame has a readable screen, the app is on it
  const q = f._quad;
  if (q && s.shot.device) {
    const wide = Math.hypot(q.pts[1][0] - q.pts[0][0], q.pts[1][1] - q.pts[0][1]);
    if (wide > 80 && q.a > 0.99) {
      if (!sn || sn.a < 0.99) out.bad.push('no app on a ' + Math.round(wide) + 'px screen');
      else {
        const el = [...document.querySelectorAll('.film-screen')].find((e) => e.style.visibility === 'visible');
        const img = el && [...el.querySelectorAll('img')].filter((i) => +getComputedStyle(i).opacity > 0.99).pop();
        if (!img || !img.naturalWidth) out.bad.push('the screen is blank');
        const lit = el && /brightness\(([\d.]+)\)/.exec(el.style.filter);
        if (lit && +lit[1] < 0.95 && s.shot.id !== 'leave') out.bad.push('the screen is dimmed to ' + lit[1]);
      }
    }
  }
  // the cards: none over a screen that shows, none over the inspector; on a phone two at most, under the device
  const keeps = [];
  if (sn && sn.a > 0.5) keeps.push(['the screen', f._box4(sn.pts)]);
  const man = s && f._keys(s.shot).filter((k) => k.man).pop();
  if (man) keeps.push(['the inspector', f._keeps(s.shot.id).pop()]);
  // in the attic the stain is seen too, and the page's own card stays off it and off the screen
  let stain = null;
  if (s && s.shot.id === 'attic' && s.u > 1.5) { const a = f._anchor('stain'); stain = { x0: a[0], y0: a[1], x1: a[2], y1: a[3] }; keeps.push(['the stain', stain]); }
  const page = document.querySelector('[data-scene="3"] [data-card]');
  if (s && s.shot.id === 'attic' && s.u > 1.5 && page) {
    const r = page.getBoundingClientRect();
    for (const [name, k] of keeps) {
      const x = Math.min(r.right - box.left, k.x1) - Math.max(r.left - box.left, k.x0), y = Math.min(r.bottom - box.top, k.y1) - Math.max(r.top - box.top, k.y0);
      if (+getComputedStyle(page).opacity > 0.6 && x > 3 && y > 3) out.bad.push('the page\'s card covers ' + name + ' by ' + Math.round(x) + 'x' + Math.round(y));
    }
  }
  const seen = [];
  for (const el of document.querySelectorAll('.film-cards .fc')) {
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || +st.opacity < 0.6) continue;
    const r = (el.querySelector('.fc-face') || el).getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
    seen.push(el);
    for (const [name, k] of keeps) {
      const x = Math.min(r.right - box.left, k.x1) - Math.max(r.left - box.left, k.x0), y = Math.min(r.bottom - box.top, k.y1) - Math.max(r.top - box.top, k.y0);
      if (x > 3 && y > 3) out.bad.push('"' + el.textContent.trim().slice(0, 24) + '" covers ' + name + ' by ' + Math.round(x) + 'x' + Math.round(y));
    }
    if (innerWidth < 960 && sn && sn.a > 0.5 && !el.matches('.fc-pill, .fc-photo') && r.top - box.top < f._box4(sn.pts).y0) out.bad.push('"' + el.textContent.trim().slice(0, 24) + '" stands above the device');
  }
  out.cards = seen.length;
  if (innerWidth < 960 && seen.length > 2) out.bad.push(seen.length + ' cards at once on a phone');
  return out;
};

// (at rest, or after 0.4 s where the camera is still creeping under a card that is up)
const goTo = (page, y) => page.evaluate(async (y) => { window.scrollTo(0, y); const f = window.__inspyxFilm; f.settle(); await Promise.race([f.rest(), new Promise((r) => setTimeout(r, 400))]); for (let i = 0; i < 40 && f._fade; i++) await new Promise((r) => setTimeout(r, 25)); }, y);

// ---- every shot at every size, at rest: the picture, the app on the glass, and the cards clear of both
async function shots(browser, url, ok) {
  for (const [w, h, desktop] of SIZES) {
    const { ctx, page, errs } = await open(browser, url, { w, h, desktop });
    const end = await page.evaluate(() => Math.round(window.__inspyxFilm._posOf([4, 'h'])));
    const bad = new Map(), seen = new Set(), screens = new Set();
    const note = (y, r) => { if (r.shot) seen.add(r.shot); if (r.screen && r.a > 0.99) screens.add(r.screen); for (const b of r.bad) { const k = r.shot + ': ' + b.replace(/ by \d+x\d+/, ''); if (!bad.has(k)) bad.set(k, b + ' at ' + y); } };
    for (let y = 0; y <= end; y += 90) { await goTo(page, y); note(y, await page.evaluate(LOOK)); }
    // the call's, the office's and the attic's moments, on the way through as well as landed
    for (const [fn, moments] of [['callMoment', [0, 1, 2]], ['deskMoment', [0, 1, 2]]]) for (const k of moments) {
      const y = await page.evaluate(([fn, k]) => Math.round(window.__inspyxFilm[fn](k)), [fn, k]);
      await goTo(page, y); await page.waitForTimeout(250); note(y, await page.evaluate(LOOK));
    }
    for (const u of [0.1, 0.27, 0.45, 0.7, 0.8, 1]) {
      const y = await page.evaluate((u) => Math.round(window.__inspyxFilm.talkScroll(u)), u);
      await goTo(page, y); await page.waitForTimeout(250); await goTo(page, y); note(y, await page.evaluate(LOOK));
    }
    const at = w + 'x' + h;
    const want = ['street', 'cab', 'desk', 'vent', 'attic', 'out', 'evening'];
    ok(at + ': every shot of the story is reached and has its picture and its app, and no card covers a screen or the inspector', bad.size === 0 && want.every((id) => seen.has(id)), bad.size ? [...bad].slice(0, 6).map(([k, v]) => k + ' (' + v + ')').join(' ; ') : 'shots ' + [...seen].join(' '));
    ok(at + ': the story\'s screens change as it goes: before and after the call, the calendar filling, the camera and the marked photo',
      ['phone-booked', 'attic-camera', 'attic-marked'].every((n) => screens.has(n)) && [...screens].some((n) => /^tablet-3/.test(n)), [...screens].join(' '));
    ok(at + ': no errors on the way', errs.length === 0, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
}

// ---- live, as a thumb or a wheel does it: scrolling stops, and within a quarter second the picture is one exact frame
async function rest(browser, url, ok) {
  for (const [w, h, desktop] of [SIZES[0], SIZES[3]]) {
    const { ctx, page } = await open(browser, url, { w, h, desktop });
    const off = [], held = [];
    const end = await page.evaluate(() => Math.round(window.__inspyxFilm._posOf([4, 'h'])));
    await page.waitForTimeout(800);
    const see = () => page.evaluate(() => { const f = window.__inspyxFilm, s = f._shotNow; return s && s.shot.id !== 'attic' && s.shot.id !== 'leave' ? { id: s.shot.id, u: s.u, up: f._callUp || f._deskUp } : null; });
    for (let y = 130; y < end; y += Math.round(end / 17)) {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      await page.waitForTimeout(450);
      // (the camera may still travel on its own after the thumb stops, under cards being put away; what must never
      // happen is two frames held laid over one another: a place between frames that stands for a quarter second)
      let r = await see();
      for (let i = 0; i < 12 && r && Math.abs(r.u - Math.round(r.u)) > 1e-3; i++) {
        await page.waitForTimeout(250);
        const n = await see();
        if (n && n.id === r.id && Math.abs(n.u - r.u) < 0.01) { off.push(r.id + ' ' + r.u.toFixed(2) + ' at ' + y); break; }
        r = n;
        if (i === 11) off.push('never exact at ' + y);
      }
      if (r && r.up) held.push(r.id);
    }
    ok(w + 'x' + h + ': at rest the picture is always one exact frame, never two laid over one another', off.length === 0, off.join(', ') || 'exact (' + held.length + ' places with cards up)');
    await ctx.close();
  }
}

// ---- the page as it opens: the first picture is asked for at once, nothing jumps, later shots wait
async function opening(browser, url, ok) {
  for (const [w, h, desktop] of [SIZES[0], SIZES[3]]) {
    const side = desktop ? 'wide' : 'phone';
    const { ctx, page, asked } = await open(browser, url, { w, h, desktop, init: () => { window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } });
    await page.waitForTimeout(1200);
    const r = await page.evaluate(() => {
      const img = document.querySelector('.film-first'), links = [...document.querySelectorAll('link[rel=preload][as=image][href*="/assets/film/"]')].filter((l) => matchMedia(l.media).matches);
      return { src: img.currentSrc, done: img.complete && img.naturalWidth > 0, links: links.map((l) => l.href), cls: window.__cls };
    });
    ok(w + 'x' + h + ': the first picture is preloaded for this size, and it is the one under the film', r.done && r.links.length === 1 && r.links[0] === r.src, JSON.stringify(r));
    ok(w + 'x' + h + ': nothing shifts as the page loads', r.cls < 0.02, 'layout shift ' + r.cls.toFixed(4));
    const late = asked.filter((a) => /\/(desk|vent|attic|out|evening|leave)-/.test(a) || a.indexOf(side === 'wide' ? 'phone/' : 'wide/') === 0);
    ok(w + 'x' + h + ': at the top only this layout\'s first shots are fetched', asked[0] === side + '/street-00.webp' && late.length === 0, late.slice(0, 4).join(' ') || asked.length + ' files');
    await ctx.close();
  }
}

// ---- motion off and data saving: one still per shot, the words still told
async function still(browser, url, ok) {
  for (const [name, o] of [['motion off', { more: { reducedMotion: 'reduce' } }], ['data saving', { init: () => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true, effectiveType: '4g' }), configurable: true }) }]]) {
    const { ctx, page, errs, asked } = await open(browser, url, o);
    const end = await page.evaluate(() => Math.round(window.__inspyxFilm._posOf([4, 'h'])));
    const bad = [], us = new Map();
    for (let y = 0; y <= end; y += 200) {
      await goTo(page, y);
      const r = await page.evaluate(LOOK);
      bad.push(...r.bad.filter((b) => !/covers/.test(b)));
      if (r.shot && r.shot !== 'attic') { const set = us.get(r.shot) || new Set(); set.add(Math.round(r.u * 100)); us.set(r.shot, set); }
    }
    const frames = asked.filter((a) => /-\d\d\.webp$/.test(a)), per = {};
    for (const a of new Set(frames)) { const k = a.replace(/-\d\d\.webp$/, ''); per[k] = (per[k] || 0) + 1; }
    if (name === 'data saving') delete per['phone/street'];
    ok('a phone with ' + name + ': one picture a shot, fetched and shown, and nothing blank', bad.length === 0 && Object.values(per).every((n) => n === 1) && errs.length === 0, bad.slice(0, 3).join(' ; ') + ' ' + JSON.stringify(per) + errs.join('|'));
    if (name === 'motion off') {
      await goTo(page, 0); const a = await page.screenshot(); await page.waitForTimeout(900); const b = await page.screenshot();
      ok('a phone with motion off: nothing moves by itself', a.equals(b), a.length + ' / ' + b.length);
    }
    await ctx.close();
  }
}

// ---- the keyboard, the Skip link and the sound button
async function controls(browser, url, ok) {
  for (const [w, h, desktop] of [SIZES[0], SIZES[3]]) {
    const { ctx, page, errs } = await open(browser, url, { w, h, desktop });
    const order = await page.evaluate(() => ({
      positive: [...document.querySelectorAll('[tabindex]')].filter((e) => e.tabIndex > 0).length,
      film: document.querySelectorAll('.film a, .film button, .film input, .film [tabindex]').length,
      hidden: document.querySelector('.film').getAttribute('aria-hidden'),
      scenes: [...document.querySelectorAll('[data-scene]')].map((e) => e.getAttribute('data-scene')).join(''),
      want: [...document.querySelectorAll('a[href], button, input, select, textarea, summary')].filter((e) => !e.disabled && e.tabIndex >= 0 && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').slice(0, 8).map((e) => e.outerHTML.slice(0, 80))
    }));
    const got = [];
    for (let i = 0; i < order.want.length; i++) { await page.keyboard.press('Tab'); got.push(await page.evaluate(() => document.activeElement.outerHTML.slice(0, 80))); }
    ok(w + 'x' + h + ': Tab goes through the page in its own order, and the film holds nothing to focus', order.positive === 0 && order.film === 0 && order.hidden === 'true' && order.scenes === '01234' && got.join() === order.want.join(), got.map((g) => g.slice(0, 30)).join(' > '));
    await goTo(page, 0);
    const snd = await page.evaluate(() => { const b = document.querySelector('[data-snd]'), r = b.getBoundingClientRect(); return { shown: r.width >= 40 && r.height >= 40 && !b.hidden, label: b.getAttribute('aria-label') || b.textContent.trim(), on: b.getAttribute('aria-pressed') }; });
    await page.click('[data-snd]');
    /* (the button says so in the film's next frame) */
    await page.waitForFunction(() => document.querySelector('[data-snd]').getAttribute('aria-pressed') === 'true', null, { timeout: 3000 }).catch(() => {});
    const after = await page.evaluate(() => document.querySelector('[data-snd]').getAttribute('aria-pressed'));
    ok(w + 'x' + h + ': the sound button is there, named, off until asked, and turns on', snd.shown && !!snd.label && snd.on !== 'true' && after === 'true', JSON.stringify(snd) + ' then ' + after);
    await page.click('[data-snd]');
    await goTo(page, 0);
    await page.click('a[href="#tour-h"]'); await page.waitForTimeout(700);
    const skip = await page.evaluate(() => ({ top: Math.round(document.querySelector('#tour-h').getBoundingClientRect().top), h: innerHeight }));
    ok(w + 'x' + h + ': "Skip the story" lands on the tour', skip.top >= 0 && skip.top < skip.h / 2 && errs.length === 0, JSON.stringify(skip) + errs.join('|'));
    await ctx.close();
  }
}

// ---- what a visitor downloads (read from the files the site serves)
async function weight(browser, url, ok) {
  const text = fs.readFileSync(path.join(ROOT, 'assets', 'film', 'config.js'), 'utf8');
  const F = JSON.parse(text.slice(text.indexOf('window.__gwFilm = ') + 18).trim().replace(/;$/, ''));
  const size = (p) => { try { return fs.statSync(path.join(ROOT, 'assets', 'film', p)).size; } catch (e) { return -1; } };
  const over = [];
  let story = 0;
  for (const side of ['wide', 'phone']) for (const s of F.shots) {
    const C = s.clip && s.clip[side], name = (k) => side + '/' + s.id + '-' + String(k).padStart(2, '0') + '.webp';
    const files = [...new Set(s.keys[side].map((key, k) => name(key.pic != null ? key.pic : k)))];
    if (C) for (let i = 0; i < C.sheets; i++) files.push(side + '/' + s.id + '-sheet' + i + '.webp');
    const each = files.map(size), total = each.reduce((a, b) => a + b, 0);
    if (side === 'phone') story += total;
    if (each.some((n) => n < 0) || total > 1500000 || s.keys[side].length !== s.frames[side]) over.push(side + '/' + s.id + ' ' + total);
  }
  ok('every picture the film names is there, and no shot is over 1.5 MB', over.length === 0, over.join(', '));
  ok('a phone\'s whole story is 6 MB of pictures at most', story <= 6000000, String(story));
  const first = [size('wide/street-00.webp'), size('phone/street-00.webp')];
  ok('the first picture is under 300 kB on a computer and 150 kB on a phone', first.every((n) => n > 0) && first[0] <= 300000 && first[1] <= 150000, first.join(' / '));
  const shots = Object.values(F.screens).map((s) => [s.file, size('screens/' + s.file)]);
  ok('each app screen is there and 250 kB at most', shots.every((s) => s[1] > 0 && s[1] <= 250000), shots.map((s) => s.join(' ')).join(', '));
  const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const vs = [...page.matchAll(/\/assets\/film\/[^"\s]*\?v=([\w.-]+)/g)].map((m) => m[1]);
  ok('the page asks for the film\'s current version everywhere', vs.length >= 5 && vs.every((v) => v === F.v), F.v + ' vs ' + vs.join(' '));
  const js = /assets\/(home\.min\.[0-9a-f]+\.js)/.exec(page)[1], n = fs.statSync(path.join(ROOT, 'assets', js)).size;
  ok('the home page\'s script is 160 kB at most', n <= 160000, js + ' ' + n);
}

// ---- the voices (tools/check_voice.js): silent until asked, the button, and failing safely. The lines' timing against
// the cards is measured in real time and takes five minutes more: node tools/check_voice.js
async function voice(browser, url, ok) { for (const part of ['voiceSilent', 'voiceGuards', 'voiceButton', 'voiceButtonHides', 'voiceButtonClear', 'voiceStillButton']) await VOICE[part](browser, url, ok); }

const PARTS = { weight, opening, controls, still, rest, shots, voice };
async function film(browser, url, ok) {
  for (const [name, part] of Object.entries(PARTS)) {
    const t = Date.now();
    await part(browser, url, ok);
    console.log('      (' + name + ': ' + Math.round((Date.now() - t) / 1000) + ' s)');
  }
}
module.exports = film;
Object.assign(module.exports, PARTS);

if (require.main === module) {
  const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
  const url = process.env.URL || 'http://localhost:4173/';
  let failed = 0;
  const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
  (async () => {
    const browser = await engine.launch(), t = Date.now();
    console.log('browser: ' + engine.name() + ' ' + browser.version());
    await (process.argv[2] ? PARTS[process.argv[2]] : film)(browser, url, ok);
    await browser.close();
    console.log((failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall the film\'s checks passed') + ' (' + Math.round((Date.now() - t) / 1000) + ' s)');
    process.exit(failed ? 1 : 0);
  })().catch((e) => { console.error(e); process.exit(1); });
}

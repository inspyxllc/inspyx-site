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
  // (the home page's three scenes are live, tools/scenes, and checked by tools/check_scenes.js. These checks are of the
  // film's own telling of them, which is what stands where a scene's script cannot be had: the scenes stand aside here)
  await page.addInitScript(() => { window.__gwNoScenes = true; });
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
  // on a short phone the page's card has folded: it never covers the screen in the cab or at the desk
  if (s && /^(cab|desk)$/.test(s.shot.id) && innerWidth < innerHeight && innerHeight <= 700 && sn && sn.a > 0.5) {
    const card = document.querySelector('[data-scene="' + (s.shot.id === 'cab' ? 1 : 2) + '"] [data-card]'), r = card.getBoundingClientRect(), k = f._box4(sn.pts);
    const x = Math.min(r.right - box.left, k.x1) - Math.max(r.left - box.left, k.x0), y = Math.min(r.bottom - box.top, k.y1) - Math.max(r.top - box.top, k.y0);
    // (the card at its place; while it still rides up from below it passes over the picture as the page scrolls)
    if (+getComputedStyle(card).opacity > 0.6 && r.top <= parseFloat(getComputedStyle(card).top) + 2 && x > 3 && y > 3) out.bad.push('the page\'s card covers the screen by ' + Math.round(x) + 'x' + Math.round(y));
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
const goTo = (page, y) => page.evaluate(async (y) => { window.scrollTo(0, y); const f = window.__inspyxFilm; f.settle(); await Promise.race([f.rest(), new Promise((r) => setTimeout(r, 400))]); for (let i = 0; i < 40 && f._fade; i++) await new Promise((r) => setTimeout(r, 25));
  // (and for a short phone's card to have folded or unfolded)
  const folding = document.getAnimations().filter((a) => a.transitionProperty && a.effect.target.closest && a.effect.target.closest('.card.can-fold'));
  if (folding.length) await Promise.race([Promise.all(folding.map((a) => a.finished.catch(() => 0))), new Promise((r) => setTimeout(r, 600))]); }, y);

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

// ---- one unbroken scroll, as a trackpad does it, over the whole film, down and up, slowly and fast: in every shot that
// moves, the picture is where the scroll is, all the way, never jumping, and it rests there
async function scrolling(browser, url, ok) {
  for (const [w, h, desktop] of [[1280, 720, true], [390, 844]]) {
    const { ctx, page, errs } = await open(browser, url, { w, h, desktop });
    for (const [pace, pps] of [['slowly', 600], ['fast', 2200]]) {
      const r = await page.evaluate(async (pps) => {
        const f = window.__inspyxFilm, frame = () => new Promise((r) => requestAnimationFrame(r)), MOVE = /^(street|cab|desk|vent|out)$/;
        const end = Math.round(f._posOf([4, 760])) + 40, bad = [], seen = new Set();
        const note = (k) => { if (bad.length < 6) bad.push(k); };
        for (const [a, b, way] of [[0, end, 'down'], [end, 0, 'up']]) {
          window.scrollTo(0, a); await new Promise((r) => setTimeout(r, 900));
          const t0 = performance.now(), ms = Math.abs(b - a) / pps * 1000;
          let was = null, prevY = a;
          for (;;) {
            const k = Math.min(1, (performance.now() - t0) / ms), y = a + (b - a) * k;
            window.scrollTo(0, y);
            await frame(); await frame();
            const s = f._shotNow, at = f._shotAt(window.scrollY), before = f._shotAt(prevY);
            prevY = window.scrollY;
            // (the frame drawn is this scroll place's or the one a frame ago)
            const near = [at, before].filter((x) => x.shot === s.shot);
            if (MOVE.test(at.shot.id)) {
              seen.add(at.shot.id);
              if (!near.length) { if (Math.min(at.u, before.u) > 1.5) note(way + ': ' + s.shot.id + ' shows at ' + Math.round(y) + ', the scroll is in ' + at.shot.id + ' ' + at.u.toFixed(1)); }
              else if (Math.min(...near.map((x) => Math.abs(x.u - s.u))) > 1.5) note(way + ': ' + s.shot.id + ' at ' + Math.round(y) + ' is on frame ' + s.u.toFixed(1) + ', the scroll on ' + at.u.toFixed(1));
              if (pps < 1000 && was && was.shot === s.shot && Math.abs(s.u - was.u) > 3) note(way + ': ' + s.shot.id + ' jumps ' + was.u.toFixed(1) + ' to ' + s.u.toFixed(1) + ' at ' + Math.round(y));
            }
            was = { shot: s.shot, u: s.u };
            if (k >= 1) break;
          }
        }
        // at rest, in the middle of each moving shot, reached by a scroll that stops there
        for (const id of ['street', 'cab', 'desk', 'vent', 'out']) {
          const shot = f._shots().find((x) => x.id === id), y = Math.round((f._posOf(shot.from) + f._posOf(shot.to)) / 2);
          for (let c = window.scrollY, i = 1; i <= 30; i++) { window.scrollTo(0, c + (y - c) * i / 30); await frame(); }
          await new Promise((r) => setTimeout(r, 1200));
          const s = f._shotNow, at = f._shotAt(window.scrollY);
          if (s.shot !== at.shot || Math.abs(s.u - at.u) > 1.5) note('at rest at ' + y + ': ' + s.shot.id + ' ' + s.u.toFixed(1) + ', the scroll is at ' + at.shot.id + ' ' + at.u.toFixed(1));
        }
        return { bad, seen: [...seen] };
      }, pps);
      ok(w + 'x' + h + ': scrolled ' + pace + ' in one go, down and up, every moving shot follows the scroll and rests where it stops', r.bad.length === 0 && r.seen.length === 5 && errs.length === 0, r.bad.join(' ; ') || r.seen.join(' '));
    }
    await ctx.close();
  }
}

// ---- every booking the office takes is seen on its tablet: each of the desk's moments lies inside the desk's own shot
async function moments(browser, url, ok) {
  for (const [w, h, desktop] of [[1440, 900, true], [1280, 720, true], [390, 844]]) {
    const { ctx, page } = await open(browser, url, { w, h, desktop });
    const r = await page.evaluate(() => { const f = window.__inspyxFilm; return [0, 1, 2, 3].map((k) => f._shotAt(f.deskMoment(k)).shot.id); });
    ok(w + 'x' + h + ': every one of the office moments is reached with the tablet in the picture', r.every((x) => x === 'desk'), r.join(' '));
    await ctx.close();
  }
}

// ---- a live app screen is only ever on a phone that is in the picture: at that picture's own corners, as strong as
// that picture, and never a second one. Scrolled down and up the whole film, resting at the office's and the attic's
// moments, every frame sampled
async function screens(browser, url, ok) {
  for (const [w, h, desktop] of [[1440, 900, true], [390, 844]]) {
    const { ctx, page } = await open(browser, url, { w, h, desktop });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, frame = () => new Promise((r) => requestAnimationFrame(r)), bad = [], layers = [];
      let count = 0, worst = 0;
      const blit = f._blit, draw = f._draw;
      f._draw = function (...a) { layers.length = 0; return draw.apply(this, a); };
      f._blit = function (...a) { const out = blit.apply(this, a); if (a[0] === this._ctx && this._placed) layers.push({ src: a[1].src, a: a[6], R: this._placed[this._placed.length - 1] }); return out; };
      const note = (k) => { if (bad.length < 8 && !bad.some((b) => b.slice(0, 30) === k.slice(0, 30))) bad.push(k); count++; };
      const look = () => {
        const s = f._shotNow, sn = f._screenNow, els = [...document.querySelectorAll('.film-screen')].filter((e) => e.style.visibility === 'visible' && +e.style.opacity > 0.01);
        if (els.length > 1) note('two live screens at ' + Math.round(window.scrollY));
        if (!s || !layers.length || f._fade || s.shot.id === 'leave') return;
        const where = s.shot.id + ' ' + s.u.toFixed(2);
        const keys = f._keys(s.shot), H = f._Hc, W = f._W;
        let seen = 0; const pts = [[0, 0], [0, 0], [0, 0], [0, 0]];
        layers.forEach((l, i) => {
          const k = +/-(\d+)\.webp/.exec(l.src)[1], key = keys[k] && keys[k].quad ? keys[k] : keys.find((x) => x.pic === k && x.quad);
          if (!key) return;
          const q = [0, 1, 2, 3].map((j) => [l.R.x + key.quad[2 * j] * l.R.w, l.R.y + key.quad[2 * j + 1] * l.R.h]);
          if ((q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4 > H) return;    // the phone is out of the picture
          const weight = l.a * (layers[i + 1] ? 1 - layers[i + 1].a : 1);
          seen += weight; q.forEach((p, j) => { pts[j][0] += p[0] * weight; pts[j][1] += p[1] * weight; });
        });
        const on = sn && els.length;
        if (!on) return;
        if (seen < 0.004) return note('a live screen (' + sn.screen + ') with no phone in the picture, ' + where);
        const off = Math.max(...pts.map((p, j) => Math.hypot(p[0] / seen - sn.pts[j][0], p[1] / seen - sn.pts[j][1])));
        worst = Math.max(worst, off);
        if (off > 2) note('the screen is ' + off.toFixed(0) + ' px off its phone, ' + where);
        if (sn.w >= 72 && Math.abs(sn.a - Math.min(1, seen)) > 0.02) note('the screen is at ' + sn.a.toFixed(2) + ', its picture at ' + seen.toFixed(2) + ', ' + where);
      };
      const stops = [0, 1, 2, 3].map((k) => f.deskMoment(k)).concat([0.105, 0.265, 0.45, 0.7, 0.95].map((u) => f.talkScroll(u))).sort((a, b) => a - b);
      const end = Math.round(f._posOf([4, 'h']));
      let y = 0;
      for (const to of stops.concat(end, 0)) {
        const from = y, ms = Math.abs(to - from) / 900 * 1000, t0 = performance.now();
        for (;;) { const k = Math.min(1, (performance.now() - t0) / Math.max(1, ms)); window.scrollTo(0, from + (to - from) * k); await frame(); look(); if (k >= 1) break; }
        for (const t1 = performance.now(); to && to !== end && performance.now() - t1 < 1500;) { await frame(); look(); }
        y = to;
      }
      f._blit = blit; f._draw = draw;
      return { bad, count, worst };
    });
    ok(w + 'x' + h + ': a live screen only on a phone in the picture, at its corners and as strong as it, never two', r.count === 0, r.count ? r.count + ' frames: ' + r.bad.join(' ; ') : 'corners within ' + r.worst.toFixed(2) + ' px');
    await ctx.close();
  }
}

// ---- where a scene's speech or booking card can be read in full, the page's own card of that scene can too
async function words(browser, url, ok) {
  for (const [w, h, desktop] of [[1440, 900, true], [1280, 720, true], [390, 844], [375, 667]]) {
    const { ctx, page } = await open(browser, url, { w, h, desktop });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, frame = () => new Promise((r) => requestAnimationFrame(r)), bad = [], seen = {};
      const places = [0, 1, 2].map((k) => f.callMoment(k)).concat([0, 1, 2, 3].map((k) => f.deskMoment(k)), [0.105, 0.265, 0.45, 0.7, 0.95].map((u) => f.talkScroll(u)));
      for (let y = 400; y < f._posOf([4, 240]) + 200; y += 90) places.push(y);
      places.sort((a, b) => a - b);
      for (const y of places) {
        for (let c = window.scrollY, i = 1; i <= 3; i++) { window.scrollTo(0, c + (y - c) * i / 3); await frame(); }
        await Promise.race([f.rest(), new Promise((r) => setTimeout(r, 900))]);
        await frame(); await frame();
        const full = [...document.querySelectorAll('.fc')].some((e) => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.99; });
        if (!full) continue;
        // (the line that says who is ringing is not speech or a booking: it comes with the page's card)
        for (const [n, live] of [[1, (f._callLive || []).filter((t) => !/^(Incoming call|Mia answered)/.test(t))], [2, f._deskLive], [3, f._talkLive]]) {
          if (!live || !live.length) continue;
          const el = document.querySelector('[data-scene="' + n + '"] [data-card]'), h2 = el.querySelector('h2');
          const op = Math.min(+getComputedStyle(el).opacity, +getComputedStyle(h2).opacity);
          seen[n] = 1;
          if (op < 0.99) bad.push('scene ' + n + ' at ' + Math.round(y) + ': its card at ' + op.toFixed(2));
        }
      }
      return { bad, n: Object.keys(seen).length };
    });
    ok(w + 'x' + h + ': at rest wherever a speech or booking card is up, the page\'s card is whole', r.bad.length === 0 && r.n === 3, r.bad.slice(0, 8).join(' ; ') || r.n + ' scenes');
    await ctx.close();
  }
}

// ---- between two frames of a camera move, neither picture's edge may be seen: the step the upper (closer) one makes
// along each of its edges, against the steps a few lines further in, for every pair, a quarter, half and three
// quarters of the way
async function edges(browser, url, ok) {
  for (const [w, h, desktop] of [[1280, 720, true], [390, 844]]) {
    const { ctx, page } = await open(browser, url, { w, h, desktop });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, W = window.innerWidth, H = window.innerHeight, bad = [];
      let worst = 0, pairs = 0;
      const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d', { willReadFrequently: true }); };
      const C = mk(), U = mk(), blit = f._blit;
      for (const shot of f._shots().filter((x) => /^(street|cab|desk|vent|out)$/.test(x.id))) {
        f._load(shot);
        const n = f._count(shot);
        for (let i = 0; i < 300 && !Array.from({ length: n }, (_, k) => f._pics.get(f._url(shot, k))).every((p) => p && p.ok); i++) await new Promise((r) => setTimeout(r, 50));
        for (let k = 0; k + 1 < n; k++) for (const t of [0.25, 0.5, 0.75]) {
          const calls = [];
          f._blit = function (...a) { calls.push(a); return blit.apply(this, a); };
          const was = f._placed, cover = f._coverOf;
          f._coverOf = shot.id; f._placed = [];
          f._paint(C, W, H, shot, k + t, 1);
          const R = f._placed[1];
          f._blit = blit; f._placed = null;
          if (R) blit.call(f, U, ...calls[0].slice(1));
          f._placed = was; f._coverOf = cover;
          if (!R) continue;
          pairs++;
          const a = C.getImageData(0, 0, W, H).data, b = U.getImageData(0, 0, W, H).data;
          const D = (x, y) => { const i = 4 * (y * W + x); return (a[i] - b[i] + a[i + 1] - b[i + 1] + a[i + 2] - b[i + 2]) / 3; };
          const x0 = Math.max(0, Math.ceil(R.x)), x1 = Math.min(W, Math.floor(R.x + R.w)), y0 = Math.max(0, Math.ceil(R.y)), y1 = Math.min(H, Math.floor(R.y + R.h));
          // (an edge: where it lies, which way is in, and the pixels along it)
          for (const [name, at, dir, size, from, to, px] of [
            ['left', R.x, 1, W, y0, y1, (l, m) => D(l, m)], ['right', R.x + R.w, -1, W, y0, y1, (l, m) => D(l, m)],
            ['top', R.y, 1, H, x0, x1, (l, m) => D(m, l)], ['bottom', R.y + R.h, -1, H, x0, x1, (l, m) => D(m, l)]]) {
            const gap = dir > 0 ? at : size - at;
            if (gap < 4 || gap > size - 16 || to - from < 8) continue;
            const e = Math.round(at) + (dir > 0 ? 0 : -1);
            const step = (o) => { let s = 0, c = 0; for (let m = from; m < to; m += 2) { const i = e + dir * o; s += Math.abs(px(i + dir * 1, m) - px(i - dir * 2, m)); c++; } return s / c; };
            const extra = step(0) - Math.max(step(6), step(10));
            worst = Math.max(worst, extra);
            if (extra > 2) bad.push(shot.id + ' ' + (k + t) + ' ' + name + ' ' + extra.toFixed(1) + ' (' + Math.round(gap) + ' px in)');
          }
        }
      }
      return { bad: bad.length, some: bad.slice(0, 6), worst: worst, pairs: pairs };
    });
    ok(w + 'x' + h + ': between two frames of a camera move no edge of either picture shows (' + r.pairs + ' blends)', r.bad === 0 && r.pairs > 100, r.bad ? r.bad + ' edges, ' + r.some.join(' ; ') : 'worst step ' + r.worst.toFixed(2) + ' of 255');
    await ctx.close();
  }
}

// ---- every change of shot, scrolling down and up: the scene is left exactly as it stood (its live screen goes with its
// picture), it only fades and only grows, the new shot is on within the dissolve's first three quarters and stays
async function leaving(browser, url, ok) {
  for (const [w, h, desktop] of [[390, 844], [1440, 900, true]]) {
    const { ctx, page, errs } = await open(browser, url, { w, h, desktop });
    const end = await page.evaluate(() => Math.round(window.__inspyxFilm._posOf([4, 'h'])));
    const at = [];
    let last = null;
    for (let y = 0; y <= end; y += 60) {
      await goTo(page, y);
      const id = await page.evaluate(() => window.__inspyxFilm._shotNow.shot.id);
      if (last && id !== last.id) at.push([last.y, y]);
      last = { y, id };
    }
    const bad = [], done = [];
    // (well past the change either way: a camera held under a card crosses it late)
    for (const [from, to] of at.map((p) => [p[0], p[1] + 180]).concat(at.slice().reverse().map((p) => [p[1], p[0] - 180]))) {
      await goTo(page, from); await page.waitForTimeout(700);
      const r = await page.evaluate(async (to) => {
        const f = window.__inspyxFilm, frame = () => new Promise((r) => requestAnimationFrame(r));
        const was = { id: f._shotNow.shot.id, screen: f._screenNow && f._screenNow.a > 0.99 ? f._screenNow.screen : null };
        window.scrollTo(0, to);
        const t0 = performance.now(), seq = [], ids = [was.id];
        while (performance.now() - t0 < 2500) {
          await frame();
          const id = f._shotNow.shot.id;
          if (id !== ids[ids.length - 1]) ids.push(id);
          if (f._leaveNow) seq.push(Object.assign({ t: performance.now() }, f._leaveNow));
        }
        return { was, ids, seq };
      }, to);
      const name = r.ids.join('>'), q = r.seq;
      done.push(name);
      if (r.ids.length === 1 || !q.length) continue;   // (no change from here, or a change that is no dissolve)
      if (r.ids.length > 2) bad.push(name + ': went back and forth');
      if (r.was.screen && q[0].screen !== r.was.screen) bad.push(name + ': left with ' + q[0].screen + ', stood with ' + r.was.screen);
      for (let i = 1; i < q.length; i++) {
        if (q[i].a > q[i - 1].a + 0.001) bad.push(name + ': came back');
        if (q[i].scale < q[i - 1].scale - 0.001) bad.push(name + ': zoom snapped back ' + q[i - 1].scale.toFixed(3) + ' > ' + q[i].scale.toFixed(3));
      }
      // the walk out into the evening is one camera: nothing grows; and he leaves the attic with the marked photo
      if ((name === 'out>evening' || name === 'evening>out') && q.some((x) => Math.abs(x.scale - 1) > 0.001)) bad.push(name + ': grown, so the truck shows twice');
      if (name === 'out>evening' && q.some((x) => x.u < x.last)) bad.push(name + ': left from frame ' + q[0].u.toFixed(1) + ', not the walk\'s end');
      if (name === 'attic>out' && q[0].screen !== 'attic-marked') bad.push(name + ': left the attic with ' + q[0].screen);
      if (q[q.length - 1].t - q[0].t > 330) bad.push(name + ': the old scene stays ' + Math.round(q[q.length - 1].t - q[0].t) + ' ms');
    }
    ok(w + 'x' + h + ': every change of shot, down and up, leaves the scene as it stood, only forward, and lets it go in time', bad.length === 0 && done.some((d) => d === 'desk>vent') && done.some((d) => d === 'vent>desk') && errs.length === 0, [...new Set(bad)].slice(0, 6).join(' ; ') || done.join(' '));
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
    // (Safari's Tab key stops at the boxes only, and Option+Tab stops at everything, as in check_home.js)
    const tab = browser.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab';
    for (let i = 0; i < order.want.length; i++) { await page.keyboard.press(tab); got.push(await page.evaluate(() => document.activeElement.outerHTML.slice(0, 80))); }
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

const PARTS = { weight, opening, controls, still, rest, shots, scrolling, moments, screens, words, edges, leaving, voice };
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

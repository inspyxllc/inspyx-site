// The live scenes in the home page (tools/scenes/): start, rise, catch-up, leave, come back, press, Replay, motion off,
// scrolling never trapped, no blank device, and the canvas never cleared while a picture is on its way. The page is
// scrolled as a person does it, in small steps, never by a jump.
// usage: URL=http://localhost:4173/ node tools/check_scenes.js [WxH ...]      BROWSER=webkit for Safari's engine
'use strict';
const pw = require('playwright');

const URL_ = process.env.URL || 'http://localhost:4173/';
const ENGINE = process.env.BROWSER || 'chromium';
const SIZES = process.argv.slice(2).length ? process.argv.slice(2) : ['1440x900', '1211x908', '1024x768', '390x844', '375x667'];
// what a press does in each live scene: what is pressed, and what the device then says
const LIVE = {
  business: { n: 2, shot: 'desk', button: '[data-day="22"]', says: /Jan 22/, mark2: 'booked' },
  mia: { n: 1, shot: 'cab', button: '[data-act="done"]', says: /Mark as not done/, mark2: 'price' },
  // (his attic runs half a minute, and its shot goes on a little past its section)
  attic: { n: 3, shot: 'attic', button: '[data-room="13"]', says: /Attic › Roof deck/, mark2: 'zoom', ends: 40000, past: 520 },
  // (the report's stretch ends where his truck pulls away, and the evening stays behind it; its clip is playing at rest)
  report: { n: 4, shot: 'evening', button: '[data-play]', reads: '[data-play]', says: /Play the video/, mark2: 'leak', stays: true }
};
const NAMES = (process.env.SCENES || 'mia,business,attic,report').split(',');

let failed = 0, S = null;
const ok = (name, good, note) => { if (!good) failed++; console.log((good ? '  ok   ' : '  FAIL ') + name + (good || note === undefined ? '' : ' -> ' + JSON.stringify(note))); };

async function open(browser, w, h, opts, before) {
  const wide = w >= 960 && h >= 520;
  const o = Object.assign({ viewport: { width: w, height: h }, hasTouch: !wide }, opts);
  if (!wide && ENGINE === 'chromium') o.isMobile = true;
  const ctx = await browser.newContext(o), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route('**/_vercel/**', (r) => r.fulfill({ body: '', contentType: 'application/javascript' }));
  await page.addInitScript((n) => { window.__n = n; }, S.n);
  if (before) await before(page);
  await page.goto(URL_, { waitUntil: 'load' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' }).catch(() => {});
  await page.waitForTimeout(1200);
  return { ctx, page, errors, wide };
}

// the state of the first live scene and where the scroll is in its stretch
const info = (page) => page.evaluate(() => {
  const f = window.__inspyxFilm, x = f._lv && f._lv.of(window.__n), q = f._scn.find((s) => s.n === window.__n), at = f._shotAt(f._lastFs);
  const marks = f._lvMarks(window.__n, q.h), e = scrollY + f._V - q.top;
  const h = window.__n === 4 ? Math.round(f._repMarks()[1] - (q.top - f._V)) : q.h;
  const seen = x ? [...x.root.querySelectorAll('*')].filter((n) => { const c = getComputedStyle(n), r = n.getBoundingClientRect(); return c.visibility === 'visible' && c.display !== 'none' && r.width > 0 && r.height > 0; }).length : 0;
  return {
    y: scrollY, e: Math.round(e), h, marks, top0: q.top - f._V, shot: at && at.shot.id, ready: !!x && x.ready,
    state: x ? x.state : null, t: x ? x.director.time() : 0, seg: x && x.director.seg ? x.director.seg.name : null, done: x ? x.director.done : true,
    seen: x ? x.seen : false, k: x ? x.k : 0, visible: seen, hostSeen: x ? x.host.style.visibility === 'visible' : false,
    replay: x ? getComputedStyle(x.root.querySelector('[data-replay]')).visibility === 'visible' && !x.root.querySelector('[data-replay]').hidden : false
  };
});

// wheel-sized steps at a reading pace (about 400 px a second), to e px into the scene's stretch
async function scrollTo(page, e, step = 40, gap = 100) {
  const i = await info(page), to = Math.round(i.top0 + e);
  let y = i.y;
  if (Math.abs(to - y) > 700) { y = to + (to > y ? -500 : 500); await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(500); }
  while (Math.abs(to - y) > 0.5) { y += Math.max(-step, Math.min(step, to - y)); await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(gap); }
}

const until = async (page, test, ms = 4000) => { const t0 = Date.now(); let i = await info(page); while (!test(i) && Date.now() - t0 < ms) { await page.waitForTimeout(100); i = await info(page); } return i; };
const centre = (page, sel) => page.evaluate((sel) => { const n = window.__inspyxFilm._lv.of(window.__n).root.querySelector(sel); if (!n) return null; const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);

// every frame from here on: where the device is, where the picture's own device is drawn, and whether anything is blank
const watch = (page) => page.evaluate(() => {
  const S = window.__watch = [];
  const f = window.__inspyxFilm, cv = f._cv, g = document.createElement('canvas'); g.width = g.height = 8;
  const gx = g.getContext('2d', { willReadFrequently: true });
  (function one() {
    if (window.__watch !== S) return;
    const x = f._lv && f._lv.of(window.__n);
    gx.clearRect(0, 0, 8, 8); gx.drawImage(cv, 0, 0, 8, 8);
    const d = gx.getImageData(0, 0, 8, 8).data;
    let empty = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) empty++;
    const s = { empty, state: x ? x.state : null, on: false };
    if (x && x.state !== 'off') {
      const dev = x.root.querySelector('.device'), r = dev.getBoundingClientRect(), c = x.host.getBoundingClientRect(), q = x.p.L.quad;
      const xs = q.map((p) => p[0] + c.left), ys = q.map((p) => p[1] + c.top);
      Object.assign(s, { on: +x.host.style.opacity > 0.05, op: +x.host.style.opacity, box: [r.left, r.top, r.width, r.height], quad: [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)],
        words: (x.root.querySelector('.screen').innerText || '').trim().length, t: x.director.time() });
    }
    S.push(s);
    requestAnimationFrame(one);
  })();
});
const watched = (page) => page.evaluate(() => { const s = window.__watch; window.__watch = null; return s; });

async function size(browser, name) {
  const [w, h] = name.split('x').map(Number);
  console.log('\n' + ENGINE + ' ' + name);
  const { ctx, page, errors, wide } = await open(browser, w, h);

  await scrollTo(page, 0);
  let i = await until(page, (i) => i.ready, 8000);
  ok('the scene\'s files load after the first paint', i.ready);
  await page.waitForTimeout(500);
  i = await info(page);
  ok('before its first mark nothing of the layer is seen or reached', i.state === 'off' && i.visible === 0, i);

  // (a mouse that moves about before the scene has ever been placed, as a visitor's does)
  if (wide) { await page.mouse.move(w * 0.8, h * 0.6); await page.mouse.move(w * 0.7, h * 0.5, { steps: 5 }); }
  await watch(page);
  // (long tasks: only Chromium reports them)
  await page.evaluate(() => { window.__long = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { const x = window.__inspyxFilm._lv.of(window.__n); if (x.state === 'up') window.__long.push(Math.round(e.duration)); })).observe({ type: 'longtask' }); } catch (e) { /* not here */ } });
  await scrollTo(page, i.marks[0] + 30);
  i = await until(page, (i) => i.state === 'up');
  ok('it starts at its first mark', i.state === 'up' && i.seg === 'main' && i.t < 2, i);
  await page.waitForTimeout(1900);
  const rise = await watched(page), on = rise.filter((s) => s.on);
  const first = on[0];
  const off = first ? Math.max(...first.box.map((v, k) => Math.abs(v - first.quad[k]))) : 1e9;
  ok('the device rises out of the picture\'s own device, with no jump', off < 0.06 * Math.max(w, h), { off: Math.round(off), first });
  let jump = 0;
  for (let k = 1; k < on.length; k++) if (on[k].t < 1.05) jump = Math.max(jump, Math.abs(on[k].box[2] - on[k - 1].box[2]) / w);
  ok('the rise is a move, not a cut', on.length > 10 && jump < 0.3, { frames: on.length, jump });
  const long = await page.evaluate(() => window.__long);
  ok('no long task while the device rises', !long.length, long);
  ok('the canvas is never empty', rise.every((s) => !s.empty), rise.filter((s) => s.empty).length);
  ok('the device is never blank', on.every((s) => s.words > 20), on.filter((s) => s.words <= 20).length);

  // read on past the next mark: it catches up, to that beat
  i = await info(page);
  const t1 = i.t, at1 = Date.now();
  await scrollTo(page, i.marks[1] + 20);
  await page.waitForTimeout(1500);
  i = await info(page);
  const booked = await page.evaluate((m) => window.__inspyxFilm._lv.of(window.__n).def.beats.find((b) => b.name === m).at, S.mark2);
  const wall = (Date.now() - at1) / 1000;
  ok('scrolled past the next mark it catches up', i.t >= Math.min(booked, t1 + 1.3 * wall), { from: t1, to: i.t, wall, booked });

  await scrollTo(page, i.marks[2] + 20);
  i = await until(page, (i) => i.done, S.ends || 25000);
  const live = await page.evaluate(() => { const x = window.__inspyxFilm._lv.of(window.__n); return x.p.api.isLive === true && x.director.time() >= x.director.seg.dur; });
  ok('it plays to its end and rests, live', i.state === 'up' && i.done && i.seen && live, i);
  const clear = await page.evaluate(() => {
    const x = window.__inspyxFilm._lv.of(window.__n), r = x.root.querySelector('.device').getBoundingClientRect(), c = x.card.getBoundingClientRect();
    return { device: [r.left, r.top, r.right, r.bottom].map(Math.round), card: [c.left, c.top, c.right, c.bottom].map(Math.round), head: x.card.classList.contains('lv-head') };
  });
  ok('at rest the device keeps clear of the page\'s card and stays in the window', (wide ? clear.device[0] >= clear.card[2] : clear.head && clear.device[1] >= clear.card[3] - 2) && clear.device[2] <= w && clear.device[3] <= h, clear);
  const marks = await page.evaluate(() => document.documentElement.className);
  ok('the scene\'s classes stay on its own layer', !/\b(phone|short|slim|playing|zoomed)\b/.test(marks), marks);

  // scrolling over the device moves the page
  i = await info(page);
  const c = await centre(page, '.device');
  const y0 = i.y;
  if (wide) { await page.mouse.move(c[0], c[1]); await page.mouse.wheel(0, 90); }
  else if (ENGINE === 'chromium') { const cdp = await ctx.newCDPSession(page); await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(c[0]), y: Math.round(c[1]), yDistance: -90, gestureSourceType: 'touch', speed: 400 }); }
  else await page.evaluate(() => window.scrollBy(0, 90));   // (WebKit here takes no synthetic touch: the styles are checked below)
  await page.waitForTimeout(500);
  i = await info(page);
  ok('scrolling over the device moves the page', i.y > y0 + 30, { from: y0, to: i.y });
  const styles = await page.evaluate(() => { const r = window.__inspyxFilm._lv.of(window.__n).root; return { touch: getComputedStyle(r.querySelector('.device')).touchAction, inner: [...r.querySelectorAll('.scroll')].map((n) => getComputedStyle(n).overflowY) }; });
  ok('until pressed, nothing in the device scrolls or takes the finger', styles.touch === 'pan-y' && styles.inner.every((v) => v === 'hidden'), styles);

  // a press: the visitor's own turn
  const P = S;
  const at = await centre(page, P.button);
  // (the pointer arrives, then presses, as a hand does: WebKit can miss a click made in the same instant as the move)
  if (wide) { await page.mouse.move(at[0], at[1]); await page.waitForTimeout(250); await page.mouse.click(at[0], at[1]); } else await page.touchscreen.tap(at[0], at[1]);
  // (up to 3 s: a busy machine can be slow to hand a click over)
  const screen = () => page.evaluate((sel) => { const r = window.__inspyxFilm._lv.of(window.__n).root; return sel ? r.querySelector(sel).getAttribute('aria-label') : r.querySelector('.screen').innerText; }, P.reads);
  let said = await screen();
  for (let n = 0; n < 30 && !P.says.test(said); n++) { await page.waitForTimeout(100); said = await screen(); }
  await page.waitForTimeout(700);
  ok('a press in the device does its thing', P.says.test(said), said.slice(0, 80));
  const under = await page.evaluate(() => getComputedStyle(window.__inspyxFilm._lv.of(window.__n).root.querySelector('.scroll') || document.body).overscrollBehaviorY);
  ok('a screen that scrolls hands back to the page at its ends', under === 'auto', under);
  const y1 = (await info(page)).y;
  await page.keyboard.press('PageDown'); await page.waitForTimeout(700);
  ok('the keys move the page', (await info(page)).y > y1 + 100, y1);

  // gone past its end: down into the picture, and nothing of it left over the next shot
  await scrollTo(page, i.marks[2]);
  i = await until(page, (i) => i.state === 'up' && i.done);
  await watch(page);
  await scrollTo(page, i.h + (S.past || 160));
  i = await until(page, (i) => i.state === 'off');
  const down = await watched(page);
  ok('past its end the device goes back into the picture', down.some((s) => s.state === 'down') && i.state === 'off', i.state);
  ok('the canvas is never empty on the way', down.every((s) => !s.empty));
  await scrollTo(page, i.h + (S.past || 160) + 740);
  await page.waitForTimeout(600);
  i = await info(page);
  ok('nothing of it is left over the next shots', i.state === 'off' && i.visible === 0 && (S.stays || i.shot !== S.shot), i);
  const run = await running(page);
  ok('gone, nothing of it goes on running', !run.changes && !run.playing, run);

  // back again: finished and live, with Replay
  await scrollTo(page, i.marks[2]);
  i = await until(page, (i) => i.state === 'up' && i.done);
  ok('scrolled back to, it is there finished and live', i.state === 'up' && i.seg === 'live' && i.replay, i);
  const r = await centre(page, '[data-replay]');
  if (wide) await page.mouse.click(r[0], r[1]); else await page.touchscreen.tap(r[0], r[1]);
  await page.waitForTimeout(600);
  i = await info(page);
  ok('Replay plays it again', i.seg === 'main' && i.t > 0 && i.t < 3, i);

  // back above its first mark: gone, and there again on the way down
  await scrollTo(page, i.marks[0] - 150);
  i = await until(page, (i) => i.state === 'off');
  ok('above its first mark the device goes back', i.state === 'off' && i.visible === 0, i);
  await scrollTo(page, i.marks[0] + 60);
  i = await until(page, (i) => i.state === 'up');
  ok('and comes up again', i.state === 'up', i);

  ok('no errors on the page', !errors.length, errors);
  await ctx.close();

  // motion off: the finished, live screen, no clock and no rise
  const m = await open(browser, w, h, { reducedMotion: 'reduce' });
  await scrollTo(m.page, 0);
  i = await until(m.page, (i) => i.ready, 8000);
  await scrollTo(m.page, i.marks[0] + 120);
  await watch(m.page);
  i = await until(m.page, (i) => i.state === 'up' && i.done);
  await m.page.waitForTimeout(400);
  const still = (await watched(m.page)).filter((s) => s.on);
  ok('motion off: finished and live, at once', i.state === 'up' && i.seg === 'live' && !i.replay, i);
  ok('motion off: no rise', still.every((s) => Math.abs(s.box[2] - still[still.length - 1].box[2]) < 2), still.length);
  ok('motion off: no errors', !m.errors.length, m.errors);
  await m.ctx.close();
}

// what still happens inside the scene's layer over 1.2 s: changes to it, and videos or sounds playing
const running = (page) => page.evaluate(() => new Promise((done) => {
  const x = window.__inspyxFilm._lv.of(window.__n);
  let changes = 0;
  const seen = new MutationObserver((l) => { changes += l.length; });
  setTimeout(() => {
    seen.observe(x.root, { subtree: true, childList: true, attributes: true, characterData: true });
    setTimeout(() => { seen.disconnect(); done({ changes, playing: [...x.root.querySelectorAll('video, audio')].filter((m) => !m.paused).length }); }, 1200);
  }, 300);
}));

// sound on, from a real tap (a button of the check's own)
const soundOn = async (page) => {
  await page.evaluate(() => {
    const b = document.createElement('button');
    b.id = '__vtap'; b.textContent = 'sound';
    b.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;width:44px;height:44px;opacity:0.01';
    b.onclick = () => window.__inspyxFilm.sound(!window.__inspyxFilm._vo || !window.__inspyxFilm._vo.on);
    document.body.appendChild(b);
  });
  await page.click('#__vtap');
  for (let n = 0; n < 100; n++) { if (await page.evaluate(() => { const V = window.__inspyxFilm._vo; return !!(V && V.on && V.mode.call === 'voice'); })) return true; await page.waitForTimeout(100); }
  return false;
};
// the scene's lines as the voice logged them: how long each was heard, and how long it is
const spoken = (page, from = 0) => page.evaluate((from) => { const V = window.__inspyxFilm._vo; return V.log.slice(from).filter((e) => e.scene === 'call' && e.moment === -1).map((e) => ({ line: e.line, heard: e.ended == null ? null : Math.round((e.ended - e.start) * 100) / 100, len: Math.round(V.pl.lines[e.line].len * 100) / 100, how: e.how })); }, from);
const whole = (l) => l.heard != null && l.heard >= l.len - 0.25;
const sounding = (page) => page.evaluate(() => !!window.__inspyxFilm._vo.pl.busy());
const logged = (page) => page.evaluate(() => window.__inspyxFilm._vo.log.length);

/* the lines, the video, Replay and a picture that does not come */
async function manners(browser) {
  console.log('\n' + ENGINE + ' lines, video, Replay, a picture that does not come');
  let ctx, page, errors, i;
  const up = async (opts, before, w = 390, h = 844) => {
    ({ ctx, page, errors } = await open(browser, w, h, opts, before));
    await scrollTo(page, 0);
    return until(page, (i) => i.ready, 8000);
  };
  if (NAMES.includes('mia')) {
    S = LIVE.mia;
    i = await up({ reducedMotion: 'reduce' });
    await soundOn(page);
    await scrollTo(page, i.marks[0] + 120);
    const n = await page.evaluate(() => window.__mia.lines.length);
    let all = [];
    for (let k = 0; k < 400; k++) { all = await spoken(page); if (all.length >= n && all.every((l) => l.heard != null)) break; await page.waitForTimeout(100); }
    ok('motion off, sound on: every line plays to its end, once each, in order', all.length === n && all.every(whole) && all.every((l, k) => l.line === 'call' + k), all);
    await ctx.close();
    for (const how of ['scrolled away', 'sound off']) {
      i = await up({ reducedMotion: 'reduce' });
      const on = await soundOn(page);
      await scrollTo(page, i.marks[0] + 120);
      for (let k = 0; k < 50 && !(await sounding(page)); k++) await page.waitForTimeout(100);
      const was = await sounding(page);
      ok('motion off, before ' + how + ': the sound is on and a line is being said', on && was, { on, was });
      if (how === 'sound off') await page.click('#__vtap'); else await page.evaluate(() => window.scrollTo(0, 0));
      // (at once: well before the line, of two seconds and more, would have ended by itself)
      await page.waitForTimeout(1100);
      ok('motion off, ' + how + ': the line being said stops at once', !(await sounding(page)), await spoken(page));
      await page.waitForTimeout(1400);
      const count = await logged(page);
      await page.waitForTimeout(1500);
      ok('motion off, ' + how + ': the voice stops and stays stopped', !(await sounding(page)) && (await logged(page)) === count, await spoken(page));
      await ctx.close();
    }

    // Replay past the last mark: at the reading pace, and told again
    i = await up(null, null, 1440, 900);
    await soundOn(page);
    await scrollTo(page, i.marks[0] + 30);
    await until(page, (i) => i.state === 'up');
    await scrollTo(page, i.marks[2] + 20);
    await until(page, (i) => i.done, 30000);
    await page.waitForTimeout(3000);
    let from = await logged(page);
    let r = await centre(page, '[data-replay]');
    await page.mouse.click(r[0], r[1]);
    await page.waitForTimeout(400);
    const a = (await info(page)).t, t0 = Date.now();
    await page.waitForTimeout(3000);
    i = await info(page);
    const rate = (i.t - a) / ((Date.now() - t0) / 1000);
    ok('Replay past the last mark plays at its own speed', i.seg === 'main' && rate > 0.7 && rate < 1.3, { rate, t: i.t });
    await until(page, (i) => i.done, 30000);
    await page.waitForTimeout(2000);
    let again = await spoken(page, from);
    ok('Replay tells it again, every line to its end', again.length > 0 && again[0].line === 'call0' && again.every(whole), again);
    // pressed while a line is being said
    r = await centre(page, '[data-replay]');
    await page.mouse.click(r[0], r[1]);
    for (let k = 0; k < 150 && !(await sounding(page)); k++) await page.waitForTimeout(100);
    await page.waitForTimeout(300);
    const speaking = await sounding(page);
    from = await logged(page);
    // the line that was being said: the log's last before the press, and how long after the press it went on
    const pressed = await page.evaluate(() => (window.__inspyxFilm._now || 0) / 1000);
    await page.mouse.click(r[0], r[1]);
    await until(page, (i) => i.done, 30000);
    await page.waitForTimeout(2000);
    again = await spoken(page, from);
    const cut = await page.evaluate(([from, pressed]) => { const V = window.__inspyxFilm._vo, e = V.log[from - 1]; return e && e.ended != null ? { line: e.line, after: Math.round((e.ended - pressed) * 100) / 100, heard: Math.round((e.ended - e.start) * 100) / 100, len: Math.round(V.pl.lines[e.line].len * 100) / 100 } : null; }, [from, pressed]);
    // (the voice may finish a word, or a line with no more than its own short end left)
    ok('Replay in the middle of a line: that line stops at once', speaking && !!cut && cut.after < 0.8 && cut.heard < cut.len - 0.4, { speaking, cut });
    ok('Replay in the middle of a line: the telling starts over', again.length > 0 && again[0].line === 'call0' && again.every(whole), { again, before: (await spoken(page)).slice(0, from) });
    await ctx.close();

    // after Replay, a mark not crossed before still hurries it
    i = await up(null, null, 1440, 900);
    await scrollTo(page, i.marks[0] + 30);
    await until(page, (i) => i.done, 30000);
    r = await centre(page, '[data-replay]');
    await page.mouse.click(r[0], r[1]);
    await page.waitForTimeout(500);
    const b = (await info(page)).t, t1 = Date.now();
    await scrollTo(page, i.marks[1] + 20);
    await page.waitForTimeout(1200);
    i = await info(page);
    const fast = (i.t - b) / ((Date.now() - t1) / 1000), price = await page.evaluate(() => window.__inspyxFilm._lv.of(window.__n).def.beats.find((x) => x.name === 'price').at);
    ok('after Replay, a new mark still hurries it', fast > 1.5 || i.t >= price, { rate: fast, t: i.t, price });
    await ctx.close();
  }

  if (NAMES.includes('report')) {
    S = LIVE.report;
    // the first visit, nothing cached (each context here is a new one): the video runs while the film plays, not only at rest
    i = await up(null, null, 1440, 900);
    await scrollTo(page, i.marks[0] + 30);
    await until(page, (i) => i.state === 'up', 8000);
    const during = [];
    for (let k = 0; k < 150; k++) {
      const f = await page.evaluate(() => { const x = window.__inspyxFilm._lv.of(window.__n), v = x.root.querySelector('video'); return { film: x.director.seg.name === 'main' && !x.director.done, t: v.currentTime, on: v.classList.contains('on') }; });
      if (!f.film) break;
      if (f.t > 0 && f.on && (!during.length || f.t !== during[during.length - 1])) during.push(f.t);
      await page.waitForTimeout(120);
    }
    ok('first visit: the report\'s video moves, and is seen, while the film plays', during.length >= 5, during);
    await ctx.close();
    i = await up(null, null, 1440, 900);
    await scrollTo(page, i.marks[2]);
    await until(page, (i) => i.state === 'up' && i.done, 30000);
    const video = () => page.evaluate(() => { const v = window.__inspyxFilm._lv.of(window.__n).root.querySelector('video'); return { paused: v.paused, t: v.currentTime }; });
    await page.waitForTimeout(1500);
    ok('at rest the report\'s video plays', !(await video()).paused, await video());
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    let run = await running(page);
    ok('tab hidden: the video pauses and its loop stops', !run.changes && !run.playing, run);
    await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    const press = async () => { const c = await centre(page, '[data-play]'); await page.mouse.move(c[0], c[1]); await page.waitForTimeout(250); await page.mouse.click(c[0], c[1]); };
    await press();
    await page.waitForTimeout(1200);
    ok('back in the tab, it plays when pressed', !(await video()).paused, await video());
    if ((await video()).paused) await press();
    await page.waitForTimeout(600);
    await scrollTo(page, i.marks[0] - 150);
    await until(page, (i) => i.state === 'off');
    run = await running(page);
    ok('scrolled away above it: nothing goes on running', !run.changes && !run.playing, run);
    await scrollTo(page, i.marks[2]);
    i = await until(page, (i) => i.state === 'up' && i.done);
    ok('back again: finished and live', i.seg === 'live', i);
    await press();
    await page.waitForTimeout(1500);
    const x = await video();
    await page.waitForTimeout(700);
    ok('and its video works', !x.paused && (await video()).t !== x.t, [x, await video()]);
    await ctx.close();

    i = await up(null, (p) => p.route(/\/assets\/scenes\/report-face\./, (r) => r.abort()), 1440, 900);
    await scrollTo(page, i.marks[0] + 30);
    i = await until(page, (i) => i.state === 'up', 8000);
    ok('a picture of the report that does not come: the scene still comes up', i.state === 'up', i);
    await ctx.close();
  }

  if (NAMES.includes('attic')) {
    S = LIVE.attic;
    i = await up(null, (p) => p.route(/\/assets\/scenes\/attic-feed/, (r) => r.abort()), 1440, 900);
    await scrollTo(page, i.marks[0] + 30);
    await until(page, (i) => i.state === 'up', 8000);
    await scrollTo(page, i.marks[2] + 20);
    i = await until(page, (i) => i.done, 40000);
    ok('a picture of the attic that does not come: the scene still plays to its end', i.state === 'up' && i.done && !errors.length, { state: i.state, t: i.t, errors: errors.slice(0, 3) });
    await ctx.close();
  }
}

async function pictures(browser) {
  console.log('\n' + ENGINE + ' pictures and files that do not come');
  // the next shot's pictures never arrive: the canvas keeps the last picture it painted
  let { ctx, page, errors } = await open(browser, 1440, 900, null, (p) => p.route(/\/assets\/film\/.*vent/, (r) => r.abort()));
  await scrollTo(page, 0);
  let i = await until(page, (i) => i.ready, 8000);
  await scrollTo(page, i.marks[2]);
  await watch(page);
  await scrollTo(page, i.h + 420);
  await page.waitForTimeout(800);
  const s = await watched(page), at = await info(page);
  ok('a shot with no picture yet: the last one stays painted', at.shot === 'vent' && s.every((v) => !v.empty), { shot: at.shot, empty: s.filter((v) => v.empty).length });
  await ctx.close();

  // the scenes' script cannot be had: the film is as it was
  ({ ctx, page, errors } = await open(browser, 1440, 900, null, (p) => p.route(/\/assets\/scenes\.min\..*\.js/, (r) => r.abort())));
  const desk2 = await page.evaluate(() => Math.round(window.__inspyxFilm.deskMoment(2)));
  for (let y = 0; y <= desk2; y += Math.min(150, Math.max(1, desk2 - y))) { await page.evaluate((y) => window.scrollTo(0, y), y); await page.waitForTimeout(100); if (y === desk2) break; }
  await page.waitForTimeout(3500);
  const back = await page.evaluate(() => ({ moment: window.__inspyxFilm.deskMoment(2), y: scrollY, shot: window.__inspyxFilm._shotNow.shot.id, src: window.__inspyxFilm._lvSrc, desk: (window.__inspyxFilm._deskLive || []).length, to: window.__inspyxFilm._film.shots.find((s) => s.id === 'desk').to }));
  ok('without the scenes\' script the film tells the office as before', back.src === null && back.desk > 0 && back.to[1] !== 'LV', back);
  await ctx.close();
}

/* every picture of the man shows the inspection screen on his phone's glass, never what it was rendered with (his day,
   the camera, the marked photo): the live screen fades in with the picture, so whatever is under it is seen */
async function inHand(browser) {
  console.log('\n' + ENGINE + ' the phone in his hand, in the pictures themselves');
  const { ctx, page } = await open(browser, 1440, 900, null);
  const off = await page.evaluate(async () => {
    const F = window.__gwFilm, attic = F.shots.find((x) => x.id === 'attic');
    const load = (src) => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = src; });
    const pixels = (img) => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return (x, y) => g.getImageData(Math.floor(x * c.width), Math.floor(y * c.height), 1, 1).data; };
    const want = pixels(await load(F.base + 'screens/attic-open.webp'));
    const out = {};
    for (const side of ['wide', 'phone']) {
      const keys = attic.keys[side];
      /* (the first wide picture has only the top of the phone in it: the player lays nothing on it) */
      const all = keys.map((k, n) => ({ n: k.pic !== undefined ? k.pic : n, q: k.quad })).filter((x) => x.q);
      if (side === 'wide') all.push({ n: 0, q: [0.572, 0.9523, 0.6229, 0.9401, 0.6643, 1.1841, 0.6121, 1.2051] });
      for (const { n, q } of all) {
        const name = side + '/attic-0' + n, got = pixels(await load(F.base + name + '.webp?v=' + F.v));
        let sum = 0, count = 0;
        for (let i = 1; i < 12; i++) for (let j = 1; j < 24; j++) {
          const u = i / 12, v = j / 24, at = (a) => (q[a] * (1 - u) + q[2 + a] * u) * (1 - v) + (q[6 + a] * (1 - u) + q[4 + a] * u) * v;
          const x = at(0), y = at(1);
          if (x >= 1 || y >= 1) continue;
          const a = got(x, y), b = want(u, v);
          sum += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); count++;
        }
        out[name] = Math.round(sum / (3 * count));
      }
    }
    return out;
  });
  const names = Object.keys(off);
  ok('each attic picture shows the inspection screen on the phone (' + names.length + ' pictures)', names.length >= 5 && names.every((n) => off[n] < 30), off);
  await ctx.close();
}

(async () => {
  const browser = await pw[ENGINE].launch();
  for (const name of process.env.ONLY === 'manners' ? [] : NAMES) {
    S = LIVE[name];
    console.log('\n-- ' + name);
    for (const s of SIZES) await size(browser, s);
  }
  if (process.env.ONLY !== 'manners') {
    if (NAMES.includes('attic')) await inHand(browser);
    S = LIVE.business;
    if (NAMES.includes('business')) await pictures(browser);
  }
  await manners(browser);
  await browser.close();
  console.log(failed ? '\n' + failed + ' FAILED' : '\nall passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });

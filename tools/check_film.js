// Self-checks for the home page's film: its clock, its moments, and when it draws (since 2026-11-26).
// They are part of tools/check_home.js, which runs them with all the rest. Run alone they take well under a minute,
// which is the quick round while working on the film:
//   node tools/serve.js &   then   node tools/check_film.js
//   (URL=http://localhost:4174/ and BROWSER=webkit as in check_home.js)
const playwright = require('playwright');

// Two small helpers, put into each test page before its own scripts run (they read; they change nothing in the page):
// picture() is what the film has drawn, as one number (two pictures are the same picture if their numbers are equal);
// frame() waits one turn of the page, so that what was scrolled or set has been taken up by the film's next frame.
const HELPERS = () => {
  window.__t = {
    picture: () => { const f = window.__inspyxFilm, d = f._cv.getContext('2d').getImageData(0, 0, f._cv.width, f._cv.height).data; let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) | 0; return h; },
    frame: () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    // with a clock the check steps (STEPPED): n frames, each `ms` further on; `each` is called after every one
    steps: async (n, ms, each) => { for (let i = 0; i < n; i++) { window.__clk += ms; await window.__t.frame(); if (each) each(i); } },
    // how often the film calls one of its own functions from here on (counted from outside; the film is not changed)
    count: (name) => { const f = window.__inspyxFilm, own = f[name], c = { n: 0 }; f[name] = function () { c.n++; return own.apply(this, arguments); }; return c; },
  };
};
// A clock the check steps itself, handed to the film before the page's scripts run: how often and how fast things
// happen then does not hang on how fast this machine is.
const STEPPED = () => { window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step' }; };
const HELD = () => { window.__inspyxClock = { now: () => 5000, mode: 'hold' }; };
// CARDS=canvas (or page) runs every check with that renderer of the attic's cards (see check_home.js)
const CARDS_Q = process.env.CARDS ? '?cards=' + process.env.CARDS : '';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';

// A phone with something set up before the page's own scripts run (a clock for the film, most of the time).
// `q` adds words to the page's address (in=cut asks for the way into the attic through the cut).
// `prep(ctx)`, if given, is run on the context before the page is opened (to serve a file in the page's place).
const opener = (browser, url) => async (init, arg, more, q, prep) => {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }, more || {}));
  await ctx.addInitScript(HELPERS);
  if (init) await ctx.addInitScript(init, arg);
  if (prep) await prep(ctx);
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  const qs = [CARDS_Q.slice(1), q].filter(Boolean).join('&');
  await page.goto(url + (qs ? '?' + qs : ''), { waitUntil: 'load' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
  await page.waitForTimeout(500);
  return { ctx, page, errs };
};

// ---- a clock that stands still (the picture tools): every place on the page has one picture, however it is reached
// (a part of its own, so that it can be run alone while working: `clock`)
async function clockStill(browser, url, ok) {
  const open = opener(browser, url);
  {
    // Each place is reached three ways: in one jump from the top of the page, in small steps down the page, and in
    // small steps back up the page. "talk, just short of a moment" lies 9 px before the line where the second moment
    // starts: scrolling live, a moment that is reached stays reached 24 px back up the page.
    // (a place is a point in one of the three sequences, 0 at its start and 1 at its end, plus some px)
    const places = [['call, a question with its answer', 'call', 0.47, 0], ['requests, two jobs booked', 'desk', 0.5, 0], ['talk, his words with the answer', 'talk', 0.2, 0],
      ['talk, just short of a moment', 'talk', 0.34, -9], ['talk, after the flash', 'talk', 0.8, 0], ['on the way to the tailgate', 'call', 1, 300]];
    const three = async (list) => {
      const f = window.__inspyxFilm, { picture, frame } = window.__t, out = [];
      // Each place is drawn once first: WebKit draws a place the very first time after loading with slightly
      // different pixels (the film's state is the same to the last digit), so the pictures compared start from the
      // second drawing.
      for (const [, seq, u, plus] of list) { window.scrollTo(0, 0); await frame(); window.scrollTo(0, f[seq + 'Scroll'](u) + plus); await frame(); }
      for (const [name, seq, u, plus] of list) {
        const P = f[seq + 'Scroll'](u) + plus, live = () => [f._callLive, f._deskLive, f._talkLive].map((a) => a.join(' + ')).join(' | ');
        window.scrollTo(0, 0); await frame();
        window.scrollTo(0, P); await frame(); const a = picture(), la = live();
        window.scrollTo(0, P - 300); await frame(); for (let y = P - 250; y <= P; y += 50) { window.scrollTo(0, y); await frame(); } const b = picture(), lb = live();
        window.scrollTo(0, P + 300); await frame(); for (let y = P + 250; y >= P; y -= 50) { window.scrollTo(0, y); await frame(); } const c = picture(), lc = live();
        out.push({ name, a, same: a === b && a === c && la === lb && la === lc, moving: !!f._moving, flash: f._flashNow || 0, held: f._held === true, mode: f._mode });
      }
      return out;
    };
    const say = (r) => r.filter((x) => !x.same || x.moving || x.flash || !x.held).map((x) => x.name + (x.same ? '' : ': the pictures differ') + (x.moving ? ': still moving' : '') + (x.flash ? ': the flash shows' : '') + (x.held ? '' : ': not held')).join(' ; ');

    const a = await open(HELD);
    const r = await a.page.evaluate(three, places);
    const apart = new Set(r.map((x) => x.a)).size === places.length;
    ok('a clock that stands still: each place has one picture, whether it is reached in one jump, in small steps down the page or in small steps back up, and no flash is caught in it', r.length === places.length && say(r) === '' && r.every((x) => x.mode === 'hold') && apart && a.errs.length === 0, (say(r) || 'the same at ' + r.length + ' places') + (apart ? '' : ' ; two different places gave the same picture') + (a.errs.length ? ' | ' + a.errs.join(' | ') : ''));
    await a.ctx.close();

    // a tool from before the film had a clock to hand over: it only pins the time stamp of the frames
    const b = await open(() => { window.__stamp = 5000; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (fn) => raf(() => fn(window.__stamp)); });
    const r2 = await b.page.evaluate(three, places.slice(2, 4));
    ok('a tool that only pins the frames\' time stamp gets the same pictures as one that hands over a clock', say(r2) === '' && r2.every((x, i) => x.a === r[i + 2].a && x.mode === 'live') && b.errs.length === 0, (say(r2) || 'the same') + ' ; ' + r2.map((x, i) => x.a + ' / ' + r[i + 2].a).join(' , '));
    // ... also when its stamp has moved once (a tool that steps its clock, then holds it again)
    await b.page.evaluate(() => { window.__stamp = 5300; });
    // (wait until the film has seen the stamp move, then one frame more: at a normal load it sees it in a few tens of
    // ms, but in a crowded round an engine's next frame can come later than any fixed wait; only a film that has not
    // seen it in 8 s is wrong)
    await b.page.waitForFunction(() => window.__inspyxFilm._ticked === true, null, { timeout: 8000, polling: 20 }).catch(() => {});
    await b.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const r3 = await b.page.evaluate(three, places.slice(2, 4));
    // (the film must have seen the stamp move, or this would only repeat the test before it)
    const moved = await b.page.evaluate(() => window.__inspyxFilm._ticked === true);
    ok('and when that stamp has moved once and stands again, its pictures are finished ones again', moved && say(r3) === '' && b.errs.length === 0, (moved ? '' : 'the film never saw the stamp move ; ') + (say(r3) || 'the same'));
    await b.ctx.close();

    // a picture of the flash: the clock's pose names it, 0.08 s into it
    const c = await open(() => { window.__inspyxClock = { now: () => 5000, mode: 'hold', pose: { flash: 0.08 } }; });
    const fl = await c.page.evaluate(async () => { const f = window.__inspyxFilm; window.scrollTo(0, f.talkScroll(0.8)); await window.__t.frame(); const d = f._cv.getContext('2d').getImageData(8, f._cv.height - 40, 24, 24).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; return { flash: f._flashNow, floor: Math.round(s / (d.length / 4)), moving: !!f._moving }; });
    ok('a tool can ask for a picture of the flash at its brightest (the clock\'s pose), and the film holds it there', fl.flash === 1 && fl.floor > 120 && !fl.moving && c.errs.length === 0, JSON.stringify(fl));
    await c.ctx.close();
  }
}

// ---- the cards of the three conversations (a part of its own: `cards`)
async function conversations(browser, url, ok) {
  const open = opener(browser, url);
  // ---- the cards of the three conversations: they come and go by themselves, and a flick leaves no pile
  {
    // what the film drew as cards in its last picture: [top, height, how much shows, how far it has come] (every card
    // goes through _chip, or through the card layer's put(), whichever renderer draws it; a card put is counted once)
    const CHIPS = () => {
      const f = window.__inspyxFilm, c = f._chip, d = f._draw, put = f._cards.put, rec = (y, h, alpha, pop) => window.__chips.push([Math.round(y), Math.round(h), Math.round(Math.max(0, Math.min(1, alpha * pop)) * 100) / 100, Math.round(Math.max(0, pop) * 100) / 100]);
      window.__chips = []; window.__inPut = false;
      f._chip = function (ctx, x, y, w, h, alpha, pop) { if (!window.__inPut) rec(y, h, alpha, pop); return c.apply(this, arguments); };
      f._cards.put = function (st) { rec(st.y, st.h, st.al, st.pop); window.__inPut = true; try { return put.apply(this, arguments); } finally { window.__inPut = false; } };
      f._draw = function () { window.__chips = []; return d.apply(this, arguments); };
    };
    const part = (chips) => chips.filter((c) => c[2] > 0.03 && c[2] < 0.97).length;
    const lists = () => { const f = window.__inspyxFilm; return [f._callLive, f._deskLive, f._talkLive].map((a) => a.join(' + ')).join(' | '); };
    // (the call's and the office's moments play on the clock and have checks of their own: the `call` and `desk` parts;
    //  the attic's below)
    const a = await open(STEPPED);
    await a.page.evaluate(CHIPS);

    // a flick across each whole conversation: a short cascade, never a pile of half-arrived cards, and it ends on the
    // very cards of that place reached in one jump. Mia's call and Spex Business's office, whose moments play on the
    // clock, as the page flies past (ten screens a second, from 900 px above their moments, so that the evened-out
    // speed is up when they are reached; the office's last moment, which the page lands on, plays by itself for up to
    // 11 s)
    const flick = await a.page.evaluate(async ([part, lists]) => {
      part = eval(part); lists = eval(lists);
      const f = window.__inspyxFilm, { frame, steps } = window.__t, out = {};
      for (const k of ['call', 'desk']) {
        const y0 = f[k + 'Scroll'](-0.03) - 900, y1 = f[k + 'Scroll'](1.03), n = Math.ceil((y1 - y0) / (10 * window.innerHeight / 60));
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle(); await steps(4, 1000 / 60);
        let most = 0;
        for (let i = 1; i <= n; i++) { window.scrollTo(0, y0 + (y1 - y0) * i / n); await steps(1, 1000 / 60); most = Math.max(most, part(window.__chips)); }
        // (the moments flown past are finished at once; the call's moment the page lands on then plays by itself)
        await steps(k === 'call' ? 300 : 780, 1000 / 60, () => { most = Math.max(most, part(window.__chips)); });
        const end = JSON.stringify(window.__chips), le = lists(), moving = !!f._moving;
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, y1); await frame();
        out[k] = { most, moving, same: end === JSON.stringify(window.__chips) && le === lists(), cards: window.__chips.length };
      }
      return out;
    }, [part.toString(), lists.toString()]);
    ok('the page flying past Mia\'s call and past Spex Business\'s office gives a short cascade, never more than two cards part-way at once, and ends on the cards of that place reached in one jump', Object.values(flick).every((r) => r.most <= 2 && !r.moving && r.same && r.cards >= 2) && a.errs.length === 0, JSON.stringify(flick));

    // In the attic, at a reading pace across the start of its second moment: his new caption comes
    // in at its own place while the pair is still going, and stays there (laid out from what shows, it would come in
    // under the pair and jump up two rows once the pair had gone).
    // (in a page of its own: a card that has shown before keeps its last place, which must not be what hides a jump)
    const h2 = await open(STEPPED);
    await h2.page.evaluate(CHIPS);
    const hand = await h2.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, steps } = window.__t, y0 = f.talkScroll(0.132), y1 = f.talkScroll(0.223), n = Math.round((y1 - y0) / 5);
      window.scrollTo(0, y0); await frame(); f.settle(); await steps(4, 1000 / 60);
      const first = window.__chips.slice(), seen = [];
      for (let i = 1; i <= n + 30; i++) { window.scrollTo(0, y0 + (y1 - y0) * Math.min(1, i / n)); await steps(1, 1000 / 60); seen.push(window.__chips.filter((c) => c[2] > 0.03)); }
      const end = seen[seen.length - 1], fresh = end.filter((c) => !first.some((d) => d[1] === c[1]));
      let off = 0, frames = 0;
      for (const ch of seen) for (const c of ch) for (const e of fresh) if (c[1] === e[1]) { frames++; off = Math.max(off, Math.abs(c[0] - e[0])); }
      return { first: first.length, fresh: fresh.length, frames, off, during: seen.some((ch) => ch.length > end.length) };
    });
    ok('in the attic a caption that comes in while the pair before it is going comes in at its own place and stays there', hand.first === 2 && hand.fresh === 1 && hand.frames > 20 && hand.off <= 1 && hand.during && h2.errs.length === 0, JSON.stringify(hand));
    await h2.ctx.close();
    await a.ctx.close();

    // with motion turned off nothing is ever part-way, all through each conversation in small steps
    const b = await open(STEPPED, undefined, { reducedMotion: 'reduce' });
    await b.page.evaluate(CHIPS);
    const still = await b.page.evaluate(async (part) => {
      part = eval(part);
      const f = window.__inspyxFilm, { frame, steps } = window.__t, out = {};
      for (const k of ['call', 'desk', 'talk']) {
        let most = 0, moving = 0, frames = 0;
        window.scrollTo(0, f[k + 'Scroll'](0)); await frame();
        for (let u = 0; u <= 1; u += 0.01) { window.scrollTo(0, f[k + 'Scroll'](u)); await steps(1, 1000 / 60); most = Math.max(most, part(window.__chips)); if (f._moving) moving++; frames++; }
        out[k] = { most, moving, frames };
      }
      return out;
    }, part.toString());
    ok('with motion turned off no card is ever part-way and nothing is on its way, all through each conversation', Object.values(still).every((r) => r.most === 0 && r.moving === 0 && r.frames > 90) && b.errs.length === 0, JSON.stringify(still));
    await b.ctx.close();

    // the same motion at 30, 60 and 120 frames a second: in the attic, one step over the start of its second moment
    // (the pair goes, his next caption waits its turn and comes), read every 1/30 s
    const c = await open(STEPPED);
    const curves = await c.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, steps } = window.__t, S = () => f._springs, out = {};
      for (const fps of [30, 60, 120]) {
        window.scrollTo(0, f.talkScroll(0.132)); await frame(); f.settle(); await steps(4, 1000 / 60);
        window.scrollTo(0, f.talkScroll(0.191));
        const row = [];
        for (let i = 1; i <= 18 * fps / 30; i++) { await steps(1, 1000 / fps); if (i % (fps / 30) === 0) row.push(['talk.pop0', 'talk.pop0.a', 'talk.pop2', 'talk.pop2.a'].map((k) => (S()[k] ? S()[k].x : -1))); }
        out[fps] = row;
      }
      return out;
    });
    let worst = 0;
    for (const fps of [60, 120]) curves[fps].forEach((r, i) => r.forEach((v, j) => { worst = Math.max(worst, Math.abs(v - curves[30][i][j])); }));
    const mid = curves[30][3] || [], early = curves[30][0] || [];
    ok('the same motion at 30, 60 and 120 frames a second: the pair going and the next caption coming after its turn', worst < 0.001 && early[1] < 1 && early[2] === 0 && mid[1] > 0 && mid[1] < 1 && mid[2] > 0 && mid[2] < 1 && curves[30][17][1] === 0 && curves[30][17][3] === 1 && c.errs.length === 0, 'largest difference ' + worst.toExponential(2) + ' ; at 33 ms: ' + JSON.stringify(early.map((v) => Math.round(v * 1000) / 1000)) + ', at 100 ms, 30 a second: ' + JSON.stringify(mid.map((v) => Math.round(v * 1000) / 1000)));
    await c.ctx.close();
  }
}

// ---- the lid's colour from the frame's numbers (a part of its own: `lid`)
async function lidColour(browser, url, ok) {
  const open = opener(browser, url);
  // ---- the lid's colour is worked out from the frame's own numbers: at fourteen moments it is within 6 levels of what
  //      the film's top row really shows (read here by the check, the middle of the same five points); two of them
  //      are inside the way in, where the vent's boards and wall and the attic in the gap make the top row ('e3': px
  //      into the Spex scene's stretch)
  {
    const { ctx, page, errs } = await open(HELD, undefined, { userAgent: IPHONE });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, cv = f._cv, g = cv.getContext('2d');
      const yAt = (T) => { for (let s = 0; s < document.documentElement.scrollHeight; s += 2) if (f._filmTime(s, false) >= T) return s; return 0; };
      const e3 = (e) => Math.round(f._scn.find((x) => x.n === 3).top - f._V + e);
      const moments = [['first screen', 'T', 1], ['call', 'call', 0.3], ['call, the end', 'call', 0.9], ['requests', 'desk', 0.4], ['requests, the end', 'desk', 0.9], ['to the tailgate', 'T', 3.3],
        ['the way in, the dive', 'e3', 300], ['the way in, at the boards', 'e3', 650], ['attic, dark', 'talk', 0.1], ['attic, camera up', 'talk', 0.2], ['attic, lit', 'talk', 0.6], ['attic, the flash', 'talk', 0.755, { flash: 0.05 }], ['dusk', 'T', 4.7], ['night', 'T', 4.95]];
      const out = [];
      for (const [name, k, u, pose] of moments) {
        window.__inspyxClock.pose = pose || null;
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, k === 'T' ? yAt(u) : k === 'e3' ? e3(u) : f[k + 'Scroll'](u)); await frame();
        const d = g.getImageData(0, 0, cv.width, 1).data, mid = (i) => [0.04, 0.27, 0.5, 0.73, 0.96].map((x) => d[Math.min(cv.width - 1, Math.round(cv.width * x)) * 4 + i]).sort((a, b) => a - b)[2];
        const real = [mid(0), mid(1), mid(2)], said = (f._topCol.match(/\d+/g) || []).map(Number);
        out.push({ name, real, said, off: Math.max(...real.map((v, i) => Math.abs(v - said[i]))) });
      }
      window.__inspyxClock.pose = null;
      return out;
    });
    const worst = Math.max(...r.map((x) => x.off));
    ok('the lid\'s colour is worked out from the frame\'s own numbers, and at fourteen moments (day, the way in, the attic dark, lit and in the flash, dusk, night) it is within 6 levels of the film\'s real top row', r.length === 14 && worst <= 6 && errs.length === 0, 'worst ' + worst + ' ; ' + r.map((x) => x.name + ' ' + x.said.join(',') + (x.off ? ' (row ' + x.real.join(',') + ')' : '')).join(' | ') + (errs.length ? ' | ' + errs.join(' | ') : ''));
    await ctx.close();
  }
}

async function film(browser, url, ok) {
  const open = opener(browser, url);
  await clockStill(browser, url, ok);

  // ---- draw on need: how often the film draws while nothing is scrolled
  {
    // 60 frames, 1/60 s apart, at three places: the first screen (clouds and treetops: slow life), Mia's "answered"
    // card (her voice: quick life) and the dark attic (Spex's voice on the phone)
    const rate = async (page) => page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, steps } = window.__t, out = {};
      await steps(3, 250);   // (the page's layout has settled before anything is counted)
      for (const [name, y] of [['first', 0], ['voice', f.callScroll(0.2)], ['attic', f.talkScroll(0.159)]]) {
        window.scrollTo(0, y); await frame(); f.settle(); await steps(8, 1000 / 60);
        const n0 = f._fc; await steps(60, 1000 / 60); out[name] = f._fc - n0;
      }
      // ...and while a moment plays: a small step over the line where the attic's second moment starts, then 12 frames
      window.scrollTo(0, f.talkScroll(0.159)); await frame(); f.settle();
      window.scrollTo(0, f.talkScroll(0.191)); await steps(1, 1000 / 60);
      const n1 = f._fc; let moving = 0; await steps(12, 1000 / 60, () => { if (f._moving) moving++; }); out.playing = f._fc - n1; out.moving = moving;
      return out;
    });
    const a = await open(STEPPED);
    const live = await rate(a.page);
    ok('at rest the film draws only what lives: the first screen\'s clouds about 11 times a second, a voice\'s bars about 30, and every frame while a card lands', live.first >= 9 && live.first <= 12 && live.voice >= 28 && live.voice <= 31 && live.attic >= 28 && live.attic <= 31 && live.playing >= 11 && live.playing <= 13 && live.moving >= 8 && a.errs.length === 0, JSON.stringify(live) + (a.errs.length ? ' | ' + a.errs.join(' | ') : ''));
    await a.ctx.close();
    const b = await open(STEPPED, undefined, { reducedMotion: 'reduce' });
    const off = await rate(b.page);
    ok('with motion turned off the film draws nothing while nothing is scrolled, and nothing is ever on its way', off.first === 0 && off.voice === 0 && off.attic === 0 && off.playing === 0 && off.moving === 0 && b.errs.length === 0, JSON.stringify(off));
    await b.ctx.close();
    const c = await open(HELD);
    const held = await c.page.evaluate(async () => { const f = window.__inspyxFilm, { frame } = window.__t; window.scrollTo(0, f.talkScroll(0.159)); await frame(); const n0 = f._fc; for (let i = 0; i < 30; i++) await frame(); return f._fc - n0; });
    ok('with a clock that stands still the film draws nothing while nothing is scrolled', held === 0 && c.errs.length === 0, held + ' frames drawn in 30');
    await c.ctx.close();
  }

  // ---- the loop sleeps once the film is covered, and wakes
  {
    const { ctx, page, errs } = await open();
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, count } = window.__t, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const turns = count('_frame');
      window.scrollTo(0, document.querySelector('[data-sheet]').getBoundingClientRect().top + window.pageYOffset + 400);
      await wait(400);
      const n0 = turns.n, d0 = f._fc; await wait(1200);
      const asleep = { turns: turns.n - n0, draws: f._fc - d0, off: f._box.classList.contains('off') };
      // back into the film: it must draw the new place within two frames
      window.scrollTo(0, f.talkScroll(0.319)); await frame(); await frame();
      return { asleep, awake: { off: f._box.classList.contains('off'), draws: f._fc - d0, T: Math.round(f._lastT * 100) / 100, want: Math.round(f._filmTime(window.pageYOffset, false) * 100) / 100, live: f._talkLive.length } };
    });
    ok('once the white sheet covers the film its loop stops, and scrolling back wakes it at once', r.asleep.turns === 0 && r.asleep.draws === 0 && r.asleep.off && !r.awake.off && r.awake.draws > 0 && r.awake.T === r.awake.want && r.awake.T > 3.5 && r.awake.T < 4 && r.awake.live === 2 && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  // ---- settle() and rest(), for the tools
  {
    // on a clock the check steps: a card that has started to land is put in its place by settle(), at once, and the
    // picture is then the very picture of that place reached in one jump
    const a = await open(STEPPED);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, steps, picture } = window.__t, card = () => Math.round((f._springs['talk.pop0'] ? f._springs['talk.pop0'].x : 0) * 1000) / 1000;
      window.scrollTo(0, f.talkScroll(0)); await frame(); f.settle();
      const before = { x: card(), moving: !!f._moving };
      window.scrollTo(0, f.talkScroll(0.031)); await steps(2, 1000 / 60);
      const mid = { x: card(), moving: !!f._moving };
      f.settle();
      const set = { x: card(), moving: !!f._moving }, p1 = picture();
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, f.talkScroll(0.031)); await frame();
      const same = p1 === picture();
      // the flash: the last moment reached in small steps, it goes off on its cue; settle() ends it
      window.scrollTo(0, f.talkScroll(0.292)); await frame(); f.settle();
      for (let i = 1; i <= 4; i++) { window.scrollTo(0, f.talkScroll(0.292 + 0.016 * i)); await steps(1, 1000 / 60); }
      for (let i = 0; i < 150 && !(f._flashNow > 0.5); i++) await steps(1, 1000 / 60);
      await steps(2, 1000 / 60); const fired = f._flashNow || 0; f.settle();
      return { before, mid, set, same, fired, ended: f._flashNow || 0, moving: !!f._moving };
    });
    ok('settle() puts a card that is on its way in its place at once, gives the very picture of the place reached in one jump, and ends a flash that is going off', r.before.x === 0 && r.mid.x > 0 && r.mid.x < 1 && r.mid.moving && r.set.x === 1 && !r.set.moving && r.same && r.fired > 0.5 && r.ended === 0 && !r.moving && a.errs.length === 0, JSON.stringify(r));
    await a.ctx.close();
    // on the real clock: rest() is kept at the next frame after a jump, and after a small step into a moment only once
    // the moment has played to its end (its last card landed)
    const b = await open();
    const q = await b.page.evaluate(async () => {
      const f = window.__inspyxFilm;
      window.scrollTo(0, f.talkScroll(0.105)); let t0 = performance.now(); await f.rest();
      const jump = { ms: Math.round(performance.now() - t0), live: f._talkLive.length, moving: !!f._moving };
      window.scrollTo(0, f.talkScroll(0.191)); t0 = performance.now(); await f.rest();
      return { jump, end: Math.round(f._talkPlan()[1].end * 1000), step: { ms: Math.round(performance.now() - t0), x: f._springs['talk.pop3'].x, moving: !!f._moving, live: f._talkLive.length } };
    });
    ok('rest() is kept at the next frame after a jump, and after a small step only once the moment has played to its end by itself', q.jump.ms < 150 && q.jump.live === 2 && !q.jump.moving && q.step.ms > q.end - 150 && q.step.ms < q.end + 1500 && q.step.x === 1 && !q.step.moving && q.step.live === 2 && b.errs.length === 0, JSON.stringify(q));
    await b.ctx.close();
  }

  await flyPast(browser, url, ok);

  await conversations(browser, url, ok);

  // ---- where the sections and cards sit is read when they change size, not all the time
  {
    // at rest (a stepped clock, two seconds of frames at the first screen and in the attic) nothing is read again
    const a = await open(STEPPED);
    const reads = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, steps } = window.__t, own = document.querySelectorAll, out = {};
      let n = 0; document.querySelectorAll = function (s) { if (s === '[data-scene]') n++; return own.apply(this, arguments); };
      for (const [name, y] of [['first', 0], ['attic', f.talkScroll(0.159)]]) { window.scrollTo(0, y); await frame(); f.settle(); await steps(4, 1000 / 60); const n0 = n; await steps(120, 1000 / 60); out[name] = n - n0; }
      document.querySelectorAll = own;
      return out;
    });
    ok('at rest the film does not read where the sections and cards sit (two seconds at the first screen and in the attic)', reads.first === 0 && reads.attic === 0 && a.errs.length === 0, JSON.stringify(reads));
    await a.ctx.close();

    // The first screen's words growing late (a stylesheet or a font arriving 400 ms late) move the promise line about
    // 40 px down, and the street with it: it must follow within a few frames and glide there, never hop (one frame of
    // 15 px without this). The page itself has nothing late any more, so the check makes the growth itself: the
    // promise (and the row of buttons under it, where the words end) starts 40 px higher and comes down to its own
    // place (growing past that place would only push the street
    // against the scroll hint, where it stops).
    // Since the promise stands above the buttons, the page's own words end high enough on every phone that the
    // street stands on its floor (ayOf's 0.8) whether they grow or not: there the check would see nothing move.
    // So the words are made 85 px longer for the whole load, which puts their end where it stood before (508 px at
    // this size, as a visitor's larger text would): the late growth then moves the street from its floor to the
    // truck's limit, as before, and the check proves the glide again.
    // The clock moves on one 60th of a second at every frame, so the motion does not hang on this machine's speed.
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => {
      window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step' }; window.__log = [];
      const raf = window.requestAnimationFrame.bind(window);
      const tick = () => {
        window.__clk += 1000 / 60;
        const f = window.__inspyxFilm, he = document.querySelector('[data-hero-end]');
        if (f && f._cam && he) window.__log.push([Math.round(he.getBoundingClientRect().bottom), f._pt(1, 0, -139)[1]]);
        if (window.__log.length < 240) raf(tick);
      };
      raf(tick);
    });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.route(url + CARDS_Q, async (r) => { const res = await r.fetch(), body = (await res.text()).replace('</head>', '<style>.hero .promise{padding-top:85px}</style><style id="late">.hero .promise{margin-top:-40px}</style></head>'); await r.fulfill({ response: res, body }); });
    await page.addInitScript(() => setTimeout(() => { const st = document.getElementById('late'); if (st) st.remove(); }, 400));
    await page.goto(url + CARDS_Q, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__log.length >= 240, null, { timeout: 15000 }).catch(() => {});
    const h = await page.evaluate(() => {
      const L = window.__log, f = window.__inspyxFilm;
      let moved = -1, follow = -1, worst = 0;
      // (the line's last move is the stylesheet's; a font may move it a little before that)
      for (let i = 1; i < L.length; i++) { if (L[i][0] !== L[i - 1][0]) moved = i; worst = Math.max(worst, Math.abs(L[i][1] - L[i - 1][1])); }
      for (let i = moved; moved > 0 && i < L.length; i++) if (Math.abs(L[i][1] - L[moved - 1][1]) > 0.3) { follow = i; break; }
      const end = L[L.length - 1][1]; f.settle();
      return { frames: L.length, line: L[L.length - 1][0] - L[0][0], moved, follow, eave: moved > 0 ? Math.round((end - L[moved - 1][1]) * 10) / 10 : 0, worst: Math.round(worst * 100) / 100, arrived: Math.abs(f._pt(1, 0, -139)[1] - end) < 0.3, moving: !!f._moving };
    });
    ok('when the first screen\'s words grow late (a stylesheet 400 ms late) the street follows within a few frames and glides to its new place, no frame moving it more than 2 px', h.frames >= 240 && h.line > 30 && h.moved > 0 && h.follow > 0 && h.follow - h.moved <= 6 && h.eave > 10 && h.worst <= 2 && h.arrived && errs.length === 0, JSON.stringify(h) + (errs.length ? ' | ' + errs.join(' | ') : ''));
    await ctx.close();
  }

  // ---- the light kit: no light is a gradient filled under a blending mode (WebKit pays milliseconds for each); the
  //      lights are small canvases made once and kept; the attic's dark is its light buffer, multiplied on once a frame
  {
    const { ctx, page, errs } = await open(HELD);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, P = CanvasRenderingContext2D.prototype, cv = f._cv;
      const n = { blendGrad: 0, where: [], multiply: {}, made: 0 };
      const watch = (k, style) => { const own = P[k]; P[k] = function () { if (this.canvas === cv && this.globalCompositeOperation !== 'source-over' && this.globalCompositeOperation !== 'screen' && this[style] instanceof CanvasGradient) { n.blendGrad++; n.where.push(Math.round(f._lastT * 100) / 100 + ' ' + this.globalCompositeOperation); } return own.apply(this, arguments); }; };
      watch('fill', 'fillStyle'); watch('fillRect', 'fillStyle'); watch('stroke', 'strokeStyle');
      const di = P.drawImage; P.drawImage = function () { if (this.canvas === cv && this.globalCompositeOperation === 'multiply') n.multiply[f._fc] = (n.multiply[f._fc] || 0) + 1; return di.apply(this, arguments); };
      const ce = document.createElement; document.createElement = function (t) { if (String(t).toLowerCase() === 'canvas') n.made++; return ce.apply(document, arguments); };
      // the whole film in steps of a third of a screen (so that the walk has more than 20 places to look at),
      // with the ring, the light's strike and the flash posed on the way
      const walk = async () => {
        const vh = window.innerHeight, frames = [];
        for (let y = 0; y <= f._end; y += vh / 3) { window.scrollTo(0, y); await frame(); frames.push([f._fc, f._lastT]); }
        for (const [seq, u, pose] of [['call', 0.08, null], ['talk', 0.52, { strike: 0.08 }], ['talk', 0.755, { flash: 0.05 }]]) {
          window.__inspyxClock.pose = pose; window.scrollTo(0, 0); await frame(); window.scrollTo(0, f[seq + 'Scroll'](u)); await frame(); frames.push([f._fc, f._lastT]);
        }
        window.__inspyxClock.pose = null;
        return frames;
      };
      const first = await walk(), made = n.made; n.made = 0;
      await walk();
      // (the street ends where the way into the attic begins, at about 3.2: from there the attic's dark comes on)
      const attic = first.filter(([, T]) => T > 3.6 && T < 4.3), street = first.filter(([, T]) => T < 3.2 || T > 4.6);
      return { frames: first.length, blendGrad: n.blendGrad, where: n.where.slice(0, 4), madeFirst: made, madeAgain: n.made, atticFrames: attic.length, atticOnce: attic.every(([fc]) => n.multiply[fc] === 1), streetNone: street.every(([fc]) => !n.multiply[fc]) };
    });
    ok('no light is a gradient filled under a blending mode; the light bitmaps are made once and kept; in the attic the dark is multiplied on once a frame, and nowhere else', r.frames > 20 && r.blendGrad === 0 && r.madeAgain === 0 && r.atticFrames >= 2 && r.atticOnce && r.streetNone && errs.length === 0, JSON.stringify(r) + (errs.length ? ' | ' + errs.join(' | ') : ''));
    await ctx.close();
  }

  // ---- the attic's three moments: each plays by the clock once reached, rests, and is never played on the way back
  {
    const CHIPS = () => {
      const f = window.__inspyxFilm, c = f._chip, d = f._draw, put = f._cards.put, rec = (y, h, alpha, pop) => window.__chips.push([Math.round(y), Math.round(h), Math.round(Math.max(0, Math.min(1, alpha * pop)) * 100) / 100, Math.round(Math.max(0, pop) * 100) / 100]);
      window.__chips = []; window.__inPut = false;
      f._chip = function (ctx, x, y, w, h, alpha, pop) { if (!window.__inPut) rec(y, h, alpha, pop); return c.apply(this, arguments); };
      f._cards.put = function (st) { rec(st.y, st.h, st.al, st.pop); window.__inPut = true; try { return put.apply(this, arguments); } finally { window.__inPut = false; } };
      f._draw = function () { window.__chips = []; return d.apply(this, arguments); };
    };
    const tools = () => {
      const f = window.__inspyxFilm, { steps } = window.__t;
      return {
        part: () => window.__chips.filter((c) => c[2] > 0.03 && c[2] < 0.97).length,
        arriving: () => window.__chips.filter((c) => c[2] > 0.03 && c[3] < 0.97).length,
        cards: () => JSON.stringify(window.__chips.map((c) => c.slice(1))),
        // steps of 1/60 s, counting the flashes that start meanwhile
        run: async (n, seen) => { for (let i = 0; i < n; i++) { const was = f._flashNow > 0; await steps(1, 1000 / 60); if (f._flashNow > 0 && !was) seen.flashes++; } },
      };
    };
    // stopped just past each moment's mark: it plays to its end; 600 ms after its last cue nothing is part-way or on
    // its way, and 6 s later nothing new has come; what the checks read names its rest from the first frame on
    const a = await open(STEPPED);
    await a.page.evaluate(CHIPS);
    const m = await a.page.evaluate(async (tools) => {
      const f = window.__inspyxFilm, { frame } = window.__t, T = eval(tools)(), out = [];
      for (let k = 0; k < 5; k++) {
        const mark = [0.02, 0.18, 0.34, 0.575, 0.81][k], end = f._talkPlan()[k].end, seen = { flashes: 0 };
        window.scrollTo(0, f.talkScroll(mark - 0.016)); await frame(); f.settle(); await T.run(4, seen);
        window.scrollTo(0, f.talkScroll(mark + 0.011)); await T.run(1, seen);
        const first = f._talkLive.join(' | ');
        await T.run(Math.round((end + 0.6) * 60), seen);
        const r = { k, part: T.part(), moving: !!f._moving, said: !f._talkNow.partial, cards: window.__chips.length };
        const c0 = T.cards(), l0 = f._talkLive.join(' | ');
        await T.run(360, seen);
        r.same = T.cards() === c0 && f._talkLive.join(' | ') === l0; r.atOnce = first === l0; r.flashes = seen.flashes;
        out.push(r);
      }
      return out;
    }, tools.toString());
    ok('in the attic each moment, reached and left alone, plays to its end by itself: 600 ms after its last cue nothing is part-way or on its way and every word is said, 6 s later nothing new has come, the flash went off once in the third, and what the checks read names its rest at once', m.length === 5 && m.every((r) => r.part === 0 && !r.moving && r.said && r.same && r.atOnce && r.cards >= 2) && m[0].flashes === 0 && m[1].flashes === 0 && m[2].flashes === 1 && m[3].flashes === 0 && m[4].flashes === 0 && a.errs.length === 0, JSON.stringify(m));
    // speech that reads in silence, in the second moment: his words appear one whole word at a time, each when the
    // line's table says (the table paces them about 150 ms a word, longer after a comma and a full stop); Spex's answer
    // starts no sooner than 0.4 s after his last word, and its words come one at a time too
    const sp = await a.page.evaluate(async (tools) => {
      const f = window.__inspyxFilm, { frame } = window.__t, T = eval(tools)(), seen = { flashes: 0 }, W = f._talkWords;
      window.scrollTo(0, f.talkScroll(0.164)); await frame(); f.settle(); await T.run(4, seen);
      window.scrollTo(0, f.talkScroll(0.191));
      const steps = { 2: [], 3: [] }, last = { 2: 0, 3: 0 };
      for (let i = 1; i <= 300; i++) {
        await T.run(1, seen);
        const said = f._talkNow.said;
        for (const k of [2, 3]) { const n = said[k] === 'all' ? W[k].at.length : said[k]; if (n !== last[k]) { steps[k].push([i, n - last[k]]); last[k] = n; } }
      }
      return { steps, at2: W[2].at, at3: W[3].at, ends2: W[2].ends, say2: f._talkPlan()[1].cards[0].say };
    }, tools.toString());
    // frame i (1/60 s each) is the first to show a word due at time t if t <= i/60 and t > (i - 1)/60 (+1 frame: the moment starts at the frame before)
    const whole = (k) => sp.steps[k].every(([, d]) => d === 1) && sp.steps[k].length === sp['at' + k].length;
    const onTime = sp.steps[2].every(([i], j) => Math.abs((i - 1) / 60 - (sp.say2 + sp.at2[j])) <= 1 / 60 + 1e-9);
    const gapOk = sp.steps[3].length && sp.steps[2].length && (sp.steps[3][0][0] - sp.steps[2][sp.steps[2].length - 1][0]) / 60 >= 0.4 - 1e-9;
    // (a plain word: its first word to its second; a comma: the word that ends the first phrase to the next word)
    const c2 = sp.ends2 && sp.ends2.length > 1 ? sp.ends2[0] : -1;
    const paced = c2 >= 1 && sp.at2[c2 + 1] - sp.at2[c2] >= 0.15 + 0.12 - 1e-9 && sp.at2[1] - sp.at2[0] >= 0.15 - 1e-9 && sp.at2[1] - sp.at2[0] < 0.2;
    ok('in the attic speech reads in silence: his words appear one whole word at a time when their table says (about 150 ms a word, longer after a comma), and Spex answers no sooner than 0.4 s after his last word, one word at a time too', whole(2) && whole(3) && onTime && gapOk && paced && a.errs.length === 0, JSON.stringify(sp));
    // a flick across the whole attic in a quarter of a second (most of it under the fly-past's speed): the film
    // catches up, the photo's steps in their short form one after another; never more than two cards arriving at
    // once, the flash at most once, and it ends on the last rest, the picture of that place reached in one jump
    const fl = await a.page.evaluate(async (tools) => {
      const f = window.__inspyxFilm, { frame } = window.__t, T = eval(tools)(), seen = { flashes: 0 };
      const y0 = f.talkScroll(-0.03), y1 = f.talkScroll(1.03), n = 15;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle(); await T.run(90, seen);
      seen.flashes = 0;
      let most = 0;
      for (let i = 1; i <= n; i++) { window.scrollTo(0, y0 + (y1 - y0) * i / n); await T.run(1, seen); most = Math.max(most, T.arriving()); }
      // (7 s: the short forms, then the last moment at reading pace, which ends with the filed card standing 0.65 s)
      for (let i = 0; i < 420; i++) { await T.run(1, seen); most = Math.max(most, T.arriving()); }
      const end = T.cards(), le = f._talkLive.join(' | '), moving = !!f._moving;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y1); await frame();
      return { most, flashes: seen.flashes, moving, same: end === T.cards() && le === f._talkLive.join(' | '), live: le };
    }, tools.toString());
    ok('a flick across the attic in a quarter of a second catches up, the photo\'s steps in short form: never more than two cards arriving at once, the flash at most once, and it ends on the last rest, the very picture of that place reached in one jump', fl.most <= 2 && fl.flashes <= 1 && !fl.moving && fl.same && /water stain at the vent pipe.*Filed/.test(fl.live) && a.errs.length === 0, JSON.stringify(fl));
    await a.ctx.close();
    // scrolled back above the last moment once it has played: no flash and nothing said again; within half a second the
    // picture is the moment before at rest; scrolled down again, the last moment plays again in full, flash and all
    const b = await open(STEPPED);
    await b.page.evaluate(CHIPS);
    const bk = await b.page.evaluate(async (tools) => {
      const f = window.__inspyxFilm, { frame } = window.__t, T = eval(tools)(), seen = { flashes: 0 }, end = f._talkPlan()[2].end;
      window.scrollTo(0, f.talkScroll(0.292)); await frame(); f.settle(); await T.run(30, seen);
      const rest2 = f._talkLive.join(' | ');
      window.scrollTo(0, f.talkScroll(0.372)); await T.run(Math.round((end + 0.6) * 60), seen);
      const down = seen.flashes; seen.flashes = 0;
      window.scrollTo(0, f.talkScroll(0.292)); await T.run(30, seen);
      const r = { down, back: 0, part: T.part(), arriving: T.arriving(), said: !f._talkNow.partial, live: f._talkLive.join(' | ') === rest2 };
      await T.run(90, seen); r.back = seen.flashes; seen.flashes = 0;
      window.scrollTo(0, f.talkScroll(0.372)); await T.run(Math.round((end + 0.6) * 60), seen);
      r.again = seen.flashes;
      return r;
    }, tools.toString());
    ok('scrolling back above the attic\'s third moment (the flash) fires no flash and says nothing again: within half a second the picture is the moment before at rest; scrolled down again, that moment plays again in full, flash and all', bk.down === 1 && bk.back === 0 && bk.part === 0 && bk.arriving === 0 && bk.said && bk.live && bk.again === 1 && b.errs.length === 0, JSON.stringify(bk));
    await b.ctx.close();
    // with motion turned off the attic is ten stills, each a finished picture: no card part-way, no line part-said,
    // no flash, nothing on its way, and nothing drawn while nothing is scrolled
    const c = await open(STEPPED, undefined, { reducedMotion: 'reduce' });
    await c.page.evaluate(CHIPS);
    const st = await c.page.evaluate(async (tools) => {
      const f = window.__inspyxFilm, { frame } = window.__t, T = eval(tools)(), out = [], seen = { flashes: 0 };
      for (let i = 0; i < 10; i++) {
        window.scrollTo(0, f.talkScroll((i + 0.5) / 10)); await frame(); await T.run(2, seen);
        const n0 = f._fc;
        await T.run(60, seen);
        out.push([f._talkStill, f._talkLive.length, T.part(), f._talkNow.partial ? 1 : 0, f._moving ? 1 : 0, f._flashNow > 0 ? 1 : 0, f._fc - n0].join(':'));
      }
      return { out, flashes: seen.flashes };
    }, tools.toString());
    ok('with motion turned off the attic is ten stills, each a finished picture: no card part-way, no line part-said, no flash, nothing on its way, nothing drawn while nothing is scrolled', st.out.join(' ') === '0:1:0:0:0:0:0 1:2:0:0:0:0:0 2:1:0:0:0:0:0 3:2:0:0:0:0:0 4:1:0:0:0:0:0 5:2:0:0:0:0:0 6:1:0:0:0:0:0 7:1:0:0:0:0:0 8:1:0:0:0:0:0 9:2:0:0:0:0:0' && st.flashes === 0 && c.errs.length === 0, JSON.stringify(st));
    await c.ctx.close();
  }

  // ---- the attic's light plays by the clock: the eye opens from 0.45 as the attic first shows, about 1.5 s to open;
  //      Spex's light strikes full within 60 ms, its first frames read about 15% over, settled by 0.3 s
  {
    const { ctx, page, errs } = await open(STEPPED);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, steps } = window.__t, L = () => f._lightNow || {};
      // into the attic from the street, a screen a second, then at rest
      // (from past the office's put-away: while the office's cards are up the camera waits at the tailgate)
      const y1 = f.talkScroll(0.025), y0 = Math.max(y1 - 1400, f.deskMoment(3) + 40);
      window.scrollTo(0, y0); await frame(); f.settle(); await steps(3, 1000 / 60);
      // the eye, frame by frame from the first frame of the attic (each frame 1/60 s)
      const eyes = [];
      for (let i = 0; i < 260; i++) { window.scrollTo(0, Math.min(y1, y0 + 14 * i)); await steps(1, 1000 / 60); if (f._cutNow.scene === 'attic' && (eyes.length || L().eye != null)) eyes.push(L().eye); }
      const openAt = eyes.indexOf(1);
      // across the start of the second moment at a reading pace; Spex's light strikes on its cue ("light on,"), seen
      // frame by frame from the frame before it
      window.scrollTo(0, f.talkScroll(0.159)); f.settle(); await steps(30, 1000 / 60);
      for (let u = 0.159; u <= 0.197; u += 0.002) { window.scrollTo(0, f.talkScroll(u)); await steps(1, 1000 / 60); }
      for (let i = 0; i < 400 && !(L().torch > 0); i++) await steps(1, 1000 / 60);
      const seen = [[0, 1]];
      for (let i = 0; i < 30; i++) { const l = L(); seen.push([l.torch, l.over]); await steps(1, 1000 / 60); }
      const on = seen.findIndex(([t]) => t > 0), full = seen.findIndex(([t]) => t >= 1), top = Math.max(...seen.map(([t, o]) => t * o));
      const late = seen[Math.min(seen.length - 1, on + 19)];
      return { first: eyes.length ? +eyes[0].toFixed(3) : null, openAt: openAt, on: on, fullAfter: full - on, top: +top.toFixed(3), late: +(late[0] * late[1]).toFixed(4) };
    });
    ok('the attic\'s light plays by the clock: the eye is 0.45 open as the attic first shows and open within about 1.5 s; Spex\'s light is full within 60 ms, its first frames about 15% over, settled by 0.3 s', r.first != null && r.first < 0.5 && r.openAt >= 70 && r.openAt <= 110 && r.on >= 0 && r.fullAfter >= 0 && r.fullAfter <= 4 && r.top > 1.1 && r.top < 1.16 && Math.abs(r.late - 1) < 0.01 && errs.length === 0, JSON.stringify(r) + (errs.length ? ' | ' + errs.join(' | ') : ''));
    await ctx.close();
  }

  // ---- the flash is a photograph: a white veil and the phone's screen black for its first frame, the veil gone by
  //      about 100 ms, a ghost of it afterwards, the photo held on the phone's screen until 0.6 s, the eye knocked
  //      back to about 0.88 and open again by 1.5 s
  {
    const { ctx, page, errs } = await open(STEPPED);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { steps } = window.__t;
      window.scrollTo(0, f.talkScroll(0.292)); f.settle(); await steps(90, 1000 / 60);
      const y0 = f.talkScroll(0.292), y1 = f.talkScroll(0.372), seen = [];
      let fired = -1;
      for (let i = 0; i < 160 && fired < 0; i++) { window.scrollTo(0, Math.min(y1, y0 + 8 * i)); await steps(1, 1000 / 60); if (f._flashNow > 0) fired = i; }
      for (let i = 0; i < 100; i++) { const l = f._lightNow; seen.push([l.shutter, l.veil, l.laid ? l.ghost : 0, l.knock, f._flashNow]); await steps(1, 1000 / 60); }
      const at = (sec) => seen[Math.round(sec * 60)];
      const photoEnd = seen.findIndex((x, i) => i > 2 && x[0] === 'live');
      return { fired: fired >= 0, first: seen[0][0] + ' ' + seen[0][1].toFixed(2), veil100: +at(0.1)[1].toFixed(3), ghost: seen.filter((x) => x[2] > 0).length, ghostAt: +at(0.2)[2].toFixed(3), photoEnd: photoEnd, knock: +Math.min(...seen.map((x) => x[3])).toFixed(3), knockEnd: +seen[seen.length - 1][3].toFixed(3), peak: Math.max(...seen.map((x) => x[4])) };
    });
    ok('the flash is a photograph: a white veil and the phone\'s screen black for its first frame, the veil gone by about 100 ms, a ghost of it afterwards, the photo held on the phone\'s screen until 0.6 s, the eye knocked back to about 0.88 and open again by 1.5 s', r.fired && /^black 1/.test(r.first) && r.veil100 < 0.15 && r.ghost >= 30 && r.ghost <= 50 && r.ghostAt > 0.1 && r.photoEnd >= 34 && r.photoEnd <= 38 && r.knock > 0.86 && r.knock < 0.9 && r.knockEnd > 0.99 && r.peak === 1 && errs.length === 0, JSON.stringify(r) + (errs.length ? ' | ' + errs.join(' | ') : ''));
    await ctx.close();
  }

  // ---- one scene a frame: the cuts into and out of the attic (the way in through the cut, the fall-back the address
  //      asks for with in=cut; the way in through the vent is checked in wayIn)
  {
    const { ctx, page, errs } = await open(STEPPED, undefined, undefined, 'in=cut');
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { steps } = window.__t, P = CanvasRenderingContext2D.prototype, cv = f._cv;
      const yAt = (T) => { for (let s = 0; s < document.documentElement.scrollHeight; s += 2) if (f._filmTime(s, false) >= T) return s; return -1; };
      // which scenes each drawn frame drew, and whether a canvas as big as the film was laid onto it
      const seen = {}; let big = 0;
      const mark = (name) => { const own = f[name]; f[name] = function () { (seen[f._fc] || (seen[f._fc] = {}))[name] = 1; return own.apply(this, arguments); }; };
      mark('_world'); mark('_shotD');
      const di = P.drawImage; P.drawImage = function (src) { if (this.canvas === cv && src instanceof HTMLCanvasElement && src.width >= cv.width * 0.9 && src.height >= cv.height * 0.9) big++; return di.apply(this, arguments); };
      const out = {}, now = () => f._cutNow;
      // a jump to film times 3.45 and 4.45: a finished picture of one scene
      for (const T of [3.45, 4.45]) { window.scrollTo(0, 0); await steps(2, 16); window.scrollTo(0, yAt(T)); await steps(2, 16); out['T' + T] = [now().scene, now().veil]; }
      // scrolled slowly across each cut (about 4 px a frame, 16 ms a frame), down and back up
      const cross = async (a, b) => {
        const ya = yAt(a), yb = yAt(b); let top = 0, col = null, closes = 0, opens = 0;
        window.scrollTo(0, ya); await steps(30, 16);
        const from = now().scene, part = () => now().veil > 0.2 && now().veil < 0.9;
        const look = () => { if (now().veil > top) { top = now().veil; col = now().col; } if (part()) { if (now().scene === from) closes++; else opens++; } };
        for (let i = 1; i <= 40; i++) { window.scrollTo(0, ya + (yb - ya) * i / 40); await steps(1, 16, look); }
        await steps(40, 16, look);
        return { top: Math.round(top * 100) / 100, through: col && col[0], closes, opens, scene: now().scene, veil: now().veil };
      };
      out.into = await cross(3.40, 3.52); out.backUp = await cross(3.52, 3.40); out.outOf = await cross(4.40, 4.52); out.backIn = await cross(4.52, 4.40);
      // parked just past the line, a finger trembling 0.02 of film time across it
      const at = yAt(3.473), lo = yAt(3.454); window.scrollTo(0, at); await steps(40, 16); let tremble = 0;
      for (let i = 0; i < 20; i++) { window.scrollTo(0, i % 2 ? at : lo); await steps(2, 16, () => { tremble = Math.max(tremble, now().veil); }); }
      out.tremble = tremble; out.parked = now().scene;
      out.both = Object.values(seen).filter((s) => s._world && s._shotD).length; out.big = big; out.frames = Object.keys(seen).length;
      return out;
    });
    const went = (x, scene, dark) => x.top > 0.95 && x.closes >= 3 && x.opens >= 3 && x.scene === scene && x.veil === 0 && (dark ? x.through < 30 : x.through > 200);
    ok('one scene a frame (the way in through the cut, in=cut): at film times 3.45 and 4.45 and all through both cuts no frame draws the street and the attic, and no second full-size canvas is laid on; into the attic the picture closes into the dark and opens on it, out of it through light, back the same ways; a finger trembling on a cut does not make it cut',
      r['T3.45'][0] === 'street' && r['T3.45'][1] === 0 && r['T4.45'][0] === 'attic' && r['T4.45'][1] === 0 && went(r.into, 'attic', true) && went(r.backUp, 'street', true) && went(r.outOf, 'street', false) && went(r.backIn, 'attic', false) &&
      r.tremble === 0 && r.parked === 'attic' && r.both === 0 && r.big === 0 && r.frames > 200 && errs.length === 0, JSON.stringify(r) + (errs.length ? ' | ' + errs.join(' | ') : ''));
    await ctx.close();
  }

  await lidColour(browser, url, ok);

  // ---- the lid's colour (an iPhone's top bar): it follows the place the scroll came to, and the picture is never read for it
  {
    const { ctx, page, errs } = await open(null, undefined, { userAgent: IPHONE });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const lid = () => (getComputedStyle(document.querySelector('[data-lid]')).backgroundColor.match(/\d+/g) || []).map(Number);
      await wait(400);
      // two places within a few frames of each other: the lid follows the second at once
      window.scrollTo(0, f.deskScroll(0.5)); await frame(); const day = lid();
      window.scrollTo(0, f.talkScroll(0.319)); await frame(); const soon = lid();
      await wait(500); const dark = lid();
      // at rest in the attic the picture lives (Spex's voice), and nothing of it is read back
      const g = CanvasRenderingContext2D.prototype.getImageData; let reads = 0;
      CanvasRenderingContext2D.prototype.getImageData = function () { if (this.canvas === f._cv) reads++; return g.apply(this, arguments); };
      const d0 = f._fc; await wait(1000);
      CanvasRenderingContext2D.prototype.getImageData = g;
      return { day, soon, dark, reads, draws: f._fc - d0 };
    });
    ok('an iPhone\'s lid takes the colour of the place the scroll came to rest at, also when two places follow within a few frames, and the film\'s picture is never read back for it', r.day[2] > 150 && r.dark[0] < 70 && r.dark[2] < 90 && r.soon.join() === r.dark.join() && r.reads === 0 && r.draws > 10 && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  // ---- the night glass: the page's card and header bar are smoked only while the film draws the attic alone
  {
    const walk = async (more) => {
      const { ctx, page, errs } = await open(STEPPED, undefined, more);
      const r = await page.evaluate(async () => {
        const f = window.__inspyxFilm, { steps } = window.__t, html = document.documentElement;
        const end = document.documentElement.scrollHeight - innerHeight, n = 160, out = { on: 0, attic: 0, wrong: [] };
        const look = (y, dir) => {
          // (on the way in: the attic's dark seen through the vent's gap lies under the whole of the page's card)
          const v = f._ventNow, cr = document.querySelector('[data-scene="3"] [data-card]').getBoundingClientRect();
          const under = !!v && v.close && v.attic && v.gap[0] <= cr.top && v.gap[1] >= cr.bottom;
          const want = !f._isOff && !!f._cutNow && (f._cutNow.scene === 'attic' || under), has = html.classList.contains('film-night');
          if (want) out.attic++;
          if (has) out.on++;
          if (want !== has && out.wrong.length < 4) out.wrong.push(dir + ' ' + Math.round(y));
        };
        // (each place is a jump of a page's 160th; a state that lasts a frame or two after a jump is not seen by a
        // visitor, so two more drawn frames pass after the jump's own before the glass is read)
        for (let i = 0; i <= n; i++) { const y = end * i / n; window.scrollTo(0, y); await steps(2 + 2, 1000 / 60); look(y, 'down'); }
        out.down = out.on;
        for (let i = n; i >= 0; i--) { const y = end * i / n; window.scrollTo(0, y); await steps(2 + 2, 1000 / 60); look(y, 'up'); }
        out.up = out.on - out.down;
        return out;
      });
      await ctx.close();
      return Object.assign(r, { errs: errs.length });
    };
    const phone = await walk(), wide = await walk({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
    ok('the page\'s glass is night glass only while the film draws the attic alone, or the attic seen through the vent lies under the whole page\'s card, both ways down the page, on a phone and in the wide layout (where the attic takes the whole window behind the words)', phone.wrong.length === 0 && phone.down > 5 && phone.up > 5 && wide.wrong.length === 0 && wide.down > 5 && wide.up > 5 && phone.errs === 0 && wide.errs === 0, JSON.stringify({ phone, wide }));
  }

  // ---- life at rest in the attic: it lives for a while after the last scroll, then rests and draws nothing
  {
    const { ctx, page, errs } = await open(STEPPED);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { steps, picture } = window.__t;
      window.scrollTo(0, f.talkScroll(0.319)); await steps(30, 1000 / 60);
      const a = picture(), la = f._lb && f._lb.key; await steps(30, 1000 / 60);
      const alive = { changed: picture() !== a, light: !!la && f._lb.key !== la, life: f._lifeA };
      // eleven seconds later, in quarter-second steps: still, and nothing drawn
      await steps(44, 250);
      const b = picture(), d0 = f._fc; await steps(20, 250);
      const asleep = { same: picture() === b, draws: f._fc - d0, life: f._lifeA, moving: !!f._moving };
      // a touch wakes it
      window.dispatchEvent(new Event('pointerdown')); await steps(30, 1000 / 60);
      const woke = { life: f._lifeA, changed: picture() !== b };
      return { alive, asleep, woke };
    });
    ok('in the attic at rest the picture lives (the camera sways, his hand and its light wander) for 8 s after the last scroll, then eases to a stop and draws nothing at all; a touch brings it back', r.alive.changed && r.alive.light && r.alive.life === 1 && r.asleep.same && r.asleep.draws === 0 && r.asleep.life === 0 && !r.asleep.moving && r.woke.life === 1 && r.woke.changed && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  // ---- the attic's put-away: he lowers the phone and the light goes out; back up, it comes up lit, with no flash
  {
    const { ctx, page, errs } = await open(STEPPED);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { steps } = window.__t, sp = () => f._springs['talk.raise'];
      let flashes = 0;
      const watch = () => { if (f._flashNow > 0) flashes++; };
      window.scrollTo(0, f.talkScroll(0.95)); await steps(90, 1000 / 60);
      const held = { torch: f._lightNow.torch, raise: +sp().x.toFixed(3) };
      flashes = 0;
      window.scrollTo(0, f.talkScroll(1) + 140); await steps(3, 1000 / 60, watch);
      window.scrollTo(0, f.talkScroll(1) + 300); await steps(90, 1000 / 60, watch);
      const away = { torch: f._lightNow.torch, raise: +sp().x.toFixed(3), scene: f._cutNow.scene };
      window.scrollTo(0, f.talkScroll(1) + 140); await steps(3, 1000 / 60, watch);
      window.scrollTo(0, f.talkScroll(0.95)); await steps(90, 1000 / 60, watch);
      const back = { torch: f._lightNow.torch, raise: +sp().x.toFixed(3) };
      return { held, away, back, flashes };
    });
    ok('at the attic\'s put-away he lowers the phone and Spex\'s light goes out; scrolled back up he raises it again, lit, and no flash fires either way', r.held.torch === 1 && r.held.raise > 0.98 && r.away.torch === 0 && r.away.raise < 0.02 && r.away.scene === 'attic' && r.back.torch === 1 && r.back.raise > 0.98 && r.flashes === 0 && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }

  // ---- the night glass reads: white words on the smoked tint, over the attic dark, in torchlight and in the flash
  {
    const out = [];
    for (const [name, at, pose] of [['dark', 0.159, null], ['torch', 0.319, null], ['flash', 0.401, { flash: 0.02 }]]) {
      const { ctx, page, errs } = await open((p) => { window.__inspyxClock = { now: () => 5000, mode: 'hold', pose: p || undefined }; }, pose);
      await page.evaluate(async (at) => { window.scrollTo(0, window.__inspyxFilm.talkScroll(at)); await window.__t.frame(); await window.__t.frame(); }, at);
      await page.waitForTimeout(450);
      // the words' colours and boxes, then the same boxes with the words taken out (what lies behind them)
      const els = await page.evaluate(() => {
        const card = document.querySelector('[data-scene="3"] [data-card]');
        return { night: document.documentElement.classList.contains('film-night'), list: ['.tag span', '.kicker', 'h2', '.say'].map((q) => { const e = card.querySelector(q), b = e.getBoundingClientRect(); return { q, col: getComputedStyle(e).color, box: [b.left, b.top, b.width, b.height].map(Math.round) }; }) };
      });
      await page.addStyleTag({ content: '[data-scene="3"] [data-card] *{color:transparent !important; -webkit-text-fill-color:transparent !important}' });
      await page.waitForTimeout(450);
      // (the pictures are read in a blank page: the site's own rules forbid it pictures from data addresses)
      const blank = await ctx.newPage(), worst = [];
      for (const e of els.list) {
        const png = await page.screenshot({ clip: { x: e.box[0], y: e.box[1], width: e.box[2], height: e.box[3] } });
        const c = await blank.evaluate(async ([b64, col]) => {
          const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
          const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
          const x = cv.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, cv.width, cv.height).data;
          const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
          const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
          const k = col.match(/[\d.]+/g).map(Number), a = k.length > 3 ? k[3] : 1;
          let low = Infinity;
          for (let i = 0; i < d.length; i += 4) {
            const t = [0, 1, 2].map((j) => k[j] * a + d[i + j] * (1 - a)), lt = L(t[0], t[1], t[2]), lb = L(d[i], d[i + 1], d[i + 2]);
            low = Math.min(low, (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05));
          }
          return +low.toFixed(2);
        }, [png.toString('base64'), e.col]);
        worst.push(e.q + ' ' + c);
      }
      out.push({ name, night: els.night, worst, low: Math.min(...worst.map((w) => +w.split(' ').pop())), errs: errs.length });
      await ctx.close();
    }
    ok('on the night glass every word stands out from what lies behind it at 4.5 to 1 or more: in the attic\'s dark, in Spex\'s light and in the flash\'s white frame', out.length === 3 && out.every((o) => o.night && o.low >= 4.5 && o.errs === 0), JSON.stringify(out));
  }
  await atticStage(browser, url, ok);
  await callScene(browser, url, ok);
  await deskScene(browser, url, ok);
  await cameraPath(browser, url, ok);
  await cameraBoth(browser, url, ok);
  await cameraWait(browser, url, ok);
  await phoneObject(browser, url, ok);
  await capsuleLeaves(browser, url, ok);
  await jobRide(browser, url, ok);
  await ridePace(browser, url, ok);
  await jobOrder(browser, url, ok);
  await tablet(browser, url, ok);
  await calOut(browser, url, ok);
  await sunShadow(browser, url, ok);
  await photoPace(browser, url, ok);
  await wayIn(browser, url, ok);
  await wayOut(browser, url, ok);
  await pageCards(browser, url, ok);
  await depthPlanes(browser, url, ok);
  await morningOpening(browser, url, ok);
  await inspectorRig(browser, url, ok);
  await inspectorActs(browser, url, ok);
  await upright(browser, url, ok);
  await doorAct(browser, url, ok);
  await shortPhones(browser, url, ok);
  await downAct(browser, url, ok);
  await downWide(browser, url, ok);
  await evening(browser, url, ok);
  await reportPages(browser, url, ok);
  await readOrder(browser, url, ok);
  await voiceScene(browser, url, ok);
  await wideOnce(browser, url, ok);
  await wideFree(browser, url, ok);
  await wideContrast(browser, url, ok);
  await wideMist(browser, url, ok);
  await wideMistHouse(browser, url, ok);
  await wideMistSoft(browser, url, ok);
  await wideSky(browser, url, ok);
  await wideStreet(browser, url, ok);
  await wideTrees(browser, url, ok);
  await wideStill(browser, url, ok);
  await wideCards(browser, url, ok);
  await wideCab(browser, url, ok);
  await wideAttic(browser, url, ok);
  await wideObjects(browser, url, ok);
  await wideLower(browser, url, ok);
  await wideGrain(browser, url, ok);
  await wideGrainAt(browser, url, ok);
  await wheelGlide(browser, url, ok);
  await glideJump(browser, url, ok);
  await shotPin(browser, url, ok);
  await scrollThrough(browser, url, ok);
  await stillMouse(browser, url, ok);
  await cardWords(browser, url, ok);
  await houseRoof(browser, url, ok);
  await pointerDepth(browser, url, ok);
  await budgetStore(browser, url, ok);
  await budgetRest(browser, url, ok);
  await budgetOrder(browser, url, ok);
  await budgetPhone(browser, url, ok);
  await budgetHeld(browser, url, ok);
  await budgetTurn(browser, url, ok);
}

// ---- the pixel budget (BUDGET, PACE; see "The pixel budget" in the manual). Each a part of its own.
// The canvas's store never over the budget in force (`budgetstore`, one size and density a unit): at the six wide
// sizes at 1x and 2x, on a clock the check steps (the meter is off; each step is asked as the meter asks it and taken
// at rest), from the start down step by step to the last thing given up and back up to the top: at every step the
// canvas's px (width x height) are no more than the budget in force and its rounding (half a px a side), the scale is
// within [0.75, the screen's density up to 2], the canvas is round(window x scale), and the start's budget is
// 5.2 million px (or the step below that the window can use, where it fills fewer). The steps come in the plan's
// order (the mouse first, then sharpness to the floor, then the life at rest, then every second frame) and go back in
// the reverse order.
async function budgetStore(browser, url, ok) {
  for (const [w, h, d] of [[960, 600, 1], [960, 600, 2], [1280, 600, 1], [1280, 600, 2], [1440, 900, 1], [1440, 900, 2], [1920, 1080, 1], [1920, 1080, 2], [2560, 1440, 1], [2560, 1440, 2], [1600, 1900, 1], [1600, 1900, 2]]) {
    const { ctx, page, errs } = await opener(browser, url)(STEPPED, null, { viewport: { width: w, height: h }, deviceScaleFactor: d, isMobile: false, hasTouch: false });
    const r = await page.evaluate(async (d) => {
      const f = window.__inspyxFilm, { steps } = window.__t, cv = f._cv, W = window.innerWidth, H = window.innerHeight, cap = Math.min(d, 2);
      await steps(20, 1000 / 60);
      const look = () => { const b = f.budget(); return b && { k: b.k, s: b.s, budget: Math.round(b.budget), force: Math.round(b.force), scale: b.scale, cw: cv.width, ch: cv.height, over: cv.width * cv.height - b.force, slack: 0.5 * b.scale * (W + H) + 1, round: cv.width === Math.round(W * b.scale) && cv.height === Math.round(H * b.scale) }; };
      const seen = [look()];
      for (const dir of [-1, 1]) for (let i = 0; i < 24; i++) {
        const a = seen[seen.length - 1]; f.budgetAsk(dir); await steps(14, 1000 / 60); const b = look(); if (!b || (b.k === a.k && b.s === a.s)) break; seen.push(b);
      }
      const px = W * H, top = Math.ceil(Math.log(cap * cap * px / 5.2e6) / Math.log(1.25) - 1e-9), k0 = Math.min(0, top);
      return { cap, seen, start: seen[0] && seen[0].k === k0 && seen[0].s === 0 && Math.abs(seen[0].budget - 5.2e6 * Math.pow(1.25, k0)) < 2 };
    }, d);
    await ctx.close();
    const S = (r && r.seen) || [], bad = S.filter((q) => !q || q.over > q.slack || !(q.scale >= Math.min(0.75, r.cap) - 1e-9 && q.scale <= Math.min(2, r.cap) + 1e-9) || !q.round);
    // (the order: down, s never falls and k never rises; s goes 0 -> 1 with k standing, k falls only while s is 1, then
    // s 2 and 3 with k standing; up, the same backwards)
    let order = S.length > 1;
    const turn = S.findIndex((q, i) => i > 0 && (q.s < S[i - 1].s || q.k > S[i - 1].k));
    const downs = turn < 0 ? S : S.slice(0, turn), ups = turn < 0 ? [] : S.slice(turn - 1);
    for (let i = 1; i < downs.length; i++) { const a = downs[i - 1], b = downs[i]; if (!((b.s === a.s + 1 && b.k === a.k) || (b.s === 1 && a.s === 1 && b.k === a.k - 1) || (a.s === 0 && b.s === 0 && a.k > 0 && b.k === a.k - 1))) order = false; }
    for (let i = 1; i < ups.length; i++) { const a = ups[i - 1], b = ups[i]; if (!((b.s === a.s - 1 && b.k === a.k) || (b.s === 1 && a.s === 1 && b.k === a.k + 1) || (a.s === 0 && b.s === 0 && b.k === a.k + 1))) order = false; }
    const last = downs[downs.length - 1];
    ok('the pixel budget (' + w + ' x ' + h + ' at ' + d + 'x): from the start (5.2 million px, or what the window can use) down to the last thing given up and back, the canvas never holds more px than the budget in force (and its rounding), its scale stays within 0.75 and the density up to 2, and the steps come in the plan\'s order (the mouse, sharpness to the floor, the life at rest, every second frame) and go back in the reverse order',
      !!r && r.start && bad.length === 0 && order && !!last && last.s === 3 && ups.length >= downs.length && errs.length === 0,
      JSON.stringify({ errs, start: r && r.start, bad: bad.slice(0, 3), order, steps: S.map((q) => q && [q.k, q.s, q.scale.toFixed(3), q.cw + 'x' + q.ch, q.force]) }).slice(0, 2400));
  }
}

// The scale changes only at rest (`budgetrest`, 1440 x 900 at 2x and 2560 x 1440 at 1x, a unit each): a step is asked
// (as the meter asks it) while the page moves, and the canvas's size is read at every frame: through an even sweep of
// three screens (through the way down), a thumb's pass (strokes with pauses shorter than a rest) and a wheel's notches
// (the film's copy glides on after the page has stopped). The canvas changes size in no frame unless the page has not
// moved for PACE.rest (150 ms) and the film's own scroll stands where the page's does; and each step asked is taken
// once the page rests.
async function budgetRest(browser, url, ok) {
  for (const [w, h, d] of [[1440, 900, 2], [2560, 1440, 1]]) {
    const { ctx, page, errs } = await opener(browser, url)(STEPPED, null, { viewport: { width: w, height: h }, deviceScaleFactor: d, isMobile: false, hasTouch: false });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, cv = f._cv, rows = [], H = window.innerHeight;
      const tick = async () => { window.__clk += 1000 / 60; await window.__t.frame(); rows.push({ y: Math.max(0, window.pageYOffset), fs: f._lastFs, w: cv.width, leg: rows.leg }); };
      const legs = {};
      // (after each leg: frames until the film's copy stands where the page does, then 40 more; a step is taken when the
      // budget's log has one more entry: a step that gives up the mouse's redraws does not change the canvas)
      const leg = async (name, fn) => { rows.leg = name; const g0 = f.budget().log.length; f.budgetAsk(-1); await fn(); let n = 0; while (f._lastFs !== Math.max(0, window.pageYOffset) && n++ < 1200) await tick(); legs[name + 'Wait'] = n; for (let i = 0; i < 40; i++) await tick(); legs[name] = { taken: f.budget().log.length === g0 + 1, left: f.budget().ask }; };
      for (let i = 0; i < 20; i++) await tick();
      rows.leg = 'top'; window.scrollTo(0, 0); await tick(); f.settle(); for (let i = 0; i < 20; i++) await tick();
      // an even sweep, 12 px a frame, three screens down
      await leg('sweep', async () => { for (let y = 0; y <= 3 * H; y += 12) { window.scrollTo(0, y); await tick(); } });
      // a thumb's pass: strokes of six frames, 40 px a frame, each followed by five still frames (83 ms)
      await leg('thumb', async () => { for (let k = 0; k < 14; k++) { for (let i = 0; i < 6; i++) { window.scrollBy(0, 40); await tick(); } for (let i = 0; i < 5; i++) await tick(); } });
      // a wheel's notches: four of 100 px, a frame apart; the film's copy glides on after the page has stopped
      await leg('wheel', async () => { for (let k = 0; k < 4; k++) { window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, deltaMode: 0 })); window.scrollBy(0, 100); await tick(); } });
      // every change of size: the frames before it (back to the last move of the page) and the film's copy
      const bad = [];
      for (let i = 1; i < rows.length; i++) if (rows[i].w !== rows[i - 1].w) {
        let still = 0; for (let j = i - 1; j >= 0 && rows[j].y === rows[i].y; j--) still++;
        if (still * 1000 / 60 < 150 - 1e-6 || rows[i].fs !== rows[i].y) bad.push({ leg: rows[i].leg, i, still, y: rows[i].y, fs: rows[i].fs });
      }
      return { legs, bad, changes: rows.filter((q, i) => i > 0 && q.w !== rows[i - 1].w).map((q) => q.leg + ':' + q.w), frames: rows.length };
    });
    await ctx.close();
    const L = (r && r.legs) || {};
    ok('the pixel budget (' + w + ' x ' + h + ' at ' + d + 'x): the canvas changes size only at rest (the page unmoved for 150 ms and the film\'s own scroll caught up), never between two frames in motion: through an even sweep, a thumb\'s pass and a wheel\'s notches (the film\'s copy gliding on after the page has stopped), and each step asked is taken once it rests',
      !!r && r.bad.length === 0 && ['sweep', 'thumb', 'wheel'].every((k) => L[k] && L[k].taken) && L.wheelWait > 0 && errs.length === 0,
      JSON.stringify({ errs, bad: r && r.bad.slice(0, 4), legs: L, changes: r && r.changes, frames: r && r.frames }).slice(0, 1600));
  }
}

// The order of giving up on a slow machine (`budgetorder`, 1440 x 900 at 2x). The machine is slowed the same way in
// both engines and on any load: a stepped clock that lets the budget's meter read it (`pace: true`) moves on 40 ms
// between frames while the page is scrolled (every frame late), and 1000/60 ms while it rests. The page is scrolled
// down a screen and back again and again, resting at the top between. The steps the governor takes, read at each
// rest, come in the plan's order: the mouse's redraws first, then sharpness down to the floor of 0.75, then the life
// at rest, then every second frame while scrolling; and at the top the page's boxes (every block's place and size)
// are the same after each step as before the first. Each giving up is seen: after the first a moving mouse moves
// nothing; after the life at rest nothing is drawn while the page rests; after the last, a scroll draws about every
// second frame. Then, at a machine's full pace (every frame 1000/60 ms), it climbs back in the reverse order to the
// start's sharpness.
async function budgetOrder(browser, url, ok) {
  const PACED = () => { window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step', pace: true }; };
  const { ctx, page, errs } = await opener(browser, url)(PACED, null, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, isMobile: false, hasTouch: false });
  const boxes = () => page.evaluate(() => Array.from(document.querySelectorAll('header, main, section, [data-scene], [data-card], .hero-in, .hero-in > *, [data-shot], canvas')).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top + window.scrollY, r.width, r.height].map(Math.round).join(','); }).join(';'));
  const state = () => page.evaluate(() => { const b = window.__inspyxFilm.budget(); return b && { k: b.k, s: b.s, scale: Math.round(b.scale * 1000) / 1000 }; });
  const tick = (ms, n) => page.evaluate(async ([ms, n]) => { for (let i = 0; i < n; i++) { window.__clk += ms; await window.__t.frame(); } }, [ms, n]);
  // a screen down and back at 10 px a frame, each frame `ms` apart, then a rest of 60 frames at a full pace
  const cycle = (ms) => page.evaluate(async (ms) => { const H = window.innerHeight, go = async (y) => { window.scrollTo(0, y); window.__clk += ms; await window.__t.frame(); };
    for (let y = 0; y <= H; y += 10) await go(y); for (let y = H; y >= 0; y -= 10) await go(y);
    for (let i = 0; i < 60; i++) { window.__clk += 1000 / 60; await window.__t.frame(); } }, ms);
  await tick(1000 / 60, 30);
  const box0 = await boxes(), seq = [await state()];
  let sameBoxes = true; const seen = { ptr: null, life: null, half: null };
  for (let c = 0; c < 60 && seq[seq.length - 1] && seq[seq.length - 1].s < 3; c++) {
    await cycle(40);
    const st = await state(), a = seq[seq.length - 1];
    if (st && (st.k !== a.k || st.s !== a.s)) {
      seq.push(st);
      if ((await boxes()) !== box0) sameBoxes = false;
      // what the step gave up, seen at once
      if (st.s === 1 && a.s === 0) {
        await page.mouse.move(200, 450); await tick(1000 / 60, 20);
        const o0 = await page.evaluate(() => String(window.__inspyxFilm._ptrOff));
        for (let x = 200; x <= 1200; x += 100) { await page.mouse.move(x, 450); await tick(1000 / 60, 2); }
        await tick(1000 / 60, 30);
        seen.ptr = (await page.evaluate(() => String(window.__inspyxFilm._ptrOff))) === o0;
      }
      // (the life at rest given up: nothing drawn at rest, and its sway stands at nothing for the frames the scroll draws)
      if (st.s === 2 && a.s === 1) seen.life = await page.evaluate(async () => { const f = window.__inspyxFilm, n0 = f._fc; let sway = 0; for (let i = 0; i < 90; i++) { window.__clk += 1000 / 60; await window.__t.frame(); sway = Math.max(sway, f._lifeA || 0); } return f._fc - n0 + sway; });
    }
  }
  if (seq[seq.length - 1] && seq[seq.length - 1].s === 3) {
    seen.half = await page.evaluate(async () => { const f = window.__inspyxFilm; let ticks = 0; const n0 = f._fc; for (let y = 0; y <= 600; y += 6) { window.scrollTo(0, y); window.__clk += 40; await window.__t.frame(); ticks++; } const r = Math.round((f._fc - n0) / ticks * 100) / 100; window.scrollTo(0, 0); for (let i = 0; i < 60; i++) { window.__clk += 1000 / 60; await window.__t.frame(); } return r; });
  }
  // back up at a full pace
  const up = [seq[seq.length - 1]];
  for (let c = 0; c < 80 && up[up.length - 1] && !(up[up.length - 1].s === 0 && up[up.length - 1].k >= 0); c++) {
    await cycle(1000 / 60);
    const st = await state(), a = up[up.length - 1];
    if (st && (st.k !== a.k || st.s !== a.s)) { up.push(st); if ((await boxes()) !== box0) sameBoxes = false; }
  }
  await ctx.close();
  let order = seq.length > 1 && seq[1].s === 1 && seq[1].k === seq[0].k;
  for (let i = 2; i < seq.length; i++) { const a = seq[i - 1], b = seq[i]; if (!((a.s === 1 && b.s === 1 && b.k === a.k - 1 && b.scale < a.scale) || (b.s === a.s + 1 && b.k === a.k && (b.s !== 2 || a.scale === 0.75)))) order = false; }
  // (back up: each step undoes the last one given up, the reverse of the way down)
  const down = seq.map((q) => q.s + ':' + q.k), back = up.map((q) => q.s + ':' + q.k);
  const reverse = back.length >= 2 && back.every((q, i) => q === down[down.length - 1 - i]);
  const end = seq[seq.length - 1];
  ok('the pixel budget, slowed (1440 x 900 at 2x, every frame 40 ms apart while the page moves): the governor\'s steps come in the plan\'s order (the mouse\'s redraws, then sharpness down to the floor of 0.75, then the life at rest, then every second frame while scrolling), each one seen, the page\'s boxes the same after every step; and at a full pace it climbs back in the reverse order to the start',
    order && !!end && end.s === 3 && sameBoxes && seen.ptr === true && seen.life === 0 && seen.half != null && seen.half <= 0.6 && reverse && errs.length === 0,
    JSON.stringify({ errs, order, reverse, sameBoxes, seen, down, back }).slice(0, 2000));
}

// On a phone and a tablet's column the scale is exactly today's (`budgetphone`, a size a unit): at seven phones (at 3x,
// one at 2x) and three tablet sizes (at 2x), on the page's own clock with every frame slowed as in `budgetorder`, after scrolling a screen
// and back three times, the canvas is the window times the density up to 2, to the px, and the film keeps no budget.
async function budgetPhone(browser, url, ok) {
  for (const [w, h, d] of [[393, 852, 3], [375, 667, 3], [320, 568, 2], [360, 640, 3], [360, 780, 3], [412, 915, 3], [430, 932, 3], [768, 1024, 2], [820, 1180, 2], [900, 700, 2]]) {
    const { ctx, page, errs } = await opener(browser, url)(null, null, { viewport: { width: w, height: h }, deviceScaleFactor: d });
    const r = await page.evaluate(async () => {
      const spin = () => { const t = performance.now(); while (performance.now() - t < 45); requestAnimationFrame(spin); }; requestAnimationFrame(spin);
      const f = window.__inspyxFilm, cv = f._cv, H = window.innerHeight;
      for (let c = 0; c < 3; c++) { for (let y = 0; y <= H; y += 12) { window.scrollTo(0, y); await new Promise((r) => requestAnimationFrame(r)); } for (let y = H; y >= 0; y -= 12) { window.scrollTo(0, y); await new Promise((r) => requestAnimationFrame(r)); } await new Promise((r) => setTimeout(r, 400)); }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      return { cw: cv.width, ch: cv.height, want: [Math.round(cv.clientWidth * dpr), Math.round(cv.clientHeight * dpr)], budget: f.budget(), bud: !!f._bud };
    });
    await ctx.close();
    ok('the pixel budget leaves a phone and a tablet\'s column alone (' + w + ' x ' + h + ' at ' + d + 'x, slowed): the canvas is the window times the density up to 2, to the px, and no budget is kept',
      r.cw === r.want[0] && r.ch === r.want[1] && r.budget === null && !r.bud && errs.length === 0, JSON.stringify({ errs, r }));
  }
}

// A window turned from one layout to the other and back (`budgetturn`; 1440 x 900 and 393 x 852, the clock held): each
// time it turns, the film draws again and its canvas is the size it had in that layout at the load (a wide window
// back from a phone's layout must find its budget again, not keep the phone's canvas and stop drawing). Read on the
// canvas and the film's own frame count, so it holds in both engines whether or not a page error is thrown.
async function budgetTurn(browser, url, ok) {
  for (const [w, h] of [[1440, 900], [393, 852]]) {
    const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: w, height: h }, isMobile: false, hasTouch: false });
    const [W2, H2] = w > 900 ? [393, 852] : [1440, 900];
    const look = () => page.evaluate(() => { const f = window.__inspyxFilm; return { fc: f._fc, wide: f._isWide, cw: f._cv.width, ch: f._cv.height }; });
    const seen = [await look()];
    for (const [a, b] of [[W2, H2], [w, h], [W2, H2], [w, h]]) { await page.setViewportSize({ width: a, height: b }); await page.waitForTimeout(250); seen.push(await look()); }
    await ctx.close();
    const first = {}; for (const q of seen) if (!(q.wide in first)) first[q.wide] = q;
    const bad = seen.filter((q, i) => (i && q.fc <= seen[i - 1].fc) || q.cw !== first[q.wide].cw || q.ch !== first[q.wide].ch);
    ok('the pixel budget, a window turned (' + w + ' x ' + h + ' to ' + W2 + ' x ' + H2 + ' and back, twice): each time the film draws again and its canvas is the size it had in that layout at the load',
      seen.length === 5 && seen[1].wide !== seen[0].wide && bad.length === 0 && errs.length === 0, JSON.stringify({ seen, errs: errs.slice(0, 2) }));
  }
}

// Under a held clock the governor takes no step (`budgetheld`, 1440 x 900 at 2x): every frame slowed as in
// `budgetorder`, a step asked as the meter would at once, while the page has not moved since it loaded (at rest, as far
// as the page's own clock can tell), then the page scrolled down a screen and back five times with rests between and
// a step asked again: no step is taken, and the canvas stays at the start's scale.
async function budgetHeld(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(HELD, null, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, isMobile: false, hasTouch: false });
  const r = await page.evaluate(async () => {
    const spin = () => { const t = performance.now(); while (performance.now() - t < 45); requestAnimationFrame(spin); }; requestAnimationFrame(spin);
    const f = window.__inspyxFilm, cv = f._cv, H = window.innerHeight, w0 = cv.width;
    f.budgetAsk(-1); for (let i = 0; i < 30; i++) await new Promise((r) => requestAnimationFrame(r));
    for (let c = 0; c < 5; c++) { if (c === 2) f.budgetAsk(-1); for (let y = 0; y <= H; y += 10) { window.scrollTo(0, y); await new Promise((r) => requestAnimationFrame(r)); } for (let y = H; y >= 0; y -= 10) { window.scrollTo(0, y); await new Promise((r) => requestAnimationFrame(r)); } await new Promise((r) => setTimeout(r, 500)); }
    const b = f.budget();
    return { w0, w1: cv.width, want: Math.round(1440 * Math.min(2, Math.sqrt(5.2e6 / (1440 * 900)))), k: b && b.k, s: b && b.s, log: b && b.log.length };
  });
  await ctx.close();
  ok('the pixel budget under a held clock: slowed, scrolled and asked, the governor takes no step and the canvas keeps the start\'s scale (1440 x 900 at 2x)',
    r.w0 === r.want && r.w1 === r.want && r.k === 0 && r.s === 0 && r.log === 0 && errs.length === 0, JSON.stringify({ errs, r }));
}

// ---- the voices: heard only once the visitor asks for sound (the checks are in tools/check_voice.js; each is a unit
// of its own here, so a round runs them side by side)
const VOICE_CHECKS = require('./check_voice.js');
async function voiceSilent(browser, url, ok) { await VOICE_CHECKS.voiceSilent(browser, url, ok); }
async function voiceScenes(browser, url, ok) { await VOICE_CHECKS.voiceScenes(browser, url, ok); }
async function voiceFlick(browser, url, ok) { await VOICE_CHECKS.voiceFlick(browser, url, ok); }
async function voiceThumb(browser, url, ok) { await VOICE_CHECKS.voiceThumb(browser, url, ok); }
async function voiceGuards(browser, url, ok) { await VOICE_CHECKS.voiceGuards(browser, url, ok); }
async function voiceTurns(browser, url, ok) { await VOICE_CHECKS.voiceTurns(browser, url, ok); }
async function voiceButton(browser, url, ok) { await VOICE_CHECKS.voiceButton(browser, url, ok); }
async function voiceButtonHides(browser, url, ok) { await VOICE_CHECKS.voiceButtonHides(browser, url, ok); }
async function voiceButtonClear(browser, url, ok) { await VOICE_CHECKS.voiceButtonClear(browser, url, ok); }
async function voiceInvite(browser, url, ok) { await VOICE_CHECKS.voiceInvite(browser, url, ok); }
async function voiceStillButton(browser, url, ok) { await VOICE_CHECKS.voiceStillButton(browser, url, ok); }
async function voiceTryHush(browser, url, ok) { await VOICE_CHECKS.voiceTryHush(browser, url, ok); }
async function voiceScene(browser, url, ok) {
  await voiceSilent(browser, url, ok);
  await voiceScenes(browser, url, ok);
  await voiceFlick(browser, url, ok);
  await voiceThumb(browser, url, ok);
  await voiceGuards(browser, url, ok);
  await voiceTurns(browser, url, ok);
  await voiceButton(browser, url, ok);
  await voiceButtonHides(browser, url, ok);
  await voiceButtonClear(browser, url, ok);
  await voiceInvite(browser, url, ok);
  await voiceStillButton(browser, url, ok);
  await voiceTryHush(browser, url, ok);
}
// The first screen's words are read in the order they are seen: a screen reader reads the page's source, and the
// promise is seen above the buttons on a phone and under them on a wide screen, so its place in the source must
// follow the layout, at the load and when the window turns from one layout to the other (1440x900, 393x852).
async function readOrder(browser, url, ok) {
  const out = [];
  let errAll = 0;
  for (const [w, h] of [[1440, 900], [393, 852]]) {
    const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: w, height: h }, isMobile: false, hasTouch: false });
    const read = (tag) => page.evaluate((tag) => {
      const kids = [...document.querySelectorAll('.hero-in > *')], name = (e) => e.className || e.tagName;
      const src = kids.map(name), seen = kids.map((e) => ({ n: name(e), r: e.getBoundingClientRect() }))
        .sort((a, c) => (Math.abs(a.r.top - c.r.top) > 4 ? a.r.top - c.r.top : a.r.left - c.r.left)).map((x) => x.n);
      return { tag, src: src.join(' '), same: src.join(' ') === seen.join(' ') };
    }, tag);
    out.push(await read(w + 'x' + h));
    await page.setViewportSize(w > 900 ? { width: 393, height: 852 } : { width: 1440, height: 900 }); await page.waitForTimeout(200);
    out.push(await read(w + 'x' + h + ', then turned'));
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(200);
    out.push(await read(w + 'x' + h + ', and back'));
    errAll += errs.length;
    await ctx.close();
  }
  ok('the first screen\'s words are read in the order they are seen: the promise after the buttons in the source on a wide screen, before them on a phone, also after the window turns from one layout to the other and back (1440x900, 393x852)',
    out.length === 6 && out.every((q) => q.same) && /cta promise/.test(out[0].src) && /promise cta/.test(out[3].src) && errAll === 0, JSON.stringify(out));
}

// ---- sun and shadow (see "Sun and shadow" in the manual), 393 x 852 with the clock held: (1) the truck's shadow on
//      the first screen reaches at least twice as far beyond its footprint as in the office (worked out from the
//      ground's points of its shadow, along the way the shadow falls); (2) in the evening's pose the shadows fall to
//      the other side from the first screen's; (3) no shadow is drawn while the attic is the picture, nor once the
//      report's pages are up; (4) four outdoor places (first screen, the call, the office, the evening's pose) are
//      each one picture, with the same shadows, reached from above or from below; (5) on a phone, through the
//      first screen and the call, where a shadow lies over the film's last rows at the right-hand end the page's
//      ground under the film darkens by as much as they do (the ground check in check_home.js, with the same place
//      drawn once without shadows to compare). It is asked at 375 x 667: at 390 x 844 the first screen's words end
//      higher, the film lifts the street with them (ayOf's floor) and the shadows leave the film's last rows (at
//      most 4.9 levels there, under the 6 a sample needs to prove anything); at 375 x 667 the street stands where it
//      did and the shadow darkens those rows by up to 18 levels through both the first screen and the call
//      (notes/build/inspector-acts/run2b1c/tools/ground.js)
async function sunShadow(browser, url, ok) {
  const open = opener(browser, url);
  const a = await open(HELD, undefined, { viewport: { width: 393, height: 852 } });
  const r = await a.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame, picture } = window.__t;
    const at = async (y) => { window.scrollTo(0, Math.max(0, y)); await frame(); await frame(); return f._shadowsNow.map((q) => ({ who: q.who, foot: q.foot, shade: q.shade })); };
    const mid = (pts) => pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
    const reach = (list) => {
      const tr = list.filter((q) => q.who === 'truck');
      if (!tr.length) return 0;
      const fo = mid([].concat(...tr.map((q) => q.foot))), sh = mid([].concat(...tr.map((q) => q.shade))), l = Math.hypot(sh[0] - fo[0], sh[1] - fo[1]) || 1, u = [(sh[0] - fo[0]) / l, (sh[1] - fo[1]) / l];
      const along = (pts) => Math.max(...pts.map((p) => p[0] * u[0] + p[1] * u[1]));
      return Math.max(...tr.map((q) => along(q.shade) - along(q.foot)));
    };
    const side = (list) => list.reduce((s, q) => s + (mid(q.shade)[0] - mid(q.foot)[0]), 0) / Math.max(1, list.length);
    const s4 = f._scn.find((x) => x.n === 4), eve = Math.round(s4.top - f._V + 900), end = Math.round(s4.top - f._V + s4.h + 400);
    const first = await at(0), office = await at(f.deskScroll(0.5)), evening = await at(eve);
    const attic = [];
    for (const u of [0.2, 0.5, 0.8]) { const n = (await at(f.talkScroll(u))).length; attic.push({ u, n, scene: f._cutNow.scene }); }
    const report = (await at(end)).length;
    const both = [];
    for (const y of [150, f.callMoment(1), f.deskScroll(0.5), eve]) {
      await at(y - 400); const da = await at(y); const down = picture();
      await at(y + 400); const ua = await at(y);
      both.push({ y, n: da.length, same: picture() === down && JSON.stringify(da) === JSON.stringify(ua) });
    }
    // (6) the street after sunset is the old sunless picture: the oval under the truck whole, no shade on the fronts,
    //     no cast shadow; wherever the sun is at half strength or more, no oval
    const night = [], day = [];
    for (const e of [0, 250, 500]) { const n = (await at(Math.round(s4.top - f._V + s4.h + e))).length; night.push({ k: f._sun.k, oval: f._ovalNow, front: f._sun.front, n, gone: !!(f._driveNow && f._driveNow.gone) }); }
    for (const y of [0, f.callMoment(1), f.deskScroll(0.5), eve]) { await at(y); day.push({ k: +f._sun.k.toFixed(3), oval: f._ovalNow }); }
    return { truck: [reach(first), reach(office)], side: [side(first), side(evening)], n: [first.length, office.length, evening.length], attic, report, both, night, day };
  });
  await a.ctx.close();
  // (past Last 2 the truck has left (the report's pages): there the kerb is empty, no oval; the oval is asked whole
  //  where night has come and the truck still stands, which on a 1440x900 screen is just above Last 2)
  const wide = await open(HELD, undefined, { viewport: { width: 1440, height: 900 } });
  const kerb = await wide.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, y = f._repMarks()[1] - 20;
    window.scrollTo(0, y); await frame(); await frame();
    return { T: +f._lastT.toFixed(3), k: f._sun.k, oval: f._ovalNow, front: f._sun.front, n: f._shadowsNow.length, gone: !!(f._driveNow && f._driveNow.gone) };
  });
  await wide.ctx.close();
  r.night.push(kerb);
  const t = r.truck, rnd = (v) => Math.round(v * 10) / 10;
  ok('the hour as a shape: the truck\'s shadow on the first screen reaches at least twice as far as in the office (' + rnd(t[0]) + ' and ' + rnd(t[1]) + ' units beyond its footprint)',
    t[1] > 0 && t[0] >= 2 * t[1] && a.errs.length === 0, JSON.stringify(r.truck));
  ok('the shadows fall to the right on the first screen and to the left in the evening\'s pose', r.n[0] > 0 && r.n[2] > 0 && r.side[0] > 0 && r.side[1] < 0, JSON.stringify({ side: r.side.map(rnd), n: r.n }));
  ok('no shadow is drawn while the attic is the picture, nor once the report\'s pages are up', r.attic.every((q) => q.scene === 'attic' && q.n === 0) && r.report === 0, JSON.stringify({ attic: r.attic, report: r.report }));
  ok('after sunset the street is its old picture: behind the report\'s pages the sun is at 0, the truck\'s oval is drawn whole while it stands at the kerb (1440x900, just above Last 2) and none once it has left, the fronts take no shade and nothing casts; wherever the sun is at half strength or more no oval is drawn',
    r.night.length === 4 && !r.night[3].gone && r.night.every((q) => q.k === 0 && q.oval === (q.gone ? 0 : 1) && q.front === 0 && q.n === 0) && r.day.filter((q) => q.k >= 0.5).length >= 3 && r.day.every((q) => q.k < 0.5 || q.oval === 0), JSON.stringify({ night: r.night, day: r.day }));
  ok('with the clock held, the first screen, the call, the office and the evening\'s pose are each one picture with the same shadows, reached from above or from below',
    r.both.every((q) => q.same && q.n > 0) && a.errs.length === 0, JSON.stringify(r.both));
  const g = await open(HELD, undefined, { viewport: { width: 375, height: 667 } });
  const rows = await g.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, c = f._cv, own = f._casters, out = [];
    const read = () => {
      const d = c.getContext('2d').getImageData(c.width - 14, c.height - 40, 6, 40).data, film = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) film[k] += d[i + k] / (d.length / 4);
      return { film, ground: (getComputedStyle(document.querySelector('[data-story]')).backgroundColor.match(/[\d.]+/g) || []).map(Number) };
    };
    for (let y = 0; y <= f.callMoment(2); y += 40) {
      window.scrollTo(0, y); await frame(); await frame();
      const shade = [4, 20, 36].some((dy) => f._shadowsNow.some((q) => f._inPoly(q.poly, [f._W - 11 / f._dpr, (f._Hc || f._Hh) - dy / f._dpr])));
      if (!shade) continue;
      const a = read();
      // the same place drawn without any shadow (the film's caster list emptied from outside, then given back)
      f._casters = () => []; window.scrollTo(0, y - 1); await frame(); window.scrollTo(0, y); await frame(); await frame();
      const b = read(); f._casters = own;
      const dFilm = [0, 1, 2].map((i) => b.film[i] - a.film[i]), dGround = [0, 1, 2].map((i) => b.ground[i] - a.ground[i]);
      out.push({ y, dFilm: Math.round(Math.max(...dFilm)), off: Math.round(Math.max(...dFilm.map((v, i) => Math.abs(v - dGround[i])))) });
    }
    return out;
  });
  await g.ctx.close();
  ok('where a shadow lies over the film\'s last rows at the right-hand end, the page\'s ground under the film darkens with it, by as much as those rows do (375x667, first screen and call: within 6 levels)',
    rows.some((q) => q.dFilm >= 6) && rows.every((q) => q.off <= 6) && g.errs.length === 0, JSON.stringify(rows));
  // On a phone where the first screen's street lifts (393 x 852) the shadows hardly reach the film's last rows (4.9
  // levels at most), so the check above cannot be made there; the seam itself is measured instead: the page's ground
  // under the film against the film's last 40 rows at the right-hand end, every 40 px from the top to the call's
  // second moment. Within 10 levels: the ground is reckoned without the day's sun wash, by design, so the seam stands
  // at 1 to 8.4 levels there (the 6 above is a difference of two such seams, with and without a shadow, in which that
  // standing part cancels); left alone, the bottom was a white strip under the street.
  const sm = await open(HELD, undefined, { viewport: { width: 393, height: 852 } });
  const seam = await sm.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, c = f._cv, out = [];
    for (let y = 0; y <= f.callMoment(2); y += 40) {
      window.scrollTo(0, y); await frame(); await frame();
      const d = c.getContext('2d').getImageData(c.width - 14, c.height - 40, 6, 40).data, film = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) film[k] += d[i + k] / (d.length / 4);
      const st = document.querySelector('[data-story]'), g = (st.style.backgroundColor.match(/[\d.]+/g) || []).map(Number);
      out.push({ y, off: g.length === 3 ? Math.round(Math.max(...film.map((v, k) => Math.abs(v - g[k]))) * 10) / 10 : null });
    }
    return out;
  });
  await sm.ctx.close();
  ok('on a phone where the street lifts, the page\'s ground under the film meets the film\'s last rows at the right-hand end with no seam (393x852, first screen and call, every 40 px: within 10 levels)',
    seam.length >= 20 && seam.every((q) => q.off !== null && q.off <= 10) && sm.errs.length === 0, JSON.stringify({ worst: Math.max(...seam.map((q) => q.off === null ? 999 : q.off)), seam }));
  await sunPace(browser, url, ok);
}
// (6) the day only goes forward: on an even 250 px a second from the top of the page to the evening's pose (393 x 852,
//     the clock stepped) the way the shadows fall never turns back toward the morning's side, frame to frame; (7) the
//     shadows move smoothly: on a thumb's passes (250 px in half a second, then 1.5 s still) from the top through the
//     office, no shadow's far end moves more than 8 px in a frame against its caster's foot on the screen
async function sunPace(browser, url, ok) {
  const open = opener(browser, url);
  const a = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
  const r = await a.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t;
    const tick = async (y) => { window.__clk += 1000 / 60; window.scrollTo(0, Math.round(y)); await frame(); };
    const s4 = f._scn.find((x) => x.n === 4), eve = Math.round(s4.top - f._V + 900);
    window.scrollTo(0, 0); await frame(); f.settle(); for (let i = 0; i < 10; i++) await tick(0);
    const fwd = { frames: 0, back: 0, worst: 0, first: null, last: null };
    let was = null;
    const n = Math.round(eve / 250 * 60);
    for (let k = 1; k <= n; k++) {
      await tick(eve * k / n);
      const d = f._sun.dir[0];
      if (was != null) { fwd.frames++; if (d > was + 1e-9) { fwd.back++; fwd.worst = Math.max(fwd.worst, +(d - was).toFixed(5)); } }
      if (fwd.first == null) fwd.first = +d.toFixed(3);
      fwd.last = +d.toFixed(3); was = d;
    }
    // each shadow's outline against its caster's foot, on the ground, in px of the screen at the foot (so the camera's
    // own moves, a push in or a pan, are not counted as the shadow's): the far end is a point of it, and so is every
    // other (the far end alone swings from one corner of a wide footprint to the other as the sun's way turns past
    // the visitor, though nothing moves); each caster known by its foot on the ground, so a change in the list's order
    // is no move. A move is the furthest any corner of one outline lies from the other outline, both ways round.
    const tips = () => f._shadowsNow.map((q) => {
      const fx = q.foot.reduce((s, p) => s + p[0], 0) / q.foot.length, fv = q.foot.reduce((s, p) => s + p[1], 0) / q.foot.length, o = f._gp(fx, fv, 0), e = f._gp(fx + 1, fv, 0);
      return { key: q.who + ':' + Math.round(fx) + ':' + Math.round(fv), v: q.shade.map((p) => [p[0] - fx, p[1] - fv]), k: Math.hypot(e[0] - o[0], e[1] - o[1]) };
    });
    // (to the other's outline, its edges, not its corners alone: a corner in a straight edge that comes or goes is no move)
    const seg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const apart = (A, B) => { let w = 0; for (const a of A) { let n = Infinity; for (let i = 0; i < B.length; i++) n = Math.min(n, seg(a, B[i], B[(i + 1) % B.length])); w = Math.max(w, n); } return w; };
    const end = f.deskScroll(1), tip = { frames: 0, worst: 0, at: null, casters: 0 };
    window.scrollTo(0, 0); await frame(); f.settle(); for (let i = 0; i < 10; i++) await tick(0);
    let y = 0, prev = tips();
    const step = async (to) => {
      await tick(to);
      const now = tips(), by = {};
      for (const q of prev) by[q.key] = q.v;
      // (the ground's x and v are not the same scale on the screen; the larger, across, is taken for both)
      for (const q of now) {
        const p = by[q.key];
        if (!p || !p.length || !q.v.length) continue;
        tip.frames++;
        const m = Math.max(apart(q.v, p), apart(p, q.v)) * q.k;
        if (m > tip.worst) { tip.worst = +m.toFixed(2); tip.at = [Math.round(to), q.key]; }
      }
      tip.casters = Math.max(tip.casters, now.length);
      prev = now;
    };
    while (y < end) {
      const to = Math.min(end, y + 250);
      for (let k = 1; k <= 30; k++) { const t = k / 30; await step(y + (to - y) * t * t * (3 - 2 * t)); }
      for (let k = 0; k < 90; k++) await step(to);
      y = to;
    }
    return { fwd, tip };
  });
  await a.ctx.close();
  ok('the day only goes forward: on an even 250 px a second from the top of the page to the evening\'s pose, the way the shadows fall never turns back toward the morning\'s side from one frame to the next (393x852)',
    r.fwd.frames > 600 && r.fwd.back === 0 && r.fwd.first > 0 && r.fwd.last < 0 && a.errs.length === 0, JSON.stringify(r.fwd));
  ok('the shadows move smoothly: on a thumb\'s passes from the top of the page through the office, no shadow\'s far end (nor any point of its outline) moves more than 8 px in a frame against its caster\'s foot (393x852)',
    r.tip.frames > 1000 && r.tip.worst <= 8 && a.errs.length === 0, JSON.stringify(r.tip));
}

// ---- no one-off moment while the page flies past (a link's glide down the page; a part of its own: `flypast`)
async function flyPast(browser, url, ok) {
  const open = opener(browser, url);
  {
    // each speed in a page of its own: the flash rests a while after it has gone off, and that rest must not hide
    // a flash the fast run would set off. At two screens a second the scroll stops at the photo's moment (the third)
    // and it plays out; at eight the page flies on through the whole attic and past its put-away.
    const errs = [];
    // `from` is how far above the attic's sequence the pass starts (px): 600 is early in the way in, 120 is just before
    // his climb into the attic, where the evened-out speed has not yet caught up with the page's
    const fly = async (screens, past, from) => { const { ctx, page, errs: e } = await open(STEPPED); const r = await page.evaluate(async ([screens, past, from]) => {
      const f = window.__inspyxFilm, { frame, steps } = window.__t, per = screens * window.innerHeight / 60;
      let y = f.talkScroll(0) - from, top = 0;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y); await frame(); f.settle(); await steps(30, 1000 / 60);
      const to = past ? f.talkScroll(1) + 900 : f.talkScroll(0.45);
      while (y < to) { y = Math.min(to, y + per); window.scrollTo(0, y); await steps(1, 1000 / 60); top = Math.max(top, f._flashNow || 0); }
      await steps(240, 1000 / 60, () => { top = Math.max(top, f._flashNow || 0); });
      const arr = (f._shots || {})['talk.arrive'];
      return { top: Math.round(top * 100) / 100, T: Math.round(f._lastT * 100) / 100, live: f._talkLive.join(' | '), arrive: !!(arr && arr.t0 > 0) };
    }, [screens, past, from]); errs.push(...e); await ctx.close(); return r; };
    // the phone's rings in Mia's scene and the tablet's in Spex Business's are steps of their moments, which a page
    // flying past finishes at once: which of them have gone off (the film notes that each has rung)
    const ONCE = () => { const f = window.__inspyxFilm; return (f._callRang ? ['call.ring'] : []).concat(f._deskRang ? ['desk.ring'] : []).sort().join(','); };
    const rings = async (screens, past) => { const { ctx, page, errs: e } = await open(STEPPED); await page.evaluate('window.ONCE = ' + ONCE.toString()); const r = await page.evaluate(async ([screens, past]) => {
      const f = window.__inspyxFilm, { frame, steps } = window.__t, per = screens * window.innerHeight / 60;
      let y = f.callScroll(0) - 600;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y); await frame(); f.settle(); await steps(30, 1000 / 60);
      // (the slow pass stops on the office's last moment, which then plays where it is rested on; the fast one flies
      // on past the office's put-away, so that every moment of both scenes is flown past)
      const to = past ? f.deskMoment(3) + 200 : f.deskMoment(2);
      while (y < to) { y = Math.min(to, y + per); window.scrollTo(0, y); await steps(1, 1000 / 60); }
      // (6 s at rest: the office begins only once the call's cards, played behind the scroll, are down)
      await steps(360, 1000 / 60);
      return window.ONCE();
    }, [screens, past]); errs.push(...e); await ctx.close(); return r; };
    const slow = await fly(2, false, 600), fast = await fly(8, true, 600), late = await fly(8, true, 120), ringSlow = await rings(2, false), ringFast = await rings(8, true);
    ok('the flash goes off when the attic is scrolled through at two screens a second and the scroll stops at the photo\'s moment, and not when the page flies through the whole attic at eight; the slow pass ends on the photo taken (not yet filed), the fast one with the cards put away; the phone\'s rings in the two scenes before go off at two screens a second (resting on the office\'s last moment) and not at eight (on past the office)', slow.top > 0.9 && fast.top === 0 && /Got it/.test(slow.live) && !/Filed/.test(slow.live) && /call\.ring/.test(ringSlow) && /desk\.ring/.test(ringSlow) && ringFast === '' && fast.live === '' && fast.T > 4.45 && errs.length === 0, JSON.stringify({ slow, fast, ringSlow, ringFast }));
    ok('his climb into the attic plays when the way in is scrolled at two screens a second, and not when the page flies past at eight, also from a start just before it (120 px above the attic\'s sequence), where the evened-out speed is not yet up', slow.arrive && !fast.arrive && !late.arrive && late.top === 0 && errs.length === 0, JSON.stringify({ slow: slow.arrive, fast: fast.arrive, late: late.arrive, lateTop: late.top }));
  }
}

// The attic's stage: its cards in flight and the photo. Kept apart so that it can also be run alone while working
// (require('./check_film.js').attic(browser, url, ok)).
async function atticStage(browser, url, ok) {
  const open = opener(browser, url);
  // one flight at a time: each hand-over between the attic's moments (down 1 to 2 and 2 to 3, back up 3 to 2 and 2 to
  // 1, at reading pace and hurried by a flick), stepped 1/60 s at a time on the film's clock. Two cards of different
  // moments, both above 30% opacity, never overlap by more than 4 px both ways; a card on its way out is never empty
  {
    const a = await open(STEPPED);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, put = f._cards.put, d = f._draw;
      let sts = [];
      f._cards.put = function (st) { sts.push(st); return put.apply(this, arguments); };
      f._draw = function () { sts = []; return d.apply(this, arguments); };
      // (his card while the photo is marked is one card through its two moments, the "filed" card drops out of it and
      // the photo flies into that: the three go together)
      const mom = (key) => (key === 'talk.pop6' || key === 'talk.photo' || key === 'talk.ask' ? 'mark' : Math.floor(+key.slice(8) / 2));
      const look = (acc) => {
        // (the photo lies behind the cards, and counts only while it flies in front of them)
        const L = sts.filter((s) => s.op > 0.3 && (s.kind !== 'photo' || s.over)).map((s) => ({ m: mom(s.key), x0: s.cx - s.w * s.k / 2, x1: s.cx + s.w * s.k / 2, y0: s.cy - s.h * s.k / 2, y1: s.cy + s.h * s.k / 2, empty: s.kind === 'say' && s.said === 0 && s.out }));
        for (let i = 0; i < L.length; i++) {
          if (L[i].empty) acc.empty++;
          for (let j = i + 1; j < L.length; j++) {
            const p = L[i], q = L[j];
            if (p.m === q.m) continue;
            const ox = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), oy = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0);
            if (ox > 4 && oy > 4) { acc.over++; acc.worst = Math.max(acc.worst, Math.round(Math.min(ox, oy))); }
          }
        }
      };
      const run = async (n, acc) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; await frame(); if (acc) { look(acc); acc.cards = Math.max(acc.cards, sts.length); } } };
      const go = async (from, path) => {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, f.talkScroll(from)); await frame(); f.settle(); await run(30);
        const acc = { over: 0, worst: 0, empty: 0, cards: 0 };
        for (const [u, n] of path) { window.scrollTo(0, f.talkScroll(u)); await run(n, acc); }
        return acc;
      };
      return {
        down12: await go(0.105, [[0.191, 300]]),
        down23: await go(0.265, [[0.351, 300]]),
        down34: await go(0.45, [[0.59, 330]]),
        down45: await go(0.7, [[0.825, 330]]),
        up54: await go(0.9, [[0.7, 120]]),
        up43: await go(0.7, [[0.45, 120]]),
        up32: await go(0.399, [[0.292, 120]]),
        up21: await go(0.265, [[0.132, 120]]),
        hurryDown12: await go(0, [[0.031, 20], [0.105, 1], [0.159, 1], [0.201, 300]]),
        hurryDown23: await go(0.132, [[0.191, 40], [0.265, 1], [0.319, 1], [0.361, 300]]),
        hurryDown45: await go(0.45, [[0.59, 60], [0.7, 1], [0.76, 1], [0.825, 330]]),
        hurryUp32: await go(0.292, [[0.372, 40], [0.345, 1], [0.319, 1], [0.292, 120]]),
        hurryUp32late: await go(0.292, [[0.372, 150], [0.345, 1], [0.319, 1], [0.292, 120]]),
        hurryUp21: await go(0.132, [[0.212, 150], [0.186, 1], [0.159, 1], [0.132, 120]]),
        hurryUp54: await go(0.7, [[0.825, 150], [0.79, 1], [0.75, 1], [0.7, 120]]),
        flickBack: await go(1.0, [[0.8, 1], [0.6, 1], [0.4, 1], [0.2, 1], [0.1, 240]]),
      };
    });
    const all = Object.values(r);
    ok('in the attic one flight at a time: at every hand-over between moments (down, back up, hurried by a flick), no two cards of different moments above 30% opacity overlap by more than 4 px (the photo is one of them), a card on its way out is never empty, and never more than eight cards show', all.every((x) => x.over === 0 && x.empty === 0 && x.cards >= 2 && x.cards <= 8) && a.errs.length === 0, JSON.stringify(r));
    await a.ctx.close();
  }
  // the print at rest is big enough to read what is drawn on it: on a phone (393 x 852 and 375 x 667) at least 46% of
  // the film's width, and where it covers no word of the page's card, not his head, not the phone and no card of his
  // or Spex's at rest (a card on its way passes in front of it; the "filed" card it flies into may come under it;
  // read in every frame it lies at rest in a pass at
  // reading pace through the three moments it rests in; his head as the 50 by 70 px under the
  // top of his cap, the phone as the 30 by 50 px under its top)
  for (const [w, h] of [[393, 852], [375, 667]]) {
    const a = await open(STEPPED, undefined, { viewport: { width: w, height: h } });
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, put = f._cards.put, d = f._draw, tc = f._talkCards;
      let sts = [], an = null, at = null;
      f._cards.put = function (st) { sts.push(st); return put.apply(this, arguments); };
      f._draw = function () { sts = []; return d.apply(this, arguments); };
      f._talkCards = function (c, fr, a) { an = a; return tc.apply(this, arguments); };
      const box = (pts) => ({ x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) });
      const look = () => {
        const ph = sts.find((s) => s.kind === 'photo');
        if (!ph || f._photoNow.phase !== 'rest') return;
        const m = ph.m, Q = [[0, 0], [ph.w, 0], [ph.w, ph.h], [0, ph.h]].map(([x, y]) => [m[4] + m[0] * x + m[2] * y, m[5] + m[1] * x + m[3] * y]), P = box(Q);
        // how much of a box the turned print covers, in px (the print clipped to the box, one side at a time)
        const covers = (q) => {
          let poly = Q;
          for (const [ax, sgn, v] of [[0, 1, q.x0], [0, -1, q.x1], [1, 1, q.y0], [1, -1, q.y1]]) {
            const out = [], inside = (p) => sgn * (p[ax] - v) >= 0;
            for (let i = 0; i < poly.length; i++) {
              const p0 = poly[i], p1 = poly[(i + 1) % poly.length];
              if (inside(p0)) out.push(p0);
              if (inside(p0) !== inside(p1)) { const t = (v - p0[ax]) / (p1[ax] - p0[ax]); out.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t]); }
            }
            poly = out;
            if (!poly.length) return 0;
          }
          let a = 0;
          for (let i = 0; i < poly.length; i++) { const p0 = poly[i], p1 = poly[(i + 1) % poly.length]; a += p0[0] * p1[1] - p1[0] * p0[1]; }
          return Math.abs(a) / 2;
        };
        const cards = sts.filter((s) => s.kind === 'say' && s.op > 0.9 && Math.abs(s.k - 1) < 0.02).map((s) => ({ k: s.key, x0: s.cx - s.w * s.k / 2, x1: s.cx + s.w * s.k / 2, y0: s.cy - s.h * s.k / 2, y1: s.cy + s.h * s.k / 2 }));
        const s = an.s, head = { k: 'head', x0: an.head[0] - 25 * s, x1: an.head[0] + 25 * s, y0: an.head[1], y1: an.head[1] + 70 * s }, phone = { k: 'phone', x0: an.phone[0] - 15 * s, x1: an.phone[0] + 15 * s, y0: an.phone[1], y1: an.phone[1] + 50 * s };
        const words = document.querySelector('[data-scene="3"] .card').getBoundingClientRect();
        at = { w: ph.w, P, hits: ((at && at.hits) || []).concat(cards.concat([head, phone, { k: 'words', x0: words.left, x1: words.right, y0: words.top, y1: words.bottom }]).filter((q) => covers(q) > 2).map((q) => q.k)).filter((k, i, all) => all.indexOf(k) === i), rests: ((at && at.rests) || 0) + 1 };
      };
      const run = async (n) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; await frame(); look(); } };
      window.scrollTo(0, f.talkScroll(0.292)); await frame(); f.settle(); await run(30);
      for (const [u, k] of [[0.36, 2], [0.59, 3], [0.825, 4]]) { window.scrollTo(0, f.talkScroll(u)); await run(Math.round((f._talkPlan()[k].end + 0.6) * 60)); }
      return at && { share: Math.round(at.w / innerWidth * 1000) / 1000, hits: at.hits, rests: at.rests, box: [at.P.x0, at.P.y0, at.P.x1, at.P.y1].map(Math.round) };
    });
    ok(w + ' x ' + h + ': the print at rest is at least 46% of the film\'s width and covers no word, not his head, not the phone and no card', !!r && r.share >= 0.46 && r.hits.length === 0 && r.rests > 300 && a.errs.length === 0, JSON.stringify(r));
    await a.ctx.close();
  }
  // the photo, played at reading pace through its three moments (stopped in each until it rests): absent before the
  // flash, then lifted and resting plain; the red circle only once his first new line is said in full, white only
  // after the second, the caption only after the third, the "filed" card only once the caption is written, and never
  // the print and the card's picture at once; in the "filed" card with its check at the last rest, nothing of it
  // moving 600 ms after the moment's end. Scrolled back above each moment, exactly that moment's steps are undone,
  // with no flash and no flight. The page flying past the scene (a flick that ends faster than the fly-past's speed)
  // shows no flight and no flash and ends filed, white and captioned. With motion off each still is finished.
  {
    const a = await open(STEPPED);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, put = f._cards.put, d = f._draw, W = f._talkWords;
      let sts = [];
      f._cards.put = function (st) { sts.push(st); return put.apply(this, arguments); };
      f._draw = function () { sts = []; return d.apply(this, arguments); };
      const run = async (n, each) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; await frame(); if (each) each(); } };
      const filed = () => sts.find((s) => s.kind === 'filed' && s.op > 0.004), photo = () => sts.find((s) => s.kind === 'photo');
      const P = f._talkPlan(), out = {}, end = P[4].end;
      const now = () => ({ phase: f._photoNow.phase, mark: f._photoNow.mark, caption: f._photoNow.caption });
      // his card's line (6, 7 or 8) and whether all its words are said
      const ask = () => { const s = sts.find((x) => x.key === 'talk.ask'); if (!s) return null; const i = [6, 7, 8][s.line]; return { i, all: s.said == null || s.said === W[i].at.length }; };
      window.scrollTo(0, f.talkScroll(0.292)); await frame(); f.settle(); await run(30);
      const seen = [], first = {}, flights = { before: 0, twice: 0, flashed: false };
      const look = () => {
        const ph = f._photoNow.phase, q = ask();
        if (seen[seen.length - 1] !== ph) seen.push(ph);
        if (f._flashNow > 0) flights.flashed = true;
        if (!flights.flashed && (photo() || (filed() && filed().thumb))) flights.before++;
        if (photo() && filed() && filed().thumb) flights.twice++;
        const mark = (name, yes) => { if (yes && !first[name]) first[name] = q ? q.i + (q.all ? ':all' : ':part') : 'no card'; };
        mark('red', f._photoNow.c > 0); mark('white', f._photoNow.wh > 0); mark('caption', f._photoNow.cap > 0);
        if (filed() && !first.filed) first.filed = f._photoNow.cap >= 1 ? 'after the caption' : 'before the caption';
      };
      window.scrollTo(0, f.talkScroll(0.36)); await run(Math.round((P[2].end + 0.6) * 60), look);
      out.taken = now();
      window.scrollTo(0, f.talkScroll(0.59)); await run(Math.round((P[3].end + 0.6) * 60), look);
      out.marked = now();
      window.scrollTo(0, f.talkScroll(0.825)); await run(Math.round((end + 0.6) * 60), look);
      const fs = filed();
      out.play = { fs: Math.round((f._photo.fs || 0) * 10) / 10, seen: seen.join('>'), first, before: flights.before, twice: flights.twice, taken: out.taken, marked: out.marked, thumb: fs ? fs.thumb : null, badge: fs ? fs.badge : null, photo: !!photo(), moving: !!f._moving, end: now() };
      // back up, a moment at a time: each place read after a second, and every frame on the way (no flash, never the
      // print and the card's picture at once)
      let flashes = 0, twice = 0, shows = 0;
      const watch = () => { if (f._flashNow > 0) flashes++; if (photo() && filed() && filed().thumb) twice++; };
      out.back = {};
      for (const [name, u] of [['fourth', 0.7], ['third', 0.45], ['above', 0.292]]) {
        window.scrollTo(0, f.talkScroll(u)); await run(60, () => { watch(); if (name === 'above' && photo()) shows++; });
        out.back[name] = Object.assign(now(), { filed: !!filed(), print: !!photo() });
      }
      out.back.flashes = flashes; out.back.twice = twice; out.back.shows = shows;
      // a flick across the whole scene that ends faster than the fly-past (6 screens a second, read from the film's own
      // speed): no print in flight at any frame, no flash, and the card ends with its picture
      const y0 = f.talkScroll(-0.03);
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle(); await run(60);
      shows = 0; flashes = 0;
      let top = 0;
      // (passed on the way, the print may begin to come in at its place; it is never in flight and never more than half there)
      const seenF = () => { const q = photo(); if (q && (q.op > 0.5 || f._photoNow.phase === 'lift' || f._photoNow.phase === 'fly')) shows++; if (f._flashNow > 0) flashes++; };
      for (let i = 1; i <= 12; i++) { window.scrollTo(0, y0 + (f.talkScroll(0.9) - y0) * i / 12); await run(1, seenF); top = Math.max(top, Math.abs(f._speed || 0) / innerHeight); }
      await run(Math.round((end + 0.6) * 60), seenF);
      const ff = filed();
      out.flick = Object.assign(now(), { top: Math.round(top * 100) / 100, shows, flashes, thumb: ff ? ff.thumb : null, badge: ff ? ff.badge : null });
      // down to the last rest, back up to the scene's 0.05, then down again at reading pace (5 px a frame): in the first
      // frame the "filed" card shows (above 5%) its picture is not shown, and it shows only once the photo has landed
      // (on the page renderer, the picture's element itself is read)
      const card = f._cards.page ? f._cards.cards['talk.pop6'] : null;
      const op = () => (card ? (card.el.classList.contains('on') ? +(card.el.style.opacity || 1) : 0) : (filed() ? filed().op : 0));
      const pic = () => op() > 0.004 && (card ? card.thumb.classList.contains('full') : !!filed().thumb);
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, f.talkScroll(0.825)); await frame(); f.settle(); await run(30);
      const again = { had: pic(), first: null, early: 0, landed: false };
      // (the picture counts as shown only while its card shows at all)
      for (const u of [0.6, 0.3, 0.05]) { window.scrollTo(0, f.talkScroll(u)); await run(20); }
      await run(60);
      again.hidden = op() === 0;
      const look2 = () => {
        if (again.first === null && op() > 0.05) again.first = pic();
        if (pic() && f._photoNow.phase !== 'in') again.early++;
        if (pic()) again.landed = true;
      };
      for (let y = f.talkScroll(0.05); y <= f.talkScroll(0.86); y += 5) { window.scrollTo(0, y); await run(1, look2); }
      await run(Math.round((end + 0.6) * 60), look2);
      out.again = again;
      return out;
    });
    const p = r.play;
    ok('in the attic the photo is taken plain and marked on his word: no photo before the flash; after the flash and the lift it rests with no mark; the red circle comes only once his first new line is said, white only after the second, the caption (at least 11 px) only after the third, the "filed" card only once the caption is written; never in the air and in the card at once; in the "filed" card with its check at the last rest, nothing of it moving 600 ms after the moment\'s end',
      p.seen === 'none>lift>rest>circle>rest>white>rest>caption>rest>fly>in' && p.fs >= 11 && p.taken.phase === 'rest' && p.taken.mark === 'none' && !p.taken.caption && p.marked.mark === 'white' && !p.marked.caption &&
      p.first.red === '6:all' && p.first.white === '7:all' && p.first.caption === '8:all' && p.first.filed === 'after the caption' && p.before === 0 && p.twice === 0 && p.thumb === 1 && p.badge === 1 && !p.photo && !p.moving && a.errs.length === 0, JSON.stringify(p));
    const k = r.back;
    ok('scrolling back above each of the photo\'s moments undoes exactly its steps: above the last the "filed" card goes and the print rests white with no caption, above the circle it rests plain, above the photo\'s moment it is gone; no flash, no flight, never the print and the card\'s picture at once',
      k.fourth.phase === 'rest' && k.fourth.mark === 'white' && !k.fourth.caption && !k.fourth.filed && k.fourth.print && k.third.phase === 'rest' && k.third.mark === 'none' && !k.third.caption && k.third.print && k.above.phase === 'none' && !k.above.print && !k.above.filed && k.shows === 0 && k.flashes === 0 && k.twice === 0 && a.errs.length === 0, JSON.stringify(k));
    ok('the page flying past the attic (a flick that ends faster than 6 screens a second) shows the photo in no flight and no flash, and lands on the "filed" card with its picture and check, the circle white and the caption on', r.flick.top >= 6 && r.flick.shows === 0 && r.flick.flashes === 0 && r.flick.thumb === 1 && r.flick.badge === 1 && r.flick.phase === 'in' && r.flick.mark === 'white' && r.flick.caption && a.errs.length === 0, JSON.stringify(r.flick));
    ok('the "filed" card that comes again after the page went back above it first shows without its picture, and the picture shows only once the photo has landed', r.again.had && r.again.hidden && r.again.first === false && r.again.early === 0 && r.again.landed && a.errs.length === 0, JSON.stringify(r.again));
    await a.ctx.close();
    // with motion off: before the flash no photo; then the photo plain at its place; the red circle; the white circle;
    // the caption; in the "filed" card
    const c = await open(STEPPED, undefined, { reducedMotion: 'reduce' });
    const st = await c.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, put = f._cards.put, d = f._draw;
      let sts = [];
      f._cards.put = function (st) { sts.push(st); return put.apply(this, arguments); };
      f._draw = function () { sts = []; return d.apply(this, arguments); };
      const out = [];
      for (const i of [4, 5, 6, 7, 8, 9]) {
        window.scrollTo(0, f.talkScroll((i + 0.5) / 10)); await frame(); window.__clk += 100; await frame();
        const fs = sts.find((s) => s.kind === 'filed'), n = f._photoNow;
        out.push([f._talkStill, n.phase, n.mark, n.caption ? 'cap' : '-', fs ? fs.thumb + '/' + fs.badge : '-'].join(':'));
      }
      return out.join(' ');
    });
    // the voice bars on the phone move only while someone speaks: up while the words of the second moment come, down
    // (under 5%) from 0.45 s after the last word of a line until the next line's first word, and down at its rest
    const v = await (async () => {
      const b = await open(STEPPED);
      const r = await b.page.evaluate(async () => {
        const f = window.__inspyxFilm, { frame } = window.__t, W = f._talkWords, P = f._talkPlan()[1];
        window.scrollTo(0, f.talkScroll(0.132)); await frame(); f.settle();
        for (let i = 0; i < 30; i++) { window.__clk += 1000 / 60; await frame(); }
        window.scrollTo(0, f.talkScroll(0.191));
        const quiet = [[P.cards[0].say + W[2].last + 0.15 + 0.45, P.cards[1].say], [P.cards[1].say + W[3].last + 0.15 + 0.45, P.end]];
        let up = 0, loud = 0;
        for (let i = 1; i <= Math.round((P.end + 0.6) * 60); i++) {
          window.__clk += 1000 / 60; await frame();
          const t = (i - 1) / 60, a = f._voiceNow;
          up = Math.max(up, a);
          if (quiet.some(([x, y]) => t >= x && t < y - 1 / 60) && a > 0.05) loud++;
        }
        return { up: Math.round(up * 100) / 100, loud, rest: f._voiceNow };
      }).catch((e) => ({ err: String(e) }));
      await b.ctx.close();
      return r;
    })();
    ok('in the attic the voice bars move only while someone speaks: up while the words come, lying down from 0.45 s after a line\'s last word until the next line and at the rest', v.up > 0.9 && v.loud === 0 && v.rest === 0, JSON.stringify(v));
    // the camera creeps with the scroll: between the first moment and the last the near rafters slide against the far
    // gable (measured on one upright line through the vanishing point, where the dolly moves nothing sideways)
    const cr = await c.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, at = [];
      for (const u of [0.1, 0.9]) {
        window.scrollTo(0, f.talkScroll(u)); await frame(); window.__clk += 100; await frame();
        const R = f._atticRoomNow;
        at.push([R.map(R.vx, R.vy + 30, 9)[0], R.map(R.vx, R.vy + 30, 1)[0]]);
      }
      return { near: Math.round((at[1][0] - at[0][0]) * 10) / 10, far: Math.round((at[1][1] - at[0][1]) * 10) / 10 };
    });
    ok('in the attic the near rafters slide against the far gable as the scroll creeps through the conversation (by 3 px or more)', Math.abs(cr.near - cr.far) >= 3, JSON.stringify(cr));
    ok('with motion turned off the photo is a finished picture in each still: none before the flash, plain at its place after "Got it.", then with the red circle, the white circle, the caption, and in the "filed" card at the end', st === '4:none:none:-:- 5:rest:none:-:- 6:rest:red:-:- 7:rest:white:-:- 8:rest:white:cap:- 9:in:white:cap:1/1' && c.errs.length === 0, st);
    await c.ctx.close();
  }
  await cameraMarks(browser, url, ok);
}

// The photo's steps at any pace below the fly-past, on a 393 x 852 and a 375 x 667 phone, stepped 1/60 s at a time on
// the film's clock and read in every frame from the film's own state: passes from the second moment's rest (the light
// on) to 60 px past the last marking moment's point, then 4 s of rest: steady at 100, 250, 600 and 1500 px a second,
// and a thumb (250 px in half a second, a rest of 1.5 s, again), and one at reading pace (stopped in each moment until
// it has finished). In each frame the print's state is one of: - none, P plain (lifting or at rest), r the red circle
// being drawn, R red and whole, w turning white, W white and whole, c the caption being written, C captioned and
// whole, f flying, F in the "filed" card; and his card's lines are read as the film gives them and as the page shows
// them. The chain's own note of each moment is read too (its start, and whether it plays in short form), and the
// words of his line the page shows as said.
async function photoPace(browser, url, ok) {
  const open = opener(browser, url);
  for (const [w, h] of [[393, 852], [375, 667]]) {
    const a = await open(STEPPED, undefined, { viewport: { width: w, height: h } });
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, put = f._cards.put, d = f._draw, ORDER = '-PrRwWcCfF';
      let sts = [];
      f._cards.put = function (st) { sts.push(st); return put.apply(this, arguments); };
      f._draw = function () { sts = []; return d.apply(this, arguments); };
      // the circle's path in the print's picture, as _photoPic lays it, in that canvas's own pixels: how many of 48
      // points on it are clearly red and how many clearly white
      const ring = () => {
        const P = f._photo, cv = P.cv, q = Math.min(2, f._dpr || 1), pw = cv.width / q, ph = cv.height / q, u = pw / 165;
        const cx = pw / 2 - pw * 0.08 + u, cy = ph / 2 - ph * 0.11 + u, rx = 47 * 1.2 * u + 1.5, ry = 36 * 1.2 * u + 1.5, co = Math.cos(-0.2), si = Math.sin(-0.2);
        const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, out = { red: 0, white: 0 };
        for (let i = 0; i < 48; i++) {
          const t = 6.2832 * i / 48, ex = rx * Math.cos(t), ey = ry * Math.sin(t), x = Math.round((cx + ex * co - ey * si) * q), y = Math.round((cy + ex * si + ey * co) * q), j = (y * cv.width + x) * 4;
          if (px[j] > 200 && px[j + 1] < 80 && px[j + 2] < 80) out.red++;
          if (px[j] > 225 && px[j + 1] > 225 && px[j + 2] > 225) out.white++;
        }
        return out;
      };
      // how many words of moment k's line (the first card of the moment) the page shows as said, and of how many: his
      // lines while the photo is marked share his card (TALK_ASK in the film), the others have a card each
      const ASK = [6, 7, 8], TP = f._talkPlan();
      const words = (k) => {
        const i = TP[k].cards[0].i, j = ASK.indexOf(i), c = f._cards.cards && f._cards.cards[j >= 0 ? 'talk.ask' : 'talk.pop' + i];
        const o = c && (j >= 0 ? c.sets && c.sets[j] : c);
        if (!c || !c.on || !o || !o.w) return null;
        return [o.w.filter((e) => e.classList.contains('on')).length, o.w.length];
      };
      const pass = async (kind) => {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, f.talkScroll(0.292)); await frame(); f.settle();
        for (let i = 0; i < 30; i++) { window.__clk += 1000 / 60; await frame(); }
        const y0 = f.talkScroll(0.292), y1 = f.talkScroll(0.81) + 60, log = [], two = { film: 0, page: 0 };
        let stop = -1, rest = -1, was = null, len = 0, still = false, stopT = 0, restT = 0;
        const pix = {}, M = () => f._chains.talk.m, rests = {}, moving = {};
        // the last moment reached; while the scroll rests (and, in the slow steady pass, all along) whether that moment
        // plays in short form, whether its line is seen half said at least 0.5 s after it began, and whether its mark
        // (the circle, the caption) is begun before his line is whole
        const last = () => { let k = -1; M().forEach((q, i) => { if (q.s != null) k = i; }); return k; };
        const said = (into) => {
          const k = last(), q = M()[k];
          if (k < 2 || !TP[k].short) return;
          const e = into[k] || (into[k] = { frames: 0, short: 0, half: 0, early: 0 }), wd = words(k), t = f._now / 1000 - q.s, n = f._photoNow;
          e.frames++;
          if (q.w) e.short++;
          if (wd && wd[0] < wd[1] && (k === 3 ? n.c > 0 : k === 4 ? n.cap > 0 : false)) e.early++;
          if (wd && t >= 0.5 && wd[0] > 0 && wd[0] < wd[1]) e.half++;
        };
        const look = () => {
          const n = f._photoNow, ph = sts.find((s) => s.kind === 'photo'), fs = sts.find((s) => s.kind === 'filed'), ask = sts.find((s) => s.key === 'talk.ask');
          const s = n.phase === 'none' ? '-' : n.phase === 'in' ? 'F' : n.f > 0 ? 'f' : n.cap >= 1 ? 'C' : n.cap > 0 ? 'c' : n.wh >= 1 ? 'W' : n.wh > 0 ? 'w' : n.c >= 1 ? 'R' : n.c > 0 ? 'r' : 'P';
          log.push({ s, op: ph ? ph.op : s === 'F' ? 1 : 0 });
          // in pixels, in the fifth frame red and whole and the fifth white and whole
          len = s === was ? len + 1 : 1; was = s;
          if (len === 5 && (s === 'R' || s === 'W') && !pix[s]) pix[s] = ring();
          // his lines: as the film gives them (the line shown, the one going) and as the page shows them
          if (ask && ask.op > 0.02) {
            const lit = ask.boxes.map((b, j) => (j === ask.line ? (ask.inA == null ? 1 : ask.inA) : j === ask.prev ? ask.fade : 0)).filter((v) => v > 0.02).length;
            if (lit > 1) two.film++;
          }
          const c = f._cards.cards && f._cards.cards['talk.ask'];
          if (c && c.on && c.sets && c.sets.filter((q) => +(q.txt.style.opacity || 0) > 0.02).length > 1) two.page++;
          const still1 = s === 'F' && fs && fs.badge === 1 && fs.thumb === 1;
          if (still1 && !restT) restT = f._now / 1000;
          if (stop >= 0 && rest < 0 && still1) rest = log.length - 1 - stop;
          if (still) said(rests);
          else if (kind === 100) said(moving);
        };
        const to = async (y) => { const p = window.pageYOffset; window.scrollTo(0, Math.round(y)); still = Math.round(y) === Math.round(p); window.__clk += 1000 / 60; await frame(); look(); };
        if (kind === 'thumb') {
          // a thumb: 250 px in half a second, easing in and out, then 1.5 s still, again until the end
          for (let y = y0; y < y1; ) {
            const b = Math.min(y1, y + 250);
            for (let k = 1; k <= 30; k++) { const t = k / 30; await to(y + (b - y) * t * t * (3 - 2 * t)); }
            y = b;
            if (y < y1) for (let k = 0; k < 90; k++) await to(y);
          }
        } else if (kind === 'read') {
          // at reading pace: into each moment in a second, then still until it has finished
          for (const [u, k] of [[0.36, 2], [0.59, 3], [0.825, 4]]) {
            const p = window.pageYOffset, b = f.talkScroll(u);
            for (let i = 1; i <= 60; i++) await to(p + (b - p) * i / 60);
            for (let i = Math.round((f._talkPlan()[k].end + 0.3) * 60); i > 0; i--) await to(b);
          }
        } else for (let y = y0; y < y1; ) { y = Math.min(y1, y + kind / 60); await to(y); }
        stop = log.length - 1; stopT = f._now / 1000;
        const lastK = last();
        for (let i = Math.round((2.5 + TP[lastK].end + 0.5) * 60); i > 0; i--) await to(window.pageYOffset);
        // the run of each state, in order; how long each step stood before the next began
        const runs = [];
        for (const e of log) { const q = runs[runs.length - 1]; if (q && q.s === e.s) { q.n++; if (e.op > 0.5) q.seen++; } else runs.push({ s: e.s, n: 1, seen: e.op > 0.5 ? 1 : 0 }); }
        const seq = runs.map((q) => q.s).join(''), back = runs.some((q, i) => i && ORDER.indexOf(q.s) < ORDER.indexOf(runs[i - 1].s));
        const run = (s) => { const q = runs.find((x) => x.s === s); return q ? (s === 'P' ? q.seen : q.n) : 0; };
        // when the last moment reached began, from the stop, and when the film first came to rest, from the stop and
        // from that moment's start
        const sL = M()[lastK].s, r3 = (v) => +v.toFixed(3);
        const out = { seq: runs.map((q) => q.s + q.n).join(' '), back, all: ['P', 'R', 'W', 'C', 'F'].every((s) => seq.includes(s)), plain: run('P'), red: run('R'), white: run('W'), capt: run('C'), rest, two, pix,
          lastK, began: r3(sL - stopT), atRest: rest >= 0 ? r3(restT - stopT) : null, played: rest >= 0 ? r3(restT - sL) : null, endL: r3(TP[lastK].end), shortLast: M()[lastK].w, rests, moving };
        return out;
      };
      const out = {};
      for (const k of [100, 250, 600, 1500, 'thumb', 'read']) out[k] = await pass(k);
      return out;
    });
    // print (a) the steps in order, each long enough to be seen; (b) his card; (c) the film catches up
    const fast = ['100', '250', '600', '1500', 'thumb'].map((k) => r[k]);
    ok(w + ' x ' + h + ': at any pace below the fly-past the photo\'s steps are each seen, in order: plain at least 0.2 s, then red and whole at least 0.15 s, white and whole at least 0.12 s before the caption begins, captioned and whole at least 0.2 s before it flies, then filed; never a step after a later one',
      fast.every((x) => !x.back && x.all && x.plain >= 12 && x.red >= 9 && x.white >= 7 && x.capt >= 12) && a.errs.length === 0, JSON.stringify(r));
    const px = r.thumb.pix;
    ok(w + ' x ' + h + ': in pixels, at a thumb\'s pace: on the circle\'s path clearly red points while it is red and none white; while it is white clearly white points and none red',
      !!px.R && !!px.W && px.R.red >= 24 && px.R.white === 0 && px.W.red === 0 && px.W.white >= 24 && a.errs.length === 0, JSON.stringify(px));
    ok(w + ' x ' + h + ': his card never shows two lines at once, at every pace and at reading pace (as the film gives them and as the page shows them)',
      Object.values(r).every((x) => x.two.film === 0 && x.two.page === 0) && a.errs.length === 0, JSON.stringify(Object.entries(r).map(([k, x]) => k + ':' + x.two.film + '/' + x.two.page)));
    // (c) the film catches up with what was scrolled past, and the last moment reached plays at reading pace: it
    // begins within 2.5 s of the stop (the moments before it have shown every step by then), the film is at rest no
    // later than 2.5 s plus that moment's reading-pace length after the stop, and no sooner after the moment began
    // than at reading pace (the reading-pace pass gives that time)
    const L = r.read.played, tick = 1.5 / 60;
    ok(w + ' x ' + h + ': the film catches up: in every pass the steps of the moments before the last one reached are shown within 2.5 s of the scroll stopping, and the last one then plays at reading pace: filed, white and captioned in its card with its check no later than 2.5 s plus its reading-pace length after the stop, and no sooner after it began than at reading pace',
      L > 1 && fast.every((x) => x.lastK === r.read.lastK && !x.shortLast && x.began <= 2.5 && x.atRest != null && x.atRest <= 2.5 + x.endL && x.played >= L - tick) && a.errs.length === 0,
      JSON.stringify(Object.entries(r).map(([k, x]) => k + ': moment ' + x.lastK + ' began ' + x.began + ' s after the stop, at rest ' + x.atRest + ' s after it, ' + x.played + ' s after the moment began (its length ' + x.endL + ')')));
    // (d) the moment the scroll rests on is said at speaking pace: with a thumb, during every rest the last moment
    // reached is not in short form, and his line of each marking moment is seen half said at least 0.5 s after the
    // moment began; at a slow steady 100 px a second the same holds for the circle's moment
    const T = r.thumb.rests, S = r['100'].moving[3];
    ok(w + ' x ' + h + ': the moment the scroll rests on is said at speaking pace: while a thumb rests, the moment just reached is never in short form and his lines "draw a circle" and "add a caption" are said word by word, the mark after them; at 100 px a second so is the circle\'s moment',
      [3, 4].every((k) => T[k] && T[k].half > 0) && Object.values(T).every((e) => e.short === 0 && e.early === 0) && !!S && S.short === 0 && S.early === 0 && S.half > 0 && a.errs.length === 0,
      JSON.stringify({ thumb: T, steady100: r['100'].moving }));
    await a.ctx.close();
  }
}

async function cameraMarks(browser, url, ok) {
  const open = opener(browser, url);
  // the camera's marks on the roof (the film's own note of them, _marksNow): at the first moment's rest the four marks
  // are drawn and locked; at the second's they have closed to about a quarter of their first size round the stain; the
  // bolt is dark until the flash is armed and lit from just after that cue until the flash; with motion off each of
  // the three moments' rests shows them in their end places
  {
    const a = await open(STEPPED);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, TP = f._talkPlan();
      const run = async (n, each) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; await frame(); if (each) each(); } };
      const at = async (u) => { window.scrollTo(0, 0); await frame(); window.scrollTo(0, f.talkScroll(u)); await frame(); f.settle(); await run(2); return Object.assign({}, f._marksNow); };
      const m = (x) => ({ lock: +x.lock.toFixed(3), zin: +x.zin.toFixed(3), marks: +x.marks.toFixed(3), bolt: +x.bolt.toFixed(3), half: +x.half.toFixed(1) });
      const first = m(await at(0.105)), second = m(await at(0.265));
      // the second moment at reading pace, then the third up to its flash: when the bolt is lit, in seconds from the cue
      await at(0.132);
      window.scrollTo(0, f.talkScroll(0.191));
      const bolt = { early: 0, late: 0, frames: 0 }, s1 = () => f._chains.talk.m[1].s, now = () => window.__clk / 1000;
      await run(Math.round((TP[1].end + 0.3) * 60), () => {
        const t = now() - s1();
        if (t < TP[1].fx.armed - 1 / 60 && f._marksNow.bolt > 0) bolt.early++;
        if (t > TP[1].fx.armed + 0.3 && f._marksNow.bolt < 0.9) bolt.late++;
        bolt.frames++;
      });
      window.scrollTo(0, f.talkScroll(0.351));
      let flashed = false, dark = 0, upTo = 0;
      await run(Math.round((TP[2].fx.flash + 0.5) * 60), () => {
        if (f._flashNow > 0) flashed = true;
        if (!flashed) { upTo++; if (f._marksNow.bolt < 0.9) dark++; }
      });
      await run(Math.round((TP[2].end + 0.6) * 60));
      return { first, second, bolt, beforeFlash: { frames: upTo, dark, flashed }, after: m(f._marksNow) };
    });
    await a.ctx.close();
    const c = await open(STEPPED, undefined, { reducedMotion: 'reduce' });
    const st = await c.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, out = [];
      for (const i of [1, 3, 9]) {
        window.scrollTo(0, f.talkScroll((i + 0.5) / 10)); await frame(); window.__clk += 100; await frame();
        const x = f._marksNow;
        out.push([f._talkStill, x.lock, x.zin, x.marks, x.bolt].map((v) => +(+v).toFixed(3)).join(':'));
      }
      return out.join(' ');
    });
    await c.ctx.close();
    const q = r.second.half / r.first.half;
    ok('the camera\'s marks: drawn and locked at the first moment\'s rest, closed to about a quarter round the stain at the second\'s, the bolt dark before the flash is armed and lit from its cue to the flash, gone once the photo is filed; with motion off in their end places at each moment\'s rest',
      r.first.lock === 1 && r.first.marks === 1 && r.first.zin === 0 && r.first.bolt === 0 && r.second.lock === 1 && r.second.zin === 1 && r.second.bolt === 1 && q > 0.22 && q < 0.28 &&
      r.bolt.early === 0 && r.bolt.late === 0 && r.bolt.frames > 60 && r.beforeFlash.flashed && r.beforeFlash.frames > 20 && r.beforeFlash.dark === 0 && r.after.marks === 0 && r.after.bolt === 0 &&
      st === '1:1:0:1:0 3:1:1:1:1 9:1:1:0:0' && a.errs.length === 0 && c.errs.length === 0, JSON.stringify(r) + ' | quarter ' + q.toFixed(3) + ' | still ' + st);
  }
}

// The way into the attic: the camera's curve, its flight in through the garage's gable vent, and the cut that stays
// as the fall-back (and is what "reduce motion" shows). Can be run alone (require('./check_film.js').wayin).
async function wayIn(browser, url, ok) {
  const open = opener(browser, url);
  // the curve of the camera's big moves (film._glide): no speed and no acceleration where a move starts or stops; two
  // moves joined at a key keep their speed and acceleration through it; a move that eases in to the speed of its key
  // with half that speed's distance never goes faster than it
  {
    const a = await open(HELD);
    const r = await a.page.evaluate(() => {
      const f = window.__inspyxFilm, K = [[0, 0, 0], [90, 0.5, 1 / 90], [400, 0.5 + 310 / 90, 1 / 90], [480, 0.5 + 310 / 90 + 40 / 90, 0]];
      const g = (x) => f._glide(K, x), h = 0.01, v = (x) => (g(x + h) - g(x - h)) / (2 * h), acc = (x) => (g(x + h) - 2 * g(x) + g(x - h)) / (h * h);
      const vL = (x) => (g(x) - g(x - h)) / h, vR = (x) => (g(x + h) - g(x)) / h;
      let top = 0;
      for (let x = 0; x <= 480; x += 0.5) top = Math.max(top, v(x));
      return { ends: [v(h), v(480 - h), acc(2 * h), acc(480 - 2 * h)].map((x) => Math.abs(x)), joins: [90, 400].map((x) => Math.abs(vL(x) - vR(x))), accJoin: [90, 400].map((x) => Math.abs(acc(x - 3 * h) - acc(x + 3 * h))),
        at: K.map((k) => g(k[0]) - k[1]), held: [g(-50), g(600) - K[3][1]], top: top * 90 };
    });
    await a.ctx.close();
    ok('the camera\'s curve: no speed and no acceleration where a move starts and stops, speed and acceleration run on through a join, every key is met, and a move eased in to its speed never goes faster than it',
      Math.max(...r.ends) < 1e-4 && Math.max(...r.joins) < 1e-3 && Math.max(...r.accJoin) < 1e-3 && Math.max(...r.at.map(Math.abs)) < 1e-9 && r.held[0] === 0 && r.held[1] === 0 && r.top <= 1.0001 && a.errs.length === 0, JSON.stringify(r));
  }
  // the scroll position of a point of the way in: px into the Spex scene's stretch (e3); E1 is where it ends
  const WAYPOS = () => { const f = window.__inspyxFilm, sc = f._scn.find((x) => x.n === 3); window.__ys = (e) => Math.round(sc.top - f._V + e); window.__E1 = f._seqSpan(3, f._V, sc.h)[0]; };
  // the vent stays put: through the dive (its last 515 px) the aim (the middle of the gap the camera goes in through)
  // is within 2 px of the place the attic's far vent has at its first rest, measured on the attic itself; the size
  // never doubles in less than about 90 px of scroll anywhere in the move; on the phone with bars, the phone, and wide
  const layouts = [['phone with bars', { viewport: { width: 375, height: 667 } }], ['phone', { viewport: { width: 393, height: 852 } }], ['wide', { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false }]];
  {
    const out = [];
    for (const [name, more] of layouts) {
      const a = await open(HELD, undefined, more);
      await a.page.evaluate(WAYPOS);
      const r = await a.page.evaluate(async () => {
        const f = window.__inspyxFilm, { frame } = window.__t;
        const ys = window.__ys, E1 = window.__E1;
        window.scrollTo(0, ys(E1)); await frame(); await frame();
        const R = f._atticRoomNow, far = R.map(R.vx, R.vy - 22, 1);
        let worst = 0, n = 0, fast = 0, lastD = null, lastE = 0;
        for (let e = 0; e < E1; e += 1) {
          window.scrollTo(0, ys(e)); await frame();
          const v = f._ventNow; if (!v) continue;
          const D = Math.log2(f._W / f._cam.z);
          if (lastD != null && Math.abs(D - lastD) / (e - lastE) > 1 / 90 + 1e-4) fast++;
          lastD = D; lastE = e;
          if (e >= E1 - 515) { n++; worst = Math.max(worst, Math.hypot(v.aim[0] - far[0], v.aim[1] - far[1])); }
          if (e < E1 - 520) e += 4;
        }
        return { far: far.map((x) => +x.toFixed(1)), worst: +worst.toFixed(2), n, fast, E1 };
      }).catch((e) => ({ err: String(e) }));
      out.push(Object.assign({ name, errs: a.errs.length }, r));
      await a.ctx.close();
    }
    // (and it keeps its length: the attic's sequence starts 775 px into the Spex scene's stretch on these screens,
    // however long the stretch is after it)
    ok('the way in: through the dive the vent\'s gap stays within 2 px of the place the attic\'s far vent then takes, on a phone with bars, a phone and wide, and the size never doubles in less than 90 px of scroll; the way in is 775 px long on each',
      out.every((x) => x.n > 400 && x.worst <= 2 && x.fast === 0 && x.E1 === 775 && x.errs === 0), JSON.stringify(out));
  }
  // one scene's pixels per place: at three points of the way in where the attic shows in the gap, the frame drawn with
  // the attic left out differs from the real one only inside the gap; all along the way in, down and back up at
  // reading pace, no canvas as big as the film is laid on, and the attic is drawn only alone or in a gap smaller than
  // the screen; scrolled back up, each place shows the very picture it showed on the way down
  {
    const a = await open(STEPPED);
    await a.page.evaluate(WAYPOS);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, steps, picture } = window.__t, P = CanvasRenderingContext2D.prototype, cv = f._cv, g = cv.getContext('2d');
      const ys = window.__ys, E1 = window.__E1, d = f._dpr;
      const out = { places: [] };
      for (const e of [E1 - 190, E1 - 90, E1 - 35]) {
        window.scrollTo(0, 0); await steps(2, 16); window.scrollTo(0, ys(e)); await steps(2, 16); f.settle(); await steps(2, 16);
        // (both pictures are drawn by settle() at one reading of the clock: what lives by itself is drawn on beats of
        // the clock, so a picture left to the steps may be a beat older than the one settle() draws, and differ by the
        // wind's movement in the sky)
        f.settle();
        const v = f._ventNow, A = g.getImageData(0, 0, cv.width, cv.height).data;
        const own = f._shotD; f._shotD = function () {}; f.settle(); f._shotD = own;
        const B = g.getImageData(0, 0, cv.width, cv.height).data;
        let y0 = 1e9, y1 = -1, x0 = 1e9, x1 = -1, n = 0;
        for (let i = 0; i < A.length; i += 4) if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) { const p = i / 4, x = p % cv.width, y = (p - x) / cv.width; n++; y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
        const inside = !!v && v.attic && y0 >= Math.floor(v.gap[0] * d) - 1 && y1 <= Math.ceil(v.gap[1] * d) + 1 && x0 >= Math.floor(Math.max(0, v.x[0]) * d) - 1 && x1 <= Math.ceil(Math.min(f._W, v.x[1]) * d) + 1;
        out.places.push({ e, n, inside, gap: v ? v.gap.map((x) => Math.round(x)) : null, box: [x0, y0, x1, y1] });
      }
      // along the way in, stepped 16 ms a frame at 5 px a frame, down and back up
      const seen = {}; let big = 0, full = 0, frames = 0;
      const mark = (name) => { const own = f[name]; f[name] = function () { (seen[f._fc] || (seen[f._fc] = {}))[name] = 1; return own.apply(this, arguments); }; };
      mark('_world'); mark('_shotD'); mark('_ventClose');
      const di = P.drawImage; P.drawImage = function (src) { if (this.canvas === cv && src instanceof HTMLCanvasElement && src.width >= cv.width * 0.9 && src.height >= cv.height * 0.9) big++; return di.apply(this, arguments); };
      const look = () => {
        const sn = seen[f._fc]; if (!sn) return; frames++;
        const v = f._ventNow, street = sn._world || sn._ventClose;
        if (sn._shotD && street && !(v && v.attic && v.gap[1] - v.gap[0] < f._Hc - 1)) full++;
        if (sn._shotD && !street && f._cutNow.scene !== 'attic' && !(v && v.whole)) full++;
      };
      const pics = {}, P1 = E1 - 170, P2 = E1 - 30, hit = (e, dir) => { if (e === P1 || e === P2) pics[dir + e] = picture(); };
      window.scrollTo(0, 0); await steps(2, 16); window.scrollTo(0, ys(E1 - 400)); await steps(2, 16); f.settle(); await steps(30, 16);
      // (down briskly, 10 px a frame, so that anything that followed the clock would not have settled; down to just
      // short of the attic's first moment, which would then play by the clock)
      for (let e = E1 - 400; e <= E1 + 20; e += 10) { window.scrollTo(0, ys(e)); await steps(1, 16, look); hit(e, 'down'); }
      await steps(30, 16);
      for (let e = E1 + 20; e >= E1 - 400; e -= 10) { window.scrollTo(0, ys(e)); await steps(1, 16, look); hit(e, 'up'); }
      out.big = big; out.full = full; out.frames = frames;
      out.same = [P1, P2].map((e) => pics['down' + e] != null && pics['down' + e] === pics['up' + e]);
      return out;
    });
    await a.ctx.close();
    ok('the way in shows one scene at each place: the attic only inside the gap the camera goes in through, never two scenes laid over each other, no second full-size canvas, the attic drawn whole only when it is alone',
      r.places.every((p) => p.n > 50 && p.inside) && r.big === 0 && r.full === 0 && r.frames > 80 && a.errs.length === 0, JSON.stringify(r));
    // ... and two places inside the house part of the dive, with the clock held (on a running clock the street's clouds
    // and trees drift, as they should, so no two visits there are alike): reached from above and from below, each
    // shows one picture
    const h = await open(HELD);
    await h.page.evaluate(WAYPOS);
    const held = await h.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, picture } = window.__t, ys = window.__ys, E1 = window.__E1, out = [];
      const at = async (from, e) => { window.scrollTo(0, ys(from)); await frame(); f.settle(); await frame(); for (let k = from < e ? from + 40 : from - 40; from < e ? k < e : k > e; k += from < e ? 40 : -40) { window.scrollTo(0, ys(k)); await frame(); }
        window.scrollTo(0, ys(e)); await frame(); f.settle(); await frame(); await frame(); return picture(); };
      // (and the boards close up with the attic in their gap)
      for (const e of [300, 450, 650]) { const down = await at(-100, e), up = await at(E1 + 150, e); out.push({ e, same: down === up, house: !!f._ventNow && !f._ventNow.close, gap: !!f._ventNow && f._ventNow.attic }); }
      return out;
    });
    await h.ctx.close();
    ok('the way in is driven by the scroll alone: scrolled back up, two places of the dive show the very pictures they showed on the way down, and with the clock held so do two places where the house is seen and one with the attic in the boards\' gap',
      r.same.length === 2 && r.same.every(Boolean) && held.length === 3 && held.every((x) => x.same) && held[0].house && held[1].house && held[2].gap && a.errs.length === 0 && h.errs.length === 0, JSON.stringify({ running: r.same, held }));
  }
  // he arrives: once the attic alone is drawn he climbs up into the frame in two steps (a pause between them), the
  // hatch's light open and then shut behind him; the film's last 40 rows at the right-hand end (the page's ground,
  // see check_home.js) stay within 6 levels of what they are once the hatch is shut, all through it
  {
    const a = await open(STEPPED);
    await a.page.evaluate(WAYPOS);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { steps } = window.__t, ys = window.__ys, E1 = window.__E1, g = f._cv.getContext('2d'), c = f._cv;
      const rows = () => { const d = g.getImageData(c.width - 14, c.height - 40, 6, 40).data, o = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) o[k] += d[i + k]; return o.map((v) => v / (d.length / 4)); };
      window.scrollTo(0, ys(E1 - 120)); await steps(2, 16); f.settle(); await steps(20, 16);
      const hidden = f._arriveNow.rise;
      window.scrollTo(0, ys(E1 - 60)); await steps(4, 16); window.scrollTo(0, ys(E1 + 4)); 
      const rise = [], hatch = [], seen = [];
      await steps(Math.round(2.2 * 60), 1000 / 60, () => { rise.push(f._arriveNow.rise); hatch.push(f._arriveNow.hatch); if (rise.length % 6 === 0) seen.push(rows()); });
      const shut = rows(), off = Math.max(...seen.map((x) => Math.max(...x.map((v, i) => Math.abs(v - shut[i])))));
      let up = 0, rest = 0, down = 0, run = 0, best = 0;
      for (let i = 1; i < rise.length; i++) { if (rise[i] > rise[i - 1] + 1e-9) up++; if (rise[i] < rise[i - 1] - 1e-9) { down++; best = Math.max(best, run); run = 0; } else if (rise[i] > 0 && down) run++; }
      return { hidden: +hidden.toFixed(1), first: +rise[0].toFixed(1), last: rise[rise.length - 1], up, pause: best, open: Math.max(...hatch), shutNow: hatch[hatch.length - 1], off: +off.toFixed(1), moving: !!f._moving };
    });
    await a.ctx.close();
    ok('he arrives: below the frame while the attic is seen through the vent, then up into it in two steps with a pause between, the hatch\'s light open and then shut behind him, and the film\'s last rows at the right-hand end within 6 levels of their colour with the hatch shut',
      r.hidden > 100 && r.first > 100 && r.last === 0 && r.up === 0 && r.pause >= 6 && r.open === 1 && r.shutNow === 0 && r.off <= 6 && !r.moving && a.errs.length === 0, JSON.stringify(r));
  }
  // with motion off (and with in=cut) no scene change is shown in motion: there is no way in through the vent, the
  // camera keeps the office's still, and the attic comes in at the cut's line, uncovered
  {
    const run = async (more, q) => {
      const a = await open(STEPPED, undefined, more, q);
      await a.page.evaluate(WAYPOS);
      const r = await a.page.evaluate(async () => {
        const f = window.__inspyxFilm, { steps } = window.__t;
        const ys = window.__ys, E1 = window.__E1, out = { vent: 0, scenes: [], veil: 0, z: new Set() };
        for (let e = 0; e <= E1 + 60; e += 10) {
          window.scrollTo(0, ys(e)); await steps(2, 16);
          if (f._ventNow) out.vent++;
          const sc = f._cutNow.scene; if (out.scenes[out.scenes.length - 1] !== sc) out.scenes.push(sc);
          out.veil = Math.max(out.veil, f._cutNow.veil);
          if (sc === 'street') out.z.add(Math.round(f._W / f._cam.z));
        }
        out.z = [...out.z];
        return out;
      });
      await a.ctx.close();
      return Object.assign(r, { errs: a.errs.length });
    };
    const still = await run({ reducedMotion: 'reduce' }), cut = await run(undefined, 'in=cut');
    ok('with motion off the way into the attic is the cut: no flight through the vent, the office\'s still until the attic comes in uncovered; the address\'s in=cut gives the cut too',
      still.vent === 0 && still.scenes.join('>') === 'street>attic' && still.veil === 0 && still.z.every((z) => z > 200) && cut.vent === 0 && cut.scenes.join('>') === 'street>attic' && cut.veil > 0.9 && still.errs === 0 && cut.errs === 0, JSON.stringify({ still, cut }));
  }
}

// ---- the way out of the attic, by the same vent (a part of its own: `wayout`). The scroll position of a point of the
// way out: px into the evening scene's stretch (e4)
const OUTPOS = () => { const f = window.__inspyxFilm, sc = f._scn.find((x) => x.n === 4); window.__ys4 = (e) => Math.round(sc.top - f._V + e); };
async function wayOut(browser, url, ok) {
  const open = opener(browser, url);
  // one scene's pixels per place: at three points where the attic shows in the gap, the frame drawn with the attic
  // left out differs from the real one only inside the gap; all along the way out, down and back up, no canvas as big
  // as the film is laid on, and the attic is drawn whole only when it is alone or the gap covers the screen
  {
    const a = await open(STEPPED);
    await a.page.evaluate(OUTPOS);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { steps } = window.__t, P = CanvasRenderingContext2D.prototype, cv = f._cv, g = cv.getContext('2d'), ys = window.__ys4, d = f._dpr;
      const out = { places: [] };
      for (const e of [480, 540, 580]) {
        window.scrollTo(0, 0); await steps(2, 16); window.scrollTo(0, ys(e)); await steps(2, 16); f.settle(); await steps(2, 16);
        // (both pictures are drawn by settle() at one reading of the clock: what lives by itself is drawn on beats of
        // the clock, so a picture left to the steps may be a beat older than the one settle() draws, and differ by the
        // wind's movement in the sky)
        f.settle();
        const v = f._ventNow, A = g.getImageData(0, 0, cv.width, cv.height).data;
        const own = f._shotD; f._shotD = function () {}; f.settle(); f._shotD = own;
        const B = g.getImageData(0, 0, cv.width, cv.height).data;
        let y0 = 1e9, y1 = -1, x0 = 1e9, x1 = -1, n = 0;
        for (let i = 0; i < A.length; i += 4) if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) { const p = i / 4, x = p % cv.width, y = (p - x) / cv.width; n++; y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
        const inside = !!v && v.out && v.attic && y0 >= Math.floor(v.gap[0] * d) - 1 && y1 <= Math.ceil(v.gap[1] * d) + 1 && x0 >= Math.floor(Math.max(0, v.x[0]) * d) - 1 && x1 <= Math.ceil(Math.min(f._W, v.x[1]) * d) + 1;
        out.places.push({ e, n, inside, gap: v ? v.gap.map((x) => Math.round(x)) : null });
      }
      const seen = {}; let big = 0, full = 0, frames = 0, house = 0;
      const mark = (name) => { const own = f[name]; f[name] = function () { (seen[f._fc] || (seen[f._fc] = {}))[name] = 1; return own.apply(this, arguments); }; };
      mark('_world'); mark('_shotD'); mark('_ventClose');
      const di = P.drawImage; P.drawImage = function (src) { if (this.canvas === cv && src instanceof HTMLCanvasElement && src.width >= cv.width * 0.9 && src.height >= cv.height * 0.9) big++; return di.apply(this, arguments); };
      const look = () => {
        const sn = seen[f._fc]; if (!sn) return; frames++;
        const v = f._ventNow, street = sn._world || sn._ventClose;
        if (sn._world) house++;
        if (sn._shotD && street && !(v && v.attic && v.gap[1] - v.gap[0] < f._Hc - 1)) full++;
        if (sn._shotD && !street && f._cutNow.scene !== 'attic' && !(v && v.whole)) full++;
      };
      window.scrollTo(0, 0); await steps(2, 16); window.scrollTo(0, ys(-60)); await steps(2, 16); f.settle(); await steps(30, 16);
      for (let e = -60; e <= 900; e += 8) { window.scrollTo(0, ys(e)); await steps(1, 16, look); }
      await steps(120, 16, look);
      for (let e = 900; e >= -60; e -= 8) { window.scrollTo(0, ys(e)); await steps(1, 16, look); }
      await steps(120, 16, look);
      Object.assign(out, { big, full, frames, house });
      return out;
    });
    await a.ctx.close();
    ok('the way out shows one scene at each place: the attic only inside the gap of the boards closing behind the camera, never two scenes laid over each other, no second full-size canvas, down and back up',
      r.places.every((p) => p.n > 50 && p.inside) && r.big === 0 && r.full === 0 && r.frames > 150 && r.house > 40 && a.errs.length === 0, JSON.stringify(r));
  }
  // scrolling up through the way out plays the same pictures in reverse: with the clock held (on a running clock the
  // sky's clouds and the trees drift, as they should), four places spread over the whole of it (backing down the
  // attic, the boards closed close up, the house part of the pull-back, the evening's pose) reached from above and
  // from below show one picture each
  {
    const h = await open(HELD);
    await h.page.evaluate(OUTPOS);
    const r = await h.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, picture } = window.__t, ys = window.__ys4, out = [];
      const at = async (from, e) => { window.scrollTo(0, ys(from)); await frame(); f.settle(); await frame(); for (let k = from < e ? from + 40 : from - 40; from < e ? k < e : k > e; k += from < e ? 40 : -40) { window.scrollTo(0, ys(k)); await frame(); }
        window.scrollTo(0, ys(e)); await frame(); f.settle(); await frame(); await frame(); return picture(); };
      // (each place twice from each side, by turns: a difference of a level in a few pixels that hangs on the way a
      // place was reached shows only now and then in WebKit)
      for (const e of [330, 500, 650, 760]) { const pics = []; for (let i = 0; i < 4; i++) pics.push(await at(i % 2 ? 1100 : -200, e)); const v = f._ventNow; out.push({ e, same: pics.every((p) => p === pics[0]), scene: f._cutNow.scene, house: !v || !v.close }); }
      // the louvre's shafts and the hatch's slab are filled shapes, never a bitmap under clip(): WebKit cuts a clip's
      // edge differently on the processor and on the graphics card, so the same place came out a level apart
      const P = CanvasRenderingContext2D.prototype, own = P.clip, beam = f._beam; let inBeam = 0, beams = 0, cut = 0;
      P.clip = function () { if (inBeam) cut++; return own.apply(this, arguments); };
      f._beam = function () { inBeam++; beams++; try { return beam.apply(this, arguments); } finally { inBeam--; } };
      for (const e of [-100, 200, 330, 500]) { window.scrollTo(0, ys(e)); await frame(); f.settle(); await frame(); }
      P.clip = own; f._beam = beam;
      return { out, beams, cut };
    });
    await h.ctx.close();
    ok('the way out is driven by the scroll: with the clock held, four places over the whole of it (the attic, the boards close up, the house, the evening\'s pose) show the very picture reached from above and from below, twice each by turns; the attic\'s beams are never cut with clip()',
      r.out.length === 4 && r.out.every((x) => x.same) && r.out[0].scene === 'attic' && r.out[1].scene === 'street' && !r.out[1].house && r.out[2].house && r.out[3].house && r.beams > 0 && r.cut === 0 && h.errs.length === 0, JSON.stringify(r));
  }
  // he puts the phone away and leaves, and the camera moves, only once the photo's steps have been shown: from a rest
  // on the circle's moment, a steady scroll at 250 and at 1000 px a second (both below the fly-past) on to the
  // evening's pose; the photo lands in its card before the light goes out, he steps down after it, and the camera
  // leaves its place only once he is out of sight and the attic's cards have gone; the night glass is off before the
  // house is seen again
  {
    const pass = async (pxs) => {
      const a = await open(STEPPED);
      await a.page.evaluate(OUTPOS);
      const r = await a.page.evaluate(async (pxs) => {
        const f = window.__inspyxFilm, { steps } = window.__t, ys = window.__ys4;
        let y = f.talkScroll(0.59);
        window.scrollTo(0, y); await steps(2, 16); f.settle(); await steps(20, 1000 / 60);
        const to = ys(800), per = pxs / 60, ev = { landed: -1, dark: -1, down: -1, move: -1, cardsAtMove: null, houseNight: 0, house: 0 };
        let i = 0;
        const look = () => {
          i++;
          const ph = f._photoNow, ln = f._lightNow, s = f._outS, v = f._ventNow;
          if (ev.landed < 0 && ph && ph.phase === 'in') ev.landed = i;
          if (ev.dark < 0 && ln && ln.torch === 0 && f._cutNow.scene === 'attic') ev.dark = i;
          if (ev.down < 0 && f._arriveNow && f._arriveNow.rise > 0 && f._cutNow.scene === 'attic') ev.down = i;
          if (ev.move < 0 && s && s.lead > 240) { ev.move = i; ev.cardsAtMove = f._talkLive.join(' | '); }
          if (f._cutNow.scene === 'street' && (!v || !v.close)) { ev.house++; if (document.documentElement.classList.contains('film-night')) ev.houseNight++; }
        };
        while (y < to) { y = Math.min(to, y + per); window.scrollTo(0, y); await steps(1, 1000 / 60, look); }
        // (5 s still: at 1000 px a second the film is then still filing the photo, standing the filed card for 0.65 s,
        // putting the phone away and seeing him out, and only then backs out to the house)
        await steps(300, 1000 / 60, look);
        return ev;
      }, pxs);
      await a.ctx.close();
      return Object.assign(r, { pxs, errs: a.errs.length });
    };
    const out = [await pass(250), await pass(1000)];
    ok('the photo\'s steps are all shown before he puts the phone away and leaves, and the camera moves only once he is out of sight and the attic\'s cards have gone (a steady scroll at 250 and 1000 px a second from the circle\'s moment)',
      out.every((x) => x.landed > 0 && x.dark > x.landed && x.down > x.dark && x.move > x.down && x.cardsAtMove === '' && x.errs === 0), JSON.stringify(out));
    ok('the page\'s night glass is off whenever the house is seen again on the way out',
      out.every((x) => x.house > 20 && x.houseNight === 0), JSON.stringify(out.map((x) => ({ pxs: x.pxs, house: x.house, night: x.houseNight }))));
  }
  // the end of the photo's story is seen: a thumb (250 px in half a second, then 1.5 s still, again) whose first drag
  // reaches the caption's moment, from three starting places, so that a later drag crosses the put-away while the
  // photo is being filed: the filed card, with the photo's picture in it and its check landed, stands whole for at least 0.6 s on
  // the clock before the put-away takes the cards (and so before he lowers the phone); in at least one pass the
  // filing was hurried (its short form)
  {
    const a = await open(STEPPED);
    await a.page.evaluate(OUTPOS);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, ys = window.__ys4, put = f._cards.put, d = f._draw, out = [];
      let sts = [];
      f._cards.put = function (st) { sts.push(st); return put.apply(this, arguments); };
      f._draw = function () { sts = []; return d.apply(this, arguments); };
      const to = async (y) => { window.scrollTo(0, Math.round(y)); window.__clk += 1000 / 60; await frame(); };
      for (const from of [20, 120, 220]) {
        window.scrollTo(0, 0); await frame(); const y0 = f.talkScroll(0.81) - from; window.scrollTo(0, y0); await frame(); f.settle();
        const M = () => f._chains.talk.m, AWAY = M().length - 1;
        let whole = 0, best = 0, hurried = false, awayAt = -1, i = 0;
        const look = () => {
          i++;
          const fs = sts.find((s) => s.kind === 'filed'), m = M();
          if (fs && !fs.out && fs.op > 0.98 && fs.badge === 1 && fs.thumb === 1) { whole++; best = Math.max(best, whole); } else whole = 0;
          if (awayAt < 0 && m[AWAY].s != null && f._now / 1000 >= m[AWAY].s) { awayAt = i; hurried = !!m[4].w; }
        };
        for (let k = 0; k < 90; k++) { await to(y0); look(); }
        for (let y = y0; y < ys(320); ) {
          const b = y + 250;
          for (let k = 1; k <= 30; k++) { const t = k / 30; await to(y + (b - y) * t * t * (3 - 2 * t)); look(); }
          y = b;
          for (let k = 0; k < 90; k++) { await to(y); look(); }
        }
        out.push({ from, best, s: +(best / 60).toFixed(2), hurried, awayAt });
      }
      return out;
    });
    await a.ctx.close();
    ok('the end of the photo\'s story is seen: in a thumb\'s pass whose drag crosses the put-away, the filed card with the photo\'s picture and its check stands whole for at least 0.6 s before the cards are put away',
      r.every((x) => x.best >= 36 && x.awayAt > 0) && r.some((x) => x.hurried) && a.errs.length === 0, JSON.stringify(r));
  }
  // the page's glass changes between day and night over about 0.3 s, eased, both ways: a steady 250 px a second through
  // the way in (the attic's card as the boards part) and the way out (the evening's card), 60 frames a second on the
  // film's clock, the page's own transitions stepped on the same clock from the frame each began in; across each
  // change of the night glass no frame-to-frame step of a card's background is more than a fifth of the whole change
  {
    const a = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, born = new WeakMap(), html = document.documentElement;
      const cards = [3, 4].map((n) => document.querySelector('[data-scene="' + n + '"] [data-card]'));
      const bg = (el) => { const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g).map(Number); return [m[0], m[1], m[2], 255 * (m.length > 3 ? m[3] : 1)]; };
      const dist = (p, q) => Math.max(...p.map((v, i) => Math.abs(v - q[i])));
      const tick = async () => {
        const was = window.__clk; window.__clk += 1000 / 60; await frame();
        for (const an of document.getAnimations()) { if (an.transitionProperty == null) continue; if (!born.has(an)) born.set(an, was); an.pause(); an.currentTime = window.__clk - born.get(an); }
        return { night: html.classList.contains('film-night'), bg: cards.map(bg) };
      };
      const walk = async (n, from, to) => {
        const sc = f._scn.find((x) => x.n === n), ys = (e) => Math.round(sc.top - f._V + e), log = [];
        window.scrollTo(0, ys(from)); await frame(); f.settle(); for (let i = 0; i < 40; i++) await tick();
        for (let e = from; e <= to + 300; e += 250 / 60) { window.scrollTo(0, ys(Math.min(e, to))); log.push(await tick()); }
        return log;
      };
      const E1 = f._seqSpan(3, f._V, f._scn.find((x) => x.n === 3).h)[0];
      const out = [];
      for (const [name, log] of [['in', await walk(3, 300, E1 + 120)], ['out', await walk(4, 100, 800)]]) {
        for (let i = 1; i < log.length; i++) {
          if (log[i].night === log[i - 1].night) continue;
          for (let c = 0; c < 2; c++) {
            const end = Math.min(log.length - 1, i + 45), total = dist(log[i - 1].bg[c], log[end].bg[c]);
            let step = 0; for (let j = i - 1; j < end; j++) step = Math.max(step, dist(log[j].bg[c], log[j + 1].bg[c]));
            if (total >= 20) out.push({ way: name, at: i, card: c + 3, night: log[i].night, total: Math.round(total), step: Math.round(step), share: +(step / total).toFixed(3) });
          }
        }
      }
      return out;
    });
    await a.ctx.close();
    ok('the page\'s glass changes between day and night over about 0.3 s, eased, both ways: across each change no frame-to-frame step of a card\'s background is more than a fifth of the whole change (60 frames a second)',
      r.some((x) => x.way === 'in' && x.night) && r.some((x) => x.way === 'out' && !x.night) && r.every((x) => x.share <= 0.2) && a.errs.length === 0, JSON.stringify(r));
  }
  // while the camera waits for the thumb in the empty attic (he has gone, the boards not yet closing), it is the whole
  // evening and lives on by itself: at three places from e4 110 to 458, on a 393 x 852 phone with the clock running,
  // the evening's share is whole, and two pictures half a second apart differ in at least 300 pixels by more than 6
  // levels (the dust in the evening's shafts, the light breathing); left alone, it comes to rest as the rest of the
  // attic does (two pictures half a second apart the same)
  {
    const a = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
    await a.page.evaluate(OUTPOS);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { steps } = window.__t, ys = window.__ys4, g = f._cv.getContext('2d'), cv = f._cv, out = [];
      const pic = () => g.getImageData(0, 0, cv.width, cv.height).data;
      const apart = (A, B) => { let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > 6) n++; return n; };
      for (const e of [110, 300, 458]) {
        window.scrollTo(0, ys(-60)); await steps(2, 16); f.settle(); await steps(2, 16);
        for (let k = -40; k < e; k += 40) { window.scrollTo(0, ys(k)); await steps(1, 16); }
        window.scrollTo(0, ys(e)); await steps(1, 16); f.settle(); f._stir = true; await steps(60, 1000 / 60);
        const A = pic(); await steps(30, 1000 / 60); const B = pic();
        const live = apart(A, B), scene = f._cutNow.scene, left = !!f._leftNow, eve = f._eveS ? f._eveS.x : -1;
        await steps(11 * 60, 1000 / 60);
        const C = pic(); await steps(30, 1000 / 60); const D = pic();
        out.push({ e, live, rest: apart(C, D), scene, left, eve });
      }
      return out;
    });
    await a.ctx.close();
    ok('while the camera waits in the empty attic it is the whole evening and lives on: from e4 110 to 458, with the clock running, two pictures half a second apart differ in at least 300 pixels (by more than 6 levels), and left alone it comes to rest',
      r.every((x) => x.live >= 300 && x.rest === 0 && x.scene === 'attic' && x.left && x.eve === 1) && a.errs.length === 0, JSON.stringify(r));
  }
  // the evening comes in on the clock once his light is out, wherever the thumb rests: a thumb (250 px in half a second,
  // then 1.5 s still) from the attic's caption moment whose last drag ends at e4 208, where it rests: within 2 s of the
  // light going out the attic is the whole evening (and after the first 0.7 s at least half of it), the thumb still
  // at rest there
  {
    const a = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
    await a.page.evaluate(OUTPOS);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, ys = window.__ys4, at = ys(208);
      const y0 = f.talkScroll(0.81); window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
      let i = 0, out = -1, whole = -1, half = -1;
      const to = async (y) => {
        window.scrollTo(0, Math.round(y)); window.__clk += 1000 / 60; await frame(); i++;
        const ln = f._lightNow, M = f._chains.talk.m, x = f._eveS ? f._eveS.x : 0;
        if (out < 0 && ln && ln.torch === 0 && f._cutNow.scene === 'attic' && M[M.length - 1].s != null) out = i;
        if (out > 0 && half < 0 && x >= 0.5) half = i;
        if (out > 0 && whole < 0 && x === 1) whole = i;
      };
      for (let k = 0; k < 60; k++) await to(y0);
      for (let y = y0; y < at; ) { const b = Math.min(at, y + 250); for (let k = 1; k <= 30; k++) { const t = k / 30; await to(y + (b - y) * t * t * (3 - 2 * t)); } y = b; if (y < at) for (let k = 0; k < 90; k++) await to(y); }
      const rest = i;
      for (let k = 0; k < 360 && whole < 0; k++) await to(at);
      return { out, rest, half: half > 0 ? +((half - out) / 60).toFixed(2) : null, whole: whole > 0 ? +((whole - out) / 60).toFixed(2) : null, y: Math.round(window.pageYOffset - at) };
    });
    await a.ctx.close();
    ok('the evening comes in on the clock once his light is out: with the thumb at rest at e4 208 the attic is the whole evening within 2 s of the light going out, half of it within 0.7 s',
      r.out > 0 && r.whole != null && r.whole <= 2 && r.half != null && r.half <= 0.7 && r.y === 0 && a.errs.length === 0, JSON.stringify(r));
  }
  // the sun: at the evening's pose (film time 4.60, as it goes down) its lower edge is above the far trees' tops, it is
  // whole in the frame and below the page's card, and its middle and its lower edge are seen: brighter than the sky
  // beside it by at least 70 levels in all (nothing stands in front of it), and warm (not the day's near-white disc),
  // on 393 x 852 and 375 x 667
  {
    const out = [];
    for (const [w, hh] of [[393, 852], [375, 667]]) {
      const a = await open(HELD, undefined, { viewport: { width: w, height: hh } });
      await a.page.evaluate(OUTPOS);
      const r = await a.page.evaluate(async () => {
        const f = window.__inspyxFilm, { frame } = window.__t, ys = window.__ys4;
        window.scrollTo(0, ys(780)); await frame(); f.settle(); await frame(); await frame();
        const D = f._sunDisc, S = [D.x, D.y], W = f._W, rS = D.r, ry = D.ry, cam = f._cam, k = 0.84;
        // the far trees' tops under the sun, on the screen
        const wx = cam.x + (S[0] - W / 2) / (cam.z * k), tree = f._Hh / 2 + (f._treeTop(wx) - cam.y) * cam.z * k;
        const g = f._cv.getContext('2d'), d = f._dpr, px = (x, y) => Array.from(g.getImageData(Math.round(x * d), Math.round(y * d), 1, 1).data.slice(0, 3));
        const card = document.querySelector('[data-scene="4"] [data-card]').getBoundingClientRect();
        return { sun: S.map(Math.round), r: Math.round(rS), ry: Math.round(ry), col: D.col, tree: Math.round(tree), above: Math.round(tree - (S[1] + ry)), whole: S[0] - rS >= 0 && S[0] + rS <= W && S[1] - ry >= 0, clear: Math.round(S[1] - ry - card.bottom), mid: px(S[0], S[1]), low: px(S[0], S[1] + ry - 3), side: px(S[0] - 2.5 * rS, S[1]) };
      });
      await a.ctx.close();
      out.push(Object.assign({ layout: w + 'x' + hh, errs: a.errs.length }, r));
    }
    ok('the sun at the evening\'s pose: its lower edge above the far trees\' tops, whole in the frame, clear of the page\'s card and seen, on 393x852 and 375x667',
      out.every((x) => x.above > 0 && x.whole && x.clear > 0 && [x.mid, x.low].every((p) => p[0] + p[1] + p[2] - (x.side[0] + x.side[1] + x.side[2]) >= 70 && p[2] <= 235) && x.errs === 0), JSON.stringify(out));
  }
  // with motion off, and with the address's in=cut, the way out is the cut: no camera move, no vent
  {
    const run = async (more, q) => {
      const a = await open(STEPPED, undefined, more, q);
      await a.page.evaluate(OUTPOS);
      const r = await a.page.evaluate(async () => {
        const f = window.__inspyxFilm, { steps } = window.__t, ys = window.__ys4, out = { moves: 0, vent: 0, scenes: [] };
        for (let e = -100; e <= 900; e += 10) {
          window.scrollTo(0, ys(e)); await steps(2, 16);
          if (f._outNow) out.moves++;
          if (f._ventNow) out.vent++;
          const sc = f._cutNow.scene; if (out.scenes[out.scenes.length - 1] !== sc) out.scenes.push(sc);
        }
        return out;
      });
      await a.ctx.close();
      return Object.assign(r, { errs: a.errs.length });
    };
    const still = await run({ reducedMotion: 'reduce' }), cut = await run(undefined, 'in=cut');
    ok('with motion off the way out of the attic is the cut, never the move; the address\'s in=cut gives the cut too',
      [still, cut].every((x) => x.moves === 0 && x.vent === 0 && x.scenes.join('>') === 'attic>street' && x.errs === 0), JSON.stringify({ still, cut }));
  }
}

// ---- one glass card at a time, on a phone (a part of its own: `pagecards`). Each walk runs in the page's view
// timelines where the engine has them, and again with them taken away (the script's own fade, as in a browser without
// them), at 393 x 852 and 375 x 667:
// - through the dive's cruise (the Spex scene's stretch 260 to 700 px in, 45 steps) the vent the camera flies into
//   lies under a card of opacity above 0.15 in at most 15% of the steps, and as the cruise begins no card is above 0.1;
// - all down the page never two of the page's glass cards above 0.9 at once;
// - only one of the two ever moves a card: the script writes nothing where the view timelines run, and the view
//   timelines run nothing where the script does; the script writes the opacity only (no transform).
// (as in such a browser, the page's rules for view timelines are taken away, and its other rules kept; `step` gives
// the film a clock the check steps, otherwise it is held)
const NO_VIEW_TIMELINES = (step) => {
  window.__clk = 5000;
  window.__inspyxClock = step ? { now: () => window.__clk, mode: 'step' } : { now: () => 5000, mode: 'hold' };
  const own = CSS.supports.bind(CSS);
  CSS.supports = (a, b) => (/animation-timeline/.test(String(a) + (b || '')) ? false : own(a, b));
  document.addEventListener('DOMContentLoaded', () => {
    for (const sh of document.styleSheets) {
      let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      for (let i = rules.length - 1; i >= 0; i--) if (rules[i] instanceof CSSSupportsRule && /animation-timeline/.test(rules[i].conditionText)) sh.deleteRule(i);
    }
  });
};
async function pageCards(browser, url, ok) {
  const open = opener(browser, url);
  const out = [];
  for (const [w, h] of [[393, 852], [375, 667]]) {
    for (const path of ['view timelines', 'script']) {
      const b = await open(path === 'script' ? NO_VIEW_TIMELINES : HELD, undefined, { viewport: { width: w, height: h } });
      const r = await b.page.evaluate(async () => {
        const f = window.__inspyxFilm, { frame } = window.__t, cards = [...document.querySelectorAll('[data-card]')];
        const css = CSS.supports('animation-timeline: view()');
        const op = (e) => parseFloat(getComputedStyle(e).opacity);
        const sc = f._scn.find((x) => x.n === 3), ys = (e) => Math.round(sc.top - f._V + e);
        let both = 0, tf = 0;
        const who = () => { for (const c of cards) { const wrote = c.style.opacity !== '' || c.style.transform !== '', runs = getComputedStyle(c).animationName.indexOf('card-in') >= 0; if (wrote && runs) both++; if (c.style.transform !== '') tf++; } };
        window.scrollTo(0, ys(300)); await frame(); f.settle(); await frame();
        const vp = f._ventPlace;
        let under = 0, moved = 0;
        window.scrollTo(0, ys(260)); await frame();
        const atStart = Math.max(...cards.map((c) => { const k = c.getBoundingClientRect(); return k.bottom > 0 && k.top < innerHeight ? op(c) : 0; }));
        for (let i = 0; i < 45; i++) {
          window.scrollTo(0, ys(260 + (440 * i) / 44)); await frame(); who();
          for (const c of cards) { const k = c.getBoundingClientRect(); if (op(c) > 0.15 && vp[0] >= k.left && vp[0] <= k.right && vp[1] >= k.top && vp[1] <= k.bottom) { under++; break; } }
          if (cards.some((c) => getComputedStyle(c).transform !== 'none')) moved++;
        }
        // and the way out's pull-back (the evening scene's stretch 460 to 760 px in, 45 steps): the vent's gap, where the
        // camera comes back out, under a readable card
        const s4 = f._scn.find((x) => x.n === 4), y4 = (e) => Math.round(s4.top - f._V + e);
        let outUnder = 0;
        for (let i = 0; i < 45; i++) {
          window.scrollTo(0, y4(460 + (300 * i) / 44)); await frame(); f.settle(); await frame();
          const v = f._ventNow; if (!v) continue;
          for (const c of cards) { const k = c.getBoundingClientRect(); if (op(c) > 0.15 && v.aim[0] >= k.left && v.aim[0] <= k.right && v.aim[1] >= k.top && v.aim[1] <= k.bottom) { outUnder++; break; } }
        }
        const end = Math.round(document.querySelector('[data-sheet]').getBoundingClientRect().top + window.pageYOffset);
        const two = [], ops = [];
        // (what plays on the clock, such as the evening's card coming in as the film catches up, is shown at its end:
        // this walk compares places)
        const landed = () => { for (const c of cards) for (const an of c.getAnimations()) if (an.timeline instanceof DocumentTimeline) an.finish(); };
        for (let y = 0; y <= end; y += 20) { window.scrollTo(0, y); await frame(); landed(); who(); ops.push(cards.map(op)); if (cards.filter((c) => { const k = c.getBoundingClientRect(); return op(c) > 0.9 && k.bottom > 0 && k.top < innerHeight; }).length >= 2) two.push(y); }
        return { css, under, outUnder, moved, atStart: Math.round(atStart * 100) / 100, two: two.length, twoAt: two.slice(0, 3), both, tf, vent: vp.map(Math.round), ops };
      });
      await b.ctx.close();
      out.push(Object.assign({ layout: w + 'x' + h, path, errs: b.errs.length }, r));
    }
  }
  // the script's fade and the view timelines give each card the same opacity at every 20 px of the page
  let apart = 0, part = 0;
  for (const L of ['393x852', '375x667']) { const [a, b] = ['view timelines', 'script'].map((p) => out.find((x) => x.layout === L && x.path === p).ops); for (let i = 0; i < Math.min(a.length, b.length); i++) for (let j = 0; j < a[i].length; j++) { apart = Math.max(apart, Math.abs(a[i][j] - b[i][j])); if (a[i][j] > 0.02 && a[i][j] < 0.98) part++; } }
  apart = Math.round(apart * 1000) / 1000;
  // (an engine without view timelines checks the script's path twice, and says so)
  const engineHas = out.some((x) => x.path === 'view timelines' && x.css);
  const moves = (x) => (x.path === 'view timelines' && x.css ? x.moved > 0 : x.moved === 0 && x.tf === 0);
  ok('one glass card at a time on a phone: through the dive\'s cruise, and through the way out\'s pull-back, the vent is under a readable card in at most 15% of the steps, and no card is readable as the cruise begins (393x852 and 375x667' + (engineHas ? ', the page\'s view timelines and the script\'s fade' : ', this engine has no view timelines: the script\'s fade twice') + ')',
    out.every((x) => x.under <= Math.floor(45 * 0.15) && x.outUnder <= Math.floor(45 * 0.15) && x.atStart < 0.1 && x.errs === 0), JSON.stringify(out.map((x) => ({ layout: x.layout, path: x.path, css: x.css, under: x.under, outUnder: x.outUnder, atStart: x.atStart, vent: x.vent }))));
  ok('one glass card at a time on a phone: all down the page never two of the page\'s glass cards above 0.9 at once, and only one of the view timelines and the script ever moves a card (the script its opacity alone)',
    out.every((x) => x.two === 0 && x.both === 0 && moves(x) && x.errs === 0), JSON.stringify(out.map((x) => ({ layout: x.layout, path: x.path, two: x.two, at: x.twoAt, both: x.both, moved: x.moved, tf: x.tf }))));
  ok('one glass card at a time on a phone: the script\'s fade gives every card the opacity the view timelines give it, within 0.03, at every 20 px down the page (393x852 and 375x667)', apart <= 0.03 && part >= 20, 'largest difference ' + apart + ', over ' + part + ' places where a card is part-way in or out');
  // The evening's card waits for the film. The attic finishes its moments on the clock, so on a steady scroll the film
  // is behind the thumb; the card stays out while the attic is the picture and comes in, softly, as the boards begin
  // to close. On a 393 x 852 phone, in the page's view timelines and in the script's fade, the film's clock and the
  // page's own clocked animations stepped together at 60 frames a second (each from the frame it began in):
  // - a steady 250 px a second from the attic's fourth moment to the evening's pose: at no frame are the evening's
  //   card and one of the attic's own cards both above 0.05, and the evening's card is under 0.05 until the boards
  //   begin to close;
  // - a slow scroll (100 px a second from the empty attic) and a thumb's pass (250 px in half a second, then
  //   1.5 s still, from the attic's fourth moment): the card comes in all the same, above 0.9 at the evening's pose at
  //   rest, and its largest step between two frames is under a fifth.
  const waits = [];
  for (const path of ['view timelines', 'script']) {
    const b = await open(path === 'script' ? NO_VIEW_TIMELINES : STEPPED, path === 'script' ? true : undefined, { viewport: { width: 393, height: 852 } });
    const r = await b.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, born = new WeakMap(), card = document.querySelector('[data-scene="4"] [data-card]');
      const s4 = f._scn.find((x) => x.n === 4), ys = (e) => Math.round(s4.top - f._V + e), pose = ys(780);
      let atticOp = 0;
      const put = f._cards.put, d = f._draw;
      f._cards.put = function (st) { atticOp = Math.max(atticOp, st.op || 0); return put.apply(this, arguments); };
      f._draw = function () { atticOp = 0; return d.apply(this, arguments); };
      const tick = async (y) => {
        const was = window.__clk; window.__clk += 1000 / 60; window.scrollTo(0, Math.round(y)); await frame();
        for (const an of document.getAnimations()) { if (an.timeline && !(an.timeline instanceof DocumentTimeline)) continue; if (!born.has(an)) born.set(an, was); an.pause(); an.currentTime = window.__clk - born.get(an); }
        const S = f._outS;
        return { op: parseFloat(getComputedStyle(card).opacity), attic: atticOp, closing: !!(S && S.part < 1) };
      };
      const run = async (y0, legs) => {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle(); for (let i = 0; i < 30; i++) await tick(y0);
        const log = []; let y = y0;
        for (const [to, s] of legs) { const n = Math.max(1, Math.round(s * 60)); for (let k = 1; k <= n; k++) { const t = k / n; log.push(await tick(y + (to - y) * t * t * (3 - 2 * t))); } y = to; }
        let both = 0, early = 0, step = 0, closeAt = -1;
        for (let i = 0; i < log.length; i++) {
          const L = log[i];
          if (L.op > 0.05 && L.attic > 0.05) both++;
          if (closeAt < 0 && L.closing) closeAt = i;
          if (closeAt < 0 && L.op >= 0.05) early++;
          if (i) step = Math.max(step, Math.abs(L.op - log[i - 1].op));
        }
        return { both, early, closeAt, step: +step.toFixed(3), end: +log[log.length - 1].op.toFixed(3), y: Math.round(window.pageYOffset - pose) };
      };
      const y4 = f.talkScroll(0.59), steady = await run(y4, [[pose, (pose - y4) / 250], [pose, 5]]);
      const slow = await run(ys(200), [[pose, (pose - ys(200)) / 100], [pose, 3]]);
      const legs = []; for (let y = y4; y < pose; ) { const n = Math.min(pose, y + 250); legs.push([n, 0.5], [n, 1.5]); y = n; } legs.push([pose, 4]);
      const thumb = await run(y4, legs);
      return { steady, slow, thumb };
    });
    await b.ctx.close();
    waits.push(Object.assign({ path, errs: b.errs.length }, r));
  }
  ok('the evening\'s card waits for the film: on a steady 250 px a second from the attic\'s fourth moment it is never seen with one of the attic\'s own cards, and stays under 0.05 until the boards begin to close (393x852, the view timelines and the script\'s fade)',
    waits.every((x) => x.steady.both === 0 && x.steady.early === 0 && x.steady.closeAt > 0 && x.steady.end > 0.9 && x.errs === 0), JSON.stringify(waits.map((x) => ({ path: x.path, steady: x.steady }))));
  ok('the evening\'s card comes in all the same, softly: on a slow scroll and on a thumb\'s pass it is above 0.9 at the evening\'s pose at rest, and its largest step between two frames (60 a second) is under a fifth (393x852, the view timelines and the script\'s fade)',
    waits.every((x) => [x.slow, x.thumb, x.steady].every((p) => p.end > 0.9 && p.step < 0.2 && p.y === 0) && x.errs === 0), JSON.stringify(waits.map((x) => ({ path: x.path, slow: x.slow, thumb: x.thumb }))));
}

// ---- Mia's call: three moments on the film's clock (a part of its own: `call`). Each check steps the film's clock
// 1/60 s at a time and reads the cards the film hands to its card layer (their key, opacity and place).
const CALL_PUTS = () => {
  const f = window.__inspyxFilm, put = f._cards.put, d = f._draw;
  window.__sts = [];
  f._cards.put = function (st) { window.__sts.push(st); return put.apply(this, arguments); };
  f._draw = function () { window.__sts = []; return d.apply(this, arguments); };
  // which moment a card belongs to (the pill to the first, the result to the third)
  window.__mom = (key) => (key === 'call.pill' ? 0 : key === 'call.booked' ? 2 : Math.floor(+key.slice(8) / 2) + 1);
  window.__calls = () => window.__sts.filter((s) => /^call\./.test(s.key));
  window.__run = async (n, each) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; await window.__t.frame(); if (each) each(i); } };
};
async function callScene(browser, url, ok) {
  await callStage(browser, url, ok);
  await callStills(browser, url, ok);
  await callPace(browser, url, ok);
  await callHeard(browser, url, ok);
  await callEarly(browser, url, ok);
  await callWait(browser, url, ok);
}
// (1) to (5): the moments alone, the stage at the hand-overs, the way back, the ring and the booking, the speech
async function callStage(browser, url, ok) {
  const open = opener(browser, url);
  {
    const a = await open(STEPPED);
    await a.page.evaluate(CALL_PUTS);
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, run = window.__run, calls = window.__calls, mom = window.__mom;
      const P = () => f._callPlan(!f._callRoomy), mark = (k) => f.callMoment(k) - 60;
      const part = () => calls().filter((s) => s.op > 0.03 && s.op < 0.97).length;
      // (by key and opacity: the camera sways slowly at rest, and the cards hang from the eave's place with it)
      const state = () => JSON.stringify(calls().map((s) => [s.key, Math.round(s.op * 100)]));
      const out = {};
      // (1) each moment, stopped just past its mark: it plays to its end by itself; 600 ms after its end nothing is
      //     part-way or on its way and every word is said; 6 s later the same cards stand (only what lives moves)
      out.alone = [];
      for (let k = 0; k < 3; k++) {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, mark(k) - 30); await frame(); f.settle(); await run(4);
        window.scrollTo(0, mark(k) + 12); await run(1);
        const first = f._callLive.join(' | ');
        await run(Math.round((P()[k].end + 0.6) * 60));
        const q = { k, part: part(), moving: !!f._moving, said: !f._callNow.partial, cards: calls().length, playing: f._callNow.playing };
        const s0 = state(), l0 = f._callLive.join(' | ');
        await run(360);
        q.same = state() === s0 && f._callLive.join(' | ') === l0; q.atOnce = first === l0;
        out.alone.push(q);
      }
      // (2) the stage at every hand-over (down, back up, hurried by a thumb, a fly-past back up): two cards of
      //     different moments, both above 30% opacity, never overlap by more than 4 px both ways; a card on its way
      //     out is never empty; never more than eight cards show, and never none once the call has begun
      const go = async (from, path) => {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, from); await frame(); f.settle(); await run(30);
        const acc = { over: 0, worst: 0, empty: 0, most: 0, none: 0 };
        for (const [y, n] of path) {
          window.scrollTo(0, y);
          await run(n, () => {
            const L = calls().filter((s) => s.op > 0.3).map((s) => ({ m: mom(s.key), x0: s.cx - s.w * s.k / 2, x1: s.cx + s.w * s.k / 2, y0: s.cy - s.h * s.k / 2, y1: s.cy + s.h * s.k / 2, empty: s.kind === 'say' && s.said === 0 && s.out }));
            acc.most = Math.max(acc.most, calls().length);
            if (!calls().some((s) => s.op > 0.05) && f._callNow && f._callNow.top >= 0 && !f._callNow.away) acc.none++;
            for (let i = 0; i < L.length; i++) {
              if (L[i].empty) acc.empty++;
              for (let j = i + 1; j < L.length; j++) {
                const p = L[i], q = L[j];
                if (p.m === q.m) continue;
                const ox = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), oy = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0);
                if (ox > 4 && oy > 4) { acc.over++; acc.worst = Math.max(acc.worst, Math.round(Math.min(ox, oy))); }
              }
            }
          });
        }
        return acc;
      };
      const m = [0, 1, 2, 3].map((k) => mark(k)), rest = (k) => m[k] + 60;
      out.stage = {
        down01: await go(rest(0), [[m[1] + 12, 300]]),
        down12: await go(rest(1), [[m[2] + 12, 330]]),
        down2away: await go(rest(2), [[m[3] + 12, 120]]),
        up10: await go(rest(1), [[m[1] - 40, 120]]),
        up21: await go(rest(2), [[m[2] - 40, 120]]),
        upAway: await go(m[3] + 200, [[m[3] - 60, 150]]),
        thumb: await go(m[0] - 40, [[m[0] + 12, 15], [m[0] + 12, 30], [m[1] + 12, 15], [m[1] + 12, 30], [m[2] + 12, 15], [m[2] + 12, 300]]),
        hurryAway: await go(m[2] - 40, [[m[2] + 12, 15], [m[2] + 12, 40], [m[3] + 12, 15], [m[3] + 12, 200]]),
        flickBack: await go(m[3] + 200, [[m[2], 1], [m[1], 1], [m[0], 1], [m[0] - 200, 120]])
      };
      // (3) scrolled back above each moment (and above the put-away): its cards are gone within half a second (or,
      //     above the put-away, back), and within 1.5 s (a card that comes back lands, and its band of light crosses
      //     it) nothing is on its way, and the picture is the moment before at rest
      out.back = [];
      for (let k = 0; k < 4; k++) {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, rest(k)); await frame(); f.settle(); await run(30);
        window.scrollTo(0, m[k] - 40); await run(30);
        const mine = calls().filter((s) => s.op > 0.03 && (k === 3 ? false : mom(s.key) === k)).map((s) => s.key);
        await run(60);
        out.back.push({ k, mine: mine.join(','), moving: !!f._moving, live: f._callLive.join(' | '), top: f._callNow ? f._callNow.top : -1 });
      }
      // (4) the ring comes before the answer: at reading pace from the first moment's mark, frames (1/60 s) of ring
      //     before the pill turns, and the pill turns no sooner than the two bursts and their rest
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, m[0] - 30); await frame(); f.settle(); await run(4);
      window.scrollTo(0, m[0] + 12);
      const ring = { rings: 0, before: 0, answeredAt: -1, firstRing: -1, i: 0 };
      await run(150, (i) => { const n = f._callNow; if (!n) return; if (n.ring > 0) { ring.rings++; if (ring.firstRing < 0) ring.firstRing = i; if (ring.answeredAt >= 0) ring.before = -1; } if (n.answered && ring.answeredAt < 0) ring.answeredAt = i; });
      out.ring = ring;
      // (4b) speech that reads in silence, in the price's moment at reading pace: the caller's words come one whole
      //      word at a time (never two in one frame), all of them; Mia's the same, her first no sooner than 0.4 s
      //      after the caller's last
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, m[1] - 30); await frame(); f.settle(); await run(4);
      window.scrollTo(0, m[1] + 12);
      const sp = { q: [], a: [], qLast: -1, aFirst: -1, jump: 0 };
      await run(200, (i) => {
        for (const [key, arr] of [['call.pop0', sp.q], ['call.pop1', sp.a]]) {
          const c = calls().find((x) => x.key === key), v = c && c.op > 0.03 && c.said != null ? c.said : null;
          if (v == null) continue;
          if (arr.length && v > arr[arr.length - 1] + 1) sp.jump++;
          if (!arr.length || v !== arr[arr.length - 1]) arr.push(v);
          if (key === 'call.pop0' && v === f._callWords[0].at.length && sp.qLast < 0) sp.qLast = i;
          if (key === 'call.pop1' && v >= 1 && sp.aFirst < 0) sp.aFirst = i;
        }
      });
      out.speech = { q: sp.q.join(''), a: sp.a.join(''), qLast: sp.qLast, aFirst: sp.aFirst, jump: sp.jump, words: [f._callWords[0].at.length, f._callWords[1].at.length] };
      // (5) the result lands on the word "booked": at reading pace (Mia's words said one by one) and hurried (the
      //     put-away reached just after the booking's moment began): the frame the result first shows, against the
      //     frame Mia's card first shows that word
      const bw = f._call.say[3].text.split(/\s+/).findIndex((w) => /^booked/i.test(w));
      const land = async (hurry) => {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, m[2] - 30); await frame(); f.settle(); await run(4);
        window.scrollTo(0, m[2] + 12);
        const q = { word: -1, result: -1, i: 0, hurried: false };
        const look = () => {
          const a = calls().find((s) => s.key === 'call.pop3'), b = calls().find((s) => s.key === 'call.booked');
          if (q.word < 0 && a && a.op > 0.03 && (a.said == null || a.said > bw)) q.word = q.i;
          if (q.result < 0 && b && b.op > 0.03) q.result = q.i;
          q.i++;
        };
        // (hurried: on to the put-away over half a second, well below the fly-past)
        if (hurry) { await run(20, look); const y0 = m[2] + 12; for (let i = 1; i <= 30; i++) { window.scrollTo(0, Math.round(y0 + (m[3] + 12 - y0) * i / 30)); await run(1, look); } }
        await run(260, look);
        q.hurried = !!(f._chains.call.m[2].w || f._chains.call.m[2].h != null);
        return q;
      };
      out.booked = { reading: await land(false), hurried: await land(true) };
      return out;
    });
    await a.ctx.close();
    ok('Mia\'s call: each moment, reached and left alone, plays to its end by itself: 600 ms after its end nothing is part-way or on its way and every word is said, 6 s later the same cards stand (only what lives moves), and what the checks read names its rest at once',
      r.alone.length === 3 && r.alone.every((q) => q.part === 0 && !q.moving && q.said && !q.playing && q.same && q.atOnce && q.cards >= 1) && a.errs.length === 0, JSON.stringify(r.alone));
    ok('Mia\'s call, one flight at a time: at every hand-over (down, back up, a thumb, the put-away hurried, a fly-past back up) no two cards of different moments above 30% overlap by more than 4 px, a card on its way out is never empty, never more than eight cards show and the stage is never empty',
      Object.values(r.stage).every((x) => x.over === 0 && x.empty === 0 && x.most <= 8 && x.none === 0) && a.errs.length === 0, JSON.stringify(r.stage));
    const want = ['', 'Mia answered', '“How much for a 2,000-square-foot house?” | “A house that size is $425.”', '“Yes. You’re booked for 9:00 AM.” | Tomorrow, 9:00 AM'];
    ok('Mia\'s call: scrolled back above a moment, within half a second its cards are gone, within 1.5 s nothing is on its way, and the picture is the moment before at rest (above the put-away, the booking is back)',
      r.back.every((q, k) => q.mine === '' && !q.moving && q.live === want[k] && q.top === (k === 3 ? 2 : k - 1)) && a.errs.length === 0, JSON.stringify(r.back));
    ok('Mia\'s call reads in silence: the caller\'s words, then Mia\'s, come one whole word at a time, all of them, and Mia starts no sooner than 0.4 s after the caller\'s last word (to a frame)',
      r.speech.jump === 0 && r.speech.q === '0123456' && r.speech.a === '0123456' && r.speech.words.join() === '6,6' && r.speech.aFirst >= r.speech.qLast + 23 && a.errs.length === 0, JSON.stringify(r.speech));
    ok('Mia\'s call: the phone rings before Mia answers (two bursts and a rest, at least 30 frames of ring, the pill turning only after them), and the result lands on Mia\'s word "booked", not before, at reading pace and hurried',
      r.ring.rings >= 30 && r.ring.firstRing >= 0 && r.ring.firstRing < 12 && r.ring.answeredAt >= r.ring.firstRing + 66 && r.ring.before === 0
      && r.booked.reading.word > 0 && r.booked.reading.result >= r.booked.reading.word && r.booked.reading.result <= r.booked.reading.word + 18
      && r.booked.hurried.hurried && r.booked.hurried.word > 0 && r.booked.hurried.result >= r.booked.hurried.word && a.errs.length === 0, JSON.stringify({ ring: r.ring, booked: r.booked }));
  }
}
async function callStills(browser, url, ok) {
  const open = opener(browser, url);
  // (6) with motion turned off the call is three stills, each a finished picture: nothing part-way, no line part-said,
  //     no ring, the result's tick whole, nothing on its way, nothing drawn while nothing is scrolled
  {
    const b = await open(STEPPED, undefined, { reducedMotion: 'reduce' });
    await b.page.evaluate(CALL_PUTS);
    const st = await b.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, run = window.__run, calls = window.__calls, out = [];
      for (const k of [0, 1, 2]) {
        window.scrollTo(0, f.callMoment(k) - 100); await frame();
        for (let y = f.callMoment(k) - 90; y <= f.callMoment(k); y += 10) { window.scrollTo(0, y); await run(1); }
        const n0 = f._fc; await run(30);
        const c = calls(), n = f._callNow;
        out.push({ k, live: f._callLive.join(' | '), part: c.filter((s) => s.op > 0.03 && s.op < 0.97).length, partial: n.partial, ring: n.ring, tick: c.filter((s) => s.kind === 'booked').map((s) => s.tick).join(), flip: c.filter((s) => s.kind === 'pill').map((s) => s.flip).join(), moving: !!f._moving, drawn: f._fc - n0 });
      }
      return out;
    });
    await b.ctx.close();
    const want = ['Mia answered', '“How much for a 2,000-square-foot house?” | “A house that size is $425.”', '“Yes. You’re booked for 9:00 AM.” | Tomorrow, 9:00 AM'];
    ok('Mia\'s call with motion turned off is three stills, each a finished picture: its rest, nothing part-way, no line part-said, no ring, the pill answered and the result\'s tick whole, nothing on its way, nothing drawn while nothing is scrolled',
      st.every((q, i) => q.live === want[i] && q.part === 0 && !q.partial && q.ring === 0 && !q.moving && q.drawn === 0) && st[0].flip === '1' && st[2].tick === '1' && b.errs.length === 0, JSON.stringify(st));
  }
}
async function callPace(browser, url, ok) {
  const open = opener(browser, url);
  // (7) the end of the story is seen: at steady paces below the fly-past (100, 250, 600 and 1500 px a second from just
  //     before the booking's mark into the next scene) and in a thumb's pass (250 px in half a second, then 1.5 s
  //     still) from three starting places, the result with its tick stands whole for at least 0.65 s on the clock
  //     before the put-away takes it; in at least one pass the booking was hurried (its short form, or caught up at once
  //     once the put-away's mark was passed)
  {
    const c = await open(STEPPED);
    await c.page.evaluate(CALL_PUTS);
    const r = await c.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, calls = window.__calls, out = [];
      const m2 = f.callMoment(2) - 60, end = f.callMoment(3) + 200;
      const pass = async (name, y0, legs) => {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
        let whole = 0, best = 0, hurried = false, awayAt = -1, i = 0, y = y0;
        const look = () => {
          i++;
          const b = calls().find((s) => s.key === 'call.booked'), M = f._chains.call.m;
          if (b && !b.out && b.op > 0.98 && b.tick === 1) { whole++; best = Math.max(best, whole); } else whole = 0;
          if (awayAt < 0 && M[3].s != null && f._now / 1000 >= M[3].s) { awayAt = i; hurried = !!(M[2].w || M[2].h != null); }
        };
        for (const [to, secs, ease] of legs) {
          const n = Math.max(1, Math.round(secs * 60));
          for (let k = 1; k <= n; k++) { const t = k / n; window.scrollTo(0, Math.round(y + (to - y) * (ease ? t * t * (3 - 2 * t) : t))); window.__clk += 1000 / 60; await frame(); look(); }
          y = to;
        }
        out.push({ name, best, s: +(best / 60).toFixed(2), hurried, awayAt });
      };
      for (const v of [100, 250, 600, 1500]) await pass(v + ' px/s', m2 - 100, [[end, (end - m2 + 100) / v], [end, 5]]);
      for (const from of [20, 120, 220]) {
        const legs = []; let y = m2 - from;
        while (y < end) { const n = Math.min(end, y + 250); legs.push([n, 0.5, true], [n, 1.5]); y = n; }
        legs.push([end, 4]);
        await pass('thumb from ' + from, m2 - from, legs);
      }
      return out;
    });
    await c.ctx.close();
    ok('the end of the call\'s story is seen: at 100, 250, 600 and 1500 px a second and in a thumb\'s pass from three places, the result with its tick stands whole for at least 0.65 s before the put-away takes it, also when the booking was hurried',
      r.every((x) => x.best >= 39 && x.awayAt > 0) && r.some((x) => x.hurried) && c.errs.length === 0, JSON.stringify(r));
  }
}
async function callHeard(browser, url, ok) {
  const open = opener(browser, url);
  // (7b) what Mia answers is seen: on a thumb's passes that hurry the price's moment (250 px in half a second, then
  //      1.5 s still, from 300 px and from 411 px into the page) and on one even sweep at 250 px a second, her price
  //      line stands whole (in, every word said (`said` is null once all are), not on its way out) for at least 0.65 s on the clock, and so does
  //      the pill once it says "Mia answered" (393 x 852, and 320 x 568, where one card shows at a time and the
  //      price's moment takes the pill at once)
  const all = [];
  for (const [w, h] of [[393, 852], [320, 568]]) {
  const c = await open(STEPPED, undefined, { viewport: { width: w, height: h } });
  await c.page.evaluate(CALL_PUTS);
  const r = await c.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, calls = window.__calls, out = [];
    const end = f.callMoment(3) + 200, nw = f._callWords[1].at.length;
    const pass = async (name, y0, legs) => {
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
      const run = { price: 0, pill: 0 }, best = { price: 0, pill: 0 };
      let hurried = false, y = y0;
      const look = () => {
        const p = calls().find((s) => s.key === 'call.pop1'), q = calls().find((s) => s.key === 'call.pill');
        const whole = { price: !!(p && !p.out && p.op > 0.98 && (p.said == null || p.said >= nw)), pill: !!(q && !q.out && q.op > 0.98 && q.flip > 0.98) };
        for (const k in whole) { run[k] = whole[k] ? run[k] + 1 : 0; best[k] = Math.max(best[k], run[k]); }
        if (f._chains.call && f._chains.call.m[1].w) hurried = true;
      };
      for (const [to, secs, ease] of legs) {
        const n = Math.max(1, Math.round(secs * 60));
        for (let k = 1; k <= n; k++) { const t = k / n; window.scrollTo(0, Math.round(y + (to - y) * (ease ? t * t * (3 - 2 * t) : t))); window.__clk += 1000 / 60; await frame(); look(); }
        y = to;
      }
      out.push({ size: innerWidth + 'x' + innerHeight, tight: !f._callRoomy, name, price: best.price, pill: best.pill, hurried });
    };
    for (const from of [300, 411]) {
      const legs = []; let y = from;
      while (y < end) { const n = Math.min(end, y + 250); legs.push([n, 0.5, true], [n, 1.5]); y = n; }
      legs.push([end, 4]);
      await pass('thumb from ' + from, from, legs);
    }
    const y0 = f.callMoment(0) - 200;
    await pass('250 px/s', y0, [[end, (end - y0) / 250], [end, 4]]);
    return out;
  });
  await c.ctx.close();
  all.push({ r, errs: c.errs.length });
  }
  const r = [].concat(...all.map((x) => x.r));
  ok('what Mia answers is seen: on a thumb\'s passes that hurry the price (from 300 and 411 px) and on an even 250 px a second, her price line and the pill\'s "Mia answered" each stand whole for at least 0.65 s before anything takes them (393x852, and 320x568 one card at a time)',
    r.length === 6 && r.every((x) => x.price >= 39 && x.pill >= 39) && r.some((x) => x.hurried) && r.some((x) => x.tight) && all.every((x) => x.errs === 0), JSON.stringify(r));
}
async function callEarly(browser, url, ok) {
  const open = opener(browser, url);
  // (7c) the phone rings as soon as the stage is set: at 393 x 852 a thumb at rest 492 px into the call's scene (12 px
  //      past the first mark, where the page's card has landed) hears it ring within half a second; and at every size
  //      the checks run at, at 250 px a second over the first mark with a rest of a second 12 px past it, the pill is never
  //      under the page's card while it is above 0.15 (the page's clocked animations stepped with the film's clock)
  const out = [];
  for (const [w, h] of [[393, 852], [320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [1440, 900], [1600, 1900], [1200, 2300]]) {
    const mob = w < 900;
    const b = await open(STEPPED, undefined, { viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob });
    await b.page.evaluate(CALL_PUTS);
    const r = await b.page.evaluate(async (first) => {
      const f = window.__inspyxFilm, { frame } = window.__t, calls = window.__calls, born = new WeakMap();
      const card = document.querySelector('[data-scene="1"] [data-card]'), s1 = f._scn.find((x) => x.n === 1), at = (e) => Math.round(s1.top - f._V + e);
      const tick = async (y) => {
        const was = window.__clk; window.__clk += 1000 / 60; window.scrollTo(0, Math.round(y)); await frame();
        for (const an of document.getAnimations()) { if (an.timeline && !(an.timeline instanceof DocumentTimeline)) continue; if (!born.has(an)) born.set(an, was); an.pause(); an.currentTime = window.__clk - born.get(an); }
      };
      const q = { size: innerWidth + 'x' + innerHeight, mark: f.callMoment(0) - 60 - at(0), under: 0, seen: 0 };
      if (first) {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, at(400)); await frame(); f.settle();
        for (let i = 0; i < 20; i++) await tick(at(400));
        for (let i = 1; i <= 30; i++) await tick(at(400 + 92 * i / 30));
        q.ringAt = -1;
        for (let i = 0; i < 60; i++) { await tick(at(492)); if (q.ringAt < 0 && f._callNow && f._callNow.ring > 0) q.ringAt = i; }
      }
      const m = q.mark, y0 = at(m - 150), y1 = at(m + 200);
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
      for (let i = 0; i < 20; i++) await tick(y0);
      const look = () => {
        const s = calls().find((x) => x.key === 'call.pill');
        if (!s || !(s.op > 0.15)) return;
        q.seen++;
        const p = f._cards.cards['call.pill'].el.getBoundingClientRect(), c = card.getBoundingClientRect();
        if (+getComputedStyle(card).opacity > 0.05 && Math.min(p.bottom, c.bottom) - Math.max(p.top, c.top) > 0 && Math.min(p.right, c.right) - Math.max(p.left, c.left) > 0) q.under++;
      };
      // (down to 12 px past the mark, a rest of a second there, then on)
      const ym = at(m + 12), na = Math.round((ym - y0) / 250 * 60), nb = Math.round((y1 - ym) / 250 * 60);
      for (let k = 1; k <= na; k++) { await tick(y0 + (ym - y0) * k / na); look(); }
      for (let k = 0; k < 60; k++) { await tick(ym); look(); }
      for (let k = 1; k <= nb; k++) { await tick(ym + (y1 - ym) * k / nb); look(); }
      for (let k = 0; k < 60; k++) { await tick(y1); look(); }
      return q;
    }, out.length === 0);
    await b.ctx.close();
    out.push(Object.assign(r, { errs: b.errs.length }));
  }
  ok('the phone rings as soon as the stage is set: at rest 492 px into the call\'s scene (393x852, 12 px past the first mark) it rings within half a second, and at all nine sizes the pill is never under the page\'s card while it is above 0.15',
    out[0].ringAt >= 0 && out[0].ringAt <= 30 && out.every((q) => q.under === 0 && q.seen > 30 && q.errs === 0), JSON.stringify(out));
}
// ---- the street's camera (a part of its own: `camera`): it never stands while the page moves, its moves join at one
// speed, and (with the clock held) a place has one picture, reached from above or from below
async function cameraPath(browser, url, ok) {
  const open = opener(browser, url);
  const out = [];
  for (const [w, h] of [[393, 852], [375, 667], [1440, 900]]) {
    const mob = w < 900;
    const a = await open(HELD, undefined, { viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob });
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, J = f._camJoins(), s3 = Math.round(f._scn.find((x) => x.n === 3).top - f._V);
      // (1) the pose drawn, every 10 px from the top of the page to the Spex scene: the longest stretch over which it
      //     does not change
      let run = 0, worst = 0, prev = null;
      for (let y = 0; y <= s3; y += 10) {
        window.scrollTo(0, y); await frame();
        const c = f._cam, key = [c.x.toFixed(4), c.y.toFixed(4), (c.z * 1e4).toFixed(3)].join();
        run = key === prev ? run + 10 : 0; worst = Math.max(worst, run); prev = key;
      }
      // (2) the zoom's speed (its log, per px of page) just before and just after each join of the path's moves
      const lz = (s) => Math.log(f._camPath(s).z);
      const joins = J.slice(1, J.length - 1).map((s) => { const a = lz(s) - lz(s - 1), b = lz(s + 1) - lz(s); return { s: Math.round(s), before: +(a * 1e5).toFixed(3), after: +(b * 1e5).toFixed(3), jump: +(Math.abs(b - a) / Math.max(Math.abs(a), Math.abs(b), 1e-12)).toFixed(3) }; });
      return { size: innerWidth + 'x' + innerHeight, still: worst, joins };
    });
    await a.ctx.close();
    out.push(Object.assign(r, { errs: a.errs.length }));
  }
  ok('the street\'s camera never stands while the page moves: from the top of the page to the Spex scene its pose changes within every 120 px of scroll (393x852, 375x667, 1440x900, clock held)',
    out.every((q) => q.still < 120 && q.errs === 0), JSON.stringify(out.map((q) => ({ size: q.size, still: q.still }))));
  ok('the street\'s moves join as one gesture: at each of the five joins the zoom is moving, and its speed changes by less than a tenth across the join',
    out.every((q) => q.joins.length === 5 && q.joins.every((j) => j.before !== 0 && j.jump < 0.1)), JSON.stringify(out.map((q) => ({ size: q.size, joins: q.joins }))));
}
// (3) with the clock held, a place on the street has one picture, reached from above or from below (four places: in
//     the push, in the call's creep, half-way to the tailgate, in the office's creep; each drawn once first, as WebKit
//     draws a place slightly differently the very first time)
async function cameraBoth(browser, url, ok) {
  const open = opener(browser, url);
  const a = await open(HELD, undefined, { viewport: { width: 393, height: 852 } });
  const r = await a.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame, picture } = window.__t, A = f._ckAt, out = [];
    const places = [Math.round(A.cab * 0.5), f.callMoment(1), Math.round((A.go + A.office) / 2), Math.round((A.office + A.spex) / 2)];
    for (const y of places) {
      window.scrollTo(0, y); await frame(); await frame();
      window.scrollTo(0, y - 400); await frame(); window.scrollTo(0, y); await frame(); await frame();
      const down = picture();
      window.scrollTo(0, y + 400); await frame(); window.scrollTo(0, y); await frame(); await frame();
      out.push({ y, same: picture() === down });
    }
    return out;
  });
  await a.ctx.close();
  ok('the street with the clock held: four places (in the push, the call, the move to the tailgate, the office) are each one picture, reached from above or from below',
    r.every((q) => q.same) && a.errs.length === 0, JSON.stringify(r));
}
// (4) the camera waits for the call, and (5) his head stays clear of the page's card: on an even sweep at 250 px a
//     second from before the call into the office's first moment, and on a thumb's pass (250 px in half a second,
//     1.5 s still) over the same stretch (393 x 852, the page's clocked animations stepped with the film's clock):
//     at no frame is a card of the call above 0.05 while the phone on the dash is outside the picture or the camera has
//     set off for the tailgate; the camera never passes the thumb, and reaches it in the office; and wherever the man
//     on the roof is in the picture his head is at least 10 px under the page's card where it rests
async function cameraWait(browser, url, ok) {
  const open = opener(browser, url);
  const out = [];
  for (const kind of ['sweep', 'thumb', 'rests']) {
    const b = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
    const r = await b.page.evaluate(async (kind) => {
      const f = window.__inspyxFilm, { frame } = window.__t, born = new WeakMap(), go = f._ckAt.go;
      let callOp = 0;
      const put = f._cards.put, d = f._draw;
      f._cards.put = function (st) { if (/^call\./.test(st.key)) callOp = Math.max(callOp, st.op || 0); return put.apply(this, arguments); };
      f._draw = function () { callOp = 0; return d.apply(this, arguments); };
      const cards = [...document.querySelectorAll('[data-scene] [data-card]')];
      const q = { kind, frames: 0, bad: 0, passed: 0, headMin: 999, headSeen: 0, waited: 0, end: 0, beat: 0 };
      const tick = async (y) => {
        const was = window.__clk; window.__clk += 1000 / 60; window.scrollTo(0, Math.round(y)); await frame();
        for (const an of document.getAnimations()) { if (an.timeline && !(an.timeline instanceof DocumentTimeline)) continue; if (!born.has(an)) born.set(an, was); an.pause(); an.currentTime = window.__clk - born.get(an); }
        q.frames++;
        const S = f._camS, p = f._phoneAt, W = innerWidth, H = innerHeight;
        const inPic = !!p && p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H;
        if (callOp > 0.05 && (!inPic || S.lead > go)) q.bad++;
        if (S.lead > S.thumb + 0.5) q.passed++;
        q.beat = Math.max(q.beat, S.beat || 0);
        if (S.lead < S.thumb - 1) q.waited++;
        const h = f._headAt;
        if (h && h[1] > 0 && h[1] < H && h[0] > 0 && h[0] < W) {
          q.headSeen++;
          // (a card at rest: its bottom where the page puts it, f._tops; a card sliding in or out passes over him)
          for (const c of cards) { const r = c.getBoundingClientRect(), n = +c.closest('[data-scene]').dataset.scene; if (+getComputedStyle(c).opacity > 0.9 && Math.abs(r.bottom - f._tops[n]) < 2 && r.left < h[0] && r.right > h[0]) q.headMin = Math.min(q.headMin, Math.round(h[1] - r.bottom)); }
        }
      };
      const y0 = kind === "sweep" ? 0 : f.callMoment(0) - 200, y1 = f.seqScroll(2, 0.05);
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
      for (let i = 0; i < 30; i++) await tick(y0);
      if (kind === 'sweep') { const n = Math.round((y1 - y0) / 250 * 60); for (let k = 1; k <= n; k++) await tick(y0 + (y1 - y0) * k / n); }
      // (his work never stops at a moment's rest: there his head is followed through a whole round of it after the moment has played)
      else if (kind === 'rests') { let y = y0; for (let m = 0; m <= 3; m++) { const to = f.callMoment(m); for (let k = 1; k <= 30; k++) { const t = k / 30; await tick(y + (to - y) * t * t * (3 - 2 * t)); } for (let k = 0; k < 570; k++) await tick(to); y = to; } for (let k = 1; k <= 30; k++) await tick(y + (y1 - y) * k / 30); }
      else { let y = y0; while (y < y1) { const to = Math.min(y1, y + 250); for (let k = 1; k <= 30; k++) { const t = k / 30; await tick(y + (to - y) * t * t * (3 - 2 * t)); } for (let k = 0; k < 90; k++) await tick(to); y = to; } }
      for (let k = 0; k < 240; k++) await tick(y1);
      q.end = Math.round(f._camS.thumb - f._camS.lead);
      return q;
    }, kind);
    await b.ctx.close();
    out.push(Object.assign(r, { errs: b.errs.length }));
  }
  ok('the camera waits for the call: on an even 250 px a second and on a thumb\'s pass into the office, no card of the call is above 0.05 while the phone is outside the picture or the camera has set off for the tailgate; it waited, never passed the thumb, and reached it in the office (393x852)',
    out.filter((q) => q.kind !== 'rests').every((q) => q.bad === 0 && q.passed === 0 && q.end === 0 && q.errs === 0) && out.filter((q) => q.kind !== 'rests').some((q) => q.waited > 0), JSON.stringify(out.filter((q) => q.kind !== 'rests').map((q) => ({ kind: q.kind, frames: q.frames, bad: q.bad, passed: q.passed, waited: q.waited, end: q.end }))));
  ok('the push on the beat: the picture leans in when Mia picks up and again when the job is booked, 1.25% each, never over 3% in all (393x852, a sweep and a thumb\'s pass)',
    out.filter((q) => q.kind !== 'rests').every((q) => q.beat >= 0.024 && q.beat <= 0.03), JSON.stringify(out.filter((q) => q.kind !== 'rests').map((q) => ({ kind: q.kind, beat: +q.beat.toFixed(4) }))));
  ok('the man on the roof stays clear of the page\'s card: wherever his head is in the picture through the call and into the office, it is at least 10 px under the card above it (393x852, a sweep, a thumb\'s pass, and 9.5 s at the rest of each of the call\'s moments: the moment, then a whole round of his work)',
    out.every((q) => q.headSeen > 30 && q.headMin >= 10 && q.errs === 0), JSON.stringify(out.map((q) => ({ kind: q.kind, seen: q.headSeen, min: q.headMin }))));
}
// ---- the phone on the dash as an object (a part of its own: `phone`): its screen's three states come in order, each
// long enough to be seen, at reading pace (resting 3 s past each of the call's marks) and on a thumb's pass; at the
// put-away its short flash as the job goes into it, then dim with the job in it, dark once the job has left along the
// truck (on the thumb's pass, which goes on past the camera leaving the cab); and its
// light lies on the cab's glass only: every pixel of the light the film laid on, taken back to the truck's units, is
// inside the side window (to within one of the light's own pixels)
async function phoneObject(browser, url, ok) {
  const open = opener(browser, url);
  const out = [];
  for (const kind of ['rest', 'thumb']) {
    const b = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
    const r = await b.page.evaluate(async (kind) => {
      const f = window.__inspyxFilm, { frame } = window.__t, seq = [], q = { kind, outside: 0, lit: 0, checked: 0 };
      const look = () => {
        const n = f._phoneNow, st = n ? n.state : 'none';
        if (!seq.length || seq[seq.length - 1][0] !== st) seq.push([st, 0]);
        seq[seq.length - 1][1]++;
        const g = f._phoneGlow;
        if (g && g.a > 0.05 && q.checked < 3 && st !== 'off') {
          q.checked++;
          const c = g.bmp, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, P = f._cabGlass, u = g.w / c.width;
          const inside = (x, y) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) s = !s; return s; };
          const near = (x, y) => { for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ax = P[j][0], ay = P[j][1], bx = P[i][0], by = P[i][1], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); if (Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) <= u) return true; } return false; };
          for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
            if (d[(j * c.width + i) * 4 + 3] <= 2) continue;
            q.lit++;
            const x = g.x + (i + 0.5) * u, y = g.y + (j + 0.5) * u;
            if (!inside(x, y) && !near(x, y)) q.outside++;
          }
        }
      };
      const run = async (n, y) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; if (y != null) window.scrollTo(0, Math.round(y(i))); await frame(); look(); } };
      const m = [0, 1, 2, 3].map((k) => f.callMoment(k) - 60), y0 = m[0] - 120;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle(); await run(20);
      if (kind === 'rest') { for (const k of [0, 1, 2, 3]) { const a = k ? m[k - 1] + 12 : y0, bb = m[k] + 12; await run(30, (i) => a + (bb - a) * (i + 1) / 30); await run(180); } }
      else { let y = y0; const end = m[3] + 200; while (y < end) { const to = Math.min(end, y + 250); await run(30, (i) => { const t = (i + 1) / 30; return y + (to - y) * t * t * (3 - 2 * t); }); await run(90); y = to; } }
      q.seq = seq.map((x) => x.join(':')).join(' ');
      return q;
    }, kind);
    await b.ctx.close();
    out.push(Object.assign(r, { errs: b.errs.length }));
  }
  // (the states as they come: dark, ringing, steady, dim, the flash, dim, dark again; how many frames of 1/60 s each
  // lasts, in order)
  const order = (q) => q.seq.split(' ').map((x) => x.split(':')).filter((x) => x[0] !== 'none');
  const good = (q) => { const o = order(q), names = o.map((x) => x[0]).join(' '), n = o.map((x) => +x[1]); return (q.kind === 'thumb' ? /^off ringing answered booked took booked off$/ : /^off ringing answered booked took booked$/).test(names) && n[1] >= 60 && n[2] >= 39 && n[3] >= 39 && n[4] >= 6 && n[4] <= 24 && n[5] >= 6; };
  ok('the phone on the dash has three states, in order, each seen: ringing (at least 1 s, in step with the ring), steady while Mia talks and dim once the job is booked (each at least 0.65 s), dark before; at the put-away a short flash as the job goes in (0.1 to 0.4 s), dim again, dark once the job has left along the truck; at rest past each mark and on a thumb\'s pass (393x852)',
    out.every((q) => good(q) && q.errs === 0), JSON.stringify(out.map((q) => ({ kind: q.kind, seq: q.seq }))));
  ok('the phone\'s light lies on the cab\'s glass only: no pixel of it outside the side window (393x852)',
    out.every((q) => q.checked > 0 && q.lit > 100 && q.outside === 0), JSON.stringify(out.map((q) => ({ kind: q.kind, checked: q.checked, lit: q.lit, outside: q.outside }))));
}
// ---- the job leaves the call (a part of its own: `capsule`): at the put-away, on a 393x852 and a 320x568 phone, the
// result narrows to a capsule that shows the booked time, the very string of the page's data-booked, and nothing else
// (its disc, its note and its tick gone; the time inside the capsule's body, at its own size), then slides down its
// string into the phone: its last frame seen ends where the phone is (within 12 px), and no frame shows it once it is in
async function capsuleLeaves(browser, url, ok) {
  const open = opener(browser, url);
  const out = [];
  for (const vp of [{ width: 393, height: 852 }, { width: 320, height: 568 }]) {
    const b = await open(STEPPED, undefined, { viewport: vp });
    const r = await b.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, q = { capFrames: 0, bad: [], lastGap: null, after: 0, gone: false, narrow: 1 };
      const want = document.querySelector('[data-call]').getAttribute('data-booked');
      const c = f._cards.cards['call.booked'], op = (e) => +(e.style.opacity === '' ? 1 : e.style.opacity);
      const look = () => {
        const st = f._cards.now['call.booked'], cc = f._cCue, on = !!st && st.op > 0.004 && c.on;
        if (on && st.cap >= 0.98 && st.op > 0.5) {
          q.capFrames++;
          const face = c.face.getBoundingClientRect(), t = c.txt.querySelector('.fc-title'), tr = t.getBoundingClientRect(), full = c.el.getBoundingClientRect();
          q.narrow = Math.min(q.narrow, face.width / Math.max(1, full.width));
          const shown = [['note', op(c.nt)], ['disc', op(c.sg)], ['tick', op(c.tick)]].filter((x) => x[1] > 0.02).map((x) => x[0]);
          const text = t.textContent, inside = tr.left >= face.left - 1 && tr.right <= face.right + 1 && tr.top >= face.top - 1 && tr.bottom <= face.bottom + 1;
          const size = +getComputedStyle(t).fontSize.replace('px', '') * (tr.height / t.offsetHeight);
          if (text !== want || shown.length || !inside || Math.abs(size - 15.5 * st.cs * st.k) > 1) q.bad.push({ text, shown, inside, size: +size.toFixed(1) });
        }
        if (on && cc && cc.cap > 0) { const s = (f._callStrings.find((x) => x[0] === 'call.booked') || []), p = f._phoneAt; if (s.length && p) q.lastGap = Math.round(Math.hypot(s[1] - p[0], s[2] - (p[1] - 6 * (f._sB || 1)))); }
        if (cc && cc.cap >= 0.86 && isFinite(cc.cap)) { q.gone = true; if (on) q.after++; }
      };
      const run = async (n, y) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; if (y != null) window.scrollTo(0, Math.round(y(i))); await frame(); look(); } };
      const m = [0, 1, 2, 3].map((k) => f.callMoment(k) - 60);
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, m[2] + 12); await frame(); f.settle(); await run(260);
      await run(30, (i) => m[2] + 12 + (m[3] - m[2]) * (i + 1) / 30); await run(150);
      q.bad = q.bad.slice(0, 3); q.narrow = +q.narrow.toFixed(2);
      return q;
    });
    await b.ctx.close();
    out.push(Object.assign(r, { vp: vp.width + 'x' + vp.height, errs: b.errs.length }));
  }
  ok('the job leaves the call: the result narrows to a capsule showing the booked time\'s own string (data-booked) and nothing else, at its own size, then goes down its string into the phone and is not seen once in (393x852, 320x568)',
    out.every((q) => q.capFrames >= 10 && q.bad.length === 0 && q.narrow < 0.85 && q.lastGap != null && q.lastGap <= 12 && q.gone && q.after === 0 && q.errs === 0), JSON.stringify(out));
}
async function callWait(browser, url, ok) {
  const open = opener(browser, url);
  // (8) the office's page card waits for the film: on a steady 250 px a second from just before the call's first mark
  //     into the office scene (393 x 852, the view timelines and the script's fade, the film's clock and the page's
  //     clocked animations stepped together at 60 frames a second), at no frame are the office's card and a card of
  //     the call both above 0.05; and it comes in all the same, softly, above 0.9 at rest, no step over a fifth
  const waits = [];
  for (const path of ['view timelines', 'script']) {
    const b = await open(path === 'script' ? NO_VIEW_TIMELINES : STEPPED, path === 'script' ? true : undefined, { viewport: { width: 393, height: 852 } });
    const r = await b.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, born = new WeakMap(), card = document.querySelector('[data-scene="2"] [data-card]');
      const s2 = f._scn.find((x) => x.n === 2), to = Math.round(s2.top - f._V + 600);
      let callOp = 0;
      const put = f._cards.put, d = f._draw;
      f._cards.put = function (st) { if (/^call\./.test(st.key)) callOp = Math.max(callOp, st.op || 0); return put.apply(this, arguments); };
      f._draw = function () { callOp = 0; return d.apply(this, arguments); };
      const tick = async (y) => {
        const was = window.__clk; window.__clk += 1000 / 60; window.scrollTo(0, Math.round(y)); await frame();
        for (const an of document.getAnimations()) { if (an.timeline && !(an.timeline instanceof DocumentTimeline)) continue; if (!born.has(an)) born.set(an, was); an.pause(); an.currentTime = window.__clk - born.get(an); }
        return { op: parseFloat(getComputedStyle(card).opacity), call: callOp };
      };
      const y0 = f.callMoment(0) - 120;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle(); for (let i = 0; i < 30; i++) await tick(y0);
      const log = [];
      const n = Math.round((to - y0) / 250 * 60);
      for (let k = 1; k <= n; k++) log.push(await tick(y0 + (to - y0) * k / n));
      for (let k = 0; k < 300; k++) log.push(await tick(to));
      let both = 0, step = 0, first = -1;
      for (let i = 0; i < log.length; i++) {
        if (log[i].op > 0.05 && log[i].call > 0.05) both++;
        if (first < 0 && log[i].op > 0.05) first = i;
        if (i) step = Math.max(step, Math.abs(log[i].op - log[i - 1].op));
      }
      return { both, first, step: +step.toFixed(3), end: +log[log.length - 1].op.toFixed(3), lastCall: log.reduce((a, L, i) => (L.call > 0.05 ? i : a), -1) };
    });
    await b.ctx.close();
    waits.push(Object.assign({ path, errs: b.errs.length }, r));
  }
  ok('the office\'s card waits for the film: on a steady 250 px a second through Mia\'s call into the office it is never seen with one of the call\'s cards, and comes in all the same, softly, above 0.9 at rest with no step over a fifth (393x852, the view timelines and the script\'s fade)',
    waits.every((x) => x.both === 0 && x.lastCall > 0 && x.first > x.lastCall && x.end > 0.9 && x.step < 0.2 && x.errs === 0), JSON.stringify(waits));
}

// ---- the job's ride along the truck (a part of its own: `ride`), 393 x 852:
// (1) above the put-away there is no line and no bead: at every frame of an even pass from the booking down to the
//     put-away's mark, and resting just above it, until the put-away is reached nothing of the ride is drawn;
// (2) the bead never goes back while the scroll goes forward: on a thumb's pass (250 px in half a second, 1.5 s
//     still) and an even 250 px a second from the booking into the office, its place along the line only grows, it
//     leaves the phone and arrives at the tablet;
// (3) with the clock held a place of the ride is one picture and one bead's place, reached from above or from below
//     (four places between the camera leaving the cab and arriving at the tailgate; each drawn once first);
// (4) never in the attic or on the report: from the Spex scene's start to the end of the report scene, at rest every
//     80 px, wherever the picture is the attic's (the attic drawn alone, or the vent's boards close up) or the report's,
//     or he has taken the phone, nothing of the ride is drawn, and where the attic or the report is the picture, none
//     of the tablet's light (and the ride is drawn in the office, so the look is not empty);
// (5) the bead waits in the phone while the camera has not left the cab (the put-away still playing), even with the
//     scroll past the camera's start;
// (6) with motion off there are only stills: none of it above the put-away, and below it the line lit to the tablet
//     with no bead;
// (7) on every phone size the checks run at, the bead's leaving (three rests just after it leaves the phone: it is
//     off the phone by the last, on the screen) and its arriving (two rests before the tablet) are clear of every
//     page card that can be seen (each card's box and opacity read from the page, as probe-mark.js measures it), and
//     so is the bead wherever a jump lands along the ride (where the picture is a rest's: the office's card rises with
//     the page and sweeps over the truck on most phones, so a bead that left before it would be under it there). The
//     first two leaving rests may find the bead at the screen's left edge, not on it: where the card passes over the
//     truck only after the phone has left the screen, the bead leaves there (the film's _rideStart);
// (8) the same at every height of the page's text cards: Android sets the page in another font than this Mac, so
//     its cards have other heights and the office's card's top edge stands elsewhere against the truck. A style put
//     into the page makes the cards' text larger and smaller in half-pixel steps, until the office's card's top
//     edge, at rest a little way into the ride (0.06 of it), has crossed the band from 20 px above the truck's
//     beltline to 20 px below it; at every step in that band, wherever the bead is seen leaving the phone (the three
//     rests of (7)), it stands clear of every page card that can be seen.
// (the cards' text sizes of (8) for each screen, in px, half a pixel apart: the page's own is 16)
const RIDE_SAY = { '360x640': [10.5, 17.5], '375x667': [13.5, 20] };
async function jobRide(browser, url, ok) {
  const open = opener(browser, url);
  const out = [];
  // (and an even pass on a short phone, where the camera's path would take the bead back near the tablet)
  for (const [kind, w, h] of [['thumb', 393, 852], ['sweep', 393, 852], ['sweep', 360, 640]]) {
    const b = await open(STEPPED, undefined, { viewport: { width: w, height: h } });
    const r = await b.page.evaluate(async (kind) => {
      const f = window.__inspyxFilm, { frame } = window.__t, AW = 3, q = { kind, above: 0, aboveSeen: 0, back: 0, beads: 0, maxU: 0, first: null, last: null, seen: 0, early: 0, waited: 0 };
      let lx = -1, ly = -1;
      const look = () => {
        const cc = f._cCue, rd = f._rideNow, y = window.scrollY;
        if (!cc || cc.x[AW] == null) { q.aboveSeen++; if (rd) q.above++; }
        if (cc && cc.x[AW] != null && f._camS.lead <= f._ckAt.go) { q.waited++; if (rd && rd.x > 106 + 1e-6) q.early++; }
        if (rd) {
          q.seen++; q.maxU = Math.max(q.maxU, rd.u);
          if (y >= ly && rd.x < lx - 1e-6) q.back++;
          if (rd.bead) { q.beads++; if (q.first == null) q.first = +rd.x.toFixed(1); q.last = +rd.x.toFixed(1); }
          lx = rd.x;
        } else if (y >= ly && lx > 0) q.back++;
        ly = y;
      };
      const tick = async (y) => { window.__clk += 1000 / 60; if (y != null) window.scrollTo(0, Math.round(y)); await frame(); look(); };
      const y0 = f.callMoment(2) - 60 + 12, m3 = f.callMoment(3) - 60, y1 = f._ckAt.office + 120;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
      for (let i = 0; i < 260; i++) await tick();
      // rest just above the put-away's mark
      for (let i = 1; i <= 30; i++) await tick(y0 + (m3 - 20 - y0) * i / 30);
      for (let i = 0; i < 120; i++) await tick();
      if (kind === 'sweep') { const a = m3 - 20, n = Math.round((y1 - a) / 250 * 60); for (let k = 1; k <= n; k++) await tick(a + (y1 - a) * k / n); }
      else { let y = m3 - 20; while (y < y1) { const to = Math.min(y1, y + 250); for (let k = 1; k <= 30; k++) { const t = k / 30; await tick(y + (to - y) * t * t * (3 - 2 * t)); } for (let k = 0; k < 90; k++) await tick(to); y = to; } }
      for (let k = 0; k < 240; k++) await tick(y1);
      return q;
    }, kind);
    await b.ctx.close();
    out.push(Object.assign(r, { errs: b.errs.length }));
  }
  ok('the job\'s ride: above the put-away there is no line and no bead (an even pass down to the mark and a rest just above it; 393x852, 360x640)',
    out.every((q) => q.aboveSeen > 300 && q.above === 0 && q.errs === 0), JSON.stringify(out.map((q) => ({ kind: q.kind, aboveSeen: q.aboveSeen, above: q.above }))));
  ok('the job\'s ride: the bead never goes back while the scroll goes forward, leaves from the phone and arrives at the tablet (a thumb\'s pass and an even 250 px a second, 393x852; an even 250 px a second, 360x640)',
    out.every((q) => q.back === 0 && q.beads > 20 && q.first != null && q.first < 112 && q.last > 300 && q.maxU >= 1 && q.errs === 0), JSON.stringify(out.map((q) => ({ kind: q.kind, back: q.back, beads: q.beads, first: q.first, last: q.last, maxU: q.maxU }))));
  ok('the job\'s ride: the bead waits in the phone while the camera has not left the cab, the scroll past it or not (393x852, 360x640)',
    out.every((q) => q.waited > 0 && q.early === 0), JSON.stringify(out.map((q) => ({ kind: q.kind, waited: q.waited, early: q.early }))));
  const a = await open(HELD, undefined, { viewport: { width: 393, height: 852 } });
  const both = await a.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame, picture } = window.__t, A = f._ckAt, res = [];
    for (const u of [0.15, 0.4, 0.65, 0.9]) {
      const y = Math.round(A.go + u * (A.office - A.go));
      window.scrollTo(0, y); await frame(); await frame();
      window.scrollTo(0, y - 400); await frame(); window.scrollTo(0, y); await frame(); await frame();
      const down = picture(), dx = f._rideNow ? +f._rideNow.x.toFixed(3) : null;
      window.scrollTo(0, y + 400); await frame(); window.scrollTo(0, y); await frame(); await frame();
      const ux = f._rideNow ? +f._rideNow.x.toFixed(3) : null;
      res.push({ y, x: dx, same: picture() === down && dx != null && dx === ux });
    }
    return res;
  });
  await a.ctx.close();
  ok('the job\'s ride with the clock held: four places along the truck are each one picture and one place of the bead, reached from above or from below (393x852)',
    both.every((q) => q.same) && a.errs.length === 0, JSON.stringify(both));
  const c = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
  const late = await c.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, q = { office: 0, places: 0, drawn: [], tab: [] };
    const step = async () => { window.__clk += 1000 / 60; await frame(); };
    const sc = (n) => f._scn.find((x) => x.n === n), s3 = sc(3), s4 = sc(4), end = Math.round(s4.top - f._V + s4.h);
    window.scrollTo(0, f.deskMoment(0)); for (let i = 0; i < 120; i++) await step();
    if (f._rideNow && f._rideNow.u >= 1) q.office = 1;
    for (let y = Math.round(s3.top - f._V); y <= end; y += 80) {
      window.scrollTo(0, y); for (let i = 0; i < 40; i++) await step();
      const vn = f._ventNow, attic = (f._cutNow && f._cutNow.scene === 'attic') || (vn && (vn.whole || vn.close));
      if (!attic && !f._phoneTaken && y < s4.top - f._V) continue;
      q.places++;
      if (f._rideNow && f._rideNow.at) q.drawn.push(y);
      if ((attic || y >= s4.top - f._V) && f._tabNow && f._tabNow.light > 0) q.tab.push(y);
    }
    return q;
  });
  await c.ctx.close();
  ok('the job\'s ride is never drawn in the attic or on the report: from the Spex scene to the report\'s end, at rest every 80 px, wherever the attic or the report is the picture or he has the phone, no line and no bead, and where the attic or the report is the picture none of the tablet\'s light (and the line lit to the tablet in the office; 393x852)',
    late.office === 1 && late.places > 20 && late.drawn.length === 0 && late.tab.length === 0 && c.errs.length === 0, JSON.stringify(late));
  const d = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' });
  const still = await d.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, r = {};
    const at = async (y) => { window.scrollTo(0, Math.round(y)); for (let i = 0; i < 20; i++) { window.__clk += 1000 / 60; await frame(); } const q = f._rideNow; return q ? { u: q.u, x: q.x, bead: q.bead } : null; };
    // (motion off, the call's last still holds until the office's first moment, where the put-away's still is shown)
    r.call2 = await at(f.callMoment(2)); r.mark = await at(f.callMoment(3) - 60 - 20); r.held = await at(f.callMoment(3));
    r.away = await at(f.deskMoment(0)); r.office = await at(f.deskMoment(2));
    return r;
  });
  await d.ctx.close();
  ok('the job\'s ride with motion off: none of it above the put-away; below it the line lit to the tablet, no bead (393x852)',
    still.call2 === null && still.mark === null && still.held === null && [still.away, still.office].every((q) => q && q.u >= 1 && q.x >= 316 && !q.bead) && d.errs.length === 0, JSON.stringify(still));
  const free = [];
  for (const [w, h] of [[320, 568], [360, 640], [360, 780], [375, 667], [393, 852], [412, 915], [430, 932]]) {
    const e = await open(STEPPED, undefined, { viewport: { width: w, height: h } });
    const r = await e.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, A = f._ckAt, q0 = f._rideStart(64), res = [];
      const step = async () => { window.__clk += 1000 / 60; await frame(); };
      window.scrollTo(0, f.callMoment(2)); for (let i = 0; i < 300; i++) await step();
      const wait = q0 > 0.25 ? [['wait', q0 - 0.2], ['wait', q0 - 0.08]] : [];
      for (const [k, u] of wait.concat([['leave', q0 + 0.01], ['leave', q0 + 0.03], ['left', q0 + 0.06], ['arrive', 0.95], ['arrive', 0.98]])) {
        const y = Math.round(A.go + Math.min(1, u) * (A.office - A.go));
        for (let i = 1; i <= 20; i++) { window.scrollTo(0, Math.round(window.scrollY + (y - window.scrollY) * i / 20)); await step(); }
        let n = 0; for (let i = 0; i < 600 && n < 20; i++) { await step(); n = f._moving ? 0 : n + 1; }
        const rd = f._rideNow;
        if (!rd || !rd.at || !rd.bead) { res.push({ k, u: +u.toFixed(3), none: 1 }); continue; }
        const p = rd.at, over = [];
        for (const c of document.querySelectorAll('[data-scene] [data-card], .fc')) {
          if (+getComputedStyle(c).opacity <= 0.05) continue;
          const rc = c.getBoundingClientRect(); if (rc.width < 2) continue;
          if (p[0] > rc.left - 6 && p[0] < rc.right + 6 && p[1] > rc.top - 6 && p[1] < rc.bottom + 6) over.push(Math.round(rc.top) + '..' + Math.round(rc.bottom));
        }
        const on = p[0] > 8 && p[0] < innerWidth - 8 && p[1] > 8 && p[1] < innerHeight - 8;
        res.push({ k, u: +u.toFixed(3), at: p.map(Math.round), x: +rd.x.toFixed(1), on, over: over.join('/') });
      }
      // (the jumps: from a screen above, so the film takes the place as a rest's, then still)
      for (const u of [0.2, 0.35, 0.5, 0.65, 0.8]) {
        const y = Math.round(A.go + u * (A.office - A.go));
        window.scrollTo(0, y - innerHeight); for (let i = 0; i < 30; i++) await step();
        window.scrollTo(0, y); for (let i = 0; i < 40; i++) await step();
        const rd = f._rideNow;
        if (!rd || !rd.at || !rd.bead) { res.push({ k: 'jump', u, none: 1 }); continue; }
        const p = rd.at, over = [];
        for (const c of document.querySelectorAll('[data-scene] [data-card], .fc')) {
          if (+getComputedStyle(c).opacity <= 0.05) continue;
          const rc = c.getBoundingClientRect(); if (rc.width < 2) continue;
          if (p[0] > rc.left - 6 && p[0] < rc.right + 6 && p[1] > rc.top - 6 && p[1] < rc.bottom + 6) over.push(Math.round(rc.top) + '..' + Math.round(rc.bottom));
        }
        res.push({ k: 'jump', u, at: p.map(Math.round), x: +rd.x.toFixed(1), on: p[0] > 8 && p[0] < innerWidth - 8 && p[1] > 8 && p[1] < innerHeight - 8, over: over.join('/') });
      }
      return { q0, res };
    });
    await e.ctx.close();
    free.push({ size: w + 'x' + h, q0: r.q0, errs: e.errs.length, res: r.res });
  }
  ok('the job\'s ride on every phone size: at rest the bead never stands on a page card that can be seen: it leaves the phone (off it, on the screen, by the last of three rests; at the screen\'s left edge where the office\'s card passes over the truck only after the phone has left the screen), stands clear wherever a jump lands along the ride, and is seen arriving at the tablet on the screen; while a card still covers the way it waits in the phone (320x568 to 430x932, and Android\'s 360x780 and 412x915)',
    free.every((s) => s.errs === 0 && s.res.every((q) => (q.k === 'wait' ? q.none || q.x <= 106.5 || (q.on && !q.over) : q.k === 'jump' ? q.none || q.x <= 106.5 || !q.over : q.k === 'leave' ? !q.none && !q.over && (q.on || q.at[0] <= 8) : !q.none && q.on && !q.over)) && s.res.find((q) => q.k === 'left').x > 112), JSON.stringify(free.map((s) => ({ size: s.size, q0: s.q0, res: s.res.map((q) => q.none ? q.k + ':none' : q.k + ':' + q.at.join(',') + (q.k === 'left' ? '/x' + q.x : '') + (q.on ? '' : ' OFF') + (q.over ? ' OVER ' + q.over : '')).join(' ') }))));
  const tall = [];
  for (const [w, h] of [[360, 640], [375, 667]]) {
    const e = await open(STEPPED, undefined, { viewport: { width: w, height: h } });
    const r = await e.page.evaluate(async (sizes) => {
      const f = window.__inspyxFilm, { frame } = window.__t, rows = [], card = document.querySelector('.scene[data-scene="2"] > .card');
      const step = async () => { window.__clk += 1000 / 60; await frame(); };
      const rest = async (y) => {
        for (let i = 1; i <= 20; i++) { window.scrollTo(0, Math.round(window.scrollY + (y - window.scrollY) * i / 20)); await step(); }
        let n = 0; for (let i = 0; i < 240 && n < 20; i++) { await step(); n = f._moving ? 0 : n + 1; }
      };
      const css = document.createElement('style'); document.head.appendChild(css);
      for (let a = sizes[0]; a <= sizes[1]; a += 0.5) {
        css.textContent = '.card .say{font-size:' + a + 'px !important}';
        window.scrollTo(0, f.callMoment(2)); for (let i = 0; i < 60; i++) await step();
        const A = f._ckAt, G = f._G, at = (u) => Math.round(A.go + Math.min(1, u) * (A.office - A.go));
        await rest(at(0.06));
        const row = { a, d: Math.round(card.getBoundingClientRect().top - f._pt(G.k, G.xF + 150, G.yG - 58.5)[1]), q0: f._rideStart(64), seen: 0, bad: [] };
        rows.push(row);
        if (Math.abs(row.d) > 24) continue;
        window.scrollTo(0, f.callMoment(2)); for (let i = 0; i < 60; i++) await step();
        for (const u of [row.q0 + 0.01, row.q0 + 0.03, row.q0 + 0.06]) {
          await rest(at(u));
          const rd = f._rideNow, p = rd && rd.bead && rd.x > 106.5 ? rd.at : null;
          if (!p || !(p[0] > 8 && p[0] < innerWidth - 8 && p[1] > 8 && p[1] < innerHeight - 8)) continue;
          row.seen++;
          const over = [];
          for (const c of document.querySelectorAll('[data-scene] [data-card], .fc')) {
            if (+getComputedStyle(c).opacity <= 0.05) continue;
            const rc = c.getBoundingClientRect(); if (rc.width < 2) continue;
            if (p[0] > rc.left - 6 && p[0] < rc.right + 6 && p[1] > rc.top - 6 && p[1] < rc.bottom + 6) over.push(Math.round(rc.top) + '..' + Math.round(rc.bottom));
          }
          if (over.length) row.bad.push(u.toFixed(3) + ':' + p.map(Math.round).join(',') + ' OVER ' + over.join('/'));
        }
      }
      return rows;
    }, RIDE_SAY[w + 'x' + h]);
    await e.ctx.close();
    tall.push({ size: w + 'x' + h, errs: e.errs.length, rows: r });
  }
  ok('the job\'s ride at every height of the page\'s text cards (their text made larger and smaller by a style put into the page, as another font sets them): wherever the bead is seen leaving the phone it stands clear of every page card that can be seen, at every height that puts the office\'s card\'s top edge within 20 px of the truck\'s beltline, a band the steps cross (360x640, 375x667)',
    tall.every((s) => { const inb = s.rows.filter((q) => Math.abs(q.d) <= 24); return s.errs === 0 && s.rows.some((q) => q.d <= -20) && s.rows.some((q) => q.d >= 20) && inb.length >= 4 && inb.every((q) => q.bad.length === 0) && inb.some((q) => q.seen > 0); }),
    JSON.stringify(tall.map((s) => ({ size: s.size, errs: s.errs, rows: s.rows.map((q) => q.a + 'px d' + q.d + ' q0 ' + q.q0.toFixed(3) + (Math.abs(q.d) <= 24 ? ' seen' + q.seen + (q.bad.length ? ' BAD ' + q.bad.join(' ; ') : '') : '')).join(' | ') }))));
}

// ---- the job's ride on a steady scroll (a part of its own: `ridepace`): from the call's third moment to the
//      office's first at three steady paces a scroll takes and a flick does not (140, 280 and 560 px a second; the
//      fly-past starts at six screens a second), on every phone size of the ride's checks and Android's 360x780 and
//      412x915, stepped clock at 60 frames a second, then a rest in the office. The camera waits while the put-away
//      plays and the page's cards do not, so the page is not where a rest would have it. In every frame in which the
//      bead is drawn it stands on no page card that can be seen (its computed opacity above 0.05, its box grown by
//      6 px, read from the page); its first frame drawn is near the phone, its place along the hairline at most 112
//      (where the drop from the phone's foot meets the beltline: drawn there, it comes out of the phone, and is not
//      found already on its way along the truck); and it is seen arriving (a frame drawn at 300 or more, on the screen
//      and clear). Where that first frame is on the screen is shown, not asked: on most phones the office's card
//      sweeps over the truck's beltline during the ride, and by the time it has passed the phone stands at the
//      screen's left edge or past it, so the bead leaves there (the film's _rideStart).
async function ridePace(browser, url, ok) {
  const open = opener(browser, url);
  const rows = [];
  for (const [w, h] of [[320, 568], [360, 640], [360, 780], [375, 667], [393, 852], [412, 915], [430, 932]]) {
    for (const pace of [140, 280, 560]) {
      const e = await open(STEPPED, undefined, { viewport: { width: w, height: h } });
      const r = await e.page.evaluate(async (pace) => {
        const f = window.__inspyxFilm, { frame } = window.__t, q = { drawn: 0, bad: [], first: null, arrive: 0, maxU: 0 };
        const on = (p) => p[0] > 8 && p[0] < innerWidth - 8 && p[1] > 8 && p[1] < innerHeight - 8;
        const look = () => {
          const rd = f._rideNow;
          if (!rd) return;
          q.maxU = Math.max(q.maxU, rd.u);
          if (!rd.bead || !rd.at) return;
          q.drawn++;
          const p = rd.at, over = [];
          for (const c of document.querySelectorAll('[data-scene] [data-card], .fc')) {
            const op = +getComputedStyle(c).opacity; if (op <= 0.05) continue;
            const rc = c.getBoundingClientRect(); if (rc.width < 2) continue;
            if (p[0] > rc.left - 6 && p[0] < rc.right + 6 && p[1] > rc.top - 6 && p[1] < rc.bottom + 6) over.push(Math.round(rc.top) + '..' + Math.round(rc.bottom) + '@' + op.toFixed(2));
          }
          if (q.first == null) q.first = { x: +rd.x.toFixed(1), u: +rd.u.toFixed(3), y: Math.round(scrollY), at: p.map(Math.round), on: on(p) };
          if (over.length) q.bad.push('x' + rd.x.toFixed(0) + ' u' + rd.u.toFixed(2) + ' ' + p.map(Math.round).join(',') + ' OVER ' + over.join('/'));
          else if (rd.x >= 300 && on(p)) q.arrive++;
        };
        const tick = async (y) => { window.__clk += 1000 / 60; if (y != null) window.scrollTo(0, Math.round(y)); await frame(); look(); };
        const y0 = f.callMoment(2), y1 = f.deskMoment(0);
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
        for (let i = 0; i < 300; i++) await tick();
        const n = Math.round((y1 - y0) / pace * 60);
        for (let k = 1; k <= n; k++) await tick(y0 + (y1 - y0) * k / n);
        for (let k = 0; k < 240; k++) await tick(y1);
        return q;
      }, pace);
      await e.ctx.close();
      rows.push(Object.assign({ size: w + 'x' + h, pace, errs: e.errs.length }, r));
    }
  }
  ok('the job\'s ride on a steady scroll (140, 280 and 560 px a second, 320x568 to 430x932 and Android\'s 360x780 and 412x915): in every frame the bead is drawn it stands on no page card that can be seen, it is first drawn near the phone (at most 112 along the hairline), and it is seen arriving at the tablet',
    rows.every((q) => q.errs === 0 && q.drawn > 10 && q.bad.length === 0 && q.first && q.first.x <= 112 && q.arrive > 0 && q.maxU >= 1),
    JSON.stringify(rows.map((q) => q.size + '@' + q.pace + ': drawn ' + q.drawn + ' first ' + (q.first ? 'x' + q.first.x + ' u' + q.first.u + ' ' + q.first.at.join(',') + (q.first.on ? '' : ' OFF') : 'none') + ' arrive ' + q.arrive + (q.bad.length ? ' BAD ' + q.bad.length + ': ' + q.bad.slice(0, 3).join(' ; ') : ''))));
}

// ---- the job's way from the call to the office, in order (a part of its own: `order`): from the call's third moment
//      to the office's first, stepped clock at 60 frames a second, then a rest in the office, at 393x852 and 360x640.
//      Four steps, each its own: the capsule goes into the phone (the put-away's first 0.85 s, CALL_CAP), the bead
//      leaves the cab (drawn on its way, on the screen), the bead reaches the tablet and it flashes (from its arrival
//      until the big calendar opens, the tablet on the screen), the calendar opens with its line (the office's card
//      for it seen, on the screen).
// (1) at every pace below the fly-past (an even 250 px a second, a thumb's pass of 250 px drags in 0.5 s with rests
//     of 1.5 s, and steady 140, 560 and 1200 px a second): Mia's line is never on the tablet before the bead has
//     arrived, the big calendar never opens before the tablet has flashed, and the bead never leaves the phone before
//     the capsule is in it;
// (2) on the even sweep and the thumb's pass, each of the four steps is on the screen for 0.3 s or more.
async function jobOrder(browser, url, ok) {
  const open = opener(browser, url);
  const rows = [];
  for (const [w, h] of [[393, 852], [360, 640]]) {
    for (const kind of ['sweep', 'thumb', 140, 560, 1200]) {
      const e = await open(STEPPED, undefined, { viewport: { width: w, height: h } });
      const r = await e.page.evaluate(async (kind) => {
        const f = window.__inspyxFilm, { frame } = window.__t, ev = [], on = { cap: 0, ride: 0, tab: 0, cal: 0 };
        let capIn = false, left = false, arrived = false, flashed = false, opened = false;
        const scr = (r) => r && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
        const pin = (p) => p && p[0] > 0 && p[0] < innerWidth && p[1] > 0 && p[1] < innerHeight;
        const look = () => {
          const cc = f._cCue, rd = f._rideNow, tb = f._tabNow, G = f._G;
          const bk = f._cards.now['call.booked'], bc = f._cards.cards['call.booked'];
          if (cc && cc.cap >= 0.85) capIn = true;
          if (cc && cc.cap >= 0 && cc.cap < 0.85 && bk && bk.op > 0.05 && scr(bc.el.getBoundingClientRect())) on.cap++;
          const goes = !!(rd && rd.bead && rd.x > 106 + 1e-6);
          if (goes && !left) { left = true; if (!capIn) ev.push('the bead left before the capsule was in'); }
          if (goes && rd.u < 1 && pin(rd.at)) on.ride++;
          if (rd && rd.u >= 1) arrived = true;
          if (tb && tb.rows[0] > 0 && !arrived) ev.push('Mia\'s line on the tablet before the bead arrived');
          if (tb && tb.flash > 0) flashed = true;
          const cs = f._cards.now['desk.cal'], cel = f._cards.cards['desk.cal'], calOn = !!(cs && cs.op > 0.05);
          if (calOn && !opened) { opened = true; if (!flashed) ev.push('the calendar opened before the tablet flashed'); }
          const tp = G ? f._pt(G.k, G.xF + 322, G.yG - 66) : null;
          if (arrived && !opened && pin(tp)) on.tab++;
          if (calOn && cel && scr(cel.el.getBoundingClientRect())) on.cal++;
        };
        const tick = async (y) => { window.__clk += 1000 / 60; if (y != null) window.scrollTo(0, Math.round(y)); await frame(); look(); };
        const y0 = f.callMoment(2), y1 = f.deskMoment(0);
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
        for (let i = 0; i < 300; i++) await tick();
        on.cap = 0;
        if (kind === 'thumb') { let y = y0; while (y < y1) { const to = Math.min(y1, y + 250); for (let k = 1; k <= 30; k++) { const t = k / 30; await tick(y + (to - y) * t * t * (3 - 2 * t)); } for (let k = 0; k < 90; k++) await tick(to); y = to; } }
        else { const n = Math.round((y1 - y0) / (kind === 'sweep' ? 250 : kind) * 60); for (let k = 1; k <= n; k++) await tick(y0 + (y1 - y0) * k / n); }
        for (let k = 0; k < 300; k++) await tick(y1);
        const s = (v) => +(v / 60).toFixed(2);
        return { capIn, left, arrived, flashed, opened, on: { cap: s(on.cap), ride: s(on.ride), tab: s(on.tab), cal: s(on.cal) }, ev: [...new Set(ev)] };
      }, kind);
      await e.ctx.close();
      rows.push(Object.assign({ size: w + 'x' + h, kind, errs: e.errs.length }, r));
    }
  }
  ok('the job\'s way in order at every pace below the fly-past (an even 250 px a second, a thumb\'s pass, steady 140, 560 and 1200 px a second; 393x852, 360x640): the bead never leaves the phone before the capsule is in it, Mia\'s line is never on the tablet before the bead arrives, the big calendar never opens before the tablet flashes',
    rows.every((q) => q.errs === 0 && q.ev.length === 0 && q.capIn && q.left && q.arrived && q.flashed && q.opened),
    JSON.stringify(rows.map((q) => q.size + ' ' + q.kind + ': ' + (q.ev.length ? q.ev.join('; ') : 'in order') + (q.capIn && q.left && q.arrived && q.flashed && q.opened ? '' : ' MISSING'))));
  const eye = rows.filter((q) => q.kind === 'sweep' || q.kind === 'thumb');
  ok('the job\'s way in four steps each seen for 0.3 s or more on an even 250 px a second and on a thumb\'s pass (the capsule into the phone, the bead leaving the cab, the bead at the tablet as it flashes, the calendar opening with its line; 393x852, 360x640)',
    eye.every((q) => q.on.cap >= 0.3 && q.on.ride >= 0.3 && q.on.tab >= 0.3 && q.on.cal >= 0.3),
    JSON.stringify(eye.map((q) => q.size + ' ' + q.kind + ': capsule ' + q.on.cap + ' s, ride ' + q.on.ride + ' s, tablet ' + q.on.tab + ' s, calendar ' + q.on.cal + ' s')));
}

// ---- the tablet on the tailgate (a part of its own: `tablet`):
// (1) at every rest it holds as many lines as the big calendar, the same lines (none until the bead arrives, Mia's
//     from then): at rests along the ride and at each of the office's moments, reached from above and from below,
//     at the office's three layouts (wide, a phone, a short phone) and on the smallest phone; on a phone it is a
//     texture with no letters, on a wide screen the calendar's own words;
// (2) it flashes as the bead arrives, never shows Mia's line before, and flashes again on each request's cue (an
//     even 250 px a second from the ride's middle into the office, then each request at reading pace; 393x852);
// (3) with motion turned off: no line on it before the put-away, Mia's line once it is put away, nothing flashing
const TAB_INIT = () => {
  window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step' };
  window.__tabTexts = 0;
  const ft = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function () { const f = window.__inspyxFilm; if (f && f._inTab) window.__tabTexts++; return ft.apply(this, arguments); };
};
// ---- the calendar comes out of the tablet (CAL_OUT): its first frame is the tablet's own miniature, faint; it grows
//      with no jump, and no part of it below the screen's top edge ever stands outside the screen, so its edge never
//      lies across the tablet; the page's card stands where the film says; its first line slides up into it. At a
//      jump onto the moment it is simply there. (An even 250 px a second down to the first moment, stepped clock.)
async function calOut(browser, url, ok) {
  const open = opener(browser, url);
  const out = [];
  for (const [w, h, how] of [[393, 852, 'sweep'], [360, 640, 'sweep'], [1440, 900, 'sweep'], [393, 852, 'jump']]) {
    const mob = w < 900;
    const b = await open(STEPPED, undefined, { viewport: { width: w, height: h }, hasTouch: mob, isMobile: mob });
    const r = await b.page.evaluate(async (how) => {
      const f = window.__inspyxFilm, { frame } = window.__t, fr = [];
      const y0 = f.callMoment(3) + 40, y1 = f.deskMoment(0);
      window.scrollTo(0, y0); await frame(); f.settle();
      for (let i = 0; i < 200; i++) { window.__clk += 1000 / 60; await frame(); }
      for (let i = 0; i < 900 && fr.length < 150; i++) {
        window.__clk += 1000 / 60;
        window.scrollTo(0, Math.round(how === 'jump' ? y1 : Math.min(y1, window.scrollY + 250 / 60))); await frame();
        const o = f._deskNow && f._deskNow.out, c = f._cards.cards['desk.cal'];
        if (!o || !(o.op > 0.004)) continue;
        const L = c.el.parentNode.getBoundingClientRect(), B = c.el.getBoundingClientRect();
        fr.push({ grow: o.grow, e: o.e, op: o.op, up: o.up, tip: o.tip, q: o.q, scr: o.scr, bb: [B.left - L.left, B.top - L.top, B.right - L.left, B.bottom - L.top] });
      }
      return fr;
    }, how);
    await b.ctx.close();
    const d = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]);
    const inside = (p, s) => s.every((a, i) => { const c = s[(i + 1) % 4]; return (c[0] - a[0]) * (p[1] - a[1]) - (c[1] - a[1]) * (p[0] - a[0]) >= -1.5 * d(a, c); });
    // how far the card's outline lies over the tablet: points along its four edges above the tablet's own width (its
    // screen and 4 px of frame each side), outside the screen, below the line of the screen's top edge
    const over = (x) => { const s = x.scr, xs = s.map((p) => p[0]), lo = Math.min(...xs) - 4, hi = Math.max(...xs) + 4, [a, c] = s; let m = -99;
      for (let i = 0; i < 4; i++) for (let k = 0; k <= 40; k++) { const p0 = x.q[i], p1 = x.q[(i + 1) % 4], p = [p0[0] + (p1[0] - p0[0]) * k / 40, p0[1] + (p1[1] - p0[1]) * k / 40];
        if (p[0] < lo || p[0] > hi || inside(p, s)) continue; m = Math.max(m, p[1] - (a[1] + (c[1] - a[1]) * (p[0] - a[0]) / (c[0] - a[0]))); }
      return m; };
    const q = { size: w + 'x' + h, how, n: r.length, errs: b.errs.length };
    if (r.length) {
      const f0 = r[0], way = r.filter((x) => x.e < 1), cw = d(r[r.length - 1].q[0], r[r.length - 1].q[1]);
      q.first = { grow: f0.grow, op: +f0.op.toFixed(3), onScreen: +Math.max(...f0.q.map((p, i) => d(p, f0.scr[i]))).toFixed(2), tip: +f0.tip.toFixed(2) };
      q.way = way.length;
      q.step = +Math.max(0, ...r.slice(1).map((x, i) => Math.max(...x.q.map((p, k) => d(p, r[i].q[k]))))).toFixed(1); q.cw = Math.round(cw);
      q.opStep = +Math.max(0, ...r.slice(1).map((x, i) => x.op - r[i].op)).toFixed(3);
      q.opBack = r.slice(1).filter((x, i) => x.op < r[i].op - 1e-6).length;
      q.cut = +Math.max(-99, ...way.map(over)).toFixed(2); q.rest = +over(r[r.length - 1]).toFixed(2);
      q.dom = +Math.max(0, ...r.map((x) => { const xs = x.q.map((p) => p[0]), ys = x.q.map((p) => p[1]); return Math.max(Math.abs(Math.min(...xs) - x.bb[0]), Math.abs(Math.min(...ys) - x.bb[1]), Math.abs(Math.max(...xs) - x.bb[2]), Math.abs(Math.max(...ys) - x.bb[3])); })).toFixed(1);
      q.up = [+r[0].up.toFixed(2), +r[r.length - 1].up.toFixed(2)]; q.upBack = r.slice(1).filter((x, i) => x.up < r[i].up - 1e-6).length;
    }
    out.push(q);
  }
  const sw = out.filter((q) => q.how === 'sweep'), jp = out.filter((q) => q.how === 'jump');
  ok('the calendar comes out of the tablet: its first frame lies on the tablet\'s screen, faint, as the thread starts up (393x852, 360x640, 1440x900, an even 250 px a second)',
    sw.every((q) => q.n > 60 && q.errs === 0 && q.first.grow && q.first.onScreen <= 1 && q.first.op <= 0.2 && q.first.tip < 1 && q.way > 20), JSON.stringify(sw.map((q) => ({ size: q.size, n: q.n, first: q.first, way: q.way }))));
  ok('the calendar comes out of the tablet with no pop: no corner moves more than 6% of its width in a frame, and it only grows stronger (each frame at most 0.1)',
    sw.every((q) => q.n > 60 && q.step <= 0.06 * q.cw && q.opStep <= 0.1 && q.opBack === 0), JSON.stringify(sw.map((q) => ({ size: q.size, step: q.step, cw: q.cw, opStep: q.opStep, opBack: q.opBack }))));
  // (its place at rest is the office's, not this way's: where that lies over the tablet's top already, 360x640, the
  // way may not lie over it further)
  ok('the calendar on its way out of the tablet never lies across it: above the tablet, no part of its outline outside the screen lies below the screen\'s top edge (1.5 px, or no further than at its rest)',
    sw.every((q) => q.n > 60 && q.cut <= Math.max(1.5, q.rest + 0.5)), JSON.stringify(sw.map((q) => ({ size: q.size, way: q.cut, rest: q.rest }))));
  ok('the calendar\'s page card stands where the film draws it on its way out of the tablet (its box within 3 px)',
    sw.every((q) => q.n > 60 && q.dom <= 3), JSON.stringify(sw.map((q) => ({ size: q.size, dom: q.dom }))));
  ok('the calendar\'s first line slides up into it as it comes out of the tablet (from its foot to its place, never back)',
    sw.every((q) => q.n > 60 && q.up[0] === 0 && q.up[1] === 1 && q.upBack === 0), JSON.stringify(sw.map((q) => ({ size: q.size, up: q.up, upBack: q.upBack }))));
  ok('at a jump onto the office\'s first moment the calendar is simply there (393x852)',
    jp.every((q) => q.n > 10 && q.errs === 0 && !q.first.grow && q.first.op >= 0.9 && q.up[0] === 1), JSON.stringify(jp.map((q) => ({ n: q.n, first: q.first, up: q.up }))));
}

async function tablet(browser, url, ok) {
  const open = opener(browser, url);
  const all = [];
  for (const [w, h] of [[1440, 900], [393, 852], [375, 667], [320, 568]]) {
    const mob = w < 900;
    const b = await open(TAB_INIT, undefined, { viewport: { width: w, height: h }, hasTouch: mob, isMobile: mob });
    const r = await b.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, A = f._ckAt, out = [];
      const step = async () => { window.__clk += 1000 / 60; await frame(); };
      const rest = async () => { let n = 0; for (let i = 0; i < 900 && n < 20; i++) { await step(); n = f._moving ? 0 : n + 1; } };
      const go = async (y) => { const y0 = window.scrollY; for (let i = 1; i <= 20; i++) { window.scrollTo(0, Math.round(y0 + (y - y0) * i / 20)); await step(); } await rest(); };
      const places = [['ride', Math.round(A.go + 0.5 * (A.office - A.go))], ['m0', f.deskMoment(0)], ['m1', f.deskMoment(1)], ['m2', f.deskMoment(2)], ['m1 up', f.deskMoment(1)], ['m0 up', f.deskMoment(0)], ['ride up', Math.round(A.go + 0.5 * (A.office - A.go))]];
      window.scrollTo(0, f.callMoment(3)); await rest();
      for (const [name, y] of places) {
        // (the letters the tablet's drawing writes on the way to the rest and at it: a frame at rest is not drawn again)
        window.__tabTexts = 0; await go(y); await step();
        const t = f._tabNow, d = f._deskNow, office = name[0] === 'm';
        out.push({ name, drawn: !!(t && t.drawn), rows: t ? t.rows.map((v) => +v.toFixed(3)) : null, n: t ? t.n : -1,
          desk: office && d ? d.rows.map((v) => +v.toFixed(3)) : null, dn: office && d ? d.rows.filter((v) => v > 0.5).length : 0, tex: !!(t && t.tex), texts: window.__tabTexts });
      }
      return { wide: f._isWide, out };
    });
    await b.ctx.close();
    all.push({ size: w + 'x' + h, wide: r.wide, out: r.out, errs: b.errs.length });
  }
  ok('the tablet holds the big calendar\'s lines at every rest: none before the bead arrives, then the same lines as the calendar at each of the office\'s moments, from above and from below; on a phone a texture with no letters, on a wide screen the calendar\'s words (1440x900, 393x852, 375x667, 320x568)',
    all.every((x) => x.errs === 0 && x.out.every((q) => q.drawn && (q.name.startsWith('ride') ? q.n === 0 : q.desk && q.rows.every((v, i) => v === q.desk[i]) && q.n === q.dn && q.n >= 1)
      && (x.wide ? !q.tex && q.texts > 0 : q.tex && q.texts === 0))), JSON.stringify(all));
  const b = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
  const fl = await b.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, A = f._ckAt, q = { early: 0, arrFlash: -1, frames: 0, cue: [] };
    const tick = async (y) => { window.__clk += 1000 / 60; if (y != null) window.scrollTo(0, Math.round(y)); await frame(); };
    const a = Math.round(A.go + 0.5 * (A.office - A.go)), e = f.deskMoment(0);
    window.scrollTo(0, 0); await frame(); window.scrollTo(0, a); await frame(); f.settle();
    for (let i = 0; i < 120; i++) await tick();
    let was = false;
    const n = Math.round((e - a) / 250 * 60);
    for (let k = 1; k <= n + 120; k++) {
      await tick(a + (e - a) * Math.min(1, k / n));
      const t = f._tabNow, rd = f._rideNow; q.frames++;
      if (!t) continue;
      const arr = !!(rd && rd.u >= 1);
      if (t.rows[0] > 0 && !arr) q.early++;
      if (arr && !was && q.arrFlash < 0) q.arrFlash = +t.flash.toFixed(2);
      was = arr;
    }
    for (const k of [1, 2]) {
      const m = f.deskMoment(k) - 60;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, m - 30); await frame(); f.settle();
      // (the bead's arrival, after the jump, has flashed and gone before the request's moment is reached)
      for (let i = 0; i < 60; i++) await tick();
      window.scrollTo(0, m + 12);
      let mx = 0; for (let i = 0; i < 900; i++) { await tick(); if (f._tabNow) mx = Math.max(mx, f._tabNow.flash); }
      q.cue.push(+mx.toFixed(2));
    }
    return q;
  });
  await b.ctx.close();
  ok('the tablet flashes as the bead arrives and never shows Mia\'s line before it, and flashes again on each request\'s cue (an even 250 px a second into the office, each request at reading pace; 393x852)',
    fl.early === 0 && fl.arrFlash >= 0.9 && fl.cue.every((v) => v >= 0.3) && b.errs.length === 0, JSON.stringify(fl));
  const c = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' });
  const st = await c.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, out = [];
    for (const [name, y] of [['held', f.callMoment(3)], ['m0', f.deskMoment(0)], ['m2', f.deskMoment(2)]]) {
      window.scrollTo(0, y - 100); await frame();
      for (let v = y - 90; v <= y; v += 10) { window.scrollTo(0, v); window.__clk += 1000 / 60; await frame(); }
      for (let i = 0; i < 30; i++) { window.__clk += 1000 / 60; await frame(); }
      const t = f._tabNow, d = f._deskNow;
      out.push({ name, rows: t ? t.rows : null, flash: t ? t.flash : -1, desk: name !== 'held' && d ? d.rows : null });
    }
    return out;
  });
  await c.ctx.close();
  ok('the tablet with motion turned off: no line before the put-away, the calendar\'s lines once it is put away, never a flash (393x852)',
    st[0].rows && st[0].rows.every((v) => v === 0) && st.slice(1).every((q) => q.rows && q.desk && q.rows[0] === 1 && q.rows.every((v, i) => v === q.desk[i])) && st.every((q) => q.flash === 0) && c.errs.length === 0, JSON.stringify(st));
}

// ---- Spex Business's office (a part of its own: `desk`, and its pieces): three moments on the film's clock, each
// playing by itself once reached (the calendar; the email and its reply, booked; the form and its reply, booked, and
// the three doors), then the put-away as the next scene begins
const DESK_PUTS = () => {
  const f = window.__inspyxFilm, put = f._cards.put, d = f._draw;
  window.__sts = [];
  f._cards.put = function (st) { window.__sts.push(st); return put.apply(this, arguments); };
  f._draw = function () { window.__sts = []; return d.apply(this, arguments); };
  // which moment a card belongs to (the calendar to the first; the capsule to none: it flies into the calendar on purpose)
  window.__dmom = (key) => (key === 'desk.cal' ? 0 : key === 'desk.cap' ? -1 : Math.floor(+key.slice(8) / 2) + 1);
  window.__desks = () => window.__sts.filter((s) => /^desk\./.test(s.key));
  window.__run = async (n, each) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; await window.__t.frame(); if (each) each(i); } };
};
const D_RQ1 = '“Can you inspect 412 Palm Ave on Friday afternoon?”', D_RR1 = '“Friday at 2:00 PM is open. The inspection is $425.”';
const D_RQ2 = '“I need a pre-listing inspection early next week.”', D_RR2 = '“Monday at 10:00 AM is open. The inspection is $375.”';
const D_J1 = 'Tomorrow, 9:00 AM', D_J2 = D_J1 + ' | Friday, 2:00 PM', D_J3 = D_J2 + ' | Monday, 10:00 AM';
// the rest before the first moment, and of each moment (on a small phone the reply has taken its request's place)
const deskRests = (tight) => ['', D_J1, (tight ? D_RR1 : D_RQ1 + ' | ' + D_RR1) + ' | ' + D_J2, (tight ? D_RR2 : D_RQ2 + ' | ' + D_RR2) + ' | ' + D_J3];
async function deskScene(browser, url, ok) {
  await deskStage(browser, url, ok);
  await deskStills(browser, url, ok);
  await deskPace(browser, url, ok);
  await deskSweep(browser, url, ok);
  await deskEarly(browser, url, ok);
  await deskTight(browser, url, ok);
  await flickPast(browser, url, ok);
  await deskSmall(browser, url, ok);
}
// (1) to (4): each moment alone, the stage at the hand-overs, the way back, the order of request, reply and booking
async function deskStage(browser, url, ok) {
  const open = opener(browser, url);
  const a = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
  await a.page.evaluate(DESK_PUTS);
  const r = await a.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, run = window.__run, desks = window.__desks, mom = window.__dmom;
    const P = () => f._deskPlan(!f._deskRoomy), mark = (k) => f.deskMoment(k) - 60, M = () => f._chains.desk.m;
    const part = () => desks().filter((s) => s.op > 0.03 && s.op < 0.97).length;
    const partial = () => desks().some((s) => s.kind === 'say' && s.said != null && s.said < f._deskWords[+s.key.slice(8)].at.length);
    const state = () => JSON.stringify(desks().map((s) => [s.key, Math.round(s.op * 100)]));
    const out = {};
    // (1) each moment, stopped just past its mark: it begins (once the camera is at the tailgate), plays to its end by
    //     itself; 600 ms after its end nothing is part-way or on its way and every word is said; 6 s later the same
    //     cards stand (only what lives moves), and what the checks read named its rest from its first frame
    out.alone = [];
    for (let k = 0; k < 3; k++) {
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, mark(k) - 30); await frame(); f.settle(); await run(4);
      window.scrollTo(0, mark(k) + 12);
      let wait = 0;
      while (M()[k].s == null && wait < 120) { await run(1); wait++; }
      await run(1);
      const first = f._deskLive.join(' | ');
      await run(Math.round((P()[k].end + 0.6) * 60));
      const q = { k, wait, part: part(), moving: !!f._moving, said: !partial(), cards: desks().length, playing: f._deskNow.playing };
      const s0 = state(), l0 = f._deskLive.join(' | ');
      await run(360);
      q.same = state() === s0 && f._deskLive.join(' | ') === l0; q.atOnce = first === l0;
      out.alone.push(q);
    }
    // (2) the stage at every hand-over (down, back up, hurried by a thumb, the put-away hurried, a fly-past back up):
    //     two cards of different moments, both above 30%, never overlap by more than 4 px both ways; a card on its way
    //     out is never empty; never more than eight cards show in all, and never none once the office has begun
    const go = async (from, path) => {
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, from); await frame(); f.settle(); await run(30);
      const acc = { over: 0, worst: 0, empty: 0, most: 0, none: 0 };
      for (const [y, n] of path) {
        window.scrollTo(0, y);
        await run(n, () => {
          const L = desks().filter((s) => s.op > 0.3 && mom(s.key) >= 0).map((s) => ({ m: mom(s.key), x0: s.cx - s.w * s.k / 2, x1: s.cx + s.w * s.k / 2, y0: s.cy - s.h * s.k / 2, y1: s.cy + s.h * s.k / 2, empty: s.kind === 'say' && s.said === 0 && s.out }));
          acc.most = Math.max(acc.most, window.__sts.length);
          if (!desks().some((s) => s.op > 0.05) && f._deskNow && f._deskNow.top >= 0 && !f._deskNow.away) acc.none++;
          for (let i = 0; i < L.length; i++) {
            if (L[i].empty) acc.empty++;
            for (let j = i + 1; j < L.length; j++) {
              const p = L[i], q = L[j];
              if (p.m === q.m) continue;
              const ox = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), oy = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0);
              if (ox > 4 && oy > 4) { acc.over++; acc.worst = Math.max(acc.worst, Math.round(Math.min(ox, oy))); }
            }
          }
        });
      }
      return acc;
    };
    const m = [0, 1, 2, 3].map((k) => mark(k)), rest = (k) => m[k] + 60;
    out.stage = {
      down01: await go(rest(0), [[m[1] + 12, 600]]),
      down12: await go(rest(1), [[m[2] + 12, 800]]),
      down2away: await go(rest(2), [[m[3] + 12, 120]]),
      up10: await go(rest(1), [[m[1] - 40, 120]]),
      up21: await go(rest(2), [[m[2] - 40, 120]]),
      upAway: await go(m[3] + 200, [[m[3] - 60, 150]]),
      thumb: await go(m[0] - 40, [[m[0] + 12, 15], [m[0] + 12, 30], [m[1] + 12, 15], [m[1] + 12, 30], [m[2] + 12, 15], [m[2] + 12, 600]]),
      hurryAway: await go(m[2] - 40, [[m[2] + 12, 15], [m[2] + 12, 40], [m[3] + 12, 15], [m[3] + 12, 300]]),
      flickBack: await go(m[3] + 200, [[m[2], 1], [m[1], 1], [m[0], 1], [m[0] - 200, 120]])
    };
    // (3) scrolled back above each moment (and above the put-away): within half a second its cards are gone (or,
    //     above the put-away, back), and within 1.5 s nothing is on its way and the picture is the moment before at rest
    out.back = [];
    for (let k = 0; k < 4; k++) {
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, rest(k)); await frame(); f.settle(); await run(30);
      window.scrollTo(0, m[k] - 40); await run(30);
      const mine = desks().filter((s) => s.op > 0.03 && (k === 3 ? false : mom(s.key) === k)).map((s) => s.key);
      await run(60);
      // (above the put-away, past the scene's start, the street's camera creeps on toward the thumb while it waits at
      //  the tailgate for the cards that came back: that is its wait, not the office's)
      const S = f._camS, waits = !!S.up && S.lead < S.thumb - 0.5;
      out.back.push({ k, mine: mine.join(','), part: part(), moving: !!f._moving && !waits, waits, live: f._deskLive.join(' | '), top: f._deskNow ? f._deskNow.top : -1 });
    }
    // (4) at reading pace in each request's moment: the request comes first, then its reply, its words one whole word
    //     at a time (never two in one frame), all of them, then the booking (the calendar's new line), once the
    //     reply's last word is said; and the tablet rings as the request comes
    out.order = [];
    for (const k of [1, 2]) {
      f._deskRang = false;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, m[k] - 30); await frame(); f.settle(); await run(4);
      window.scrollTo(0, m[k] + 12);
      const kq = 'desk.pop' + (2 * k - 2), ka = 'desk.pop' + (2 * k - 1), nw = f._deskWords[2 * k - 1].at.length;
      const q = { k, req: -1, reply: -1, said: -1, booked: -1, seq: [], jump: 0 };
      await run(900, (i) => {
        const sq = desks().find((s) => s.key === kq), sa = desks().find((s) => s.key === ka);
        if (q.req < 0 && sq && sq.op > 0.03) q.req = i;
        if (q.reply < 0 && sa && sa.op > 0.03) q.reply = i;
        const v = sa && sa.op > 0.03 ? (sa.said == null ? nw : sa.said) : null;
        if (v != null) { if (q.seq.length && v > q.seq[q.seq.length - 1] + 1) q.jump++; if (!q.seq.length || v !== q.seq[q.seq.length - 1]) q.seq.push(v); if (v >= nw && q.said < 0) q.said = i; }
        if (q.booked < 0 && f._deskNow && f._deskNow.rows[k] > 0.02) q.booked = i;
      });
      q.rang = !!f._deskRang; q.seq = q.seq.join(','); q.nw = nw;
      out.order.push(q);
    }
    return out;
  });
  await a.ctx.close();
  ok('Spex Business\'s office: each moment, reached and left alone, begins once the camera is at the tailgate (within 2 s), plays to its end by itself: 600 ms after its end nothing is part-way or on its way and every word is said, 6 s later the same cards stand (only what lives moves), and what the checks read names its rest from its first frame',
    r.alone.length === 3 && r.alone.every((q) => q.wait < 120 && q.part === 0 && !q.moving && q.said && !q.playing && q.same && q.atOnce && q.cards >= 1) && a.errs.length === 0, JSON.stringify(r.alone));
  ok('the office, one flight at a time: at every hand-over (down, back up, a thumb, the put-away hurried, a fly-past back up) no two cards of different moments above 30% overlap by more than 4 px, a card on its way out is never empty, never more than eight cards show and the stage is never empty',
    Object.values(r.stage).every((x) => x.over === 0 && x.empty === 0 && x.most <= 8 && x.none === 0) && a.errs.length === 0, JSON.stringify(r.stage));
  const want = deskRests(false);
  ok('the office: scrolled back above a moment, within half a second its cards are gone, within 1.5 s nothing is on its way or part-way, and the picture is the moment before at rest (above the put-away, the last booking is back while the camera waits at the tailgate)',
    r.back.every((q, k) => q.mine === '' && q.part === 0 && !q.moving && q.live === (k === 3 ? want[3] : want[k]) && q.top === (k === 3 ? 2 : k - 1)) && a.errs.length === 0, JSON.stringify(r.back));
  ok('the office in order, at reading pace: the request, then its reply, whose words come one whole word at a time, all of them, then the booking on the calendar once the last word is said; the tablet rings as the request comes',
    r.order.every((q) => q.req >= 0 && q.reply > q.req && q.jump === 0 && q.seq === Array.from({ length: q.nw + 1 }, (_, i) => i).join(',') && q.said > q.reply && q.booked >= q.said && q.rang) && a.errs.length === 0, JSON.stringify(r.order));
}
// (5) with motion turned off the office is three stills, each a finished picture
async function deskStills(browser, url, ok) {
  const open = opener(browser, url);
  const all = [];
  for (const [w, h] of [[393, 852], [375, 667]]) {
    const b = await open(STEPPED, undefined, { viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    await b.page.evaluate(DESK_PUTS);
    const st = await b.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, run = window.__run, desks = window.__desks, out = [];
      for (const k of [0, 1, 2]) {
        window.scrollTo(0, f.deskMoment(k) - 100); await frame();
        for (let y = f.deskMoment(k) - 90; y <= f.deskMoment(k); y += 10) { window.scrollTo(0, y); await run(1); }
        const n0 = f._fc; await run(30);
        const c = desks(), n = f._deskNow;
        out.push({ k, live: f._deskLive.join(' | '), tight: n.tight, part: c.filter((s) => s.op > 0.03 && s.op < 0.97).length,
          partial: c.some((s) => s.kind === 'say' && s.said != null && s.said < f._deskWords[+s.key.slice(8)].at.length),
          rows: n.rows.every((v) => v === 0 || v === 1), count: n.count, cap: n.cap, band: n.band, flip: n.flip, hinge: n.hinge, moving: !!f._moving, drawn: f._fc - n0 });
      }
      return out;
    });
    await b.ctx.close();
    all.push({ size: w + 'x' + h, st, errs: b.errs.length });
  }
  ok('the office with motion turned off is three stills, each a finished picture: its rest, nothing part-way, no line part-said, the calendar\'s lines and count whole, no capsule, band, flip or hinge part-way, nothing on its way, nothing drawn while nothing is scrolled (393x852, 375x667)',
    all.every((x) => x.errs === 0 && x.st.every((q, i) => q.live === deskRests(q.tight)[i + 1] && q.part === 0 && !q.partial && q.rows && q.count === i + 1 && !q.cap && q.band === -1 && q.flip === -1 && q.hinge === -1 && !q.moving && q.drawn === 0)), JSON.stringify(all));
}
// (6) the end of the office's story is seen, and every reply: at steady paces below the fly-past (100, 250, 600 and
//     1500 px a second from just before the last moment's mark into the next scene), in a thumb's pass (250 px in
//     half a second, then 1.5 s still) from three places before the first, and at an even 250 px a second from
//     before the first: the calendar with its last line and its count of three stands whole for at least 0.65 s on
//     the clock before the put-away takes it; in at least one pass the last moment was hurried (its short form, or
//     caught up at once once the put-away's mark was passed). In
//     the thumb's and the even passes each reply stands whole (in, every word said, not on its way out) 0.65 s too
async function deskPace(browser, url, ok) {
  const open = opener(browser, url);
  const all = [];
  for (const [w, h] of [[393, 852], [375, 667]]) {
    const c = await open(STEPPED, undefined, { viewport: { width: w, height: h } });
    await c.page.evaluate(DESK_PUTS);
    const r = await c.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, desks = window.__desks, out = [];
      const m0 = f.deskMoment(0) - 60, m2 = f.deskMoment(2) - 60, end = f.deskMoment(3) + 200;
      const nw = [1, 3].map((i) => f._deskWords[i].at.length);
      const pass = async (name, y0, legs) => {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
        // (a few frames at the start, so what a pass before left is gone)
        for (let k = 0; k < 4; k++) { window.__clk += 1000 / 60; await frame(); }
        const run = { cal: 0, r1: 0, r2: 0 }, best = { cal: 0, r1: 0, r2: 0 };
        let hurried = false, awayAt = -1, i = 0, y = y0;
        const look = () => {
          i++;
          const S = desks(), n = f._deskNow, M = f._chains.desk.m, cal = S.find((s) => s.key === 'desk.cal');
          const rep = (key, k) => { const s = S.find((x) => x.key === key); return !!(s && !s.out && s.op > 0.98 && (s.said == null || s.said >= nw[k])); };
          const whole = { cal: !!(cal && !cal.out && cal.op > 0.98 && n && n.rows[2] >= 0.999 && n.count >= 2.999 && !n.cap), r1: rep('desk.pop1', 0), r2: rep('desk.pop3', 1) };
          for (const k in whole) { run[k] = whole[k] ? run[k] + 1 : 0; best[k] = Math.max(best[k], run[k]); }
          if (awayAt < 0 && M[3].s != null && f._now / 1000 >= M[3].s) { awayAt = i; hurried = !!(M[2].w || M[2].h != null); }
        };
        for (const [to, secs, ease] of legs) {
          const n = Math.max(1, Math.round(secs * 60));
          for (let k = 1; k <= n; k++) { const t = k / n; window.scrollTo(0, Math.round(y + (to - y) * (ease ? t * t * (3 - 2 * t) : t))); window.__clk += 1000 / 60; await frame(); look(); }
          y = to;
        }
        out.push({ size: innerWidth + 'x' + innerHeight, name, cal: best.cal, r1: best.r1, r2: best.r2, hurried, awayAt });
      };
      for (const v of [100, 250, 600, 1500]) await pass(v + ' px/s', m2 - 100, [[end, (end - m2 + 100) / v], [end, 5]]);
      for (const from of [20, 120, 220]) {
        const legs = []; let y = m0 - from;
        while (y < end) { const n = Math.min(end, y + 250); legs.push([n, 0.5, true], [n, 1.5]); y = n; }
        legs.push([end, 4]);
        await pass('thumb from ' + from, m0 - from, legs);
      }
      await pass('250 px/s from the first', m0 - 200, [[end, (end - m0 + 200) / 250], [end, 5]]);
      return out;
    });
    await c.ctx.close();
    all.push({ r, errs: c.errs.length });
  }
  const r = [].concat(...all.map((x) => x.r));
  ok('the end of the office\'s story is seen: at 100, 250, 600 and 1500 px a second, in a thumb\'s pass from three places and at an even 250 px a second, the calendar with its last line and its count of three stands whole for at least 0.65 s before the put-away takes it, also when the last moment was hurried (393x852, 375x667)',
    r.every((x) => x.cal >= 39 && x.awayAt > 0) && r.some((x) => x.hurried) && all.every((x) => x.errs === 0), JSON.stringify(r));
  const heard = r.filter((x) => !/^\d+ px\/s$/.test(x.name));
  ok('what the office answers is seen: in a thumb\'s pass from three places and at an even 250 px a second, each reply stands whole (in, every word said, not on its way out) for at least 0.65 s (393x852, 375x667)',
    heard.length === 8 && heard.every((x) => x.r1 >= 39 && x.r2 >= 39), JSON.stringify(heard));
}
// (7) one thing at a time across the scenes: on a steady 250 px a second from just before the call's first mark through
//     the office into the attic's entrance (the view timelines and the script's fade, the film's clock and the page's
//     clocked animations stepped together at 60 frames a second), at no frame is a card of the office above 0.05
//     together with the next scene's page card or a card of the call above 0.05, nor while the tablet is out of the
//     picture; the next scene's card comes in all the same, above 0.9 at rest
async function deskSweep(browser, url, ok) {
  const open = opener(browser, url);
  const out = [];
  for (const [w, h, path] of [[393, 852, 'view timelines'], [393, 852, 'script'], [375, 667, 'view timelines'], [1440, 900, 'view timelines']]) {
    const mob = w < 900;
    const b = await open(path === 'script' ? NO_VIEW_TIMELINES : STEPPED, path === 'script' ? true : undefined, { viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob });
    const r = await b.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, born = new WeakMap(), card = document.querySelector('[data-scene="3"] [data-card]');
      const s3 = f._scn.find((x) => x.n === 3), to = Math.round(s3.top - f._V + 700), wide = innerWidth >= 900;
      let callOp = 0, deskOp = 0, deskKeys = [];
      const put = f._cards.put, d = f._draw;
      f._cards.put = function (st) { if (/^call\./.test(st.key)) callOp = Math.max(callOp, st.op || 0); if (/^desk\./.test(st.key)) { deskOp = Math.max(deskOp, st.op || 0); if ((st.op || 0) > 0.05) deskKeys.push(st.key); } return put.apply(this, arguments); };
      f._draw = function () { callOp = 0; deskOp = 0; deskKeys = []; return d.apply(this, arguments); };
      // on the wide layout the page's card stands beside the film and keeps its own fade (it does not wait there):
      // there it counts only where it lies over a card of the office
      const over = () => { if (!wide) return true; const c = card.getBoundingClientRect(); return deskKeys.some((k) => { const r = f._cards.cards[k].el.getBoundingClientRect(); return r.width > 0 && Math.min(c.right, r.right) - Math.max(c.left, r.left) > 0 && Math.min(c.bottom, r.bottom) - Math.max(c.top, r.top) > 0; }); };
      const tick = async (y) => {
        const was = window.__clk; window.__clk += 1000 / 60; window.scrollTo(0, Math.round(y)); await frame();
        for (const an of document.getAnimations()) { if (an.timeline && !(an.timeline instanceof DocumentTimeline)) continue; if (!born.has(an)) born.set(an, was); an.pause(); an.currentTime = window.__clk - born.get(an); }
        const n = f._deskNow, tab = n ? n.tab : null;
        return { op: parseFloat(getComputedStyle(card).opacity), over: over(), call: callOp, desk: deskOp, out: !!tab && (tab[0] < 0 || tab[0] > innerWidth || tab[1] < 0 || tab[1] > innerHeight) };
      };
      const y0 = f.callMoment(0) - 120;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle(); for (let i = 0; i < 30; i++) await tick(y0);
      const log = [], n = Math.round((to - y0) / 250 * 60);
      for (let k = 1; k <= n; k++) log.push(await tick(y0 + (to - y0) * k / n));
      for (let k = 0; k < 300; k++) log.push(await tick(to));
      const q = { size: innerWidth + 'x' + innerHeight, next: 0, call: 0, tab: 0, seen: 0, firstDesk: -1, lastCall: -1, lastDesk: -1, firstNext: -1 };
      for (let i = 0; i < log.length; i++) {
        const L = log[i];
        if (L.desk > 0.05) { q.seen++; if (q.firstDesk < 0) q.firstDesk = i; q.lastDesk = i; if (L.op > 0.05 && L.over) q.next++; if (L.call > 0.05) q.call++; if (L.out) q.tab++; }
        if (L.call > 0.05) q.lastCall = i;
        if (q.firstNext < 0 && L.op > 0.05 && i > q.firstDesk && q.firstDesk >= 0) q.firstNext = i;
      }
      q.end = +log[log.length - 1].op.toFixed(3);
      return q;
    });
    await b.ctx.close();
    out.push(Object.assign({ path, errs: b.errs.length }, r));
  }
  ok('one thing at a time from the call through the office into the attic: on a steady 250 px a second no card of the office is seen with the next scene\'s page card, with a card of the call, or while the tablet is out of the picture, and the next scene\'s card comes in all the same, above 0.9 at rest (393x852 with the view timelines and the script\'s fade, 375x667; 1440x900, where the page\'s card stands beside the film: never over one)',
    out.every((q) => q.next === 0 && q.call === 0 && q.tab === 0 && q.seen > 120 && q.firstDesk > q.lastCall && q.end > 0.9 && q.errs === 0), JSON.stringify(out));
}
// (8) the office begins only once the stage is set: at every size the checks run at, at 250 px a second from the
//     call's last moment over the office's first mark with a rest of a second 12 px past it, and again on a quick
//     thumb (a third of a second) from there onto the mark and a rest (the camera lags, the call's cards are up), the first card of the
//     office shows (above 0.05) only once the street's camera is at the tailgate, no card of the call is up and the
//     page's card has landed (above 0.97) clear of the calendar's place; and on a phone the man on the roof stands
//     whole, his cap at least 30 px in from the screen's left edge through the scene
async function deskEarly(browser, url, ok) {
  const open = opener(browser, url);
  const out = [];
  for (const [w, h] of [[393, 852], [320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [1440, 900], [1600, 1900], [1200, 2300]]) {
    const mob = w < 900;
    const b = await open(STEPPED, undefined, { viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob });
    await b.page.evaluate(DESK_PUTS);
    const r = await b.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, desks = window.__desks, born = new WeakMap();
      const card = document.querySelector('[data-scene="2"] [data-card]');
      const tick = async (y) => {
        const was = window.__clk; window.__clk += 1000 / 60; window.scrollTo(0, Math.round(y)); await frame();
        for (const an of document.getAnimations()) { if (an.timeline && !(an.timeline instanceof DocumentTimeline)) continue; if (!born.has(an)) born.set(an, was); an.pause(); an.currentTime = window.__clk - born.get(an); }
      };
      const q = { size: innerWidth + 'x' + innerHeight, first: null, quick: null, head: [] };
      const look = (as) => {
        if (q[as]) return;
        if (!desks().some((s) => s.op > 0.05)) return;
        const c = card.getBoundingClientRect(), cal = (f._deskBoxes || []).find((x) => x[0] === 'cal');
        q[as] = { lead: Math.round(f._camS.lead), office: f._ckAt.office, call: window.__sts.filter((s) => /^call\./.test(s.key) && s.op > 0.05).length,
          op: +parseFloat(getComputedStyle(card).opacity).toFixed(3), card: [c.left, c.top, c.right, c.bottom].map(Math.round), cardBottom: Math.round(c.bottom), calTop: cal ? Math.round(cal[2]) : null };
      };
      const y0 = f.callMoment(2), ym = f.deskMoment(0) - 48, y1 = f.deskMoment(1);
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
      for (let i = 0; i < 20; i++) await tick(y0);
      const na = Math.round((ym - y0) / 250 * 60), nb = Math.round((y1 - ym) / 250 * 60);
      for (let k = 1; k <= na; k++) { await tick(y0 + (ym - y0) * k / na); look('first'); }
      for (let k = 0; k < 60; k++) { await tick(ym); look('first'); }
      for (let k = 1; k <= nb; k++) { await tick(ym + (y1 - ym) * k / nb); look('first'); }
      // a quick thumb (a third of a second, under a flick's pace) from the call's last moment, its cards up, straight
      // onto the office's first mark, then rest: the camera is still on its way and the call's short forms still play
      // there, and the office must wait for both
      const yq = f.deskMoment(0);
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
      for (let i = 0; i < 20; i++) await tick(y0);
      for (let k = 1; k <= 20; k++) { await tick(y0 + (yq - y0) * k / 20); look('quick'); }
      for (let k = 0; k < 400; k++) { await tick(yq); look('quick'); }
      // the calendar's place: where it stands on the screen at its rest (the film's stage stands still on the screen)
      window.scrollTo(0, f.deskMoment(0)); for (let i = 0; i < 150; i++) await tick(f.deskMoment(0));
      const ce = f._cards.cards['desk.cal'].el.getBoundingClientRect(); q.cal = [ce.left, ce.top, ce.right, ce.bottom].map(Math.round);
      if (innerWidth < 600) for (const k of [0, 1, 2]) { window.scrollTo(0, f.deskMoment(k)); for (let i = 0; i < 90; i++) await tick(f.deskMoment(k)); q.head.push(f._headAt ? Math.round(f._headAt[0]) : null); }
      return q;
    });
    await b.ctx.close();
    out.push(Object.assign(r, { errs: b.errs.length }));
  }
  const set = (q, a) => a && a.lead >= a.office - 1 && a.call === 0 && a.op > 0.97 && (a.card[3] <= q.cal[1] + 0.5 || a.card[1] >= q.cal[3] - 0.5 || a.card[2] <= q.cal[0] + 0.5 || a.card[0] >= q.cal[2] - 0.5);
  ok('the office begins only once the stage is set: at all nine sizes, at 250 px/s and on a quick thumb from the call\'s last moment onto the office\'s first mark, its first card shows only once the camera is at the tailgate, with no card of the call up and the page\'s card landed clear of the calendar\'s place; on a phone the man on the roof stands whole (his cap at least 30 px in from the left edge)',
    out.every((q) => q.cal[2] > q.cal[0] && set(q, q.first) && set(q, q.quick) && q.head.every((x) => x != null && x >= 30) && q.errs === 0), JSON.stringify(out));
}
// (9) never two texts in one place on a small phone (375 x 667, where a reply takes its request's place): through both
//     requests' moments at reading pace and hurried by a thumb, wherever two of the office's word cards (above 0.05)
//     overlap on the screen, the page's own pixels there are read three ways (as drawn, without the one, without the
//     other): taking either away changes the picture, in more than 3% of the overlap, for at most one of them
async function deskTight(browser, url, ok) {
  const open = opener(browser, url);
  const b = await open(STEPPED, undefined, { viewport: { width: 375, height: 667 } });
  const { page } = b;
  await page.evaluate(DESK_PUTS);
  const blank = await b.ctx.newPage();
  const diff = async (p, q) => blank.evaluate(async ([p, q]) => {
    const px = async (b64) => { const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode(); const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const x = cv.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, cv.width, cv.height).data; };
    const a = await px(p), c = await px(q);
    let n = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]) > 36) n++;
    return n / (a.length / 4);
  }, [p.toString('base64'), q.toString('base64')]);
  const res = { looked: 0, frames: 0, both: [], tight: null };
  const pairs = () => page.evaluate(() => {
    const f = window.__inspyxFilm, S = window.__desks().filter((s) => s.kind === 'say' && s.op > 0.05), out = [];
    for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
      const A = f._cards.cards[S[i].key].el.getBoundingClientRect(), B = f._cards.cards[S[j].key].el.getBoundingClientRect();
      const x0 = Math.max(A.left, B.left, 0), x1 = Math.min(A.right, B.right, innerWidth), y0 = Math.max(A.top, B.top, 0), y1 = Math.min(A.bottom, B.bottom, innerHeight);
      if (x1 - x0 > 6 && y1 - y0 > 6) out.push({ a: S[i].key, b: S[j].key, clip: { x: Math.ceil(x0), y: Math.ceil(y0), width: Math.floor(x1 - x0) - 1, height: Math.floor(y1 - y0) - 1 } });
    }
    return { out, tight: f._deskNow ? f._deskNow.tight : null };
  });
  const hide = (key, v) => page.evaluate(([key, v]) => { window.__inspyxFilm._cards.cards[key].el.style.visibility = v; }, [key, v]);
  const walk = async (from, legs) => {
    await page.evaluate(async (y) => { const { frame } = window.__t; window.scrollTo(0, 0); await frame(); window.scrollTo(0, y); await frame(); window.__inspyxFilm.settle(); await window.__run(4); }, from);
    let y = from;
    for (const [to, secs] of legs) {
      const n = Math.max(1, Math.round(secs * 60));
      for (let k = 1; k <= n; k++) {
        await page.evaluate(async (yy) => { window.scrollTo(0, yy); await window.__run(1); }, Math.round(y + (to - y) * k / n));
        res.frames++;
        if (k % 2) continue;
        const pr = await pairs();
        if (pr.tight != null) res.tight = pr.tight;
        for (const p of pr.out) {
          res.looked++;
          const all = await page.screenshot({ clip: p.clip });
          await hide(p.a, 'hidden'); const noA = await page.screenshot({ clip: p.clip }); await hide(p.a, '');
          await hide(p.b, 'hidden'); const noB = await page.screenshot({ clip: p.clip }); await hide(p.b, '');
          const da = await diff(all, noA), db = await diff(all, noB);
          if (da > 0.03 && db > 0.03) res.both.push({ a: p.a, b: p.b, da: +da.toFixed(3), db: +db.toFixed(3), y: Math.round(y + (to - y) * k / n) });
        }
      }
      y = to;
    }
  };
  const m = await page.evaluate(() => [0, 1, 2, 3].map((k) => window.__inspyxFilm.deskMoment(k) - 60));
  await walk(m[1] - 30, [[m[1] + 12, 0.2], [m[1] + 12, 9]]);
  await walk(m[2] - 30, [[m[2] + 12, 0.2], [m[2] + 12, 12]]);
  await walk(m[0] - 20, [[m[0] + 230, 0.5], [m[0] + 230, 1.5], [m[0] + 480, 0.5], [m[0] + 480, 1.5], [m[3] + 100, 0.5], [m[3] + 100, 3]]);
  await b.ctx.close();
  ok('never two texts in one place on a small phone (375x667): through both requests at reading pace and hurried by a thumb, wherever two of the office\'s word cards overlap, the pixels there show at most one of them',
    res.tight === true && res.both.length === 0 && res.frames > 1000 && b.errs.length === 0, JSON.stringify({ looked: res.looked, frames: res.frames, tight: res.tight, both: res.both.slice(0, 6) }));
}

// (8) a visitor who flicks past a scene waits little for the next one: from the call (300 to 1700) and from the
//     office (1800 to 3000), each in 0.4 s and then still (393x852, stepped 1/60 s on the film's clock), counted from
//     the stop: the scene's result whole (the booking with its tick; the calendar with its last line and its count of
//     three) within 1.5 s, the put-away begun within 2.5 s, the film at rest within 4 s
async function flickPast(browser, url, ok) {
  const open = opener(browser, url);
  const c = await open(STEPPED);
  await c.page.evaluate(CALL_PUTS);
  const r = await c.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, out = [];
    const go = async (name, chain, y0, y1, whole) => {
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
      for (let k = 0; k < 240; k++) { window.__clk += 1000 / 60; await frame(); }
      for (let k = 1; k <= 24; k++) { window.scrollTo(0, Math.round(y0 + (y1 - y0) * k / 24)); window.__clk += 1000 / 60; await frame(); }
      const q = { name, whole: -1, away: -1, rest: -1 };
      let moved = 0;
      for (let i = 1; i <= 480; i++) {
        window.__clk += 1000 / 60; await frame();
        const M = f._chains[chain].m, A = M[M.length - 1];
        if (q.whole < 0 && whole()) q.whole = i;
        if (q.away < 0 && A.s != null && f._now / 1000 >= A.s) q.away = i;
        if (f._moving) moved = i;
      }
      q.rest = moved + 1;
      for (const k of ['whole', 'away', 'rest']) q[k] = q[k] < 0 ? null : +(q[k] / 60).toFixed(2);
      out.push(q);
    };
    await go('call', 'call', 300, 1700, () => {
      const b = window.__calls().find((s) => s.key === 'call.booked'), n = f._callNow;
      return !!(b && !b.out && b.op > 0.98 && n && n.tick >= 0.999);
    });
    await go('office', 'desk', 1800, 3000, () => {
      const cal = window.__sts.find((s) => s.key === 'desk.cal'), n = f._deskNow;
      return !!(cal && !cal.out && cal.op > 0.98 && n && n.rows[2] >= 0.999 && n.count >= 2.999);
    });
    return out;
  });
  await c.ctx.close();
  ok('a flick past a scene (the call 300 to 1700, the office 1800 to 3000, each in 0.4 s, then still): its result is whole within 1.5 s of the stop, the put-away begun within 2.5 s, the film at rest within 4 s',
    r.length === 2 && r.every((q) => q.whole != null && q.whole <= 1.5 && q.away != null && q.away <= 2.5 && q.rest <= 4) && c.errs.length === 0, JSON.stringify(r));
}
// (9) on the smallest phones (320x568) the office's result is whole: at each of its three rests, waited to rest, the
//     calendar's newest line stands whole in the card (in, its tag inside the card under the head line), the card's
//     bottom at least 8 px above the screen's, the head line on screen with its count; an older line still showing is
//     whole in the card too, never cut through by an edge
async function deskSmall(browser, url, ok) {
  const open = opener(browser, url);
  const c = await open(STEPPED, undefined, { viewport: { width: 320, height: 568 } });
  const r = await c.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, out = [];
    const step = async () => { window.__clk += 1000 / 60; await frame(); };
    for (let k = 0; k < 3; k++) {
      const y = f.deskMoment(k);
      window.scrollTo(0, y - 200); for (let i = 0; i < 30; i++) await step();
      for (let i = 1; i <= 20; i++) { window.scrollTo(0, Math.round(y - 200 + 200 * i / 20)); await step(); }
      let n = 0; for (let i = 0; i < 900 && n < 30; i++) { await step(); n = f._moving ? 0 : n + 1; }
      const cal = f._cards.cards['desk.cal'], cr = cal.el.getBoundingClientRect(), head = cal.el.querySelector('.fc-ctitle').getBoundingClientRect();
      const lines = cal.rows.map((q) => { const t = q.tag.getBoundingClientRect(); return { op: +getComputedStyle(q.el).opacity, top: Math.round(t.top), bottom: Math.round(t.bottom) }; });
      const inside = (l) => l.top >= head.bottom && l.bottom <= cr.bottom;
      out.push({ k, card: [Math.round(cr.top), Math.round(cr.bottom)], under: Math.round(innerHeight - cr.bottom), head: Math.round(head.top), count: f._deskNow ? Math.round(f._deskNow.count) : 0,
        newest: lines[k].op >= 0.98 && inside(lines[k]), cut: lines.filter((l) => l.op > 0.02 && !inside(l)).length, lines });
    }
    return out;
  });
  await c.ctx.close();
  ok('the office on the smallest phones (320x568): at each of its three rests the calendar\'s newest line stands whole in the card with at least 8 px under the card, the head line and its count on screen, and no line still showing is cut through by an edge',
    r.length === 3 && r.every((q) => q.newest && q.under >= 8 && q.head >= 0 && q.count === q.k + 1 && q.cut === 0) && c.errs.length === 0, JSON.stringify(r.map((q) => ({ k: q.k, card: q.card, under: q.under, head: q.head, count: q.count, newest: q.newest, cut: q.cut }))));
}
// ---- planes of depth (see "Planes of depth" in the manual): the road run on toward the visitor, the near plane (a
//      mailbox in the first screen's corner, a post that crosses the screen during the travel along the truck) and the
//      far plane (a hazed skyline), each at a depth of its own, the clouds too. (1) along the travel, at each rest, the
//      post moves further across the screen than the truck, the truck than the house, the house than the skyline;
//      (2) the mailbox's foot stands 40 px above the composed picture's bottom on the first screen, and wherever the
//      street is seen at rest the mailbox keeps to the left 16% of the width (three layouts); (3) the post is never in
//      the picture while a card of the film is up (above 0.05), nor at the rests of the call and of the office, and
//      never stands over the beltline, the tablet or the bead (a thumb's passes, 393x852 and 360x780); (4) where it
//      stands over the film's last rows at the right-hand end, the page's ground under the film takes it as those rows
//      do; (5) the planes' bitmaps are made once; (6) with the clock held, four outdoor places are each one picture,
//      reached from above or from below; (7) none of it is drawn in the attic, nor while the way in fills the picture;
//      (8) from the camera's way out of the attic to the page's end, the mailbox keeps to the left 16% and nothing of
//      the near plane comes into the middle 60%; the street at dusk and at night is the same street (the line, the
//      mailbox and the skyline), in the light of its hour; (9) the report stage's phone and cards stand and look as
//      they did before the planes (their boxes in the stage and their styles, against what was measured then);
//      (10) with motion reduced, the stills stand still with the planes in them. A part of its own: `depth`.
const DEPTH_STAGE = {
  // (the report stage as measured before the planes, one number for each engine and layout: see stageMarks)
  chromium: { '393x852': -859040643, '1440x900': 940821560 },
  // (WebKit read again once the scene HAS taken each place's scroll: only the second place's line moved, its --p from
  // 0.063 to 0.496 at 393x852 and from 0.057 to 0.460 at 1440x900 with its transforms; read on today's untouched page
  // and the same on the frozen page before this stage)
  webkit: { '393x852': -111015499, '1440x900': 1606162437 },
};
// The report stage's marks (see DEPTH_STAGE): at three places as it scrolls in, its --p, and for the stage, the phone
// and the three cards (once they have eased into their pose) their laid-out boxes against the stage's own and their
// transform and opacity; as one number.
const stageMarks = async (page) => page.evaluate(async () => {
  await document.fonts.ready;
  const shot = document.querySelector('[data-shot]'), out = [];
  const fr = () => new Promise((r) => requestAnimationFrame(r)), pOf = () => shot.style.getPropertyValue('--p');
  for (const at of [0.95, 0.6, 0.25]) {
    const r0 = shot.getBoundingClientRect(), p0 = pOf();
    window.scrollTo(0, Math.round(window.scrollY + r0.top - innerHeight * at));
    // (read once the scene HAS taken the scroll, at any pace: its --p changed from the place before and then stood
    // for two frames; at most 120 frames. Two frames alone were too few in WebKit at normal frames, where the second
    // place was read before the scene had taken it)
    await fr(); await fr();
    for (let i = 0, same = 0, last = pOf(); i < 120 && !(last !== p0 && same >= 2); i++) { await fr(); const q = pOf(); same = q === last ? same + 1 : 0; last = q; }
    // (the phone and the cards ease into their pose: read them once they are there)
    const eases = shot.getAnimations({ subtree: true }).filter((x) => typeof CSSTransition !== 'undefined' && x instanceof CSSTransition);
    await Promise.race([Promise.all(eases.map((x) => x.finished.catch(() => null))), new Promise((r) => setTimeout(r, 3000))]);
    const R = shot.getBoundingClientRect(), row = [shot.style.getPropertyValue('--p')];
    for (const sel of ['.shot-stage', '.ph', '.fl-clip', '.fl-sign', '.fl-pdf']) {
      // (the box as laid out, before its transform: a turned card's outer box falls either side of a half pixel
      // from one run to the next, and the transform is read on its own)
      const e = shot.querySelector(sel), cs = getComputedStyle(e);
      let x = 0, y = 0, o = e;
      while (o && o !== shot && shot.contains(o)) { x += o.offsetLeft; y += o.offsetTop; o = o.offsetParent; }
      if (o && o !== shot) { const b = o.getBoundingClientRect(); x += Math.round(b.left - R.left); y += Math.round(b.top - R.top); }
      row.push(sel, x, y, e.offsetWidth, e.offsetHeight, cs.transform, cs.opacity);
    }
    out.push(row.join('|'));
  }
  let h = 0; const str = out.join('\n');
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return { h, str };
});
async function depthPlanes(browser, url, ok) {
  const open = opener(browser, url);
  const eng = browser.browserType().name();
  // (each place reached in one jump and rested; the clock is held)
  const HELP = () => {
    window.__dp = {
      go: async (y) => { const f = window.__inspyxFilm; window.scrollTo(0, Math.max(0, Math.round(y))); f.settle(); await f.rest(); },
      near: () => { const f = window.__inspyxFilm, N = f._nearNow || {}; return { mail: N.mail ? N.mail.slice() : null, foot: N.mail ? N.mailFoot : null, post: N.post ? N.post.box.slice() : null, cx: N.post ? N.post.cx : null }; },
      cards: () => { const f = window.__inspyxFilm, now = (f._cards && f._cards.now) || {}; return Object.keys(now).filter((k) => now[k].op > 0.05); },
      eve: () => { const f = window.__inspyxFilm, s4 = f._scn.find((x) => x.n === 4); return Math.round(s4.top - f._V + 900); },
      night: () => { const f = window.__inspyxFilm, s4 = f._scn.find((x) => x.n === 4); return Math.round(s4.top - f._V + s4.h); },
    };
  };
  const openD = async (init, more) => { const x = await open(init, undefined, more); await x.page.evaluate(HELP); return x; };
  // ---- (1), (3) cards, (4), (5), (6), (7), (8) colours: 393 x 852
  const a = await openD(HELD, { viewport: { width: 393, height: 852 } });
  const r = await a.page.evaluate(async () => {
    const f = window.__inspyxFilm, { picture } = window.__t, { go, near, cards, eve, night } = window.__dp, G = f._G, ck = f._ckAt, W = f._W;
    // (1) how far each moves across the screen between rests 10 px of scroll apart, where the post is seen
    const tr = { post: 0, truck: 0, house: 0, sky: 0, n: 0 };
    let was = null;
    for (let y = ck.go; y <= ck.office; y += 10) {
      await go(y);
      const N = near(), now = { post: N.cx, truck: f._pt(G.k, G.xF, 0)[0], house: f._pt(1, 0, 0)[0], sky: f._skyNow ? f._skyNow.x : null };
      if (was && was.post != null && now.post != null && was.sky != null && now.sky != null) { for (const k of ['post', 'truck', 'house', 'sky']) tr[k] += Math.abs(now[k] - was[k]); tr.n++; }
      was = now;
    }
    for (const k of ['post', 'truck', 'house', 'sky']) tr[k] = Math.round(tr[k]);
    const made0 = f._planeMade || 0;
    // (6) four outdoor places, from above and from below
    const two = [];
    for (const y of [0, Math.round((ck.go + ck.office) / 2), f.deskScroll(0.5), eve()]) {
      await go(y - 400); await go(y); const d = [picture(), JSON.stringify(near())];
      await go(y + 400); await go(y); const u = [picture(), JSON.stringify(near())];
      two.push({ y, same: d[0] === u[0] && d[1] === u[1], near: d[1] });
    }
    // (7) the attic, and the way in where it fills the picture
    const attic = [];
    for (const u of [0.2, 0.5, 0.8]) { await go(f.talkScroll(u)); attic.push({ at: 'talk ' + u, scene: f._cutNow && f._cutNow.scene, near: !!f._nearNow, sky: !!f._skyNow }); }
    // (close up, only the boards and the wall are drawn, and then the attic alone: the first place of either)
    for (let y = ck.spex, end = f.talkScroll(0.2); y < end; y += 20) {
      await go(y);
      const v = f._ventNow;
      if (v && (v.whole || v.close)) { attic.push({ at: 'way in ' + y, scene: v.whole ? 'way' : 'boards', near: !!f._nearNow, sky: !!f._skyNow }); break; }
    }
    // (8) the mailbox's head in the light of the morning and of the night (the canvas's own pixels there)
    const head = () => {
      const N = near(); if (!N.mail) return null;
      const z = (N.mail[2] - N.mail[0]) / 34, x = Math.round((N.mail[0] + N.mail[2]) / 2 * f._dpr), y = Math.round((N.foot - 40 * z) * f._dpr);
      const d = f._cv.getContext('2d').getImageData(x - 1, y - 1, 3, 3).data; let s = 0;
      for (let i = 0; i < d.length; i += 4) s += (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 9;
      return Math.round(s);
    };
    const R = (y) => { const q = f._roadRows(f._Hh); return { line: q.l0 < (f._Hc || f._Hh), sky: !!f._skyNow, mail: !!near().mail }; };
    await go(0); const day = Object.assign({ head: head() }, R()), dayLine = day.line;
    await go(eve()); const dusk = R();
    await go(night() + 250); const late = Object.assign({ head: head(), dark: f._sun.k === 0 }, R());
    // (5) once more down the whole page and back up it: no bitmap is made again
    const made1 = f._planeMade || 0, end = document.documentElement.scrollHeight;
    for (let y = 0; y < end; y += 300) await go(y);
    for (let y = end; y >= 0; y -= 300) await go(y);
    return { tr, two, attic, day, dusk, late, dayLine, made: [made0, made1, f._planeMade || 0], keys: f._pkeys.length };
  });
  await a.ctx.close();
  const t = r.tr;
  ok('planes of depth: along the travel the post moves across the screen further than the truck, the truck than the house, the house than the skyline, which moves (393x852: ' + [t.post, t.truck, t.house, t.sky].join(' > ') + ' px over ' + t.n + ' steps)',
    t.n >= 5 && t.post > t.truck * 1.2 && t.truck > t.house && t.house > t.sky && t.sky > 0 && a.errs.length === 0, JSON.stringify(t));
  // (the bound is what the code can make: one bitmap for each of the three things at each of the planes' own keys,
  // _pkeys, not at every light key of the film)
  ok('planes of depth: their small bitmaps are made once, at most one for each thing and each of the planes\' own light keys, and none again on a second pass down and up the whole page',
    r.made[0] > 0 && r.made[1] === r.made[2] && r.made[2] <= 3 * r.keys, JSON.stringify({ made: r.made, keys: r.keys }));
  ok('planes of depth: with the clock held, the first screen, the travel along the truck, the office and the evening\'s pose are each one picture, with the near plane where it was, reached from above or from below',
    r.two.every((q) => q.same) && JSON.parse(r.two[0].near).mail && JSON.parse(r.two[1].near).post, JSON.stringify(r.two));
  ok('planes of depth: none of them is drawn in the attic, nor while the way in fills the picture',
    r.attic.length === 4 && r.attic.every((q) => !q.near && !q.sky) && r.attic.slice(0, 3).every((q) => q.scene === 'attic'), JSON.stringify(r.attic));
  ok('planes of depth: at dusk and at night the street is the same street (the centre line as on the first screen, the mailbox, the skyline), the mailbox in the light of its hour (its head far darker at night)',
    [r.dusk, r.late].every((q) => q.line === r.dayLine && q.sky && q.mail) && r.late.dark && r.day.head > 0 && r.late.head != null && r.late.head <= r.day.head * 0.6, JSON.stringify({ day: r.day, dusk: r.dusk, late: r.late }));

  // ---- (2), (3) rests, (8) the evening on: three layouts
  for (const [w, h] of [[393, 852], [375, 667], [1440, 900]]) {
    const m = await openD(HELD, w > 900 ? { viewport: { width: w, height: h }, isMobile: false, hasTouch: false } : { viewport: { width: w, height: h } });
    const q = await m.page.evaluate(async () => {
      const f = window.__inspyxFilm, { go, near, eve, night } = window.__dp, ck = f._ckAt, W = f._W;
      await go(0);
      const first = Object.assign(near(), { Hh: f._Hh });
      const rests = [];
      const places = [['first', 0], ['cab', ck.cab], ['go', ck.go], ['office', ck.office], ['evening', eve()], ['night', night()], ['night+250', night() + 250]];
      for (let k = 0; k < 3; k++) places.push(['call ' + k, f.callMoment(k)], ['desk ' + k, f.deskMoment(k)]);
      for (const [n, y] of places) { await go(y); const N = near(); rests.push({ n, y: Math.round(y), mail: N.mail && N.mail.map(Math.round), post: !!N.post }); }
      // from where the camera has come back out of the attic to the end of the page
      let y0 = null;
      for (let y = Math.round(f.talkScroll(0.8)); y < night() + 800; y += 40) { await go(y); if (!y0 && f._cutNow && f._cutNow.scene !== 'attic' && !f._ventNow) y0 = y; if (y0) break; }
      const late = { from: y0, n: 0, bad: [] };
      for (let y = y0; y <= night() + 600; y += 40) {
        await go(y); const N = near(); late.n++;
        for (const b of [N.mail, N.post]) if (b && b[2] > 0.2 * W && b[0] < 0.8 * W) late.bad.push([y, b.map(Math.round)]);
        if (N.mail && N.mail[2] > 0.16 * W + 0.5) late.bad.push([y, 'mail', N.mail.map(Math.round)]);
      }
      // the whole page, 20 px apart: wherever the mailbox is in the picture, it is in the left 16%
      const all = { n: 0, seen: 0, bad: [] }, end = document.documentElement.scrollHeight - innerHeight;
      for (let y = 0; y <= end; y += 20) { await go(y); const N = near(); all.n++; if (!N.mail) continue; all.seen++; if (N.mail[2] > 0.16 * W + 0.5) all.bad.push([y, N.mail.map(Math.round)]); }
      return { W, first, rests, late, all };
    });
    await m.ctx.close();
    // (the first screen as composed is the one with motion reduced: with motion on, the camera breathes, 1.8 px at
    // the house's plane and so about 3.4 on the near plane, with a slight zoom, and the foot with it)
    const s0 = await openD(STEPPED, Object.assign({ reducedMotion: 'reduce' }, w > 900 ? { viewport: { width: w, height: h }, isMobile: false, hasTouch: false } : { viewport: { width: w, height: h } }));
    const still = await s0.page.evaluate(async () => { const f = window.__inspyxFilm; await window.__dp.go(0); return Object.assign(window.__dp.near(), { Hh: f._Hh }); });
    await s0.ctx.close();
    const L = w + 'x' + h;
    ok('planes of depth (' + L + '): on the first screen the mailbox stands in the bottom-left corner, its foot 40 px above the composed picture\'s bottom (with motion reduced; with it on, within the camera\'s breath); at every rest of the street, and wherever it is in the picture down the whole page (20 px apart), it keeps to the left 16% of the width',
      q.first.mail && Math.abs(still.foot - (still.Hh - 40)) <= 1 && Math.abs(q.first.foot - (q.first.Hh - 40)) <= 5 && q.rests.every((p) => !p.mail || p.mail[2] <= 0.16 * q.W + 0.5) && q.all.n > 300 && q.all.seen > 20 && q.all.bad.length === 0 && m.errs.length === 0, JSON.stringify({ still, first: q.first, rests: q.rests.filter((p) => p.mail), all: Object.assign({}, q.all, { bad: q.all.bad.slice(0, 8) }) }));
    ok('planes of depth (' + L + '): the post is not in the picture at the rests of the call, of the office, at the cab or in the evening',
      q.rests.every((p) => !p.post), JSON.stringify(q.rests.filter((p) => p.post)));
    ok('planes of depth (' + L + '): from the camera\'s way back out of the attic to the end of the page, the mailbox keeps to the left 16% and nothing of the near plane comes into the middle 60% of the width',
      q.late.from != null && q.late.n > 20 && q.late.bad.length === 0, JSON.stringify(q.late));
  }

  // ---- (3) cards and (4) the ground under the post, at rests 10 px apart from the call's first moment to the office's last
  for (const [w, h] of [[393, 852], [375, 667]]) {
    const c = await openD(HELD, { viewport: { width: w, height: h } });
    const q = await c.page.evaluate(async () => {
      const f = window.__inspyxFilm, { go, near, cards } = window.__dp, W = f._W, Hc = f._Hc || f._Hh, cv = f._cv;
      const out = { seen: 0, withCard: [], under: [] };
      for (let y = f.callMoment(0) - 100; y <= f.deskMoment(2) + 100; y += 10) {
        await go(y);
        const N = near(), up = cards();
        if (!N.post) continue;
        out.seen++;
        if (up.length) out.withCard.push([Math.round(y), up]);
        // the post over the film's last rows at the right-hand end, where the page's ground is read
        if (N.post[2] > W - 14 && N.post[0] < W - 8 && N.post[3] > Hc - 40) {
          // (the film at the five points the page's ground is read from, see _bars: 11 device px from the right, 4, 12,
          // 20, 28 and 36 up from the bottom; a wider patch would take a share of the post's soft edge they do not)
          const g2 = cv.getContext('2d'), film = [0, 0, 0];
          for (let j = 0; j < 5; j++) {
            const d = g2.getImageData(cv.width - 11, cv.height - (4 + 8 * j), 1, 1).data;
            for (let k = 0; k < 3; k++) film[k] += d[k] / 5;
          }
          const g = (getComputedStyle(document.querySelector('[data-story]')).backgroundColor.match(/[\d.]+/g) || []).map(Number);
          // (where the post's soft edge, soft px wide, lies on the points, the browser's scaling of its small bitmap
          // lays that edge up to about a quarter of the edge's width off the share the page reckons: there the page
          // may be off by that share of the step from the post's colour to what it stands over)
          const P = f._nearNow.post, dx = Math.abs(W - 11 / f._dpr - P.cx), edge = dx > P.hw - P.soft / 2 && dx < P.hw + P.soft / 2;
          const pc = f._postCol(), un = [0, 0, 0];
          for (let j = 0; j < 5; j++) { const u = f._groundAt0(W - 11 / f._dpr, Hc - (4 + 8 * j) / f._dpr)[0]; for (let k = 0; k < 3; k++) un[k] += u[k] / 5; }
          const step = Math.max(...pc.map((v, i) => Math.abs(v - un[i])));
          out.under.push([Math.round(y), Math.round(Math.max(...g.map((v, i) => Math.abs(v - film[i])))), edge ? Math.round(16 + step / 4) : 16]);
        }
      }
      return out;
    });
    await c.ctx.close();
    const L = w + 'x' + h;
    ok('planes of depth (' + L + '): from the call\'s first moment to the office\'s last, the post is never in the picture while a card of the film is up (at rests 10 px apart; seen at ' + q.seen + ')',
      q.seen > 3 && q.withCard.length === 0 && c.errs.length === 0, JSON.stringify(q.withCard));
    if (w === 375) ok('planes of depth (' + L + '): where the post stands over the film\'s last rows at the right-hand end, the page\'s ground under the film takes it as those rows do (within 16 levels; where its soft edge lies on the points, within 16 and a quarter of the step from the post to what it stands over)',
      q.under.length > 0 && q.under.every((p) => p[1] <= p[2]), JSON.stringify(q.under));
  }

  // ---- (3) cards on quick scrolls (the clock stepped, every frame looked at): flung back from beyond the office to
  //      before the call, the call's cards come up while the camera is still out along the truck; and on into the
  //      office and back
  for (const [w, h] of [[393, 852], [375, 667]]) {
    const c = await openD(STEPPED, { viewport: { width: w, height: h } });
    const q = await c.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, { near, cards } = window.__dp, ck = f._ckAt;
      const tick = async (y) => { window.__clk += 1000 / 60; window.scrollTo(0, Math.round(y)); await frame(); };
      const out = { frames: 0, seen: 0, withCard: [] };
      const look = (y) => { out.frames++; if (!near().post) return; out.seen++; const up = cards(); if (up.length) out.withCard.push([Math.round(y), up]); };
      const flings = [[f.callMoment(0) - 100, ck.office + 300], [ck.office + 300, f.callMoment(0) - 100], [f.callMoment(2), ck.go + 200], [ck.office - 200, f.deskMoment(2)], [f.deskMoment(2), ck.go]];
      for (const [a, b] of flings) for (const n of [6, 20]) {
        window.scrollTo(0, a); await frame(); f.settle(); for (let i = 0; i < 30; i++) await tick(a);
        for (let k = 1; k <= n; k++) { const y = a + (b - a) * k / n; await tick(y); look(y); }
        for (let k = 0; k < 120; k++) { await tick(b); look(b); }
      }
      return out;
    });
    await c.ctx.close();
    ok('planes of depth (' + w + 'x' + h + '): on quick scrolls through the call, the travel and the office, back and forth, the post is never in the picture while a card of the film is up (every frame; seen in ' + q.seen + ')',
      q.frames > 1000 && q.seen > 30 && q.withCard.length === 0 && c.errs.length === 0, JSON.stringify(Object.assign({}, q, { withCard: q.withCard.slice(0, 8) })));
  }

  // ---- (3) a thumb's passes along the truck (250 px in half a second, then 1.5 s still; the clock stepped): the near
  //      plane never stands over the beltline, the tablet or the dash phone, and at the end of each rest the post is
  //      not over the bead
  for (const [w, h] of [[393, 852], [360, 780]]) {
    const b = await openD(STEPPED, { viewport: { width: w, height: h } });
    const q = await b.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, { near } = window.__dp, G = f._G, ck = f._ckAt;
      const tick = async (y) => { window.__clk += 1000 / 60; window.scrollTo(0, Math.round(y)); await frame(); };
      const out = { frames: 0, seen: 0, rests: 0, beads: 0, bad: [] };
      window.scrollTo(0, ck.cab - 300); await frame(); f.settle(); for (let i = 0; i < 20; i++) await tick(ck.cab - 300);
      let y = ck.cab - 300;
      const look = (rest) => {
        const N = near(), belt = f._pt(G.k, G.xF, G.yG - 58.5)[1], tab = f._pt(G.k, G.xF + 327, G.yG - 67);
        out.frames++;
        for (const bx of [N.post, f._rideNow ? N.mail : null]) {
          if (!bx) continue;
          if (bx === N.post) out.seen++;
          if (bx[1] <= belt + 1) out.bad.push([Math.round(y), 'over the beltline', bx.map(Math.round), Math.round(belt)]);
          if (tab[0] > bx[0] - 12 && tab[0] < bx[2] + 12 && tab[1] > bx[1] - 12) out.bad.push([Math.round(y), 'at the tablet']);
          const ph = f._phoneAt;
          if (ph && ph[0] > bx[0] - 12 && ph[0] < bx[2] + 12 && ph[1] > bx[1] - 12) out.bad.push([Math.round(y), 'at the dash phone']);
        }
        if (rest) {
          out.rests++;
          const rd = f._rideNow;
          if (rd && rd.bead && N.post) {
            out.beads++;
            const p = f._pt(G.k, G.xF + rd.x, G.yG - 58.5);
            if (p[0] > N.post[0] - 8 && p[0] < N.post[2] + 8 && p[1] > N.post[1] - 8) out.bad.push([Math.round(y), 'over the bead']);
          }
        }
      };
      while (y < ck.office + 300) {
        const to = y + 250;
        for (let k = 1; k <= 30; k++) { const u = k / 30; await tick(y + (to - y) * u * u * (3 - 2 * u)); look(false); }
        for (let k = 0; k < 90; k++) { await tick(to); look(k === 89); }
        y = to;
      }
      return out;
    });
    await b.ctx.close();
    ok('planes of depth (' + w + 'x' + h + '): on a thumb\'s passes along the truck nothing of the near plane stands over the beltline, the tablet or the dash phone, and at no rest is the post over the bead (seen in ' + q.seen + ' frames)',
      q.frames > 500 && q.seen > 30 && q.bad.length === 0 && b.errs.length === 0, JSON.stringify(Object.assign({}, q, { bad: q.bad.slice(0, 8) })));
  }

  // ---- (10) motion reduced: the stills stand still with the planes in them
  {
    const s = await openD(STEPPED, { reducedMotion: 'reduce', viewport: { width: 393, height: 852 } });
    const q = await s.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame, picture, steps } = window.__t, ck = f._ckAt, out = [];
      for (const y of [0, Math.round((ck.go + ck.office) / 2), window.__dp.eve()]) {
        window.scrollTo(0, y); await frame(); f.settle(); await steps(4, 100);
        const a = picture(); await steps(30, 100);
        out.push({ y, still: picture() === a, sky: !!f._skyNow, mail: !!(f._nearNow && f._nearNow.mail) });
      }
      return out;
    });
    await s.ctx.close();
    ok('planes of depth: with motion reduced the stills stand still, the skyline and the mailbox in them (3 seconds of the clock at three places)',
      q.every((p) => p.still && p.sky) && q[0].mail && s.errs.length === 0, JSON.stringify(q));
  }

  // ---- (9) the report stage
  for (const [w, h] of [[393, 852], [1440, 900]]) {
    const L = w + 'x' + h;
    const g = await open(HELD, undefined, w > 900 ? { viewport: { width: w, height: h }, isMobile: false, hasTouch: false } : { viewport: { width: w, height: h } });
    const mk = await stageMarks(g.page);
    await g.ctx.close();
    const want = (DEPTH_STAGE[eng] || {})[L];
    ok('planes of depth (' + L + '): the report stage\'s phone and cards stand and look as they did before the planes (boxes in the stage, transform, opacity, --p at three places)',
      want != null && mk.h === want && g.errs.length === 0, JSON.stringify({ engine: eng, got: mk.h, want, marks: mk.str.slice(0, 600) }));
  }
}
// ---- the opening (see OPEN in home.js and "The opening" in index.html): the first screen is whole at its first paint
//      and only its words' entrance and the film's morning move in its first seconds. (1) No first-screen element's
//      laid-out place or size changes from the first paint to 6 s (393 x 852, 375 x 667, 1440 x 900, a visitor's own
//      clock); (2) at the first paint every word is fully drawn and within 24 px of where it ends; (3) 5 s after the
//      load the opening is over: nothing of the camera's settle is left and the words stand; (4) under a held clock
//      nothing of it plays: the page 0.7 s after the load is the page 5 s after it; (5) with motion reduced the words
//      do not move in and the film stands as it ends from its first frame; (6) arriving at #waitlist nothing of it
//      plays; (7) 8 px of scroll from the top moves the truck; (8) a thumb's drag begun 0.4 s into the opening moves
//      the street smoothly (no frame moves the truck 12 px or more: the settle and the scroll add up); (9) the picture
//      behind each word's box is at least 200 of 255 bright at 0.3, 1.2 and 2.2 s and at rest; (10) the headline is
//      one heading with one text for a screen reader; (11) the sky's top row comes up out of the page's own sky colour
//      and ends as it was before the opening; (12) the mailbox is in the picture from its first frame; (13) at the
//      first screen's rest the mailbox stands at full strength through the whole of the camera's breath
const MORNING_WORDS = '.bar, .eyebrow, .hero h1 > span, .sub > span, .hero-in > .promise, .cta > .btn, .cta > .try-btn';
// the top row of the sky at rest before the opening was made, mean RGB (393 x 852 and 375 x 667, held clock)
const MORNING_TOP = { chromium: { 393: [149.6, 179.6, 205], 375: [150, 179.9, 205.2] }, webkit: { 393: [149.2, 179.3, 204.9], 375: [149.7, 179.7, 205] } };
async function morningOpening(browser, url, ok) {
  const eng = browser.browserType().name();
  const sized = (w, h, more) => Object.assign(w > 900 ? { viewport: { width: w, height: h }, isMobile: false, hasTouch: false } : { viewport: { width: w, height: h } }, more || {});
  const words = (S) => Array.from(document.querySelectorAll(S));
  // the entrance's own animations on the first screen's words (the Try button's ring and the hint's dips are not it)
  const ENTRANCE = (S) => document.getAnimations().filter((a) => /^open-/.test(a.animationName || '') && a.effect && a.effect.target && a.effect.target.matches(S));
  // ---- (1), (2), (3): a visitor's own clock
  for (const [w, h] of [[393, 852], [375, 667], [1440, 900]]) {
    const L = w + 'x' + h;
    const ctx = await browser.newContext(Object.assign({ deviceScaleFactor: 1, hasTouch: true, isMobile: true }, sized(w, h)));
    await ctx.addInitScript((S) => {
      const all = S + ', .hint, canvas[data-film], .hero';
      const grab = () => Array.from(document.querySelectorAll(all)).map((e) => {
        let x = 0, y = 0, op = 1;
        for (let p = e; p; p = p.offsetParent) { x += p.offsetLeft; y += p.offsetTop; }
        for (let p = e; p && p.nodeType === 1; p = p.parentElement) op *= +getComputedStyle(p).opacity;
        const r = e.getBoundingClientRect();
        return { k: e.tagName + '.' + (e.className && e.className.baseVal == null ? e.className : '') + ':' + (e.textContent || '').trim().slice(0, 12), lay: [x, y, e.offsetWidth, e.offsetHeight], at: [r.left, r.top], op, word: e.matches(S) };
      });
      window.__mGrab = grab;
      const look = () => { if (document.querySelector('.hero-in > .promise')) window.__mFirst = grab(); else requestAnimationFrame(look); };
      requestAnimationFrame(look);
    }, MORNING_WORDS);
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const t0 = Date.now();
    await page.goto(url + CARDS_Q, { waitUntil: 'load' });
    const tl = Date.now();
    await page.waitForTimeout(Math.max(0, 5000 - (Date.now() - tl)));
    const at5 = await page.evaluate((S) => {
      const f = window.__inspyxFilm;
      const run = document.getAnimations().filter((a) => /^open-/.test(a.animationName || '') && a.playState === 'running');
      return { opening: !!f._opening, settle: f._settleE, O: f._O, running: run.length, words: document.querySelectorAll(S).length };
    }, MORNING_WORDS);
    await page.waitForTimeout(Math.max(0, 6000 - (Date.now() - t0)));
    const r = await page.evaluate(() => ({ first: window.__mFirst || null, end: window.__mGrab(), opened: document.documentElement.hasAttribute('data-no-opening') ? 'no' : 'yes' }));
    await ctx.close();
    const moved = [], far = [], faint = [];
    // (each element is met again by its own name, not by its place in the page's source: on a wide screen the
    // promise is put after the buttons in the source once the film's script runs, which may be after the first
    // paint, while it stays where the stylesheet shows it)
    if (r.first) r.first.forEach((a, i) => {
      const n = r.first.slice(0, i).filter((x) => x.k === a.k).length, b = r.end.filter((x) => x.k === a.k)[n];
      if (!b || b.k !== a.k || a.lay.some((v, j) => v !== b.lay[j])) moved.push(a.k + ' ' + a.lay.join(',') + ' > ' + (b ? b.lay.join(',') : '-'));
      if (a.word && b && Math.max(Math.abs(a.at[0] - b.at[0]), Math.abs(a.at[1] - b.at[1])) > 24) far.push(a.k + ' ' + Math.round(a.at[1] - b.at[1]));
      if (a.word && a.op < 0.999) faint.push(a.k + ' ' + a.op.toFixed(2));
    });
    ok('the opening (' + L + '): no first-screen element changes its laid-out place or size from the first paint to 6 s', r.first && moved.length === 0 && errs.length === 0, JSON.stringify({ n: r.first && r.first.length, opened: r.opened, moved: moved.slice(0, 6), errs }));
    ok('the opening (' + L + '): at the first paint every word is fully drawn and within 24 px of where it ends', r.first && far.length === 0 && faint.length === 0, JSON.stringify({ far: far.slice(0, 6), faint: faint.slice(0, 6) }));
    ok('the opening (' + L + '): 5 s after the load it is over (the camera\'s settle gone, the words standing)', !at5.opening && at5.settle === 0 && at5.running === 0 && at5.words > 15, JSON.stringify(at5));
  }

  // ---- (4) a held clock: nothing of the opening plays (the Try button's ring, which turns for ever, left out: see
  //      below)
  {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    await ctx.addInitScript(HELD);
    // The Try button's ring (.try-btn::after, try-ring) turns for ever on the browser's own clock, not the film's: no
    // held clock stops it, so it is no part of what this check proves. It is kept from being an animation at all,
    // from the page's first head on (a style put in as soon as there is a head; at an init script's time there is
    // none yet), as the page itself does for a visitor with motion reduced. The context is not given reduced motion:
    // that would make this check the next one. Paused after the load instead, the ring once differed in the crowd of
    // a whole run: one row of its edge, 166 pixels by at most 3 levels, nothing else on the page; by all signs the
    // browser had not yet painted the just-stopped ring again 0.7 s after the load. Pairs taken while a round of the
    // runner went beside them: paused after the load, 0 of 12 differed (the crowd's fault did not come back on
    // purpose); kept out from the first head, 0 of 24. Only this ring is left out: anything else of the opening that
    // moves still fails the check.
    await ctx.addInitScript(() => {
      const put = () => { if (!document.head) return false; const st = document.createElement('style'); st.textContent = '.try-btn::after{animation:none !important}'; document.head.appendChild(st); return true; };
      if (!put()) { const mo = new MutationObserver(() => { if (put()) mo.disconnect(); }); mo.observe(document, { childList: true, subtree: true }); }
    });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url + CARDS_Q, { waitUntil: 'load' });
    // Both times are counted from the load, not from the start of the request: on a busy machine the load itself can
    // take most of 0.7 s.
    const t0 = Date.now();
    await page.waitForTimeout(Math.max(0, 700 - (Date.now() - t0)));
    const a = await page.screenshot();
    const s = await page.evaluate((S) => ({ off: document.documentElement.hasAttribute('data-no-opening'), entrance: document.getAnimations().filter((x) => /^open-/.test(x.animationName || '')).length, opening: !!window.__inspyxFilm._opening }), MORNING_WORDS);
    await page.waitForTimeout(Math.max(0, 5000 - (Date.now() - t0)));
    const b = await page.screenshot();
    await ctx.close();
    // two pictures that differ are kept (in $FILM_NOTES, else the system's temporary folder), so that a failure can be looked at
    let kept = null;
    if (!a.equals(b)) {
      const fs = require('fs'), path = require('path'), d = process.env.FILM_NOTES || require('os').tmpdir(), n = 'held-opening-' + eng + '-' + process.pid + '-' + Date.now();
      try { fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, n + '-at0.7s.png'), a); fs.writeFileSync(path.join(d, n + '-at5s.png'), b); kept = path.join(d, n + '-*.png'); } catch (e) { kept = 'not kept: ' + e.message; }
    }
    ok('the opening under a held clock: none of it plays, and the page 0.7 s after the load is the page 5 s after it, pixel for pixel (the Try button\'s ring, which turns on the browser\'s clock, kept still from the first paint)', a.equals(b) && s.off && s.entrance === 0 && !s.opening && errs.length === 0, JSON.stringify(Object.assign(s, { same: a.equals(b), kept, errs })));
  }

  // ---- (5) motion reduced, (6) #waitlist: a visitor's own clock
  for (const [name, more, hash] of [['with motion reduced', { reducedMotion: 'reduce' }, ''], ['arriving at #waitlist', {}, '#waitlist']]) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }, more));
    await ctx.addInitScript(HELPERS);
    await ctx.addInitScript(() => {
      window.__mSeen = { opening: false, glow: 1, settle: 0, pics: [] };
      const look = () => {
        const f = window.__inspyxFilm;
        if (f && f._cam) { const s = window.__mSeen; s.opening = s.opening || !!f._opening; s.glow = Math.min(s.glow, f._glowK == null ? 1 : f._glowK); s.settle = Math.max(s.settle, f._settleE || 0); if (s.pics.length === 0) s.pics.push(window.__t.picture()); }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url + CARDS_Q + hash, { waitUntil: 'load' });
    const ent = await page.evaluate((S) => document.getAnimations().filter((a) => /^open-/.test(a.animationName || '')).length, MORNING_WORDS);
    await page.waitForTimeout(3000);
    const r = await page.evaluate(() => { window.scrollTo(0, window.pageYOffset); return Object.assign({}, window.__mSeen, { off: document.documentElement.hasAttribute('data-no-opening'), O: window.__inspyxFilm._O, last: window.__t.picture() }); });
    await ctx.close();
    const same = !hash ? r.pics[0] === r.last : true;
    ok('the opening ' + name + ': the words do not move in and nothing of the film\'s opening plays' + (hash ? '' : ' (the film stands as it ends from its first frame)'),
      ent === 0 && !r.opening && r.glow === 1 && r.settle === 0 && same && (!hash || r.off) && errs.length === 0, JSON.stringify({ entrance: ent, opening: r.opening, glow: r.glow, settle: r.settle, same, off: r.off, errs }));
  }

  // ---- (7) 8 px of scroll from the top moves the truck (held clock; each place rested). The push in from the first
  //      screen is about the cab, which keeps its place on the screen, so the truck's front moves only about 0.3 px
  //      there: it must move at all, and the picture must change.
  {
    const open = opener(browser, url);
    const { ctx, page, errs } = await open(HELD, undefined, { viewport: { width: 393, height: 852 } });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, G = f._G, { picture } = window.__t;
      const at = async (y) => { window.scrollTo(0, y); f.settle(); await f.rest(); const c = f._cv.getBoundingClientRect(), p = f._pt(G.k, G.xF, 0); return { y: c.top + p[1], x: c.left + p[0], pic: picture() }; };
      const a = await at(0), b = await at(8);
      return { dy: Math.round((b.y - a.y) * 100) / 100, dx: Math.round((b.x - a.x) * 100) / 100, pic: a.pic !== b.pic, sy: window.pageYOffset };
    });
    await ctx.close();
    ok('the first 8 px of scroll from the top move the picture: the truck moves on the screen', r.sy === 8 && r.pic && Math.abs(r.dy) + Math.abs(r.dx) >= 0.2 && errs.length === 0, JSON.stringify(r));
  }

  // ---- (8) a thumb's drag of 250 px begun 0.4 s into the opening (a stepped clock that asks for the opening)
  {
    const open = opener(browser, url);
    const { ctx, page, errs } = await open(() => { window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step', opening: true }; }, undefined, { viewport: { width: 393, height: 852 } });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, G = f._G, { frame } = window.__t;
      const truck = () => { const c = f._cv.getBoundingClientRect(), p = f._pt(G.k, G.xF, 0); return [c.left + p[0], c.top + p[1]]; };
      const start = f._opening;
      while (f._opening && f._O < 0.4) { window.__clk += 1000 / 60; await frame(); }
      const O = f._O;
      let y = 0, was = truck(), worst = 0, n = 0, opened = 0;
      for (let i = 0; i < 90; i++) {
        if (y < 250) { y = Math.min(250, y + 250 / 48); window.scrollTo(0, Math.round(y)); }
        window.__clk += 1000 / 60; await frame();
        const now = truck(); worst = Math.max(worst, Math.hypot(now[0] - was[0], now[1] - was[1])); was = now; n++; if (f._opening) opened++;
      }
      return { start, O: Math.round(O * 100) / 100, worst: Math.round(worst * 100) / 100, frames: n, opened, sy: window.pageYOffset };
    });
    await ctx.close();
    ok('a thumb\'s drag begun 0.4 s into the opening moves the street smoothly: the settle and the scroll add up, no frame moves the truck 12 px or more', r.start && r.O >= 0.39 && r.O < 0.45 && r.sy === 250 && r.worst < 12 && r.opened > 10 && errs.length === 0, JSON.stringify(r));
  }

  // ---- (9) the picture behind each word's box, (11) the sky's top row: a stepped clock that asks for the opening,
  //      the words' entrance finished (they stand in their boxes); at rest the same page once the opening is over
  for (const [w, h] of [[393, 852], [375, 667]]) {
    const L = w + 'x' + h;
    const open = opener(browser, url);
    const { ctx, page, errs } = await open(() => { window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step', opening: true }; }, undefined, { viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, cv = f._cv, g = cv.getContext('2d');
      for (const a of document.getAnimations()) if (/^open-/.test(a.animationName || '')) a.finish();
      const look = () => {
        const k = cv.width / cv.clientWidth, cr = cv.getBoundingClientRect(), dim = [];
        for (const e of document.querySelectorAll('.eyebrow, .hero h1 > span, .sub > span, .hero-in > .promise')) {
          const b = e.getBoundingClientRect(), x = Math.max(0, Math.round((b.left - cr.left) * k)), y = Math.max(0, Math.round((b.top - cr.top) * k));
          const d = g.getImageData(x, y, Math.max(1, Math.round(b.width * k)), Math.max(1, Math.round(b.height * k))).data;
          let s = 0, n = 0;
          for (let i = 0; i < d.length; i += 4 * 3) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
          dim.push([(e.textContent || '').trim().slice(0, 14), Math.round(s / n)]);
        }
        const t = g.getImageData(0, 0, cv.width, 1).data, top = [0, 0, 0];
        for (let i = 0; i < t.length; i += 4) for (let j = 0; j < 3; j++) top[j] += t[i + j];
        return { O: Math.round(f._O * 100) / 100, low: dim.reduce((m, x) => (x[1] < m[1] ? x : m), ['', 999]), top: top.map((v) => Math.round(v / (t.length / 4) * 10) / 10) };
      };
      const out = {};
      for (const T of [0.3, 0.6, 1.2, 2.2]) { while (f._opening && f._O < T - 0.001) { window.__clk += 1000 / 60; await frame(); } out[T] = look(); }
      for (let i = 0; i < 300 && (f._opening || i < 60); i++) { window.__clk += 1000 / 60; await frame(); }
      out.rest = look(); out.rest.opening = f._opening;
      return out;
    });
    await ctx.close();
    const dim = ['0.3', '1.2', '2.2', 'rest'].filter((k) => !(r[k].low[1] >= 200));
    ok('the opening (' + L + '): the picture behind each word\'s box is at least 200 of 255 bright at 0.3, 1.2 and 2.2 s and at rest',
      dim.length === 0 && Math.abs(r['0.3'].O - 0.3) < 0.02 && Math.abs(r['2.2'].O - 2.2) < 0.02 && !r.rest.opening && errs.length === 0, JSON.stringify({ dim, at: ['0.3', '1.2', '2.2', 'rest'].map((k) => k + ' ' + r[k].low.join(' ')), errs }));
    const near = (a, b) => a.every((v, j) => Math.abs(v - b[j]) <= 3);
    const was = (MORNING_TOP[eng] || {})[w];
    ok('the opening (' + L + '): the sky\'s top row is the page\'s own sky colour at 0.6 s, at 2.2 s within 3 of its rest, and at rest within 3 of before the opening was made',
      near(r['0.6'].top, [148, 178, 203]) && near(r['2.2'].top, r.rest.top) && was != null && near(r.rest.top, was), JSON.stringify({ at06: r['0.6'].top, at22: r['2.2'].top, rest: r.rest.top, was }));
  }

  // ---- (9b) where the words end just under the trees' tops (a phone's first screen in Safari), the morning mist's veil
  //      lies behind the words and is gone before the man on the roof: its strength at the top of him is at most 4%
  //      at 0.3, 1.2 and 2.2 s and at rest (a long fade below the words laid a fifth of white over him). Loaded twice:
  //      with act=none (he kneels on the roof from the first frame) and at the plain address, where the opening act
  //      plays and he is the man standing (at the door, walking, on the ladder): the veil is gone before whichever man
  //      is drawn.
  for (const [w, h, q] of [[393, 659, 'act=none'], [360, 640, 'act=none'], [393, 659, ''], [360, 640, '']]) {
    const L = w + 'x' + h + (q ? ', ' + q : ', the opening act');
    const open = opener(browser, url);
    const { ctx, page, errs } = await open(() => { window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step', opening: true }; }, undefined, { viewport: { width: w, height: h } }, q);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t;
      const look = () => {
        const v = f._veilNow, m = f._manNow || {}, top = m.roof ? m.roof.top : m.up && m.up.top;
        if (!v || typeof top !== 'number') return { veil: v, top };
        const k = top <= v[0] ? v[2] : top >= v[1] ? 0 : v[2] * (v[1] - top) / (v[1] - v[0]);
        return { at: Math.round(k * 1000) / 1000, full: Math.round(v[2] * 100) / 100, top: Math.round(top * 10) / 10, gone: Math.round(v[1] * 10) / 10 };
      };
      const out = {};
      for (const T of [0.3, 1.2, 2.2]) { while (f._opening && f._O < T - 0.001) { window.__clk += 1000 / 60; await frame(); } out[T] = look(); }
      for (let i = 0; i < 300 && (f._opening || i < 60); i++) { window.__clk += 1000 / 60; await frame(); }
      out.rest = look();
      return out;
    });
    await ctx.close();
    const ks = ['0.3', '1.2', '2.2', 'rest'];
    ok('the opening (' + L + '): the morning mist lies behind the words and is gone before the man (on the roof, or standing in the act) (at most 4% at the top of him at 0.3, 1.2 and 2.2 s and at rest)',
      ks.every((k) => r[k] && r[k].full > 0.1 && r[k].at <= 0.04) && errs.length === 0, JSON.stringify({ r, errs }));
  }

  // ---- (10) the headline: one heading, one text, for a screen reader
  {
    const open = opener(browser, url);
    const { ctx, page, errs } = await open(HELD, undefined, { viewport: { width: 393, height: 852 } });
    const snap = await page.locator('.hero h1').ariaSnapshot();
    const n = await page.evaluate(() => document.querySelectorAll('.hero-in h1, .hero-in [role="heading"]').length);
    await ctx.close();
    ok('the headline is one heading with one text for a screen reader', snap.trim() === '- heading "Run a fully staffed inspection business without hiring anyone." [level=1]' && n === 1 && errs.length === 0, JSON.stringify({ snap, n }));
  }

  // ---- (12) the mailbox belongs to the picture from its first frame: on a stepped clock, from 0.35 s into the opening
  //      and at every frame after, its alpha is 1 wherever it is 1 on the same clock without the opening, and its
  //      place on the screen moves by less than 12 px from one frame to the next
  {
    const walk = async (opening) => {
      const open = opener(browser, url);
      const { ctx, page, errs } = await open((o) => { window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step', opening: o }; }, opening, { viewport: { width: 393, height: 852 } });
      const r = await page.evaluate(async () => {
        const f = window.__inspyxFilm, { frame } = window.__t, out = [];
        const place = () => { const N = f._nearAt; if (!N || !N.mail) return null; const p = f._pt(1.9, N.mail.x, N.mail.y); return p; };
        const start = !!f._opening;
        for (let i = 0; i < 200; i++) { const s = f._nearSeen || {}; out.push({ O: f._O, a: s.mail ? s.mailA : 0, p: place() }); window.__clk += 1000 / 60; await frame(); }
        return { start, out };
      });
      await ctx.close();
      return Object.assign(r, { errs });
    };
    const A = await walk(true), B = await walk(false);
    let n = 0, worst = 0, faded = [];
    for (let i = 0; i < A.out.length; i++) {
      const a = A.out[i], b = B.out[i];
      if (i > 0 && a.p && A.out[i - 1].p) worst = Math.max(worst, Math.hypot(a.p[0] - A.out[i - 1].p[0], a.p[1] - A.out[i - 1].p[1]));
      if (a.O < 0.35 - 0.001) continue;
      n++;
      if (b.a >= 0.999 && !(a.a >= 0.999)) faded.push(a.O.toFixed(2) + ' ' + a.a.toFixed(2));
    }
    ok('the opening (393x852): the mailbox is in the picture from its first frame: from 0.35 s on its alpha is 1 wherever it is 1 without the opening, and no frame moves it 12 px or more',
      A.start && !B.start && n > 150 && faded.length === 0 && worst < 12 && A.errs.length + B.errs.length === 0, JSON.stringify({ frames: n, faded: faded.slice(0, 6), worst: Math.round(worst * 100) / 100, errs: A.errs.concat(B.errs) }));
  }

  // ---- (13) at the first screen's rest the mailbox stands at full strength through the whole of the camera's breath:
  //      10.5 s of a stepped clock (longer than the breath's slowest part), sampled every third frame, its alpha never
  //      under 1, while the camera does breathe (its place on the screen moves)
  for (const [w, h] of [[393, 852], [1440, 900]]) {
    const L = w + 'x' + h;
    const open = opener(browser, url);
    const { ctx, page, errs } = await open(() => { window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step' }; }, null, sized(w, h));
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t;
      let lo = 9, n = 0, x0 = Infinity, x1 = -Infinity;
      for (let i = 0; i < 630; i++) {
        window.__clk += 1000 / 60; await frame();
        if (i % 3) continue;
        const s = f._nearSeen || {}, N = f._nearAt;
        lo = Math.min(lo, s.mail ? s.mailA : 0); n++;
        if (N && N.mail) { const p = f._pt(1.9, N.mail.x, N.mail.y); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
      }
      return { lo: Math.round(lo * 1000) / 1000, n, sway: Math.round((x1 - x0) * 10) / 10, opening: !!f._opening };
    });
    await ctx.close();
    ok('the first screen at rest (' + L + '): the mailbox stands at full strength through the whole of the camera\'s breath (alpha never under 1 over 10.5 s, while it sways with the breath)',
      r.lo >= 0.999 && r.n >= 200 && r.sway > 1 && !r.opening && errs.length === 0, JSON.stringify(Object.assign(r, { errs })));
  }

  // ---- (14) the cloud's shadow glides in and out (CLOUD_SH, _cloudShade), on the stepped clock at rest. No layout
  //      gives the film a canvas of 1100 px or more (the desktop's film card is 538 at most, a phone's canvas is the
  //      phone's width), so the two sizes stand for all. The cloud's own part of the picture is the picture minus the
  //      same page on the same clock with its _cloudShade taken out. (i) Up to 11.9 s the two are the same picture;
  //      (ii) at 60 frames a second from 11 to 16 s, through the seconds in which it leaves and across the start of the
  //      next one, its part of no 40 px cell changes by more than CLOUD_STEP levels from one frame to the next (three
  //      times the largest step measured on the film that glides, 0.487; one that jumps in steps some 29 at once);
  //      (iii) never two are drawn;
  //      and it does come: somewhere along the frames measured it darkens a cell by 3 levels or more (on a wide
//      screen at 16 s it is still under the mist that keeps the words readable, which softens it there).
  for (const [w, h] of [[393, 852], [1440, 900]]) {
    const L = w + 'x' + h, CLOUD_STEP = 1.46;
    const run = async (plan, without) => {
      const open = opener(browser, url);
      const { ctx, page, errs } = await open(STEPPED, undefined, sized(w, h));
      const r = await page.evaluate(async ([plan, without]) => {
        const f = window.__inspyxFilm, { frame } = window.__t, cv = f._cv, g = cv.getContext('2d'), out = [];
        if (without) f._cloudShade = function () { this._cloudNow = []; };
        const at = () => (window.__clk - 5000) / 1000;
        const cells = () => {
          const W = cv.width, H = cv.height, d = g.getImageData(0, 0, W, H).data, nx = Math.ceil(W / 40), ny = Math.ceil(H / 40), s = new Float64Array(nx * ny), n = new Float64Array(nx * ny);
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, k = Math.floor(y / 40) * nx + Math.floor(x / 40); s[k] += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n[k]++; }
          return Array.from(s, (v, k) => Math.round(v / n[k] * 1000) / 1000);
        };
        // plan: [from s, to s, step ms, what to keep]: 'seen' the shadows drawn, 'cells' also the cells and the picture
        for (const [a, b, ms, keep] of plan) {
          while (at() < a - 1e-6) { window.__clk = Math.min(window.__clk + Math.max(ms, 250), 5000 + a * 1000); await frame(); }
          while (at() < b - 1e-6) {
            window.__clk += ms; await frame();
            const q = { t: Math.round(at() * 1000) / 1000, seen: (f._cloudNow || []).length, fine: ms < 20 };
            if (keep === 'cells') { q.cells = cells(); q.pic = window.__t.picture(); }
            out.push(q);
          }
        }
        return { out, opening: !!f._opening };
      }, [plan, without]);
      await ctx.close();
      return Object.assign(r, { errs });
    };
    // first where the first one leaves and the next one sets off (1 s apart), then both pictures on one plan
    const scout = await run([[11, 160, 1000, 'seen']], false);
    const seen = scout.out.filter((q) => q.seen > 0).map((q) => q.t);
    let tLast = null, tNext = null;
    for (let i = 1; i < seen.length; i++) if (seen[i] - seen[i - 1] > 1.5) { tLast = seen[i - 1]; tNext = seen[i]; break; }
    const plan = [[0, 11, 500, 'cells'], [11, 16, 1000 / 60, 'cells']];
    if (tLast != null) plan.push([tLast - 5, tLast + 1, 1000 / 60, 'cells'], [tNext - 2, tNext + 3, 1000 / 60, 'cells']);
    const A = await run(plan, false), B = await run(plan, true);
    let early = [], worst = 0, worstAt = null, two = 0, dark = 0;
    for (let i = 0; i < A.out.length; i++) {
      const a = A.out[i], b = B.out[i];
      if (a.seen > 1) two++;
      if (a.t < 11.9 && (a.pic !== b.pic || a.seen > 0)) early.push(a.t);
      if (a.cells && b.cells) for (let k = 0; k < a.cells.length; k++) dark = Math.max(dark, b.cells[k] - a.cells[k]);
      if (i === 0 || !a.fine || !A.out[i - 1].fine || Math.abs(a.t - A.out[i - 1].t - 1 / 60) > 0.002) continue;
      const a0 = A.out[i - 1].cells, b0 = B.out[i - 1].cells;
      for (let k = 0; k < a.cells.length; k++) { const d = Math.abs((a.cells[k] - b.cells[k]) - (a0[k] - b0[k])); if (d > worst) { worst = d; worstAt = a.t; } }
    }
    ok('the first screen at rest (' + L + '): the cloud\'s shadow glides in from the left edge after 12 s and out over the right edge, never two at once: none of it before 11.9 s, no 40 px cell of the picture changes by more than ' + CLOUD_STEP + ' of 255 from one frame to the next for it (as it comes in, as it leaves, as the next sets off), and it does darken the house',
      early.length === 0 && worst <= CLOUD_STEP && two === 0 && dark >= 3 && tLast != null && tNext > tLast + 2 && !A.opening && A.errs.length + B.errs.length + scout.errs.length === 0,
      JSON.stringify({ early: early.slice(0, 4), worst: Math.round(worst * 1000) / 1000, worstAt, two, dark: Math.round(dark * 10) / 10, last: tLast, next: tNext, frames: A.out.length, errs: A.errs.concat(B.errs, scout.errs).slice(0, 3) }));
  }
}

// ---- the inspector (MAN in home.js: one rig, two poses). The film reports where it drew him this frame, on the
//      screen in CSS px (film._manNow.roof and .attic: his joints, `at` his own origin and `k` px a unit of his).
//      (1) At the clock's start, held, he stands where he stood before the rig was made (pinned below, measured on
//      that film at the same clock, 0.5 px at most): on the roof every joint, in the attic the top of his head, the
//      raised hand and the phone, which the captions' lines end at. (2) Over 6 s of the stepped clock at rest, his
//      work on the roof and his weight in the attic held (film._manWork, film._manSway), only his breath moves him: measured in his own frame (so the camera's breath is taken out), at most 1.5 px on the
//      roof and 3 px in the attic. In the attic the raised hand, its elbow and the phone are left out: the scene
//      places them (the hand's wander), not he. His breath does not move his hip, his weight does: with the weight
//      held his hip stays put (0.5 px), where his weight let go moves it about 2.2 px over these 6 s at 393 x 852,
//      under the 3 px the rest of him may breathe (notes/build/inspector-acts/tools/swayhold.js). (3) With motion
//      reduced he is a still over the same 6 s.
//      At 393 x 852 the roof's joints stand 15.77 px higher than they were measured: the first screen's words end
//      higher on a tall phone (at y 426 instead of 509), and the film's own rule (ayOf's floor) lifts the street with
//      them, the near plane he kneels on by 15.77 px (the trees' plane 13.2, the far plane 7.9), his x and size
//      unchanged; so each y below is the measured one less 15.77 (notes/build/inspector-acts/run2b1c/tools/lift.js).
//      375 x 667 and 1440 x 900 do not move.
const MAN_TODAY = {
  '393x852': { roof: { head: [259.84, 557.52], neck: [263.31, 561.94], pelvis: [274.15, 576.44], knee: [262.42, 581.71], ankle: [276.05, 582.53], shoulder: [265.56, 564.1], elbow: [263.77, 574.92], hand: [253.38, 573.19] }, attic: { top: [276.13, 622.63], hand: [178.78, 697.95], phone: [169.48, 670.07] } },
  '375x667': { roof: { head: [247.94, 411.75], neck: [251.25, 415.96], pelvis: [261.59, 429.8], knee: [250.4, 434.82], ankle: [263.41, 435.61], shoulder: [253.4, 418.03], elbow: [251.69, 428.35], hand: [241.78, 426.7] }, attic: { top: [248.69, 530.5], hand: [173.6, 588.59], phone: [166.43, 567.09] } },
  // 1440 x 900: the wide layout's film fills the window, so he stands elsewhere and larger: these are the places
  // measured before his rig, carried through the camera and the attic's frame as they stand now (the street's zoom
  // 1.3448 times, the attic's 1.3894 times what they were), and his 0.5 px is at the size he was measured at. The
  // attic's three stand 278.89 px further right than they were measured: on a wide screen the attic now stands in
  // the middle of the part the words leave free instead of the window's, at the same size and height (measured on
  // the committed page, unit inspectorRig)
  '1440x900': { scale: { roof: 1.3448, attic: 1.3894 }, roof: { head: [1132.75, 448.43], neck: [1138.9, 456.25], pelvis: [1158.11, 481.96], knee: [1137.32, 491.3], ankle: [1161.48, 492.75], shoulder: [1142.88, 460.08], elbow: [1139.7, 479.26], hand: [1121.31, 476.2] }, attic: { top: [1145.16, 575.91], hand: [966.87, 713.84], phone: [949.86, 662.79] } },
};
// ---- the inspector acts (a part of its own: `acts`), 393 x 852, the clock stepped at 60 fps. On the roof his act is
// the call's: from the ring he stops his work and looks toward the truck (film._callNow.look), and when Mia picks up
// he nods once, then works on (film._actNow: roof, the act that plays; work, how much of his work shows; nod). (a) At
// a thumb's pace into the first moment, resting 6 s: while he looks (film._callNow.look over 0.95, and not yet
// turning back) his work is stopped (at most 0.05 of it shows),
// he nods once (down by at least 0.2 rad), and the act is over within its length + 0.2 s of its start (CALL_ACT: the
// answer at 1.24 s, the nod 0.75 s, back to work 0.55 s). (b) Stopped half-way (scrolled back up 0.6 s into the ring):
// within 0.5 s his work shows again (at least 0.95 of it), and the act is over within its length + 0.2 s. (c) A
// fly-past at eight screens a second from before the call into the office: no act plays (his work never drops under
// 0.95, no nod).
const CALL_ACT = 1.24 + 0.75 + 0.55;
async function inspectorActs(browser, url, ok) {
  const open = opener(browser, url);
  const out = {};
  for (const kind of ['play', 'half', 'fly']) {
    const b = await open(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
    out[kind] = await b.page.evaluate(async (kind) => {
      const f = window.__inspyxFilm, { frame } = window.__t;
      const q = { n: 0, workLook: 0, nodMin: 0, dips: 0, start: null, end: null, back: null, workMin: 1, acts: [] };
      let i = 0, below = false, leftAt = null, lookWas = 0;
      const tick = async (y) => {
        window.__clk += 1000 / 60; window.scrollTo(0, Math.round(y)); await frame(); i++;
        const a = f._actNow || {}, c = f._callNow || {};
        if (a.work == null) return;
        q.n++;
        if ((c.look || 0) > 0.95 && (c.look || 0) >= lookWas) q.workLook = Math.max(q.workLook, a.work);
        lookWas = c.look || 0;
        q.nodMin = Math.min(q.nodMin, a.nod || 0); q.workMin = Math.min(q.workMin, a.work);
        if ((a.nod || 0) < -0.1 && !below) q.dips++;
        below = (a.nod || 0) < -0.1;
        if (a.roof && q.start == null) q.start = i;
        if (a.roof) q.end = i;
        if (a.roof && q.acts.indexOf(a.roof) < 0) q.acts.push(a.roof);
        if (leftAt != null && q.back == null && a.work >= 0.95) q.back = i - leftAt;
      };
      const m0 = f.callMoment(0), y0 = m0 - 200, ease = (t) => t * t * (3 - 2 * t);
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle();
      for (let k = 0; k < 30; k++) await tick(y0);
      if (kind === 'fly') {
        const y1 = f.seqScroll(2, 0.05), per = 8 * innerHeight / 60;
        for (let y = y0; y < y1; y += per) await tick(y);
        for (let k = 0; k < 180; k++) await tick(y1);
        return q;
      }
      for (let k = 1; k <= 30; k++) await tick(y0 + (m0 - y0) * ease(k / 30));
      if (kind === 'play') { for (let k = 0; k < 360; k++) await tick(m0); return q; }
      while (q.start == null || i - q.start < 36) await tick(m0);
      const y2 = m0 - 300;
      for (let k = 1; k <= 15; k++) await tick(m0 + (y2 - m0) * ease(k / 15));
      leftAt = i;
      for (let k = 0; k < 240; k++) await tick(y2);
      return q;
    }, kind);
    out[kind].errs = b.errs.length;
    await b.ctx.close();
  }
  const len = (q) => (q.start == null ? null : Math.round((q.end - q.start + 1) / 60 * 100) / 100);
  const P = out.play, H = out.half, F = out.fly;
  ok('the inspector acts on the roof: at a thumb\'s pace into the call\'s first moment he stops his work while he looks toward the ringing phone (at most 0.05 of it shows), nods once when Mia picks up (down by at least 0.2 rad), and the act is over within ' + CALL_ACT.toFixed(2) + ' + 0.2 s (393x852)',
    P.n > 300 && P.start != null && P.workLook <= 0.05 && P.dips === 1 && P.nodMin <= -0.2 && len(P) <= CALL_ACT + 0.2 && P.acts.join() === 'call' && P.errs === 0,
    JSON.stringify({ workLook: +P.workLook.toFixed(3), dips: P.dips, nodMin: +P.nodMin.toFixed(3), len: len(P), acts: P.acts, errs: P.errs }));
  ok('the inspector acts on the roof: stopped half-way (scrolled back up 0.6 s into the ring) his work shows again within 0.5 s, and the act is over within ' + CALL_ACT.toFixed(2) + ' + 0.2 s (393x852)',
    H.start != null && H.back != null && H.back <= 30 && len(H) <= CALL_ACT + 0.2 && H.errs === 0,
    JSON.stringify({ back: H.back == null ? null : +(H.back / 60).toFixed(2), len: len(H), errs: H.errs }));
  ok('the inspector acts on the roof: a fly-past at eight screens a second through the call plays no act (his work never drops under 0.95, no nod) (393x852)',
    F.n > 100 && F.workMin >= 0.95 && F.dips === 0 && F.nodMin > -0.02 && F.errs === 0,
    JSON.stringify({ workMin: F.workMin, nodMin: F.nodMin, acts: F.acts, errs: F.errs }));
  // (d) In the attic, in his units (film._manNow.attic: `hip`, his belt's middle; `top`, his cap's top; `hand`, the
  // raised hand) and film._actNow (attic, the act; dip; hold; kick; stand, how much of his standing shows). `take`:
  // a thumb into "Okay, now take it." (the third moment), resting 10 s, a touch every 3 s. `rest`: resting between the
  // moments 12 s, a touch every 3 s. `fly`: eight screens a second through the whole conversation. `held`, `still`:
  // a held clock, and motion reduced.
  const A = {};
  for (const kind of ['take', 'rest', 'fly', 'held', 'still']) {
    const b = await open(kind === 'held' ? HELD : STEPPED, undefined, Object.assign({ viewport: { width: 393, height: 852 } }, kind === 'still' ? { reducedMotion: 'reduce' } : {}));
    A[kind] = await b.page.evaluate(async (kind) => {
      const f = window.__inspyxFilm, { frame } = window.__t;
      const u = (k) => { const m = f._manNow.attic; return m && m[k] ? [(m[k][0] - m.at[0]) / m.k, (m[k][1] - m.at[1]) / m.k] : null; };
      const q = { n: 0, f: [] };
      let i = 0;
      const tick = async (y) => {
        if (kind !== 'held') window.__clk += 1000 / 60;
        if (i % 180 === 0) window.dispatchEvent(new Event('pointerdown'));
        window.scrollTo(0, Math.round(y)); await frame(); i++;
        const a = f._actNow || {}, hip = u('hip'), top = u('top'), hand = u('hand');
        if (!hip || a.stand == null) return;
        q.n++; q.q = f._manNow.attic.q; q.f.push([a.attic || '', a.dip, a.hold, a.kick, a.stand, hip[0], top[1], hand[0], hand[1]]);
      };
      if (kind === 'held' || kind === 'still') { window.scrollTo(0, f.talkScroll(0.2)); await frame(); for (let k = 0; k < 4; k++) await tick(f.talkScroll(0.2)); return q; }
      if (kind === 'fly') { const y0 = f.talkScroll(0), y1 = f.talkScroll(1), per = 8 * innerHeight / 60; window.scrollTo(0, y0 - innerHeight); await frame(); for (let y = y0 - innerHeight; y < y1; y += per) await tick(y); for (let k = 0; k < 120; k++) await tick(y1); return q; }
      const y0 = f.talkScroll(kind === 'take' ? 0.3 : 0.45), y1 = f.talkScroll(kind === 'take' ? 0.36 : 0.5);
      window.scrollTo(0, y0); await frame(); f.settle();
      for (let k = 0; k < 30; k++) await tick(y0);
      for (let k = 1; k <= 30; k++) { const t = k / 30; await tick(y0 + (y1 - y0) * t * t * (3 - 2 * t)); }
      q.from = q.f.length;
      for (let k = 0; k < (kind === 'take' ? 600 : 720); k++) await tick(y1);
      return q;
    }, kind);
    A[kind].errs = b.errs.length;
    await b.ctx.close();
  }
  const r2 = (v) => Math.round(v * 100) / 100, col = (q, j, a, b) => q.f.slice(a || 0, b == null ? q.f.length : b).map((x) => x[j]);
  const span = (v) => (v.length ? Math.max(...v) - Math.min(...v) : 0);
  const TODAY = 272 + 1.8 * Math.sin(0.7);
  // his weight: the reach it had (1.8 units each way, a round of 9.5 s), from today's place under a held clock. His
  // pose is drawn in whole steps of `q` (the smallest move worth drawing, about 0.19 units at this size), so 9.5 s
  // later his hips may stand one such step away from where they were, never more.
  const R = A.rest, rh = col(R, 5, R.from), qs = R.q || 0;
  let again = 0;
  for (let j = 570; j < rh.length; j++) again = Math.max(again, Math.abs(rh[j] - rh[j - 570]));
  ok('the inspector acts in the attic: between acts his weight shifts from foot to foot (his hips go at least 3.2 and at most 3.7 of his units, 1.8 each way, one round 9.5 s: the same place 9.5 s later, to one step of his drawing), and nothing plays then (393x852)',
    R.n > 700 && span(rh) >= 3.2 && span(rh) <= 3.7 && qs > 0 && qs < 0.3 && again <= qs + 0.01 && col(R, 0, R.from).every((x) => x === '') && R.errs === 0,
    JSON.stringify({ span: r2(span(rh)), again: r2(again), step: r2(qs), acts: [...new Set(col(R, 0))], errs: R.errs }));
  ok('the inspector acts in the attic: under a held clock and with motion reduced his weight stands where it stood before (his hips at ' + TODAY.toFixed(2) + ' of his units, to 0.2), and nothing plays',
    ['held', 'still'].every((k) => A[k].n > 2 && col(A[k], 5).every((x) => Math.abs(x - TODAY) <= 0.2) && col(A[k], 1).every((x) => x === 0) && A[k].errs === 0),
    JSON.stringify({ held: col(A.held, 5).map(r2), still: col(A.still, 5).map(r2), errs: [A.held.errs, A.still.errs] }));
  // "Okay, now take it.": the flash's frame is the kick's first
  const T = A.take, tf = T.f, fl = tf.findIndex((x) => x[3] > 0);
  const held = fl > 12 ? tf.slice(fl - 12, fl) : [], before = fl > 60 ? tf.slice(fl - 60, fl - 24) : [];
  const handGo = (v) => span(v.map((x) => x[7])) + span(v.map((x) => x[8]));
  const kickUp = fl > 0 ? tf[fl - 1][8] - Math.min(...tf.slice(fl, fl + 18).map((x) => x[8])) : 0;
  const freeAt = fl > 0 ? tf.slice(fl).findIndex((x) => x[2] === 0 && x[3] === 0) : -1;
  ok('the inspector acts in the attic: at "Okay, now take it." his hand stops wandering for the shot (the last 0.2 s before the flash it holds to 0.05 of his units, held fully), the shutter kicks it up at least 1.5 units, and he lets the hold go within 0.9 s of the flash (393x852)',
    fl > 60 && held.every((x) => x[2] >= 0.99) && handGo(held) <= 0.05 && kickUp >= 1.5 && freeAt >= 0 && freeAt <= 54 && T.errs === 0,
    JSON.stringify({ flash: fl, held: r2(handGo(held)), wanderBefore: r2(handGo(before)), kickUp: r2(kickUp), free: freeAt < 0 ? null : r2(freeAt / 60), errs: T.errs }));
  // his cap dips as he speaks: once in that moment (his line; not Spex's answer), and the captions' line ends at it
  // (a dip counts once as it passes 1.2 units, and another only after the cap came back under 0.3)
  let dips = 0, up = true, honest = 0, dipMax = 0;
  for (const x of tf) { if (x[1] > 1.2 && up) { dips++; up = false; } else if (x[1] < 0.3) up = true; dipMax = Math.max(dipMax, x[1]); honest = Math.max(honest, Math.abs(x[6] - 263.7 - x[1])); }
  ok('the inspector acts in the attic: as he says "Okay, now take it." his cap dips (by at least 1.8 of his units) and comes up again, once in the moment (not on Spex\'s answer), and his head\'s top as the captions read it goes with it (to 0.35) (393x852)',
    dipMax >= 1.8 && dips === 1 && honest <= 0.35 && tf[tf.length - 1][1] < 0.05 && T.errs === 0,
    JSON.stringify({ dipMax: r2(dipMax), dips, honest: r2(honest), errs: T.errs }));
  // while a moment plays his standing stands (stand under 0.01: his hips still to 0.02), and comes back after it
  const st = tf.filter((x) => x[4] <= 0.01);
  ok('the inspector acts in the attic: while a moment of the conversation plays his weight stands (his hips still, to 0.02 of his units) and it shifts again once the moment is over (393x852)',
    st.length > 60 && span(st.map((x) => x[5])) <= 0.02 && tf[tf.length - 1][4] === 1 && T.errs === 0,
    JSON.stringify({ frames: st.length, hips: r2(span(st.map((x) => x[5]))), last: tf[tf.length - 1][4], errs: T.errs }));
  const Fa = A.fly;
  ok('the inspector acts in the attic: a fly-past at eight screens a second through the conversation plays no act of his (no kick, no hold, his cap does not dip) (393x852)',
    Fa.n > 30 && col(Fa, 3).every((x) => x === 0) && col(Fa, 2).every((x) => x === 0) && col(Fa, 1).every((x) => x <= 0.05) && Fa.errs === 0,
    JSON.stringify({ n: Fa.n, kick: Math.max(0, ...col(Fa, 3)), hold: Math.max(0, ...col(Fa, 2)), dip: r2(Math.max(0, ...col(Fa, 1))), errs: Fa.errs }));
}
// his work round on the roof (MAN.WORK) and how far each joint goes in it, in his units (see inspectorRig): measured
// on the bytes of MAN.WORK that this file is committed with, after the last change to his work round, by stepping
// MAN.roofPose through one round with and without the work and taking his breath out (the head once stood here at
// 5.12, a number older than the round's last change). The far arm's elbow and hand were measured the same way, on the
// same bytes, by notes/build/inspector-acts/tools/farreach.js: once the check read no joint of that arm, so nothing
// failed however far his far hand reached out as he sits back.
const WORK_S = 5;
const WORK_REACH = { head: 8.44, neck: 6.8, pelvis: 0, knee: 0, ankle: 0, shoulder: 5.68, elbow: 3.28, hand: 3.49, chest: 1.46, back: 1.87, farElbow: 7.02, farHand: 6.69 };
async function inspectorRig(browser, url, ok) {
  const open = opener(browser, url);
  const sized = (w, h) => (w > 900 ? { viewport: { width: w, height: h }, isMobile: false, hasTouch: false } : { viewport: { width: w, height: h } });
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const [w, h] of [[393, 852], [375, 667], [1440, 900]]) {
    const L = w + 'x' + h, T = MAN_TODAY[L];
    // (1)
    const a = await open(HELD, undefined, sized(w, h));
    const now = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t;
      await frame(); const roof = JSON.parse(JSON.stringify(f._manNow.roof || null));
      window.scrollTo(0, f.talkScroll(0.2)); await frame(); await frame();
      return { roof, attic: JSON.parse(JSON.stringify(f._manNow.attic || null)) };
    });
    await a.ctx.close();
    const off = [];
    let most = 0;
    const sc = T.scale || { roof: 1, attic: 1 };
    if (now.roof) for (const k in T.roof) { const d = dist(now.roof[k], T.roof[k]) / sc.roof; most = Math.max(most, d); if (d > 0.5) off.push('roof ' + k + ' ' + d.toFixed(2)); }
    if (now.attic && T.attic) for (const k in T.attic) { const d = dist(now.attic[k], T.attic[k]) / sc.attic; most = Math.max(most, d); if (d > 0.5) off.push('attic ' + k + ' ' + d.toFixed(2)); }
    ok('the inspector (' + L + '): at the clock\'s start he stands where he stood before his rig, to 0.5 px (on the roof every joint; in the attic his head\'s top, the raised hand and the phone)',
      !!now.roof && !!now.attic && !!T.attic && off.length === 0 && a.errs.length === 0,
      JSON.stringify({ most: Math.round(most * 100) / 100, off: off.slice(0, 6), roof: now.roof, attic: now.attic && { top: now.attic.top, hand: now.attic.hand, phone: now.attic.phone }, errs: a.errs.slice(0, 3) }));
    // (2), (3)
    for (const still of [false, true]) {
      const b = await open(STEPPED, undefined, Object.assign(sized(w, h), still ? { reducedMotion: 'reduce' } : {}));
      const r = await b.page.evaluate(async (still) => {
        const f = window.__inspyxFilm, { frame } = window.__t;
        const span = async (key, skip) => {
          let first = null, most = 0, at = null, n = 0, hip = null;
          for (let i = 0; i <= 180; i++) {
            if (i) { window.__clk += 1000 / 30; await frame(); }
            const q = f._manNow[key]; if (!q) continue;
            if (!first) { first = JSON.parse(JSON.stringify(q)); continue; }
            n++;
            for (const k in first) {
              if (k === 'at' || k === 'k' || k === 'light' || skip.indexOf(k) >= 0) continue;
              const d = first.k * Math.hypot((q[k][0] - q.at[0]) / q.k - (first[k][0] - first.at[0]) / first.k, (q[k][1] - q.at[1]) / q.k - (first[k][1] - first.at[1]) / first.k);
              if (d > most) { most = d; at = k; }
              if (k === 'hip') hip = Math.max(hip || 0, d);
            }
          }
          return { most: Math.round(most * 100) / 100, at, n, hip: hip == null ? null : Math.round(hip * 100) / 100 };
        };
        // (the work at the first screen, unheld: each joint's farthest from where it began, in his units, two rounds;
        //  where he is at the same second of the next round; his arms' lengths at every frame. The far arm is not on
        //  film._manNow.roof, so its elbow and hand are read off the pose the film drew, film._roofNow, in his units)
        const work = async () => {
          const q = { far: {}, again: 0, n: 0, limb: [99, 0, 99, 0, 99, 0] }, seen = [];
          const his = () => { const m = f._manNow.roof, p = f._roofNow, o = {}; if (m) for (const k in m) if (Array.isArray(m[k]) && k !== 'at' && k !== 'light') o[k] = [(m[k][0] - m.at[0]) / m.k, (m[k][1] - m.at[1]) / m.k]; if (p) { o.farElbow = p.Ef; o.farHand = p.Wf; } return m && p ? o : null; };
          // (where it began: his plain pose, the round held at its start for one frame)
          f._manWork = 0; window.__clk += 1000 / 30; await frame();
          const ref = his(); f._manWork = null;
          for (let i = 0; i <= 300; i++) {
            if (i) { window.__clk += 1000 / 30; await frame(); }
            const o = his(), p = f._roofNow; if (!o || !p || !ref) continue;
            seen[i] = o; q.n++;
            for (const k in o) { const d = Math.hypot(o[k][0] - ref[k][0], o[k][1] - ref[k][1]); q.far[k] = Math.max(q.far[k] || 0, d); }
            if (i >= 150 && seen[i - 150]) for (const k in o) q.again = Math.max(q.again, Math.hypot(o[k][0] - seen[i - 150][k][0], o[k][1] - seen[i - 150][k][1]));
            const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), l = [len(p.S, p.E) + len(p.Sf, p.Ef), len(p.E, p.W), len(p.Ef, p.Wf)];
            for (let j = 0; j < 3; j++) { q.limb[2 * j] = Math.min(q.limb[2 * j], l[j]); q.limb[2 * j + 1] = Math.max(q.limb[2 * j + 1], l[j]); }
          }
          for (const k in q.far) q.far[k] = Math.round(q.far[k] * 100) / 100;
          q.again = Math.round(q.again * 100) / 100; q.limb = q.limb.map((v) => Math.round(v * 1000) / 1000);
          return q;
        };
        await frame();
        const loop = still ? null : await work();
        if (!still) { f._manWork = 0; f._manSway = Math.sin(0.7); }
        const roof = await span('roof', []);
        window.scrollTo(0, f.talkScroll(0.2)); await frame();
        for (let i = 0; i < 240; i++) { window.__clk += 1000 / 30; await frame(); }
        const attic = await span('attic', ['hand', 'elbowL', 'phone']);
        f._manWork = null; f._manSway = null;
        return { roof, attic, loop };
      }, still);
      await b.ctx.close();
      const lim = still ? [0, 0] : [1.5, 3];
      const loop = r.loop;
      delete r.loop;
      ok(still ? 'the inspector (' + L + '): with motion reduced he is a still (on the roof and in the attic, over 6 s of the clock)'
        : 'the inspector (' + L + '): over 6 s of the clock at rest, with his work on the roof and his weight in the attic held (film._manWork, film._manSway), only his breath moves him (in his own frame, at most 1.5 px on the roof and 3 px in the attic, and he does breathe; his hip in the attic, which his breath does not move, stays put to 0.5 px)',
        r.roof.n > 100 && r.attic.n > 100 && r.roof.most <= lim[0] && r.attic.most <= lim[1] && (still || r.roof.most > 0.1) && r.attic.hip != null && r.attic.hip <= 0.5 && b.errs.length === 0,
        JSON.stringify(Object.assign(r, { errs: b.errs.slice(0, 3) })));
      if (still) continue;
      // His work's reach, measured on MAN (notes/build/inspector-acts/tools/reach.js and farreach.js): each joint's farthest from his
      // plain pose at the same instant over one round, in his units; his breath swings a joint at most 0.7. The far forearm of
      // his plain pose already reaches 14.824 units with his breath (its bone is 14.155): his work may stretch it no
      // further than that.
      const far = Object.keys(WORK_REACH).filter((k) => !(loop.far[k] <= WORK_REACH[k] + 0.75));
      ok('the inspector (' + L + '): his work on the roof at the first screen keeps to its measured reach (each joint at most its reach + 0.75 of his units, his breath\'s whole swing, from his plain pose, the knee, ankle and pelvis still), he does work (his head goes at least 0.8 of its reach), one round is ' + WORK_S + ' s (the same pose 5 s later, to 0.4 units), and his arms keep their bones (upper arms 17.3, the near forearm 14.155, the far one at most 14.83)',
        loop.n > 290 && far.length === 0 && loop.far.head >= 0.8 * WORK_REACH.head && loop.again <= 0.4
          && Math.abs(loop.limb[0] - 34.6) < 0.05 && Math.abs(loop.limb[1] - 34.6) < 0.05 && Math.abs(loop.limb[2] - 14.155) < 0.05 && Math.abs(loop.limb[3] - 14.155) < 0.05 && loop.limb[4] > 13.65 && loop.limb[5] <= 14.83,
        JSON.stringify({ far, reach: loop.far, again: loop.again, limb: loop.limb, n: loop.n }));
    }
  }
  // (4) On the roof his lit side is the sun's: of two points of his vest, in front of his back line and behind it,
  //     the one on the side the sun stands (film._sun.side: 1 on the left, -1 on the right) is the lighter on the
  //     film's own canvas, at the first screen and the call's last moment. At the golden hour he is no longer on the
  //     roof (he climbs down before it), so there the light he is handed (film._roofO) is checked to point the
  //     sun's way. (5) His shadow on the street's ground is his own outline: moved with his rig (a test offset of 8
  //     units, film._manMove), it moves by the same 8 units of the ground, and nothing else of it changes.
  {
    const a = await open(HELD, undefined, { viewport: { width: 393, height: 852 }, deviceScaleFactor: 3 });
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, c = f._cv, d = f._dpr || 1;
      const lum = (p) => {
        const px = c.getContext('2d').getImageData(Math.round(p[0] * d) - 1, Math.round(p[1] * d) - 1, 3, 3).data;
        let s = 0; for (let i = 0; i < px.length; i += 4) s += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
        return Math.round(s / 9 * 10) / 10;
      };
      const go = async (y) => { window.scrollTo(0, Math.max(0, y - 1)); await frame(); window.scrollTo(0, y); await frame(); await frame(); };
      const lit = [];
      for (const [name, y] of [['first screen', 0], ['the call\'s last moment', f.callMoment(2)]]) {
        await go(y);
        const m = f._manNow.roof;
        if (!m) { lit.push({ name, none: true }); continue; }
        const L = m.chest[0] < m.back[0] ? m.chest : m.back, R = L === m.chest ? m.back : m.chest;
        lit.push({ name, side: Math.round(f._sun.side * 100) / 100, left: lum(L), right: lum(R), k: m.k, band: m.band });
      }
      await go(0);
      const man = () => (f._shadowsNow || []).find((q) => q.who === 'man');
      const mid = (pts) => pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
      const s0 = man(), at0 = f._manNow.roof.at;
      f._manMove = { at: [8, 0] }; await go(1); await go(0);
      const s1 = man(), at1 = f._manNow.roof.at;
      f._manMove = null; await go(1); await go(0);
      const s2 = man();
      const m0 = s0 && mid(s0.shade), m1 = s1 && mid(s1.shade);
      // (last: with the clock held he stays down once he has climbed down, see _world)
      const s4 = f._scn.find((x) => x.n === 4);
      await go(Math.round(s4.top - f._V + 900));
      // (4.69: the film time of the evening's pose, which only decides whether his phone rings)
      const gold = { side: Math.round(f._sun.side * 100) / 100, onRoof: !!f._manNow.roof, light: f._roofO(0, 4.69).light };
      return { lit, gold, cast: s0 && s1 ? { moved: [m1[0] - m0[0], m1[1] - m0[1]].map((v) => Math.round(v * 1000) / 1000), n: [s0.shade.length, s1.shade.length], back: !!s2 && JSON.stringify(s2.shade) === JSON.stringify(s0.shade), him: [at1[0] - at0[0], at1[1] - at0[1]].map((v) => Math.round(v * 100) / 100) } : null };
    });
    await a.ctx.close();
    ok('the inspector on the roof: his lit side is the sun\'s side, at the first screen and the call\'s last moment (the lighter of two points of his vest is on the side the sun stands), and at the golden hour the light he is handed points the sun\'s way',
      r.lit.length === 2 && r.lit.every((q) => !q.none && Math.abs(q.side) > 0.3 && (q.left - q.right) * q.side > 2) && r.gold.side < -0.3 && r.gold.light[0] * r.gold.side < 0 && a.errs.length === 0,
      JSON.stringify({ lit: r.lit, gold: r.gold, errs: a.errs.slice(0, 3) }));
    // (4b) The sun on his cloth (film._manNow.roof.band, its strength) comes with his size: none at the first
    //      screen's (some 37 px tall there, where it could only be a scratch), some at the call's last moment.
    ok('the inspector on the roof: the sun on his cloth comes with his size (none at the first screen, where he is small; some at the call\'s last moment)',
      r.lit.length === 2 && !r.lit[0].none && !r.lit[1].none && r.lit[0].band === 0 && r.lit[1].band > 0.03 && a.errs.length === 0,
      JSON.stringify({ lit: r.lit.map((q) => ({ name: q.name, k: q.k, band: q.band })), errs: a.errs.slice(0, 3) }));
    ok('the inspector on the roof: his shadow on the street\'s ground is his own outline and moves with his rig (an offset of 8 units moves it by 8 units of the ground, and it comes back)',
      !!r.cast && Math.abs(r.cast.moved[0] - 8) < 0.01 && Math.abs(r.cast.moved[1]) < 0.01 && r.cast.n[0] >= 6 && r.cast.back && r.cast.him[0] > 1 && a.errs.length === 0,
      JSON.stringify({ cast: r.cast, errs: a.errs.slice(0, 3) }));
  }
  // (6) In the attic his rim is the light that reaches him (film._manNow.attic.light): faint and cold in the dark
  //     before Spex's light, stronger once the work light is on, and at its strongest and white in the flash, the
  //     brightest of these moments, falling back in the frames after it.
  {
    const seen = [];
    for (const [name, at, pose] of [['the dark', 0.159, null], ['the work light', 0.319, null], ['the flash', 0.401, { flash: 0.08 }], ['after the flash', 0.401, { flash: 0.4 }]]) {
      const c = await open((p) => { window.__inspyxClock = { now: () => 5000, mode: 'hold', pose: p || undefined }; }, pose);
      const l = await c.page.evaluate(async (at) => {
        const f = window.__inspyxFilm, { frame } = window.__t;
        window.scrollTo(0, f.talkScroll(at)); await frame(); await frame();
        return f._manNow.attic ? f._manNow.attic.light || null : null;
      }, at);
      seen.push({ name, l, errs: c.errs.slice(0, 3) });
      await c.ctx.close();
    }
    const [dk, wk, fl, af] = seen.map((q) => q.l);
    ok('the inspector in the attic: his rim follows the light that reaches him (stronger once the work light is on than in the dark before it; strongest and white in the flash, and less in the frames after it)',
      !!(dk && wk && fl && af) && dk.torch === 0 && wk.torch === 1 && wk.rim > dk.rim + 0.15 && fl.flash > 0.5 && fl.white >= 250 && fl.rim > wk.rim && fl.rim > af.rim && seen.every((q) => q.errs.length === 0),
      JSON.stringify(seen));
  }
}

// ---- the man standing (a part of its own: `upright`; MAN.upPose, MAN.walkPose and the poses at the truck's door, on
//      the ladder and in the cab, and the film's door for tools, film._manUp). (1) His walk, asked of the rig itself
//      (MAN, read from the page's home.js; no page needed), walks of 40, 100 and 160 of his units at 60 frames a
//      second: (a) a foot's heel or ball that is on the ground stays where it touched it, to 1.5 px at twice his size
//      on a 393 px phone (1.546 px a unit), and while a foot is down one of them is on the ground; (b) no joint turns
//      more than 12 degrees from one frame to the next; (c) each bone keeps its length to half a unit. (2) The poses
//      at the door, on the ladder and in the cab keep the bones' lengths, to half a unit (the ladder's in depth too).
//      (3) With the door for tools unset the film draws nothing of him standing (film._manNow.up, what it reports of
//      him, stays empty) at the first screen, at the call's moments, in the office, in the attic, at the evening's
//      pose and at the page's end, on both sizes of screen. (4) With it set to walk him along the kerb, every foot
//      that is down is drawn on the ground where the street's ground is drawn there (film._gp), to 1.5 px, at
//      393 x 852. (5) Walking, he is a moment playing: under a clock stepped 1/60 s at a time, with the page left
//      alone on the first screen, the film draws him at every step, and he has moved at every one. (6) What he holds
//      is drawn where he holds it: the handle's own dark under and beside his fingers, a rail's own colour running on
//      above each fist; and seated, his head and shoulder are inside the cab's glass. The handle's, the ladder's, the
//      seat's and the glass's numbers are read out of home.js, as MAN is: this check carries none of its own.
//      (7) Walking through depth along the film's ways, as the opening's camera settles and pushes in: his feet on
//      the ground they stand on and staying put there, his shadow's feet on that ground, his legs' bones whole and
//      turning little a frame but where he turns about (once a way), his size the ground's at his depth, and drawn
//      in front of the truck exactly past half its depth.
const UP_PX = 2 * 0.773;
// (how far inside the cab's glass his cap's top, his head and his shoulder are at least, in his units: the cap's top
// is about a unit under the glass's top, his shoulder near two over its bottom; at less, his head would be cut by the
// window's frame or his shoulders lost below it)
const CAB_ROOM = 0.6;
// (the handle's dark against the door's paint beside it, and a rail's colour against the wall beside it, at least, in
// levels of the most different channel: the handle is near black on a white door; the ladder's grey is near the
// siding's, so a rail is read as the mean of a run of pixels above the fist)
const HANDLE_SEEN = 60, RAIL_SEEN = 4, RAIL_SAME = 6;
// (walking through depth: his shadow's foot from the ground his foot stands on, in px, as the lead's measure asks; his
// size against the ground's scale at his depth, in px over his height, and its change from one frame to the next, as
// a share: a larger change reads as a jolt; how far apart his ankles may be, in his units, in the one frame he turns
// about: there his legs pass each other, and a gap beyond this reads as his feet swapping places)
const DEPTH_SHADOW_PX = 2, DEPTH_SIZE_PX = 0.5, DEPTH_SIZE_STEP = 0.005, DEPTH_TURN_GAP = 8;
// (on the ladder and the roof: how much further a joint may move in one frame than in both frames beside it, in his
// units: a smooth move speeds up and slows down over frames, a pose that does not meet the next at a join moves a joint
// in one frame alone; half a unit is under a pixel at twice his size on a 393 px phone, and an elbow swinging as its
// fist stops on the rail reaches 0.42)
const JOIN_JUMP = 0.5;
// (his arms from behind, off the rails: a fist no further out than its shoulder by ARM_OUT units, an elbow by
// ELBOW_OUT, so the hands rise before him with the elbows bent and not out like wings; hanging at his side, the upper
// arm at most HANG_OUT degrees out from straight down, as a standing man's arm hangs)
const ARM_OUT = 3, ELBOW_OUT = 9, HANG_OUT = 15;
async function upright(browser, url, ok) {
  const src = await (await fetch(new URL('assets/home.js', url))).text();
  const a0 = src.indexOf('var MAN = (function () {'), b0 = src.indexOf('\n})();', src.indexOf('\nreturn { roof: roof,', a0));
  let MAN = null;
  try { MAN = new Function(src.slice(a0, b0 + 6) + '\nreturn MAN;')(); } catch (e) { ok('the man standing: his rig can be read from home.js', false, e.message); return; }
  // (the film's own numbers for what he stands on and holds)
  const K = {};
  for (const n of ['TRUCK_HANDLE', 'LADDER', 'CAB_GLASS', 'CAB_SEAT']) {
    const m = src.match(new RegExp('\\nvar ' + n + ' = ([^;]+);'));
    try { K[n] = new Function('return ' + m[1])(); } catch (e) { ok('the man standing: ' + n + ' can be read from home.js', false, String(e && e.message)); return; }
  }
  const UP = MAN.UP, d2 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], (p[2] || 0) - (q[2] || 0));
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), ang = (u, v) => Math.atan2(v[1] - u[1], v[0] - u[0]);
  // (every comparison here is written so that a value that is not a number fails it)
  const walk = { slide: 0, air: 0, jump: 0, jumpAt: '', len: 0, frames: 0, nan: 0 };
  for (const D of [40, 100, 160]) {
    const w = MAN.walkPlan(D), seen = [{}, {}];
    let prev = null;
    for (let i = 0; i <= Math.ceil((w.dur + 0.3) * 60); i++) {
      const t = i / 60, p = MAN.walkPose(w, t, 0.5 * Math.sin(t * 1.3));
      walk.frames++;
      for (const [A, B, n] of [[p.Hj, p.Kn, UP.thigh], [p.Kn, p.An, UP.shin], [p.Hf, p.Knf, UP.thigh], [p.Knf, p.Anf, UP.shin], [p.S, p.E, UP.arm[0]], [p.E, p.W, UP.arm[1]], [p.Sf, p.Ef, UP.arm[0]], [p.Ef, p.Wf, UP.arm[1]]]) walk.len = Math.max(walk.len, Math.abs(d2(A, B) - n));
      // (a) which of each boot's two points touch its ground (y 0, the far foot's y UP.farHip[1]), and since when where
      [[p.An, p.th, 0], [p.Anf, p.thf, UP.farHip[1]]].forEach(([A, th, g], j) => {
        let any = false;
        for (const k of ['heel', 'ball']) {
          const c = MAN.bootPt(A, th, UP[k]), on = Math.abs(c[1] - g) < 0.05;
          if (on) { any = true; if (!seen[j][k]) seen[j][k] = c; walk.slide = Math.max(walk.slide, d2(c, seen[j][k]) * UP_PX); } else seen[j][k] = null;
        }
        if (p.feet[j].down && !any) walk.air++;
      });
      // (b) the joints' angles: hips, knees, feet, shoulders, elbows, the trunk and the head
      const g = { hipN: ang(p.Hj, p.Kn), kneeN: ang(p.Kn, p.An) - ang(p.Hj, p.Kn), footN: p.th, hipF: ang(p.Hf, p.Knf), kneeF: ang(p.Knf, p.Anf) - ang(p.Hf, p.Knf), footF: p.thf,
        shN: ang(p.S, p.E), elN: ang(p.E, p.W) - ang(p.S, p.E), shF: ang(p.Sf, p.Ef), elF: ang(p.Ef, p.Wf) - ang(p.Sf, p.Ef), trunk: Math.atan2(p.ux, -p.uy), head: p.look };
      if (prev) for (const k in g) { const j = Math.abs(wrap(g[k] - prev[k])) * 180 / Math.PI; if (!Number.isFinite(j)) walk.nan++; else if (j > walk.jump) { walk.jump = j; walk.jumpAt = k + ' at ' + t.toFixed(3) + ' s of ' + D; } }
      prev = g;
    }
  }
  const W = JSON.stringify({ slidePx: +walk.slide.toFixed(3), downInAir: walk.air, jumpDeg: +walk.jump.toFixed(2), jumpAt: walk.jumpAt, notANumber: walk.nan, boneOff: +walk.len.toFixed(3), frames: walk.frames });
  ok('the man standing: walking, a heel or a ball of his that is on the ground stays where it touched it (at most 1.5 px at twice his size on a 393 px phone), and a foot that is down always has one of them on it (walks of 40, 100 and 160 units, 60 frames a second)', walk.slide <= 1.5 && walk.air === 0, W);
  ok('the man standing: walking, no joint of his turns more than 12 degrees from one frame to the next (60 frames a second)', walk.jump <= 12 && walk.nan === 0, W);
  ok('the man standing: walking, each of his bones keeps its length to half a unit', walk.len <= 0.5, W);
  // (2) the poses as the film places them (_upPlace: the handle, the seat and the ladder from its own numbers)
  const open = opener(browser, url);
  const sized = (w, h) => (w > 900 ? { viewport: { width: w, height: h }, isMobile: false, hasTouch: false } : { viewport: { width: w, height: h } });
  const pz = await open(HELD, undefined, sized(393, 852));
  const placed = await pz.page.evaluate(() => {
    const f = window.__inspyxFilm, out = [];
    for (const br of [-1, 0, 1]) {
      for (const pose of ['door', 'cab']) { f._manUp = { pose, br }; const u = f._upPlace(); out.push([pose, u && u.p]); }
      for (const up of [1, -1]) for (const rung of [0, 3, 7]) { f._manUp = { pose: 'ladder', rung, up, br }; const u = f._upPlace(); out.push(['ladder', u && u.p]); }
    }
    f._manUp = null;
    return out;
  });
  await pz.ctx.close();
  const off = [];
  const side = (name, p) => { for (const [A, B, n, k] of [[p.Hj, p.Kn, UP.thigh, 'thigh'], [p.Kn, p.An, UP.shin, 'shin'], [p.Hf, p.Knf, UP.thigh, 'far thigh'], [p.Knf, p.Anf, UP.shin, 'far shin'], [p.S, p.E, UP.arm[0], 'upper arm'], [p.E, p.W, UP.arm[1], 'forearm'], [p.Sf, p.Ef, UP.arm[0], 'far upper arm'], [p.Ef, p.Wf, UP.arm[1], 'far forearm']]) { const e = Math.abs(d2(A, B) - n); if (!(e <= 0.5)) off.push(name + ' ' + k + ' ' + e.toFixed(2)); } };
  for (const [pose, p] of placed) {
    if (!p) { off.push(pose + ' not placed'); continue; }
    if (pose !== 'ladder') side(pose, p);
    else {
      const L = p.d3;
      for (const [A, B, n, k] of [[L.HL, L.KL, UP.thigh, 'left thigh'], [L.KL, L.AL, UP.shin, 'left shin'], [L.HR, L.KR, UP.thigh, 'right thigh'], [L.KR, L.AR, UP.shin, 'right shin'], [L.SL, L.EL, UP.arm[0], 'left upper arm'], [L.EL, L.WL, UP.arm[1], 'left forearm'], [L.SR, L.ER, UP.arm[0], 'right upper arm'], [L.ER, L.WR, UP.arm[1], 'right forearm']]) { const e = Math.abs(d3(A, B) - n); if (!(e <= 0.5)) off.push('ladder ' + k + ' ' + e.toFixed(2)); }
    }
  }
  ok('the man standing: at the truck\'s door, in the cab and on the ladder (seen from behind, in depth) each of his bones keeps its length to half a unit', placed.length === 24 && off.length === 0, JSON.stringify(off.slice(0, 6)));
  // (3), (4)
  const drawn = [];
  for (const [w, h] of [[393, 852], [1440, 900]]) {
    const a = await open(HELD, undefined, sized(w, h));
    const r = await a.page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, out = [];
      const end = document.documentElement.scrollHeight - innerHeight;
      const at = [['first screen', 0], ['call 0', f.callMoment(0)], ['call 1', f.callMoment(1)], ['call 2', f.callMoment(2)], ['call 3', f.callMoment(3)], ['office', f.deskScroll(0.6)], ['attic', f.talkScroll(0.2)], ['attic late', f.talkScroll(0.8)], ['evening', Math.round(f._scn.find((x) => x.n === 4).top - f._V + 900)], ['last scene', end]];
      // (past Last 1 the report's moment brings him out by itself, marked act: 'home' (the report's pages): there he
      //  may be drawn only as that act's man, never a tool's pose)
      for (const [n, y] of at) { window.scrollTo(0, y); await frame(); await frame(); const home = f._manUp && f._manUp.act === 'home' && f._repNow && f._repNow.on[0]; if (!home && (f._manNow.up || f._manUp)) out.push(n); }
      return out;
    });
    await a.ctx.close();
    for (const n of r) drawn.push(w + 'x' + h + ' ' + n);
    if (a.errs.length) drawn.push('errors: ' + a.errs.slice(0, 2).join(' | '));
  }
  ok('the man standing: with the door for tools unset the film draws nothing of him standing (film._manNow.up stays empty) at the first screen, the call\'s four moments, the office, the attic, the evening\'s pose and the page\'s end (393x852, 1440x900)', drawn.length === 0, JSON.stringify(drawn));
  const b = await open(HELD, undefined, sized(393, 852));
  const feet = await b.page.evaluate(async () => {
    const f = window.__inspyxFilm, out = { most: 0, n: 0, none: 0 };
    for (let i = 0; i <= 120; i += 2) {
      f._manUp = { pose: 'walk', path: [[-235, 286], [-160, 286]], t: i / 60 }; f.settle();
      const u = f._manNow.up; if (!u) { out.none++; continue; }
      for (const ft of u.feet) if (ft.down) { out.n++; out.most = Math.max(out.most, Math.hypot(ft.at[0] - ft.ground[0], ft.at[1] - ft.ground[1])); }
    }
    f._manUp = null; f.settle();
    return out;
  });
  await b.ctx.close();
  ok('the man standing: walked along the kerb through the door for tools, every foot that is down is drawn on the street\'s ground where it is drawn (film._gp), to 1.5 px (393x852)', feet.none === 0 && feet.n > 40 && feet.most <= 1.5, JSON.stringify({ mostPx: Math.round(feet.most * 100) / 100, feetDown: feet.n, notDrawn: feet.none, errs: b.errs.slice(0, 2) }));
  // (4b) in his poses what he stands on and holds is where it is drawn: a foot an inch off the street, a hand beside
  // the handle or the rail reads at once as a man pasted on, not standing there
  const meets = [];
  for (const [w, h] of [[393, 852], [1440, 900]]) {
    const m = await open(HELD, undefined, sized(w, h));
    const r = await m.page.evaluate(({ K, CAB_ROOM }) => {
      const f = window.__inspyxFilm, G = f._G, d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), out = [];
      // (how far a point is inside the cab's glass, px: the least of its distances to the glass's edges, inward)
      const gl = K.CAB_GLASS.map((p) => f._pt(G.k, G.xF + p[0], G.yG + p[1]));
      const turn = Math.sign(gl.reduce((a, p, i) => { const q = gl[(i + 1) % gl.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0));
      const inside = (p) => Math.min(...gl.map((a, i) => { const b = gl[(i + 1) % gl.length], ex = b[0] - a[0], ey = b[1] - a[1]; return turn * ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / -Math.hypot(ex, ey); }));
      for (const q of [{ pose: 'door' }, { pose: 'door', br: 0.5 }, { pose: 'cab' }, { pose: 'ladder', rung: 1, up: 1 }, { pose: 'ladder', rung: 3, up: -1, br: 0.5 }]) {
        f._manUp = q; f.settle();
        const u = f._manNow.up, n = q.pose + (q.up ? ' ' + q.rung + '/' + q.up : '') + (q.br ? ' br' : '');
        if (!u) { out.push([n, 'not drawn']); continue; }
        // (at the door both feet stand on the street, in the cab both boots on the cab's floor; every comparison fails
        // on a value that is not a number)
        if (q.pose !== 'ladder') {
          if (!(u.feet && u.feet.length === 2 && u.feet.every((ft) => ft.down))) out.push([n, 'not both feet down']);
          else u.feet.forEach((ft, i) => { const e = d(ft.at, ft.ground); if (!(e <= 1.5)) out.push([n, 'foot ' + i + ' off ' + (q.pose === 'cab' ? "the cab's floor" : 'the ground'), String(+e.toFixed(2))]); });
        }
        // (the fingers to 1.5 px at his own size 1 or under: a wide screen draws him larger, his gap with him)
        if (q.pose === 'door' && !(u.handle && d(u.fingers, u.handle) <= 1.5 * Math.max(1, u.k))) out.push([n, 'fingers off the handle', u.handle ? String(+d(u.fingers, u.handle).toFixed(2)) : null]);
        // (the seat is not drawn: he is placed at the seat's point, and this holds that he is placed there)
        if (q.pose === 'cab' && !(u.seat && d(u.hip, u.seat) <= 1.5)) out.push([n, "hip not at the seat's point"]);
        // (seated, his cap's top, his head and his shoulder inside the glass by CAB_ROOM of his units)
        if (q.pose === 'cab') [['cap', [u.head[0], u.top]], ['head', u.head], ['shoulder', u.shoulder]].forEach(([k, p]) => { const e = p && inside(p); if (!(e >= CAB_ROOM * u.k)) out.push([n, k + ' not inside the glass', String(e && +e.toFixed(2))]); });
        if (q.pose === 'ladder') {
          if (!u.rails) { out.push([n, 'no rails']); continue; }
          [u.handL[0] - u.rails[0], u.handR[0] - u.rails[1]].forEach((v, i) => { if (!(Math.abs(v) <= 1.5)) out.push([n, 'hand ' + i + ' off its rail', String(+v.toFixed(2))]); });
          [u.footL[1] - u.rungs[0], u.footR[1] - u.rungs[1]].forEach((v, i) => { if (!(Math.abs(v) <= 1.5)) out.push([n, 'foot ' + i + ' off its rung', String(+v.toFixed(2))]); });
        }
      }
      f._manUp = null; f.settle();
      return out;
    }, { K, CAB_ROOM });
    for (const x of r) meets.push(w + 'x' + h + ' ' + x.join(' '));
    if (m.errs.length) meets.push('errors: ' + m.errs.slice(0, 2).join(' | '));
    await m.ctx.close();
  }
  ok('the man standing: at the truck\'s door his feet are on the street\'s ground and his fingers on the handle, in the cab his boots on the cab\'s floor, his hip at the seat\'s point he is placed by and his cap, head and shoulder inside the glass, on the ladder each hand on its rail and each foot on its rung, as they are drawn, to 1.5 px (the door for tools; 393x852, 1440x900)', meets.length === 0, JSON.stringify(meets.slice(0, 6)));
  // (5) walking, he is a moment playing: under a stepped clock, on the first screen with the page left alone, the film
  //     draws a frame at every step of 1/60 s while he walks, not at the slower pace of what only lives by itself
  const c = await open(STEPPED, undefined, sized(393, 852));
  const pace = await c.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, out = { steps: 0, missed: 0, still: 0 };
    for (let i = 0; i < 30; i++) { window.__clk += 1000 / 60; await frame(); }
    const t0 = window.__clk;
    // (the door for tools is set, then a frame settled, as its contract in home.js says; from then on the walk alone
    // must keep the film drawing)
    f._manUp = { pose: 'walk', path: [[-256, 286], [-96, 286]], get t() { return 0.8 + (window.__clk - t0) / 1000; } };
    f.settle(); await frame();
    let fc = f._fc, hip = f._manNow.up && f._manNow.up.hip;
    for (let i = 0; i < 60; i++) {
      window.__clk += 1000 / 60; await frame(); out.steps++;
      if (f._fc === fc) out.missed++;
      const h = f._manNow.up && f._manNow.up.hip;
      if (!h || !hip || (h[0] === hip[0] && h[1] === hip[1])) out.still++;
      fc = f._fc; hip = h;
    }
    f._manUp = null; f.settle();
    return out;
  });
  await c.ctx.close();
  ok('the man standing: walking (the door for tools, the clock stepped 1/60 s at a time, the page left alone on the first screen), the film draws him at every step and he has moved at every one (393x852)', pace.steps === 60 && pace.missed === 0 && pace.still === 0, JSON.stringify(Object.assign(pace, { errs: c.errs.slice(0, 2) })));
  // (6) what he holds is drawn where he holds it, in the picture: a hand an inch from the handle or a fist beside the
  //     rail reads as a man pasted on. The handle's and the rails' places are the film's numbers (K), not his report.
  const pic = [], seen = [];
  for (const [w, h] of [[393, 852], [1440, 900]]) {
    const m = await open(HELD, undefined, sized(w, h));
    const r = await m.page.evaluate(({ K, HANDLE_SEEN, RAIL_SEEN, RAIL_SAME }) => {
      const f = window.__inspyxFilm, G = f._G, g = f._cv.getContext('2d'), dp = f._dpr, out = [], meas = {};
      const px = (p) => Array.from(g.getImageData(Math.round(p[0] * dp), Math.round(p[1] * dp), 1, 1).data.slice(0, 3));
      const diff = (a, b) => (a && b ? Math.max(...a.map((v, i) => Math.abs(v - b[i]))) : NaN);
      const T = K.TRUCK_HANDLE, L = K.LADDER, tk = (x, y) => f._pt(G.k, G.xF + x, G.yG + y);
      // the handle: its middle against the door's paint above and below it, without him; with him, the pixels at his
      // fingers' ends and at the handle's free front end are the handle's dark, not the door's paint nor his skin
      f._manUp = null; f.settle();
      const mid = T[1] + T[3] / 2, hc = px(tk(T[0] + T[2] / 2, mid)), door = px(tk(T[0] + T[2] / 2, T[1] - 2.5)), hv = Math.min(diff(hc, door), diff(hc, px(tk(T[0] + T[2] / 2, T[1] + T[3] + 2.5))));
      f._manUp = { pose: 'door' }; f.settle();
      const u = f._manNow.up, fing = u && diff(px(u.fingers), door), front = diff(px(tk(T[0] + 1.5, mid)), door);
      meas.handle = { againstDoor: hv, fingers: fing, front };
      if (!(hv >= HANDLE_SEEN)) out.push('the handle is not drawn where its numbers put it (' + hv + ')');
      if (!(fing >= hv / 2)) out.push('under his fingers is not the handle (' + fing + ' of ' + hv + ')');
      if (!(front >= hv / 2)) out.push('beside his fingers is not the handle (' + front + ' of ' + hv + ')');
      // the rails: above each fist (from 5 to 13 units over its middle, not past the rail's top) the mean of the rail's
      // own column against the wall 3.5 units outside it and the wall midway between the rails (the lesser; the
      // rail's own wall shadow lies just inside it), without him, so a rail drawn beside its place shows as wall on
      // one side; with him that column is as it was without
      meas.rails = [];
      // (the lowest rung going up and the highest his hands still reach the rails from, going down: on a phone the
      // rail reads weakest against the wall in between, where a rung runs through both columns)
      for (const q of [{ pose: 'ladder', rung: 0, up: 1 }, { pose: 'ladder', rung: 4, up: -1, br: 0.5 }]) {
        f._manUp = q; f.settle();
        const v = f._manNow.up;
        if (!v || !v.handL) { out.push('on the ladder ' + q.rung + '/' + q.up + ' he is not drawn'); continue; }
        const fy = [v.handL, v.handR].map((hd) => (hd[1] - f._pt(1, 0, 0)[1]) / f._cam.z);   /* (each fist's height in the ladder's units) */
        const col = (x, y0) => { const a = [0, 0, 0]; let n = 0; for (let y = y0 - 5; y >= Math.max(y0 - 13, L.top + 1); y -= 1) { const c = px(f._pt(1, x, y)); for (let j = 0; j < 3; j++) a[j] += c[j]; n++; } return n ? a.map((s) => s / n) : null; };
        const runs = () => [0, 1].map((i) => { const y0 = fy[i]; return { rail: col(L.rail[i], y0), wall: col(L.rail[i] + (i ? 3.5 : -3.5), y0), wallIn: col((L.rail[0] + L.rail[1]) / 2, y0) }; });
        const withHim = runs();
        f._manUp = null; f.settle();
        const bare = runs();
        [0, 1].forEach((i) => {
          const c = Math.min(diff(bare[i].rail, bare[i].wall), diff(bare[i].rail, bare[i].wallIn)), same = diff(withHim[i].rail, bare[i].rail);
          meas.rails.push({ q: q.rung + '/' + q.up, fist: i, railVsWall: Math.round(c * 10) / 10, withHim: Math.round(same * 10) / 10 });
          if (!(c >= RAIL_SEEN)) out.push('rail ' + i + ' is not drawn under the fist (' + q.rung + '/' + q.up + ', ' + c.toFixed(1) + ')');
          if (!(same <= RAIL_SAME)) out.push('rail ' + i + ' is covered above the fist (' + q.rung + '/' + q.up + ', ' + same.toFixed(1) + ')');
        });
      }
      f._manUp = null; f.settle();
      return { out, meas };
    }, { K, HANDLE_SEEN, RAIL_SEEN, RAIL_SAME });
    for (const x of r.out) pic.push(w + 'x' + h + ' ' + x);
    seen.push(Object.assign({ at: w + 'x' + h }, r.meas));
    if (m.errs.length) pic.push('errors: ' + m.errs.slice(0, 2).join(' | '));
    await m.ctx.close();
  }
  ok('the man standing: in the picture, the handle\'s own dark is under and beside his fingers at the truck\'s door, and a rail\'s own colour runs on above each fist on the ladder, each where the film\'s numbers draw it (first screen, 393x852, 1440x900)', pic.length === 0, JSON.stringify({ off: pic.slice(0, 6), seen }));
  // (7) walking through depth along the film's own ways (WAYS, by name), under the opening's clock stepped 1/60 s, so
  //     that the camera settles and pushes in under him as he goes: what he stands on and what he is made of hold in
  //     the picture as they hold on one depth. LAWN, ROW and TRUCK_DEPTH are read out of home.js.
  const LR = src.match(/\nvar LAWN = ([\d.]+), ROW = ([\d.]+)/), TD = src.match(/\nvar TRUCK_DEPTH = ([\d.]+);/);
  if (!LR || !TD) { ok('the man standing: LAWN, ROW and TRUCK_DEPTH can be read from home.js', false); return; }
  const DEPTH = { LAWN: +LR[1], ROW: +LR[2], TD: +TD[1] };
  const ways = [];
  for (const [way, w, h] of [['arrive', 393, 852], ['home', 393, 852], ['arrive', 1440, 900]]) {
    const m = await open(() => { window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step', opening: true }; }, undefined, sized(w, h));
    const r = await m.page.evaluate(async ({ way, UP, DEPTH }) => {
      const f = window.__inspyxFilm, G = f._G, out = { frames: 0, none: 0, slide: 0, slideAt: '', hold: 0, holdAt: '', shadow: 0, shadowAt: '', bone: 0, boneAt: '', turn: 0, turnAt: '', flips: [], gap: [], size: 0, sizeAt: '', dk: 0, where: [] };
      const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), dd = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const most = (k, v, at) => { if (!(v <= out[k])) { out[k] = v; out[k + 'At'] = at; } };
      const t0 = window.__clk;
      f._manUp = { pose: 'walk', way, get t() { return (window.__clk - t0) / 1000; } };
      f.settle(); await window.__t.frame();
      const dur = f._upPlace().plan.dur, held = [null, null];
      let last = null;
      for (let i = 0; i < Math.ceil(dur * 60) + 2; i++) {
        window.__clk += 1000 / 60; await window.__t.frame();
        const u = f._manNow.up, at = ((window.__clk - t0) / 1000).toFixed(3) + ' s';
        if (!u || !u.feet || !u.hipF) { out.none++; last = null; continue; }
        out.frames++;
        const p = f._upPlace().p, cast = f._upCast();
        // his feet: a foot that is down on the ground it stands on; the point it stands on (heel or ball) where it
        // was put down, under the camera as it is now; his shadow's foot at that ground
        u.feet.forEach((ft, j) => {
          if (!ft.down) { held[j] = null; return; }
          most('slide', dd(ft.at, ft.ground), at + ' foot ' + j);
          if (!held[j] || held[j].piv !== ft.piv) held[j] = { piv: ft.piv, on: ft.on };
          most('hold', dd(f._gp(...held[j].on), f._gp(...ft.on)), at + ' foot ' + j);
          most('shadow', cast && cast.foot[j] ? dd(f._gp(cast.foot[j][0], cast.foot[j][1], ft.on[2]), ft.ground) : NaN, at + ' foot ' + j);
        });
        // his legs: each bone its length; each turns little from one frame to the next, but where he turns about
        for (const [a, b, n, k] of [[p.Hj, p.Kn, UP.thigh, 'thigh'], [p.Kn, p.An, UP.shin, 'shin'], [p.Hf, p.Knf, UP.thigh, 'far thigh'], [p.Knf, p.Anf, UP.shin, 'far shin']]) most('bone', Math.abs(dd(a, b) - n), at + ' ' + k);
        const a4 = [ang(u.hip, u.knee), ang(u.knee, u.ankle), ang(u.hipF, u.kneeF), ang(u.kneeF, u.ankleF)];
        // his size: as the ground's at the depth under his hips, and changing little from one frame to the next
        const kg = f._gp(0, u.v, 0)[1] - f._gp(0, u.v, 1)[1], kz = u.k / f._cam.z;
        most('size', Math.abs(1 - kg / u.k) * u.tall, at);
        // in front of the truck once the depth under his hips is past half the truck's depth, among the street's
        // things before (the line itself, where his rounded depth cannot tell, is passed by)
        const line = DEPTH.LAWN + (G.yG - G.swT) / DEPTH.ROW - DEPTH.TD / 2;
        if (!(Math.abs(u.v - line) <= 0.02) && (u.v > line ? 'front' : 'ground') !== u.where) out.where.push(at + ' ' + u.where + ' at ' + u.v);
        if (last) {
          if (u.fs !== last.fs) { out.flips.push(at); out.gap.push(Math.round(Math.abs(u.ankle[0] - u.ankleF[0]) / u.k * 100) / 100); }
          else for (let j = 0; j < 4; j++) most('turn', Math.abs(Math.atan2(Math.sin(a4[j] - last.a4[j]), Math.cos(a4[j] - last.a4[j]))) * 180 / Math.PI, at + ' bone ' + j);
          most('dk', Math.abs(kz / last.kz - 1), at);
        }
        last = { fs: u.fs, a4, kz };
      }
      f._manUp = null; f.settle();
      for (const k of ['slide', 'hold', 'shadow', 'bone', 'turn', 'size']) out[k] = Math.round(out[k] * 1000) / 1000;
      out.dk = Math.round(out.dk * 1e5) / 1e5; out.dur = dur; out.where = out.where.slice(0, 4);
      return out;
    }, { way, UP: { thigh: UP.thigh, shin: UP.shin }, DEPTH });
    ways.push(Object.assign({ way, at: w + 'x' + h, errs: m.errs.slice(0, 2) }, r));
    await m.ctx.close();
  }
  const whole = (x) => x.none === 0 && x.frames >= x.dur * 60 && x.errs.length === 0;
  ok('the man standing: walking through depth along the film\'s ways (arriving and going home, under the opening\'s camera settling and pushing in, the door for tools), a foot that is down is drawn on the ground it stands on and the heel or ball it stands on stays where it was put down, each to 1.5 px, and his shadow\'s foot lies on that ground to ' + DEPTH_SHADOW_PX + ' px (393x852 both ways, 1440x900 arriving)',
    ways.length === 3 && ways.every((x) => whole(x) && x.slide <= 1.5 && x.hold <= 1.5 && x.shadow <= DEPTH_SHADOW_PX), JSON.stringify(ways.map((x) => ({ way: x.way, at: x.at, frames: x.frames, none: x.none, slide: x.slide, slideAt: x.slideAt, hold: x.hold, holdAt: x.holdAt, shadow: x.shadow, shadowAt: x.shadowAt, errs: x.errs }))));
  ok('the man standing: walking through depth, each bone of his legs keeps its length to half a unit and turns no more than 12 degrees from one frame to the next (60 frames a second) but in the one frame he turns about, once on each way, with his ankles passing within ' + DEPTH_TURN_GAP + ' units of each other then (393x852 both ways, 1440x900 arriving)',
    ways.length === 3 && ways.every((x) => whole(x) && x.bone <= 0.5 && x.turn <= 12 && x.flips.length === 1 && x.gap.every((g) => g <= DEPTH_TURN_GAP)), JSON.stringify(ways.map((x) => ({ way: x.way, at: x.at, bone: x.bone, boneAt: x.boneAt, turn: x.turn, turnAt: x.turnAt, flips: x.flips, gap: x.gap }))));
  ok('the man standing: walking through depth, his size is the ground\'s at the depth under his hips to ' + DEPTH_SIZE_PX + ' px over his height, changes by at most ' + (DEPTH_SIZE_STEP * 100) + '% from one frame to the next as the camera holds, and he is drawn in front of the truck exactly where that depth is past half the truck\'s depth (393x852 both ways, 1440x900 arriving)',
    ways.length === 3 && ways.every((x) => whole(x) && x.size <= DEPTH_SIZE_PX && x.dk <= DEPTH_SIZE_STEP && x.where.length === 0), JSON.stringify(ways.map((x) => ({ way: x.way, at: x.at, size: x.size, sizeAt: x.sizeAt, dk: x.dk, where: x.where }))));
  // (8) THE LADDER, THE ROOF AND THE JOURNEYS (MAN.journey, its CLIMB and JOURNEY, the film's LADDER and KNEEL_AT, all
  //     read out of home.js). (a) Asked of the rig, each journey at 60 frames a second: on the ladder every foot the
  //     move has planted (its own `plant`) on its rung's line and where it was put down, each fist that holds (`hold`)
  //     on its rail and under the rail's end; on the roof, standing, every planted sole on the roof's line and where
  //     it was put down; each to 1.5 px at twice his size on a 393 px phone; his bones to half a unit; his trunk his
  //     own (from behind his pelvis to his shoulders' line at 0.83 of it; kneeling, between his own and the aimed
  //     pose's); no joint turning more than 12 degrees a frame but where the view changes, and those changes counted at
  //     the journey's own times; and no joint jumping, at a join of two moves or anywhere, further in one frame than in
  //     the frames on each side of it by more than JOIN_JUMP. (b) The top's last frame is the pose it aims at, every
  //     joint to 0.02 px, with no pose handed in and with the pose of his round of work where he leans deepest.
  //     (c..e) In the film, the door for tools: his size the same in the walk's last frame and on the lowest rung; on
  //     journeys A and B the joints drawn in the last frame those of the film's own kneeling man that frame; and in
  //     every frame of each journey, and after it, exactly one man.
  const KA = src.match(/\nvar KNEEL_AT = ([^;]+);/);
  if (!KA) { ok('the man standing: KNEEL_AT can be read from home.js', false); return; }
  const AT = new Function('return ' + KA[1])(), L = K.LADDER, C = MAN.CLIMB, roofLine = AT[1] - 1, [UA, FA] = UP.arm;
  const pts2 = (p, ks) => ks.map((k) => p[k]);
  const BACK = ['HL', 'HR', 'KL', 'KR', 'AL', 'AR', 'SL', 'SR', 'EL', 'ER', 'WL', 'WR'], SIDE = ['Hj', 'Kn', 'An', 'Hf', 'Knf', 'Anf', 'S', 'E', 'W', 'Sf', 'Ef', 'Wf', 'Pv', 'Nb'], KNEEL = ['Pv', 'Nb', 'Kn', 'An', 'Hp', 'S', 'Sf', 'Np', 'hc', 'G', 'W', 'E', 'Wf', 'Ef'];
  const dir = (u, v) => { const x = v[0] - u[0], y = v[1] - u[1], z = (v[2] || 0) - (u[2] || 0), l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  const aimTrunk = d2(MAN.roofPose({ t: 0 }).Pv, MAN.roofPose({ t: 0 }).Nb);
  const jr = [];
  for (const name of Object.keys(MAN.JOURNEY)) {
    const dur = MAN.journey(name, 0, L, AT, null, 0).dur, n = Math.ceil(dur * 60) + 6;
    const o = { name, dur: Math.round(dur * 1000) / 1000, frames: 0, foot: 0, footAt: '', put: 0, putAt: '', fist: 0, fistAt: '', overEnd: 0, roofFoot: 0, roofAt: '', roofPut: 0, roofPutAt: '', roofFrames: 0, ladderFrames: 0, bone: 0, boneAt: '', trunk: 0, trunkAt: '', turn: 0, turnAt: '', views: [], jump: 0, jumpAt: '', armOut: -1e9, armOutAt: '', elbowOut: -1e9, elbowOutAt: '', hangOut: -1e9, hangOutAt: '', offFrames: 0, hangFrames: 0, nan: 0 };
    const most = (k, v, at) => { if (!Number.isFinite(v)) { o.nan++; return; } if (v > o[k]) { o[k] = v; if ((k + 'At') in o) o[k + 'At'] = at; } };
    let prev = null, put = [null, null], disp = [];
    for (let i = 0; i <= n; i++) {
      const t = i / 60, br = 0.5 * Math.sin(t * 1.3), j = MAN.journey(name, t, L, AT, null, br), p = j.p, at = t.toFixed(3) + ' s ' + j.part;
      o.frames++;
      if (prev && prev.view !== j.view) { o.views.push([prev.view, j.view, i]); prev = null; put = [null, null]; disp.push(null); }
      let g, P;
      if (j.view === 'back') {
        const D = p.d3;
        for (const [a, b, len, k] of [[D.HL, D.KL, UP.thigh, 'left thigh'], [D.KL, D.AL, UP.shin, 'left shin'], [D.HR, D.KR, UP.thigh, 'right thigh'], [D.KR, D.AR, UP.shin, 'right shin'], [D.SL, D.EL, UA, 'left upper arm'], [D.EL, D.WL, FA, 'left forearm'], [D.SR, D.ER, UA, 'right upper arm'], [D.ER, D.WR, FA, 'right forearm']]) most('bone', Math.abs(d3(a, b) - len), at + ' ' + k);
        most('trunk', Math.abs((p.Pv[1] - p.ys) / 0.83 - UP.trunk), at);
        // his feet: a planted foot on the line it stands on (a rung's, the ground's or the roof's) and where it was put
        [D.AL, D.AR].forEach((A, k) => {
          if (!p.plant || typeof p.plant[k] !== 'boolean') { o.nan++; return; }
          if (!p.plant[k]) { put[k] = null; return; }
          const sole = A[1] + UP.sole, ri = Math.round((MAN.soleLine(L, 0) - sole) / L.step);
          const near = [0, roofLine, MAN.soleLine(L, Math.max(0, ri))].map((y) => [y, Math.abs(sole - y)]).sort((a, b) => a[1] - b[1])[0];
          const roof = near[0] === roofLine;
          if (roof) o.roofFrames++; else o.ladderFrames++;
          most(roof ? 'roofFoot' : 'foot', near[1] * UP_PX, at + (k ? ' right' : ' left') + ' foot');
          if (!put[k]) put[k] = A.slice(); else most(roof ? 'roofPut' : 'put', d3(A, put[k]) * UP_PX, at + (k ? ' right' : ' left') + ' foot');
        });
        // his fists: one that holds on its rail and under the rail's end
        [p.WL, p.WR].forEach((Wp, k) => {
          if (!p.hold || typeof p.hold[k] !== 'boolean') { o.nan++; return; }
          if (!p.hold[k]) return;
          most('fist', Math.abs(Wp[0] - L.rail[k]) * UP_PX, at + (k ? ' right' : ' left') + ' fist');
          if (!(Wp[1] >= L.top)) o.overEnd++;
        });
        // his arms off the rails: how far out of its shoulder each fist and elbow is, and a hanging arm's angle
        [[p.SL, p.EL, p.WL, -1], [p.SR, p.ER, p.WR, 1]].forEach(([Sp, Ep, Wp], k, a) => {
          if (!p.hold || p.hold[k]) return;
          const s = a[k][3], w = (k ? ' right' : ' left');
          o.offFrames++;
          most('armOut', s * (Wp[0] - Sp[0]), at + w + ' fist');
          most('elbowOut', s * (Ep[0] - Sp[0]), at + w + ' elbow');
          if (Wp[1] >= Sp[1] + UA + FA - 3.5) { o.hangFrames++; most('hangOut', Math.atan2(s * (Ep[0] - Sp[0]), Ep[1] - Sp[1]) * 180 / Math.PI, at + w + ' upper arm'); }
        });
        g = { thL: dir(D.HL, D.KL), thR: dir(D.HR, D.KR), shL: dir(D.KL, D.AL), shR: dir(D.KR, D.AR), uaL: dir(D.SL, D.EL), uaR: dir(D.SR, D.ER), faL: dir(D.EL, D.WL), faR: dir(D.ER, D.WR) };
        P = BACK.map((k) => D[k]);
      } else if (j.view === 'kneel') {
        for (const [a, b, len, k] of [[p.Hp, p.Kn, UP.thigh, 'thigh'], [p.Kn, p.An, UP.shin, 'shin'], [p.S, p.E, UA, 'upper arm'], [p.E, p.W, FA, 'forearm']]) most('bone', Math.abs(d2(a, b) - len), at + ' ' + k);
        const tr = d2(p.Pv, p.Nb), lo = Math.min(UP.trunk, aimTrunk), hi = Math.max(UP.trunk, aimTrunk);
        most('trunk', Math.max(0, lo - tr, tr - hi), at);
        g = { th: Math.atan2(p.Kn[1] - p.Hp[1], p.Kn[0] - p.Hp[0]), sh: Math.atan2(p.An[1] - p.Kn[1], p.An[0] - p.Kn[0]), tr: Math.atan2(p.ux, -p.uy), ua: Math.atan2(p.E[1] - p.S[1], p.E[0] - p.S[0]), fa: Math.atan2(p.W[1] - p.E[1], p.W[0] - p.E[0]), hd: p.look };
        P = pts2(p, KNEEL);
      } else {
        for (const [a, b, len, k] of [[p.Hj, p.Kn, UP.thigh, 'thigh'], [p.Kn, p.An, UP.shin, 'shin'], [p.Hf, p.Knf, UP.thigh, 'far thigh'], [p.Knf, p.Anf, UP.shin, 'far shin'], [p.S, p.E, UA, 'upper arm'], [p.E, p.W, FA, 'forearm']]) most('bone', Math.abs(d2(a, b) - len), at + ' ' + k);
        most('trunk', Math.abs(d2(p.Pv, p.Nb) - UP.trunk), at);
        g = { th: ang(p.Hj, p.Kn), sh: ang(p.Kn, p.An), tr: Math.atan2(p.ux, -p.uy), ua: ang(p.S, p.E), fa: ang(p.E, p.W) };
        P = pts2(p, SIDE);
      }
      if (prev) {
        for (const k in g) most('turn', (Array.isArray(g[k]) ? Math.acos(Math.min(1, g[k][0] * prev.g[k][0] + g[k][1] * prev.g[k][1] + g[k][2] * prev.g[k][2])) : Math.abs(wrap(g[k] - prev.g[k]))) * 180 / Math.PI, at + ' ' + k);
        disp.push({ at, d: P.map((q, m) => d3(q, prev.P[m])) });
      }
      prev = { view: j.view, g, P };
    }
    // (a joint's move in one frame against its moves in the frames on each side: a jump stands out of both)
    for (let m = 1; m < disp.length - 1; m++) {
      const a = disp[m - 1], b = disp[m], c = disp[m + 1];
      if (!a || !b || !c) continue;
      b.d.forEach((v, q) => most('jump', v - Math.max(a.d[q], c.d[q]), b.at + ' joint ' + q));
    }
    // (the changes of view the journey's own numbers give: walking up to the ladder's foot, the walk's end; going up, as
    // the knee comes down, the kneeling's own length before the end; coming down, the same after the start, and at the
    // end at the ladder's foot)
    const wd = MAN.walkPlan(MAN.JOURNEY.door.walk).dur;
    const want = { ladder: [['back', 'kneel', dur - C.kneel]], door: [['side', 'back', wd], ['back', 'kneel', dur - C.kneel]], down: [['kneel', 'back', C.kneel], ['back', 'side', dur]] }[name] || [];
    o.viewsOff = o.views.length === want.length ? want.filter((w, q) => { const v = o.views[q], tv = v[2] / 60; return !(v[0] === w[0] && v[1] === w[1] && tv >= w[2] - 1e-9 && tv < w[2] + 1 / 60 + 1e-9); }).length : -1;
    o.views = o.views.map((v) => v[0] + '>' + v[1] + ' frame ' + v[2]);
    for (const k of ['foot', 'put', 'fist', 'roofFoot', 'roofPut', 'bone', 'trunk', 'turn', 'jump', 'armOut', 'elbowOut', 'hangOut']) o[k] = Math.round(o[k] * 1000) / 1000;
    jr.push(o);
  }
  const sum = (ks) => JSON.stringify(jr.map((x) => { const r = { name: x.name }; for (const k of ks) r[k] = x[k]; return r; }));
  const clean = (x) => x.nan === 0 && x.frames > x.dur * 60;
  ok('the man standing: on the ladder (the journeys up from the ladder and from the front door, and down), every foot the move has planted is on its rung\'s line and where it was put down, each fist that holds is on its rail and under the rail\'s end, each to 1.5 px at twice his size on a 393 px phone, and each bone keeps its length to half a unit (60 frames a second)',
    jr.length === 3 && jr.every((x) => clean(x) && x.ladderFrames > 0 && x.foot <= 1.5 && x.put <= 1.5 && x.fist <= 1.5 && x.overEnd === 0 && x.bone <= 0.5), sum(['ladderFrames', 'foot', 'footAt', 'put', 'putAt', 'fist', 'fistAt', 'overEnd', 'bone', 'boneAt', 'nan']));
  ok('the man standing: on the roof, standing (stepping off, the side steps, the squat; going up and coming down), every planted sole is on the roof\'s line and where it was put down, each to 1.5 px at twice his size on a 393 px phone',
    jr.length === 3 && jr.every((x) => clean(x) && x.roofFrames > 0 && x.roofFoot <= 1.5 && x.roofPut <= 1.5), sum(['roofFrames', 'roofFoot', 'roofAt', 'roofPut', 'roofPutAt', 'nan']));
  ok('the man standing: on every journey his trunk is his own (' + UP.trunk + ' units) to half a unit, from behind his pelvis to his shoulders\' line at 0.83 of it, and kneeling between his own and the aimed pose\'s',
    jr.length === 3 && jr.every((x) => clean(x) && x.trunk <= 0.5), sum(['trunk', 'trunkAt', 'nan']));
  ok('the man standing: on every journey no joint turns more than 12 degrees from one frame to the next but where the view changes, and the view changes where the journey\'s own numbers say, as often as they say (once up from the ladder, twice up from the front door and twice coming down)',
    jr.length === 3 && jr.every((x) => clean(x) && x.turn <= 12 && x.viewsOff === 0), sum(['turn', 'turnAt', 'views', 'viewsOff', 'nan']));
  ok('the man standing: on every journey no joint jumps, at a join of two moves or anywhere, further in one frame than in the frames on each side of it by more than ' + JOIN_JUMP + ' units',
    jr.length === 3 && jr.every((x) => clean(x) && x.jump <= JOIN_JUMP), sum(['jump', 'jumpAt', 'nan']));
  ok('the man standing: seen from behind, a hand off its rail (rising from his side to the rail, or come down to hang) is no further out than his shoulder by ' + ARM_OUT + ' units and its elbow by ' + ELBOW_OUT + ', and hanging at his side the upper arm is at most ' + HANG_OUT + ' degrees out from straight down (the journeys up from the front door and down, where his hands leave the rails)',
    jr.length === 3 && jr.every((x) => clean(x)) && jr.filter((x) => x.name !== 'ladder').every((x) => x.offFrames > 0 && x.hangFrames > 0) && jr.every((x) => x.armOut <= ARM_OUT && x.elbowOut <= ELBOW_OUT && x.hangOut <= HANG_OUT), sum(['offFrames', 'hangFrames', 'armOut', 'armOutAt', 'elbowOut', 'elbowOutAt', 'hangOut', 'hangOutAt', 'nan']));
  // (b) the top's last frame is the pose it aims at (MAN.topPose at the top's own length, from CLIMB)
  const td = C.off[0] + C.off[1] + C.side * C.steps + C.squat + C.kneel;
  let deep = null;
  for (let s = 0; s < MAN.WORK.s; s += 0.05) { const q = MAN.roofPose({ t: 0, move: MAN.roofWork(s, 1) }); if (!deep || q.Nb[1] > deep.Nb[1]) deep = q; }
  const tops = [['no pose', null, MAN.roofPose({ t: 0 })], ['deepest lean', deep, deep]].map(([k, aim, want]) => {
    const r = MAN.topPose(L, AT, td, aim, 0), p = r && r.p;
    let most = 0, n = 0;
    for (const j of KNEEL) { if (!p || !Array.isArray(want[j])) { most = NaN; break; } n++; const e = d2(p[j], want[j]) * UP_PX; if (!(e <= most)) most = e; }
    return { k, view: r && r.view, joints: n, px: most };
  });
  ok('the man standing: the top\'s last frame is the pose it aims at, every joint to 0.02 px at twice his size on a 393 px phone, with no pose handed in and with the pose of his round of work where he leans deepest',
    tops.every((x) => x.view === 'kneel' && x.joints === KNEEL.length && x.px <= 0.02), JSON.stringify(tops));
  // (c..e) in the film
  const film = [];
  for (const [w, h] of [[393, 852]]) {
    const m = await open(STEPPED, undefined, sized(w, h));
    const r = await m.page.evaluate(async ({ C, wd }) => {
      const f = window.__inspyxFilm, { frame } = window.__t, out = { size: null, aim: [], men: [], views: {} };
      const step = async () => { window.__clk += 1000 / 60; await frame(); };
      for (let i = 0; i < 60; i++) await step();
      // (c) his size at the walk's last frame and on the lowest rung (the end of the climb's first move)
      f._manUp = { pose: 'journey', name: 'door', t: wd - 1 / 60, roofOff: true }; f.settle();
      const ks = f._manNow.up && f._manNow.up.k;
      f._manUp = { pose: 'journey', name: 'door', t: wd + C.arms + C.move, roofOff: true }; f.settle();
      const u = f._manNow.up, kb = u && u.k;
      out.size = { walk: ks, rung: kb, onRung: !!(u && u.rungs && u.rungs.some((y) => y != null)), off: Math.abs(kb / ks - 1) };
      // (f) on his way from the door he walks behind the shrub at the wall's foot (on a short phone the wall's foot
      // meets the truck's cab roof, and his boots must not run along it): at 1.5 s, his feet in its crown, the picture
      // round his planted foot is the picture without him, while round his chest it is not (the same clock)
      const box = (x, y, w, h) => { const c = f._cv, d = f._dpr || 1, D = c.getContext('2d').getImageData(Math.round(x * d), Math.round(y * d), Math.round(w * d), Math.round(h * d)).data; let s = 0; for (let i = 0; i < D.length; i++) s = (s * 31 + D[i]) | 0; return s; };
      f._manUp = { pose: 'journey', name: 'door', t: 1.5, roofOff: true }; f.settle();
      const ft = f._gp(-3.5, 0, 0), top = f._manNow.up && f._manNow.up.top, two = () => [box(ft[0] - 5, ft[1] - 5, 10, 5), box(ft[0] - 4, top + 12, 8, 8)];
      const withHim = two();
      f._manUp = null; f.settle();
      const without = two();
      out.shrub = { foot: withHim[0] === without[0], chest: withHim[1] !== without[1], at: ft.map((v) => Math.round(v)), top: Math.round(top) };
      // (f2) at the ladder's foot, standing with his back to us as his hands rise to the rails, his boots and the
      // ladder's feet are hidden in the low shrub there (LADDER_SHRUB: on a short phone the wall's foot meets the
      // cab's roof line, and boots on it read as a man standing on the truck): 0.2 s after the walk, the picture round
      // his boots (the 4 px over the ground's line, the crown's height there; his shins rise out of it) is the picture
      // without him, round his chest it is not
      f._manUp = { pose: 'journey', name: 'door', t: wd + 0.2, roofOff: true }; f.settle();
      const lf = f._gp(26.5, 0, 0), ltop = f._manNow.up && f._manNow.up.top, lview = f._manNow.up && f._manNow.up.view, two2 = () => [box(lf[0] - 5, lf[1] - 4, 10, 4), box(lf[0] - 4, ltop + 12, 8, 8)];
      const withHim2 = two2();
      f._manUp = null; f.settle();
      const without2 = two2();
      out.ladderFoot = { view: lview, foot: withHim2[0] === without2[0], chest: withHim2[1] !== without2[1], at: lf.map((v) => Math.round(v)), top: Math.round(ltop) };
      // (f3) the turn at the ladder's foot (TURN_IN): his width across his chest, in columns of the picture that differ
      // from the picture without him, is about 0.6 of his whole back's at the change (0.01 s after it), whole again
      // 0.15 s after it, and the side view a frame before the change is narrower still
      const cols = (x, y, w, h) => { const c = f._cv, d = f._dpr || 1, W = Math.round(w * d), D = c.getContext('2d').getImageData(Math.round(x * d), Math.round(y * d), W, Math.round(h * d)).data, o = new Array(W).fill(0); for (let i = 0; i < D.length; i++) { const k = (i >> 2) % W; o[k] = (o[k] * 31 + D[i]) | 0; } return o; };
      const wide = [];
      for (const dt of [-1 / 60, 0.01, 0.15]) {
        f._manUp = { pose: 'journey', name: 'door', t: wd + dt, roofOff: true }; f.settle();
        const tp = f._manNow.up.top, band = () => cols(lf[0] - 24, tp + 9, 48, 10), on = band();
        f._manUp = null; f.settle();
        const off = band();
        wide.push(on.filter((v, k) => v !== off[k]).length);
      }
      out.turn = { cols: wide, at: Math.round(wide[1] / wide[2] * 100) / 100, side: Math.round(wide[0] / wide[2] * 100) / 100 };
      // (d, e) each journey played by hand from the film's own clock, as a tool plays it: set with the field from its
      // first frame; A and B unset with it from the frame after the last, C left set
      for (const name of ['ladder', 'door', 'down']) {
        const t0 = window.__clk;
        f._manUp = { pose: 'journey', name, t: 0, roofOff: true }; f.settle();
        const dur = f._upPlace().journey.dur, n = Math.ceil(dur * 60), men = { name, frames: 0, notOne: [], views: [] };
        let last = null;
        for (let i = 0; i <= n + 30; i++) {
          const t = (window.__clk - t0) / 1000;
          if (i <= n) f._manUp = { pose: 'journey', name, t: Math.min(t, dur), roofOff: true };
          else if (name !== 'down') f._manUp = null;
          f.settle();
          const M = f._manNow, count = (M.up ? 1 : 0) + (M.roof ? 1 : 0);
          men.frames++;
          if (count !== 1) men.notOne.push(i + ':' + count);
          const v = M.up ? (M.up.view || (M.up.back ? 'back' : 'side')) : 'film';
          if (last !== null && v !== last) men.views.push(last + '>' + v + ' ' + i);
          last = v;
          if (i === n && name !== 'down') {
            const a = M.aim && M.aim.joints, d = M.up && M.up.joints;
            let most = 0, k = 0;
            if (!a || !d) most = NaN; else for (const j in a) { k++; const e = Math.hypot(a[j][0] - d[j][0], a[j][1] - d[j][1]); if (!(e <= most)) most = e; }
            out.aim.push({ name, joints: k, px: most, film: !!M.roof, work: f._workT });
          }
          await step();
        }
        men.notOne = men.notOne.slice(0, 6);
        out.men.push(men);
        f._manUp = null; f.settle();
      }
      return out;
    }, { C: { arms: C.arms, move: C.move }, wd: MAN.walkPlan(MAN.JOURNEY.door.walk).dur });
    film.push(Object.assign({ at: w + 'x' + h, errs: m.errs.slice(0, 2) }, r));
    await m.ctx.close();
  }
  const F0 = film[0];
  ok('the man standing: on his way from the door he walks behind the shrub at the wall\'s foot: at 1.5 s, his feet in its crown, the picture round his planted foot is the picture without him and round his chest it is not (the door for tools, 393x852)',
    F0.errs.length === 0 && F0.shrub && F0.shrub.foot && F0.shrub.chest, JSON.stringify(F0.shrub));
  ok('the man standing: at the ladder\'s foot, his back to us as his hands rise, his boots stand hidden in the low shrub there: the picture round his feet is the picture without him and round his chest it is not (the door for tools, 393x852)',
    F0.errs.length === 0 && F0.ladderFoot && F0.ladderFoot.view === 'back' && F0.ladderFoot.foot && F0.ladderFoot.chest, JSON.stringify(F0.ladderFoot));
  ok('the man standing: at the ladder\'s foot he turns from the side to his back drawn narrowed (TURN_IN): his width across the chest 0.01 s after the change is 0.5 to 0.75 of his whole back\'s, whole 0.15 s after it, and the side view a frame before is no wider than the narrowed back (393x852)',
    F0.errs.length === 0 && F0.turn && F0.turn.at >= 0.5 && F0.turn.at <= 0.75 && F0.turn.side <= F0.turn.at + 0.05 && F0.turn.cols[2] > 10, JSON.stringify(F0.turn));
  ok('the man standing: at the ladder\'s foot he is drawn at the same size in the walk\'s last frame as on the lowest rung, to half a percent (the door for tools, 393x852)',
    F0.errs.length === 0 && F0.size.onRung && F0.size.off <= 0.005, JSON.stringify(F0.size));
  ok('the man standing: on the journeys up from the ladder and from the front door, the joints drawn in the journey\'s last frame are those of the pose the film worked out for its kneeling man in that same frame, to 0.02 px (the door for tools, 393x852)',
    F0.aim.length === 2 && F0.aim.every((x) => x.joints >= 10 && x.px <= 0.02 && !x.film), JSON.stringify(F0.aim));
  ok('the man standing: in every frame of each journey and after it, exactly one man is drawn: the journey\'s while it plays, the film\'s kneeling man again once the journey and its field are unset after the way up, and the standing man alone after the way down (the field left set; 393x852)',
    F0.men.length === 3 && F0.men.every((x) => x.frames > 60 && x.notOne.length === 0), JSON.stringify(F0.men));
  // (9) A journey leaves nothing behind (the life beat on the film's clock, LIFE): a load that plays journey 'ladder'
  //     or 'door' (set with the field that takes the kneeling man off the roof from the first stepped frame, its time
  //     the clock's) and unsets both LEAVE_PAST frames past its last frame shows, 1, 5, 10, 30 and 61 frames after the
  //     unset, the very pixels of a load on the same stepped clock that never set a journey. Every frame is hashed as
  //     shown (what the film last drew), not forced to draw: the film draws only on need, so a beat counted from the
  //     last frame drawn, rather than on the clock, shows its slow life at other moments after a journey (393x852).
  const LEAVE_AFTER = [1, 5, 10, 30, 61], LEAVE_PAST = 12;
  const leave = async (name, unset, want) => {
    const m = await open(STEPPED, undefined, sized(393, 852));
    const r = await m.page.evaluate(async ({ name, unset, want, dur }) => {
      const f = window.__inspyxFilm, { frame } = window.__t, out = {};
      const hash = () => { const c = f._cv, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); } return (h >>> 0).toString(16) + ':' + c.width + 'x' + c.height; };
      const end = Math.max(...want);
      for (let i = 0; i <= end; i++) {
        if (name) { if (i < unset) f._manUp = { pose: 'journey', name, t: Math.min(i / 60, dur), roofOff: true }; else if (i === unset) f._manUp = null; }
        window.__clk = 5000 + 1000 * (i + 1) / 60;
        await frame();
        if (want.includes(i)) out[i] = hash();
      }
      return out;
    }, { name, unset, want, dur: name ? MAN.journey(name, 0, L, AT, null, 0).dur : 0 });
    await m.ctx.close();
    return { r, errs: m.errs.slice(0, 2) };
  };
  const leaveRuns = [];
  for (const name of ['ladder', 'door']) {
    const unset = Math.ceil(MAN.journey(name, 0, L, AT, null, 0).dur * 60) + LEAVE_PAST;
    leaveRuns.push({ name, unset, want: LEAVE_AFTER.map((k) => unset + k) });
  }
  for (const x of leaveRuns) x.got = await leave(x.name, x.unset, x.want);
  const never = await leave(null, 0, [].concat(...leaveRuns.map((x) => x.want)));
  const leaveSum = leaveRuns.map((x) => ({ name: x.name, unset: x.unset, same: x.want.map((i) => x.got.r[i] != null && x.got.r[i] === never.r[i]), errs: x.got.errs }));
  ok('the man standing: after journey \'ladder\' and after journey \'door\', each unset ' + LEAVE_PAST + ' frames past its last frame, the film shows 1, 5, 10, 30 and 61 frames later the very pixels of a load that never set a journey (the same stepped clock, 393x852): what lives by itself is drawn on the clock\'s own beat',
    leaveSum.length === 2 && leaveSum.every((x) => x.same.length === LEAVE_AFTER.length && x.same.every(Boolean) && x.errs.length === 0) && never.errs.length === 0, JSON.stringify(leaveSum));
}

// ---- the opening act (DOOR_ACT, ACT, _actStep: see "The opening act" in the manual). The switch is on: every load
//      here is the plain address (no word), but for those that prove the address word act=none turns it off for a
//      visit, and one that proves act=door changes nothing. A cold load on a clock stepped 1/60 s at a time that asks for the opening, as the
//      morning's checks load it, 393x659. (1) The act starts on the opening's first frame (ACT.at): one frame in, he is
//      the journey's man at its time; it ends on the film's kneeling man within its length and one beat of the film's
//      slow life (LIFE[1]) after; in its last frame he kneels. (2) Exactly one man is drawn in every frame, from the
//      load to 2 s past the hand-over, and across a scroll begun at 1, 3, 6 and 9 s. (3) Scrolled, the act is over in
//      the first frame in which the page has moved (he is the film's kneeling man in it) and does not come back when
//      the page is back at the top. (4) Nothing of the act with the switch off, with reduce motion, with the clock
//      held, opened below the first screen (#waitlist), or on a first frame that comes the act's whole length after
//      the page's clock began (a tab opened behind another). (5) From the hand-over on, the film is the film with the
//      switch off, frame for frame: equal to the pixel at 0, 1, 5, 10, 30, 61 and 120 frames after it. (6) While he
//      acts no gust leans a shrub or a tree and no cloud's shadow is drawn; the next gust comes at its own time.
const ACT_ON = '', ACT_OFF = 'act=none', ACT_BEAT = 0.1;
const OPENING_STEPPED = (t0) => { window.__clk = 5000; window.__inspyxClock = { now: () => window.__clk, mode: 'step', opening: true }; if (t0 != null) window.__inspyxClock.t0 = t0; };
async function doorAct(browser, url, ok) {
  const open = opener(browser, url);
  const vp = { viewport: { width: 393, height: 659 } };
  // one load, n frames: scrolled 8 px a frame from frame `down` to 160 px, back up 8 px a frame from `up`; every
  // frame its act ('o' on, 'c' cut, 'd' handed over, 'n' never, '-' none), the men drawn, the view, the journey's
  // time, the most a gust leans any shrub or far tree, the cloud's shadows; hashes of the picture from frame `hashFrom`
  const run = async (n, o) => {
    o = o || {};
    const m = await open(o.init || OPENING_STEPPED, o.arg, Object.assign({}, vp, o.more || {}), o.q === undefined ? ACT_ON : o.q);
    const r = await m.page.evaluate(async ({ n, down, up, hashFrom }) => {
      const f = window.__inspyxFilm, { frame } = window.__t, rows = [];
      const hash = () => { const c = f._cv, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); } return h >>> 0; };
      const XS = [-386, -112, -8, 27, 44, 112, 186, 268, -660, -310, 0, 305, 615, 780];
      for (let i = 1; i <= n; i++) {
        if (down != null && i >= down && (up == null || i < up) && window.scrollY < 160) window.scrollTo(0, Math.min(160, window.scrollY + 8));
        if (up != null && i >= up && window.scrollY > 0) window.scrollTo(0, Math.max(0, window.scrollY - 8));
        if (window.__inspyxClock.mode === 'step') window.__clk = 5000 + i * 1000 / 60;
        await frame();
        const M = f._manNow || {}, A = f._act, u = f._manUp, w = f._open0 == null ? 0 : Math.max(0, (window.__clk - f._open0) / 1000);
        rows.push({ i, y: window.scrollY, a: A ? (A.never ? 'n' : A.done ? (A.cut ? 'c' : 'd') : 'o') : '-', men: (M.up ? 1 : 0) + (M.roof ? 1 : 0), up: !!M.up, view: M.up ? M.up.view || 'side' : M.roof ? 'film' : '', t: u ? u.t : null,
          gust: Math.max(...XS.map((x) => f._gust(x, w))), cloud: (f._cloudNow || []).length, h: hashFrom != null && i >= hashFrom ? hash() : null });
      }
      return { rows, dur: f._act && f._act.dur };
    }, { n, down: o.down, up: o.up, hashFrom: o.hashFrom });
    await m.ctx.close();
    return Object.assign(r, { errs: m.errs.slice(0, 2) });
  };
  // (1, 2, 6) the load left alone for 21 s; its pictures hashed from 11.5 s, as are the switch-off load's (5)
  const L = await run(1260, { hashFrom: 690 }), R = L.rows, dur = L.dur;
  const h = R.findIndex((q) => q.a === 'd'), last = h > 0 ? R[h - 1] : null;
  const one = R.slice(0, h + 120).filter((q) => q.men !== 1).map((q) => q.i);
  const first = R[0];
  ok('the opening act (the plain address, the switch on): one frame in, he is the journey\'s man at its time (from the front door, seen from the side); it is handed over to the film\'s kneeling man within its length and one beat of the film\'s slow life, its last frame kneeling, the next the film\'s own man',
    L.errs.length === 0 && dur > 11 && first.a === 'o' && first.view === 'side' && Math.abs(first.t - 1 / 60) < 1e-6 && h > 0 && R[h].i / 60 >= dur && R[h].i / 60 <= dur + ACT_BEAT + 1 / 60 && last.view === 'kneel' && R[h].view === 'film' && R[h].men === 1,
    JSON.stringify({ dur, first: { a: first.a, view: first.view, t: first.t }, handover: h >= 0 ? R[h].i : null, lastView: last && last.view, errs: L.errs }));
  const waits = R.filter((q) => q.a === 'o' && (q.gust > 0 || q.cloud > 0)).map((q) => q.i), gustLater = R.find((q) => q.a === 'd' && q.gust > 0);
  ok('the opening act: while he acts no gust leans a shrub or a far tree and no cloud\'s shadow is drawn; the next gust comes at its own time after the act (by 21 s)',
    h > 0 && waits.length === 0 && !!gustLater, JSON.stringify({ waits: waits.slice(0, 5), gustAt: gustLater ? gustLater.i : null }));
  // (2, 3) scrolls begun at 1, 3, 6 and 9 s, 160 px down, then back to the top
  const cuts = [];
  for (const s of [1, 3, 6, 9]) {
    const k = s * 60, S = await run(k + 100, { down: k, up: k + 30 });
    const moved = S.rows.find((q) => q.y > 0), at = moved ? S.rows.indexOf(moved) : -1;
    cuts.push({ s, errs: S.errs, notOne: S.rows.filter((q) => q.men !== 1).map((q) => q.i).slice(0, 3), before: S.rows.slice(0, at).every((q) => q.a === 'o'), atMoved: moved ? [moved.a, moved.view] : null,
      after: at >= 0 && S.rows.slice(at).every((q) => q.a === 'c' && !q.up), backAtTop: S.rows[S.rows.length - 1].y === 0 });
  }
  ok('the opening act: exactly one man in every frame, from the load to 2 s past the hand-over and across a scroll begun at 1, 3, 6 and 9 s',
    h > 0 && one.length === 0 && cuts.every((c) => c.notOne.length === 0), JSON.stringify({ load: one.slice(0, 5), scrolls: cuts.map((c) => [c.s, c.notOne]) }));
  ok('the opening act: scrolled, it is over in the first frame in which the page has moved (he is the film\'s kneeling man in it) and does not come back when the page is back at the top (scrolls begun at 1, 3, 6 and 9 s)',
    cuts.every((c) => c.errs.length === 0 && c.before && c.atMoved && c.atMoved[0] === 'c' && c.atMoved[1] === 'film' && c.after && c.backAtTop), JSON.stringify(cuts.map((c) => ({ s: c.s, before: c.before, atMoved: c.atMoved, after: c.after, top: c.backAtTop, errs: c.errs }))));
  // (4) nothing of the act
  const none = [];
  for (const [name, o] of [['the address word act=none', { q: ACT_OFF }], ['reduce motion', { more: { reducedMotion: 'reduce' } }], ['the clock held', { init: HELD }],
    ['opened below the first screen', { q: '#waitlist' }], ['a first frame the act\'s length after the clock began', { arg: -20000 }]]) {
    const N = await run(90, o);
    none.push({ name, below: !!(o.q && o.q.includes('#')), errs: N.errs, acts: [...new Set(N.rows.map((q) => q.a))], up: N.rows.filter((q) => q.up).length, men: [...new Set(N.rows.map((q) => q.men))] });
  }
  ok('the opening act: nothing of it, and the film\'s kneeling man on the roof, with the address word act=none, with reduce motion, with the clock held, opened below the first screen, and on a first frame that comes the act\'s whole length after the page\'s clock began',
    none.every((x) => x.errs.length === 0 && x.up === 0 && (x.below || (x.men.length === 1 && x.men[0] === 1)) && x.acts.every((a) => a === 'n' || a === '-')), JSON.stringify(none));
  // (5) after the hand-over, the film without the act (act=none)
  const O = await run(h + 125, { q: ACT_OFF, hashFrom: 690 });
  const same = [0, 1, 5, 10, 30, 61, 120].map((k) => [k, R[h + k] && O.rows[h + k] && R[h + k].h != null && R[h + k].h === O.rows[h + k].h]);
  ok('the opening act: from the hand-over on, the film is the film without the act (act=none), frame for frame: the same pixels 0, 1, 5, 10, 30, 61 and 120 frames after it',
    h > 0 && O.errs.length === 0 && same.every((x) => x[1]), JSON.stringify({ handover: h + 1, same }));
  // (7) the address word act=door asks for what the plain address gives: the same pictures and the same act, frame
  //     for frame, over the first 2 s and across the hand-over
  const D = await run(h + 8, { q: 'act=door', hashFrom: 1 });
  const P = await run(120, { hashFrom: 1 });
  const like = (a, b, from, to) => { for (let i = from; i < to; i++) if (!a[i] || !b[i] || a[i].h !== b[i].h || a[i].a !== b[i].a || a[i].t !== b[i].t) return i + 1; return 0; };
  const d1 = like(D.rows, P.rows, 0, 120), d2 = like(D.rows, R, h - 5, h + 8);
  ok('the opening act: the address word act=door changes nothing: the plain address\'s pictures and act frame for frame over the first 2 s and across the hand-over',
    D.errs.length === 0 && P.errs.length === 0 && d1 === 0 && d2 === 0, JSON.stringify({ firstOff: d1, handoverOff: d2 }));
}

// ---- the short phones (index.html: under 620 px high in the narrow layout the first screen's three lines are left
//      out, so the man on the roof is seen over the row of buttons): a part of its own, `short`
async function shortPhones(browser, url, ok) {
  const open = opener(browser, url);
  const out = [];
  for (const [w, h] of [[375, 553], [320, 568], [375, 667], [393, 659], [393, 852], [1440, 900], [1280, 580]]) {
    const m = await open(HELD, undefined, w > 900 ? { viewport: { width: w, height: h }, isMobile: false, hasTouch: false } : { viewport: { width: w, height: h } });
    const r = await m.page.evaluate(() => {
      const f = window.__inspyxFilm; f.settle();
      const sub = document.querySelector('.hero .sub'), row = document.querySelector('.cta').getBoundingClientRect(), cr = f._cv.getBoundingClientRect(), man = f._manNow && f._manNow.roof;
      // (his cap's top under the row's end and the Try button's ring, 6 px past it)
      return { shown: !!sub && getComputedStyle(sub).display !== 'none' && sub.getBoundingClientRect().height > 0, room: man ? Math.round((man.top + cr.top - row.bottom - 6) * 10) / 10 : null };
    });
    await m.ctx.close();
    out.push(Object.assign({ at: w + 'x' + h, errs: m.errs.slice(0, 2) }, r));
  }
  const at = (k) => out.find((x) => x.at === k);
  ok('the short phones: at 375x553 and 320x568 the first screen\'s three lines are left out and the man on the roof stands clear of the row of buttons and its ring',
    ['375x553', '320x568'].every((k) => at(k).errs.length === 0 && !at(k).shown && at(k).room != null && at(k).room >= 0), JSON.stringify(out.slice(0, 2)));
  ok('the short phones: the three lines are shown at 375x667, 393x659 and 393x852, and the wide layout never loses them (1440x900, and a wide but low window, 1280x580)',
    ['375x667', '393x659', '393x852', '1440x900', '1280x580'].every((k) => at(k).errs.length === 0 && at(k).shown), JSON.stringify(out.slice(2)));
  // The rule is decided from the small viewport's height (svh) before the first paint and again only when the width
  // changes: a phone's bars folding away change the height alone and must not bring the lines back (or take them
  // away). A test browser has no bars; a resize of the height alone stands for them (its svh changes with it, so a
  // rule that re-read the height would turn).
  const sub = () => { const e = document.querySelector('.hero .sub'); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; };
  const resized = [];
  for (const [[w0, h0], [w1, h1]] of [[[375, 553], [375, 635]], [[375, 667], [375, 560]], [[375, 667], [393, 560]], [[375, 553], [393, 700]]]) {
    const m = await open(HELD, undefined, { viewport: { width: w0, height: h0 } });
    const before = await m.page.evaluate(sub);
    await m.page.setViewportSize({ width: w1, height: h1 });
    await m.page.evaluate(async () => { const { frame } = window.__t; await frame(); await frame(); });
    const after = await m.page.evaluate(sub);
    await m.ctx.close();
    resized.push({ from: w0 + 'x' + h0, to: w1 + 'x' + h1, before, after, errs: m.errs.slice(0, 2) });
  }
  const rs = (k) => resized.find((x) => x.from + '>' + x.to === k);
  ok('the short phones: a change of the height alone never turns the rule (375x553 to 375x635 keeps the lines out; 375x667 to 375x560 keeps them shown)',
    rs('375x553>375x635').before === false && rs('375x553>375x635').after === false && rs('375x667>375x560').before === true && rs('375x667>375x560').after === true && resized.every((x) => x.errs.length === 0), JSON.stringify(resized.slice(0, 2)));
  ok('the short phones: a change of the width decides anew (375x667 to 393x560 leaves the lines out; 375x553 to 393x700 shows them)',
    rs('375x667>393x560').before === true && rs('375x667>393x560').after === false && rs('375x553>393x700').before === false && rs('375x553>393x700').after === true, JSON.stringify(resized.slice(2)));
  // the first paint: the lines are watched from the moment they enter the document (a paint can only come after) and
  // at the first frame
  const FIRST = () => {
    window.__subSeen = [];
    const look = (when) => { const e = document.querySelector('.hero .sub'); if (e) window.__subSeen.push([when, getComputedStyle(e).display]); return !!e; };
    const mo = new MutationObserver(() => { if (look('entered')) mo.disconnect(); });
    mo.observe(document, { childList: true, subtree: true });
    requestAnimationFrame(() => look('first frame'));
  };
  const fp = await open(FIRST, undefined, { viewport: { width: 375, height: 553 } });
  const seen = await fp.page.evaluate(() => window.__subSeen);
  await fp.ctx.close();
  ok('the short phones: at 375x553 the lines are never painted at the load: left out from the moment they enter the document and at the first frame',
    fp.errs.length === 0 && seen.length >= 2 && seen.some((x) => x[0] === 'entered') && seen.some((x) => x[0] === 'first frame') && seen.every((x) => x[1] === 'none'), JSON.stringify({ seen, errs: fp.errs.slice(0, 2) }));
}

// ---- the way down, as an act (DOWN, MAN.journey 'in'; see "The way down, as an act" in the manual): as the camera
//      leaves the office for the gable vent he gets up, goes down the ladder and back along the wall's foot to the
//      front door, where he is gone; below the mark the roof is empty for the rest of the film. A part of its own:
//      `downact`.
const DOWN_BEAT = 0.1;
// The way down at the six wide sizes, a part of its own (`downwide`), one size a unit. The film follows the page through
// it as on a phone: nothing holds its copy of the scroll back.
// The six wide sizes and three windows small laptops give (1366 x 650, 1280 x 720, 1536 x 730).
// (i) Past the wide mark at a thumb's pace and resting there: the act plays to its end and is put away within its
// length and one beat, and in every frame of it until he has gone in he stands wholly inside the window (his box: half
// his height to each side of his hips, from 0.6 of it above them, the top of his cap, to 0.6 below, his feet;
// kneeling, his place on the roof inside the window). On a short window the camera's carry (DOWN_KEEP) keeps his
// feet inside by the door; the first two seconds are printed apart.
// (ii) Scrolled on evenly at 250 px a second from 40 px before the scene of the attic, for 8 s (an even scroll is no
// notch): in every frame the film's copy of the scroll is the page's, 0 px apart, so the picture never stands while the
// page moves and never moves further in a frame than the page did.
// (iii) Ten notches of 100 px at four a second across the mark: the copy trails the page by no more than one notch,
// is never ahead of it, never goes back, and is the page's within 30 frames of the last notch.
// (iv) Rested at the mark for 8.5 s of the act (on a window 600 px tall the carry is at work from about 6.9 s, by the
// door: a rest of 6 s would end before it), then scrolled on evenly at 250 px a second for 6 s: the copy is the
// page's in every frame, and the camera's carry, once the page moves, only eases back: its step in a frame is never
// more than the easing's own (DOWN_KEEP.out) on what was left of it, so the picture moves with the page in the same
// frame and never jumps; at 1280 x 600 the carry is seen at work before the scroll. Scrolls by time as well as by
// distance.
async function downWide(browser, url, ok) {
  for (const [w, h] of [[960, 600], [1280, 600], [1440, 900], [1920, 1080], [2560, 1440], [1600, 1900], [1366, 650], [1280, 720], [1536, 730]]) {
    const K = await downKit(browser, url);
    const { DW, run, D, N, open, sized, KEEP } = K || {};
    let A = null, E = null;
    if (K && DW != null && KEEP) {
      const R = await run(w, h, DW - 50, [[12, DW + 10], [N]]), rows = R.rows, a0 = rows.findIndex((q) => q.s === 'a'), g0 = rows.findIndex((q, k) => k > a0 && q.s === 'g');
      const inside = (q) => (q.box && q.box[0] >= 0 && q.box[2] <= q.box[4] && q.box[1] + 0.4 * (q.box[2] - q.box[0]) >= 0 && q.box[3] <= q.box[5]) || (q.roof && q.rx != null && q.rx > 0 && q.rx < q.W);
      const during = rows.slice(0, g0 < 0 ? rows.length : g0), first = a0 < 0 ? [] : rows.slice(a0, a0 + 120), out = first.filter((q) => !inside(q)), outAll = during.filter((q) => !inside(q));
      // (playMax is kept to the ms, so it is matched to the act's length to the ms)
      A = { errs: R.errs, played: a0 >= 0, playMax: Math.round(Math.max(0, ...rows.map((q) => q.t || 0)) * 1000) / 1000, putAway: g0 < 0 ? null : Math.round((g0 - a0) / 60 * 1000) / 1000, frames: first.length, outFirst2s: out.length, actFrames: during.length - Math.max(0, a0), outWholeAct: outAll.length, outFrom: outAll.length ? outAll[0].i - a0 : null };
      const m = await open(STEPPED, undefined, sized(w, h));
      E = await m.page.evaluate(async ({ DW, tau }) => {
        const f = window.__inspyxFilm, s3 = f._scn.find((x) => x.n === 3), ys = (e) => Math.round(s3.top - f._V + e);
        const tick = async () => { window.__clk += 1000 / 60; await window.__t.frame(); };
        const y = () => Math.max(0, window.pageYOffset);
        window.scrollTo(0, ys(-40)); await tick(); f.settle(); for (let i = 0; i < 20; i++) await tick();
        // (ii) 250 px a second for 8 s
        const y0 = y(); let apart = 0, most = 0, acts = 0;
        for (let k = 1; k <= 480; k++) { window.scrollTo(0, y0 + 250 * k / 60); await tick(); const d = Math.abs(f._lastFs - y()); if (d > 0) apart++; most = Math.max(most, d); if (f._down && f._down.s === 'act') acts++; }
        // (iii) ten notches across the mark, from a fresh place 500 px before it
        window.scrollTo(0, ys(DW - 500)); await tick(); f.settle(); for (let i = 0; i < 20; i++) await tick();
        let trail = 0, ahead = 0, back = 0, last = f._lastFs, exactAt = null;
        for (let k = 0; k < 10; k++) {
          window.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, deltaMode: 0 })); window.scrollBy(0, 100);
          for (let i = 0; i < 15; i++) { await tick(); const d = y() - f._lastFs; trail = Math.max(trail, d); if (d < -1e-6) ahead++; if (f._lastFs < last - 1e-6) back++; last = f._lastFs; }
        }
        for (let i = 1; i <= 60; i++) { await tick(); const d = y() - f._lastFs; if (d < -1e-6) ahead++; if (f._lastFs < last - 1e-6) back++; last = f._lastFs; if (exactAt == null && f._lastFs === y()) exactAt = 15 + i; }
        // (exactAt: frames after the last notch)
        // (iv) rested at the mark for 6 s of the act, then 250 px a second for 6 s
        window.scrollTo(0, ys(DW - 50)); await tick(); f.settle(); for (let i = 0; i < 20; i++) await tick();
        const z0 = y();
        for (let k = 1; k <= 12; k++) { const u = k / 12; window.scrollTo(0, Math.round(z0 + (ys(DW + 10) - z0) * u * u * (3 - 2 * u))); await tick(); }
        let carried = 0, restActs = 0;
        for (let k = 0; k < 510; k++) { await tick(); const c = f._keepAt || [0, 0]; carried = Math.max(carried, Math.hypot(c[0], c[1])); if (f._down && f._down.s === 'act') restActs++; }
        const z1 = y();
        let apart4 = 0, over = 0, stepMost = 0, pageStep = 250 / 60, prev = (f._keepAt || [0, 0]).slice();
        for (let k = 1; k <= 360; k++) {
          window.scrollTo(0, z1 + 250 * k / 60); await tick();
          if (Math.abs(f._lastFs - y()) > 0) apart4++;
          const c = (f._keepAt || [0, 0]).slice(), st = Math.hypot(c[0] - prev[0], c[1] - prev[1]), own = Math.hypot(prev[0], prev[1]) * (1 - Math.exp(-(1 / 60) / tau));
          stepMost = Math.max(stepMost, st); if (st > own + 0.06) over++; prev = c;
        }
        return { apart, most: Math.round(most * 10) / 10, acts, trail: Math.round(trail * 10) / 10, ahead, back, exactAt, tau, iv: { carried: Math.round(carried * 10) / 10, restActs, apart: apart4, over, stepMost: Math.round(stepMost * 100) / 100, pageStep: Math.round(pageStep * 100) / 100, left: Math.round(Math.hypot(...(f._keepAt || [0, 0])) * 100) / 100 } };
      }, { DW, tau: KEEP.out });
      await m.ctx.close();
      E.errs = m.errs.slice(0, 2);
    }
    ok('the way down (' + w + ' x ' + h + '): past the wide window\'s own mark (DOWN_WIDE) at a thumb\'s pace and resting there, the act plays to its end (' + (D ? D.toFixed(2) : '?') + ' s) and is put away within its length and one beat, and in every frame of it until he has gone in he stands wholly inside the window',
      !!A && A.errs.length === 0 && A.played && Math.abs(A.playMax - D) < 1e-3 && A.putAway != null && A.putAway >= D && A.putAway <= D + DOWN_BEAT + 2 / 60 && A.frames === 120 && A.outFirst2s === 0 && A.outWholeAct === 0, JSON.stringify(A));
    ok('the way down (' + w + ' x ' + h + '): scrolled on evenly at 250 px a second from 40 px before the scene of the attic for 8 s, the film\'s copy of the scroll is the page\'s in every frame (0 px apart): nothing holds it back; and ten notches of 100 px at four a second across the mark trail by no more than one notch, never ahead, never back, and are exact within 30 frames of the last notch',
      !!E && E.errs.length === 0 && E.apart === 0 && E.acts > 0 && E.trail <= 100.5 && E.ahead === 0 && E.back === 0 && E.exactAt != null && E.exactAt <= 30, JSON.stringify(Object.assign({}, E, { iv: undefined })));
    ok('the way down (' + w + ' x ' + h + '): rested at the mark for 8.5 s of the act and then scrolled on evenly at 250 px a second for 6 s, the film\'s copy of the scroll is the page\'s in every frame, and the camera\'s carry only eases back once the page moves (its step in a frame never more than the easing\'s own; the page steps ' + (250 / 60).toFixed(2) + ' px a frame) and is gone by the end',
      !!E && !!E.iv && E.iv.restActs >= 480 && (w !== 1280 || h !== 600 || E.iv.carried > 5) && E.iv.apart === 0 && E.iv.over === 0 && E.iv.left < 0.5 && Number.isFinite(E.iv.stepMost), JSON.stringify(E && E.iv));
  }
}

// What the way down's checks share: the film's DOWN, DOWN_WIDE and the act's length read from home.js, and `run`, one
// load at a size played through legs of scroll (see downAct); null where DOWN cannot be read.
async function downKit(browser, url) {
  const open = opener(browser, url);
  const src = await (await fetch(new URL('assets/home.js', url))).text();
  const DM = src.match(/\nvar DOWN = ([^;]+);/);
  if (!DM) return null;
  const DOWN = new Function('return ' + DM[1])();
  const DWM = src.match(/\nvar DOWN_WIDE = ([0-9.]+);/), DW = DWM ? Number(DWM[1]) : null;
  const KM = src.match(/\nvar DOWN_KEEP = ([^;]+);/), KEEP = KM ? new Function('return ' + KM[1])() : null;
  const sized = (w, h, more) => Object.assign(w > 900 ? { viewport: { width: w, height: h }, isMobile: false, hasTouch: false } : { viewport: { width: w, height: h } }, more || {});
  // one load at a size: from `from` px into the Spex scene's stretch, settled, then legs [frames, to] (the scroll eased
  // from where it stands to `to` over that many frames of 1/60 s; a leg with no `to` rests); every frame what the act
  // shows: its state ('r' kneeling, 'a' playing, 'g' gone), the journey's time, the men drawn (the kneeling man, the
  // man standing), the view, how far the kneeling man is sunk behind the eave, his cap's place, the shadows cast by a
  // man, how far his shadow's near foot is from his near ankle on the screen while he stands on the ground, and a
  // box round the man standing (from his hips and his height, on the canvas, with the canvas's size)
  const run = async (w, h, from, legs, o) => {
    o = o || {};
    const m = await open(o.init || STEPPED, undefined, sized(w, h, o.more));
    const r = await m.page.evaluate(async ({ from, legs, hashAt }) => {
      const f = window.__inspyxFilm, { frame, picture } = window.__t, rows = [];
      const s3 = f._scn.find((x) => x.n === 3), ys = (e) => Math.round(s3.top - f._V + e), step = window.__inspyxClock.mode === 'step';
      window.scrollTo(0, ys(from)); await frame(); f.settle(); for (let i = 0; i < 20; i++) { if (step) window.__clk += 1000 / 60; await frame(); }
      let i = 0;
      for (const [n, to] of legs) {
        const y0 = window.scrollY;
        for (let k = 1; k <= n; k++) {
          if (to != null) { const u = k / n; window.scrollTo(0, Math.round(y0 + (ys(to) - y0) * u * u * (3 - 2 * u))); }
          if (step) window.__clk += 1000 / 60;
          await frame(); i++;
          const M = f._manNow || {}, D = f._down || {}, u = f._manUp && f._manUp.act === 'down' ? f._manUp : null;
          const sh = (f._shadowsNow || []).filter((c) => /^man/.test(c.who));
          let feet = null;
          if (M.up && M.up.ankle && M.up.where !== 'roof' && sh.length === 1) feet = Math.abs(f._gp(sh[0].foot[0][0], sh[0].foot[0][1], 0)[0] - M.up.ankle[0]);
          // (how far his shadow reaches from its near foot, in the ground's units)
          const reach = sh.length === 1 ? Math.max(...sh[0].shade.map((q) => Math.hypot(q[0] - sh[0].foot[0][0], q[1] - sh[0].foot[0][1]))) : null;
          rows.push({ i, rx: M.roof && M.roof.at ? Math.round(M.roof.at[0]) : null, W: f._W, e: Math.round(f._e3), s: D.s ? D.s[0] : '-', t: u ? u.t : null, alpha: M.up ? M.up.alpha : null, reach, roof: !!M.roof, up: !!M.up, view: M.up ? (M.up.view || (M.up.back ? 'back' : 'side')) : M.roof ? 'film' : '', dn: f._downRise, head: f._headAt ? 1 : 0, shadows: sh.length, feet, box: M.up && M.up.hip ? [M.up.hip[0] - 0.5 * (M.up.height || 100), M.up.hip[1] - (M.up.height || 100), M.up.hip[0] + 0.5 * (M.up.height || 100), M.up.hip[1] + 0.6 * (M.up.height || 100), f._W, f._Hh] : null, h: hashAt && hashAt.includes(i) ? picture() : null });
        }
      }
      return { rows, at: ys(0) };
    }, { from, legs, hashAt: o.hashAt || null });
    await m.ctx.close();
    return Object.assign(r, { errs: m.errs.slice(0, 2) });
  };
  const dur = await (async () => { const a0 = src.indexOf('var MAN = (function () {'), b0 = src.indexOf('\n})();', src.indexOf('\nreturn { roof: roof,', a0)); const MAN = new Function(src.slice(a0, b0 + 6) + '\nreturn MAN;')(); const K = new Function('return ' + src.match(/\nvar LADDER = ([^;]+);/)[1])(), AT = new Function('return ' + src.match(/\nvar KNEEL_AT = ([^;]+);/)[1])(); return { MAN, K, AT, dur: MAN.journey('in', 0, K, AT, null, 0).dur }; })();
  const D = dur.dur, N = Math.ceil((D + DOWN_BEAT) * 60) + 40;
  return { open, src, DOWN, DW, KEEP, sized, run, dur, D, N };
}

async function downAct(browser, url, ok) {
  const K = await downKit(browser, url);
  if (!K) { ok('the way down: DOWN can be read from home.js', false); return; }
  const { open, src, DOWN, DW, sized, run, dur, D, N } = K;
  // (1) at a thumb's pace (60 px in 0.2 s) to just past the mark, then resting there, at four sizes: it starts in the
  // first frame past the mark, plays on the clock to its end and is put away within its length and one beat of the
  // film's slow life; exactly one man in every frame until then, none after (the roof empty, no man outside, no cap's
  // place, no man's shadow)
  // (a wide window has its own mark, DOWN_WIDE: the way into the attic carries the roof out of a wide window before
  // DOWN.at; at 1440 x 900 the act is asked for whole, as on a phone, from its own mark)
  const sizes = [[393, 852], [393, 659], [375, 667], [1440, 900]], A = [];
  for (const [w, h] of sizes) {
    const mk = w >= 960 ? DW : DOWN.at;
    const R = await run(w, h, mk - 50, [[12, mk + 10], [N]]);
    const rows = R.rows, s0 = rows.findIndex((q) => q.e >= mk), a0 = rows.findIndex((q) => q.s === 'a'), g0 = rows.findIndex((q, k) => k > a0 && q.s === 'g');
    const during = rows.slice(0, g0 < 0 ? rows.length : g0), after = g0 < 0 ? [] : rows.slice(g0);
    let back = 0; for (let k = 1; k < rows.length; k++) if (rows[k].t != null && rows[k - 1].t != null && rows[k].t < rows[k - 1].t) back++;
    A.push({ size: w + 'x' + h, errs: R.errs.concat(mk == null ? ['no DOWN_WIDE'] : []), start: s0 === a0 && s0 >= 0, playMax: Math.max(...rows.map((q) => q.t || 0)), putAway: g0 < 0 ? null : Math.round((g0 - a0) / 60 * 1000) / 1000, back,
      notOne: during.map((q) => (q.roof ? 1 : 0) + (q.up ? 1 : 0)).map((n, k) => (n === 1 ? -1 : k)).filter((k) => k >= 0).slice(0, 4),
      after: after.length > 30 && after.every((q) => !q.roof && !q.up && !q.head && q.shadows === 0 && q.dn === 1), shadowsDuring: during.every((q) => q.shadows === 1),
      feet: Math.max(0, ...during.map((q) => (q.feet == null ? 0 : q.feet))), feetFrames: during.filter((q) => q.feet != null).length,
      door: (() => { const L = during.filter((q) => q.t != null), last = L[L.length - 1], k0 = L.findIndex((q) => q.t > D - DOWN.fade - 1e-9), F = L.slice(k0), B = L.slice(0, k0);
        const A = L.filter((q) => q.alpha != null);
        let up = 0, jump = 0; for (let k = 1; k < A.length; k++) { if (A[k].alpha > A[k - 1].alpha + 1e-9) up++; jump = Math.max(jump, A[k - 1].alpha - A[k].alpha); }
        const r0 = B.length ? B[B.length - 1].reach : null;
        return { whole: B.every((q) => q.alpha == null || q.alpha === 1), frames: A.filter((q) => q.alpha < 1).length, up, jump: Math.round(jump * 1e3) / 1e3, lastAlpha: last ? last.alpha : null, reach: [r0 && Math.round(r0), last && last.reach != null ? Math.round(last.reach * 10) / 10 : null] }; })() });
  }
  ok('the way down: past the mark at a thumb\'s pace and resting there, he gets up, goes down the ladder and to the front door, on the clock from the first frame past the mark, never backward, to the end of the act (' + D.toFixed(2) + ' s), and it is put away within its length and one beat of the film\'s slow life (1440x900 from the wide mark; 393x852, 393x659, 375x667)',
    A.every((x) => x.errs.length === 0 && x.start && Math.abs(x.playMax - D) < 1e-6 && x.back === 0 && x.putAway != null && x.putAway >= D && x.putAway <= D + DOWN_BEAT + 2 / 60), JSON.stringify(A.map((x) => ({ size: x.size, start: x.start, playMax: x.playMax, putAway: x.putAway, back: x.back, errs: x.errs }))));
  ok('the way down: exactly one man in every frame from before the mark to the end of the act, and after it none: the roof empty, no man outside, no cap\'s place and no man\'s shadow (three phone sizes and 1440 x 900)',
    A.every((x) => x.notOne.length === 0 && x.after), JSON.stringify(A.map((x) => ({ size: x.size, notOne: x.notOne, after: x.after }))));
  ok('the way down: his shadow goes with him (one man\'s shadow in every frame of the act) and, while he stands or walks on the ground, its near foot is under his near ankle to 2 px; it is gone when he is (three phone sizes and 1440 x 900)',
    A.every((x) => x.shadowsDuring && x.feetFrames > 60 && x.feet <= 2 && x.after), JSON.stringify(A.map((x) => ({ size: x.size, shadows: x.shadowsDuring, feet: Math.round(x.feet * 100) / 100, frames: x.feetFrames }))));
  ok('the way down: at the front door he goes in, not gone between two frames: drawn whole until the act\'s last ' + DOWN.fade + ' s, then fainter over at least 12 frames (never more than 0.2 at a step, never back up) to nothing in the last frame he is drawn, his shadow drawn in to his feet with him (under a sixth of its reach) (three phone sizes and 1440 x 900)',
    A.every((x) => x.door.whole && x.door.frames >= 12 && x.door.up === 0 && x.door.jump <= 0.2 && x.door.lastAlpha != null && x.door.lastAlpha <= 0.02 && x.door.reach[0] > 0 && x.door.reach[1] != null && x.door.reach[1] <= x.door.reach[0] / 6),
    JSON.stringify(A.map((x) => Object.assign({ size: x.size }, x.door))));
  // (2) a stop made half-way and a scroll on: past the mark, then on down 60 px while he is on the ladder (2 s in),
  // where the ladder and the door are still in the picture: the act plays to its end all the same (finish the
  // moment, then wait); and carried on 300 px, where the pan has taken him out of the picture, it is put away in the
  // first frame he is wholly out and the film comes to rest (a flick past the office must rest within 4 s)
  {
    const P = await run(393, 852, DOWN.at - 50, [[12, DOWN.at + 10], [120], [30, DOWN.at + 300], [240]]);
    const pr = P.rows, pa = pr.findIndex((q) => q.s === 'a'), pg = pr.findIndex((q, k) => k > pa && q.s === 'g');
    const seenAt = pr.slice(pa, pg < 0 ? pr.length : pg).map((q) => q.box).filter(Boolean);
    const lastBox = pg > 0 ? pr[pg - 1].box : null;
    const outQ = (b) => !b || b[2] < 0 || b[0] > b[4] || b[3] < 0 || b[1] > b[5];
    const po = { errs: P.errs, pa, putAway: pg < 0 ? null : Math.round((pg - pa) / 60 * 1000) / 1000, lastBox, seen: seenAt.length, after: pr.slice(pg + 1).filter((q) => q.up || q.roof).length };
    // (the frame it is put away in may go undrawn, the last picture standing, with him out of it; from the next on)
    ok('the way down: carried on down past where the pan takes him out of the picture, the act is put away while he is wholly out of it, by the end of that scroll (2.5 s after the mark) and a few frames, and nobody is drawn after (393x852)',
      P.errs.length === 0 && pa >= 0 && po.putAway != null && po.putAway <= 2.6 && outQ(lastBox) && po.after === 0, JSON.stringify(po));
  }
  {
    const R = await run(393, 852, DOWN.at - 50, [[12, DOWN.at + 10], [120], [30, DOWN.at + 60], [N - 150]]);
    const rows = R.rows, a0 = rows.findIndex((q) => q.s === 'a'), g0 = rows.findIndex((q, k) => k > a0 && q.s === 'g');
    const o = { errs: R.errs, a0, playMax: Math.max(...rows.map((q) => q.t || 0)), putAway: g0 < 0 ? null : Math.round((g0 - a0) / 60 * 1000) / 1000, end: rows[rows.length - 1] };
    ok('the way down: scrolled on down while he is on the ladder, the act still plays to its end and is put away within its length and one beat (finish the moment, then wait; 393x852)',
      o.errs.length === 0 && a0 >= 0 && Math.abs(o.playMax - D) < 1e-6 && o.putAway != null && o.putAway <= D + DOWN_BEAT + 2 / 60 && !o.end.up && !o.end.roof, JSON.stringify({ a0, playMax: o.playMax, putAway: o.putAway, errs: o.errs }));
  }
  // (3) flying past at eight screens a second: no act, and the place reached shows what a jump there shows (no man)
  {
    const fly = Math.round(300 / (8 * 852 / 60));
    const R = await run(393, 852, DOWN.at - 50, [[fly, DOWN.at + 300], [60]]), J = await run(393, 852, DOWN.at + 300, [[60]]);
    const o = { errs: R.errs.concat(J.errs), acts: R.rows.filter((q) => q.s === 'a').length, end: R.rows[R.rows.length - 1], jump: J.rows[J.rows.length - 1] };
    const same = (q) => q.s === 'g' && !q.roof && !q.up && q.shadows === 0;
    ok('the way down: flying past the mark at eight screens a second no act plays, and the place reached shows what it shows when reached in one jump: nobody on the roof or outside (393x852)',
      o.errs.length === 0 && o.acts === 0 && same(o.end) && same(o.jump), JSON.stringify({ acts: o.acts, end: o.end, jump: o.jump, errs: o.errs }));
  }
  // (4) scrolled back above the mark while he is on the ladder (4 s in): the act is over in the first frame above the
  // mark (and its give), never played backward; he is kneeling on the roof again within 0.5 s; one man in every frame
  {
    const R = await run(393, 852, DOWN.at - 50, [[12, DOWN.at + 10], [240], [15, DOWN.at - DOWN.give - 40], [60]]);
    const rows = R.rows, a0 = rows.findIndex((q) => q.s === 'a'), up = rows.findIndex((q, k) => k > a0 && q.e < DOWN.at - DOWN.give);
    let back = 0; for (let k = 1; k < rows.length; k++) if (rows[k].t != null && rows[k - 1].t != null && rows[k].t < rows[k - 1].t) back++;
    const kneel = rows.findIndex((q, k) => k >= up && q.dn === 0 && q.roof);
    const o = { errs: R.errs, a0, up, onLadder: up > 0 ? rows[up - 1].view : null, atUp: up > 0 ? { s: rows[up].s, up: rows[up].up } : null, back, kneelIn: kneel < 0 ? null : Math.round((kneel - up) / 60 * 1000) / 1000, notOne: rows.filter((q) => (q.roof ? 1 : 0) + (q.up ? 1 : 0) !== 1).map((q) => q.i).slice(0, 4) };
    ok('the way down: scrolled back above the mark while he is on the ladder, the act is over in the first frame above it, never played backward, and he is kneeling on the roof again within 0.5 s, one man in every frame (393x852)',
      o.errs.length === 0 && a0 >= 0 && o.onLadder === 'back' && o.atUp && o.atUp.s === 'r' && !o.atUp.up && back === 0 && o.kneelIn != null && o.kneelIn <= 0.5 && o.notOne.length === 0, JSON.stringify(o));
  }
  // (5) with the clock held, a place reached in one jump, in small steps down and in small steps up gives one picture
  // (above the mark he kneels; at two places below it nobody is on the roof)
  {
    const m = await open(HELD, undefined, sized(393, 852));
    const r = await m.page.evaluate(async ({ places, at }) => {
      const f = window.__inspyxFilm, { frame, picture } = window.__t, s3 = f._scn.find((x) => x.n === 3), ys = (e) => Math.round(s3.top - f._V + e), out = [];
      const look = () => ({ pic: picture(), roof: !!(f._manNow && f._manNow.roof), up: !!(f._manNow && f._manNow.up) });
      for (const e of places) {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, ys(e)); await frame(); await frame(); const jump = look();
        window.scrollTo(0, ys(at - 200)); await frame(); for (let k = at - 200; k <= e; k += 20) { window.scrollTo(0, ys(Math.min(k, e))); await frame(); } window.scrollTo(0, ys(e)); await frame(); await frame(); const down = look();
        window.scrollTo(0, ys(at + 300)); await frame(); for (let k = at + 300; k >= e; k -= 20) { window.scrollTo(0, ys(Math.max(k, e))); await frame(); } window.scrollTo(0, ys(e)); await frame(); await frame(); const upw = look();
        out.push({ e, same: jump.pic === down.pic && down.pic === upw.pic, roof: [jump.roof, down.roof, upw.roof], up: [jump.up, down.up, upw.up] });
      }
      return out;
    }, { places: [DOWN.at - DOWN.give - 30, DOWN.at + 20, DOWN.at + 100], at: DOWN.at });
    await m.ctx.close();
    ok('the way down: with the clock held, a place reached in one jump, in small steps down and in small steps up gives one picture: above the mark he kneels on the roof, at two places below it nobody is on the roof or outside (393x852)',
      m.errs.length === 0 && r.length === 3 && r.every((x) => x.same && x.up.every((v) => !v)) && r[0].roof.every((v) => v) && r[1].roof.every((v) => !v) && r[2].roof.every((v) => !v), JSON.stringify({ r, errs: m.errs }));
  }
  // (6) with reduce motion: no act; above the mark he kneels, below it he is not on the roof, and nothing moves there
  // (the same picture a second apart)
  {
    const R = await run(393, 852, DOWN.at - 50, [[12, DOWN.at + 10], [60]], { more: { reducedMotion: 'reduce' }, hashAt: [12 + 1, 12 + 60] });
    const rows = R.rows, before = rows.slice(0, rows.findIndex((q) => q.e >= DOWN.at)), after = rows.slice(rows.findIndex((q) => q.e >= DOWN.at));
    const hs = rows.filter((q) => q.h != null).map((q) => q.h);
    ok('the way down: with reduce motion no act: above the mark he kneels on the roof, below it nobody is on the roof or outside, and the picture there a second apart is the same (393x852)',
      R.errs.length === 0 && rows.every((q) => q.s !== 'a' && !q.up) && before.length > 0 && before.every((q) => q.roof && q.dn === 0) && after.every((q) => !q.roof) && hs.length === 2 && hs[0] === hs[1], JSON.stringify({ before: before.length, after: after.length, hs, errs: R.errs }));
  }
  // (7) every limb keeps its length to half a unit over the whole act, from the rig (60 frames a second)
  {
    const { MAN, K, AT } = dur, UP = MAN.UP, [UA, FA] = UP.arm, d2 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], (p[2] || 0) - (q[2] || 0));
    let bone = 0, at = '', frames = 0, nan = 0;
    for (let i = 0; i <= Math.ceil(D * 60); i++) {
      const t = i / 60, j = MAN.journey('in', t, K, AT, null, 0.5 * Math.sin(t * 1.3)), p = j.p;
      frames++;
      const L = j.view === 'back' ? [[p.d3.HL, p.d3.KL, UP.thigh], [p.d3.KL, p.d3.AL, UP.shin], [p.d3.HR, p.d3.KR, UP.thigh], [p.d3.KR, p.d3.AR, UP.shin], [p.d3.SL, p.d3.EL, UA], [p.d3.EL, p.d3.WL, FA], [p.d3.SR, p.d3.ER, UA], [p.d3.ER, p.d3.WR, FA]]
        : j.view === 'kneel' ? [[p.Hp, p.Kn, UP.thigh], [p.Kn, p.An, UP.shin], [p.S, p.E, UA], [p.E, p.W, FA]]
          : [[p.Hj, p.Kn, UP.thigh], [p.Kn, p.An, UP.shin], [p.Hf, p.Knf, UP.thigh], [p.Knf, p.Anf, UP.shin], [p.S, p.E, UA], [p.E, p.W, FA]];
      for (const [a, b, len] of L) { const e = Math.abs((j.view === 'back' ? d3(a, b) : d2(a, b)) - len); if (!Number.isFinite(e)) nan++; else if (e > bone) { bone = e; at = t.toFixed(3) + ' ' + j.view + ' ' + j.part; } }
    }
    ok('the way down: every limb keeps its length to half a unit in every frame of the act, on the ladder, standing and walking to the door (the rig, 60 frames a second)',
      nan === 0 && frames > D * 60 && bone <= 0.5, JSON.stringify({ frames, bone: Math.round(bone * 1000) / 1000, at, nan }));
  }
}

// ---- the evening (see "The evening" in the manual): the hours after the attic, the sun setting behind the far trees,
//      the lights coming on place by place, and the night. Each a part of its own.
async function evening(browser, url, ok) {
  await eveDay(browser, url, ok);
  await eveSun(browser, url, ok);
  await eveLights(browser, url, ok);
  await evePages(browser, url, ok);
  await eveNight(browser, url, ok);
  await eveRows(browser, url, ok);
}
// (1) the evening changes nothing before it: at six daytime places, up to the camera's way out of the attic at film time
//     4.40, the film draws what it drew before the evening was made, pixel for pixel (393x852, the clock held, each
//     engine; the numbers were taken from the film as it stood before the evening, by running this part with that
//     home.js served in place of today's: a new browser that draws a pixel differently needs them taken again so)
//     The first four were taken anew when the first screen's words came to end higher on a phone: the street there
//     stands on its floor and lifts (16 px at this size), and the clouds keep their places from the first screen's
//     pose at every later place (each at its own depth), so past the first screen each cloud sits 0.35 to 0.98 px
//     lower, and nothing else moves (camera, planes and sun equal to the thousandth). The attic and 4.40 show no
//     cloud and keep their numbers.
//     The first screen and the office (and the call in WebKit) were taken anew when the low shrub at the ladder's foot
//     came (LADDER_SHRUB): against the film before it, at these places and at 393x659, 375x667 and 1440x900 in both
//     engines, the pictures differ only where that shrub and its shadow are drawn (the cloud's shadow now laid after
//     the ladder and that shrub darkens them with the lawn) and nowhere else (run2b2/rounds/mask-*.jsonl).
//     The first four were taken anew when the house's main roof came to run behind the garage's gable (ROOF_MAIN):
//     against the film before it, at these six places in both engines, the pictures differ only inside the new
//     roof's box (and under a card's glass over it, whose blur carries the roof's change) and nowhere else; the
//     attic and 4.40 do not show the roof and keep their numbers (wide-checks/h4).
//     The attic's was taken anew when his lines came to say the wake word once: against the film before it, at the
//     talk's places in both engines, the pictures differ only where his cards and their strings are drawn, and every
//     other place is the same to the pixel (attic-talk/guard-*.txt).
const EVE_DAY = {
  chromium: [-692501166, -2110300864, 402544560, 1995675093, -629985522, -518675652],
  webkit: [1285300434, 223908099, -1440452776, -931256748, 1406862322, 1087506621],
};
// The six places' pictures, each as one number (picture() of the helpers): each place is drawn once first, as the clock
// check does (WebKit draws a place the very first time with slightly different pixels).
const dayPictures = (page) => page.evaluate(async () => {
  const f = window.__inspyxFilm, { frame, picture } = window.__t, s4 = f._scn.find((x) => x.n === 4);
  const places = [['first screen', 0], ['the call', f.callScroll(0.47)], ['on the way to the tailgate', f.callScroll(1) + 300], ['the office', f.deskScroll(0.5)],
    ['the attic', f.talkScroll(0.2)], ['out of the attic, 4.40', Math.round(s4.top - f._V + 0.4 * s4.h)]];
  for (const [, y] of places) { window.scrollTo(0, 0); await frame(); window.scrollTo(0, y); await frame(); }
  const out = [];
  for (const [name, y] of places) { window.scrollTo(0, 0); await frame(); window.scrollTo(0, y); await frame(); await frame(); out.push({ name, T: Math.round(f._lastT * 1000) / 1000, h: picture() }); }
  return out;
});
async function eveDay(browser, url, ok) {
  const eng = browser.browserType().name();
  const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: 393, height: 852 } });
  const r = await dayPictures(page);
  await ctx.close();
  const want = EVE_DAY[eng] || [], off = r.filter((q, i) => q.h !== want[i]).map((q) => q.name + ' ' + q.h);
  ok('the evening changes nothing before it: six daytime places, the last at 4.40 on the way out of the attic, are the very pictures the film drew before it (393x852, clock held)',
    r.length === 6 && want.length === 6 && off.length === 0 && r[5].T > 4.35 && r[5].T < 4.46 && errs.length === 0, JSON.stringify({ off, T: r.map((q) => q.T), errs: errs.slice(0, 2) }));
}
// (2) the sun sets where it can be watched: on the far trees' layer, its centre on the top of the crown under it at film
//     time 4.70 (within 2 px), its disc in the hour's colour (warm, not the day's white) and flattened to 0.8 of its
//     width; from 4.80 it is behind the trees and no disc is drawn (asked at the first whole pixel of scroll whose film
//     time is 4.80 or more, so that no layout can land a hair before it); and on a short window the evening's pose
//     leaves at least 90 px of sky between the page's card and the trees under the sun (393x852, 393x659, 375x667,
//     clock held)
async function eveSun(browser, url, ok) {
  const out = [];
  for (const [w, h] of [[393, 852], [393, 659], [375, 667]]) {
    const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: w, height: h } });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, s4 = f._scn.find((x) => x.n === 4);
      const at = async (T) => { window.scrollTo(0, 0); await frame(); window.scrollTo(0, Math.round(s4.top - f._V + (T - 4) * s4.h)); await frame(); f.settle(); await frame(); return Math.round(f._lastT * 1000) / 1000; };
      const tree = () => { const S = f._sunAt, cam = f._cam, k = 0.84, wx = cam.x + (S[0] - f._W / 2) / (cam.z * k); return f._Hh / 2 + (f._treeTop(wx) - cam.y) * cam.z * k; };
      const card = () => document.querySelector('[data-scene="4"] [data-card]').getBoundingClientRect().bottom;
      const T1 = await at(4.7), D = f._sunDisc;
      const set = D && { off: Math.round((D.y - tree()) * 10) / 10, flat: Math.round((D.ry / D.r) * 100) / 100, col: D.col };
      const sky = Math.round(tree() - card());
      let y2 = Math.round(s4.top - f._V + 0.79 * s4.h);
      while (f._filmTime(y2, false) < 4.8) y2++;
      while (y2 > 0 && f._filmTime(y2 - 1, false) >= 4.8) y2--;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y2); await frame(); f.settle(); await frame();
      const T2 = f._lastT;
      return { T: [T1, Math.round(T2 * 1000) / 1000], T2, set, sky, gone: !f._sunDisc && !!f._sunAt };
    });
    await ctx.close();
    out.push(Object.assign({ layout: w + 'x' + h, errs: errs.length }, r));
  }
  ok('the sun sets where it can be watched: at 4.70 its centre on the crown under it, its disc warm and flattened to 0.8; from 4.80 (the first whole pixel of scroll at or past it) behind the trees, no disc drawn; and at least 90 px of sky over the trees under the page\'s card on a short window (393x852, 393x659, 375x667)',
    out.every((x) => x.set && Math.abs(x.set.off) <= 2 && x.set.flat >= 0.78 && x.set.flat <= 0.82 && x.set.col[2] < 200 && x.gone && x.sky >= 90 && Math.abs(x.T[0] - 4.7) < 0.01 && x.T2 >= 4.8 && x.T2 < 4.81 && x.errs === 0), JSON.stringify(out));
}

// (3) the lights come on place by place, each as its page leaves the house, not with the hour: at 4.55 none is on; at
//     4.60 the big window's alone (its page has left, the door's not yet); at 4.95 all of them, the big window's pane
//     the lamp's warm light (red at least 240, green 215, blue 40 under red: an unlit pane under the window's glow is
//     near 170, 140, 125), a warm pool on the lawn under it brighter than the lawn beside it (230 units across) by at
//     least POOL_UP levels in all, and the first star drawn and bright (each channel at least 190); scrolled back up
//     to 4.55 all are off again and the pane is the very colour it had (393x852, clock held). Then on the film's own
//     clock, stepped 1/60 s a frame while a thumb scrolls 2 px a frame across the big window's page start (4.58): its
//     light is on (0.95 or more) and its pane lit (green at least 215) 0.3 s after the start, and on the way it caught twice (twice a frame
//     dimmer than the one before)
const POOL_UP = 80;
async function eveLights(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: 393, height: 852 } });
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, s4 = f._scn.find((x) => x.n === 4);
    const g = f._cv.getContext('2d'), d = f._dpr, px = (p) => Array.from(g.getImageData(Math.round(p[0] * d), Math.round(p[1] * d), 1, 1).data.slice(0, 3));
    const at = async (y) => {
      window.scrollTo(0, y); await frame(); f.settle(); await frame();
      const Q = f._lite || {};
      // (a value that is not a finite number stays in the list as words, so that it fails every "on" and every "off")
      return { T: Math.round(f._lastT * 1000) / 1000, on: [Q[0], Q[1], Q[2], Q[4], Q.small].map((v) => Number.isFinite(v) ? Math.round(v * 100) / 100 : 'not a number: ' + v), pane: px(f._pt(1, 95, -88)),
        pool: px(f._gp(115, 34, 0)), lawn: px(f._gp(230, 34, 0)), star: f._starAt ? px(f._starAt) : null };
    };
    window.scrollTo(0, 0); await frame();
    // (just above Last 1's mark; past it, where the moment is finished at once with the clock held; at 4.95; above again)
    const m = f._repMarks(), y95 = Math.round(s4.top - f._V + 0.95 * s4.h);
    return [await at(m[0] - 30), await at(m[0] + 40), await at(y95), await at(m[0] - 30)];
  });
  await ctx.close();
  const s2 = await opener(browser, url)(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
  const live = await s2.page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, s4 = f._scn.find((x) => x.n === 4), y0 = Math.round(s4.top - f._V + 0.57 * s4.h);
    const g = f._cv.getContext('2d'), d = f._dpr, px = (p) => Array.from(g.getImageData(Math.round(p[0] * d), Math.round(p[1] * d), 1, 1).data.slice(0, 3));
    window.scrollTo(0, y0); for (let i = 0; i < 30; i++) { window.__clk += 1000 / 60; await frame(); }
    let y = y0, t0 = null, last = 0, caught = 0, n = 0;
    const seen = [];
    while (n < 200) {
      y += 2; window.scrollTo(0, y); window.__clk += 1000 / 60; await frame(); n++;
      const on = f._lite ? f._lite[0] : 0;
      if (t0 == null && on > 0) t0 = n - 1;
      if (t0 != null) { seen.push(Math.round(on * 100) / 100); if (on < last - 0.05) caught++; last = on; if (n - t0 >= 18) break; }
    }
    return { T: Math.round(f._lastT * 1000) / 1000, frames: t0 == null ? -1 : n - t0, on: f._lite ? f._lite[0] : 0, pane: px(f._pt(1, 95, -88)), caught, seen };
  });
  await s2.ctx.close();
  const [a, b, c, e] = r, sum = (p) => p[0] + p[1] + p[2];
  ok('the lights come on place by place as their pages leave: none just above Last 1\'s mark, every page\'s place lit past it (the moment finished at once with the clock held), all at 4.95 with the pane warm, a pool on the lawn and the first star; all off again scrolled back above the mark (393x852, clock held); on the clock, the big window lit 0.3 s after its page\'s start, catching twice on the way',
    a.on.every((v) => v === 0) && b.on.slice(0, 4).every((v) => v === 1) && c.on.every((v) => v === 1) && c.pane[0] >= 240 && c.pane[1] >= 215 && c.pane[0] - c.pane[2] >= 40 &&
    sum(c.pool) - sum(c.lawn) >= POOL_UP && c.star && c.star.every((v) => v >= 190) && e.on.every((v) => v === 0) && e.pane.join() === a.pane.join() && errs.length === 0 &&
    live.frames === 18 && live.on >= 0.95 && live.pane[1] >= 215 && live.caught >= 2 && s2.errs.length === 0,
    JSON.stringify({ r, live, errs: errs.concat(s2.errs).slice(0, 2) }));
}

// (3b) each light and its page start together, read from the film's state: a stop 40 px past Last 1's mark, then for
//      each of the six places the first frame its page is on its way (_pageU) is the first frame its light is on, and
//      the pages leave one after another (393x852, stepped clock). A light that took its moment from anywhere but its
//      page's start (_pageStart(i), on the moment's clock) would drift from it here.
async function evePages(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(STEPPED, undefined, { viewport: { width: 393, height: 852 } });
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { steps } = window.__t, m = f._repMarks(), F = 1000 / 60;
    // (a reader's stop, not a jump: a jump past the mark plays the short form, whose pages leave at REP.sgap)
    window.scrollTo(0, m[0] - 400); await steps(30, F);
    for (let y = m[0] - 400; y <= m[0] - 1; y += 20) { window.scrollTo(0, Math.min(y, m[0] - 1)); await steps(1, F); }
    window.scrollTo(0, m[0] - 1); await steps(60, F);
    window.scrollTo(0, m[0] + 40);
    const page = [null, null, null, null, null, null], light = [null, null, null, null, null, null];
    for (let k = 0; k < 180; k++) {
      await steps(1, F);
      for (let i = 0; i < 6; i++) {
        if (page[i] == null && (f._pageU || [])[i] > 0) page[i] = k;
        if (light[i] == null && (f._lite || {})[i] > 0) light[i] = k;
      }
    }
    return { page, light };
  });
  await ctx.close();
  ok('each of the six lights comes on with its own page and not apart from it: the first frame a page is on its way is the first frame its light is on, the six one after another (393x852, stepped clock)',
    r.page.every((v, i) => v != null && v === r.light[i] && (i === 0 || v > r.page[i - 1])) && errs.length === 0,
    JSON.stringify({ r, errs: errs.slice(0, 2) }));
}

// (4) night arrives (393x852 at 2x, clock held): at 4.80 the truck's glass gives back the sky of the hour (bluer than
//     the house's unlit glass by at least 6 levels, and less red by at least 8), not a lit room; at 4.90 the neighbours' lamps are
//     coming on one by one (one to seven of the eight lit) and at 4.99 all eight; at 4.95 the stars are round points
//     (at most 60, the smallest at least 1.5 px across), and the moon is up, its lit side bright (each channel at
//     least 170) and clear of the top 12 rows. Under the rising white sheet the night goes on: two pictures 300 px
//     apart differ in at least 1000 pixels, and the road at the sheet's end is darker than at film time 5 but by at
//     most DEEP_MAX (a quarter)
const DEEP_MAX = 0.25;
async function eveNight(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 });
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame } = window.__t, cv = f._cv, g = cv.getContext('2d'), d = f._dpr;
    const px = (p) => Array.from(g.getImageData(Math.round(p[0] * d), Math.round(p[1] * d), 1, 1).data.slice(0, 3));
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], nums = (s) => (s.match(/\d+/g) || []).map(Number);
    const yAt = (T) => { for (let s = 0; s < document.documentElement.scrollHeight; s += 2) if (f._filmTime(s, false) >= T) return s; return 0; };
    const go = async (y) => { window.scrollTo(0, 0); await frame(); window.scrollTo(0, y); await frame(); };
    const lit = () => (f._panes || []).filter((v) => v > 0.99).length;
    await go(yAt(4.8)); const glass = { cab: nums(f._cabTint()), house: nums(f._glass()) };
    await go(yAt(4.9)); const panes49 = lit();
    await go(yAt(4.99)); const panes497 = lit();
    await go(yAt(4.95));
    const m = f._moonAt, night = { stars: f._starN, across: 2 * f._starR * d, moon: m, moonPx: m ? px([m[0] + 0.8 * m[2], m[1]]) : null };
    const s4 = f._scn.find((x) => x.n === 4), a = Math.round(s4.top - f._V + s4.h), b = f._marks.sheet;
    const road = () => px([f._W * 0.75, f._Hc - 37]);
    await go(a); const r0 = road();
    await go(a + 100); const p1 = g.getImageData(0, 0, cv.width, cv.height).data;
    await go(a + 400); const p2 = g.getImageData(0, 0, cv.width, cv.height).data;
    let diff = 0; for (let i = 0; i < p1.length; i += 4) if (Math.abs(p1[i] - p2[i]) + Math.abs(p1[i + 1] - p2[i + 1]) + Math.abs(p1[i + 2] - p2[i + 2]) > 4) diff++;
    await go(b); const r1 = road(), starsEnd = f._starN;
    return { glass, panes49, panes497, night, diff, road: [r0, r1], darker: Math.round(1000 * (1 - lum(r1) / lum(r0))) / 1000, starsEnd };
  });
  await ctx.close();
  const n = r.night, gl = r.glass;
  ok('night arrives: the truck\'s glass gives back the sky of the hour, the neighbours\' lamps light one by one, round stars (at most 60) and a moon lit on its right, and under the rising white sheet the night goes on deepening, the road at most a quarter darker (393x852 at 2x, clock held)',
    gl.cab[2] >= gl.house[2] + 6 && gl.cab[0] <= gl.house[0] - 8 && r.panes49 >= 1 && r.panes49 <= 7 && r.panes497 === 8 &&
    n.stars > 0 && n.stars <= 60 && r.starsEnd <= 60 && r.starsEnd > n.stars && Number.isFinite(n.across) && n.across >= 1.5 && n.moon && n.moon[1] - n.moon[2] >= 12 && n.moonPx.every((v) => v >= 170) &&
    r.diff >= 1000 && r.darker > 0.05 && r.darker <= DEEP_MAX && errs.length === 0,
    JSON.stringify({ r, errs: errs.slice(0, 2) }));
}

// (5) the two colours the page takes from the film's edges stay true through the evening: at film times 4.60, 4.70,
//     4.86 and 5.00 and 400 px under the rising sheet, on an iPhone of 393 x 852 and one of 393 x 659 (clock held),
//     the lid's colour (this._topCol) is within 6 levels of the film's top row (the middle of its five points, as the
//     part lid reads it) and the page's ground (this._groundCol) within 16 of the film's last rows at the right-hand
//     end (the five points it is reckoned at, as the planes' part reads them)
async function eveRows(browser, url, ok) {
  const out = [];
  let errAll = [];
  for (const [w, h] of [[393, 852], [393, 659]]) {
    const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: w, height: h }, userAgent: IPHONE });
    out.push(...await page.evaluate(async (L) => {
      const f = window.__inspyxFilm, { frame } = window.__t, cv = f._cv, g = cv.getContext('2d');
      const yAt = (T) => { for (let s = 0; s < document.documentElement.scrollHeight; s += 2) if (f._filmTime(s, false) >= T) return s; return 0; };
      const nums = (s) => (s.match(/\d+/g) || []).map(Number), r = [];
      for (const [name, y] of [['4.60', yAt(4.6)], ['4.70', yAt(4.7)], ['4.86', yAt(4.86)], ['5.00', yAt(5)], ['under the sheet', yAt(5) + 400]]) {
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, y); await frame();
        const d = g.getImageData(0, 0, cv.width, 1).data, mid = (i) => [0.04, 0.27, 0.5, 0.73, 0.96].map((x) => d[Math.min(cv.width - 1, Math.round(cv.width * x)) * 4 + i]).sort((a, b) => a - b)[2];
        const top = [mid(0), mid(1), mid(2)], low = [0, 0, 0];
        for (let j = 0; j < 5; j++) { const q = g.getImageData(cv.width - 11, cv.height - (4 + 8 * j), 1, 1).data; for (let k = 0; k < 3; k++) low[k] += q[k] / 5; }
        const lid = nums(f._topCol), ground = nums(f._groundCol);
        r.push({ at: L + ' ' + name, lidOff: Math.max(...top.map((v, i) => Math.abs(v - lid[i]))), groundOff: Math.round(Math.max(...low.map((v, i) => Math.abs(v - ground[i])))) });
      }
      return r;
    }, w + 'x' + h));
    errAll = errAll.concat(errs);
    await ctx.close();
  }
  ok('the evening keeps the page\'s two colours true: the lid within 6 levels of the film\'s top row and the page\'s ground within 16 of its last rows, at 4.60, 4.70, 4.86, 5.00 and under the rising sheet (iPhone, 393x852 and 393x659, clock held)',
    out.length === 10 && out.every((q) => q.lidOff <= 6 && q.groundOff <= 16) && errAll.length === 0, JSON.stringify({ out, errs: errAll.slice(0, 2) }));
}

// ---- the report's pages (part `pages`): real pages cut from the report's own pictures, with weight
async function reportPages(browser, url, ok) {
  await pageFaces(browser, url, ok);
  await pagePlain(browser, url, ok);
  await pageCost(browser, url, ok);
  await pagePics(browser, url, ok);
  await pageMoment(browser, url, ok);
  await pageHurry(browser, url, ok);
  await pageHeld(browser, url, ok);
  await pageMarks(browser, url, ok);
  await pageReduce(browser, url, ok);
  await pageDrive(browser, url, ok);
  await pageSame(browser, url, ok);
  await pageReal(browser, url, ok);
  await pageLeave(browser, url, ok);
  await pageLate(browser, url, ok);
}
// Where a film time is first reached on the scroll (whole px), and the place past every page's flight.
const PAGES_HELP = () => {
  window.__rp = {
    yAt: (T) => { const f = window.__inspyxFilm; let y = 0; while (y < document.documentElement.scrollHeight && f._filmTime(y, false) < T) y += 2; while (y > 0 && f._filmTime(y - 1, false) >= T) y--; return y; },
    // a point of the small 3D report scene's screen, u across and v down it (from its four corners as drawn)
    screen: (u, v) => {
      const f = window.__inspyxFilm, q = f._rep3d, C = f._rep3dCorners().map((p) => [q.ox + p[0] * q.g, q.oy + p[1] * q.g]);
      const l = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], L = l(C[0], C[3], v), R = l(C[1], C[2], v);
      return l(L, R, u);
    },
    // where the small scene stands: done (a 1, its screen full, its three cards out)
    done: () => { const D = window.__inspyxFilm._repDrawn || {}; return D.a === 1 && D.rv === 1 && (D.cards || []).every((e) => e === 1); },
  };
};
// (1) a still of the last scene shows the real report: held clock, a place past every page's flight reached in one jump,
//     rest() kept only once the pictures are in: the pages' faces are the real ones, the small 3D report scene stands
//     finished, and the top of its screen is the phone's white bar, not the dark glass (393x852 at 2x)
async function pageFaces(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 }, 'act=none');
  await page.evaluate(PAGES_HELP);
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, d = f._dpr, g = f._cv.getContext('2d');
    // (past every page's flight, and short of where the small scene leaves for the real one: 40 px past Last 2)
    window.scrollTo(0, Math.min(window.__rp.yAt(4.99), f.repMark(1, 40)));
    await f.rest();
    if (!f._rep3d) return { kind: f._faceKind, none: true };
    const px = [0.04, 0.3, 0.5, 0.7, 0.96].map((u) => { const p = window.__rp.screen(u, 0.045); return Array.from(g.getImageData(Math.round(p[0] * d), Math.round(p[1] * d), 1, 1).data.slice(0, 3)); });
    return { kind: f._faceKind, ready: !!(f._rp && f._rp.ready), done: window.__rp.done(), T: f._lastT, px };
  });
  await ctx.close();
  const lum = (r.px || []).filter((p) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2] >= 170).length;
  ok('a still of the last scene shows the real report: past every page\'s flight, reached in one jump with the clock held, rest() is kept once the pictures are in, the faces are cut from the report\'s pictures, the small 3D report scene stands finished, and the top of its screen is the phone\'s white bar, not the dark glass, at three or more of five points across it (393x852 at 2x)',
    r.kind === 'real' && r.ready && r.done && lum >= 3 && errs.length === 0, JSON.stringify({ r, lum: Math.round(lum), errs: errs.slice(0, 2) }));
}
// (2) the pictures refused: rest() is still kept, the pages wear their plain faces, never an empty sheet (the cover's
//     face, as kept, has the plain face's blue band), and the small scene, whose photographs are refused too, is not drawn
async function pagePlain(browser, url, ok) {
  const { ctx, page } = await opener(browser, url)(HELD, undefined, { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 }, 'act=none');
  await page.route(/\/assets\/report-/, (r) => r.abort());
  await page.evaluate(PAGES_HELP);
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, d = f._dpr, g = f._cv.getContext('2d');
    window.scrollTo(0, window.__rp.yAt(4.99));
    const kept = await Promise.race([f.rest().then(() => 1), new Promise((k) => setTimeout(() => k(0), 12000))]);
    const c = f._faces && f._faces.c && f._faces.c[5], x = c && c.getContext('2d');
    const px = c ? [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => Array.from(x.getImageData(Math.round(c.width * k), Math.round(c.height * 0.06), 1, 1).data.slice(0, 3))) : [];
    return { kept, kind: f._faceKind, px, small: !!f._rep3d };
  });
  await ctx.close();
  ok('with the last scene\'s pictures refused, rest() is still kept, the pages wear their plain faces, never an empty sheet (the cover\'s kept face has the plain blue band at three or more of five points across it), and the small 3D report scene is not drawn (393x852 at 2x, clock held)',
    r.kept === 1 && r.kind === 'plain' && !r.small && r.px.filter((p) => p[2] >= p[0] + 40 && p[2] <= 200).length >= 3, JSON.stringify(r));
}
// (3) the pages cost little: over a pass through their flights (stepped clock, 20 px a frame) the pages' routine sets no
//     shadowBlur, and then, at rest past them for 5 s of the clock with the film still drawing, no face and no picture
//     of the small scene is made again (each set is made once for the size: plain faces, real faces, the small scene's)
async function pageCost(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(STEPPED, undefined, { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 }, 'act=none');
  await page.evaluate(PAGES_HELP);
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame, steps } = window.__t, g = f._cv.getContext('2d');
    const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(g), 'shadowBlur');
    let inside = false, sets = 0, calls = 0;
    Object.defineProperty(g, 'shadowBlur', { configurable: true, get() { return desc.get.call(this); }, set(v) { if (inside && v) sets++; desc.set.call(this, v); } });
    const own = f._pagesE;
    f._pagesE = function () { inside = true; calls++; try { return own.apply(this, arguments); } finally { inside = false; } };
    const y0 = window.__rp.yAt(4.5), y1 = window.__rp.yAt(4.99);
    window.scrollTo(0, y0 - 200); await frame(); f.settle(); await steps(30, 1000 / 60);
    for (let y = y0; y <= y1; y += 20) { window.scrollTo(0, y); await steps(1, 1000 / 60); }
    window.scrollTo(0, y1); await steps(120, 1000 / 60);
    const made = f._faceMade, c0 = calls;
    await steps(300, 1000 / 60);
    return { sets, calls: c0, made, madeAfter: f._faceMade, drawnAtRest: calls - c0, kind: f._faceKind };
  });
  await ctx.close();
  ok('the pages cost little: through their flights the pages\' routine sets no shadowBlur, and at rest past them for 5 s of the clock, with the film drawing, no face and no picture of the small 3D report scene is made again (393x852 at 2x, stepped clock)',
    r.sets === 0 && r.calls > 20 && r.made <= 3 && r.madeAfter === r.made && r.drawnAtRest > 0 && r.kind === 'real' && errs.length === 0, JSON.stringify({ r, errs: errs.slice(0, 2) }));
}
// (4) the last scene's pictures: none is asked for until the visitor is within two screens of the last scene (40 px
//     short of it: none; 40 px into it: all seven), and over a visit down to the end of the white sheet no report
//     picture is asked for but the three the 3D report scene shows (by their addresses as the page names them, each of
//     which loads) and the four photographs of that scene, each once (393x852)
async function pagePics(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(STEPPED, undefined, { viewport: { width: 393, height: 852 } }, 'act=none');
  const asked = [];
  page.on('request', (q) => { if (/\/assets\/report-/.test(q.url())) asked.push(q.url().replace(/^.*\/assets\//, '')); });
  const r = await page.evaluate(async () => {
    // (two screens above the place where the last scene's stretch stands at the top of the screen; each scroll is
    // logged with the page's own time, so every request can be placed on the scroll by the browser's own record of it)
    const f = window.__inspyxFilm, { steps } = window.__t, s4 = f._scn.find((x) => x.n === 4), at = s4.top - 2 * f._V;
    const log = [], go = (y) => { window.scrollTo(0, y); log.push([performance.now(), window.scrollY]); };
    // (and nothing of the last scene's moments is stepped in the frames of the earlier scenes, more than two screens
    // before the last scene first shows)
    const c = window.__t.count('_repMarks'), far = s4.top - 3 * f._V - 40;
    let early = -1;
    for (let y = 0; y <= at - 40; y += 60) { go(y); await steps(1, 1000 / 60); if (y <= far) early = c.n; }
    go(at - 40); await steps(2, 1000 / 60);
    const before = !!(f._rp && f._rp.ask);
    go(at + 40); await steps(2, 1000 / 60);
    const after = !!(f._rp && f._rp.ask);
    await new Promise((k) => setTimeout(k, 1500));
    const where = {};
    for (const e of performance.getEntriesByType('resource')) {
      const k = e.name.replace(/^.*\/assets\//, '');
      if (!/^report-3d-/.test(k) || k in where) continue;
      let y = 0; for (const q of log) if (q[0] <= e.startTime) y = q[1];
      where[k] = y;
    }
    return { before, after, at, where, early };
  });
  const mid = asked.slice();
  const s = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { steps } = window.__t;
    for (let y = window.scrollY; y <= f._marks.foot; y += 200) { window.scrollTo(0, y); await steps(1, 1000 / 60); }
    await new Promise((k) => setTimeout(k, 1500));
    const imgs = Array.from(document.querySelectorAll('[data-shot] img')).map((i) => ({ src: (i.currentSrc || i.src).replace(/^.*\/assets\//, ''), ok: i.complete && i.naturalWidth > 0 }));
    return { imgs };
  });
  await ctx.close();
  const names = s.imgs.map((i) => i.src);
  const shots = ['report-3d-phone.webp', 'report-3d-clip.webp', 'report-3d-sign.webp', 'report-3d-pdf.webp'];
  ok('the last scene\'s pictures: the film asks for none until the visitor is within two screens of the last scene (the four photographs, which only the film shows, first asked there, by the browser\'s own record), then the seven are asked for, nothing of the last scene\'s moments is stepped in the frames of the earlier scenes, and over the whole visit no report picture is asked for but the three the 3D report scene shows, each loading, and the four photographs of that scene, each once (393x852)',
    !r.before && r.after && r.early === 0 && Object.keys(r.where).length === 4 && Object.values(r.where).every((y) => y >= r.at) && mid.length === 7 && asked.every((a) => names.includes(a) || shots.includes(a)) && shots.every((a) => asked.filter((b) => b === a).length === 1) && new Set(asked).size === 7 && s.imgs.length === 3 && s.imgs.every((i) => i.ok) && errs.length === 0,
    JSON.stringify({ r, mid, asked, names, errs: errs.slice(0, 2) }));
}
// (4b) never two phones: the small scene leaves before the page's own 3D report scene is seen, by the scroll alone
//      (clock held, so a place has one picture). P is where the real phone's top enters the screen (from the layout).
//      Stepping the scroll by 10 px from Last 2 to P + 900 and back: at no place is the small scene drawn stronger than
//      0.02 while any px of the real phone or of its three cards is inside the screen; it stands whole at its place
//      at rest at Last 2 + 40; it is not drawn from P - 30 on; and the picture at P - 90 reached from above is the
//      picture reached from below. At 393x852, 393x659, 375x667 and 320x568.
async function pageLeave(browser, url, ok) {
  const out = [];
  let errAll = [];
  for (const [w, h] of [[393, 852], [393, 659], [375, 667], [320, 568]]) {
    const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: w, height: h } }, 'act=none');
    out.push(await page.evaluate(async (L) => {
      const f = window.__inspyxFilm, { frame, picture } = window.__t, m = f._repMarks();
      const real = ['.ph', '.fl-clip', '.fl-sign', '.fl-pdf'].map((q) => document.querySelector('[data-shot] ' + q));
      const seen = () => real.some((e) => { const b = e && e.getBoundingClientRect(); return b && b.width > 0 && b.height > 0 && b.top < innerHeight && b.bottom > 0 && b.left < innerWidth && b.right > 0; });
      const P = Math.round(f._phTop - (f._Hs || f._V)), a = () => (f._rep3d ? f._rep3d.a : 0);
      window.scrollTo(0, m[1] + 40); await f.rest(); await frame();
      const A = f._rep3dAt(f._W, f._Hh), q = f._rep3d || {}, whole = a() === 1 && Math.abs(q.oy - A.oy) < 0.01 && Math.abs(q.ox - A.ox) < 0.01;
      let both = [], late = [], firstSeen = null;
      const at = async (y) => { window.scrollTo(0, y); await frame(); const s = seen(), k = a(); if (s && firstSeen == null) firstSeen = y; if (s && k > 0.02) both.push([y, Math.round(k * 1000) / 1000]); if (y >= P - 30 && f._rep3d) late.push(y); };
      for (let y = m[1]; y <= P + 900; y += 10) await at(y);
      for (let y = P + 900; y >= m[1]; y -= 10) await at(y);
      window.scrollTo(0, P - 300); await frame(); window.scrollTo(0, P - 90); await frame(); const down = picture(), kd = a();
      window.scrollTo(0, P + 300); await frame(); window.scrollTo(0, P - 90); await frame(); const up = picture(), ku = a();
      return { size: L, m, P, whole, firstSeen, both: both.slice(0, 4), nBoth: both.length, late: late.slice(0, 4), same: down === up, k90: [kd, ku] };
    }, w + 'x' + h));
    errAll = errAll.concat(errs);
    await ctx.close();
  }
  ok('never two phones: from Last 2 to the real 3D report scene and back, in steps of 10 px, the small scene is never drawn stronger than 0.02 while any px of the real phone or its cards is on the screen; it stands whole at its place at rest 40 px past Last 2, is not drawn from 30 px before the real phone enters, and the picture 90 px before is the same reached from above or below (393x852, 393x659, 375x667, 320x568, clock held)',
    out.length === 4 && out.every((q) => q.whole && q.nBoth === 0 && q.late.length === 0 && q.same && q.k90[0] > 0 && q.k90[0] < 1 && q.firstSeen != null) && errAll.length === 0, JSON.stringify({ out, errs: errAll.slice(0, 2) }));
}
// (4c) pictures that come in late never pop: with the last scene's pictures held back, a visitor comes onto Last 1
//      slowly and stops; the pages play with their plain faces; once the moment has gone by the pictures are let
//      through, and the small scene comes in as at the moment's start: its strength rises from nothing to whole over
//      at least 0.25 s, and only then do its three cards spring out, in their order (393x852, stepped clock)
async function pageLate(browser, url, ok) {
  let open = null;
  const gate = new Promise((k) => { open = k; });
  const { ctx, page, errs } = await opener(browser, url)(STEPPED, undefined, { viewport: { width: 393, height: 852 } }, 'act=none');
  // (held from the page's load on: the film asks for them only far down, and the page's load does not wait for them)
  await page.route(/\/assets\/report-/, async (rt) => { await gate; await rt.continue(); });
  const r1 = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { steps } = window.__t, m = f._repMarks(), F = 1000 / 60;
    window.scrollTo(0, m[0] - 300); await steps(30, F);
    for (let y = m[0] - 300; y <= m[0] + 40; y += 10) { window.scrollTo(0, y); await steps(1, F); }
    await steps(360, F);
    return { asked: !!(f._rp && f._rp.ask), ready: !!(f._rp && f._rp.ready), kind: f._faceKind, drawn: !!f._rep3d, U: (f._pageU || []).slice() };
  });
  open();
  const r2 = await page.evaluate(async () => {
    const f = window.__inspyxFilm, F = 1000 / 60, t0 = performance.now();
    while (!(f._rp && f._rp.ready) && performance.now() - t0 < 8000) await new Promise((k) => setTimeout(k, 20));
    const a = [], cards = [null, null, null];
    let first = null, whole = null;
    for (let k = 0; k < 180; k++) {
      window.__clk += F; await window.__t.frame();
      const v = f._rep3d ? f._rep3d.a : 0, D = f._repDrawn || {};
      a.push(Math.round(v * 1000) / 1000);
      if (first == null && v > 0) first = k;
      if (whole == null && v === 1) whole = k;
      (D.cards || []).forEach((e, j) => { if (cards[j] == null && e > 0 && f._rep3d) cards[j] = k; });
    }
    return { first, whole, cards, a: a.slice(0, 30), kind: f._faceKind, D: f._repDrawn };
  });
  await ctx.close();
  ok('pictures that come in late never pop: the moment played with plain faces and nothing in the small scene\'s place; when the pictures come, its strength rises from nothing to whole over at least 0.25 s, and its three cards spring out only after, in their order (393x852, stepped clock)',
    r1.asked && !r1.ready && r1.kind === 'plain' && !r1.drawn && r1.U.every((v) => v === 1) && r2.first != null && r2.whole != null && (r2.whole - r2.first) >= 14 && r2.cards.every((v) => v != null) && r2.cards[0] >= r2.whole && r2.cards[0] < r2.cards[1] && r2.cards[1] < r2.cards[2] && r2.kind === 'real' && errs.length === 0,
    JSON.stringify({ r1, r2, errs: errs.slice(0, 2) }));
}
// (5) the report writes itself on the clock (Last 1), read from the film's state (393x852, stepped clock): no page is
//     out one frame before the mark, nor for 1 s on it, and the small scene is not there; a stop 40 px past it: the
//     small scene comes first (its pictures in before the stop: there in the moment's own first frame, whole in
//     REP.arrive, 0.3 s, before any page is in); within 4 s
//     all six pages are in its screen, the cover last, the screen full and its three cards out; the six go in REP.gap
//     (0.22 s) apart within 2 frames, each uncovering its sixth of the screen; the cards spring out after the cover,
//     clip, signature, chip, REP.cardGap (0.12 s) apart within 2 frames; the vent's page is face up from its start for
//     0.25 to 0.45 s; scrolled back above the mark, no page is out within 1 s, the six places are dark, and the small
//     scene is gone within 0.3 s
async function pageMoment(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(STEPPED, undefined, { viewport: { width: 393, height: 852 } }, 'act=none');
  await page.evaluate(PAGES_HELP);
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { steps } = window.__t, m = f._repMarks(), F = 1000 / 60;
    const U = () => (f._pageU || [0, 0, 0, 0, 0, 0]).slice();
    window.scrollTo(0, m[0] - 400); await steps(30, F);
    let before = 0;
    for (let y = m[0] - 400; y <= m[0] - 1; y += 20) { window.scrollTo(0, Math.min(y, m[0] - 1)); await steps(1, F); before = Math.max(before, ...U()); }
    window.scrollTo(0, m[0] - 1); await steps(60, F); before = Math.max(before, ...U());
    const aBefore = (f._repDrawn && f._repDrawn.a) || 0;
    // (the pictures in before the stop, as for any visitor who came down the page at a reader's pace)
    const t0 = performance.now();
    while (!(f._rp && f._rp.ready) && performance.now() - t0 < 8000) await new Promise((k) => setTimeout(k, 20));
    const inBefore = !!(f._rp && f._rp.ready);
    window.scrollTo(0, m[0] + 40);
    const land = [null, null, null, null, null, null], start = [null, null, null, null, null, null], rv0 = [null, null, null, null, null, null], rise = [null, null, null, null, null, null], cards = [null, null, null];
    let face = 0, faceOn = true, a0 = null, a1 = null;
    for (let k = 0; k < 240; k++) {
      await steps(1, F);
      const o = f._pagesOut || [], D = f._repDrawn || {};
      if (a0 == null && D.a > 0) a0 = k;
      if (a1 == null && D.a === 1) a1 = k;
      (D.cards || []).forEach((e, j) => { if (cards[j] == null && e > 0) cards[j] = k; });
      for (const q of o) {
        if (start[q.i] == null && q.p > 0) start[q.i] = k;
        if (land[q.i] == null && q.landed) { land[q.i] = k; rv0[q.i] = D.rv; }
        if (land[q.i] != null && rise[q.i] == null && k - land[q.i] === 18) rise[q.i] = Math.round((D.rv - rv0[q.i]) * 1000) / 1000;
        if (q.i === 4 && start[4] != null && faceOn) { if (q.face) face++; else faceOn = false; }
      }
    }
    const end = { U: U(), done: window.__rp.done(), D: f._repDrawn };
    window.scrollTo(0, m[0] - 60);
    let back = null, gone = null;
    for (let k = 0; k < 60; k++) { await steps(1, F); if (back == null && U().every((v) => v === 0)) back = k; if (gone == null && !((f._repDrawn || {}).a > 0)) gone = k; }
    const lite = [0, 1, 2, 3, 4, 5].map((i) => Math.round(((f._lite || {})[i] || 0) * 100) / 100);
    return { before, aBefore, inBefore, a0, a1, start, land, rise, cards, face: Math.round(face / 6) / 10, end, back, gone, lite };
  });
  await ctx.close();
  const gaps = r.land.slice(1).map((v, i) => v - r.land[i]), cgaps = r.cards.slice(1).map((v, i) => v - r.cards[i]);
  ok('the report writes itself on the clock: no page is out and no small scene stands one frame before Last 1\'s mark nor while the visitor stands just above it; 4 s after a stop 40 px past it all six pages are in the small 3D report scene\'s screen, the cover last, the screen full and the three cards out (393x852, stepped clock)',
    r.before === 0 && r.aBefore === 0 && r.end.U.every((v) => v === 1) && r.end.done && r.land[5] === Math.max(...r.land) && errs.length === 0, JSON.stringify({ before: r.before, aBefore: r.aBefore, land: r.land, end: r.end, errs: errs.slice(0, 2) }));
  ok('the small scene comes first (with its pictures in before the stop, it is there in the moment\'s own first frame, whole within 0.3 s and before the first page is in), the six pages go into its screen 0.22 s apart within 2 frames, each uncovering its sixth of the screen, the three cards spring out after the cover in order 0.12 s apart within 2 frames, and the vent\'s page is face up from its start for 0.25 to 0.45 s (393x852, stepped clock)',
    r.inBefore && r.a0 === 0 && r.a1 != null && r.a1 <= r.a0 + 20 && r.a1 < r.land[0] && r.land.every((v) => v != null) && gaps.every((g) => Math.abs(g - 13.2) <= 2) && r.rise.every((v) => v != null && v >= 0.16 && v <= 0.34) && r.cards.every((v) => v != null) && r.cards[0] > r.land[5] && cgaps.every((g) => Math.abs(g - 7.2) <= 2) && r.face >= 0.25 && r.face <= 0.45,
    JSON.stringify({ inBefore: r.inBefore, a0: r.a0, a1: r.a1, land: r.land, gaps, rise: r.rise, cards: r.cards, cgaps, face: r.face, start: r.start }));
  ok('scrolled back above Last 1\'s mark, no page is out within 1 s, the six places are dark again and the small scene is gone within 0.3 s (393x852, stepped clock)',
    r.back != null && r.back <= 60 && r.gone != null && r.gone <= 19 && r.lite.every((v) => v <= 0.05), JSON.stringify({ back: r.back, gone: r.gone, lite: r.lite }));
}
// (6) the moment finishes whatever the visitor does next, and a fly-past plays it short (393x852, stepped clock): a
//     visitor who goes on scrolling slowly for 0.5 s past the mark and stops sees the finished small scene 3 s later
//     (every page in, the screen full, the cards out); flying past both marks at eight screens a second never more than
//     two pages are part-way at once, and 4 s after the stop the pages and the small scene stand where a jump to that
//     place puts them (settle()), the cover in last
async function pageHurry(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(STEPPED, undefined, { viewport: { width: 393, height: 852 } }, 'act=none');
  await page.evaluate(PAGES_HELP);
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { steps, frame } = window.__t, m = f._repMarks(), F = 1000 / 60;
    const U = () => (f._pageU || [0, 0, 0, 0, 0, 0]).slice();
    window.scrollTo(0, m[0] - 200); await steps(30, F);
    for (let y = m[0] - 200; y < m[0]; y += 4) { window.scrollTo(0, y); await steps(1, F); }
    for (let k = 0; k <= 30; k++) { window.scrollTo(0, m[0] + 2 * k); await steps(1, F); }
    await steps(180, F);
    const slow = { U: U(), done: window.__rp.done(), stopAt: window.scrollY - m[0] };
    window.scrollTo(0, m[0] - 500); await frame(); f.settle(); await steps(30, F);
    const px = Math.round(8 * window.innerHeight / 60);
    let most = 0;
    // (on to 60 px past Last 2, short of where the small scene leaves for the real one)
    for (let y = m[0] - 500; y <= m[1] + 60; y += px) { window.scrollTo(0, y); await steps(1, F); most = Math.max(most, U().filter((v) => v > 0 && v < 1).length); }
    for (let k = 0; k < 240; k++) { await steps(1, F); most = Math.max(most, U().filter((v) => v > 0 && v < 1).length); }
    const pick = () => ({ pages: (f._pagesOut || []).map((q) => [q.i, q.landed, Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10, Math.round(q.rot * 1000) / 1000]), done: window.__rp.done(), boxes: f._rep3d && f._rep3d.boxes });
    const flown = pick(); f.settle(); await frame(); const jump = pick();
    return { slow, most, flown, jump };
  });
  await ctx.close();
  ok('a stop made 0.5 s into Last 1 (scrolling on slowly past its mark) still ends on the finished small 3D report scene: every page in its screen, the screen full, the three cards out (393x852, stepped clock)',
    r.slow.U.every((v) => v === 1) && r.slow.done && r.slow.stopAt < 120 && errs.length === 0, JSON.stringify({ slow: r.slow, errs: errs.slice(0, 2) }));
  ok('flying past both marks at eight screens a second, never more than two pages are part-way at once, and the pages and the small scene end where a jump to that place puts them: every page in, the scene finished, its four pictures in the same places (393x852, stepped clock)',
    r.most <= 2 && r.flown.pages.length === 6 && r.flown.pages.every((q) => q[1]) && r.flown.done && !!r.flown.boxes && JSON.stringify(r.flown) === JSON.stringify(r.jump), JSON.stringify(r));
}
// (7) with the clock held a place has one picture: past Last 1, between the two marks and past Last 2, the place
//     reached in one jump, in small steps down and in small steps up gives one picture; just above Last 1 no page is
//     out, past it the stack is finished (393x852)
async function pageHeld(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: 393, height: 852 } }, 'act=none');
  await page.evaluate(PAGES_HELP);
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { frame, picture } = window.__t, m = f._repMarks(), out = [];
    const look = () => ({ pic: picture(), U: (f._pageU || []).slice().concat(window.__rp.done() ? ['done'] : []) });
    // (the last scene's pictures in first, as for any still: one place drawn before and after they arrive is not the
    // question here, see pageFaces)
    window.scrollTo(0, m[0] + 40); await f.rest();
    for (const y of [m[0] - 30, m[0] + 40, Math.round((m[0] + m[1]) / 2), m[1] + 60]) {
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y); await frame(); await frame(); const jump = look();
      window.scrollTo(0, m[0] - 300); await frame(); for (let k = m[0] - 300; k <= y; k += 20) { window.scrollTo(0, Math.min(k, y)); await frame(); } window.scrollTo(0, y); await frame(); await frame(); const down = look();
      window.scrollTo(0, m[1] + 400); await frame(); for (let k = m[1] + 400; k >= y; k -= 20) { window.scrollTo(0, Math.max(k, y)); await frame(); } window.scrollTo(0, y); await frame(); await frame(); const upw = look();
      out.push({ y: y - m[0], same: jump.pic === down.pic && down.pic === upw.pic, U: [jump.U, down.U, upw.U].map((u) => u.join()) });
    }
    return out;
  });
  await ctx.close();
  const none = '0,0,0,0,0,0', all = '1,1,1,1,1,1,done';
  ok('with the clock held a place has one picture: just above Last 1, past it, between the two marks and past Last 2, the place reached in one jump, in small steps down and in small steps up is drawn alike; no page is out above the mark and past it the small 3D report scene stands finished, every page in (393x852)',
    r.length === 4 && r.every((q) => q.same) && r[0].U.every((u) => u === none) && r.slice(1).every((q) => q.U.every((u) => u === all)) && errs.length === 0, JSON.stringify({ r, errs: errs.slice(0, 2) }));
}
// (8) the marks follow the 3D report scene's phone: with P the scroll at which the phone's top edge enters the screen
//     (its place in the layout, read here from the page's boxes without its own moves), Last 1 is the later of 700 px
//     into the last scene's stretch and P - 460, and Last 2 the later of Last 1 + 200 and P - 220, at 393x852, 393x659,
//     375x667 and 320x568; and the finished report stands that many px before the phone reaches it
async function pageMarks(browser, url, ok) {
  const out = [];
  let errAll = [];
  for (const [w, h] of [[393, 852], [393, 659], [375, 667], [320, 568]]) {
    const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: w, height: h } }, 'act=none');
    out.push(await page.evaluate(() => {
      const f = window.__inspyxFilm, sec = Array.from(document.querySelectorAll('[data-scene]')).filter((e) => parseFloat(e.getAttribute('data-scene')) === 4)[0];
      const top = (el) => { let y = 0; for (let e = el; e; e = e.offsetParent) y += e.offsetTop; return y; };
      const hero = document.querySelector('[data-scene="0"]'), V = hero ? hero.offsetHeight : innerHeight, svh = document.querySelector('[data-svh]');
      const P = top(document.querySelector('[data-shot] .ph')) - (svh ? svh.offsetHeight : innerHeight);
      const a = Math.max(top(sec) - V + 700, P - 460), b = Math.max(a + 200, P - 220);
      return { size: innerWidth + 'x' + innerHeight, want: [a, b], got: [f.repMark(0), f.repMark(1)], stands: P - a };
    }));
    errAll = errAll.concat(errs);
    await ctx.close();
  }
  ok('the two moments\' marks follow the 3D report scene\'s phone: Last 1 at the later of 700 px into the last scene and P - 460, Last 2 at the later of Last 1 + 200 and P - 220, P read from the layout (393x852, 393x659, 375x667, 320x568)',
    out.length === 4 && out.every((q) => Math.abs(q.got[0] - q.want[0]) <= 1 && Math.abs(q.got[1] - q.want[1]) <= 1) && errAll.length === 0, JSON.stringify({ out, errs: errAll.slice(0, 2) }));
}
// (9) with reduce motion the moments are stills: scrolling down past Last 1 in small steps, the stack is finished in the
//     first frame past the mark, nothing of the moment plays, and the picture is the same a second later (393x852)
async function pageReduce(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(STEPPED, undefined, { viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' }, 'act=none');
  await page.evaluate(PAGES_HELP);
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { steps, picture } = window.__t, m = f._repMarks(), F = 1000 / 60, seen = [];
    let played = false;
    for (let y = m[0] - 100; y <= m[1] + 60; y += 10) { window.scrollTo(0, y); await steps(1, F); played = played || !!(f._repNow && f._repNow.playing); const D = f._repDrawn || {}; seen.push((f._pageU || []).join() + (D.a > 0 ? (window.__rp.done() ? '|done' : '|part') : '')); }
    const p0 = picture(); await steps(60, F); const p1 = picture();
    return { gone: !!(f._driveNow && f._driveNow.gone), played, first: seen[seen.findIndex((u, k) => k > 0 && u !== seen[0])], same: p0 === p1, last: seen[seen.length - 1] };
  });
  await ctx.close();
  ok('with reduce motion the two moments are stills: scrolled down past Last 1 and Last 2 the small 3D report scene stands finished, every page in, in the first frame it shows, the kerb is empty past Last 2, nothing of either moment plays, and the picture holds a second later (393x852)',
    !r.played && r.gone && r.first === '1,1,1,1,1,1|done' && r.last === '1,1,1,1,1,1|done' && r.same && errs.length === 0, JSON.stringify({ r, errs: errs.slice(0, 2) }));
}
// (10) the day ends with a person (393x852, stepped clock): a stop past Last 1 brings the inspector out walking (one
//      man: nobody kneels on the roof) and 12 s later he stands at the truck's door, not on the lawn, nothing moving;
//      before Last 2 the truck is drawn; 4 s after a stop past Last 2 it is gone (state) and three points of its body
//      no longer show its colour; at no frame of its leaving does a beam or a tail light reach the last 40 rows at the
//      right end of the canvas; scrolled back above Last 2 the truck is there again within 0.3 s
async function pageDrive(browser, url, ok) {
  const { ctx, page, errs } = await opener(browser, url)(STEPPED, undefined, { viewport: { width: 393, height: 852 } }, 'act=none');
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, { steps } = window.__t, m = f._repMarks(), F = 1000 / 60, g = f._cv.getContext('2d'), d = f._dpr;
    const px = (p) => Array.from(g.getImageData(Math.round(p[0] * d), Math.round(p[1] * d), 1, 1).data.slice(0, 3));
    window.scrollTo(0, m[0] - 400); await steps(30, F);
    for (let y = m[0] - 400; y <= m[0] - 1; y += 20) { window.scrollTo(0, Math.min(y, m[0] - 1)); await steps(1, F); }
    window.scrollTo(0, m[0] - 1); await steps(60, F);
    window.scrollTo(0, m[0] + 40);
    let two = 0, walked = 0;
    for (let k = 0; k < 720; k++) { await steps(1, F); const u = f._manNow && f._manNow.up; if (u && f._manNow.roof) two++; if (f._manUp && f._manUp.pose === 'walk' && f._manUp.t > 0 && f._manUp.t < 8) walked++; }
    const door = f._pt(f._G.k, f._G.xF + 147, f._G.yG - 40), hip = f._manNow.up && f._manNow.up.hip, still = !f._moving;
    const pts = [[60, -50], [140, -70], [250, -40]].map((q) => f._pt(f._G.k, f._G.xF + q[0], f._G.yG + q[1]));
    const before = { drawn: !f._driveNow.gone, px: pts.map(px) };
    window.scrollTo(0, m[1] + 40);
    const W = f._W, Hc = f._Hc, inRows = (b) => b[2] > W - 60 && b[3] > Hc - 40;
    let rowsHit = 0, lit = 0;
    for (let k = 0; k < 240; k++) { await steps(1, F); const bx = f._driveBoxes || []; if (bx.length) lit++; if (bx.some(inRows)) rowsHit++; }
    const after = { gone: f._driveNow.gone, px: pts.map(px) };
    window.scrollTo(0, m[1] - 60);
    let back = null;
    for (let k = 0; k < 30; k++) { await steps(1, F); if (back == null && !f._driveNow.gone) back = k; }
    return { two, walked, hip, door, still, before, after, rowsHit, lit, back, man: f._manUp && JSON.stringify(f._manUp).slice(0, 120) };
  });
  await ctx.close();
  const diff = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  ok('the day ends with a person: past Last 1 the inspector walks out (never two men), and 12 s after the stop he stands at the truck\'s door, nothing moving (393x852, stepped clock)',
    r.two === 0 && r.walked > 300 && r.hip && Math.abs(r.hip[0] - r.door[0]) < 30 && r.still && errs.length === 0, JSON.stringify({ man: r.man, two: r.two, walked: r.walked, hip: r.hip, door: r.door, still: r.still, errs: errs.slice(0, 2) }));
  ok('the truck leaves in Last 2: drawn before it, gone 4 s after a stop past it (state, and three points of its body no longer its colour), its lights never in the last 40 rows at the right end, and there again within 0.3 s of scrolling back above Last 2 (393x852, stepped clock)',
    r.before.drawn && r.after.gone && r.before.px.every((p, i) => diff(p, r.after.px[i]) > 30) && r.lit > 30 && r.rowsHit === 0 && r.back != null && r.back <= 18, JSON.stringify({ before: r.before, after: r.after, lit: r.lit, rowsHit: r.rowsHit, back: r.back }));
}

// The page's own 3D report scene photographed at rest, as tools/shot-pictures.js takes it, in the engine at hand: "reduce
// motion" stands it at its resting pose (progress 1, the cards' drift at its start); everything else is hidden in place
// and every ground made clear; the phone whole and each card with its shadow, each trimmed to what is there. Returns
// each picture (png, base64, at dsf px a px) and its box in px from the middle of the stage's top edge. At a narrow
// width the page's own edge cuts the clip card's outer shadow, and so does the photograph.
async function realShots(browser, url, w, h, dsf) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, reducedMotion: 'reduce', isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'load' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
  const o = await page.evaluate(async () => {
    const st = document.querySelector('[data-shot] .shot-stage');
    window.scrollTo(0, st.getBoundingClientRect().top + window.pageYOffset - 20);
    const imgs = Array.from(document.querySelectorAll('[data-shot] img'));
    imgs.forEach((i) => { i.loading = 'eager'; });
    await Promise.all(imgs.map((i) => (i.complete && i.naturalWidth ? 1 : new Promise((k) => { i.onload = k; i.onerror = k; }))));
    await Promise.all(imgs.map((i) => i.decode().catch(() => 0)));
    await new Promise((k) => requestAnimationFrame(() => requestAnimationFrame(k)));
    const b = st.getBoundingClientRect();
    return { ox: b.left + b.width / 2, oy: b.top };
  });
  await page.addStyleTag({ content: 'html,body,.sheet,.sheet-in,.shot,.shot-stage{background:transparent !important} body *{visibility:hidden !important} .on-ph .ph, .on-ph .ph *, .on-clip .fl-clip, .on-clip .fl-clip *, .on-sign .fl-sign, .on-sign .fl-sign *, .on-pdf .fl-pdf, .on-pdf .fl-pdf *{visibility:visible !important}' });
  const blank = await ctx.newPage();
  const out = {};
  for (const [k, sel] of [['phone', 'ph'], ['clip', 'fl-clip'], ['sign', 'fl-sign'], ['pdf', 'fl-pdf']]) {
    const box = await page.evaluate(([k, sel]) => {
      const sh = document.querySelector('[data-shot]');
      sh.className = sh.className.replace(/ ?on-\w+/g, '') + ' on-' + (k === 'phone' ? 'ph' : k);
      let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
      for (const e of [document.querySelector('[data-shot] .' + sel), ...document.querySelectorAll('[data-shot] .' + sel + ' *')]) { const q = e.getBoundingClientRect(); if (!q.width && !q.height) continue; l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
      return { l, t, r, b };
    }, [k, sel]);
    const clip = { x: Math.max(0, Math.floor(box.l - 50)), y: Math.max(0, Math.floor(box.t - 40)) };
    clip.width = Math.min(w, Math.ceil(box.r + 50)) - clip.x; clip.height = Math.min(h, Math.ceil(box.b + 110)) - clip.y;
    const png = await page.screenshot({ clip, omitBackground: true });
    const t = await blank.evaluate(async (b64) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const a = g.getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (a[(y * c.width + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
      o.getContext('2d').drawImage(c, -x0, -y0);
      return { x0, y0, w: o.width, h: o.height, png: o.toDataURL('image/png').split(',')[1] };
    }, png.toString('base64'));
    const rect = [box.l - o.ox, box.t - o.oy];
    out[k] = { x: clip.x + t.x0 / dsf - o.ox, y: clip.y + t.y0 / dsf - o.oy, w: t.w / dsf, h: t.h / dsf, cutL: clip.x + t.x0 / dsf <= 0.5, rect, png: t.png };
  }
  await ctx.close();
  return out;
}
// The limit of the mean difference a channel between the small scene and the real one laid at the same size (see
// pageSame): what the photographs' compression and the two ways of making them small cost alone is 4.1 to 4.3 levels
// in Chromium on a finished scene (the numbers are in the check's own line), with room above it; another picture on
// the phone goes far past it (about 24). WebKit run headless paints the page's 3D scene flatter than its own layout
// boxes say it stands (they agree with Chromium's to a hundredth of a px), so its photographs are not the scene a
// phone shows: there the places are read from the layout boxes and the pixels' difference is reported, not judged.
const SAME_LIMIT = 6;
// Each photograph's top left from its element's own top left (its shadow's reach), as tools/shot-pictures.js measured
// them in Chromium: kept here, apart from the film's table, so that a place moved in the table is seen as moved.
// (Run the tool again and these follow its table: photograph x and y less rect x and y.)
const SHOT_MARGIN = {"phone":[-39.081,0.671],"clip":[-36.546,-1.114],"sign":[-35.428,0.032],"pdf":[-7.464,-0.657]};
// (11) the small scene is the real one: with the clock held, 40 px past Last 1 and 40 px past Last 2 (393x852 and
//      375x667, at 2x), the canvas's region of the small 3D report scene is compared with fresh photographs of the
//      page's own 3D report scene at rest in the same engine (realShots), laid at the film's scale on the canvas drawn
//      without the small scene: each of the four pictures stands at the real scene's place within 1 px, and the mean
//      difference a channel over the scene's region is under SAME_LIMIT
async function pageSame(browser, url, ok) {
  const out = [];
  let errAll = [];
  for (const [w, h] of [[393, 852], [375, 667]]) {
    const real = await realShots(browser, url, w, h, 2);
    const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: w, height: h }, deviceScaleFactor: 2 }, 'act=none');
    for (const k of [0, 1]) {
      const r = await page.evaluate(async (k) => {
        const f = window.__inspyxFilm, { frame } = window.__t;
        window.scrollTo(0, f.repMark(k, 40)); await f.rest();
        const q = f._rep3d;
        if (!q) return null;
        const withS = f._cv.toDataURL('image/png').split(',')[1];
        f._rep3dOff = true; f.settle(); await frame(); await frame();
        const without = f._cv.toDataURL('image/png').split(',')[1], gone = !f._rep3d;
        f._rep3dOff = false; f.settle(); await frame(); await frame();
        return { g: q.g, ox: q.ox, oy: q.oy, boxes: q.boxes, d: f._dpr, withS, without, gone };
      }, k);
      if (!r) { out.push({ size: w + 'x' + h, k, none: true }); continue; }
      // (a picture's side the screen's edge cuts in the photograph is not measured: its other side is)
      // (where the page lays each element out here, from its own box, moved from where it stood when photographed: so
      // the place is judged by the layout in every engine)
      const place = Object.keys(real).map((n) => { const q = real[n], b = r.boxes[n], ex = r.ox + (q.rect[0] + SHOT_MARGIN[n][0]) * r.g, ey = r.oy + (q.rect[1] + SHOT_MARGIN[n][1]) * r.g; return [n, Math.round(Math.max(Math.abs(b[0] - ex), Math.abs(b[1] - ey)) * 100) / 100]; });
      const blank = await ctx.newPage();
      const diff = await blank.evaluate(async ([r, real]) => {
        const load = async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); return im; };
        const A = await load(r.withS), B = await load(r.without), d = r.d;
        const c = document.createElement('canvas'); c.width = B.width; c.height = B.height;
        const g = c.getContext('2d'); g.drawImage(B, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const n of Object.keys(real)) {
          const p = real[n], im = await load(p.png), X = (r.ox + p.x * r.g) * d, Y = (r.oy + p.y * r.g) * d, Wd = p.w * r.g * d, Hd = p.h * r.g * d;
          g.drawImage(im, X, Y, Wd, Hd);
          x0 = Math.min(x0, X); y0 = Math.min(y0, Y); x1 = Math.max(x1, X + Wd); y1 = Math.max(y1, Y + Hd);
        }
        x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(c.width, Math.ceil(x1)); y1 = Math.min(c.height, Math.ceil(y1));
        const a2 = document.createElement('canvas'); a2.width = c.width; a2.height = c.height; a2.getContext('2d').drawImage(A, 0, 0);
        const pa = a2.getContext('2d').getImageData(x0, y0, x1 - x0, y1 - y0).data, pb = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        let sum = 0, n = 0;
        for (let i = 0; i < pa.length; i += 4) { sum += Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2]); n += 3; }
        return { mean: Math.round(sum / n * 100) / 100, region: [x0, y0, x1 - x0, y1 - y0] };
      }, [r, real]);
      await blank.close();
      out.push({ size: w + 'x' + h, k, g: Math.round(r.g * 1e4) / 1e4, gone: r.gone, place, mean: diff.mean, region: diff.region });
    }
    errAll = errAll.concat(errs);
    await ctx.close();
  }
  const judged = browser.browserType().name() === 'chromium';
  ok('the small 3D report scene is the page\'s own, exactly: 40 px past Last 1 and past Last 2, the phone and its three cards stand where the page lays the real scene out, within 1 px, and (in Chromium) laid at the same size on the film drawn without it, fresh photographs of the real scene at rest differ from the canvas by less than ' + SAME_LIMIT + ' levels a channel on average over its region (393x852 and 375x667 at 2x, clock held)',
    out.length === 4 && out.every((q) => !q.none && q.gone && q.place.every((p) => p[1] <= 1) && (!judged || q.mean < SAME_LIMIT)) && errAll.length === 0, JSON.stringify({ judged, out, errs: errAll.slice(0, 2) }));
}
// The film as it stood before the small 3D report scene (the branch at a1e07e3), to serve in the film's place: from the
// repository when there is one, else from the copy kept beside the stage's notes (FILM_BEFORE names another). Null
// when neither is there: the check that needs it then fails, never passes unseen.
function beforeFilm() {
  const fs = require('fs'), path = require('path');
  try { return require('child_process').execSync('git -C ' + JSON.stringify(path.join(__dirname, '..')) + ' show a1e07e3:coming-soon/assets/home.js', { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 8 << 20 }).toString(); } catch (e) { /* no repository here */ }
  for (const f of [process.env.FILM_BEFORE, '/Users/moisesavila/inspyx-lanes/home-anim/notes/build/report-pages/run2/home-before.js']) if (f && fs.existsSync(f)) return fs.readFileSync(f, 'utf8');
  return null;
}
// (12) the page's own 3D report scene is untouched: with the film as it is and with the film from before the small
//      scene served in its place, the scene's elements (the stage, the phone and all in it, the three cards) and the
//      white sheet have the same boxes, transforms and opacities, and the scene the same progress, at the end of the
//      last scene plus 0, 250 and 500 px and at the page's bottom (393x852 and 375x667, clock held; the cards' drift,
//      which runs on the browser's own time, is held at its start in both, and the phone's easing finished)
async function pageReal(browser, url, ok) {
  const before = beforeFilm(), out = [];
  let errAll = [];
  const SNAP = async (offs) => {
    const f = window.__inspyxFilm, s4 = f._scn.find((x) => x.n === 4), end = Math.round(s4.top - f._V + s4.h), res = [];
    const els = Array.from(document.querySelectorAll('[data-shot], [data-shot] *, [data-sheet]')), shot = document.querySelector('[data-shot]');
    for (const o of offs) {
      window.scrollTo(0, o === 'foot' ? document.documentElement.scrollHeight : end + o);
      await window.__t.frame(); await window.__t.frame();
      for (const a of document.getAnimations()) { try { if (typeof CSSTransition !== 'undefined' && a instanceof CSSTransition) a.finish(); else { a.pause(); a.currentTime = 0; } } catch (e) { /* (one that cannot be held is measured as it stands, alike in both) */ } }
      await window.__t.frame();
      res.push({ o, y: window.scrollY, p: shot.style.getPropertyValue('--p'), d: els.map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return [typeof e.className === 'string' ? e.className : e.tagName, +r.left.toFixed(2), +r.top.toFixed(2), +r.width.toFixed(2), +r.height.toFixed(2), c.transform, c.translate, c.opacity]; }) });
    }
    return res;
  };
  for (const [w, h] of [[393, 852], [375, 667]]) {
    const two = [];
    for (const old of [false, true]) {
      if (old && !before) break;
      const prep = old ? (ctx) => ctx.route(/\/assets\/home\.js(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: before })) : null;
      const { ctx, page, errs } = await opener(browser, url)(HELD, undefined, { viewport: { width: w, height: h } }, 'act=none', prep);
      two.push(await page.evaluate(SNAP, [0, 250, 500, 'foot']));
      errAll = errAll.concat(errs);
      await ctx.close();
    }
    const diffs = [];
    if (two.length === 2) two[0].forEach((a, i) => { const b = two[1][i]; if (a.p !== b.p || a.y !== b.y || a.d.length !== b.d.length) diffs.push(a.o + ': p ' + a.p + ' / ' + b.p); else a.d.forEach((x, j) => { if (JSON.stringify(x) !== JSON.stringify(b.d[j])) diffs.push(a.o + ': ' + JSON.stringify(x) + ' / ' + JSON.stringify(b.d[j])); }); });
    out.push({ size: w + 'x' + h, both: two.length === 2, els: two[0] && two[0][0].d.length, p: two[0] && two[0].map((a) => a.p).join(','), diffs: diffs.length, first: diffs.slice(0, 2) });
  }
  ok('the page\'s own 3D report scene is untouched: with the film from before the small scene served in its place, its elements and the white sheet have the same boxes, transforms and opacities and the scene the same progress at the end of the last scene plus 0, 250 and 500 px and at the page\'s bottom (393x852 and 375x667, clock held, the drift held at its start)',
    !!before && out.length === 2 && out.every((q) => q.both && q.els > 20 && q.diffs === 0) && errAll.length === 0, JSON.stringify({ out, before: !!before, errs: errAll.slice(0, 2) }));
}


// ---- the wide layout (from 960 px wide and 520 tall): the window is the film, the words stand in a column over it,
// and each shot is composed into the free part of the window beside them (_frH beside the first screen's words, _frC
// beside a scene's card). Each piece is a part of its own, and `wide` runs them all.
const WIDE_SIZES = [[960, 600], [1280, 600], [1440, 900], [1920, 1080], [2560, 1440], [1600, 1900]];
const wideOpen = (browser, url, w, h, init) => opener(browser, url)(init || HELD, null, { viewport: { width: w, height: h }, isMobile: false, hasTouch: false });

// The first screen's mist on wide (_wordsMist): one plate made for the window's size, at load, and not made again
// while the page is scrolled down through the first screen and back; it reaches MIST_FADE[0] (70) px into the free part
// beside the words and no further; it thins as the first screen scrolls away (gone by 0.7 of the window's height) and
// comes back whole at the top; a new size of the window makes one new plate (1440 x 900, then 2560 x 1440).
async function wideMist(browser, url, ok) {
  const { ctx, page, errs } = await wideOpen(browser, url, 1440, 900);
  const r = await page.evaluate(async () => {
    const f = window.__inspyxFilm, at = async (y) => { window.scrollTo(0, y); await new Promise((k) => requestAnimationFrame(() => requestAnimationFrame(k))); };
    await f.rest();
    const made0 = f._wMistMade, a0 = f._wMistNow && f._wMistNow[4], H = window.innerHeight, al = [];
    for (let y = 0; y <= H; y += 30) { await at(y); al.push(f._wMistNow ? Math.round(f._wMistNow[4] * 1000) / 1000 : 0); }
    for (let y = H; y >= 0; y -= 30) await at(y);
    await at(0); await f.rest();
    return { made0, made1: f._wMistMade, a0, a1: f._wMistNow && f._wMistNow[4], al, gone: (await (async () => { await at(Math.round(H * 0.72)); const g = f._wMistNow; await at(0); return g; })()) };
  });
  // The resize: a frame drawn while the window passes through a size of its own on the way (a loaded Mac's WebKit
  // draws one now and then) rightly makes a plate for that size, so the count of plates is not the question. What is:
  // a plate is made only for a size it was not made for before (every plate's key new), the window's new size has its
  // plate, and a scroll down the first screen and back at that size makes none. Every frame's plate is watched.
  await page.evaluate(() => { const f = window.__inspyxFilm, w = window.__mistWatch = { keys: [f._wMist && f._wMist.key], made: f._wMistMade, fresh: 0, again: 0, on: true }; const look = () => { if (!w.on) return; if (f._wMistMade !== w.made) { const k = f._wMist && f._wMist.key; if (w.keys.indexOf(k) >= 0) w.again++; else { w.fresh++; w.keys.push(k); } w.made = f._wMistMade; } requestAnimationFrame(look); }; requestAnimationFrame(look); });
  await page.setViewportSize({ width: 2560, height: 1440 });
  await page.waitForTimeout(400);
  const r2 = await page.evaluate(async () => {
    const f = window.__inspyxFilm, w = window.__mistWatch, at = async (y) => { window.scrollTo(0, y); await new Promise((k) => requestAnimationFrame(() => requestAnimationFrame(k))); };
    f.settle(); await f.rest();
    const made = f._wMistMade, H = window.innerHeight, key = f._wMist && f._wMist.key;
    for (let y = 0; y <= H; y += 60) await at(y);
    for (let y = H; y >= 0; y -= 60) await at(y);
    await at(0); await f.rest(); await at(0);
    w.on = false;
    return { made, made2: f._wMistMade, fresh: w.fresh, again: w.again, sizeKey: key === w.keys[w.keys.length - 1] && w.keys.length >= 2 && key !== w.keys[0] };
  });
  await ctx.close();
  const thins = r.al.slice(0, 22).every((a, i, A) => i === 0 || a <= A[i - 1] + 1e-6) && r.al[0] > 0.6 && r.al[3] >= r.al[0] - 0.001;
  ok('wide: the first screen\'s mist is one plate made once for the window\'s size (not again through a scroll down the first screen and back), thinning as the first screen scrolls away and gone by 0.7 of the window\'s height, whole again at the top; a resize makes a plate only for a size it had none for, the new size has its own, and a scroll there makes none (1440 x 900, 2560 x 1440)',
    r.made0 === 1 && r.made1 === 1 && r.a0 > 0.6 && Math.abs(r.a1 - r.a0) < 1e-6 && thins && r.gone === null && r2.fresh >= 1 && r2.again === 0 && r2.sizeKey && r2.made2 === r2.made && r2.made === 1 + r2.fresh && errs.length === 0,
    JSON.stringify({ r, r2, errs: errs.slice(0, 2) }));
}

// The first screen's mist lies over the street's left part, not over the house. At the six wide sizes, the clock
// held, at the top: the canvas as drawn, and drawn again with the plate made empty (the film's own plate canvas
// swapped for a blank one of its size), so their difference is the plate alone; over the house's walls (from the garage's
// wall to the house's right end, from the garage's eave to the ground, as the film places them) the plate lightens no pixel by more
// than 12 luminance levels and the mean by no more than 2, and its steepest step, across 10 px or down 10 px, is at
// most 6 levels.
async function wideMistHouse(browser, url, ok) {
  const rows = [], bad = [];
  for (const [w, h] of WIDE_SIZES) {
    const { ctx, page, errs } = await wideOpen(browser, url, w, h);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, cv = f._cv, W = window.innerWidth, H = window.innerHeight, sx = cv.width / W;
      const draw = async () => { window.scrollTo(0, 1); f.settle(); await f.rest(); window.scrollTo(0, 0); f.settle(); await f.rest(); };
      await draw();
      const lum = () => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, o = new Float32Array(cv.width * cv.height); for (let i = 0; i < o.length; i++) o[i] = 0.2126 * d[4 * i] + 0.7152 * d[4 * i + 1] + 0.0722 * d[4 * i + 2]; return o; };
      const A = lum(), M = f._wMist, keep = M && M.cv;
      if (!keep) return null;
      const blank = document.createElement('canvas'); blank.width = keep.width; blank.height = keep.height; M.cv = blank;
      await draw();
      const B = lum(); M.cv = keep; await draw();
      const x0 = Math.max(0, Math.round(f._pt(1, -408, 0)[0])), x1 = Math.min(W - 1, Math.round(f._pt(1, 309, 0)[0])), y0 = Math.max(0, Math.round(f._pt(1, 0, -128)[1])), y1 = Math.min(H - 1, Math.round(f._pt(1, 0, 0)[1]));
      const D = (x, y) => { const i = Math.round(y * sx) * cv.width + Math.round(x * sx); return A[i] - B[i]; };
      let mx = 0, sum = 0, n = 0, step = 0, at = null;
      for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) {
        const d = D(x, y); mx = Math.max(mx, d); sum += d; n++;
        for (const [qx, qy] of [[x + 10, y], [x, y + 10]]) if (qx <= x1 && qy <= y1) { const s = Math.abs(D(qx, qy) - d); if (s > step) { step = s; at = [x, y]; } }
      }
      return { box: [x0, y0, x1, y1], max: Math.round(mx * 10) / 10, mean: Math.round(sum / Math.max(1, n) * 100) / 100, step: Math.round(step * 10) / 10, at, edge: f._wMistNow && f._wMistNow[5] && f._wMistNow[5].map(Math.round), heroR: Math.round(f._heroR) };
    });
    await ctx.close();
    rows.push({ size: w + 'x' + h, r });
    if (!r || !(r.max <= 12 && r.mean <= 2 && r.step <= 6) || errs.length) bad.push(w + 'x' + h);
  }
  ok('wide: the first screen\'s mist thins to nothing before the house: over the house\'s walls it lightens no pixel by more than 12 levels, the mean by no more than 2, and its steepest step across or down 10 px is at most 6 levels (six sizes, the plate\'s own share of the picture)',
    bad.length === 0, JSON.stringify({ bad, rows }));
}

// The first screen's mist has no edge anyone can point at: at the six wide sizes the plate it is drawn from (one plate
// px for MIST_FADE[2] px of the page) never changes its strength by more than 0.035 a page px between two neighbouring
// plate px, across or down. A cosine fall over 60 px is 0.026 at its steepest; a bank whose rows end at the lines'
// widths, or that stops square under the last line or along a wall, steps by 0.07 to 0.23.
async function wideMistSoft(browser, url, ok) {
  const rows = [], bad = [];
  for (const [w, h] of WIDE_SIZES) {
    const { ctx, page, errs } = await wideOpen(browser, url, w, h);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm;
      window.scrollTo(0, 1); f.settle(); await f.rest(); window.scrollTo(0, 0); f.settle(); await f.rest();
      const M = f._wMist; if (!M || !f._wMistNow) return null;
      const c = M.cv, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, q = (f._wMistNow[2] || 1) / c.width;
      let mx = 0, at = null, full = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        const a = d[4 * (y * c.width + x) + 3]; full = Math.max(full, a);
        if (x + 1 < c.width) { const s = Math.abs(d[4 * (y * c.width + x + 1) + 3] - a); if (s > mx) { mx = s; at = [Math.round(x * q), y, 'across']; } }
        if (y + 1 < c.height) { const s = Math.abs(d[4 * ((y + 1) * c.width + x) + 3] - a); if (s > mx) { mx = s; at = [Math.round(x * q), y, 'down']; } }
      }
      return { plate: [c.width, c.height], perPx: Math.round(mx / 255 / q * 10000) / 10000, full: Math.round(full / 255 * 100) / 100, at };
    });
    await ctx.close();
    rows.push({ size: w + 'x' + h, r });
    if (!r || !(r.perPx <= 0.035) || !(r.full >= 0.95) || errs.length) bad.push(w + 'x' + h);
  }
  ok('wide: the first screen\'s mist falls off softly, with no step and no corner: its plate\'s strength changes by at most 0.035 a page px between neighbouring plate px, and it is full under the words (six sizes)',
    bad.length === 0, JSON.stringify({ bad, rows }));
}

// The wide layout's sky. At the six wide sizes, at eight places from the first screen to the film's end (the first
// screen, Mia's close-up, noon in the office, the attic, the way out of it, dusk, the film's end, the white sheet risen),
// and every 10 px of the pull-back out of the attic to dusk (where the camera brings the evening sun in from the
// window's right), the sun's disc and the moon's are never drawn cut by the window's edge (a disc drawn at all stands
// whole inside it),
// and where the sun stands clearly to one side (the street's shadows' side, _sun.side, beyond 0.3) and its disc is
// drawn with the house's middle in the window, it is on that side of the house's middle. The clouds (at the first screen) and the stars (at the film's end)
// are counted by the window's area: a phone's 5 and 46 at 393 x 852, never fewer on a wide window, more on a larger
// one, the stars within one of 46 times the window's area over the phone's.
async function wideSky(browser, url, ok) {
  const sizes = [[393, 852]].concat(WIDE_SIZES), rows = [], bad = [];
  for (const [w, h] of sizes) {
    const phone = w < 960;
    const { ctx, page, errs } = phone ? await opener(browser, url)(HELD, null, { viewport: { width: w, height: h } }) : await wideOpen(browser, url, w, h);
    const r = await page.evaluate(async (phone) => {
      const f = window.__inspyxFilm, W = window.innerWidth, H = window.innerHeight, out = { cut: [], side: [] };
      const places = [['first', 0], ['call', f.callMoment(1)], ['noon', f.deskMoment(1)], ['attic', f.talkScroll(0.352)], ['wayOut', Math.round((f.talkScroll(1) + f.repMark(1, 40)) / 2)], ['dusk', Math.round(f._scn.find((x) => x.n === 4).top - f._V + 900)], ['end', f.repMark(1, 40)], ['sheet', f.repMark(1, 400)]];
      if (!phone) for (let y = f.talkScroll(1); y < places[5][1]; y += 10) places.push(['pull-back ' + y, y]);
      for (const [n, y] of places) {
        window.scrollTo(0, y); f.settle(); await f.rest();
        if (n === 'first') out.clouds = f._skyN && f._skyN.clouds;
        if (n === 'end') out.stars = f._skyN && f._skyN.stars;
        if (phone) continue;
        for (const [who, d] of [['sun', f._discNow], ['moon', f._moonAt]]) {
          if (!d || !(d[3] > 0)) continue;
          const [x, yy, r] = d;
          if (x - r < 0 || x + r > W || yy - r < 0 || yy + r > H) out.cut.push(n + ' ' + who + ' at ' + Math.round(x) + ',' + Math.round(yy) + ' r ' + Math.round(r));
        }
        const d = f._discNow, sd = f._sun.side, mid = f._pt(1, 100, 0)[0];
        if (d && d[3] > 0 && Math.abs(sd) > 0.3 && mid > 0 && mid < W && (sd > 0 ? d[0] >= mid : d[0] <= mid)) out.side.push(n + ': shadows\' side ' + sd.toFixed(2) + ', disc at ' + Math.round(d[0]) + ', house\'s middle ' + Math.round(mid));
      }
      return out;
    }, phone);
    await ctx.close();
    rows.push({ size: w + 'x' + h, area: w * h, clouds: r.clouds, stars: r.stars });
    if (r.cut.length || r.side.length || errs.length) bad.push(w + 'x' + h + ': ' + r.cut.concat(r.side).concat(errs.slice(0, 1)).join('; '));
  }
  rows.sort((a, b) => a.area - b.area);
  const ph = rows.find((q) => q.size === '393x852');
  const grows = rows.every((q, i) => i === 0 || (q.clouds >= rows[i - 1].clouds && q.stars >= rows[i - 1].stars)) && rows[rows.length - 1].clouds > ph.clouds && rows[rows.length - 1].stars > ph.stars;
  const near = rows.every((q) => q === ph || Math.abs(q.stars - Math.max(46, 46 * q.area / (393 * 852))) <= 1 + 10 * q.area / (393 * 852));
  ok('wide: the sun\'s and the moon\'s discs are never cut by the window\'s edge and the sun stands on the side of the street\'s shadows, at eight places from the first screen to the film\'s end and every 10 px of the pull-back out of the attic, at the six wide sizes; the clouds and the stars are counted by the window\'s area (a phone\'s 5 and 46 at 393 x 852, never fewer, more on a larger window)',
    bad.length === 0 && ph.clouds === 5 && ph.stars === 46 && grows && near, JSON.stringify({ rows, bad: bad.slice(0, 6) }));
}

// The wide layout's street's ends (_streetEnds). At 2560 x 1440, at the first screen and at dusk, the street's things
// (the house, the neighbours' houses, the roofs beyond, the street trees, the fences and the backyard crowns) stand in
// every tenth of the window's width. The neighbours' windows: at 2560 x 1440 at noon (the office's rest) those in the
// window are dark (not lit, and the canvas under their middles not warm), at the film's end (night) at most half of their
// windows are lit (at least one of those in the window), each plainly dimmer and cooler than the house's own big window. At 1440 x 900 with the clock held, the picture at four places (Mia's
// close-up, noon, dusk, the film's end) is the same, pixel for pixel, reached from above and from below.
async function wideStreet(browser, url, ok) {
  const out = {}, bad = [];
  {
    const { ctx, page, errs } = await wideOpen(browser, url, 2560, 1440);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, W = window.innerWidth, H = window.innerHeight, res = {};
      // (the street's colours are read one canvas px at a time, so at the screen's own density: under the pixel budget
      // the canvas at 2560 x 1440 at 2x starts at 1.19, under the density, and a px of a few px wide window then mixes in its frame; the
      // picture at the density is the same as before the budget, and the budget's softening is shown by its strip)
      f._scaleForce = Math.min(window.devicePixelRatio || 1, 2);
      const at = async (y) => { window.scrollTo(0, y); f.settle(); await f.rest(); };
      const px = (x, y) => { const d = f._cv.getContext('2d').getImageData(Math.round(x * f._cv.width / W), Math.round(y * f._cv.height / H), 1, 1).data; return [d[0], d[1], d[2]]; };
      for (const [n, y] of [['first', 0], ['dusk', Math.round(f._scn.find((x) => x.n === 4).top - f._V + 900)]]) {
        await at(y);
        const S = f._streetNow || [], empty = [];
        for (let i = 0; i < 10; i++) { const a = i * W / 10, b = (i + 1) * W / 10; if (!S.some((q) => q[2] > a && q[1] < b)) empty.push(i); }
        res[n] = { things: S.length, kinds: [...new Set(S.map((q) => q[0]))], empty };
      }
      for (const [n, y] of [['noon', f.deskMoment(1)], ['night', f.repMark(1, 40)]]) {
        await at(y);
        const w = (f._nbrWin || []).filter((q) => q[0] > 2 && q[0] < W - 2 && q[1] > 2 && q[1] < H - 2);
        res[n] = w.map((q) => { const c = px(q[0], q[1]); return { at: [Math.round(q[0]), Math.round(q[1])], on: Math.round(q[2] * 1000) / 1000, rgb: c, warm: c[0] - c[2] > 40 }; });
        res[n + 'All'] = { y, sy: window.scrollY, all: (f._nbrWin || []).length, lit: (f._nbrWin || []).filter((q) => q[2] > 0).length, cam: [Math.round(f._cam.x), Math.round(f._cam.z * 100) / 100] };
        // (the house's own big lit window, the brightest pixel of a small grid round its middle, to weigh theirs against)
        const hw = f._pt(1, 115, -73), g = [];
        for (let dx = -12; dx <= 12; dx += 6) for (let dy = -8; dy <= 8; dy += 4) g.push(px(hw[0] + dx, hw[1] + dy));
        g.sort((a, b) => (b[0] + b[1] + b[2]) - (a[0] + a[1] + a[2]));
        res[n + 'House'] = { at: hw.map(Math.round), rgb: g[0] };
      }
      return res;
    });
    await ctx.close();
    out.big = r;
    for (const n of ['first', 'dusk']) if (r[n].empty.length) bad.push('2560x1440 ' + n + ': no street thing in the tenths ' + r[n].empty.join(','));
    if (!(r.noon.length >= 1) || r.noon.some((q) => q.on > 0 || q.warm)) bad.push('noon: the neighbours\' windows in the window are not all dark (' + r.noon.length + ' seen)');
    // at night the house wins: of the neighbours' windows in the window at most half are lit, at least one, and a lit
    // one is plainly dimmer (lit at most about half of a pane's full light, and its sum of levels 60 or more under the
    // house's big window's) and cooler (its red over its blue at most 0.3 of the house's), and the house's own window
    // is warm
    {
      const lum = (c) => c[0] + c[1] + c[2], hs = r.nightHouse.rgb, lit = r.night.filter((q) => q.on > 0);
      if (!(lit.length >= 1) || r.nightAll.lit > r.nightAll.all / 2) bad.push('night: ' + r.nightAll.lit + ' of the neighbours\' ' + r.nightAll.all + ' windows are lit (at most half), ' + lit.length + ' of those in the window (at least one)');
      if (!(hs[0] - hs[2] > 40)) bad.push('night: the house\'s own window is not warm (' + hs + ')');
      for (const q of lit) if (!(q.on <= 0.55 && lum(q.rgb) <= lum(hs) - 60 && q.rgb[0] - q.rgb[2] <= 0.3 * (hs[0] - hs[2]))) bad.push('night: a neighbour\'s lit window at ' + q.at + ' (' + q.rgb + ') is not plainly dimmer and cooler than the house\'s (' + hs + '; lit ' + q.on + ')');
    }
    if (errs.length) bad.push(errs[0]);
  }
  {
    const { ctx, page, errs } = await wideOpen(browser, url, 1440, 900);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, at = async (y) => { window.scrollTo(0, y); f.settle(); await f.rest(); };
      const hash = () => { const d = f._cv.getContext('2d').getImageData(0, 0, f._cv.width, f._cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 3) h = (h * 31 + d[i]) | 0; return h; };
      const res = [];
      for (const [n, y] of [['call', f.callMoment(1)], ['noon', f.deskMoment(1)], ['dusk', Math.round(f._scn.find((x) => x.n === 4).top - f._V + 900)], ['end', f.repMark(1, 40)]]) {
        await at(Math.max(0, y - 700)); await at(y); const a = hash();
        await at(y + 700); await at(y); const b = hash();
        res.push({ n, y, same: a === b });
      }
      return res;
    });
    await ctx.close();
    out.both = r;
    for (const q of r) if (!q.same) bad.push('1440x900 ' + q.n + ': the picture differs reached from above and from below');
    if (errs.length) bad.push(errs[0]);
  }
  ok('wide: the street goes on to both ends (at 2560 x 1440, at the first screen and at dusk, a house, a roof, a tree or a fence in every tenth of the window\'s width); the neighbours\' windows dark at noon, and at night at most half of them lit, each plainly dimmer and cooler than the house\'s own (their flags and the canvas under them); at 1440 x 900 the same picture reached from above and from below at four places, the clock held',
    bad.length === 0, JSON.stringify({ bad, out }).slice(0, 1800));
}

// The wide layout's street trees read as trees while a scene's card hides their crowns. At the six wide sizes, at
// dusk and at the film's end (night), for each street tree whose trunk stands in the window: what shows of it under
// (or beside) every card that is up is leaves on a short trunk, never a bare pole: at least 12 px of leaves seen, and
// the bare trunk seen at most one and a half times the leaves seen (the film's own account of the tree, _treeNow, and
// the cards' boxes as they stand).
async function wideTrees(browser, url, ok) {
  const rows = [], bad = [];
  for (const [w, h] of WIDE_SIZES) {
    const { ctx, page, errs } = await wideOpen(browser, url, w, h);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, W = window.innerWidth, H = window.innerHeight, out = [];
      const op = (e) => { let o = 1; for (let q = e; q && q.nodeType === 1; q = q.parentElement) o *= parseFloat(getComputedStyle(q).opacity); return o; };
      for (const [n, y] of [['dusk', Math.round(f._scn.find((x) => x.n === 4).top - f._V + 900)], ['night', f.repMark(1, 40)]]) {
        window.scrollTo(0, y); f.settle(); await f.rest();
        const cards = [...document.querySelectorAll('[data-card]')].filter((c) => op(c) > 0.5).map((c) => c.getBoundingClientRect()).filter((k) => k.bottom > 0 && k.top < H && k.width > 0);
        for (const t of f._treeNow || []) {
          const [x, top, low, foot] = t;
          if (x < 0 || x > W || foot < 0 || top > H) continue;
          let vis = Math.max(0, top);
          for (const k of cards) if (x >= k.left && x <= k.right && k.top <= vis + 1) vis = Math.max(vis, k.bottom);
          const end = Math.min(H, foot), leaves = Math.max(0, Math.min(low, end) - vis), bare = Math.max(0, end - Math.max(low, vis));
          out.push({ n, x: Math.round(x), top: Math.round(top), low: Math.round(low), foot: Math.round(foot), from: Math.round(vis), leaves: Math.round(leaves), bare: Math.round(bare), cards: cards.length });
        }
      }
      return out;
    });
    await ctx.close();
    rows.push({ size: w + 'x' + h, r });
    for (const q of r) if (q.from < Math.min(h, q.foot) && !(q.leaves >= 12 && q.bare <= 1.5 * q.leaves)) bad.push(w + 'x' + h + ' ' + q.n + ': the tree at x ' + q.x + ' shows ' + q.leaves + ' px of leaves over ' + q.bare + ' px of bare trunk');
    if (errs.length) bad.push(w + 'x' + h + ': ' + errs[0]);
  }
  ok('wide: the street trees read as trees while a card hides their crowns (six sizes, dusk and night: what shows of each under the cards is at least 12 px of leaves, over at most one and a half times that of bare trunk)',
    bad.length === 0 && rows.some((q) => q.r.length > 0), JSON.stringify({ bad, rows }).slice(0, 2400));
}

// The wide layout's own things stand still with motion turned off, and none of them is drawn inside the attic.
// At 1440 x 900 with reduce motion, at the first screen, noon and dusk: two seconds on the film's clock, then the
// picture drawn again twice (a scroll of 1 px and back, each settled), and it is the same picture to the pixel, with
// no new mist plate. With motion on, through the attic (every 40 px from its first line to its last), neither the
// street's ends (_streetEnds) nor the first screen's mist (_wordsMist) is drawn inside the attic's own picture
// (_shotD), nor at all where the attic is the whole picture.
async function wideStill(browser, url, ok) {
  const out = {}, bad = [];
  {
    const { ctx, page, errs } = await opener(browser, url)(STEPPED, null, { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, reducedMotion: 'reduce' });
    out.still = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, res = [];
      const hash = () => { const d = f._cv.getContext('2d').getImageData(0, 0, f._cv.width, f._cv.height).data; let h = 0; for (let i = 0; i < d.length; i += 3) h = (h * 31 + d[i]) | 0; return h; };
      const run = async (n) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 30; await frame(); } };
      for (const [n, y] of [['first', 0], ['noon', f.deskMoment(1)], ['dusk', Math.round(f._scn.find((x) => x.n === 4).top - f._V + 900)]]) {
        window.scrollTo(0, y); await run(3); f.settle(); await run(3);
        const a = hash(), m = f._wMistMade || 0;
        await run(60);
        for (const k of [1, 0]) { window.scrollTo(0, y + k); await run(2); f.settle(); }
        res.push({ n, y, same: hash() === a, made: (f._wMistMade || 0) - m });
      }
      return res;
    });
    await ctx.close();
    for (const q of out.still) if (!q.same || q.made) bad.push('reduce motion, ' + q.n + ': ' + (q.same ? '' : 'the picture moved') + (q.made ? ' a new mist plate' : ''));
    if (errs.length) bad.push(errs[0]);
  }
  {
    const { ctx, page, errs } = await wideOpen(browser, url, 1440, 900, STEPPED);
    out.attic = await page.evaluate(async () => {
      const f = window.__inspyxFilm, { frame } = window.__t, n = { inShot: 0, alone: 0, places: 0 };
      let inShot = false;
      const shot = f._shotD, ends = f._streetEnds, mist = f._wordsMist;
      f._shotD = function () { inShot = true; try { return shot.apply(this, arguments); } finally { inShot = false; } };
      const count = (fn) => function () { if (inShot) n.inShot++; if (n.watch) n.alone++; return fn.apply(this, arguments); };
      f._streetEnds = count(ends); f._wordsMist = count(mist);
      for (let y = f.talkScroll(0); y <= f.talkScroll(1); y += 40) {
        window.scrollTo(0, y); window.__clk += 1000 / 30; await frame(); f.settle();
        const v = f._ventNow, alone = !v || v.whole;
        n.watch = alone; if (alone) n.places++;
        for (let i = 0; i < 4; i++) { window.__clk += 1000 / 30; await frame(); }
        n.watch = false;
      }
      return n;
    });
    await ctx.close();
    if (out.attic.inShot || out.attic.alone || out.attic.places < 3) bad.push('the attic: ' + JSON.stringify(out.attic));
    if (errs.length) bad.push(errs[0]);
  }
  ok('wide: with motion turned off the first screen, noon and dusk stand still (two seconds on the clock, the picture drawn again, the same to the pixel, no new mist plate); nothing of the street\'s ends or the first screen\'s mist is drawn inside the attic (1440 x 900)',
    bad.length === 0, JSON.stringify({ bad, out }).slice(0, 1200));
}

// One text block at a time: an even sweep (250 px a second) and a thumb's pass (drags of 250 px in 0.5 s, rests of
// 1.5 s) from the top of the page to the white sheet: never two of the column's text blocks (the first screen's words
// and the four scenes' cards) above 0.05 opacity on the screen at once. On the clock the check steps.
async function wideOnce(browser, url, ok) {
  for (const [w, h] of [[1440, 900], [960, 600]]) {
    for (const how of ['sweep', 'thumb']) {
      const { ctx, page, errs } = await wideOpen(browser, url, w, h, STEPPED);
      const r = await page.evaluate(async (how) => {
        const f = window.__inspyxFilm, { frame } = window.__t, F = 1000 / 60, H = window.innerHeight;
        const blocks = [document.querySelector('.hero-in')].concat(Array.from(document.querySelectorAll('[data-card]')));
        const seen = () => blocks.filter((el) => { const b = el.getBoundingClientRect(), o = parseFloat(getComputedStyle(el).opacity); return o > 0.05 && b.bottom > 0 && b.top < H && b.height > 0; }).length;
        const end = document.querySelector('[data-sheet]').getBoundingClientRect().top + window.scrollY - H * 0.5;
        let y = 0, worst = 0, at = null, frames = 0;
        const step = async (dy) => { y = Math.min(end, y + dy); window.scrollTo(0, y); window.__clk += F; await frame(); frames++; const n = seen(); if (n > worst) { worst = n; at = Math.round(y); } };
        while (y < end) {
          if (how === 'sweep') await step(250 / 60);
          else { for (let i = 0; i < 30 && y < end; i++) await step(250 / 30); for (let i = 0; i < 90; i++) await step(0); }
        }
        return { worst, at, frames };
      }, how);
      ok('wide (' + w + ' x ' + h + '), ' + (how === 'sweep' ? 'an even sweep at 250 px a second' : 'a thumb\'s pass (250 px in 0.5 s, rests of 1.5 s)') + ': one text block of the column at a time, never two above 0.05 opacity on the screen at once', r.worst <= 1 && r.frames > 100 && errs.length === 0, JSON.stringify(r));
      await ctx.close();
    }
  }
}

// What each shot must show lies inside the free part of the window beside the words, at the six wide sizes, at a rest
// of each shot that has a wide pose: on the first screen the whole house from the garage's gable (right of the
// headline's longest line) to the truck's tailgate (inside the window); the phone on the dash and the film's cards in
// Mia's close-up; the tablet in the office's; the house at dusk; the small report at the film's end.
async function wideFree(browser, url, ok) {
  for (const [w, h] of WIDE_SIZES) {
    const { ctx, page, errs } = await wideOpen(browser, url, w, h);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, G = f._G, bad = [], at = async (y) => { window.scrollTo(0, y); f.settle(); await f.rest(); };
      // (the sound button's clearance: the gap from its box to the nearest word on the page or card of the film's,
      // at every place below; at least 8 px)
      let clear = 1e9, near = '';
      const sndGap = (where) => {
        const sb = document.querySelector('[data-snd]').getBoundingClientRect();
        const boxes = [];
        for (const el of document.querySelectorAll('.bar, .hero-in, [data-card]')) {
          const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.textContent.trim()) continue; const pe = n.parentElement.closest('[data-card], .hero-in, .bar'); if (pe && parseFloat(getComputedStyle(pe).opacity) <= 0.05) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width > 0 && q.bottom > 0 && q.top < innerHeight) boxes.push(['words "' + n.textContent.trim().slice(0, 16) + '"', q.left, q.top, q.right, q.bottom]); }
        }
        for (const b of f._callBoxes || []) boxes.push(['call ' + b[0], b[1], b[2], b[1] + b[3], b[2] + b[4]]);
        for (const [n, l, t, r, bt] of boxes) { const dx = Math.max(l - sb.right, sb.left - r, 0), dy = Math.max(t - sb.bottom, sb.top - bt, 0), d = Math.hypot(dx, dy); if (d < clear) { clear = d; near = where + ': ' + n; } }
      };
      // (the scene's own card in the words' column, fully up at the scene's rests: Mia's at the call's three, the
      // evening's at dusk)
      const upCard = (n, where) => { const c = document.querySelector('[data-scene="' + n + '"] [data-card]'), o = c ? parseFloat(getComputedStyle(c).opacity) : -1; if (!(o >= 0.99)) bad.push(where + ': the scene\'s card is at ' + o); };
      const inside = (name, F, x, y) => { if (!(x >= F[0] - 0.5 && x <= F[2] + 0.5 && y >= F[1] - 0.5 && y <= F[3] + 0.5)) bad.push(name + ' at ' + Math.round(x) + ',' + Math.round(y) + ' outside ' + F.map(Math.round).join(',')); };
      const house = (shot, F) => {
        for (const [n, k, x, y] of [['the garage gable\'s left end', 1, -408, -128], ['the gable\'s peak', 1, -245, -229], ['the ground under the gable', 1, -408, 0], ['the tailgate\'s end', G.k, G.xF + 340, G.yG - 48], ['the ground under the tailgate', G.k, G.xF + 340, G.yG]]) { const p = f._pt(k, x, y); inside(shot + ': ' + n, F, p[0], p[1]); }
      };
      // (dusk and the film's end first, in a page not yet taken down to the office: on a held clock the camera never
      // catches up with a thumb it waited for there)
      { const s4 = f._scn.find((x) => x.n === 4); await at(Math.round(s4.top - f._V + 900)); house('dusk', f._frC); upCard(4, 'dusk'); } sndGap('dusk');
      await at(f.repMark(1, 40)); { const q = f._rep3dAt(f._W, f._Hh); const cy = q.oy + 294 * q.g; inside('the small report (left top)', f._frC, q.ox - 222.5 * q.g, cy - 291 * q.g); inside('the small report (right bottom)', f._frC, q.ox + 222.5 * q.g, cy + 291 * q.g); } sndGap('end');
      await at(0); { const h1 = document.querySelector('h1'), rg = document.createRange(); rg.selectNodeContents(h1); let hr = 0; for (const q of rg.getClientRects()) hr = Math.max(hr, q.right); house('first screen', [hr, 88, f._W, f._Hh - 24]); } sndGap('first screen');
      // (the mailbox, the near plane's thing in the bottom left corner, 4 px or more clear of the scroll pill there:
      // its box as the film bounds it, MAIL_BOX, -17 to 17 units across and 52 up to 6 down from its foot)
      { const N = f._nearAt, see = f._nearSeen, z = f._cam.z * 1.9, hb = document.querySelector('.hero .hint').getBoundingClientRect();
        if (N && N.mail && see && see.mail) { const p = f._pt(1.9, N.mail.x, N.mail.y), mb = [p[0] - 17 * z, p[1] - 52 * z, p[0] + 17 * z, p[1] + 6 * z];
          const gap = Math.max(hb.left - mb[2], mb[0] - hb.right, hb.top - mb[3], mb[1] - hb.bottom);
          if (!(gap >= 4)) bad.push('first screen: the mailbox ' + mb.map(Math.round).join(',') + ' is ' + Math.round(gap) + ' px from the scroll pill ' + [hb.left, hb.top, hb.right, hb.bottom].map(Math.round).join(',')); } }
      // (Mia's close-up at each of the call's three rests, its cards drawn as the call's moments leave them)
      let calls = 0;
      for (const k of [0, 1, 2]) {
        const fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        window.scrollTo(0, 0); await fr(); window.scrollTo(0, f.callMoment(k)); await fr(); f.settle(); await fr();
        const p = f._pt(G.k, G.xF + 106, G.yG - 69); inside('Mia ' + k + ': the phone on the dash', f._frC, p[0], p[1]); upCard(1, 'Mia ' + k);
        sndGap('Mia ' + k); for (const b of f._callBoxes || []) { calls++; inside('Mia ' + k + ': ' + b[0] + ' (left top)', f._frC, b[1], b[2]); inside('Mia ' + k + ': ' + b[0] + ' (right bottom)', f._frC, b[1] + b[3], b[2] + b[4]); }
      }
      await at(f.deskMoment(1)); { const p = f._pt(G.k, G.xF + 323, G.yG - 66); inside('office: the tablet', f._frC, p[0], p[1]); } sndGap('office');
      // (the office's stack over the tablet at its three rests: the box of its cards stands above the tablet's screen
      // and spans its middle)
      const stack = [];
      for (const k of [0, 1, 2]) {
        const fr = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        window.scrollTo(0, 0); await fr(); window.scrollTo(0, f.deskMoment(k)); await fr(); f.settle(); await fr(); await f.rest();
        const C = f._cards.cards, bs = Object.keys(C).filter((q) => /^desk\./.test(q) && C[q].el.classList.contains('on')).map((q) => C[q].el.getBoundingClientRect());
        const Sm = f._tabMini(), mp = (u, v) => f._pt(G.k, G.xF + Sm.o[0] + u * Sm.a[0] + v * Sm.b[0], G.yG + Sm.o[1] + u * Sm.a[1] + v * Sm.b[1]), tq = [mp(0, 0), mp(Sm.w, 0), mp(Sm.w, Sm.h), mp(0, Sm.h)];
        const tb = [Math.min(...tq.map((q) => q[0])), Math.min(...tq.map((q) => q[1])), Math.max(...tq.map((q) => q[0])), Math.max(...tq.map((q) => q[1]))];
        if (!bs.length) { bad.push('office ' + k + ': no card'); continue; }
        const sbx = [Math.min(...bs.map((b) => b.left)), Math.min(...bs.map((b) => b.top)), Math.max(...bs.map((b) => b.right)), Math.max(...bs.map((b) => b.bottom))];
        stack.push(k + ': ' + sbx.map(Math.round).join(',') + ' over ' + tb.map(Math.round).join(','));
        if (!(sbx[3] <= tb[1] + 0.5)) bad.push('office ' + k + ': the stack\'s foot ' + Math.round(sbx[3]) + ' is below the tablet\'s top ' + Math.round(tb[1]));
        const tm = (tb[0] + tb[2]) / 2;
        if (!(Math.min(sbx[2], tb[2]) - Math.max(sbx[0], tb[0]) > 0 && sbx[0] <= tm && sbx[2] >= tm)) bad.push('office ' + k + ': the stack ' + sbx.map(Math.round).join(',') + ' is not over the tablet ' + tb.map(Math.round).join(','));
      }
      return { bad, frH: (f._frH || []).map(Math.round), frC: (f._frC || []).map(Math.round), calls, snd: Math.round(clear * 10) / 10, sndNear: near, stack };
    });
    ok('wide (' + w + ' x ' + h + '): what each shot must show lies inside the free part of the window beside the words (the house on the first screen and at dusk, the dash phone and the call\'s cards, the tablet, the small report), the sound button 8 px or more clear of every word, and the mailbox 4 px or more clear of the scroll pill; the scene\'s own card fully up at the call\'s three rests and at dusk; the office\'s stack of cards over the tablet at its three rests (above its screen, spanning its middle)', r.bad.length === 0 && r.calls > 0 && r.snd >= 8 && errs.length === 0, JSON.stringify(r));
    await ctx.close();
  }
}

// The film's cards as objects on a wide window (1440 x 900): at rests of the call, the office and the attic each card
// shown stands on whole pixels (its corner, translate3d less half its size), and over 3 s of clock with motion reduced
// no card's transform changes; and as the camera moves on from the call's first rest to its second, the gap between
// Mia's two cards changes by a px or more (the nearer one travels further: the stack parts), and is back within half a
// px once the camera rests.
// The lower page on a large monitor: from 1920 px wide the calculator's inner sheet grows to 1,360 px (centred on the
// sheet's column, its type one step up: the heading 42 px, the figures 52, the rows' words 20) and the waitlist's
// column to 620 px; at 1440 x 900 both stay as they were (the sheet's column, 1,040 px; 36 px; 560 px). Widths and
// type only: the calculator's children keep their order and the page never runs wider than the window.
async function wideLower(browser, url, ok) {
  const rows = [], bad = [];
  for (const [w, h] of [[1440, 900], [1920, 1080], [2560, 1440]]) {
    const { ctx, page, errs } = await wideOpen(browser, url, w, h);
    const r = await page.evaluate(() => {
      const q = (s) => document.querySelector(s), box = (e) => e.getBoundingClientRect(), fs = (s) => parseFloat(getComputedStyle(q(s)).fontSize);
      const c = box(q('[data-calc]')), si = box(q('.sheet-in')), wi = box(q('.wait-in'));
      const kids = [...q('[data-calc]').children].map((e) => e.tagName + '.' + e.className).join('|');
      return { calc: Math.round(c.width * 10) / 10, mid: Math.round((c.left + c.width / 2 - (si.left + si.width / 2)) * 10) / 10, sheet: Math.round(si.width), h2: fs('.calc h2'), fig: fs('.calc-stat-n'), row: fs('.calc-label'), wait: Math.round(wi.width * 10) / 10, kids, over: document.documentElement.scrollWidth - window.innerWidth };
    });
    await ctx.close();
    rows.push(Object.assign({ size: w + 'x' + h }, r));
    const big = w >= 1920, want = big ? [1360, 44, 50, 17, 1176] : [r.sheet, 38, 46, 15.5, 1176];
    if (!(Math.abs(r.calc - want[0]) <= 1 && Math.abs(r.mid) <= 1 && r.h2 === want[1] && r.fig === want[2] && r.row === want[3] && Math.abs(r.wait - want[4]) <= 1 && r.over <= 0) || errs.length) bad.push(w + 'x' + h);
  }
  ok('wide: on a large monitor (1920 x 1080, 2560 x 1440) the calculator\'s inner sheet is 1,360 px wide, centred on the sheet\'s column, its type one step up (44, 50, 17 px); at 1440 x 900 the calculator takes the column\'s width (38, 46, 15.5 px); the waitlist\'s column 1,176 px at every size; the calculator\'s children in the same order at every size, and the page never wider than the window',
    bad.length === 0 && rows.every((x) => x.kids === rows[0].kids), JSON.stringify({ bad, rows }));
}

// The grain over a wide window's sky (_skyGrain): at 1440 x 900 and 2560 x 1440 its tile is made once as the page
// loads and not again through a scroll down the whole film and back up (every 240 px), and it is drawn at the first
// screen; on a phone (393 x 852) it is never made.
async function wideGrain(browser, url, ok) {
  const rows = [];
  for (const [w, h] of [[1440, 900], [2560, 1440], [393, 852]]) {
    const phone = w < 960;
    const { ctx, page, errs } = phone ? await opener(browser, url)(HELD, null, { viewport: { width: w, height: h } }) : await wideOpen(browser, url, w, h);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, at = async (y) => { window.scrollTo(0, y); f.settle(); await f.rest(); };
      await at(0);
      const made0 = f._skyGrainMade || 0, drawn = f._skyGrainNow || 0, end = document.documentElement.scrollHeight - window.innerHeight;
      for (let y = 0; y <= end; y += 240) await at(y);
      for (let y = end; y >= 0; y -= 240) await at(y);
      await at(0);
      return { made0, made1: f._skyGrainMade || 0, drawn: Math.round(drawn) };
    });
    await ctx.close();
    rows.push({ size: w + 'x' + h, phone, r, errs: errs.slice(0, 1) });
  }
  ok('wide: the grain over the sky is one tile made once as the page loads, not again through a scroll down the whole film and back, and drawn at the first screen (1440 x 900, 2560 x 1440); never made on a phone (393 x 852)',
    rows.every((x) => x.errs.length === 0 && (x.phone ? x.r.made0 === 0 && x.r.made1 === 0 : x.r.made0 === 1 && x.r.made1 === 1 && x.r.drawn > 0)), JSON.stringify(rows));
}

// The grain's copy at the canvas's scale (_skyGrain, `widegrainat`, a size a unit): at 1440 x 900 at 2x and 2560 x
// 1440 at 1x the copy the sky's pattern is filled from is made once as the page loads, at the canvas's own scale (a
// side of round(128 x the scale) px), and not again through a scroll down the whole film and back up (every 240 px):
// a frame fills the sky with it in the canvas's own px, and never makes it.
async function wideGrainAt(browser, url, ok) {
  for (const [w, h, d] of [[1440, 900, 2], [2560, 1440, 1]]) {
    const { ctx, page, errs } = await opener(browser, url)(HELD, null, { viewport: { width: w, height: h }, deviceScaleFactor: d, isMobile: false, hasTouch: false });
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, at = async (y) => { window.scrollTo(0, y); f.settle(); await f.rest(); };
      await at(0);
      const G = f._skyGrainT, at0 = f._skyGrainAt || 0, side = G && G.at ? G.at.width : 0, scale = f._dpr, end = document.documentElement.scrollHeight - window.innerHeight;
      for (let y = 0; y <= end; y += 240) await at(y);
      for (let y = end; y >= 0; y -= 240) await at(y);
      await at(0);
      return { at0, at1: f._skyGrainAt || 0, side, want: Math.round(128 * scale), scale, drawn: Math.round(f._skyGrainNow || 0) };
    });
    await ctx.close();
    ok('wide (' + w + ' x ' + h + ' at ' + d + 'x): the sky\'s grain is filled from one copy of its tile at the canvas\'s own scale, made once as the page loads and not again through a scroll down the whole film and back',
      r.at0 === 1 && r.at1 === 1 && r.side === r.want && r.drawn > 0 && errs.length === 0, JSON.stringify({ errs, r }));
  }
}

async function wideObjects(browser, url, ok) {
  const look = async (reduce) => {
    const o = reduce ? await opener(browser, url)(STEPPED, null, { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, reducedMotion: 'reduce' }) : await wideOpen(browser, url, 1440, 900, STEPPED);
    const r = await o.page.evaluate(async (reduce) => {
      const f = window.__inspyxFilm, { steps } = window.__t, C = f._cards.cards, out = { bad: [], rests: 0, cards: 0 };
      const shown = () => Object.keys(C).filter((k) => C[k].el.classList.contains('on') && parseFloat(C[k].el.style.opacity) > 0.05);
      // (a card's corner from its translate3d; the attic's print, which is turned, has a matrix whose last two numbers
      // are its corner)
      const tf = (k) => { const e = C[k].el, m = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/.exec(e.style.transform), q = /matrix\(([^)]*)\)/.exec(e.style.transform); if (q) { const n = q[1].split(',').map(Number); return [n[4], n[5]]; } return m ? [+m[1] - parseFloat(e.style.width) / 2, +m[2] - parseFloat(e.style.height) / 2] : null; };
      out.print = 0;
      for (const y of [f.callMoment(1), f.callMoment(2), f.deskMoment(1), f.deskMoment(2), f.talkScroll(0.2), f.talkScroll(0.6)]) {
        window.scrollTo(0, y); await steps(300, 1000 / 60);
        for (let i = 0; i < 40 && f._moving; i++) await steps(15, 1000 / 60);
        out.rests++;
        const ks = shown(), a = {};
        for (const k of ks) { const p = tf(k); if (!p) continue; out.cards++; if (k === 'talk.photo') out.print++; a[k] = C[k].el.style.transform; if (Math.abs(p[0] - Math.round(p[0])) > 0.011 || Math.abs(p[1] - Math.round(p[1])) > 0.011) out.bad.push('not whole at ' + Math.round(y) + ': ' + k + ' ' + p.join(',')); }
        if (reduce) { await steps(180, 1000 / 60); for (const k of ks) if (a[k] && C[k].el.style.transform !== a[k]) out.bad.push('moved with motion reduced at ' + Math.round(y) + ': ' + k); }
      }
      if (!reduce) {
        // (the offset between the two cards' middles, across and down)
        const gap = () => { const ks = shown().filter((k) => /^call\./.test(k)).map((k) => C[k].el.getBoundingClientRect()).sort((p, q) => p.top - q.top); return ks.length >= 2 ? [ks[1].left + ks[1].width / 2 - ks[0].left - ks[0].width / 2, ks[1].top + ks[1].height / 2 - ks[0].top - ks[0].height / 2] : null; };
        window.scrollTo(0, f.callMoment(1)); await steps(300, 1000 / 60);
        const g0 = gap(); let most = 0;
        const y0 = f.callMoment(1), y1 = f.callMoment(2) - 60;
        // (and the film's own account of each card's step ahead of its device, f._parts: the two differ by a px or more)
        let apart = 0;
        for (let y = y0; y < y1; y += 8) {
          window.scrollTo(0, y); await steps(1, 1000 / 60); const g = gap(); if (g != null && g0 != null) most = Math.max(most, Math.hypot(g[0] - g0[0], g[1] - g0[1]));
          const P = f._parts || {}, ks = Object.keys(P).filter((k) => /^call\.pop/.test(k) && C[k] && C[k].el.classList.contains('on'));
          for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) apart = Math.max(apart, Math.hypot(P[ks[i]].x - P[ks[j]].x, P[ks[i]].y - P[ks[j]].y));
        }
        await steps(240, 1000 / 60); const g1 = gap();
        out.part = { g0: g0 && g0.map((v) => Math.round(v * 10) / 10), most: Math.round(most * 10) / 10, apart: Math.round(apart * 10) / 10, g1: g1 && g1.map((v) => Math.round(v * 10) / 10) };
        if (!(most >= 1 && apart >= 1)) out.bad.push('the stack moved as one sheet: ' + JSON.stringify(out.part));
      }
      return out;
    }, reduce);
    await o.ctx.close();
    return Object.assign(r, { errs: o.errs.length });
  };
  const moving = await look(false), still = await look(true);
  ok('wide (1440 x 900): the film\'s cards, the attic\'s print among them, stand on whole pixels at the rests of the call, the office and the attic, none of them moves over 3 s with motion reduced, and as the camera moves on from the call\'s first rest Mia\'s two cards part by a px or more',
    moving.bad.length === 0 && still.bad.length === 0 && moving.cards > 6 && still.cards > 6 && moving.print >= 1 && still.print >= 1 && moving.errs === 0 && still.errs === 0, JSON.stringify({ moving, still }));
}

// The wheel's follower (GLIDE, _filmScroll): on a wide window (1440 x 900), the clock stepped at 60 frames a second.
// The input is made as the browser makes it, and the page scrolled as the browser scrolls it: a wheel event (or a key
// event) dispatched to the window, then the page's scroll moved by its step; the film's scroll (f._lastFs) against the
// page's (scrollY), every frame.
// - Five notches of 100 px a quarter of a second apart through the call: the film glides (after a notch it trails the
//   page by 30 px or more in the next frame, never ahead of it, never going back), and from GLIDE.ms and 100 ms (the
//   settle) after the last notch on it is the page's to 0 px, its last step to it under a px (no hop at the end).
// - A Page Down (0.85 of the window): glides too, never a hop, and is exact within 800 ms (a long step's settle).
// - A trackpad's small steps (4 px each frame, deltaY 4): the film reads the page's scroll in every frame.
// - Home from far down (a jump of over 1.5 windows): the film is the page's in the first frame.
// - The same notches with the clock held, and with motion reduced: the film is the page's in every frame.
async function wheelGlide(browser, url, ok) {
  const src = await (await fetch(new URL('assets/home.js', url))).text();
  const G = new Function('return ' + src.match(/\nvar GLIDE = ([^;]+);/)[1])();
  const NOTCH = async (page, how) => page.evaluate(async (how) => {
    const f = window.__inspyxFilm, step = window.__inspyxClock.mode === 'step', fr = window.__t.frame, rows = [];
    const tick = async () => { if (step) window.__clk += 1000 / 60; await fr(); rows.push([Math.round(window.scrollY), Math.round(f._lastFs * 100) / 100]); };
    const wheel = (dy) => window.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, deltaMode: 0 }));
    const key = (k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
    const out = {};
    window.scrollTo(0, f.callMoment(0) - 200); f.settle(); for (let i = 0; i < 6; i++) await tick();
    rows.length = 0;
    const marks = [];
    for (let n = 0; n < 5; n++) { wheel(100); window.scrollBy(0, 100); marks.push(rows.length); for (let i = 0; i < 15; i++) await tick(); }
    for (let i = 0; i < 40; i++) await tick();
    out.notch = { rows: rows.slice(), marks };
    if (how !== 'full') return out;
    rows.length = 0;
    key('PageDown'); window.scrollBy(0, Math.round(window.innerHeight * 0.85));
    for (let i = 0; i < 60; i++) await tick();
    out.page = { rows: rows.slice() };
    rows.length = 0;
    for (let i = 0; i < 40; i++) { wheel(4); window.scrollBy(0, 4); await tick(); }
    out.pad = { rows: rows.slice() };
    window.scrollTo(0, f.deskMoment(1)); f.settle(); for (let i = 0; i < 4; i++) await tick();
    rows.length = 0;
    key('Home'); window.scrollTo(0, 0); await tick(); await tick();
    out.home = { rows: rows.slice(), vh: window.innerHeight };
    return out;
  }, how);
  const res = {}, bad = [];
  {
    const { ctx, page, errs } = await opener(browser, url)(STEPPED, null, { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });
    const r = await NOTCH(page, 'full');
    await ctx.close();
    const lim = Math.round((G.ms + 100) / (1000 / 60)), limP = 48;
    // (the largest step the film's scroll takes in its last 6 frames before it is the page's: under a px, no hop)
    const hop = (rows, from) => { let k = rows.length - 1; while (k > from && rows[k][0] === rows[k][1]) k--; let m = 0; for (let i = Math.max(from + 1, k - 5); i <= Math.min(rows.length - 1, k + 1); i++) m = Math.max(m, Math.abs(rows[i][1] - rows[i - 1][1])); return Math.round(m * 100) / 100; };
    const n = r.notch, last = n.marks[n.marks.length - 1];
    let trail = 0, ahead = 0, back = 0;
    for (const m of n.marks) trail = Math.max(trail, n.rows[m][0] - n.rows[m][1]);
    for (let i = 0; i < n.rows.length; i++) { if (n.rows[i][1] > n.rows[i][0] + 1e-9) ahead++; if (i && n.rows[i][1] < n.rows[i - 1][1] - 1e-9) back++; }
    const exactFrom = (rows, from) => { for (let i = rows.length - 1; i >= from; i--) if (rows[i][0] !== rows[i][1]) return i + 1 - from; return 0; };
    res.notch = { trail, ahead, back, exactAfter: exactFrom(n.rows, last), lim, hop: hop(n.rows, last) };
    if (!(trail >= 30 && ahead === 0 && back === 0 && res.notch.exactAfter <= lim && res.notch.exactAfter > 2 && res.notch.hop < 1)) bad.push('notches: ' + JSON.stringify(res.notch));
    const pg = r.page.rows;
    res.page = { trail: pg[0][0] - pg[0][1], exactAfter: exactFrom(pg, 0), hop: hop(pg, 0) };
    if (!(res.page.trail >= 30 && res.page.exactAfter <= limP && res.page.hop < 1)) bad.push('Page Down: ' + JSON.stringify(res.page));
    res.pad = { differ: r.pad.rows.filter((q) => q[0] !== q[1]).length, frames: r.pad.rows.length };
    if (res.pad.differ) bad.push('trackpad: ' + JSON.stringify(res.pad));
    res.home = { rows: r.home.rows };
    if (!(r.home.rows[0][0] === 0 && r.home.rows[0][1] === 0)) bad.push('Home: ' + JSON.stringify(r.home.rows));
    if (errs.length) bad.push(errs[0]);
  }
  for (const [name, init, more] of [['held', HELD, {}], ['reduce', STEPPED, { reducedMotion: 'reduce' }]]) {
    const { ctx, page, errs } = await opener(browser, url)(init, null, Object.assign({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false }, more));
    const r = await NOTCH(page, 'notch');
    await ctx.close();
    res[name] = { differ: r.notch.rows.filter((q) => q[0] !== q[1]).length, frames: r.notch.rows.length };
    if (res[name].differ || res[name].frames < 100) bad.push(name + ': ' + JSON.stringify(res[name]));
    if (errs.length) bad.push(errs[0]);
  }
  ok('the wheel\'s follower (1440 x 900): five notches of 100 px glide (the film trails the page after each, never ahead, never back) and end on the page\'s scroll to 0 px within ' + G.ms + ' ms and the settle (100 ms) of the last, with no hop at the end; a Page Down glides and ends exact within 800 ms, no hop; a trackpad\'s small steps, a jump Home, a held clock and motion reduced read the page\'s scroll in every frame',
    bad.length === 0, JSON.stringify({ bad, res: Object.assign({}, res, { home: undefined }) }).slice(0, 1600));
}

// Jumps on a wide window, as the browser makes them (a part of its own, `glidejump`; one size a unit). A real End and a
// real Home pressed on the keyboard, and a real click on a link down to the waitlist (the page scrolls
// smoothly there): each a jump over one and a half windows, which the browser may animate in steps of its own (WebKit
// animates End and Home over a few frames, no step a jump). Every frame for 1.5 s after it, the film's copy of the
// scroll (f._lastFs) is the page's own as that frame of the film read it (f._lastSt, the page's scroll at the film's
// frame), 0 px apart, and the page has gone the whole way (it moved more than 1.5 windows). (WebKit's scrolling
// moves the page on its own thread, so by the time the check reads scrollY after the film's frame the page can have
// gone a step further: that step is the browser's, not the film's, and is printed as `later`, the frames where it
// happened, not judged.) Then a Page Down still glides (the copy trails the page by 2 px or more in some frame of the next 20):
// only the jumps snap. The
// clock stepped at 60 frames a second; the frames are the browser's own, so its animation runs as it would.
async function glideJump(browser, url, ok) {
  for (const [w, h] of [[1440, 900], [2560, 1440]]) {
    const { ctx, page, errs } = await opener(browser, url)(STEPPED, null, { viewport: { width: w, height: h }, isMobile: false, hasTouch: false });
    const look = (n) => page.evaluate(async (n) => {
      const f = window.__inspyxFilm, fr = window.__t.frame, rows = [];
      for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; await fr(); rows.push([f._lastSt, f._lastFs, window.scrollY]); }
      return rows;
    }, n);
    const place = (y) => page.evaluate(async (y) => { const f = window.__inspyxFilm; window.scrollTo(0, y); f.settle(); for (let i = 0; i < 6; i++) { window.__clk += 1000 / 60; await window.__t.frame(); } return window.scrollY; }, y);
    const sum = (rows, y0) => ({ apart: rows.filter((q) => q[0] !== q[1]).length, most: Math.round(Math.max(...rows.map((q) => Math.abs(q[0] - q[1])))), moved: Math.round(Math.abs(rows[rows.length - 1][2] - y0)), steps: rows.filter((q, i) => i && q[2] !== rows[i - 1][2]).length, later: rows.filter((q) => q[2] !== q[0]).length });
    const res = {};
    const far = await page.evaluate(() => window.__inspyxFilm.deskMoment(1));
    await place(Math.round(h * 0.5));
    await page.keyboard.press('End'); res.end = sum(await look(90), Math.round(h * 0.5));
    await place(far);
    await page.keyboard.press('Home'); res.home = sum(await look(90), far);
    const y0 = await place(0);
    // (the page's own header has no link down to the waitlist: a link there is put in for the check, at the top of the
    // window, and clicked as a visitor clicks)
    await page.evaluate(() => { const a = document.createElement('a'); a.href = '#waitlist'; a.textContent = 'To the end'; a.setAttribute('data-jump', ''); a.style.cssText = 'position:fixed; top:0; left:0; z-index:99; display:block; width:120px; height:44px; background:#fff'; document.body.appendChild(a); });
    await page.click('[data-jump]');
    res.click = sum(await look(150), y0);
    await place(far);
    await page.keyboard.press('PageDown'); const pd = await look(20); res.pageDown = { trail: Math.round(Math.max(...pd.map((q) => q[0] - q[1]))) };
    await ctx.close();
    const fine = (r) => r && r.apart === 0 && r.moved > 1.5 * h;
    ok('the wheel\'s follower (' + w + ' x ' + h + '): a real End, a real Home and a click on a link down to the waitlist jump over one and a half windows, and in every frame while the browser carries the page there the film\'s copy of the scroll is the page\'s own, 0 px apart; a Page Down after them still glides',
      errs.length === 0 && fine(res.end) && fine(res.home) && fine(res.click) && res.pageDown.trail >= 2, JSON.stringify({ res, errs: errs.slice(0, 2) }));
  }
}

// The page's own 3D report scene, pinned (the owner's order: it is never changed; changed only on his word). A part of
// its own, `shotpin`, which opens no browser: the text of the scene as it stands, cut between marks that are already
// there, against its sha1. (1) its markup: index.html's whole lines from the one with data-shot to the one with
// class="pages-say"; (2) its styles: from the comment "The finished report as a product shot" to .pages-say, the wide layout's
// lines of .shot, .ph and .fl up to its .pages-say, and the reduced-motion lines from .fl{animation:none} to the block's
// end; (3) its own script: home.js from the comment "The report's product shot under the film" to the file's end.
const SHOT_PIN = {
  // (2026-12-22: the markup pin covers the stage alone, the data-shot line to the pages-say line, byte for byte as in
  // 1be825e; it ran to the section's end, which took in other parts once the sections changed, 40d9429, #313. The
  // styles, unchanged, are cut from assets/home.css, where they moved in d4bc046, #264)
  markup: 'fcacc9d876e39f092faa61a5e260ca0bba75edeb',
  style: 'd0d6befc730adf98c2f387676b3fb558d7bce06f',
  styleWide: '6e02ef1e5b4c5476b0a2e8588d61bfcea6be22ff',
  styleStill: '99ca57a2f645b7aadcb1bb9bb5bbfc2bd40c0ce9',
  script: '43deefb8a2f49194991ad88933ee0f449f41adc6',
};
async function shotPin(browser, url, ok) {
  const sha = (t) => require('crypto').createHash('sha1').update(t, 'utf8').digest('hex');
  const html = await (await fetch(new URL('index.html', url))).text(), js = await (await fetch(new URL('assets/home.js', url))).text(), css = await (await fetch(new URL('assets/home.css', url))).text();
  const cut = (s, a, b) => { const i = s.indexOf(a), j = i < 0 ? -1 : s.indexOf(b, i + a.length); return i < 0 || j < 0 ? '' : s.slice(i, j); };
  const L = html.split('\n'), i = L.findIndex((l) => l.includes('data-shot')), j = i < 0 ? -1 : L.findIndex((l, k) => k >= i && l.includes('class="pages-say"'));
  const k = js.indexOf("/* The report's product shot under the film");
  const got = {
    markup: i < 0 || j < 0 ? '' : sha(L.slice(i, j + 1).join('\n') + '\n'),
    style: sha(cut(css, '/* The finished report as a product shot', '.pages-say{')),
    styleWide: sha(cut(css, '  .shot{margin:64px', '  .pages-say{')),
    styleStill: sha(cut(css, '  .fl{animation:none}', '\n}')),
    script: k < 0 ? '' : sha(js.slice(k)),
  };
  const moved = Object.keys(SHOT_PIN).filter((n) => got[n] !== SHOT_PIN[n]);
  ok('the page\'s own 3D report scene is pinned (the owner\'s order): its markup, its styles (narrow, wide and with motion reduced) and its own script are, to the character, main\'s of 086c829 (the stage the film photographs as from a5e274d on)',
    moved.length === 0, JSON.stringify({ moved, got: moved.reduce((o, n) => Object.assign(o, { [n]: got[n] }), {}) }));
}

// A visitor who keeps scrolling, the whole film (a part of its own, `scrollthrough`; one size and pace a unit). From the
// page's top to the film's end (repMark(1, 40)), scrolled evenly at 250 px a second and again at 1200 px a second, the
// clock stepped at 60 frames a second, at 1440 x 900, 2560 x 1440 and 393 x 852: in every frame the film's scroll
// (f._lastFs) is the page's (scrollY), 0 px apart (on a phone the film has no copy of its own: the row asks the same),
// the film's time never goes back, and the way down's act never goes back (roof, act, gone, in that order). It scrolls
// by time: a hold of the film's copy anywhere, for any length of time, is seen.
async function scrollThrough(browser, url, ok) {
  for (const [w, h, v] of [[1440, 900, 250], [1440, 900, 1200], [2560, 1440, 250], [2560, 1440, 1200], [393, 852, 250], [393, 852, 1200]]) {
    const wide = w >= 960;
    const { ctx, page, errs } = await opener(browser, url)(STEPPED, null, wide ? { viewport: { width: w, height: h }, isMobile: false, hasTouch: false } : { viewport: { width: w, height: h } });
    const r = await page.evaluate(async (v) => {
      const f = window.__inspyxFilm, fr = window.__t.frame, end = f.repMark(1, 40);
      const tick = async () => { window.__clk += 1000 / 60; await fr(); };
      window.scrollTo(0, 0); f.settle(); for (let i = 0; i < 6; i++) await tick();
      const order = { roof: 0, act: 1, gone: 2 };
      let apart = 0, most = 0, tBack = 0, actBack = 0, lastT = -1, lastA = 0, frames = 0, sawAct = false;
      for (let k = 1; ; k++) {
        const y = Math.min(end, Math.round(v * k / 60)); window.scrollTo(0, y); await tick(); frames++;
        const d = Math.abs(f._lastFs - window.scrollY); if (d > 0) apart++; most = Math.max(most, d);
        if (f._lastT >= 0) { if (f._lastT < lastT - 1e-9) tBack++; lastT = Math.max(lastT, f._lastT); }
        const a = f._down ? order[f._down.s] : 0; if (a != null) { if (a < lastA) actBack++; lastA = Math.max(lastA, a); if (a === 1) sawAct = true; }
        if (y >= end) break;
      }
      return { end, frames, apart, most: Math.round(most), tBack, actBack, lastT: Math.round(lastT * 1000) / 1000, sawAct };
    }, v);
    await ctx.close();
    ok('a visitor who keeps scrolling (' + w + ' x ' + h + ', ' + v + ' px a second): from the page\'s top to the film\'s end the film\'s scroll is the page\'s in every frame (0 px apart), and the film\'s time and the way down\'s act never go back',
      errs.length === 0 && r.apart === 0 && r.tBack === 0 && r.actBack === 0 && r.frames > 30 && r.lastT > 4, JSON.stringify(Object.assign(r, { errs: errs.slice(0, 2) })));
  }
}

// Reduced motion with a moving mouse, as a picture (a part of its own, `stillmouse`; one size a unit, 1440 x 900): with
// motion reduced, at three rests (the first screen, the call's second rest, the attic), the film's canvas with the mouse
// at the window's left edge and with it at the right edge, each after 1.5 s on the stepped clock: 0 differing px.
async function stillMouse(browser, url, ok) {
  for (const [w, h] of [[1440, 900]]) {
    const { ctx, page, errs } = await opener(browser, url)(STEPPED, null, { viewport: { width: w, height: h }, isMobile: false, hasTouch: false, reducedMotion: 'reduce' });
    const res = [];
    const places = await page.evaluate(() => { const f = window.__inspyxFilm; return [['first', 0], ['call', f.callMoment(1)], ['attic', f.talkScroll(0.352)]]; });
    const look = async (x) => {
      await page.mouse.move(x, h / 2);
      return page.evaluate(async () => { for (let i = 0; i < 90; i++) { window.__clk += 1000 / 60; await window.__t.frame(); } return window.__t.picture(); });
    };
    for (const [n, y] of places) {
      await page.evaluate(async (y) => { const f = window.__inspyxFilm; window.scrollTo(0, y); f.settle(); for (let i = 0; i < 10; i++) { window.__clk += 1000 / 60; await window.__t.frame(); } }, y);
      const a = await look(2), b = await look(w - 3), a2 = await look(2);
      res.push({ n, same: a === b, again: a === a2 });
    }
    await ctx.close();
    ok('reduced motion (' + w + ' x ' + h + '): with the mouse at the window\'s left edge and at its right edge the film\'s picture is the same to the pixel at the first screen, the call\'s second rest and the attic',
      errs.length === 0 && res.every((q) => q.same && q.again), JSON.stringify({ res, errs: errs.slice(0, 2) }));
  }
}

// The size the film's cards' words are drawn at on the screen (a part of its own, `cardwords`; one size a unit). A probe
// of the computed font-size does not see a card's transform; this measures what is drawn: at the call's second rest
// (Mia's lines), the office's first and second rests (its lines, the calendar's title) and in the attic (the
// captions), the first line of each card's words as a Range's box on the screen, against the same line with the card's
// transform taken off for one read: its font-size times that ratio is the size it is drawn at. Held to the account of
// the wide cards (CARD_WORDS_WIDE, its table of the words' px), within 4% either way, at the six wide sizes.
const CARD_WORDS_WIDE = {
  '1440x900': { call: 18.75, office: 18.75, cal: 15.6, attic: 19.5 },
  '960x600': { call: 15, office: 14.55, cal: 12.1, attic: 15 },
  '1280x600': { call: 15, office: 14.55, cal: 12.1, attic: 19.5 },
  '1920x1080': { call: 22.5, office: 22.5, cal: 18.75, attic: 19.5 },
  '2560x1440': { call: 22.5, office: 22.5, cal: 18.75, attic: 19.5 },
  '1600x1900': { call: 22.5, office: 22.5, cal: 18.75, attic: 19.5 },
};
async function cardWords(browser, url, ok) {
  for (const [w, h] of [[1440, 900], [960, 600], [1280, 600], [1920, 1080], [2560, 1440], [1600, 1900]]) {
    const { ctx, page, errs } = await opener(browser, url)(STEPPED, null, { viewport: { width: w, height: h }, isMobile: false, hasTouch: false });
    const got = await page.evaluate(async () => {
      const f = window.__inspyxFilm, out = [];
      const tick = async (n) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; await window.__t.frame(); } };
      for (const [where, y] of [['call', f.callMoment(1)], ['desk', f.deskMoment(0)], ['desk', f.deskMoment(1)], ['attic', f.talkScroll(0.352)]]) {
        window.scrollTo(0, y); f.settle(); await tick(150);
        for (const c of document.querySelectorAll('.film-cards .fc.on')) {
          if (+getComputedStyle(c).opacity < 0.9) continue;
          const t = c.querySelector('.fc-words, .fc-ptxt, .fc-title, .fc-ctitle'); if (!t) continue;
          const tw = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); let n = tw.nextNode(); while (n && !n.textContent.trim()) n = tw.nextNode(); if (!n) continue;
          const rg = document.createRange(); rg.setStart(n, 0); rg.setEnd(n, Math.min(n.textContent.length, 3));
          const r1 = rg.getBoundingClientRect().height, tf = c.style.transform; c.style.transform = 'none'; const r0 = rg.getBoundingClientRect().height; c.style.transform = tf;
          const kind = where === 'desk' ? (c.classList.contains('fc-cal') ? 'cal' : 'office') : where;
          out.push({ kind, cls: t.className, fs: parseFloat(getComputedStyle(t).fontSize), drawn: Math.round(parseFloat(getComputedStyle(t).fontSize) * r1 / r0 * 100) / 100, lineOnScreen: Math.round(r1 * 10) / 10 });
        }
      }
      return out;
    });
    await ctx.close();
    const want = CARD_WORDS_WIDE[w + 'x' + h], bad = [];
    for (const k of ['call', 'office', 'cal', 'attic']) {
      const rows = got.filter((q) => q.kind === k);
      if (!rows.length && k !== 'office') bad.push(k + ': no card seen');
      for (const q of rows) if (Math.abs(q.drawn / want[k] - 1) > 0.04) bad.push(k + ' ' + q.cls + ' drawn ' + q.drawn + ' want ' + want[k]);
    }
    ok('wide (' + w + ' x ' + h + '): the film\'s cards\' words are drawn on the screen at the sizes of the wide cards\' account (Mia\'s lines ' + want.call + ' px, the office\'s ' + want.office + ', the calendar\'s ' + want.cal + ', the attic\'s ' + want.attic + ', within 4%), measured as drawn, the card\'s transform in',
      errs.length === 0 && bad.length === 0, JSON.stringify({ bad, got: got.map((q) => q.kind + ':' + q.cls + ':' + q.fs + '>' + q.drawn) }).slice(0, 1500));
  }
}

// The house is one house: its main roof runs behind the garage's gable (ROOF_MAIN, a cross gable). At 393 x 852 and
// the six wide sizes, the clock stepped and the film come to rest: at the first screen and at every 40 px of the way
// in (from 200 px before the attic's scene to 700 px into it), the points of the house between the gable's rakes and
// the ridge (where sky and trees showed when the roof stopped at the garage's right side) are drawn as the roof's grey
// shingles, read from the film's canvas where the film's camera puts each point, and the points just beside the
// gable's peak, above its rakes, as the ridge's cap and never as sky. A point is drawn as roof when its colour is a
// grey (its three channels within 22 of each other: the sky is blue, the trees green) no more than 70 lighter or
// darker than a point of the main roof (or of its cap) in the same picture, so the hour's light and the haze are the
// same for both.
async function houseRoof(browser, url, ok) {
  for (const [w, h] of [[393, 852], [960, 600], [1280, 600], [1440, 900], [1920, 1080], [2560, 1440], [1600, 1900]]) {
    const phone = w < 960;
    const { ctx, page, errs } = await opener(browser, url)(STEPPED, null, { viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
    const got = await page.evaluate(async () => {
      const f = window.__inspyxFilm, out = { looks: 0, probes: 0, bad: [] };
      const tick = async (n) => { for (let i = 0; i < n; i++) { window.__clk += 1000 / 60; await window.__t.frame(); } };
      const s3 = f._scn.find((x) => x.n === 3), from = s3.top - f._V;
      const ys = [0]; for (let y = from - 200; y <= from + 700; y += 40) ys.push(Math.max(0, Math.round(y)));
      // (house units: the roof's own colour beside the chimney; the cap at the ridge's middle; the probes, each at
      // least 12 units clear of the rakes' strokes and of the gable's shade on the roof)
      const ROOF = [140, -228], CAP = [40, -244], PROBES = [[-300, -229], [-190, -229], [-330, -214], [-160, -214], [-370, -184]], PEAK = [[-258, -246.3], [-232, -246.3]];
      for (const y of ys) {
        window.scrollTo(0, y); f.settle(); await tick(40);
        const cv = f._cv, d = f._dpr, g = cv.getContext('2d');
        const px = (p) => { const q = f._pt(1, p[0], p[1]), X = Math.round(q[0] * d), Y = Math.round(q[1] * d); if (X < 2 || Y < 2 || X > cv.width - 3 || Y > cv.height - 3) return null; return Array.from(g.getImageData(X, Y, 1, 1).data).slice(0, 3); };
        const lum = (a) => (a[0] + a[1] + a[2]) / 3, roofy = (v, ref) => Math.max(...v) - Math.min(...v) <= 22 && Math.abs(lum(v) - lum(ref)) <= 70;
        const r = px(ROOF), c = px(CAP); if (!r || !c) continue;
        out.looks++;
        for (const p of PROBES) { const v = px(p); if (!v) continue; out.probes++; if (!roofy(v, r)) out.bad.push(y + ':' + p.join(',') + ':' + v.join(',') + ' roof ' + r.join(',')); }
        for (const p of PEAK) { const v = px(p); if (!v) continue; out.probes++; if (!roofy(v, c)) out.bad.push(y + ':peak ' + p.join(',') + ':' + v.join(',') + ' cap ' + c.join(',')); }
      }
      return out;
    });
    await ctx.close();
    ok('the house (' + w + ' x ' + h + '): at the first screen and along the way in, the points between the garage\'s gable\'s rakes and the ridge are drawn as the main roof behind it, and just above the gable\'s peak as the ridge\'s cap: no sky or tree behind the gable',
      errs.length === 0 && got.looks >= 2 && got.probes >= 6 && got.bad.length === 0, JSON.stringify({ looks: got.looks, probes: got.probes, bad: got.bad.slice(0, 12), errs }).slice(0, 1500));
  }
}

// Depth under the mouse (PTR, _pointerStep): at 1440 x 900, the clock stepped. Where the near post stands in the
// picture (the call's rests and the way along the truck, the first place it is drawn), with the mouse in the middle
// and then at the window's right edge, the film come to rest each time: the near post (as drawn, _nearNow.post), the
// house's plane and the far skyline's (where the film's camera puts a point of each) shift by more px the nearer they
// are, the throw on the house's plane is clamp(8, 0.008 x 1440, 20) = 11.5 px to the quarter px, and the picture
// changes. With the mouse still, two pictures a second apart are the same. The film's cards at the call's first rest
// turn toward the mouse by more than nothing and at most PTR.ry degrees more. The same move in a context with touch
// (a finger's tap at the right edge too), with motion reduced and with the clock held shifts nothing.
async function pointerDepth(browser, url, ok) {
  // (each look: the mouse moved there, 1.5 s on the clock for its ease, then the picture drawn again at the life time
  // 0, so the camera's breath and what lives by itself stand as they stood in the look before and only the mouse
  // differs)
  const LOOK = async (page) => {
    const at = async (x, y) => { await page.mouse.move(x, y, { steps: 4 }); return page.evaluate(async () => {
      const f = window.__inspyxFilm, { steps, picture } = window.__t, step = window.__inspyxClock.mode === 'step';
      if (step) await steps(90, 1000 / 60);
      // (and at one reading of the clock, the first look's, as the picture is drawn again)
      if (step) { if (window.__c0 == null) window.__c0 = window.__clk; window.__clk = window.__c0; }
      f._lifeT = 0; f._swayT = 0; f._workT = 0; f.settle();
      const C = f._cards.cards, ry = {};
      for (const k in C) { const m = /rotateY\(([-\d.]+)deg\)/.exec(C[k].el.style.transform); if (C[k].el.classList.contains('on') && m) ry[k] = +m[1]; }
      const p = f._nearNow && f._nearNow.mail;
      return { cam: [f._cam.x, f._cam.y, f._cam.z].map((v) => Math.round(v * 1e4) / 1e4).join(','), cut: window.__cut || null, post: p ? p[0] : null, house: f._pt(1, 0, 0)[0], far: f._pt(0.84, 0, 0)[0], off: f._ptrOff, pic: picture(), ry };
    }); };
    return at;
  };
  // (a still mouse, at dusk, where the roof is empty: once what lives by itself has come to rest, 12 s on, over one
  // second the mouse's shift stands, its ease is at rest, and the film draws as often as it does there with no mouse
  // at all (what lives by itself at dusk is drawn on its own slow beat))
  const STILL = (page) => page.evaluate(async () => { const f = window.__inspyxFilm, { steps, count } = window.__t; window.scrollTo(0, Math.round(f._scn.find((x) => x.n === 4).top - f._V + 900)); await steps(720, 1000 / 60); const o = String(f._ptrOff), n = count('_draw'); await steps(60, 1000 / 60); return { off: o, same: o === String(f._ptrOff) && !f._ptrMoving, draws: n.n }; });
  const go = (page, which) => page.evaluate(async (which) => {
    const f = window.__inspyxFilm, { steps } = window.__t, step = window.__inspyxClock.mode === 'step';
    // (the near plane's thing in a wide window is the mailbox at the first screen: the near post stands in none at
    // 1440 x 900, the camera's travel along the truck being too short to bring it in and take it out)
    const tries = which === 'cards' ? [f.callMoment(0)] : [0];
    for (const y of tries) { window.scrollTo(0, y); f.settle(); if (step) await steps(60, 1000 / 60); if (which === 'cards' || (f._nearNow && f._nearNow.mail)) return y; }
    return null;
  }, which);
  const bad = [], res = {};
  {
    const { ctx, page, errs } = await opener(browser, url)(STEPPED, null, { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });
    const look = await LOOK(page);
    res.y = await go(page, 'post');
    const a = await look(720, 450), b = await look(1439, 450);
    const d = (k) => (a[k] == null || b[k] == null ? null : Math.round(Math.abs(b[k] - a[k]) * 100) / 100);
    res.shift = { post: d('post'), house: d('house'), far: d('far'), off: [a.off, b.off] };
    res.still = await STILL(page);
    {
      const z = await opener(browser, url)(STEPPED, null, { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false });
      res.still.alone = (await STILL(z.page)).draws;
      await z.ctx.close();
    }
    await page.evaluate(() => { window.__c0 = null; });
    if (!(res.shift.post > res.shift.house && res.shift.house > res.shift.far && res.shift.far > 0)) bad.push('the planes do not part by depth: ' + JSON.stringify(res.shift));
    if (!(Math.abs(res.shift.house - 11.5) <= 0.25 && a.pic !== b.pic)) bad.push('the throw is not 11.5 px on the house: ' + JSON.stringify(res.shift));
    if (!(res.still.same && res.still.off !== '0,0' && res.still.draws === res.still.alone)) bad.push('a still mouse: the film drew more than it does with no mouse: ' + JSON.stringify(res.still));
    await go(page, 'cards');
    const c = await look(720, 450), e = await look(1439, 450);
    const turns = Object.keys(e.ry).filter((k) => c.ry[k] != null).map((k) => Math.round((e.ry[k] - c.ry[k]) * 1000) / 1000);
    res.cards = turns;
    if (!(turns.length > 0 && turns.every((t) => t > 0 && t <= 3.001))) bad.push('the cards\' turn toward the mouse: ' + JSON.stringify(turns));
    // (the attic, its light on: the mouse at the left edge and at the right, the light the same: its beam's cut and
    // the whole picture the same)
    await page.evaluate(async () => { const f = window.__inspyxFilm, own = f._beamCut; window.__c0 = null; f._beamCut = function (bmp, pts) { window.__cut = JSON.stringify(pts); return own.apply(this, arguments); }; window.scrollTo(0, f.talkScroll(0.3)); f.settle(); await window.__t.steps(120, 1000 / 60); });
    const L = await look(0, 450), Rr = await look(1439, 450);
    res.attic = { cut: L.cut != null && L.cut === Rr.cut };
    if (!(L.cut != null && L.cut === Rr.cut)) bad.push('the attic\'s light moved with the mouse: ' + JSON.stringify(res.attic));
    await ctx.close();
    if (errs.length) bad.push(errs[0]);
  }
  for (const [name, init, more, tap] of [['touch', STEPPED, { hasTouch: true }, true], ['reduce', STEPPED, { reducedMotion: 'reduce' }], ['held', HELD, {}]]) {
    const { ctx, page, errs } = await opener(browser, url)(init, null, Object.assign({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false }, more));
    const look = await LOOK(page);
    await go(page, 'post');
    const a = await look(720, 450);
    if (tap) await page.touchscreen.tap(1439, 450);
    const b = await look(1439, 450);
    res[name] = { same: a.cam === b.cam && a.house === b.house && a.post === b.post, off: b.off };
    if (!(res[name].same && (!b.off || (!b.off[0] && !b.off[1])))) bad.push(name + ': the mouse moved the picture ' + JSON.stringify(res[name]));
    await ctx.close();
    if (errs.length) bad.push(errs[0]);
  }
  ok('depth under the mouse (1440 x 900): the mouse from the middle to the right edge shifts the near plane (the mailbox) more than the house and the house more than the far skyline, the house by 11.5 px; a still mouse adds no draw; the cards turn toward it by at most 3 degrees more; in the attic the beam\'s cut is the same with the mouse at either edge; with touch, with motion reduced and with the clock held it moves nothing (the camera and the planes stand)',
    bad.length === 0, JSON.stringify({ bad, res }).slice(0, 1600));
}

// The attic across a wide window: at the six wide sizes, the light's spot (where Spex's light lands on the roof) lies
// inside the free part beside the words once the light is on and the room's slopes pass outside both window edges
// (before the camera's zoom, which only enlarges it); at 1440 x 900 and 2560 x 1440 the window is dark
// before the light comes on and brighter after (the canvas's mean light), the canvas's left and right 5% are the
// room at three places once it is lit (not a flat fill: its light varies across the strip), and one even pass down
// through the attic fires the flash exactly once, and never with motion reduced.
async function wideAttic(browser, url, ok) {
  for (const [w, h] of [[960, 600], [1280, 600], [1440, 900], [1920, 1080], [2560, 1440], [1600, 1900]]) {
    const full = (w === 1440 && h === 900) || (w === 2560 && h === 1440);
    const { ctx, page, errs } = await wideOpen(browser, url, w, h, STEPPED);
    const r = await page.evaluate(async (full) => {
      const f = window.__inspyxFilm, { steps } = window.__t, F = f._frC;
      const go = async (u, n) => { window.scrollTo(0, f.talkScroll(u)); await steps(n, 1000 / 60); };
      const lum = (x0, x1) => {
        const cv = f._cv, d = cv.getContext('2d').getImageData(Math.round(x0 * cv.width), 0, Math.max(1, Math.round((x1 - x0) * cv.width)), cv.height).data;
        let s = 0, s2 = 0, n = 0;
        for (let i = 0; i < d.length; i += 4 * 37) { const v = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; s += v; s2 += v * v; n++; }
        const m = s / n; return { m: Math.round(m * 10) / 10, sd: Math.round(Math.sqrt(Math.max(0, s2 / n - m * m)) * 10) / 10 };
      };
      const out = { free: F.map(Math.round), spots: [], bad: [] };
      await go(0.06, 240);
      if (full) out.before = lum(0, 1);
      for (const u of [0.3, 0.45, 0.6]) {
        await go(u, 240);
        const p = f._atticSpot; out.spots.push(p ? p.map(Math.round) : null);
        if (!p || p[0] < F[0] || p[0] > F[2] || p[1] < F[1] || p[1] > F[3]) out.bad.push('spot at ' + u + ': ' + (p ? p.map(Math.round).join(',') : 'none'));
        // (the room's slopes, from its farthest ridge to its farthest eaves, pass outside both edges of the window from
        // its top to its bottom, under the camera's zoom: the room, not a flat fill, is what the window's edges show)
        {
          const R = f._atticRoomNow, H = window.innerHeight;
          if (!R || !R.reach) out.bad.push('no room at ' + u);
          else {
            const [A, Lf, Rf] = R.reach, xAt = (p, q, y) => p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]);
            const xs = [xAt(A, Lf, 0), xAt(A, Lf, H), xAt(A, Rf, 0), xAt(A, Rf, H)].map((v) => Math.round(v));
            (out.reach = out.reach || []).push(xs);
            if (!(xs[0] <= 0 && xs[1] <= 0 && xs[2] >= window.innerWidth && xs[3] >= window.innerWidth)) out.bad.push('the room stops short of the window\'s edges at ' + u + ': ' + xs.join(','));
          }
        }
        if (full) {
          const a = lum(0, 0.05), b = lum(0.95, 1);
          (out.edges = out.edges || []).push([a.sd, b.sd]);
          if (!(a.sd >= 2 && b.sd >= 2)) out.bad.push('edge at ' + u + ': ' + JSON.stringify([a, b]));
          if (u === 0.3) out.after = lum(0, 1);
        }
      }
      if (full && !(out.after.m >= out.before.m * 1.25 && out.before.m < 60)) out.bad.push('not dark before and bright after: ' + JSON.stringify([out.before, out.after]));
      return out;
    }, full);
    let fl = null;
    if (full) {
      const pass = async (reduce) => {
        const o = await (reduce ? opener(browser, url)(STEPPED, null, { viewport: { width: w, height: h }, isMobile: false, hasTouch: false, reducedMotion: 'reduce' }) : wideOpen(browser, url, w, h, STEPPED));
        const n = await o.page.evaluate(async () => {
          const f = window.__inspyxFilm, { steps } = window.__t, y0 = f.talkScroll(0), y1 = f.talkScroll(1);
          let y = y0, fl = 0, was = false;
          window.scrollTo(0, y); await steps(30, 1000 / 60);
          while (y < y1) { y = Math.min(y1, y + 250 / 60); window.scrollTo(0, y); await steps(1, 1000 / 60); const on = f._flashNow > 0; if (on && !was) fl++; was = on; }
          return fl;
        });
        await o.ctx.close();
        return n;
      };
      fl = { moving: await pass(false), reduced: await pass(true) };
    }
    ok('wide (' + w + ' x ' + h + '): the attic\'s light lands inside the free part beside the words' + (full ? '; the window is dark before the light and brighter after, the room reaches both edges of the window, and one pass down through the attic fires the flash once, never with motion reduced' : ''),
      r.bad.length === 0 && (!full || (fl.moving === 1 && fl.reduced === 0)) && errs.length === 0, JSON.stringify(Object.assign(r, { flashes: fl })));
    await ctx.close();
  }
}

// The film's own cards on a wide window (the page elements of _cards, each while its opacity is over 0.05), at every
// frame of an even sweep at 250 px a second and of a thumb's pass (250 px in half a second, then 1.5 s still), from
// the first screen to where the page's white sheet has risen half the window, at the six wide sizes: each card's box
// (as the engine draws it, its turn and perspective included) stays out of the words' column (its left edge 8 px or
// more right of the free part's left edge), out from under the header (its top 104 px or more down), and 8 px or more
// clear of the sound button's 44 px box, which stands fixed in the free part's top right corner.
async function wideCards(browser, url, ok) {
  for (const [w, h, how] of [[960, 600, 'sweep'], [960, 600, 'thumb'], [1280, 600, 'sweep'], [1280, 600, 'thumb'], [1440, 900, 'sweep'], [1440, 900, 'thumb'], [1920, 1080, 'sweep'], [1920, 1080, 'thumb'], [2560, 1440, 'sweep'], [2560, 1440, 'thumb'], [1600, 1900, 'sweep'], [1600, 1900, 'thumb']]) {
    {
      const { ctx, page, errs } = await wideOpen(browser, url, w, h, STEPPED);
      const r = await page.evaluate(async (how) => {
        const f = window.__inspyxFilm, { frame } = window.__t, F = 1000 / 60, H = window.innerHeight, C = f._cards.cards, L = f._frC[0] + 8;
        const sb = document.querySelector('[data-snd]').getBoundingClientRect();
        const end = document.querySelector('[data-sheet]').getBoundingClientRect().top + window.scrollY - H * 0.5;
        let y = 0, frames = 0, seen = 0, snd = 1e9, sndAt = '', left = 1e9, leftAt = '', top = 1e9, topAt = '';
        const look = () => {
          for (const k in C) {
            const el = C[k].el;
            if (!el.classList.contains('on') || !(parseFloat(getComputedStyle(el).opacity) > 0.05)) continue;
            const b = el.getBoundingClientRect(); if (!(b.width > 0)) continue;
            seen++;
            const at = k + ' at y ' + Math.round(y) + ': ' + [b.left, b.top, b.right, b.bottom].map(Math.round).join(',');
            const d = Math.hypot(Math.max(b.left - sb.right, sb.left - b.right, 0), Math.max(b.top - sb.bottom, sb.top - b.bottom, 0));
            if (d < snd) { snd = d; sndAt = at; }
            if (b.left - L < left) { left = b.left - L; leftAt = at; }
            if (b.top < top) { top = b.top; topAt = at; }
          }
        };
        const step = async (dy) => { y = Math.min(end, y + dy); window.scrollTo(0, y); window.__clk += F; await frame(); frames++; look(); };
        while (y < end) {
          if (how === 'sweep') await step(250 / 60);
          else { for (let i = 0; i < 30 && y < end; i++) await step(250 / 30); for (let i = 0; i < 90; i++) await step(0); }
        }
        const R = (v) => Math.round(v * 10) / 10;
        return { frames, seen, free: f._frC.map(Math.round), snd: R(snd), sndAt, left: R(left), leftAt, top: R(top), topAt };
      }, how);
      ok('wide (' + w + ' x ' + h + '), ' + (how === 'sweep' ? 'an even sweep at 250 px a second' : 'a thumb\'s pass (250 px in 0.5 s, rests of 1.5 s)') + ' from the first screen to the sheet: at every frame every card of the film stays out of the words\' column (8 px or more right of the free part\'s left edge), out from under the header (104 px or more down) and 8 px or more clear of the sound button',
        r.snd >= 8 && r.left >= -0.5 && r.top >= 103.5 && r.frames > 500 && r.seen > 100 && errs.length === 0, JSON.stringify(r));
      await ctx.close();
    }
  }
}

// Mia's cards over the cab (a part of the wide cards' own, `widecab`), at the call's three rests at the six wide
// sizes, the clock held: every card that stands over the cab's glass (across) has its foot (its box as drawn, the
// lean included) 4 px or more above the glass's top, its top 104 px or more down, and 8 px or more clear of the
// sound button.
async function wideCab(browser, url, ok) {
  const rows = [], bad = [];
  for (const [w, h] of WIDE_SIZES) {
    const { ctx, page, errs } = await wideOpen(browser, url, w, h);
    const r = await page.evaluate(async () => {
      const f = window.__inspyxFilm, C = f._cards.cards, out = [], sb = document.querySelector('[data-snd]').getBoundingClientRect();
      for (const i of [0, 1, 2]) {
        window.scrollTo(0, f.callMoment(i)); f.settle(); await f.rest(); f.settle();
        const G = f._G, gl = f._cabGlass.map((p) => f._pt(G.k, G.xF + p[0], G.yG + p[1])), gt = Math.min(...gl.map((p) => p[1])), gx = [Math.min(...gl.map((p) => p[0])), Math.max(...gl.map((p) => p[0]))];
        for (const k in C) {
          const el = C[k].el;
          if (!/^call\./.test(k) || !el.classList.contains('on') || !(parseFloat(getComputedStyle(el).opacity) > 0.05)) continue;
          const b = el.getBoundingClientRect(), over = b.right > gx[0] && b.left < gx[1];
          const d = Math.hypot(Math.max(b.left - sb.right, sb.left - b.right, 0), Math.max(b.top - sb.bottom, sb.top - b.bottom, 0));
          out.push({ rest: i, k, top: Math.round(b.top * 10) / 10, foot: Math.round(b.bottom * 10) / 10, glass: Math.round(gt * 10) / 10, over, snd: Math.round(d * 10) / 10 });
        }
      }
      return out;
    });
    await ctx.close();
    rows.push(w + 'x' + h + ' ' + r.map((q) => q.rest + ':' + q.k + ' ' + q.top + '-' + q.foot + (q.over ? ' glass ' + q.glass : '')).join(' '));
    for (const q of r) if ((q.over && q.foot > q.glass - 4) || q.top < 104 || q.snd < 8) bad.push(w + 'x' + h + ' rest ' + q.rest + ' ' + q.k + ': ' + JSON.stringify(q));
    if (!r.some((q) => q.rest === 0 && q.over)) bad.push(w + 'x' + h + ': no card over the cab at the first rest');
    if (errs.length) bad.push(w + 'x' + h + ': ' + errs[0]);
  }
  ok('wide: at the call\'s three rests at the six wide sizes, Mia\'s cards over the cab stand with their foot 4 px or more above the cab\'s glass, their top 104 px or more down and 8 px or more clear of the sound button',
    bad.length === 0, JSON.stringify({ bad, rows }).slice(0, 2400));
}

// The words over the picture: at the first screen, at noon (the office), in the attic and at dusk, at 1440 x 900 and
// 960 x 600, and at the first screen also at 1280 x 600, 1920 x 1080, 2560 x 1440 and 1600 x 1900, each line of the
// column's words (its box, on a screenshot taken with the words made transparent, so the picture and the glass under
// them stay) against its colour: at most the worst 5% of the box's pixels may fall under 4.5 to 1 (the headline 3 to
// 1). At the first screen nothing but the film's mist is under the words: no element of the page with a background,
// a shadow or a backdrop filter behind the headline.
async function wideContrast(browser, url, ok) {
  for (const [w, h] of [[1440, 900], [960, 600], [1280, 600], [1920, 1080], [2560, 1440], [1600, 1900]]) {
    const { ctx, page, errs } = await wideOpen(browser, url, w, h);
    const dec = await ctx.newPage();
    const out = [], low = [];
    const bare = await page.evaluate(() => { const h1 = document.querySelector('.hero-in h1'), r = h1.getBoundingClientRect(), hit = [];
      for (let e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); e && e !== document.body && e !== document.documentElement; e = e.parentElement) { if (e.tagName === 'CANVAS') continue; const cs = getComputedStyle(e); if ((cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || cs.backgroundImage !== 'none' || (cs.backdropFilter && cs.backdropFilter !== 'none') || (cs.webkitBackdropFilter && cs.webkitBackdropFilter !== 'none') || cs.boxShadow !== 'none') hit.push(e.tagName + '.' + e.className); }
      return hit; });
    if (bare.length) low.push('first: the headline stands on ' + bare.join(', '));
    for (const place of w === 1440 || w === 960 ? ['first', 'noon', 'attic', 'dusk'] : ['first']) {
      const lines = await page.evaluate(async (place) => {
        const f = window.__inspyxFilm, y = { first: 0, noon: f.deskMoment(1), attic: f.talkScroll(0.352), dusk: Math.round(f._scn.find((x) => x.n === 4).top - f._V + 900) }[place];
        window.scrollTo(0, y); f.settle(); await f.rest();
        // (the cards' words change colour with the light over 0.28 s: read them once they have)
        await new Promise((r) => setTimeout(r, 600));
        const H = window.innerHeight, sel = place === 'first' ? '.hero-in .eyebrow, .hero-in h1, .hero-in .sub, .hero-in .promise, .hero .hint' : '[data-card] .tag, [data-card] .kicker, [data-card] h2, [data-card] .say';
        const L = [];
        for (const el of document.querySelectorAll(sel)) {
          const card = el.closest('[data-card]');
          if (card && parseFloat(getComputedStyle(card).opacity) < 0.99) continue;
          const b0 = el.getBoundingClientRect(); if (b0.bottom < 0 || b0.top > H || b0.height === 0) continue;
          const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let n = tw.nextNode(); n; n = tw.nextNode()) {
            if (!n.textContent.trim()) continue;
            const rg = document.createRange(); rg.selectNodeContents(n);
            const col = getComputedStyle(n.parentElement).color;
            for (const b of rg.getClientRects()) if (b.width > 2 && b.top >= 0 && b.bottom <= H) L.push({ what: el.tagName === 'H1' ? 'h1' : el.className || el.tagName, col, x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) });
          }
        }
        const st = document.createElement('style'); st.id = '__words'; st.textContent = '.hero-in *, .hero .hint, [data-card] *{color:transparent !important; text-shadow:none !important; transition:none !important} .hero .hint svg{visibility:hidden}'; document.head.appendChild(st);
        return L;
      }, place);
      await page.waitForTimeout(100);
      const shot = (await page.screenshot()).toString('base64');
      await page.evaluate(() => document.getElementById('__words').remove());
      const res = await dec.evaluate(async ([s, lines]) => {
        const img = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const lum = (p) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(p[0]) + 0.7152 * f(p[1]) + 0.0722 * f(p[2]); };
        return lines.map((l) => {
          const m = l.col.match(/[\d.]+/g).map(Number), a = m.length > 3 ? m[3] : 1, d = g.getImageData(l.x, l.y, Math.max(1, l.w), Math.max(1, l.h)).data, cs = [];
          for (let i = 0; i < d.length; i += 4) { const bg = [d[i], d[i + 1], d[i + 2]], fg = [0, 1, 2].map((j) => m[j] * a + bg[j] * (1 - a)); const A = lum(fg), B = lum(bg); cs.push((Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05)); }
          cs.sort((p, q) => p - q);
          return Object.assign(l, { p5: Math.round(cs[Math.floor(cs.length * 0.05)] * 100) / 100 });
        });
      }, [shot, lines]);
      for (const l of res) { const need = l.what === 'h1' ? 3 : 4.5; if (!(l.p5 >= need)) low.push(place + ' ' + l.what + ' at ' + l.x + ',' + l.y + ': ' + l.p5); }
      const worst = res.reduce((m, l) => Math.min(m, l.p5), 99);
      out.push(place + ' ' + res.length + ' lines, worst ' + worst);
      if (!res.length) low.push(place + ': no line measured');
    }
    ok('wide (' + w + ' x ' + h + '): every line of the column\'s words stands out from the picture under it, ' + (w === 1440 || w === 960 ? 'at the first screen, at noon, in the attic and at dusk' : 'at the first screen') + ' (4.5 to 1, the headline 3 to 1, the worst 5% of each line\'s box aside); at the first screen on the film\'s mist alone', low.length === 0 && errs.length === 0, out.join('; ') + (low.length ? ' | short: ' + low.slice(0, 8).join('; ') : ''));
    await ctx.close();
  }
}

module.exports = film;
module.exports.evening = evening;
module.exports.pages = reportPages;
module.exports.readorder = readOrder;
module.exports.attic = atticStage;
module.exports.acts = inspectorActs;
module.exports.pace = photoPace;
module.exports.flypast = flyPast;
module.exports.marks = cameraMarks;
module.exports.wayin = wayIn;
module.exports.clock = clockStill;
module.exports.cards = conversations;
module.exports.lid = lidColour;
module.exports.pagecards = pageCards;
module.exports.wayout = wayOut;
module.exports.call = callScene;
module.exports.callstage = callStage;
module.exports.callstills = callStills;
module.exports.callpace = callPace;
module.exports.callwait = callWait;
module.exports.callheard = callHeard;
module.exports.callearly = callEarly;
module.exports.camera = cameraPath;
module.exports.cameraboth = cameraBoth;
module.exports.camerawait = cameraWait;
module.exports.phone = phoneObject;
module.exports.capsule = capsuleLeaves;
module.exports.ride = jobRide;
module.exports.ridepace = ridePace;
module.exports.order = jobOrder;
module.exports.tablet = tablet;
module.exports.calout = calOut;
module.exports.sun = sunShadow;
module.exports.desk = deskScene;
module.exports.deskstage = deskStage;
module.exports.deskstills = deskStills;
module.exports.deskpace = deskPace;
module.exports.desksweep = deskSweep;
module.exports.deskearly = deskEarly;
module.exports.desktight = deskTight;
module.exports.flick = flickPast;
module.exports.desksmall = deskSmall;
module.exports.depth = depthPlanes;
module.exports.morning = morningOpening;
module.exports.inspector = inspectorRig;
module.exports.upright = upright;
module.exports.dooract = doorAct;
module.exports.short = shortPhones;
module.exports.downact = downAct;
module.exports.downwide = downWide;
module.exports.stageMarks = stageMarks;
module.exports.voice = voiceScene;
module.exports.wide = async (b, u, ok) => { await wideOnce(b, u, ok); await wideFree(b, u, ok); await wideContrast(b, u, ok); await wideMist(b, u, ok); await wideMistHouse(b, u, ok); await wideMistSoft(b, u, ok); await wideSky(b, u, ok); await wideStreet(b, u, ok); await wideTrees(b, u, ok); await wideStill(b, u, ok); await wideCards(b, u, ok); await wideCab(b, u, ok); await wideAttic(b, u, ok); await wideObjects(b, u, ok); };
module.exports.widecontrast = wideContrast;
module.exports.widemist = wideMist;
module.exports.widesky = wideSky;
module.exports.widestreet = wideStreet;
module.exports.widestill = wideStill;
module.exports.widemisthouse = wideMistHouse;
module.exports.widemistsoft = wideMistSoft;
module.exports.widelower = wideLower;
module.exports.widegrain = wideGrain;
module.exports.widegrainat = wideGrainAt;
module.exports.widetrees = wideTrees;
module.exports.widefree = wideFree;
module.exports.widecards = wideCards;
module.exports.widecab = wideCab;
module.exports.wideattic = wideAttic;
module.exports.wideobjects = wideObjects;
module.exports.wideonce = wideOnce;
module.exports.glide = wheelGlide;
module.exports.glidejump = glideJump;
module.exports.shotpin = shotPin;
module.exports.scrollthrough = scrollThrough;
module.exports.stillmouse = stillMouse;
module.exports.cardwords = cardWords;
module.exports.houseroof = houseRoof;
module.exports.pointer = pointerDepth;
module.exports.budgetstore = budgetStore;
module.exports.budgetrest = budgetRest;
module.exports.budgetorder = budgetOrder;
module.exports.budgetphone = budgetPhone;
module.exports.budgetheld = budgetHeld;
module.exports.budgetturn = budgetTurn;
module.exports.street = async (b, u, ok) => { await cameraPath(b, u, ok); await cameraBoth(b, u, ok); await cameraWait(b, u, ok); };

if (require.main === module) {
  const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
  const url = process.env.URL || 'http://localhost:4173/';
  let failed = 0;
  const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
  (async () => {
    const browser = await engine.launch();
    console.log('browser: ' + engine.name() + ' ' + browser.version());
    await film(browser, url, ok);
    await browser.close();
    console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall the film\'s checks passed');
    process.exit(failed ? 1 : 0);
  })().catch((e) => { console.error(e); process.exit(1); });
}

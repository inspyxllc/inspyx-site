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
const opener = (browser, url) => async (init, arg, more, q) => {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }, more || {}));
  await ctx.addInitScript(HELPERS);
  if (init) await ctx.addInitScript(init, arg);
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
    const places = [['call, a question with its answer', 'call', 0.47, 0], ['requests, two jobs booked', 'desk', 0.42, 0], ['talk, his words with the answer', 'talk', 0.2, 0],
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
    await b.page.waitForTimeout(200);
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
    // where each scene's chosen card comes in: Mia's first answer, Spex Business's first reply (the attic's moments
    // have checks of their own, below)
    const BEAT = { call: 3, desk: 1 }, BEATS = { call: [0.03, 0.13, 0.25, 0.39, 0.54, 0.68, 0.83], desk: [0.04, 0.19, 0.33, 0.50, 0.65, 0.79] };

    // a small step over a card's line, then the finger stops: the card lands by itself, nothing is part-way after
    // 600 ms, and nothing new comes in the next 2.4 s
    const a = await open(STEPPED);
    await a.page.evaluate(CHIPS);
    const land = await a.page.evaluate(async ([BEAT, BEATS, part, lists]) => {
      part = eval(part); lists = eval(lists);
      const f = window.__inspyxFilm, { frame, steps } = window.__t, out = {};
      for (const k of Object.keys(BEAT)) {
        const at = BEATS[k][BEAT[k]] + 0.008;
        window.scrollTo(0, f[k + 'Scroll'](at - 0.004)); await frame(); f.settle(); await steps(4, 1000 / 60);
        const n0 = window.__chips.length;
        window.scrollTo(0, f[k + 'Scroll'](at + 0.004)); await steps(2, 1000 / 60);
        const first = { n: window.__chips.length, part: part(window.__chips), lists: lists() };
        // (the card that comes in, and where it is in its first frame: it starts at its own place, wherever it was before)
        const come = window.__chips.findIndex((c) => c[2] < 0.97), y0 = come < 0 ? null : window.__chips[come][0];
        await steps(34, 1000 / 60);
        // (which cards, and how much of each shows: the camera's slow sway may move them by a px meanwhile)
        const cards = () => JSON.stringify(window.__chips.map((c) => c.slice(1)));
        const at600 = cards(), l600 = lists(), r = { n0, first, part600: part(window.__chips), n600: window.__chips.length, moving600: !!f._moving,
          slid: come < 0 || !window.__chips[come] ? null : Math.abs(window.__chips[come][0] - y0) };
        await steps(144, 1000 / 60);
        r.same3s = cards() === at600 && lists() === l600;
        // what the checks read names the card from the first frame on: it is what the moment ends on
        r.listsAtOnce = first.lists === l600; delete first.lists;
        out[k] = r;
      }
      return out;
    }, [BEAT, BEATS, part.toString(), lists.toString()]);
    const landed = Object.values(land).every((r) => r.first.part >= 1 && r.first.n === r.n0 + 1 && r.part600 === 0 && r.n600 === r.n0 + 1 && !r.moving600 && r.same3s && r.listsAtOnce && r.slid != null && r.slid <= 2);
    ok('in Mia\'s and Spex Business\'s conversations a card that the scroll just reached lands by itself, in its own place from its first frame; stopped there, nothing is part-way after 600 ms and nothing new comes in the next seconds; what the checks read names it at once', landed && a.errs.length === 0, JSON.stringify(land));

    // a flick across each whole conversation in a quarter of a second: a short cascade, never a pile of half-arrived
    // cards, and it ends on the very cards of that place reached in one jump
    const flick = await a.page.evaluate(async ([part, lists]) => {
      part = eval(part); lists = eval(lists);
      const f = window.__inspyxFilm, { frame, steps } = window.__t, out = {};
      for (const k of ['call', 'desk']) {
        const y0 = f[k + 'Scroll'](-0.03), y1 = f[k + 'Scroll'](1.03), n = 15;
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle(); await steps(4, 1000 / 60);
        let most = 0;
        for (let i = 1; i <= n; i++) { window.scrollTo(0, y0 + (y1 - y0) * i / n); await steps(1, 1000 / 60); most = Math.max(most, part(window.__chips)); }
        await steps(72, 1000 / 60, () => { most = Math.max(most, part(window.__chips)); });
        const end = JSON.stringify(window.__chips), le = lists(), moving = !!f._moving;
        window.scrollTo(0, 0); await frame(); window.scrollTo(0, y1); await frame();
        out[k] = { most, moving, same: end === JSON.stringify(window.__chips) && le === lists(), cards: window.__chips.length };
      }
      return out;
    }, [part.toString(), lists.toString()]);
    ok('a flick across Mia\'s and Spex Business\'s conversations in a quarter of a second gives a short cascade, never more than two cards part-way at once, and ends on the cards of that place reached in one jump', Object.values(flick).every((r) => r.most <= 2 && !r.moving && r.same && r.cards >= 2) && a.errs.length === 0, JSON.stringify(flick));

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

  // ---- no flash while the page flies past (a link's glide down the page)
  {
    // each speed in a page of its own: the flash rests a while after it has gone off, and that rest must not hide
    // a flash the fast run would set off. At two screens a second the scroll stops at the photo's moment (the third)
    // and it plays out; at eight the page flies on through the whole attic and past its put-away.
    const errs = [];
    const fly = async (screens, past) => { const { ctx, page, errs: e } = await open(STEPPED); const r = await page.evaluate(async ([screens, past]) => {
      const f = window.__inspyxFilm, { frame, steps } = window.__t, per = screens * window.innerHeight / 60;
      let y = f.talkScroll(0) - 600, top = 0;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y); await frame(); f.settle(); await steps(30, 1000 / 60);
      const to = past ? f.talkScroll(1) + 900 : f.talkScroll(0.45);
      while (y < to) { y = Math.min(to, y + per); window.scrollTo(0, y); await steps(1, 1000 / 60); top = Math.max(top, f._flashNow || 0); }
      await steps(240, 1000 / 60, () => { top = Math.max(top, f._flashNow || 0); });
      return { top: Math.round(top * 100) / 100, T: Math.round(f._lastT * 100) / 100, live: f._talkLive.join(' | ') };
    }, [screens, past]); errs.push(...e); await ctx.close(); return r; };
    // the phone's rings in Mia's and Spex Business's scenes are one-off moments of the same kind, started as the scroll
    // crosses a line with no moment of their own that a flick would skip: which of them have gone off
    const ONCE = () => { const S = window.__inspyxFilm._shots || {}; return Object.keys(S).filter((k) => /^(call|desk)\.ring\d$/.test(k) && S[k].t0 > 0).sort().join(','); };
    const rings = async (screens) => { const { ctx, page, errs: e } = await open(STEPPED); await page.evaluate('window.ONCE = ' + ONCE.toString()); const r = await page.evaluate(async (screens) => {
      const f = window.__inspyxFilm, { frame, steps } = window.__t, per = screens * window.innerHeight / 60;
      let y = f.callScroll(0) - 600;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y); await frame(); f.settle(); await steps(30, 1000 / 60);
      const to = f.deskScroll(1) + 200;
      while (y < to) { y = Math.min(to, y + per); window.scrollTo(0, y); await steps(1, 1000 / 60); }
      await steps(60, 1000 / 60);
      return window.ONCE();
    }, screens); errs.push(...e); await ctx.close(); return r; };
    const slow = await fly(2, false), fast = await fly(8, true), ringSlow = await rings(2), ringFast = await rings(8);
    ok('the flash goes off when the attic is scrolled through at two screens a second and the scroll stops at the photo\'s moment, and not when the page flies through the whole attic at eight; the slow pass ends on the photo taken (not yet filed), the fast one with the cards put away; the phone\'s rings in the two scenes before go off at two screens a second and not at eight', slow.top > 0.9 && fast.top === 0 && /Got it/.test(slow.live) && !/Filed/.test(slow.live) && /call\.ring/.test(ringSlow) && /desk\.ring/.test(ringSlow) && ringFast === '' && fast.live === '' && fast.T > 4.45 && errs.length === 0, JSON.stringify({ slow, fast, ringSlow, ringFast }));
  }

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

    // The "Try Spex now" stylesheet arriving 400 ms late moves the promise line about 60 px down, and the street
    // with it: it must follow within a few frames and glide there, never hop (one frame of 15 px without this).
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
    await page.route('**/assets/try/try.css', (route) => setTimeout(() => route.continue(), 400));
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
      // the whole film in steps of half a screen, with the ring, the light's strike and the flash posed on the way
      const walk = async () => {
        const vh = window.innerHeight, frames = [];
        for (let y = 0; y <= f._end; y += vh / 2) { window.scrollTo(0, y); await frame(); frames.push([f._fc, f._lastT]); }
        for (const [seq, u, pose] of [['call', 0.08, null], ['talk', 0.52, { strike: 0.08 }], ['talk', 0.755, { flash: 0.05 }]]) {
          window.__inspyxClock.pose = pose; window.scrollTo(0, 0); await frame(); window.scrollTo(0, f[seq + 'Scroll'](u)); await frame(); frames.push([f._fc, f._lastT]);
        }
        window.__inspyxClock.pose = null;
        return frames;
      };
      const first = await walk(), made = n.made; n.made = 0;
      await walk();
      const attic = first.filter(([, T]) => T > 3.6 && T < 4.3), street = first.filter(([, T]) => T < 3.3 || T > 4.6);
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
      return { steps, at2: W[2].at, at3: W[3].at, say2: f._talkPlan()[1].cards[0].say };
    }, tools.toString());
    // frame i (1/60 s each) is the first to show a word due at time t if t <= i/60 and t > (i - 1)/60 (+1 frame: the moment starts at the frame before)
    const whole = (k) => sp.steps[k].every(([, d]) => d === 1) && sp.steps[k].length === sp['at' + k].length;
    const onTime = sp.steps[2].every(([i], j) => Math.abs((i - 1) / 60 - (sp.say2 + sp.at2[j])) <= 1 / 60 + 1e-9);
    const gapOk = sp.steps[3].length && sp.steps[2].length && (sp.steps[3][0][0] - sp.steps[2][sp.steps[2].length - 1][0]) / 60 >= 0.4 - 1e-9;
    const paced = sp.at2[1] - sp.at2[0] >= 0.15 + 0.12 - 1e-9 && sp.at2[2] - sp.at2[1] >= 0.15 - 1e-9 && sp.at2[2] - sp.at2[1] < 0.2;
    ok('in the attic speech reads in silence: his words appear one whole word at a time when their table says (about 150 ms a word, longer after a comma), and Spex answers no sooner than 0.4 s after his last word, one word at a time too', whole(2) && whole(3) && onTime && gapOk && paced && a.errs.length === 0, JSON.stringify(sp));
    // a flick across the whole attic in a quarter of a second: only the last moment plays in full; never more than two
    // cards arriving at once, the flash at most once, and it ends on the last rest, the picture of that place reached
    // in one jump
    const fl = await a.page.evaluate(async (tools) => {
      const f = window.__inspyxFilm, { frame } = window.__t, T = eval(tools)(), seen = { flashes: 0 };
      const y0 = f.talkScroll(-0.03), y1 = f.talkScroll(1.03), n = 15;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle(); await T.run(90, seen);
      seen.flashes = 0;
      let most = 0;
      for (let i = 1; i <= n; i++) { window.scrollTo(0, y0 + (y1 - y0) * i / n); await T.run(1, seen); most = Math.max(most, T.arriving()); }
      for (let i = 0; i < 360; i++) { await T.run(1, seen); most = Math.max(most, T.arriving()); }
      const end = T.cards(), le = f._talkLive.join(' | '), moving = !!f._moving;
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y1); await frame();
      return { most, flashes: seen.flashes, moving, same: end === T.cards() && le === f._talkLive.join(' | '), live: le };
    }, tools.toString());
    ok('a flick across the attic in a quarter of a second plays only its last moment in full: never more than two cards arriving at once, the flash at most once, and it ends on the last rest, the very picture of that place reached in one jump', fl.most <= 2 && fl.flashes <= 1 && !fl.moving && fl.same && /water stain at the vent pipe.*Filed/.test(fl.live) && a.errs.length === 0, JSON.stringify(fl));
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
      const y1 = f.talkScroll(0.025);
      window.scrollTo(0, y1 - 1400); await frame(); f.settle(); await steps(3, 1000 / 60);
      // the eye, frame by frame from the first frame of the attic (each frame 1/60 s)
      const eyes = [], y0 = y1 - 1400;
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
          const want = !f._isOff && !!f._cutNow && (f._cutNow.scene === 'attic' || under) && !f._isWide, has = html.classList.contains('film-night');
          if (want) out.attic++;
          if (has) out.on++;
          if (want !== has && out.wrong.length < 4) out.wrong.push(dir + ' ' + Math.round(y));
        };
        for (let i = 0; i <= n; i++) { const y = end * i / n; window.scrollTo(0, y); await steps(2, 1000 / 60); look(y, 'down'); }
        out.down = out.on;
        for (let i = n; i >= 0; i--) { const y = end * i / n; window.scrollTo(0, y); await steps(2, 1000 / 60); look(y, 'up'); }
        out.up = out.on - out.down;
        return out;
      });
      await ctx.close();
      return Object.assign(r, { errs: errs.length });
    };
    const phone = await walk(), wide = await walk({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
    ok('the page\'s glass is night glass only while the film draws the attic alone, or the attic seen through the vent lies under the whole page\'s card (on a phone, both ways down the page), and never in the wide layout', phone.wrong.length === 0 && phone.down > 5 && phone.up > 5 && wide.on === 0 && wide.wrong.length === 0 && phone.errs === 0 && wide.errs === 0, JSON.stringify({ phone, wide }));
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
  await wayIn(browser, url, ok);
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
  // with no flash and no flight. A flick across the scene shows no flight and no flash and ends filed, white and
  // captioned. With motion off each still is finished.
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
      // a flick across the whole scene: no print in flight at any frame, no flash, and the card ends with its picture
      const y0 = f.talkScroll(-0.03);
      window.scrollTo(0, 0); await frame(); window.scrollTo(0, y0); await frame(); f.settle(); await run(60);
      shows = 0; flashes = 0;
      // (passed on the way, the print may begin to come in at its place; it is never in flight and never more than half there)
      const seenF = () => { const q = photo(); if (q && (q.op > 0.5 || f._photoNow.phase === 'lift' || f._photoNow.phase === 'fly')) shows++; if (f._flashNow > 0) flashes++; };
      for (let i = 1; i <= 12; i++) { window.scrollTo(0, y0 + (f.talkScroll(0.9) - y0) * i / 12); await run(1, seenF); }
      await run(Math.round((end + 0.6) * 60), seenF);
      const ff = filed();
      out.flick = Object.assign(now(), { shows, flashes, thumb: ff ? ff.thumb : null, badge: ff ? ff.badge : null });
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
    ok('a flick across the attic shows the photo in no flight and no flash, and lands on the "filed" card with its picture and check, the circle white and the caption on', r.flick.shows === 0 && r.flick.flashes === 0 && r.flick.thumb === 1 && r.flick.badge === 1 && r.flick.phase === 'in' && r.flick.mark === 'white' && r.flick.caption && a.errs.length === 0, JSON.stringify(r.flick));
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
        const v = f._ventNow, A = g.getImageData(0, 0, cv.width, cv.height).data;
        const own = f._shotD; f._shotD = function () {}; f.settle(); await steps(2, 16); f._shotD = own;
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
      for (const e of [300, 450]) { const down = await at(-100, e), up = await at(E1 + 150, e); out.push({ e, same: down === up, house: !!f._ventNow && !f._ventNow.close }); }
      return out;
    });
    await h.ctx.close();
    ok('the way in is driven by the scroll alone: scrolled back up, two places of the dive show the very pictures they showed on the way down, and with the clock held so do two places where the house is seen',
      r.same.length === 2 && r.same.every(Boolean) && held.length === 2 && held.every((x) => x.same && x.house) && a.errs.length === 0 && h.errs.length === 0, JSON.stringify({ running: r.same, held }));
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

module.exports = film;
module.exports.attic = atticStage;
module.exports.marks = cameraMarks;
module.exports.wayin = wayIn;
module.exports.clock = clockStill;
module.exports.cards = conversations;
module.exports.lid = lidColour;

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

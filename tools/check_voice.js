// Self-checks for the film's voices (the recordings of its spoken lines, heard only once the visitor asks for sound).
// They are part of tools/check_film.js (its part `voice`), so tools/check_home.js runs them with all the rest.
// Sound is switched on as the next stage's button will do it: from inside a real tap (a button these checks put on
// the page for the purpose), so the browser's rule that sound starts from a tap is met. The film's clock is the
// browser's own here (a voice runs on real time), so these checks measure real time; the round runs a failed one
// again alone before believing it.
//   node tools/check_voice.js        (URL and BROWSER as in check_home.js)
const playwright = require('playwright');

const PAGE = (browser, url) => async (prep) => {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true, isMobile: browser.browserType().name() !== 'firefox' });
  // count every sound system the page makes, and every request for the voices
  await ctx.addInitScript(() => {
    window.__acMade = 0;
    for (const k of ['AudioContext', 'webkitAudioContext']) {
      const C = window[k];
      if (!C) continue;
      window[k] = class extends C { constructor(...a) { super(...a); window.__acMade++; } };
    }
  });
  const asked = [];
  ctx.on('request', (r) => { if (/\/assets\/voice\//.test(r.url())) asked.push(r.url().split('/').pop()); });
  if (prep) await prep(ctx);
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(url, { waitUntil: 'load' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
  await page.waitForTimeout(600);
  // the visitor's tap: a button of the check's own, whose click switches the sound on
  await page.evaluate(() => {
    const b = document.createElement('button');
    b.id = '__vtap'; b.textContent = 'sound';
    b.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;width:44px;height:44px;opacity:0.01';
    b.onclick = () => { window.__vOn = window.__inspyxFilm.sound(!window.__inspyxFilm._vo || !window.__inspyxFilm._vo.on); };
    document.body.appendChild(b);
  });
  return { ctx, page, errs, asked, tap: () => page.click('#__vtap') };
};

// In the page: helpers to walk it as a visitor does, and a recorder of every frame the film draws
const WALKER = () => {
  const f = window.__inspyxFilm, wait = (ms) => new Promise((k) => setTimeout(k, ms));
  const s3 = () => { const a = f._scn.find((x) => x.n === 3), sp = f._seqSpan(3, f._V, a.h); return (u) => Math.round(a.top - f._V + sp[0] + u * (sp[1] - sp[0])); };
  window.__w = {
    wait,
    // the places a reader stops: the call's three moments and its put-away; the attic's five moments, 0.012 of its
    // scene past each mark, and its put-away
    call: () => [0, 1, 2, 3].map((k) => f.callMoment(k)),
    talk: () => { const at = s3(); return [0.032, 0.192, 0.352, 0.587, 0.822].map(at).concat([at(1) + 260]); },
    office: () => [0, 1, 2].map((k) => f.deskMoment(k)),
    // scroll to y in steps of `px` px, one a frame
    go: async (y, px) => { let y0 = window.scrollY; const n = Math.max(1, Math.ceil(Math.abs(y - y0) / (px || 40))); for (let i = 1; i <= n; i++) { window.scrollTo(0, Math.round(y0 + (y - y0) * i / n)); await new Promise((k) => requestAnimationFrame(k)); } },
    // a thumb: drags of `px` px over `ms` ms, then `rest` ms still, from y0 to y1
    thumb: async (y0, y1, px, ms, rest) => { for (let y = y0; y < y1; y += px) { const n = Math.max(1, Math.round(ms / 16.7)); for (let i = 1; i <= n; i++) { window.scrollTo(0, Math.round(y + px * i / n)); await new Promise((k) => requestAnimationFrame(k)); } await wait(rest); } },
    // every frame from now on: the film's time, the cards' words, the light, the booking, the line sounding with the
    // voice's own clock, and a line that waits
    rec: () => {
      const R = window.__rec = [];
      const step = () => {
        const V = f._vo, pl = V && V.pl, c = V && V.now;
        R.push({ t: (f._now || 0) / 1000, call: f._callNow ? f._callNow.said.slice() : null, booked: !!(f._callNow && f._callNow.booked), talk: f._talkNow ? f._talkNow.said.slice() : null, lit: !!f._litWas,
          v: c && pl && pl.busy() ? { id: c.id, k: pl.clock(c.id), sc: c.sc, i: c.i, fate: c.fate } : null, busy: !!(pl && pl.busy()), due: V ? V.due : null, y: window.scrollY });
        if (window.__rec === R) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    stop: () => { const R = window.__rec; window.__rec = null; return R; },
    log: () => (f._vo ? f._vo.log.map((e) => Object.assign({}, e)) : []),
    lines: () => { const pl = f._vo && f._vo.pl; const out = {}; if (pl) for (const id in pl.lines) out[id] = { len: pl.lines[id].len, end: pl.lines[id].end, words: pl.lines[id].words, loud: pl.lines[id].loud }; return out; },
    latency: () => { const ac = f._vo && f._vo.ac; return ac ? ac.outputLatency || ac.baseLatency || 0 : 0; },
  };
};

// The frame (film time) in which a card first shows a word, for each line, from the recorded frames: the call's
// cards are [pill, line 0, line 1, line 2, line 3, booked]; the attic's are its lines 0 to 5, then one card for lines
// 6, 7 and 8 in turn.
function firstWords(rec, sc) {
  const out = {}, seen = {};
  let ask = 6;
  for (let j = 1; j < rec.length; j++) {
    // (a scene the film has only just started to draw counts as showing nothing the frame before)
    const a = rec[j - 1][sc] || [], b = rec[j][sc];
    if (!b) continue;
    for (let x = 0; x < b.length; x++) {
      const was = typeof a[x] === 'number' ? a[x] : a[x] === 'all' ? 99 : 0, now = typeof b[x] === 'number' ? b[x] : 0;
      if (!(now >= 1 && was < 1)) continue;
      const i = sc === 'call' ? x - 1 : x < 6 ? x : ask++;
      if (i >= 0 && !seen[i]) { seen[i] = true; out[sc + i] = rec[j].t; }
    }
  }
  return out;
}

// One at a time, in order, each once: from the log (a line starts no sooner than the one before is silent).
function inOrder(log, ids) {
  const said = log.map((e) => e.line);
  let one = true;
  for (let j = 1; j < log.length; j++) if (log[j - 1].ended == null || log[j].start < log[j - 1].ended - 0.002) one = false;
  return { all: JSON.stringify(said) === JSON.stringify(ids), one };
}

// Words never ahead of the voice by more than one word.
function ahead(rec, lines, table) {
  let worst = 0;
  for (const r of rec) {
    if (!r.v || r.v.fate || !r[r.v.sc]) continue;
    const L = lines[r.v.id];
    if (!L) continue;
    let x = r.v.sc === 'call' ? r.v.i + 1 : r.v.i < 6 ? r.v.i : 6;
    const s = r[r.v.sc][x];
    if (typeof s !== 'number') continue;
    const heard = L.words.filter((w) => w[0] <= r.v.k).length;
    worst = Math.max(worst, s - heard);
  }
  return worst;
}

// (1) Before the visitor asks for sound: over a whole scroll of the page, top to bottom, at a reader's pace through
// the two scenes that speak, nothing under /assets/voice/ is asked for, no sound system is made, and the film keeps no
// voice state at all.
async function voiceSilent(browser, url, ok) {
  const { ctx, page, errs, asked } = await PAGE(browser, url)();
  await page.evaluate(WALKER);
  const r = await page.evaluate(async () => {
    const w = window.__w, f = window.__inspyxFilm;
    for (const y of w.call().concat(w.office(), w.talk())) { await w.go(y, 30); await w.wait(700); }
    await w.go(document.documentElement.scrollHeight, 120);
    await w.wait(500);
    return { made: window.__acMade, vo: f._vo === undefined, bottom: window.scrollY };
  });
  await ctx.close();
  ok('the voices before the visitor asks for sound: over a whole scroll of the page, at a reader\'s pace through the call, the office and the attic, nothing under /assets/voice/ is asked for, no sound system is made and the film keeps no voice state (393x852)',
    r.made === 0 && r.vo && asked.length === 0 && errs.length === 0, JSON.stringify({ r, asked, errs: errs.slice(0, 2) }));
}

// (2) Sound on in each scene, at a visitor's stops (each moment's place, rested on until it is over): every line of
// the scene is started once, in order, never two at once; each starts within 50 ms of the frame in which its card
// shows its first word; the words on a card are never ahead of the voice by more than one word; a voiced answer starts
// 0.3 s after its question's last sound (0.25 to 0.4); the things the words cause happen on the word, as heard: the
// calendar chip on "booked", the light on "light on" (within 60 ms); and walking on through the office, no line starts
// there.
async function voiceScenes(browser, url, ok) {
  const P = PAGE(browser, url);
  for (const sc of ['call', 'talk']) {
    const { ctx, page, errs, asked } = await P();
    await page.evaluate(WALKER);
    const stops = await page.evaluate((s) => window.__w[s](), sc);
    await page.evaluate(async (y) => { await window.__w.go(y, 40); await window.__w.wait(600); }, stops[0] - 400);
    await page.click('#__vtap');
    const r = await page.evaluate(async ({ stops, sc }) => {
      const w = window.__w;
      w.rec();
      const rests = sc === 'call' ? [3.5, 8, 6.5] : [4.5, 9, 4, 9, 9.5];
      for (let k = 0; k < rests.length; k++) { await w.go(stops[k], 30); await w.wait(rests[k] * 1000); }
      // on into the office (from the call) or out of the attic, resting there
      let after = null;
      if (sc === 'call') { const o = w.office(); await w.go(stops[3], 30); after = (window.__inspyxFilm._now || 0) / 1000; for (const y of o) { await w.go(y, 30); await w.wait(1500); } }
      return { rec: w.stop(), log: w.log(), lines: w.lines(), lat: w.latency(), after, on: window.__vOn };
    }, { stops, sc });
    await ctx.close();
    const ids = sc === 'call' ? ['call0', 'call1', 'call2', 'call3'] : ['talk0', 'talk1', 'talk2', 'talk3', 'talk4', 'talk5', 'talk6', 'talk7', 'talk8'];
    const order = inOrder(r.log, ids), fw = firstWords(r.rec, sc);
    const late = r.log.map((e) => [e.line, fw[e.line] == null ? null : Math.round((fw[e.line] - e.start) * 1000)]);
    const worst = ahead(r.rec, r.lines);
    const L = (id) => r.log.find((e) => e.line === id) || {};
    const gaps = (sc === 'call' ? [['call0', 'call1'], ['call2', 'call3']] : [['talk2', 'talk3']]).map(([q, a]) => Math.round((L(a).start - L(q).ended) * 1000) / 1000);
    // the event's frame against the word as heard (the line's start, the output delay, the word's own time)
    const ev = (key, id, word) => { const f = r.rec.find((x) => x[key]); const e = L(id); return f && e.start != null ? Math.round((f.t - (e.start + r.lat + r.lines[id].words[word][0])) * 1000) : null; };
    const evd = sc === 'call' ? ev('booked', 'call3', 2) : ev('lit', 'talk3', 3);
    const inOffice = sc === 'call' ? r.log.filter((e) => e.start >= r.after).length : 0;
    // (the answer that follows a question at rest; on the call's first moment and the attic's photo his question has
    // a picture between it and the answer, so the gap is longer there by design)
    ok('the voices with sound on, ' + (sc === 'call' ? 'the call' : 'the attic') + ', at a visitor\'s stops: every line of the scene starts once, in order, never two at once; each within 50 ms of the frame its card shows its first word; the card\'s words never more than one ahead of the voice; an answer 0.25 to 0.4 s after its question\'s last sound' + (sc === 'call' ? '; the calendar chip lands on "booked" (within 60 ms of the word as heard); and walking on through the office no line starts' : '; the light comes on at "light on" (within 60 ms of the word as heard)') + ' (393x852, real clock)',
      r.on === true && order.all && order.one && late.every((x) => x[1] != null && Math.abs(x[1]) <= 50) && worst <= 1 && gaps.every((g) => g >= 0.25 && g <= 0.4) && evd != null && Math.abs(evd) <= 60 && inOffice === 0 && errs.length === 0 && asked.includes(sc + '.js'),
      JSON.stringify({ on: r.on, said: r.log.map((e) => e.line), order, late, worst, gaps, event: evd, inOffice, lat: r.lat, asked, errs: errs.slice(0, 2) }));
  }
}

// (3) A flick past each scene (its whole stretch in 0.4 s, then a rest beyond it) starts no line, and the scene lands
// finished as it does without sound. Once more for the call with sound asked for in the scene itself and its pack
// slow to come (1.5 s): the flick is over before the voice is ready, and the tap is not answered by a scene flown past.
async function voiceFlick(browser, url, ok) {
  const out = [];
  for (const sc of ['call', 'talk', 'call-late']) {
    const late = sc === 'call-late';
    const { ctx, page, errs } = await PAGE(browser, url)(late ? async (c) => { await c.route(/\/assets\/voice\/call\.js/, async (rt) => { await new Promise((k) => setTimeout(k, 1500)); await rt.continue(); }); } : null);
    await page.evaluate(WALKER);
    const r = await page.evaluate(async ({ sc, late }) => {
      const w = window.__w, s = w[sc.slice(0, 4)]();
      await w.go(s[0] - (late ? 150 : 500), 40); await w.wait(500);
      return s;
    }, { sc, late });
    await page.click('#__vtap');
    const q = await page.evaluate(async ({ s, sc, late }) => {
      const w = window.__w, f = window.__inspyxFilm;
      sc = sc.slice(0, 4);
      if (!late) await w.wait(900);
      const y0 = window.scrollY, y1 = late ? s[s.length - 1] : s[s.length - 1] + 300, n = 24;
      for (let i = 1; i <= n; i++) { window.scrollTo(0, Math.round(y0 + (y1 - y0) * i / n)); await new Promise((k) => requestAnimationFrame(k)); }
      await w.wait(3000);
      return { log: w.log(), ready: f._vo && f._vo.ready[sc], top: sc === 'call' ? f._callNow && f._callNow.top : f._talkNow && f._talkNow.top };
    }, { s: r, sc, late });
    await ctx.close();
    out.push({ sc, said: q.log.map((e) => e.line), ready: q.ready, errs: errs.slice(0, 2) });
  }
  ok('the voices: a flick past each scene (the call, the attic: its whole stretch in about 0.4 s) with sound on starts no line; nor does one past the call with sound asked for in it and its pack coming only after the flick (393x852, real clock)',
    out.every((o) => o.said.length === 0 && o.ready && o.errs.length === 0), JSON.stringify(out));
}

// (4) A thumb's pass with sound on (drags of 250 px in a quarter second, 1.5 s rests) through each scene: no word is
// chopped (every line the log ends early ends at a dip, the end of a word, or leaves at most 0.7 s unsaid), the film
// never waits more than 1 s with a line due and nothing sounding, and each line still starts within 50 ms of the frame
// its card shows its first word.
async function voiceThumb(browser, url, ok) {
  const out = [];
  for (const sc of ['call', 'talk']) {
    const { ctx, page, errs } = await PAGE(browser, url)();
    await page.evaluate(WALKER);
    const s = await page.evaluate(async (sc) => { const w = window.__w, s = w[sc](); await w.go(s[0] - 600, 40); await w.wait(500); return s; }, sc);
    await page.click('#__vtap');
    const r = await page.evaluate(async ({ s, sc }) => {
      const w = window.__w;
      await w.wait(900);
      w.rec();
      await w.thumb(s[0] - 600, s[s.length - 1] + 200, 250, 250, 1500);
      await w.wait(2500);
      return { rec: w.stop(), log: w.log(), lines: w.lines() };
    }, { s, sc });
    await ctx.close();
    const bad = r.log.filter((e) => {
      if (e.how === 'whole' || e.how === 'finish') return false;
      // (a dip: the fade begins at the end of a word, or where the recording itself is quiet, two samples of its
      // loudness curve at the bottom)
      if (e.how === 'dip') { const L = r.lines[e.line], said = L.len - e.left - 0.08, j = Math.round(said * 50); return !(L.words.some((wd) => Math.abs(wd[1] - said) < 0.02) || (L.loud[j] <= '1' && L.loud[j + 1] <= '1')); }
      return !(e.left <= 0.7);
    }).map((e) => [e.line, e.how, e.left]);
    // (after a line that gave way, the next starts no sooner than 0.15 s after it is silent: a breath between them)
    const breath = [];
    for (let j = 1; j < r.log.length; j++) if (r.log[j - 1].how === 'dip' || r.log[j - 1].how === 'finish') breath.push(Math.round((r.log[j].start - r.log[j - 1].ended) * 1000) / 1000);
    let wait = 0, most = 0;
    for (let j = 1; j < r.rec.length; j++) { if (r.rec[j].due && !r.rec[j].busy) { wait += r.rec[j].t - r.rec[j - 1].t; most = Math.max(most, wait); } else wait = 0; }
    const fw = firstWords(r.rec, sc), late = r.log.map((e) => [e.line, fw[e.line] == null ? null : Math.round((fw[e.line] - e.start) * 1000)]);
    out.push({ sc, said: r.log.map((e) => [e.line, e.how, e.left]), bad, breath, most: Math.round(most * 1000) / 1000, late, errs: errs.slice(0, 2) });
  }
  ok('the voices: a thumb\'s pass with sound on (250 px drags, 1.5 s rests) through the call and through the attic chops no word (each line ended early ends at the end of a word or leaves at most 0.7 s unsaid), leaves a breath (0.12 s at least) before the line that took the voice, never leaves a line due with nothing sounding for more than 1 s, and starts each line within 50 ms of the frame its card shows its first word (393x852, real clock)',
    out.every((o) => o.said.length > 0 && o.bad.length === 0 && o.breath.every((b) => b >= 0.12) && o.most <= 1 && o.late.every((x) => x[1] == null || Math.abs(x[1]) <= 50) && o.errs.length === 0), JSON.stringify(out));
}

// (5) Switching off, failing, hiding: sound(false) in the middle of a line silences it within 150 ms; a pack the
// server answers with 404 leaves the film silent and whole (sound() says off, nothing thrown, the moments play on); a
// hidden tab starts no line.
async function voiceGuards(browser, url, ok) {
  const P = PAGE(browser, url);
  {
    const { ctx, page, errs } = await P();
    await page.evaluate(WALKER);
    const s = await page.evaluate(async () => { const w = window.__w, s = w.talk(); await w.go(s[0] - 400, 40); await w.wait(500); return s; });
    await page.click('#__vtap');
    const r = await page.evaluate(async (s) => {
      const w = window.__w, f = window.__inspyxFilm;
      await w.wait(900); await w.go(s[1], 30);
      // (his long line: wait until it sounds, then a second into it)
      for (let i = 0; i < 100 && !(f._vo.now && f._vo.now.id === 'talk2'); i++) await w.wait(50);
      await w.wait(1000);
      const t0 = (f._now || 0) / 1000, sounding = f._vo.pl.busy();
      f.sound(false);
      await w.wait(400);
      const e = f._vo.log.find((x) => x.line === 'talk2');
      return { sounding, t0, ended: e && e.ended, how: e && e.how, busy: f._vo.pl.busy(), on: f._vo.on, said: f._vo.log.map((x) => x.line) };
    }, s);
    await ctx.close();
    ok('the voices: sound(false) in the middle of a line silences it within 150 ms and says off; nothing starts after it (393x852, real clock)',
      r.sounding && r.ended != null && r.ended - r.t0 <= 0.15 && r.how === 'off' && !r.busy && r.on === false && r.said[r.said.length - 1] === 'talk2' && errs.length === 0, JSON.stringify({ r, errs: errs.slice(0, 2) }));
  }
  {
    const { ctx, page, errs, asked } = await P(async (c) => { await c.route(/\/assets\/voice\/(call|talk)\.js/, (rt) => rt.fulfill({ status: 404, contentType: 'text/html', body: 'not here' })); });
    await page.evaluate(WALKER);
    const s = await page.evaluate(async () => { const w = window.__w, s = w.call(); await w.go(s[0] - 300, 40); await w.wait(500); return s; });
    await page.click('#__vtap');
    const r = await page.evaluate(async (s) => {
      const w = window.__w, f = window.__inspyxFilm;
      await w.wait(1200);
      for (const y of s.slice(0, 3)) { await w.go(y, 30); await w.wait(2500); }
      return { failed: f._vo.failed, on: f._vo.on, said: f._vo.log.length, top: f._callNow && f._callNow.top, booked: !!(f._callNow && f._callNow.booked) };
    }, s);
    await ctx.close();
    ok('the voices: a pack the server answers with 404 leaves the film silent and whole: sound() says off, nothing is thrown, no line starts, and the call plays on to the booking (393x852, real clock)',
      r.failed && r.on === false && r.said === 0 && r.booked && errs.length === 0 && asked.length >= 2, JSON.stringify({ r, asked, errs: errs.slice(0, 2) }));
  }
  {
    const { ctx, page, errs } = await P();
    await page.evaluate(WALKER);
    const s = await page.evaluate(async () => { const w = window.__w, s = w.call(); await w.go(s[0] - 300, 40); await w.wait(500); return s; });
    await page.click('#__vtap');
    const r = await page.evaluate(async (s) => {
      const w = window.__w, f = window.__inspyxFilm;
      await w.wait(1200);
      // (the tab hidden, as the browser says it: its frames go on here, so the film could speak if it did not listen)
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
      for (const y of s.slice(0, 3)) { await w.go(y, 30); await w.wait(2500); }
      return { said: f._vo.log.length, ready: f._vo.ready.call };
    }, s);
    await ctx.close();
    ok('the voices: a hidden tab starts no line (sound on, the call walked through with the page hidden; 393x852, real clock)', r.ready && r.said === 0 && errs.length === 0, JSON.stringify({ r, errs: errs.slice(0, 2) }));
  }
}

// (6) Sound switched on in the middle of a scene answers the tap at once: the newest moment reached is played again
// from its start, on the voice. And a moment left while its line sounds (the page taken on to the next moment): the
// line ends at its next quiet place (or finishes, with 0.7 s or less of it left), and the next moment's line comes
// on its own cue after it, never on top of it. (In both scenes the next moment begins well after the one before is
// left, so the breath the director keeps after a line that gave way, VOICE.gap, is not reached by any visitor's path
// here; the thumb's pass checks it all the same.)
async function voiceTurns(browser, url, ok) {
  const P = PAGE(browser, url);
  {
    const { ctx, page, errs } = await P();
    await page.evaluate(WALKER);
    await page.evaluate(async () => { const w = window.__w, s = w.call(); await w.go(s[1], 30); await w.wait(2500); });
    const t = await page.evaluate(() => (window.__inspyxFilm._now || 0) / 1000);
    await page.click('#__vtap');
    const r = await page.evaluate(async () => { await window.__w.wait(4000); return window.__w.log(); });
    await ctx.close();
    ok('the voices: sound switched on at rest in the call\'s second moment, after its words were shown, says that moment\'s line again from its start, within 1.5 s of the tap (393x852, real clock)',
      r.length > 0 && r[0].moment === 1 && r[0].start - t <= 1.5 && errs.length === 0, JSON.stringify({ tap: t, log: r.map((e) => [e.line, e.moment, e.start, e.how]), errs: errs.slice(0, 2) }));
  }
  {
    const { ctx, page, errs } = await P();
    await page.evaluate(WALKER);
    const s = await page.evaluate(async () => { const w = window.__w, s = w.call(); await w.go(s[0] - 300, 40); await w.wait(500); return s; });
    await page.click('#__vtap');
    const r = await page.evaluate(async (s) => {
      const w = window.__w, f = window.__inspyxFilm;
      await w.wait(1200);
      await w.go(s[1], 30);
      // (0.6 s into her first line, on to the next moment in a tenth of a second)
      for (let i = 0; i < 200 && !(f._vo.now && f._vo.pl.clock(f._vo.now.id) > 0.6); i++) await w.wait(25);
      await w.go(s[2], Math.ceil((s[2] - s[1]) / 6));
      await w.wait(5000);
      return w.log();
    }, s);
    await ctx.close();
    const a = r[0] || {}, b = r[1] || {};
    ok('the voices: a moment left while its line sounds: the line ends at its next quiet place (or finishes, 0.7 s or less left), and the next moment\'s line comes after it (the call, 393x852, real clock)',
      (a.how === 'dip' || (a.how === 'finish' && a.left <= 0.7)) && a.left > 0 && b.moment === 2 && b.start - a.ended >= 0.12 && errs.length === 0, JSON.stringify({ log: r.map((e) => [e.line, e.moment, e.start, e.ended, e.how, e.left]), errs: errs.slice(0, 2) }));
  }
}

module.exports = async (browser, url, ok) => {
  await voiceSilent(browser, url, ok);
  await voiceScenes(browser, url, ok);
  await voiceFlick(browser, url, ok);
  await voiceThumb(browser, url, ok);
  await voiceGuards(browser, url, ok);
  await voiceTurns(browser, url, ok);
};
Object.assign(module.exports, { voiceSilent, voiceScenes, voiceFlick, voiceThumb, voiceGuards, voiceTurns, PAGE, WALKER, firstWords });

if (require.main === module) {
  const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
  const url = process.env.URL || 'http://localhost:4173/';
  let failed = 0;
  const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
  (async () => {
    const browser = await engine.launch();
    const only = process.argv[2];
    if (only) await module.exports[only](browser, url, ok); else await module.exports(browser, url, ok);
    await browser.close();
    process.exit(failed ? 1 : 0);
  })().catch((e) => { console.error(e); process.exit(1); });
}

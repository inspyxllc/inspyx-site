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
  // (the checks of the voices read the film's own call cards: Mia's live scene, tools/scenes, stands aside here; its
  // lines are checked by tools/check_scenes.js)
  await ctx.addInitScript(() => { window.__gwNoScenes = true; });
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
    // (each gap from the question's last sound, the line's start plus its last sound: an answer 0.25 to 0.4 s after
    // it; "Got it." comes after the flash, which goes off 0.12 s after "Okay, now take it.", so 0.40 to 0.55 s there)
    const pairs = sc === 'call' ? [['call0', 'call1', 0.25, 0.4], ['call2', 'call3', 0.25, 0.4]] : [['talk0', 'talk1', 0.25, 0.4], ['talk2', 'talk3', 0.25, 0.4], ['talk4', 'talk5', 0.4, 0.55]];
    const gaps = pairs.map(([q, a]) => (L(a).start != null && L(q).start != null && r.lines[q] ? Math.round((L(a).start - (L(q).start + r.lines[q].end)) * 1000) / 1000 : null));
    const gapsOk = pairs.every((p, k) => gaps[k] != null && gaps[k] >= p[2] && gaps[k] <= p[3]);
    // the event's frame against the word as heard (the line's start, the output delay, the word's own time)
    const ev = (key, id, word) => { const f = r.rec.find((x) => x[key]); const e = L(id); return f && e.start != null ? Math.round((f.t - (e.start + r.lat + r.lines[id].words[word][0])) * 1000) : null; };
    const evd = sc === 'call' ? ev('booked', 'call3', 2) : ev('lit', 'talk3', 3);
    const inOffice = sc === 'call' ? r.log.filter((e) => e.start >= r.after).length : 0;
    ok('the voices with sound on, ' + (sc === 'call' ? 'the call' : 'the attic') + ', at a visitor\'s stops: every line of the scene starts once, in order, never two at once; each within 50 ms of the frame its card shows its first word; the card\'s words never more than one ahead of the voice; an answer 0.25 to 0.4 s after its question\'s last sound' + (sc === 'talk' ? ', "Got it." 0.40 to 0.55 s after "Okay, now take it."' : '') + (sc === 'call' ? '; the calendar chip lands on "booked" (within 60 ms of the word as heard); and walking on through the office no line starts' : '; the light comes on at "light on" (within 60 ms of the word as heard)') + ' (393x852, real clock)',
      r.on === true && order.all && order.one && late.every((x) => x[1] != null && Math.abs(x[1]) <= 50) && worst <= 1 && gapsOk && evd != null && Math.abs(evd) <= 60 && inOffice === 0 && errs.length === 0 && asked.includes(sc + '.js'),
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
    // (the live region beside the sound button, as the page loads: there, empty)
    const at0 = await page.evaluate(() => { const e = document.querySelector('[data-snd-said]'); return e && e.textContent; });
    await page.click('#__vtap');
    const r = await page.evaluate(async (s) => {
      const w = window.__w, f = window.__inspyxFilm;
      await w.wait(1200);
      for (const y of s.slice(0, 3)) { await w.go(y, 30); await w.wait(2500); }
      return { failed: f._vo.failed, on: f._vo.on, said: f._vo.log.length, top: f._callNow && f._callNow.top, booked: !!(f._callNow && f._callNow.booked) };
    }, s);
    // the visitor presses the real button now that the voices could not load: it shakes, and the line is said
    await page.evaluate(() => { const e = document.querySelector('[data-snd-said]'); if (e) e.textContent = ''; window.__saidLog = []; if (e) new MutationObserver(() => window.__saidLog.push(e.textContent)).observe(e, { childList: true, characterData: true, subtree: true }); });
    await page.click('[data-snd]');
    const said = await page.evaluate(async () => {
      await new Promise((k) => setTimeout(k, 600));
      const e = document.querySelector('[data-snd-said]'), b = document.querySelector('[data-snd]');
      if (!e) return null;
      const q = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return { text: e.textContent, log: window.__saidLog, role: e.getAttribute('role'), live: e.getAttribute('aria-live'), w: q.width, h: q.height, clip: cs.clipPath, next: e.nextElementSibling === b };
    });
    await ctx.close();
    ok('the voices: a pack the server answers with 404 leaves the film silent and whole: sound() says off, nothing is thrown, no line starts, and the call plays on to the booking (393x852, real clock)',
      r.failed && r.on === false && r.said === 0 && r.booked && errs.length === 0 && asked.length >= 2, JSON.stringify({ r, asked, errs: errs.slice(0, 2) }));
    ok('the voices: when they could not load, a press of the sound button (it shakes) is heard once by a screen reader: the polite live region just before the button, empty at load, says exactly "The voices could not load." and is never seen (1 px, clipped) (393x852, real clock)',
      at0 === '' && !!said && said.text === 'The voices could not load.' && said.log.filter((x) => x).length === 1 && said.role === 'status' && said.live === 'polite' && said.w <= 1 && said.h <= 1 && /inset/.test(said.clip) && said.next && errs.length === 0,
      JSON.stringify({ at0, said, errs: errs.slice(0, 2) }));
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

// ---- the sound button (index.html .snd, home.js _sndInit and _sndStep): the visitor's one control of the voices

// In the page: every frame the film works out for the button, as the button then stands (its class, aria-pressed,
// what moves on it), with the film's time and whether its sound is on.
const BUTTON_REC = () => {
  const f = window.__inspyxFilm, b = document.querySelector('[data-snd]'), R = window.__brec = [];
  const own = f._sndStep;
  f._sndStep = function (now) {
    own.call(this, now);
    const st = (el) => el.style.transform + '/' + el.style.opacity;
    R.push({ t: now / 1000, cls: b.className, pr: b.getAttribute('aria-pressed'), on: !!(f._vo && f._vo.on), d: b.querySelector('b').style.transform,
      r: [...b.querySelectorAll('i')].map(st).join(','), w: [...b.querySelectorAll('.w')].map(st).join(','), k: [...b.querySelectorAll('.k')].map(st).join(','),
      rang: !!f._callRang, y: window.scrollY });
  };
  // (the film's time at the visitor's click, read before the button's own handler)
  b.addEventListener('click', () => { window.__clickAt = (f._now || 0) / 1000; }, true);
};
// the runs of one state in the recorded frames: [state, first frame's time, last frame's time]
const runs = (R, re) => { const out = []; for (const x of R) { const s = (re.exec(x.cls) || [''])[0]; if (!out.length || out[out.length - 1][0] !== s) out.push([s, x.t, x.t]); else out[out.length - 1][2] = x.t; } return out; };
const STATE = /\bs-[a-z]+\b/;

// (7) The button at rest and its two clicks (393x852, real clock): a real button, named exactly "Play the voices", 44 px,
// off at first (aria-pressed false), in the page just before the film's box and under nothing hidden from screen
// readers, with no word of its own; nothing under /assets/voice/ asked for before it is clicked. One click (the
// visitor's tap) loads the player and the call's pack, the button says on in the film's next frame (aria-pressed true,
// loading), the call's next line sounds (the director's log) and the button says speaking while it does. A second click
// in the middle of the line silences it within 150 ms, and in the film's next frame the button says off.
async function voiceButton(browser, url, ok) {
  const { ctx, page, errs, asked } = await PAGE(browser, url)();
  await page.evaluate(WALKER);
  const at = await page.evaluate(() => {
    const b = document.querySelector('[data-snd]');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { tag: b.tagName, type: b.type, name: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed'), cls: b.className, w: r.width, h: r.height,
      next: b.nextElementSibling === document.querySelector('[data-film-box]'), under: !!b.closest('[aria-hidden="true"]'), shown: getComputedStyle(b).visibility === 'visible', words: b.textContent.trim() };
  });
  const s = await page.evaluate(async () => { const w = window.__w, s = w.call(); await w.go(s[0] - 400, 40); await w.wait(600); return s; });
  const before = asked.slice();
  ok('the sound button: a real button (type button), named exactly "Play the voices", 44x44 px, off at first (aria-pressed false, s-off), just before the film\'s box and under nothing hidden from screen readers, no word of its own; nothing under /assets/voice/ asked for before its click (393x852)',
    !!at && at.tag === 'BUTTON' && at.type === 'button' && at.name === 'Play the voices' && at.pressed === 'false' && STATE.exec(at.cls)[0] === 's-off' && Math.round(at.w) === 44 && Math.round(at.h) === 44 && at.next && !at.under && at.shown && at.words === '' && before.length === 0,
    JSON.stringify({ at, before }));
  await page.evaluate(BUTTON_REC);
  await page.click('[data-snd]');
  const one = await page.evaluate(async (s) => {
    const w = window.__w, f = window.__inspyxFilm;
    await w.wait(1200); await w.go(s[0], 30); await w.wait(3500); await w.go(s[1], 30);
    // (read so that a page whose sound never came on fails these lines instead of throwing)
    for (let i = 0; i < 160 && !(f._vo && f._vo.now && f._vo.pl && f._vo.pl.busy() && f._vo.pl.clock(f._vo.now.id) > 0.5); i++) await w.wait(50);
    await w.wait(2 * 16.7);
    return { click: window.__clickAt, line: f._vo && f._vo.now && f._vo.now.id, log: w.log().map((e) => e.line) };
  }, s);
  await page.click('[data-snd]');
  const two = await page.evaluate(async () => {
    const w = window.__w, f = window.__inspyxFilm;
    await w.wait(400);
    const V = f._vo, pl = V && V.pl, e = V && V.log[V.log.length - 1];
    return { click: window.__clickAt, ended: e && e.ended, how: e && e.how, busy: !!(pl && pl.busy()), on: !!(V && V.on), pl: !!pl, R: window.__brec };
  });
  await ctx.close();
  const R = two.R, after = (t) => R.find((x) => x.t > t + 1e-6) || {};
  const a1 = after(one.click), a2 = after(two.click);
  const sounding = R.filter((x) => x.t > one.click && x.t < two.click && x.on && STATE.exec(x.cls)[0] === 's-speak').length;
  ok('the sound button: one click loads the player and the call\'s pack and the call\'s next line sounds (the director\'s log); in the film\'s next frame it says on (aria-pressed true) and loading, and speaking while the line sounds (393x852, real clock)',
    asked.includes('voice.js') && asked.includes('call.js') && !asked.includes('talk.js') && one.line === 'call0' && one.log[0] === 'call0' && a1.pr === 'true' && STATE.exec(a1.cls || '')[0] === 's-load' && sounding > 10 && errs.length === 0,
    JSON.stringify({ asked, one, next: a1, sounding, errs: errs.slice(0, 2) }));
  ok('the sound button: a second click in the middle of a line silences it within 150 ms, and in the film\'s next frame the button says off (aria-pressed false, s-off) (393x852, real clock)',
    two.pl && two.ended != null && two.ended - two.click <= 0.15 && two.how === 'off' && !two.busy && two.on === false && a2.pr === 'false' && STATE.exec(a2.cls || '')[0] === 's-off' && errs.length === 0,
    JSON.stringify({ click: two.click, ended: two.ended, how: two.how, busy: two.busy, next: a2 }));
}

// (8) The button goes with the film: hidden (not seen, not reached) once the white sheet has covered the film, back on
// the way up; with scripts off it is not there at all (the page's noscript rule) (393x852).
async function voiceButtonHides(browser, url, ok) {
  const out = {};
  {
    const { ctx, page, errs } = await PAGE(browser, url)();
    const look = () => page.evaluate(() => { const b = document.querySelector('[data-snd]'), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + 22, r.top + 22); return { vis: getComputedStyle(b).visibility, hit: !!e && b.contains(e), cls: b.className }; });
    out.top = await look();
    const end = await page.evaluate(() => window.__inspyxFilm._end);
    await page.evaluate(async (y) => { scrollTo(0, y); await new Promise((k) => setTimeout(k, 500)); }, end + 300);
    out.sheet = await look();
    await page.evaluate(async (y) => { scrollTo(0, y); await new Promise((k) => setTimeout(k, 500)); }, end - 600);
    out.back = await look();
    out.errs = errs.slice(0, 2);
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load' });
    out.noscript = await page.evaluate(() => { const b = document.querySelector('[data-snd]'); return b ? getComputedStyle(b).display : 'none'; });
    await ctx.close();
  }
  ok('the sound button goes with the film: seen and reached at the top, hidden once the white sheet covers the film, back on the way up; not shown with scripts off (393x852)',
    out.top.vis === 'visible' && out.top.hit && out.sheet.vis === 'hidden' && !out.sheet.hit && out.back.vis === 'visible' && out.back.hit && out.noscript === 'none' && out.errs.length === 0, JSON.stringify(out));
}

// In the page: the disc's gap to the nearest word of the page that is seen (opacity over 0.05, not under the header's
// glass or the sheet), from the disc's circle (40 px) to the word's box, px.
const GAP = () => {
  const b = document.querySelector('[data-snd]'), r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const op = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none') return 0; o *= +s.opacity; } return o; };
  let best = { gap: 1e9 };
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!n.textContent.trim() || b.contains(n)) continue;
    const el = n.parentElement;
    if (el.closest('script,style,noscript,.hp,.sr')) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const q of rg.getClientRects()) {
      if (q.width < 1 || q.bottom < 0 || q.top > innerHeight || q.right < 0 || q.left > innerWidth) continue;
      const gap = Math.hypot(Math.max(q.left - cx, 0, cx - q.right), Math.max(q.top - cy, 0, cy - q.bottom)) - 20;
      if (gap >= best.gap || op(el) < 0.05) continue;
      const top = document.elementFromPoint(Math.min(Math.max(cx, q.left + 1), q.right - 1), Math.min(Math.max(cy, q.top + 1), q.bottom - 1));
      if (top && !(top === el || el.contains(top) || top.contains(el)) && top.closest('.bar-wrap,.sheet,.wait,.foot')) continue;
      best = { gap: Math.round(gap * 10) / 10, text: n.textContent.trim().slice(0, 30) };
    }
  }
  return Object.assign(best, { shown: getComputedStyle(b).visibility === 'visible' });
};

// (9) The button is clear of every word of the page by 8 px or more, at seven phone widths, on the first screen and
// with each scene's card docked (the clock held, every place in its finished picture).
async function voiceButtonClear(browser, url, ok) {
  const out = [];
  let worst = { gap: 1e9 };
  for (const [w, h] of [[320, 568], [360, 640], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: browser.browserType().name() !== 'firefox' });
    await ctx.addInitScript(() => { window.__inspyxClock = { now: () => 0, mode: 'hold' }; });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load' });
    await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
    await page.waitForTimeout(300);
    // each scene's card, 60 px after it docks at 80 px
    const places = [['first screen', 0]].concat(await page.evaluate(() => [...document.querySelectorAll('[data-card]')].map((c) => ['scene ' + c.closest('[data-scene]').getAttribute('data-scene'), Math.round(c.getBoundingClientRect().top + scrollY - 80 + 60)])));
    for (const [name, y] of places) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.evaluate(() => new Promise((k) => requestAnimationFrame(() => requestAnimationFrame(k))));
      const g = await page.evaluate(GAP);
      const row = Object.assign({ w, name }, g);
      out.push(row);
      if (g.gap < worst.gap) worst = row;
    }
    await ctx.close();
  }
  ok('the sound button is clear of every word of the page by 8 px or more at 320, 360, 375, 390, 393, 412 and 430 px wide, on the first screen and with each scene\'s card docked (worst ' + worst.gap + ' px: ' + worst.w + ' px, ' + worst.name + ', "' + worst.text + '")',
    out.length === 35 && out.every((r) => r.shown && r.gap >= 8), JSON.stringify(out.filter((r) => !r.shown || r.gap < 12)));
}

// (10) The invitation (393x852, real clock): once, when the phone on the dash first rings with sound off: it starts
// within 50 ms of the phone's first ring, its two rings leave the disc, it lasts 3.2 s (3.1 to 3.3), and it never comes
// again on a second walk through the call. It does not come (no state, no ring) with sound on, nor once the button has been pressed (on
// and off again), nor when the page passes the phone's ring at 1,500 px a second.
async function voiceInvite(browser, url, ok) {
  const out = {};
  for (const how of ['plain', 'sound on', 'pressed', 'fast']) {
    const { ctx, page, errs } = await PAGE(browser, url)();
    await page.evaluate(WALKER);
    const s = await page.evaluate(async () => { const w = window.__w, s = w.call(); await w.go(s[0] - 500, 40); await w.wait(600); return s; });
    await page.evaluate(BUTTON_REC);
    if (how === 'sound on') await page.click('#__vtap');
    if (how === 'pressed') { await page.click('[data-snd]'); await page.waitForTimeout(400); await page.click('[data-snd]'); }
    const R = await page.evaluate(async ({ s, how }) => {
      const w = window.__w;
      await w.wait(how === 'sound on' ? 1200 : 300);
      if (how === 'fast') { await w.go(s[0] + 400, 25); await w.wait(4500); }
      // (a reader's approach: the last 200 px at 480 px a second, so the page is under 900 px a second at the ring)
      else { await w.go(s[0] - 200, 30); await w.go(s[0], 8); await w.wait(4500); if (how === 'plain') { await w.go(s[0] - 700, 40); await w.wait(800); await w.go(s[0] - 200, 30); await w.go(s[0], 8); await w.wait(4500); } }
      return window.__brec;
    }, { s, how });
    await ctx.close();
    const inv = runs(R, STATE).filter((x) => x[0] === 's-invite'), rang = R.find((x) => x.rang);
    out[how] = { inv: inv.map((x) => [x[1], Math.round((x[2] - x[1]) * 1000) / 1000]), rang: rang ? rang.t : null, rings: R.filter((x) => /scale/.test(x.r)).length, errs: errs.slice(0, 2) };
  }
  const p = out.plain, i0 = p.inv[0] || [0, 0];
  ok('the sound button\'s invitation: once, on the phone\'s first ring with sound off (within 50 ms of it), its rings leaving the disc, 3.2 s long, not again on a second walk; never with sound on, after the button was pressed, or at 1,500 px a second past the ring (393x852, real clock)',
    p.inv.length === 1 && p.rang != null && Math.abs(i0[0] - p.rang) <= 0.05 && Math.abs(i0[1] - 3.2) <= 0.1 && p.rings > 20 &&
    ['sound on', 'pressed', 'fast'].every((k) => out[k].inv.length === 0 && out[k].rings === 0 && out[k].rang != null) && Object.values(out).every((o) => o.errs.length === 0), JSON.stringify(out));
}

// (11) With reduce motion (393x852, real clock): a press switches the voices on and each still's line sounds once, in
// order (the call's four), and nothing on the button moves: no dip under the finger, no rings, the loading waves and the
// speaking bars stand still (one pose a state), no invitation.
async function voiceStillButton(browser, url, ok) {
  const { ctx, page, errs } = await PAGE(browser, url)();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(300);
  await page.evaluate(WALKER);
  const s = await page.evaluate(async () => { const w = window.__w, s = w.call(); await w.go(s[0] - 300, 40); await w.wait(600); return s; });
  await page.evaluate(BUTTON_REC);
  await page.click('[data-snd]');
  const r = await page.evaluate(async (s) => {
    const w = window.__w;
    await w.wait(1200);
    for (const [k, rest] of [[0, 2], [1, 8], [2, 6.5]]) { await w.go(s[k], 30); await w.wait(rest * 1000); }
    return { log: w.log().map((e) => e.line), R: window.__brec };
  }, s);
  await ctx.close();
  const poses = {};
  for (const x of r.R) { const st = STATE.exec(x.cls)[0]; (poses[st] = poses[st] || new Set()).add(x.d + '|' + x.r + '|' + x.w + '|' + x.k); }
  const still = Object.values(poses).every((p) => p.size === 1) && r.R.every((x) => x.d === '' && !/scale\(/.test(x.r));
  ok('the sound button with reduce motion: a press makes each still\'s line sound once, in order (the call\'s four), and nothing on the button moves (no dip, no rings, the waves and the bars one still pose a state, no invitation) (393x852, real clock)',
    JSON.stringify(r.log) === JSON.stringify(['call0', 'call1', 'call2', 'call3']) && still && !!poses['s-speak'] && !poses['s-invite'] && errs.length === 0,
    JSON.stringify({ log: r.log, poses: Object.fromEntries(Object.entries(poses).map(([k, v]) => [k, [...v].slice(0, 3)])), errs: errs.slice(0, 2) }));
}

// (12) Opening Try Spex hushes the film: a line sounding with sound switched on by the button, the demo opened, the line
// silent within 150 ms of the click (the page's own time at the click against the film's log of the line's end, both
// on the page's clock) and sound off; the button tells the truth in every frame (aria-pressed true exactly while the
// sound is on) and says off (393x852, real clock).
async function voiceTryHush(browser, url, ok) {
  // (the demo asks its live server for a challenge as it opens: nothing leaves this machine, that request is stopped)
  const { ctx, page, errs: all } = await PAGE(browser, url)(async (c) => { await c.route((u) => !/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(u.href), (rt) => rt.abort()); });
  const errs = { get length() { return all.filter((e) => !/demo-challenge|Failed to fetch|ERR_FAILED/.test(e)).length; }, slice: (a, b) => all.slice(a, b) };
  await page.evaluate(WALKER);
  const s = await page.evaluate(async () => { const w = window.__w, s = w.call(); await w.go(s[0] - 400, 40); await w.wait(600); return s; });
  await page.evaluate(BUTTON_REC);
  await page.click('[data-snd]');
  const r = await page.evaluate(async (s) => {
    const w = window.__w, f = window.__inspyxFilm;
    await w.wait(1200); await w.go(s[0], 30); await w.wait(3500); await w.go(s[1], 30);
    for (let i = 0; i < 160 && !(f._vo.now && f._vo.pl && f._vo.pl.busy() && f._vo.pl.clock(f._vo.now.id) > 0.5); i++) await w.wait(50);
    // (the time of the click is the page's own, read at the click: the film's last frame (f._now) can stand a frame
    // or more before it in a crowded test browser, and that frame's age was counted as the hush's)
    const sounding = f._vo.pl.busy(), t0 = performance.now() / 1000;
    document.querySelector('[data-try]').click();
    await w.wait(1500);
    const e = f._vo.log[f._vo.log.length - 1], b = document.querySelector('[data-snd]');
    return { t0, sounding, ended: e && e.ended, how: e && e.how, on: f._vo.on, busy: f._vo.pl.busy(), pr: b.getAttribute('aria-pressed'), cls: b.className, R: window.__brec };
  }, s);
  await ctx.close();
  const lie = r.R.filter((x) => (x.pr === 'true') !== x.on).length;
  ok('the sound button and Try Spex: opening the demo silences a sounding line within 150 ms and switches the sound off; the button tells the truth in every frame and says off (393x852, real clock)',
    r.sounding && r.ended != null && r.ended - r.t0 <= 0.15 && r.on === false && !r.busy && r.pr === 'false' && STATE.exec(r.cls)[0] === 's-off' && lie === 0 && errs.length === 0,
    JSON.stringify({ t0: r.t0, sounding: r.sounding, ended: r.ended, how: r.how, on: r.on, pr: r.pr, cls: r.cls, lie, errs: errs.slice(0, 2) }));
}

// THE RELEASE GUARD (not in the everyday run: node tools/check_voice.js voiceRelease). The voices go out only when no
// line in tools/voice_manifest.json is a stand-in, every spoken line of the page (each [data-who] of the call's and the
// attic's blocks in index.html, read as tools/voice_build.js reads them) has a recording made from the same words, letter
// for letter, in the manifest and in its scene's pack, and every recording (VOICE_RECORDINGS, by default
// notes/voice/final beside the work tree) has the checksum the pack was built from.
async function voiceRelease(browser, url, ok) {
  const fs = require('fs'), path = require('path'), crypto = require('crypto');
  const root = path.resolve(__dirname, '..');
  const M = JSON.parse(fs.readFileSync(path.join(root, 'tools', 'voice_manifest.json'), 'utf8')).lines;
  const html = fs.readFileSync(path.join(root, 'coming-soon', 'index.html'), 'utf8');
  const ent = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', times: '×' }[e.toLowerCase()] || m));
  const lines = [];
  for (const [sc, attr] of [['call', 'data-call'], ['talk', 'data-talk']]) {
    const at = html.search(new RegExp('<div[^>]*\\s' + attr + '[\\s>]')), block = html.slice(at, html.indexOf('</div>', at)), re = /<p[^>]*data-who="([^"]*)"[^>]*>([\s\S]*?)<\/p>/g;
    let m, i = 0;
    while ((m = re.exec(block))) { const q = m[2].match(/<q>([\s\S]*?)<\/q>/); lines.push({ id: sc + i++, sc, page: ent((q ? q[1] : m[2]).replace(/<[^>]*>/g, '')).trim() }); }
  }
  const packs = {};
  for (const sc of ['call', 'talk']) { const js = fs.readFileSync(path.join(root, 'coming-soon', 'assets', 'voice', sc + '.js'), 'utf8'); packs[sc] = JSON.parse(js.slice(js.indexOf('] = ') + 4, js.lastIndexOf(';'))); }
  const dir = process.env.VOICE_RECORDINGS || path.join(root, '..', 'notes', 'voice', 'final');
  const standIn = Object.keys(M).filter((k) => M[k].stand_in);
  const words = lines.filter((l) => !M[l.id] || M[l.id].words !== l.page || !packs[l.sc].lines[l.id]).map((l) => l.id);
  const extra = Object.keys(M).filter((k) => !lines.find((l) => l.id === k));
  const sums = lines.filter((l) => { const f = path.join(dir, l.id + '.wav'); return !M[l.id] || !fs.existsSync(f) || crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') !== M[l.id].sha256; }).map((l) => l.id);
  ok('the voices may be released: no line is a stand-in, every spoken line of the page (' + lines.length + ') has a recording of its own words in the manifest and its pack, none without a line, and every recording\'s checksum is the pack\'s',
    lines.length === 13 && standIn.length === 0 && words.length === 0 && extra.length === 0 && sums.length === 0, JSON.stringify({ standIn, words, extra, sums, recordings: dir }));
}

module.exports = async (browser, url, ok) => {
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
};
// (voiceRelease is the release's own guard, run by name; it is not part of the everyday run)
Object.assign(module.exports, { voiceSilent, voiceScenes, voiceFlick, voiceThumb, voiceGuards, voiceTurns, voiceButton, voiceButtonHides, voiceButtonClear, voiceInvite, voiceStillButton, voiceTryHush, voiceRelease, PAGE, WALKER, firstWords });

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

/* The Gablewalk home page: the scroll film, the calculator and the waitlist form.
   Plain JavaScript, no libraries. The words all live in index.html. */
(function () {
'use strict';

var doc = document;

/* The conversation in the Spex scene, as shares of its stretch of page: when each piece comes in
   (his words, Spex's answer, three times over, then the "filed" card), and the stills shown one by one
   when the visitor has motion turned off. */
var TALK_BEATS = [0.05, 0.19, 0.34, 0.47, 0.65, 0.79, 0.90];
var TALK_STILLS = [0.12, 0.27, 0.42, 0.60, 0.72, 0.87, 1];
/* The voice buttons and their counterparts in the film use the same
   two colours. A warm third light belongs to the person speaking. */
var FILM_LIGHT = {
  person: { ink:'#fff0ce', edge:'#ffd088', face:'#f98a3a', base:'#8d320d', core:'#571b22' },
  mia:    { ink:'#acffe6', edge:'#5bffd7', face:'#06c8a2', base:'#036457', core:'#002f3a' },
  spex:   { ink:'#c2e8ff', edge:'#68dbff', face:'#288dff', base:'#243fc6', core:'#151b64' }
};
/* Six illustrated speaker portraits in /assets/film-faces.jpg (left to right):
   0 Caller, 1 Mia, 2 Dana, 3 Marcus, 4 You (inspector), 5 Spex / Spex Business. */
var FACE_SLOT = { call: 0, ring: 0, answered: 1, mia: 1, mail: 2, form: 3, you: 4, spex: 5, biz: 5 };
var FACES_URL = (function () {
  var sc = doc.currentScript;
  if (sc && sc.src) { try { return new URL('film-faces.jpg', sc.src).href; } catch (e) {} }
  return '/assets/film-faces.jpg';
})();
var FACES_IMG = null;
var FACES_WAIT = [];
function filmFaces(onReady) {
  if (!FACES_IMG && typeof Image !== 'undefined') {
    FACES_IMG = new Image();
    FACES_IMG.decoding = 'async';
    FACES_IMG.onload = function () {
      var list = FACES_WAIT; FACES_WAIT = [];
      for (var i = 0; i < list.length; i++) list[i]();
    };
    FACES_IMG.src = FACES_URL;
  }
  if (FACES_IMG && FACES_IMG.complete && FACES_IMG.naturalWidth > 0) return FACES_IMG;
  if (onReady && FACES_WAIT.indexOf(onReady) === -1) FACES_WAIT.push(onReady);
  return null;
}
/* The attic's floor in the Spex scene, lit: the insulation in the film's last rows. The dark of the moment is laid over it. */
var ATTIC_FLOOR = [198, 171, 127];
/* The Spex Business scene, the same way: a request comes in, Spex Business replies, the job lands on the
   calendar; then the same again for the second request. */
var DESK_BEATS = [0.04, 0.19, 0.33, 0.50, 0.65, 0.79];
var DESK_STILLS = [0.12, 0.27, 0.42, 0.60, 0.72, 1];
/* Mia's scene, the same way: the phone rings, Mia answers, the caller asks and Mia answers, twice over, and
   the job lands on the calendar. */
var CALL_BEATS = [0.03, 0.13, 0.25, 0.39, 0.54, 0.68, 0.83];
var CALL_STILLS = [0.09, 0.20, 0.33, 0.47, 0.62, 0.77, 1];
/* A scene with a sequence in it has a longer stretch of page than the others. Its clock stops this many px
   into the stretch, once the scene is fully on, and the sequence plays through the pause. */
var SCENE_LEN = 1800;
var SEQ_HOLD = { 1: 1080, 2: 1170, 3: 1017 };
var SEQ_STILLS = { 1: CALL_STILLS, 2: DESK_STILLS, 3: TALK_STILLS };
/* Camera clearances for the exchange, calendar and device on the tailgate. */
var DESK_ROOMY = 310, DESK_TIGHT = 225;
/* Reserve space between the eave and truck for Mia's call. */
var CALL_ROOMY = 145, CALL_TIGHT = 75;
/* After Stripe's checkout the page shows one message and nothing else runs. */
if (doc.documentElement.hasAttribute('data-billing')) return;

/* ------------------------------------------------------------------
   The film. One day drawn in code, from the first call to the finished
   report. Scrolling moves the time of day. On phones it fills the
   screen behind the page; on wide screens it plays in a window.
   ------------------------------------------------------------------ */
class Film {

constructor(cv) {
this._cv = cv; this._box = cv.parentNode; this._ctx = null;
this._raf = 0; this._lastT = -1; this._lastDraw = 0; this._lastHk = null; this._isOff = false;
this._geo = null; this._geoAt = 0; this._geoKey = ''; this._geoSig = ''; this._scn = [];
this._tops = { 1: 353, 2: 376, 3: 325, 4: 315 }; this._heroB0 = 430; this._heroY = 430;
this._V = 0; this._Hs = 0; this._end = Infinity; this._isWide = false;
this._talkU = 0; this._lastTalk = -1; this._talkLive = [];
/* Keep the full transcript in the page for assistive technology.
   Optional short captions carry the same facts in less space. */
const lines = (root) => {
const out = [], ps = root.querySelectorAll('[data-who]');
for (let i = 0; i < ps.length; i++) {
const q = ps[i].querySelector('q');
const label = ps[i].getAttribute('data-label') || '';
const text = (q ? q.textContent : ps[i].textContent).trim();
out.push({ who: ps[i].getAttribute('data-who'), label, text,
  speaker: ps[i].getAttribute('data-short-label') || label,
  caption: ps[i].getAttribute('data-caption') || text, focus: ps[i].getAttribute('data-focus') || '' });
}
return out;
};
/* The conversation in the Spex scene ([data-talk]). */
this._say = []; this._filed = null;
const talk = doc.querySelector('[data-talk]');
if (talk) {
this._say = lines(talk);
this._reportTitle = talk.getAttribute('data-report-title') || '';
if (talk.getAttribute('data-filed')) this._filed = [talk.getAttribute('data-filed'), talk.getAttribute('data-filed-note') || ''];
}
/* The phone call in Mia's scene ([data-call]): what the caller asks and Mia answers, twice over, and the
   words on the small cards before and after. */
this._call = null; this._callU = 0; this._lastCall = -1; this._callLive = []; this._callBoxes = [];
const call = doc.querySelector('[data-call]');
if (call) {
const say = lines(call);
if (say.length >= 4) this._call = { say: say, confirmed: call.getAttribute('data-confirmed') || call.getAttribute('data-booked-note'), ring: call.getAttribute('data-ring') || '', answered: call.getAttribute('data-answered') || '', booked: [call.getAttribute('data-booked') || '', call.getAttribute('data-booked-note') || ''] };
}
/* The Spex Business scene's words ([data-desk]): two requests with their replies, and the three lines of
   the calendar. */
this._desk = null; this._deskU = 0; this._lastDesk = -1; this._deskLive = [];
const desk = doc.querySelector('[data-desk]');
if (desk) {
const say = lines(desk), rows = [];
const rs = desk.querySelectorAll('[data-row]');
for (let i = 0; i < rs.length; i++) rows.push({ when: rs[i].getAttribute('data-when') || '', from: rs[i].getAttribute('data-from') || '' });
if (say.length >= 4 && rows.length >= 3) this._desk = { say: say, rows: rows, title: desk.getAttribute('data-cal') || '', count: desk.getAttribute('data-count') || '' };
}
/* what an iPhone's Safari shows behind its own bars (see _bars) */
const brand = doc.querySelector('meta[property="og:site_name"]');
this._brand = brand ? brand.getAttribute('content') : '';
this._story = doc.querySelector('[data-story]'); this._groundOn = null; this._underOn = null;
/* The lid: the strip pinned to the top edge of a phone's screen, from which Safari colours its own top bar
   (see _bars). On an iPhone only: every browser there is Safari underneath, and no other browser reads it. */
this._lid = doc.querySelector('[data-lid]'); this._lidOn = null; this._topCol = ''; this._topAt = 0;
this._lidUse = !!this._lid && /iP(hone|od)/.test(navigator.userAgent || '');
if (this._lidUse) doc.documentElement.classList.add('lid-on');
this._groundCol = ''; this._marks = null;
this._solidCaptions = window.matchMedia ? window.matchMedia('(prefers-contrast: more), (prefers-reduced-transparency: reduce)') : null;
this._mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
this._wide = window.matchMedia ? window.matchMedia('(min-width: 860px) and (min-height: 520px)') : null;
const cinema = doc.querySelector('[data-cinema]');
this._chapters = cinema && (cinema.getAttribute('data-chapters') || '').split('|');
filmFaces(() => { this._lastT = -1; this._held = ''; });
this._initFilm();
}

start() {
if (this._raf) return;
const tick = (now) => {
this._raf = requestAnimationFrame(tick);
try { this._frame(now); } catch (e) { if (!this._warned) { this._warned = true; console.error(e); } }
};
this._raf = requestAnimationFrame(tick);
}

_still() {
return !!(this._mq && this._mq.matches);
}

_frame(now) {
if (this._watching) return;
const cv = this._cv;
const y0 = window.pageYOffset || doc.documentElement.scrollTop || 0;
const st = Math.max(0, y0);
this._layout(y0, st, now);
/* nothing to draw once the story has scrolled away */
const off = st > this._end;
if (off !== this._isOff) { this._isOff = off; this._box.classList.toggle('off', off); }
this._bars(st);
if (off) return;
const W = cv.clientWidth, Hc = cv.clientHeight;
if (!W || !Hc) return;
/* On a phone the canvas is as tall as the screen with the browser's bars tucked away;
   the scene is composed for the shorter screen you see first, and the rest is more ground. */
const H = this._isWide ? Hc : Math.min(Hc, this._Hs || Hc);
const dpr = Math.min(window.devicePixelRatio || 1, 2);
const pw = Math.round(W * dpr), ph = Math.round(Hc * dpr);
let resized = false;
if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; resized = true; }
if (!this._ctx) { this._ctx = cv.getContext('2d'); resized = true; }
if (H !== this._lastH) { this._lastH = H; resized = true; }
const still = this._still();
const solid = !!(this._solidCaptions && this._solidCaptions.matches);
if (still !== this._lastStill || solid !== this._lastSolid) {
  this._lastStill = still; this._lastSolid = solid; resized = true;
}
const T = this._filmTime(st, still);
const talk = this._talkU, desk = this._deskU, call = this._callU;
const hk = Math.max(-120, Math.round(this._heroY));
if (!resized && hk === this._lastHk && Math.abs(T - this._lastT) < 0.00015 && Math.abs(talk - this._lastTalk) < 0.00015 && Math.abs(desk - this._lastDesk) < 0.00015 && Math.abs(call - this._lastCall) < 0.00015 && (still || now - this._lastDraw < (this._intro > 0 ? 16 : 45))) return;
this._lastT = T; this._lastTalk = talk; this._lastDesk = desk; this._lastCall = call; this._lastDraw = now; this._lastHk = hk;
this._Hc = Hc;
/* One establishing move on arrival. A deep link, a restored scroll position
   or reduced motion goes straight to the composed frame. */
if (this._openedAt == null) this._openedAt = st > 0 ? now - 3000 : now;
if (still || T >= 1.52) this._openedAt = now - 3000;
this._intro = Math.pow(Math.max(0, 1 - (now - this._openedAt) / 3000), 3);
/* Ease the lens independently of pointer event frequency. A change
   of scene or a preference for reduced motion clears the cue. */
const respond = this._isWide && !still && T < 1.5;
const mix = 1 - Math.exp(-Math.min(60, now - (this._cueTime || now-16)) / 105);
this._cueTime = now;
for (const k of ['mia','spex','pan','tilt']) {
  const value = this['_'+k] || 0;
  const goal = k==='pan' || k==='tilt' ? this._aim && this._aim[k] || 0 : Number(this._cue===k);
  this['_'+k] = respond ? value + (goal-value)*mix : 0;
}
this._draw(this._ctx, W, H, dpr, T, still ? 0 : now / 1000);
this._top(now, pw);
this._bars(st);
}

/* The colour of the film's top row, for the lid: read from the picture itself, a few times a second. It is the
   middle one of five points across the row, so that a star or the edge of a cloud is not taken for the sky. */
_top(now, pw) {
if (!this._lidUse || this._isWide || (this._topCol && now - this._topAt < 160)) return;
this._topAt = now;
let d; try { d = this._ctx.getImageData(0, 0, pw, 1).data; } catch (e) { return; }
const mid = (k) => [0.04, 0.27, 0.5, 0.73, 0.96].map((x) => d[Math.min(pw - 1, Math.round(pw * x)) * 4 + k]).sort((a, b) => a - b)[2];
this._topCol = 'rgb(' + mid(0) + ', ' + mid(1) + ', ' + mid(2) + ')';
}

/* An iPhone's Safari (iOS 26) floats its own bars over the page and colours what shows behind them itself.
   Measured in the iOS Simulator on 2026-11-12 (iPhone 17, iOS 26.2), with pages in loud colours:
   - behind the bottom of the screen, with Safari's bar open: the page that scrolls, here the story's own
     ground (a picture pinned to the screen, like the film, stops at the bar);
   - behind the bottom, with the bar tucked away: the body's background. A strip pinned to the bottom of the
     screen changes nothing there, and neither does the html element's background;
   - behind the top: on iOS 26.2 it looked like the film's box as the stylesheet colours it, read once; a colour
     set on that box later by script, a forced new layout, a nudge of the box and a theme-color tag changed
     nothing. Measured again later the same day (iOS 26.4 and 27.0, with parts of the page painted in loud
     colours): Safari colours its top bar from the background colour of a strip pinned to the top edge (full
     width, 12 px deep, over everything), and FOLLOWS that strip when its colour changes, a moment after
     scrolling stops. It does not follow the body, the html element, the film's box or a theme-color tag.
     That strip is the lid (see the end of this function, and .lid in index.html).
   Left alone, the bottom was a white strip under the street. So on phones the story's ground takes the colour
   of the film's last row, and the body the colour of whatever lies at the bottom of the screen: the film's
   last row, the white sheet, the black waitlist, the white footer.
   On wider screens nothing is set: the film plays in a window there, and the page keeps its own grounds. */
_bars(st) {
const phone = !this._isWide && window.innerWidth <= 520 && !!this._groundCol;
const ground = phone ? this._groundCol : '';
if (this._story && ground !== this._groundOn) { this._groundOn = ground; this._story.style.backgroundColor = ground; }
let under = '';
if (phone) {
const m = this._marks, b = st + (window.innerHeight || 0);
under = !m || b < m.sheet ? ground : b < m.wait ? 'rgb(255, 255, 255)' : b < m.foot ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)';
}
if (under !== this._underOn) { this._underOn = under; doc.body.style.backgroundColor = under; }
/* The top of the screen: the lid takes the colour of what lies under it there. */
if (this._lidUse) {
let over = '';
if (phone && this._topCol) { const m = this._marks; over = !m || st < m.sheet ? this._topCol : st < m.wait ? 'rgb(255, 255, 255)' : st < m.foot ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)'; }
if (over !== this._lidOn) { this._lidOn = over; this._lid.style.backgroundColor = over; }
}
}

/* Reads where the sections and cards sit, and fades a card out as the next section pushes it away. */
_layout(y0, st, now) {
const wide = !!(this._wide && this._wide.matches);
const key = window.innerWidth + ':' + doc.documentElement.scrollHeight + ':' + (wide ? 'w' : 'n');
if (!this._geo || this._geoKey !== key || now - this._geoAt > 600) {
this._geoKey = key; this._geoAt = now; this._isWide = wide;
const top = (el) => el.getBoundingClientRect().top + y0;
const secs = doc.querySelectorAll('[data-scene]');
const scn = [];
let hero = null;
for (let i = 0; i < secs.length; i++) {
const n = parseFloat(secs[i].getAttribute('data-scene'));
if (n === 0) hero = secs[i];
if (n >= 1 && secs[i].offsetHeight > 0) scn.push({ n: n, top: top(secs[i]), h: secs[i].offsetHeight });
}
const cards = doc.querySelectorAll('[data-card]');
/* on a phone the cards lie over the film, so each scene keeps clear of its card;
   in the wide layout nothing covers the film */
const geo = [], tops = wide ? { 1: 20, 2: 20, 3: 20, 4: 20 } : { 1: 353, 2: 376, 3: 325, 4: 315 };
for (let i = 0; i < cards.length; i++) {
const el = cards[i], sec = el.parentNode;
if (!sec || !sec.getAttribute) continue;
const n = parseInt(sec.getAttribute('data-scene'), 10), h = el.offsetHeight;
if (!(h > 0)) continue;
const stick = parseFloat(window.getComputedStyle(el).top) || 0;
if (!wide && n >= 1 && n <= 4) tops[n] = stick + h;
const pb = parseFloat(window.getComputedStyle(sec).paddingBottom) || 0;
geo.push({ el: el, limit: top(sec) + sec.offsetHeight - pb - h - stick });
}
const he = doc.querySelector('[data-hero-end]');
const hb = wide ? 0 : (he ? top(he) + he.offsetHeight : 430);
const probe = doc.querySelector('[data-svh]');
const story = doc.querySelector('[data-story]');
const sheet = doc.querySelector('[data-sheet]');
this._Hs = probe ? probe.offsetHeight : 0;
this._V = hero ? hero.offsetHeight : (this._Hs || window.innerHeight);
this._end = wide ? (story ? top(story) + story.offsetHeight : Infinity) : (sheet ? top(sheet) + 90 : Infinity);
const sig = (wide ? 'w' : 'n') + hb + '|' + tops[1] + '|' + tops[2] + '|' + tops[3] + '|' + tops[4] + '|' + this._Hs;
if (sig !== this._geoSig) { this._geoSig = sig; this._lastT = -1; }
this._scn = scn; this._geo = geo; this._tops = tops; this._heroB0 = hb;
const wait = doc.querySelector('.wait'), foot = doc.querySelector('.foot');
this._marks = sheet && wait && foot ? { sheet: top(sheet), wait: top(wait), foot: top(foot) } : null;
}
this._heroY = this._heroB0 - st;
for (let i = 0; i < this._geo.length; i++) {
const g = this._geo[i];
const pushed = st - g.limit;
const op = pushed <= 0 ? '' : String(Math.round(Math.max(0, 1 - pushed / 100) * 50) / 50);
if (g.el.style.opacity !== op) g.el.style.opacity = op;
}
}

/* Film time: 1 at the top of the page, then one unit for each scene's stretch of page.
   Mia's scene, the Spex Business scene and the Spex scene have longer stretches than the last one. There the
   film's clock runs its usual 1,800 px with a pause in the middle, and the scene's own sequence plays through
   the pause: this._callU (the phone call), this._deskU (the two requests) and this._talkU (the conversation)
   each go 0 to 1. */
_filmTime(st, still) {
const V = this._V, a = this._scn || [];
let T = 1, talk = 0, desk = 0, call = 0;
for (let i = 0; i < a.length; i++) {
const e = st + V - a[i].top;
if (e <= 0) break;
const n = a[i].n, h = a[i].h, hold = SEQ_HOLD[n];
if (n > 1) call = 1;
if (n > 2) desk = 1;
if (n > 3) talk = 1;
if (hold && h > SCENE_LEN) {
const sp = this._seqSpan(n, V, h);
const raw = Math.min(1, Math.max(0, (e - sp[0]) / (sp[1] - sp[0])));
/* the clock stops just after the scene is fully on, and starts again that far from the end */
const pl = e <= hold ? e : Math.max(hold, e - (h - SCENE_LEN));
let u;
if (still) {
/* motion off: the scene before holds until the sequence starts; then each piece is a still of its own */
const stills = SEQ_STILLS[n];
T = n + (e < sp[0] ? 0 : 0.995);
u = e < sp[0] ? 0 : stills[Math.min(stills.length - 1, Math.floor(raw * stills.length))];
} else {
T = n + Math.min(1, pl / SCENE_LEN);
u = raw;
}
if (n === 1) call = u; else if (n === 2) desk = u; else talk = u;
} else {
const q = Math.min(1, e / h);
T = n + (still ? (q < 0.5 ? 0 : 0.995) : q);
}
}
this._talkU = talk; this._deskU = desk; this._callU = call;
return T;
}

/* Where a scene's sequence starts and ends, in px from where its stretch enters the screen:
   from just after the scene is fully on and its card has settled, to a little before the stretch ends.
   On a very tall window the card settles late, and the sequence would run on past the end of its stretch
   (and be cut off as the next scene comes in). There it starts sooner, so that it keeps 2,100 px of its own. */
_seqSpan(n, V, h) {
const t1 = h - 150;
const t0 = Math.max(SEQ_HOLD[n] + 40, Math.min(Math.max(SEQ_HOLD[n], V - 80) + 40, t1 - 2100));
return [t0, Math.max(t0 + 600, t1)];
}

/* For the tools: the scroll position that shows scene n's sequence at u (0 at its start, 1 at its end). */
seqScroll(n, u) {
const a = this._scn || [];
for (let i = 0; i < a.length; i++) {
if (a[i].n === n) { const sp = this._seqSpan(n, this._V, a[i].h); return Math.round(a[i].top - this._V + sp[0] + u * (sp[1] - sp[0])); }
}
return 0;
}
talkScroll(u) { return this.seqScroll(3, u); }
deskScroll(u) { return this.seqScroll(2, u); }
callScroll(u) { return this.seqScroll(1, u); }

_initFilm() {
const H = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const K = (d, o) => { const r = { d: d }; for (const k in o) r[k] = typeof o[k] === 'string' ? H(o[k]) : o[k]; return r; };
this._keys = [
K(0.00, { top: '#A9CBE8', mid: '#F9DBBC', hor: '#FFB16D', tint: '#FFF2E2', shade: 0.99, sh: '#969FCA', haze: '#FFD3A1', hazeAmt: 0.42, sx: 0.235, sy: 0.10, sun: '#FFD58A', glow: 0.94, win: 0, cloud: '#FFF4DF', cloudSh: '#E3B2A2', shDir: 1.6, shA: 0.29, stars: 0, alt: 0.25 }),
K(0.33, { top: '#62A8E2', mid: '#9FCDF0', hor: '#DCEEFA', tint: '#FFFFFF', shade: 1.0, sh: '#A9B4D8', haze: '#D9EAF7', hazeAmt: 0.20, sx: 0.50, sy: 0.66, sun: '#FFFFFF', glow: 0.5, win: 0, cloud: '#FFFFFF', cloudSh: '#D5E3F0', shDir: 0.15, shA: 0.32, stars: 0, alt: 1 }),
K(0.62, { top: '#6AA7DC', mid: '#B4D2EA', hor: '#F2E4CC', tint: '#FFF4E2', shade: 0.99, sh: '#B3B5D2', haze: '#EFE3CE', hazeAmt: 0.26, sx: 0.80, sy: 0.40, sun: '#FFF4DC', glow: 0.6, win: 0, cloud: '#FFF9EE', cloudSh: '#E6DCCB', shDir: -0.8, shA: 0.30, stars: 0, alt: 0.6 }),
K(0.84, { top: '#6F8FC0', mid: '#EFC79B', hor: '#FFAD6B', tint: '#FFD9A8', shade: 0.93, sh: '#A99DBE', haze: '#FFC896', hazeAmt: 0.46, sx: 0.90, sy: 0.13, sun: '#FFC98A', glow: 1.0, win: 0.3, cloud: '#FFD9B3', cloudSh: '#E99A6E', shDir: -2.0, shA: 0.24, stars: 0, alt: 0.2 }),
K(1.00, { top: '#0F1D3A', mid: '#344A78', hor: '#DC7F61', tint: '#778BBA', shade: 0.60, sh: '#C9CCE3', haze: '#4A4A78', hazeAmt: 0.5, sx: 0.95, sy: -0.04, sun: '#FF9A6A', glow: 0.7, win: 1, cloud: '#75709A', cloudSh: '#3E3D66', shDir: -2.6, shA: 0.08, stars: 1, alt: 0 })
];
const pal = { siding: '#6F9095', siding2: '#B5C5C0', shake: '#DEDCCF', trim: '#FFF9EB', roof: '#304259', roofEdge: '#182A3E', door: '#B95D28', shutter: '#203B48', brick: '#A56F5A', found: '#9D9C97', lawnA: '#86AE62', lawnB: '#6C9B4D', walk: '#CFCBC3', drive: '#C7C3BB', sidewalk: '#D4D1CA', curbTop: '#DAD7D0', curbFace: '#A9A7A1', street: '#74787D', street2: '#5E6267', shrubA: '#306449', shrubB: '#729449', treeA: '#154F48', treeB: '#467453', fence: '#B99C7B', ladder: '#C9CED4', truck: '#F3F3F0', tire: '#23262B', rim: '#B9BEC4', bumper: '#3A3E44', vest: '#E8853B', jeans: '#3B475A', cap: '#2C3D57', skin: '#C99B7C', hair: '#4A3B32', metal: '#A9AEB4', metalD: '#858A91', box: '#2E3237' };
this._P = {};
for (const k in pal) this._P[k] = H(pal[k]);
this._G = { k: 1.22, yG: 40, swT: -16.9, swB: 1.4, curb: 9.2, xF: -128 };
this._FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
}

_lightAt(d) {
const ks = this._keys;
let i = 0;
while (i < ks.length - 2 && d > ks[i + 1].d) i++;
const a = ks[i], b = ks[i + 1];
const u = Math.min(1, Math.max(0, (d - a.d) / (b.d - a.d)));
const o = {};
for (const k in a) {
const va = a[k], vb = b[k];
o[k] = typeof va === 'number' ? va + (vb - va) * u : [va[0] + (vb[0] - va[0]) * u, va[1] + (vb[1] - va[1]) * u, va[2] + (vb[2] - va[2]) * u];
}
return o;
}

_c(b, sh, dp, a) {
const L = this._L;
let r = b[0] * L.tint[0] / 255 * L.shade, g = b[1] * L.tint[1] / 255 * L.shade, bl = b[2] * L.tint[2] / 255 * L.shade;
if (sh) { r += (r * L.sh[0] / 255 - r) * sh; g += (g * L.sh[1] / 255 - g) * sh; bl += (bl * L.sh[2] / 255 - bl) * sh; }
if (dp) { const h = L.hazeAmt * dp; r += (L.haze[0] - r) * h; g += (L.haze[1] - g) * h; bl += (L.haze[2] - bl) * h; }
return a == null ? 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (bl | 0) + ')' : 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (bl | 0) + ',' + a + ')';
}

/* The same colour sum as _c, as three numbers, for mixing two colours. */
_rgb(b, sh) {
const L = this._L, o = [];
for (let i = 0; i < 3; i++) { let v = b[i] * L.tint[i] / 255 * L.shade; if (sh) v += (v * L.sh[i] / 255 - v) * sh; o.push(v); }
return o;
}

_rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : Math.max(0, a).toFixed(3)) + ')'; }

_glass() {
const L = this._L;
const d = [34 + (L.mid[0] - 34) * 0.38, 46 + (L.mid[1] - 46) * 0.38, 60 + (L.mid[2] - 60) * 0.38];
const k = 0.55 + 0.45 * L.shade;
const w = L.win;
return this._rgba([d[0] * k + (255 - d[0] * k) * w, d[1] * k + (214 - d[1] * k) * w, d[2] * k + (140 - d[2] * k) * w], 1);
}

_shadow(al) { return 'rgba(18,24,46,' + Math.max(0, al).toFixed(3) + ')'; }

_layer(ctx, k) {
const z = this._cam.z * k, d = this._dpr;
ctx.setTransform(z * d, 0, 0, z * d, (this._W / 2 - this._cam.x * z) * d, (this._Hh / 2 - this._cam.y * z) * d);
}

_screen(ctx) { const d = this._dpr; ctx.setTransform(d, 0, 0, d, 0, 0); }

_pt(k, x, y) {
const z = this._cam.z * k;
return [this._W / 2 + (x - this._cam.x) * z, this._Hh / 2 + (y - this._cam.y) * z];
}

_rr(ctx, x, y, w, h, r) {
r = Math.max(0, Math.min(r, w / 2, h / 2));
ctx.beginPath();
ctx.moveTo(x + r, y);
ctx.arcTo(x + w, y, x + w, y + h, r);
ctx.arcTo(x + w, y + h, x, y + h, r);
ctx.arcTo(x, y + h, x, y, r);
ctx.arcTo(x, y, x + w, y, r);
ctx.closePath();
}

_poly(ctx, pts) {
ctx.beginPath();
ctx.moveTo(pts[0][0], pts[0][1]);
for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
ctx.closePath();
}

_pose(k, px, py, ax, ay, vw) {
const W = this._W, H = this._Hh, z = W / vw;
return { x: px - (ax * W - W / 2) / (z * k), y: py - (ay * H - H / 2) / (z * k), z: z };
}

_mixPose(a, b, u) {
/* Interpolate projected positions. A simultaneous pan and zoom should
   never send the phone below the frame on its way to centre stage. */
const z = a.z * Math.pow(b.z / a.z, u);
const axis = (p, q) => (p * a.z * (1 - u) + q * b.z * u) / z;
return { x: axis(a.x, b.x), y: axis(a.y, b.y), z: z };
}

_draw(ctx, W, H, dpr, T, t) {
this._W = W; this._Hh = H; this._dpr = dpr;
const Hc = this._Hc || H;
const cl = (x) => Math.min(1, Math.max(0, x));
const ramp = (a, b, x) => cl((x - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
this._ramp = ramp; this._ease = ease;

const tab = [[1, 0], [1.6, 0.08], [2.55, 0.33], [3.5, 0.62], [4.3, 0.78], [4.62, 0.86], [5, 1]];
let d = 1;
for (let i = 0; i < tab.length - 1; i++) {
if (T <= tab[i + 1][0]) { d = tab[i][1] + (tab[i + 1][1] - tab[i][1]) * ramp(tab[i][0], tab[i + 1][0], T); break; }
}
this._L = this._lightAt(d);

const G = this._G, tops = this._tops;
/* first screen: the trees sit below the words where there is room, and the truck stays clear of the scroll hint;
   office scene: the tablet stays below its cards on shorter screens. Where there is room (a wide window,
   a tall tablet) a request and its reply sit one above the other; on a phone, where the page's own card
   covers the top of the film, the reply takes the request's place. */
const intro = (this._intro || 0) * (1 - ease(ramp(1, 1.52, T)));
const short = this._isWide ? 0 : 1 - ramp(155, 340, H - this._heroB0);
/* Use the measured space between the last line of copy and the
   scroll hint. The truck is nearer to camera than the roof, so the
   two positions have to be solved on different depth planes. */
const below = this._isWide ? 64 : H < 740 ? 51 : 61;
const maxZoom = (H*(1+G.k)*.5/G.k - below/G.k - this._heroB0 - 10) / (G.yG+254);
const viewA = (this._isWide ? Math.max(610,W/H*651) : Math.max(609+58*short,W/Math.max(.29,maxZoom))) + 123*intro;
const zA = W / viewA;
const ayTree = (this._heroB0 + 12 + 0.84 * 290 * zA) / (0.84 * H) - 0.0952;
const ayTruck = (0.5 * (1 + G.k) * H - below - G.k * G.yG * zA) / (G.k * H);
const ayA = Math.min(ayTruck, Math.max(0.8, ayTree)) - intro * 0.013;
const roomC = H - tops[2] - 98;
const roomy = roomC >= DESK_ROOMY;
const sC = roomy ? Math.min(1.3, W / 390, roomC / DESK_ROOMY) : Math.max(0.82, Math.min(1.12, W / 390, roomC / DESK_TIGHT));
const ayC = Math.min(0.95, Math.max(0.77, (tops[2] + 14 + (roomy ? DESK_ROOMY : DESK_TIGHT) * sC + 27 * G.k * W / 225) / H));
this._deskRoomy = roomy;
/* Mia's scene: the cards of the phone call hang between the eave, where he kneels on the roof, and the roof
   of the truck. That gap belongs to the drawing, so the cards are sized to it. Where the page's own card
   comes lower than the eave (a phone with its browser bars showing), the truck sits lower on the screen to
   keep the gap; where even that leaves no room for a question with its answer (a small phone), one card
   shows at a time.
   The numbers, measured from the point on the cab the camera aims at: the truck's roof is 18 of its units
   above it and the eave 104 of the house's units; `keep` is how much of the truck below it must stay on the
   screen (45 shows the tops of the wheels, 30 the door handles). */
const zB = W / 292, zkB = zB * G.k, sB0 = Math.max(0.82, Math.min(1.12, W / 390));
const gapB = (ay) => ay * H - 18 * zkB + 6 - Math.max(tops[1] + 14, H / 2 - 104 * zB + (ay - 0.5) * H / G.k + 8);
const downB = (tall, keep) => Math.max(0.76, Math.min((H - keep * zkB) / H, (tops[1] + 8 + tall + 18 * zkB) / H));
let ayB = downB(CALL_ROOMY * sB0, 45), sB = Math.min(sB0, gapB(ayB) / CALL_ROOMY);
const roomyB = sB >= 0.78;
if (!roomyB) { ayB = downB(CALL_TIGHT * sB0, 30); sB = sB0; }
this._sB = sB; this._callRoomy = roomyB;
const mia = this._mia || 0, spex = this._spex || 0;
const A = this._pose(1, -24 - 52*intro + (this._pan||0)*24 + 23*spex,
    (this._tilt||0)*14 + 5*mia - 10*spex, .5, ayA, viewA/(1+.092*mia+.07*spex));
const B = this._pose(G.k, G.xF + 118, G.yG - 75, 0.56, ayB, 292);
const B2 = this._pose(G.k, G.xF + 118, G.yG - 75, 0.56, ayB, 274);
const C = this._pose(G.k, G.xF + 324, G.yG - 52, 0.35, ayC, 225);
const C2 = this._pose(G.k, G.xF + 324, G.yG - 52, 0.375, ayC, 212);
const E = this._pose(1, -21, 0, 0.5, 0.79, 604);
const E2 = this._pose(1, -21, 0, 0.5, 0.80, 710);
let cam;
if (T < 1.06) cam = A;
else if (T < 1.55) cam = this._mixPose(A, B, ease(ramp(1.06, 1.55, T)));
else if (T < 2.06) cam = this._mixPose(B, B2, ease(ramp(1.55, 2.06, T)));
else if (T < 2.55) cam = this._mixPose(B2, C, ease(ramp(2.06, 2.55, T)));
else {
  /* Rise up from the tailgate to the dormer, then reverse the same move
     into the blue hour. Both directions meet at the upper window. */
  const windowPose = this._pose(1,152,-201,.5,this._isWide ? .49 : .63,141);
  if (T < 3.16) cam = this._mixPose(C,C2,ease(ramp(2.55,3.16,T)));
  else if (T < 4.36) cam = this._mixPose(C2,windowPose,ease(ramp(3.16,3.55,T)));
  else if (T < 4.6) cam = this._mixPose(windowPose,E,ease(ramp(4.36,4.6,T)));
  else cam = this._mixPose(E,E2,ease(ramp(4.6,4.97,T)));
}
this._cam = cam;
/* In the first shot the sun clears the tree line, then follows the day.
   Keep the disc, its reflection and the light on the house in sync. */
const dawn = 1 - ease(ramp(1, 1.9, T));
const skyY = H * (0.77 - this._L.sy);
const canopy = this._pt(0.84, 0, -290)[1];
/* The compact layout has a button and a promise over the left of the
   sky. Mirror the path of the sun and its cast shadows to clear them. */
if (!this._isWide) {
  this._L.sx = 1 - this._L.sx + 0.075 * dawn;
  this._L.shDir *= -1;
}
const rise = canopy - W * (0.145 - intro * 0.15);
this._sunY = skyY + (Math.max(H * 0.18, rise) - skyY) * dawn;
this._dawn = dawn;

const aD = ease(ramp(3.405, 3.56, T)) * (1 - ease(ramp(4.36, 4.535, T)));
this._screen(ctx);
ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
ctx.clearRect(0, 0, W, Hc);
if (aD < 1) {
this._sky(ctx, W, H, t);
this._world(ctx, W, H, t, T);
this._fx(ctx, W, H, t, T);
if (T < 1.8) this._mist(ctx, W, H);
this._bough(ctx, W, t, intro, T);
if (T < 1.45 && this._isWide) this._signals(ctx, t, mia, spex, 1 - ease(ramp(1,1.45,T)));
if (T > 1.5 && T < 2.25) this._reception(ctx, W, H, t, T);
if (T > 2.5 && T < 3.56) this._office(ctx, W, H, t, T);
if (T > 4.5) this._pagesE(ctx, W, H, t, T);
}
if (aD >= 1) {
this._shotD(ctx, W, H, t, T);
} else if (aD > 0) {
/* Reveal the rafters through a gable-shaped aperture. Clip the actual
   drawing to the roofline, avoiding a second full-size backing canvas. */
const [x,y] = this._pt(1,152,-201);
const r = aD * Math.max(W, Hc+W*.62);
const outline = [[x-r,y-r*.32],[x,y-r],[x+r,y-r*.32],[x+r,y+r],[x-r,y+r]];
ctx.save(); this._screen(ctx);
this._poly(ctx,outline); ctx.clip();
this._shotD(ctx,W,H,t,T);
ctx.restore();
this._screen(ctx);
ctx.save();
this._poly(ctx,outline);
ctx.strokeStyle=this._rgba([255,220,156], Math.sin(aD*Math.PI)*.8);
ctx.lineWidth=2; ctx.stroke();
ctx.restore();
}
this._screen(ctx);
const vg = ctx.createRadialGradient(W / 2, Hc * 0.56, Hc * 0.34, W / 2, Hc * 0.56, Hc * 0.82);
vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.24)');
ctx.fillStyle = vg; ctx.fillRect(0, 0, W, Hc);
/* The colour of the film's last row, for _bars: the street in the light of the hour, or the dark the attic
   ends in in the Spex scene (a little darker still under the darkened corners).
   Stepped by fours, so that the page's grounds are repainted now and then and not at every pixel of scroll. */
const step = (v) => Math.max(0, Math.min(255, Math.round(v / 4) * 4));
const street = this._rgb(this._P.street2, 0.3), attic = this._atticGround || [34, 33, 37];
this._groundCol = 'rgb(' + [0, 1, 2].map((i) => step(street[i] + (attic[i] * 0.92 - street[i]) * aD)).join(', ') + ')';
}

_sky(ctx, W, H, t) {
const L = this._L, Hc = this._Hc || H;
this._screen(ctx);
const sx = W * L.sx, sy = this._sunY;
const hy = Math.max(H * 0.5, Math.min(H, this._pt(1, 0, -60)[1]));
const g = ctx.createLinearGradient(0, 0, 0, hy);
g.addColorStop(0, this._rgba(L.top));
if (this._dawn) {
  const blue = this._isWide ? [105,178,221] : [151, 199, 230];
  g.addColorStop(0.18, this._rgba(L.top.map((v, i) => v + (L.mid[i] - v) * 0.31 * (1 - this._dawn) + (blue[i] - v) * this._dawn)));
}
g.addColorStop(0.58, this._rgba(L.mid));
g.addColorStop(1, this._rgba(L.hor));
ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hc);

if (L.stars > 0.01) {
  ctx.save();
  for (let i = 1; i <= 68; i++) {
    const rx = Math.abs((Math.sin(i * 127.1) * 43758.5453) % 1);
    const ry = Math.abs((Math.sin(i * 311.7) * 43758.5453) % 1);
    const tw = 0.74 + 0.26 * Math.sin(t * 1.3 + i);
    ctx.fillStyle = this._rgba([255, 246, 216], L.stars * tw * (1 - ry * 0.65));
    const r = i % 9 ? 1.1 : 2;
    ctx.fillRect(rx * W, ry * hy * 0.68, r, r);
  }
  /* A crescent, cut with a second arc rather than an opaque sky-coloured disc. */
  ctx.translate(W * 0.78, H * 0.188);
  ctx.globalAlpha = L.stars;
  this._halo(ctx, 0, 0, W * 0.115, [171, 206, 255], 0.22);
  const r = W * 0.031;
  ctx.fillStyle = '#FFF1CF'; ctx.beginPath();
  ctx.arc(0, 0, r, 0.60, 4.58);
  ctx.arc(r * 0.696, -r * 0.43, r, 4.58 - 0.84, 0.60 + 0.84, true);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
if (L.stars < 0.98) {
  ctx.save(); ctx.globalAlpha = 1 - L.stars;
  this._halo(ctx, sx, sy, W * 0.54, L.sun, 0.57 * L.glow);
  this._halo(ctx, sx, sy, W * 0.20, [255, 240, 183], 0.96 * L.glow);
  ctx.fillStyle = '#FFFBE6'; ctx.beginPath(); ctx.arc(sx, sy, W * 0.042, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* Long, scalloped banks at three depths. Keep the first strip of blue
   uninterrupted on the phone, where it meets the browser chrome. */
const banks = [[0.06, 0.19, 0.56, 0.65], [0.80, 0.29, 0.71, 1], [0.45, 0.112, 0.32, 0.46],
               [0.30, 0.40, 0.37, 0.64], [1.23, 0.23, 0.48, 0.83], [1.53, 0.36, 0.58, 1.13]];
for (let i = 0; i < banks.length; i++) {
  const b = banks[i], depth = b[3];
  const x = ((b[0] + 0.5 + t * 0.005 * depth - this._cam.x * this._cam.z * depth * 0.12 / W) % 2 - 0.5) * W;
  const size = b[2] * W;
  if (x > -size * 0.62 && x < W + size * 0.62)
    this._cloud(ctx, x, H * b[1], size, i);
}
if (this._dawn > 0.01) {
  ctx.save(); ctx.globalAlpha=this._dawn*.78;
  ctx.beginPath();ctx.arc(sx,sy,W*.041,0,Math.PI*2);
  ctx.fillStyle='#fffef7';ctx.fill();ctx.restore();
  this._birds(ctx,W,H,t);
}
}

_halo(ctx, x, y, r, color, alpha) {
const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
glow.addColorStop(0, this._rgba(color, alpha));
glow.addColorStop(0.4, this._rgba(color, alpha * 0.42));
glow.addColorStop(1, this._rgba(color, 0));
ctx.fillStyle = glow; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

_cloud(ctx, x, y, size, i) {
const L = this._L;
ctx.save();
ctx.translate(x, y);
ctx.scale((i % 2 ? -1 : 1) * size, size * (0.55 + (i % 3) * 0.27));
ctx.globalAlpha = (this._isWide ? 0.76 : 0.4) * (1 - L.stars * 0.55);
const body = ctx.createLinearGradient(0, -0.126, 0, 0.045);
body.addColorStop(0, this._rgba(L.cloud, 0.54));
body.addColorStop(0.47, this._rgba(L.cloud, 0.97));
body.addColorStop(0.85, this._rgba(L.cloudSh, 0.43));
body.addColorStop(1, this._rgba(L.cloudSh, 0));
ctx.fillStyle = body;
ctx.beginPath();
ctx.moveTo(-0.53, 0);
ctx.bezierCurveTo(-0.44, 0, -0.42, -0.028, -0.34, -0.02);
ctx.bezierCurveTo(-0.31, -0.062, -0.23, -0.082, -0.16, -0.06);
ctx.bezierCurveTo(-0.11, -0.16, 0.04, -0.15, 0.093, -0.074);
ctx.bezierCurveTo(0.14, -0.09, 0.21, -0.078, 0.24, -0.037);
ctx.bezierCurveTo(0.31, -0.047, 0.35, -0.011, 0.51, -0.006);
ctx.bezierCurveTo(0.30, 0.018, -0.26, 0.05, -0.53, 0);
ctx.fill();
ctx.fillStyle = this._rgba(L.cloud, 0.75);
ctx.beginPath(); ctx.ellipse(0.24, 0.033, 0.17, 0.006, -0.028, 0, Math.PI * 2); ctx.fill();
ctx.beginPath(); ctx.ellipse(0.41, 0.011, 0.13, 0.003, -0.05, 0, Math.PI * 2); ctx.fill();
ctx.restore();
}

_birds(ctx, W, H, t) {
/* Keep moving silhouettes out of the headline, even on a short phone. */
const flight = ((0.61 + t / 18) % 1) * 1.6 - 0.28;
const y = this._sunY - W * 0.087;
const clear = this._isWide ? 1 : this._ramp(0.075, 0.16, (y - this._heroY) / W);
if (!clear || y < 0) return;
ctx.save();
ctx.globalAlpha = 0.77 * this._dawn * clear;
ctx.fillStyle = '#334257';
for (let i = 0; i < 5; i++) {
  const x = (flight - i * 0.057) * W;
  const flap = Math.sin(t * 4.1 + i * 2.4);
  const dy = (i % 2 ? 0.022 : -0.013) * i + 0.014 * Math.sin(t * 0.9 + i);
  ctx.save(); ctx.translate(x, y + dy * W);
  const s = W * (0.012 + 0.004 * (i % 3));
  ctx.scale(s, s); ctx.rotate(-0.14);
  ctx.beginPath(); ctx.moveTo(-1, -0.35 - 0.43 * flap);
  ctx.quadraticCurveTo(-0.52, -0.50, 0, -0.08);
  ctx.quadraticCurveTo(0.45, -0.52, 1, -0.4 - 0.43 * flap);
  ctx.quadraticCurveTo(0.42, -0.24, 0, 0.15);
  ctx.quadraticCurveTo(-0.50, -0.24, -1, -0.35 - 0.43 * flap); ctx.fill();
  ctx.restore();
}
ctx.restore();
}

/* The same irregular silhouette at different scales forms a stand of
   trees, the lit crowns, and the low planting along the foundation.
   Build its outline once rather than fitting each leaf on every draw. */
_crown(ctx, x, y, w, h) {
if (!this._leaves) {
  this._leaves = [];
  for (let i = 0; i < 56; i++) {
    const a = i * Math.PI / 28;
    const r = 1 + 0.10 * Math.sin(5 * a) + 0.07 * Math.cos(9 * a) + (i % 2 ? 0.178 : -0.035);
    this._leaves.push([r * Math.cos(a), r * Math.sin(a)]);
  }
}
const pts = this._leaves;
ctx.moveTo(x + pts[0][0] * w, y + pts[0][1] * h);
for (let i = 1; i < pts.length; i += 2) {
  const next = pts[(i + 1) % pts.length];
  ctx.quadraticCurveTo(x + pts[i][0] * w, y + pts[i][1] * h, x + next[0] * w, y + next[1] * h);
}
ctx.closePath();
}

_canopy(ctx, x, y, r, base, depth, hx) {
const L = this._L;
const foliage = ctx.createLinearGradient(x, y - r, x, y + r);
foliage.addColorStop(0, this._c(base, 0.16, depth));
foliage.addColorStop(1, this._c(base, 1.15, 0.17));
ctx.fillStyle = foliage;
ctx.beginPath();
this._crown(ctx, x, y, 1.06 * r, r);
ctx.fill();
ctx.fillStyle = this._c([150, 171, 87], 0.1, depth, 0.32);
ctx.beginPath();
this._crown(ctx, x + hx * 0.34 * r, y - 0.57 * r, r * 0.6, r * 0.54);
this._crown(ctx, x + hx * 0.96 * r, y - 0.18 * r, r * 0.47, r * 0.41);
ctx.fill();
ctx.fillStyle = this._rgba(L.sun, 0.16 * (1 - L.win));
ctx.beginPath();
this._crown(ctx, x + hx * 0.52 * r, y - 0.91 * r, r * 0.34, r * 0.18);
ctx.fill();
/* Broken edges of the crown catch the morning light. Group by shade. */
for (let n=0;n<3;n++){
  ctx.fillStyle=n===2 ? this._rgba(L.sun,.19*(1-L.win)) : this._c(n ? [140,168,85] : base,.26,depth,.62);
  ctx.beginPath();
  for (let j=0;j<19;j++){
    const a=2.9*(j/19)+.14;
    const w=r*(.053+.061*Math.cos(j*17+n)*.64);
    const q=r*(1.06-.12*n+.055*Math.sin(a*8+depth*23));
    const px=x+Math.cos(a)*q+hx*r*.12*n, py=y-Math.sin(a)*q;
    ctx.moveTo(px+w,py);ctx.ellipse(px,py,w,w*.87,0,0,Math.PI*2);
  }
  ctx.fill();
}
}

_siding(ctx, x, y, w, h, step) {
ctx.strokeStyle = 'rgba(30,40,50,0.09)'; ctx.lineWidth = 0.9;
ctx.beginPath();
for (let yy = y + step; yy < y + h; yy += step) { ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); }
ctx.stroke();
}

_win(ctx, x, y, w, h, cols, rows) {
const P = this._P, L = this._L;
ctx.fillStyle = this._c(P.trim); ctx.fillRect(x - 5, y - 5, w + 10, h + 11);
const glass = ctx.createLinearGradient(x, y, x, y + h);
glass.addColorStop(0, this._c([42, 62, 87], 0.24));
glass.addColorStop(0.56, this._c([102, 132, 152]));
glass.addColorStop(1, this._c([44, 66, 78]));
ctx.fillStyle = glass; ctx.fillRect(x, y, w, h);
if (L.win > 0) {
  const room = ctx.createLinearGradient(x, y, x, y + h);
  room.addColorStop(0, '#FFBE6D'); room.addColorStop(0.6, '#FFE5A0'); room.addColorStop(1, '#E99551');
  ctx.save(); ctx.globalAlpha = L.win; ctx.fillStyle = room; ctx.fillRect(x, y, w, h); ctx.restore();
}
if (L.win < 0.6) {
ctx.fillStyle = 'rgba(255,255,255,' + (0.12 * (1 - L.win)).toFixed(3) + ')';
this._poly(ctx, [[x, y + h * 0.72], [x + w * 0.5, y], [x + w * 0.8, y], [x, y + h]]); ctx.fill();
} else {
ctx.fillStyle = 'rgba(170,110,50,0.20)'; ctx.fillRect(x, y, w * 0.14, h); ctx.fillRect(x + w * 0.86, y, w * 0.14, h);
}
ctx.fillStyle = this._c(P.trim);
for (let i = 1; i < cols; i++) ctx.fillRect(x + w * i / cols - 1.5, y, 3, h);
for (let j = 1; j < rows; j++) ctx.fillRect(x, y + h * j / rows - 1.2, w, 2.4);
ctx.fillStyle = this._shadow(L.shA * 0.8 * (1 - L.win)); ctx.fillRect(x, y, w, 3 + 4 * L.alt);
ctx.fillStyle = this._shadow(0.25); ctx.fillRect(x - 7, y + h + 6, w + 16, 4);
ctx.fillStyle = this._c(P.trim); ctx.fillRect(x - 8, y + h + 3, w + 16, 3.5);
}

_shutter(ctx, x, y, w, h) {
ctx.fillStyle = this._c(this._P.shutter); ctx.fillRect(x, y, w, h);
ctx.fillStyle = 'rgba(255,255,255,0.10)';
for (let yy = y + 4; yy < y + h - 2; yy += 6) ctx.fillRect(x + 1.5, yy, w - 3, 1.2);
}

_shrub(ctx, x, r, hx, alt) {
const P = this._P;
ctx.fillStyle = this._shadow(0.32);
ctx.beginPath(); ctx.ellipse(x + r * 0.24, 1.5, r * 1.46, r * 0.18, 0, 0, Math.PI * 2); ctx.fill();
const leaf = alt ? P.shrubB : P.shrubA;
const g = ctx.createLinearGradient(0, -r * 1.38, 0, 1);
g.addColorStop(0, this._c(leaf));
g.addColorStop(1, this._c(leaf, 1.32));
ctx.fillStyle = g;
ctx.beginPath();
this._crown(ctx, x, -r * 0.55, r * 1.15, r * 0.67);
ctx.fill();
ctx.fillStyle = this._c([192, 192, 98], 0.12, 0, 0.46);
ctx.beginPath();
this._crown(ctx, x + hx * r * 0.26, -r, r * 0.62, r * 0.24);
ctx.fill();
}

/* Perspective shifts across the return walls as the camera moves from
   the cab to the rear of the truck. The window is also the point of
   entry for the cut to the attic. */
_dormer(ctx) {
const P = this._P, L = this._L;
const color = (m,s) => this._c(m,s);
const plane = (p,fill) => {ctx.fillStyle=fill; this._poly(ctx,p); ctx.fill();};
const beam = (p,width,stroke) => {
  ctx.beginPath(); ctx.moveTo(...p[0]);
  for (let i=1; i<p.length; i++) ctx.lineTo(...p[i]);
  ctx.lineWidth=width; ctx.strokeStyle=stroke; ctx.stroke();
};
const side = Math.max(-14,Math.min(32, (152-this._cam.x)*.134));
const dir = side < 0 ? -1 : 1;
ctx.save(); ctx.translate(152,-207); ctx.lineJoin='miter'; ctx.lineCap='butt';
plane([[-48,36],[48,36],[57+side+L.shDir*15,-23],[side-45,-23]],this._shadow(.48));
plane([[-48,36],[48,36],[48,-14],[0,-55],[-48,-14]],color(P.siding2));
plane([[dir*47,36],[dir*47+side,-14],[dir*47+side,-26],[dir*47,-16]],color(P.siding2,.93));
for (let x=-42;x<48;x+=9) {
  const top = Math.abs(x)*.8-50;
  ctx.fillStyle=color(P.trim,.3); ctx.fillRect(x,top,2,34-top);
  ctx.fillStyle=this._shadow(.17); ctx.fillRect(x+2,top,1,34-top);
}
ctx.fillStyle=color(P.trim);
for(let x of [-48,42]) ctx.fillRect(x,-14,6,50);
plane([[-48,-13],[0,-56],[48,-13],[48,3],[3,-36],[-48,0]],this._shadow(.27));
plane([[0,-67],[side,-64],[dir*62+side,-25],[dir*62,-12]],color(P.roof,.56));
for(let i=1;i<6;i++) beam([[dir*i*10,-66+i*8.7],[dir*i*10+side,-64+i*6.4]],1.1,this._shadow(.5));
beam([[-62,-11],[0,-65],[62,-11]],7,color(P.roofEdge));
beam([[-59,-6],[0,-56],[59,-6]],7,color(P.trim));
beam([[-57,-2],[0,-51],[57,-2]],2,color([180,128,85]));
ctx.fillStyle=color(P.trim); ctx.fillRect(-49,31,98,5);
this._win(ctx,-28,-12,56,38,2,2);
ctx.fillStyle=color(P.trim);
ctx.fillRect(-14,-12,1.3,38); ctx.fillRect(13,-12,1.3,38);
ctx.fillStyle=this._shadow(.34); ctx.fillRect(-50,36,100,3);
ctx.fillStyle=color(P.shutter); ctx.beginPath(); ctx.arc(0,-31,6.5,0,Math.PI*2); ctx.fill();
ctx.strokeStyle=color(P.trim); ctx.lineWidth=2.6; ctx.stroke();
ctx.restore();
}

/* Cedar king post and paired carriage doors, lit under the eave. */
_carriage(ctx) {
const P=this._P, L=this._L;
const c=(m,s)=>this._c(m,s);
ctx.save();
ctx.translate(-245,0);
const wood = [172,103,57], highlight=[243,186,123];
const strut = (x,y,toX,toY) => {
  ctx.beginPath(); ctx.moveTo(x+3,y+4); ctx.lineTo(toX+3,toY+4);
  ctx.lineWidth=8; ctx.strokeStyle=this._shadow(.25); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(toX,toY);
  ctx.lineWidth=7; ctx.strokeStyle=c(wood); ctx.stroke();
  ctx.lineWidth=1.8; ctx.strokeStyle=c(highlight); ctx.stroke();
};
strut(-91,-167,91,-167); strut(0,-226,0,-165);
strut(-48,-194,-19,-168); strut(48,-194,19,-168);
for (const x of [-77,-20,0,20,77]) {ctx.fillStyle=c(P.box);ctx.beginPath();ctx.arc(x,-167,1.4,0,6.29);ctx.fill();}
ctx.fillStyle=c(P.trim); ctx.fillRect(-122,-109,244,109);
ctx.fillStyle=c(P.roofEdge); ctx.fillRect(-116,-103,232,103);
for(let i=0;i<2;i++){
  const x=-114+115*i;
  const stain=ctx.createLinearGradient(0,-101,0,0);
  stain.addColorStop(0,c(wood,.8)); stain.addColorStop(.4,c([198,136,90])); stain.addColorStop(1,c([139,86,56],.2));
  ctx.fillStyle=stain; ctx.fillRect(x,-101,112,101);
  for(let j=0;j<3;j++) {
    const a=x+5+j*35;
    ctx.fillStyle=c(P.roofEdge); ctx.fillRect(a,-94,32,18);
    ctx.fillStyle=this._glass(); ctx.fillRect(a+1,-93,30,16);
    ctx.fillStyle=c(wood); ctx.fillRect(a+15,-94,2,18);
  }
  for(let j=0;j<2;j++){
    const a=x+5+j*52;
    ctx.fillStyle=this._shadow(.23); ctx.fillRect(a,-70,49,65);
    ctx.fillStyle=stain; ctx.fillRect(a+2,-67,46,61);
    ctx.fillStyle=this._shadow(.21);
    for(let b=1;b<5;b++) ctx.fillRect(a+2+b*9,-67,1,61);
  }
  ctx.fillStyle=c(P.roofEdge);
  ctx.fillRect(x+(i?6:103),-53,3,14);
  for(const y of [-67,-12]) ctx.fillRect(x+(i?94:0),y,18,3);
}
ctx.fillStyle=this._shadow(L.shA); ctx.fillRect(-116,-103,232,8);
ctx.restore();
}

_world(ctx, W, H, t, T) {
const L = this._L, P = this._P, G = this._G, me = this;
const c = (b, sh, dp, a) => me._c(b, sh, dp, a);
const sd = (al) => me._shadow(al);
const hx = (L.sx - 0.5) * 2;
let g;

/* far: neighbours and backyard trees */
this._layer(ctx, 0.9);
ctx.fillStyle = c(P.siding2, 0.25, 0.62); ctx.fillRect(455, -118, 300, 118); ctx.fillRect(-770, -110, 255, 110);
ctx.fillStyle = c(P.roof, 0.15, 0.62);
this._poly(ctx, [[440, -118], [770, -118], [715, -200], [495, -200]]); ctx.fill();
this._poly(ctx, [[-785, -110], [-500, -110], [-550, -190], [-735, -190]]); ctx.fill();
/* A second tree line breaks up the skyline and moves more slowly than
   the maples nearest the house. */
this._layer(ctx, 0.72);
ctx.fillStyle = c([90, 116, 103], 0.2, 1.56);
ctx.beginPath();
for (let i = -7; i <= 7; i++) {
  const x = i * 102;
  if (Math.abs(x - this._cam.x) > W / (1.44 * this._cam.z) + 110) continue;
  this._crown(ctx, x, -245 + 23 * Math.sin(i * 3.7), 99, 84 + 26 * Math.cos(i * 2.1));
}
ctx.fill();
this._layer(ctx, 0.84);
ctx.fillStyle = c(P.treeA, 0.5, 0.5); ctx.fillRect(-1200, -138, 2500, 200);
const trees = [[-625, -169, 98], [-470, -212, 113], [-335, -198, 96], [-218, -167, 72], [-108, -208, 85], [12, -185, 82], [145, -220, 108], [273, -176, 97], [402, -239, 114], [550, -166, 98], [690, -175, 96]];
for (let i = 0; i < trees.length; i++) {
  const tr = trees[i];
  if (Math.abs(tr[0] - this._cam.x) > W / (1.68 * this._cam.z) + 1.6 * tr[2]) continue;
  this._canopy(ctx, tr[0] + Math.sin(t * 0.65 + i * 1.7) * 1.9, tr[1], tr[2], i % 2 ? P.treeA : P.treeB, 0.5, hx);
}

/* the house */
this._layer(ctx, 1);
const fence = (x0, x1) => {
ctx.fillStyle = c(P.fence, 0.15, 0.12); ctx.fillRect(x0, -64, x1 - x0, 64);
ctx.strokeStyle = 'rgba(60,40,20,0.18)'; ctx.lineWidth = 0.8;
ctx.beginPath();
for (let x = x0; x <= x1; x += 9) { ctx.moveTo(x, -64); ctx.lineTo(x, 0); }
ctx.stroke();
ctx.fillStyle = c(P.fence, 0.45, 0.12); ctx.fillRect(x0, -66, x1 - x0, 3.5);
};
fence(290, 700); fence(-800, -400);

ctx.fillStyle = c(P.siding); ctx.fillRect(-90, -140, 380, 140);
this._siding(ctx, -90, -140, 380, 140, 9);
ctx.fillStyle = c(P.found, 0.2); ctx.fillRect(-90, -5, 380, 5);
if (L.shDir > 0.2) {
const sw = Math.min(46, 14 * L.shDir);
g = ctx.createLinearGradient(-90, 0, -90 + sw, 0);
g.addColorStop(0, sd(L.shA)); g.addColorStop(1, sd(0));
ctx.fillStyle = g; ctx.fillRect(-90, -140, sw, 140);
}
const es = 9 + 20 * L.alt;
g = ctx.createLinearGradient(0, -139, 0, -139 + es);
g.addColorStop(0, sd(L.shA * 1.5)); g.addColorStop(1, sd(0));
ctx.fillStyle = g; ctx.fillRect(-90, -139, 380, es);
this._shutter(ctx, 46, -106, 14, 67); this._shutter(ctx, 170, -106, 14, 67);
this._win(ctx, 62, -106, 106, 66, 3, 2);
this._shutter(ctx, 196, -106, 10, 55); this._shutter(ctx, 258, -106, 10, 55);
this._win(ctx, 208, -106, 48, 54, 1, 2);

ctx.fillStyle = c(P.trim); ctx.fillRect(-67, -111, 60, 111);
ctx.fillStyle = c(P.door, 0.1); ctx.fillRect(-61, -105, 48, 105);
ctx.fillStyle = this._glass(); ctx.fillRect(-52, -96, 30, 26);
ctx.fillStyle = this._rgba(L.mid,.18);
this._poly(ctx,[[-52,-75],[-36,-96],[-27,-96],[-46,-70],[-52,-70]]);ctx.fill();
ctx.fillStyle = c(P.door, 0.1); ctx.fillRect(-37.7, -96, 1.4, 26); ctx.fillRect(-52, -83.7, 30, 1.4);
ctx.strokeStyle = sd(0.24); ctx.lineWidth = 1;
ctx.strokeRect(-53, -62, 13.5, 24); ctx.strokeRect(-35.5, -62, 13.5, 24); ctx.strokeRect(-53, -33, 13.5, 26); ctx.strokeRect(-35.5, -33, 13.5, 26);
ctx.fillStyle = '#D8C7A0'; ctx.beginPath(); ctx.arc(-18.5, -50, 2, 0, 6.2832); ctx.fill();
ctx.fillStyle = sd(L.shA * 0.9); ctx.fillRect(-61, -105, 48, 4 + 6 * L.alt);
ctx.fillStyle = c(P.shutter); this._rr(ctx, -79, -99, 6, 11, 1.5); ctx.fill();

ctx.fillStyle = c(P.roof); this._poly(ctx, [[-100, -146], [308, -146], [286, -244], [-78, -244]]); ctx.fill();
g = ctx.createLinearGradient(0, -244, 0, -146);
g.addColorStop(0, 'rgba(255,255,255,' + (0.10 + 0.08 * L.alt).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
ctx.fillStyle = g; this._poly(ctx, [[-100, -146], [308, -146], [286, -244], [-78, -244]]); ctx.fill();
/* The shingle courses keep their stagger as the lens comes in. */
for(let i=0;i<3;i++){
  ctx.fillStyle=['#ffffff0c','#0a173224','#819dbb12'][i];
  for(let n=0;n<17;n++){
    const y=-236+10*(n%10), x=-65+(y+236)%30+((n*7+3*i)%11)*30;
    ctx.fillRect(x,y-8,29,8);
  }
}
ctx.strokeStyle = 'rgba(0,0,0,0.24)'; ctx.lineWidth = 0.9;
ctx.beginPath();
for (let y = -236; y < -146; y += 10) {
  const u = (y + 244) / 98;
  ctx.moveTo(-78 - 22 * u, y); ctx.lineTo(286 + 22 * u, y);
  for (let x = -65 + (y + 236) % 30; x < 286; x += 30) {
    ctx.moveTo(x, y); ctx.lineTo(x + (110 - x) * 0.01, y - 8.5);
  }
}
ctx.stroke();
ctx.save(); ctx.translate(32,0);
ctx.fillStyle = sd(0.35);
this._poly(ctx, [[204, -210], [236, -210], [236 + L.shDir * 23, -226], [204 + L.shDir * 23, -226]]); ctx.fill();
ctx.strokeStyle = c(P.roofEdge); ctx.lineWidth = 4;
ctx.beginPath(); ctx.moveTo(201, -210); ctx.lineTo(239, -210); ctx.stroke();
ctx.strokeStyle = c(P.roofEdge); ctx.lineWidth = 3;
ctx.beginPath(); ctx.moveTo(-78, -244); ctx.lineTo(286, -244); ctx.stroke();
ctx.fillStyle = c(P.brick); ctx.fillRect(204, -268, 32, 58);
ctx.fillStyle = c(P.brick, 0.9); ctx.fillRect(226, -268, 10, 58);
ctx.fillStyle = c(P.trim, 0.1, 0, 0.31);
for (let y = -263; y < -210; y += 6) {
  ctx.fillRect(204, y, 32, 0.8);
  for (let x = 208 + (y + 263) % 12; x < 236; x += 12) ctx.fillRect(x, y - 5, 0.8, 5);
}
ctx.fillStyle = c(P.roofEdge); ctx.fillRect(207, -282, 9, 10); ctx.fillRect(223, -282, 9, 10);
ctx.fillStyle = c(P.metalD); ctx.fillRect(206, -282, 11, 2); ctx.fillRect(222, -282, 11, 2);
ctx.fillStyle = c(P.found); ctx.fillRect(200, -273, 40, 6);
ctx.restore();
this._dormer(ctx);
ctx.fillStyle = c(P.trim); ctx.fillRect(-100, -147, 408, 8);
ctx.fillStyle = sd(0.32); ctx.fillRect(-100, -140.5, 408, 2.5);
ctx.fillStyle = c(P.trim, 0.36); ctx.fillRect(278, -139, 7, 139);
ctx.fillStyle = sd(0.23); ctx.fillRect(284, -139, 3, 139);
for (let y = -117; y < -15; y += 64) ctx.fillRect(277, y, 9, 2);
ctx.fillStyle = sd(L.shA * 0.9);
this._poly(ctx, [[-90, -140], [-30, -140], [-62, -123], [-63 + L.shDir * 11, 0], [-90, 0]]); ctx.fill();

/* The front of the garage sits a little closer than the rest of the
   house. Project its return wall and the two planes of the roof. */
const depthX = Math.max(12,Math.min(59,28+(this._cam.x+25)*.108));
const dy = Math.max(1,Math.min(6,-this._cam.y*.035));
ctx.fillStyle=c(P.siding,1);
this._poly(ctx,[[-90,-139],[-90-depthX,-128+dy],[-90-depthX,dy],[-90,0]]); ctx.fill();
ctx.fillStyle=c(P.roof,.5);
this._poly(ctx,[[-245,-243],[-245-depthX,-243+dy],[-67-depthX,-126+dy],[-67,-126]]); ctx.fill();
for(let i=1;i<12;i++){
  const x=-245+i*14.85,y=-243+i*9.75;
  ctx.strokeStyle=sd(.32); ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-depthX,y+dy); ctx.stroke();
}
ctx.save(); ctx.translate(-depthX,dy);

ctx.fillStyle = c(P.siding2); ctx.fillRect(-400, -130, 310, 130);
this._siding(ctx, -400, -130, 310, 130, 9);
ctx.fillStyle = c(P.found, 0.2); ctx.fillRect(-400, -5, 310, 5);
ctx.fillStyle = c(P.shake); this._poly(ctx, [[-408, -128], [-82, -128], [-245, -229]]); ctx.fill();
for(let x=-395;x<-90;x+=12){
  const y=-228+Math.abs(x+245)*.63;
  ctx.fillStyle=c(P.trim,.14); ctx.fillRect(x,y,2.8,-128-y);
  ctx.fillStyle=sd(.17); ctx.fillRect(x+2.8,y,1,-128-y);
}
ctx.fillStyle=sd(.23);
this._poly(ctx,[[-400,-130],[-245,-232],[-90,-130],[-90,-118],[-245,-212],[-400,-116]]); ctx.fill();
ctx.fillStyle = c(P.trim); ctx.fillRect(-408, -134, 326, 7);
g = ctx.createLinearGradient(0, -127, 0, -127 + es * 0.7);
g.addColorStop(0, sd(L.shA * 1.3)); g.addColorStop(1, sd(0));
ctx.fillStyle = g; ctx.fillRect(-400, -127, 310, es * 0.7);
ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
ctx.strokeStyle = c(P.roofEdge); ctx.lineWidth = 7;
ctx.beginPath(); ctx.moveTo(-423, -126); ctx.lineTo(-245, -243); ctx.lineTo(-67, -126); ctx.stroke();
ctx.strokeStyle = c(P.trim); ctx.lineWidth = 7;
ctx.beginPath(); ctx.moveTo(-416, -123); ctx.lineTo(-245, -234); ctx.lineTo(-74, -123); ctx.stroke();
this._carriage(ctx);
ctx.restore();
for (const x of [-382, -108, -76]) {
  ctx.save();
  if (x !== -76) ctx.translate(-depthX,dy);
  const y = x === -76 ? -94 : -96;
  ctx.fillStyle = sd(0.3); ctx.fillRect(x - 3 + L.shDir * 2, y - 5, 8, 16);
  ctx.fillStyle = c(P.shutter); this._rr(ctx, x - 4, y - 7, 8, 14, 1.7); ctx.fill();
  ctx.fillStyle = this._glass(); ctx.fillRect(x - 2.6, y - 4, 5.2, 8);
  ctx.fillStyle = c(P.roofEdge); ctx.fillRect(x - 5.8, y - 7, 11.6, 2.2);
  if (L.win > 0) {
    const light = ctx.createLinearGradient(x, y, x, y + 74);
    light.addColorStop(0, this._rgba([255, 204, 127], L.win * 0.63));
    light.addColorStop(1, 'rgba(255,162,64,0)');
    ctx.fillStyle = light;
    this._poly(ctx, [[x - 2.6, y + 6], [x + 2.6, y + 6], [x + 21, y + 74], [x - 21, y + 74]]); ctx.fill();
  }
  ctx.restore();
}

/* ground: lawn, drive, walk, sidewalk, curb, street */
this._screen(ctx);
const y1 = this._pt(1, 0, 0)[1], y2 = this._pt(G.k, 0, G.swT)[1], y3 = this._pt(G.k, 0, G.swB)[1], y4 = this._pt(G.k, 0, G.curb)[1];
g = ctx.createLinearGradient(0, y1, 0, y2);
g.addColorStop(0, c(P.lawnA, 0.1, 0.22)); g.addColorStop(1, c(P.lawnB));
ctx.fillStyle = g; ctx.fillRect(0, y1 - 0.5, W, y2 - y1 + 1);
g = ctx.createLinearGradient(0, y1, 0, y1 + 12 * this._cam.z);
g.addColorStop(0, 'rgba(14,28,18,0.30)'); g.addColorStop(1, 'rgba(14,28,18,0)');
ctx.fillStyle = g; ctx.fillRect(0, y1, W, 12 * this._cam.z);
ctx.fillStyle = c(P.drive);
this._poly(ctx, [this._pt(1, -364-depthX, 0), this._pt(1, -126-depthX, 0), this._pt(G.k, -150, G.swT), this._pt(G.k, -436, G.swT)]); ctx.fill();
ctx.fillStyle = c(P.walk);
this._poly(ctx, [this._pt(1, -60, 0), this._pt(1, -14, 0), this._pt(G.k, 4, G.swT), this._pt(G.k, -56, G.swT)]); ctx.fill();
ctx.fillStyle = c(P.sidewalk); ctx.fillRect(0, y2 - 0.5, W, y3 - y2 + 1);
ctx.strokeStyle = 'rgba(40,40,40,0.14)'; ctx.lineWidth = 1;
ctx.beginPath();
for (let x = -1240; x < 1300; x += 62) { const p = this._pt(G.k, x, G.swT), q = this._pt(G.k, x - 3, G.swB); if (q[0] < -20 || p[0] > W + 20) continue; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
ctx.stroke();
ctx.fillStyle = c(P.curbTop); ctx.fillRect(0, y3 - 0.5, W, (y4 - y3) * 0.5 + 0.5);
ctx.fillStyle = c(P.curbFace, 0.3); ctx.fillRect(0, y3 + (y4 - y3) * 0.5, W, (y4 - y3) * 0.5 + 0.5);
g = ctx.createLinearGradient(0, y4, 0, Math.max(y4 + 1, H));
g.addColorStop(0, c(P.street)); g.addColorStop(1, c(P.street2, 0.3));
ctx.fillStyle = g; ctx.fillRect(0, y4, W, Math.max(0, (this._Hc || H) - y4) + 2);
if (y4 < H && this._dawn > 0) {
  ctx.save();
  const y=y4+(H-y4)*.29;
  ctx.translate(W*L.sx,y); ctx.scale(1,.34);
  this._halo(ctx,0,0,W*.37,[255,197,131],.22*this._dawn);
  ctx.restore();
}

/* things standing on the ground in front of the house */
this._layer(ctx, 1);
ctx.fillStyle = c(P.walk, 0.2); ctx.fillRect(-76, -6, 78, 8);
ctx.fillStyle = c(P.curbTop); ctx.fillRect(-76, -7, 78, 2.2);
const shrubs = [[-386-depthX, 26, 0], [-112-depthX, 22, 1], [-8, 15, 0], [44, 20, 1], [112, 27, 0], [186, 23, 1], [268, 26, 0]];
for (let i = 0; i < shrubs.length; i++) { ctx.save(); ctx.translate(0, 2); this._shrub(ctx, shrubs[i][0], shrubs[i][1], hx, shrubs[i][2]); ctx.restore(); }
this._planting(ctx,t);
ctx.strokeStyle = sd(L.shA * 0.7); ctx.lineWidth = 2;
ctx.beginPath(); ctx.moveTo(24 + L.shDir * 2.5, 0); ctx.lineTo(24 + L.shDir * 2.5, -139); ctx.moveTo(37 + L.shDir * 2.5, 0); ctx.lineTo(37 + L.shDir * 2.5, -139); ctx.stroke();
ctx.strokeStyle = c(P.ladder, 0.15); ctx.lineWidth = 2.3; ctx.lineCap = 'butt';
ctx.beginPath(); ctx.moveTo(20, 2); ctx.lineTo(20, -164); ctx.moveTo(33, 2); ctx.lineTo(33, -164); ctx.stroke();
ctx.lineWidth = 1.5;
ctx.beginPath();
for (let y = -8; y > -160; y -= 12.5) { ctx.moveTo(20, y); ctx.lineTo(33, y); }
ctx.stroke();
this._vent(ctx);
if (T < 3.6) this._roofGuy(ctx, t);

/* A tree outside the shot shades part of the façade. The breeze moves
   this shadow and the near branch on the same beat. */
if (T<1.55 || T>4.52) {
  ctx.save();
  ctx.globalAlpha=(1-this._ease(this._ramp(1.08,1.55,T)) + this._ease(this._ramp(4.52,4.95,T)))*.16;
  ctx.fillStyle='#0a1f38';
  ctx.beginPath();
  for(let j=0;j<14;j++){
    const x=-392+13*j+4*Math.sin(.95*t+j*.25);
    this._crown(ctx,x,-113+j*11+15*Math.sin(j*3.4),49+9*Math.sin(j),36);
  }
  ctx.fill();
  ctx.restore();
}
this._mailbox(ctx);
this._truck(ctx, t, T);
}

/* The outside of the same pipe we see from underneath in the attic. */
_vent(ctx) {
const P = this._P;
ctx.save(); ctx.translate(40, -160);
ctx.fillStyle = this._shadow(0.42);
this._poly(ctx, [[-7, 2], [7, 2], [7 + this._L.shDir * 11, -6], [-4, -6]]); ctx.fill();
ctx.fillStyle = this._c(P.roofEdge);
this._poly(ctx, [[-9, 2], [9, 2], [6, -5], [-6, -5]]); ctx.fill();
const pipe = ctx.createLinearGradient(-4, 0, 4, 0);
pipe.addColorStop(0, this._c(P.metal)); pipe.addColorStop(0.28, this._c(P.trim));
pipe.addColorStop(1, this._c(P.metalD, 0.85));
ctx.fillStyle = pipe; ctx.fillRect(-3.6, -23, 7.2, 22);
ctx.fillStyle = this._c(P.box);
ctx.beginPath(); ctx.ellipse(0, -23, 3.6, 1.15, 0, 0, Math.PI * 2); ctx.fill();
this._rr(ctx, -5, -5.5, 10, 6, 1.5); ctx.fill();
ctx.restore();
}

_roofGuy(ctx, t) {
const P = this._P, c = (b, sh) => this._c(b, sh);
const dot = (x, y, r, col) => {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
};
const limb = (points, width, col) => {
  ctx.lineWidth = width; ctx.strokeStyle = col; ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
};
ctx.save(); ctx.translate(78, -147); ctx.scale(1.11,1.11);
ctx.lineCap = 'round'; ctx.lineJoin = 'round';
ctx.fillStyle = this._shadow(0.48);
ctx.beginPath(); ctx.ellipse(0, -2.5, 27, 2.9, 0, 0, Math.PI * 2); ctx.fill();
const shift = this._L.shDir * 17;
this._poly(ctx, [[-13, -2], [17, -2], [shift + 3, -12], [shift - 14, -13], [shift - 25, -9]]); ctx.fill();

/* The knee, boot and supporting hand stay planted. The reach is driven
   from the hip, so the head follows the shoulders as he checks the seal. */
const reach = this._ease((1 - Math.cos(t * 1.34 + 0.6)) * 0.5);
const tilt = -0.38 - 0.24 * reach;
const shoulderX = -2 + 19 * Math.sin(tilt), shoulderY = -14 - 19 * Math.cos(tilt);
limb([-1, -13, -13, -6, 11, -5], 9, c(P.jeans, 0.45));
limb([12, -5, 19, -7, 22, -4], 6.4, c(P.tire));
limb([15, -1.6, 24, -1.6], 1.8, c(P.box));
limb([0, -15, -11, -6, 9, -6], 7.4, c(P.jeans));
limb([-11, -5, 6, -5], 0.95, c(P.metalD, 0.6));
limb([shoulderX - 2, shoulderY + 1, -20, -18, -22, -5], 5, c(P.cap, 0.75));
limb([-22, -4, -25, -3], 4.2, c(P.skin, 0.35));

ctx.save(); ctx.translate(-2, -14); ctx.rotate(tilt);
ctx.fillStyle = c(P.cap); this._rr(ctx, -8, -23, 16, 27, 5); ctx.fill();
ctx.fillStyle = c(P.vest);
this._poly(ctx, [[-8.4, 1], [-7.3, -20], [-3.5, -24], [5.3, -23], [8, -19], [9, 1]]); ctx.fill();
ctx.fillStyle = c(P.trim); ctx.fillRect(2.5, -22.5, 2.6, 16);
ctx.fillRect(-8, -9, 16.5, 2.6);
ctx.fillStyle = c(P.bumper); ctx.fillRect(-8, 0, 16, 2.2);
ctx.fillStyle = c(P.skin, 0.28); ctx.fillRect(-4.2, -27, 6.4, 5);
ctx.translate(-1.5, -30); ctx.rotate(0.04 - 0.14 * reach);
dot(0, 0, 6.3, c(P.skin));
ctx.fillStyle = c(P.skin);
this._poly(ctx, [[-5.5, -0.5], [-7.6, 2.4], [-4.4, 3.1]]); ctx.fill();
ctx.fillStyle = c(P.hair);
this._poly(ctx, [[-1, -3], [6.5, -3], [6, 2.5], [3, 5], [1, 2]]); ctx.fill();
dot(1, 0.7, 1.5, c(P.skin, 0.28));
dot(-4.3, -0.1, 0.65, c(P.box));
ctx.fillStyle = c(P.cap); ctx.beginPath(); ctx.arc(0, -1.6, 6.7, Math.PI, 0); ctx.fill();
limb([-10.5, -1.8, 6.1, -1.8], 2.1, c(P.cap));
limb([-5, -6, -2, -7], 1.1, c(P.metal));
ctx.restore();
const handX = -29 + 4.4 * (1 - reach), handY = -15 - 4.8 * (1 - reach);
limb([shoulderX, shoulderY, shoulderX - 3, -19, handX + 2.1, handY], 5.6, c(P.cap));
limb([handX + 1, handY, handX - 1.2, handY + 0.4], 4.4, c(P.skin));
ctx.restore();
}

/* The Keystone from assets/favicon.svg in local coordinates. */
_mark(ctx, x, y, size, ink) {
ctx.save(); ctx.translate(x, y); ctx.scale(size / 32, size / 32);
ctx.fillStyle = ink; ctx.beginPath();
ctx.arc(16, 16, 16, -0.189, 0.063, true);
ctx.lineTo(18, 17); ctx.lineTo(18, 21); ctx.lineTo(23, 21); ctx.lineTo(23, 25);
ctx.lineTo(9, 25); ctx.lineTo(9, 13); ctx.lineTo(16, 6); ctx.lineTo(23, 13);
ctx.closePath(); ctx.fill(); ctx.restore();
}

/* Near and far corners of the pickup. The angle of the windscreen
   changes as the camera tracks past the driver's door. */
_truckNose(ctx) {
const P=this._P, L=this._L;
const depth=Math.min(37,Math.max(11,18+(this._cam.x+55)*.103));
const c=(m,s)=>this._c(m,s);
const surface=(points,fill)=>{ctx.fillStyle=fill;this._poly(ctx,points);ctx.fill();};
ctx.save();
ctx.fillStyle=c(P.tire,.7);
ctx.beginPath();ctx.ellipse(50-depth,-22,16,17,0,0,Math.PI*2);ctx.fill();
surface([[3,-16],[0,-46],[11,-52],[75,-57],[100,-91],[108,-93],[109-depth,-95],[96-depth,-91],[68-depth,-61],[12-depth,-55],[-depth,-48],[-depth,-22]],c(P.truck,.21));
const glass=ctx.createLinearGradient(0,-93,0,-55);
glass.addColorStop(0,c([32,51,72])); glass.addColorStop(.8,c([86,118,139])); glass.addColorStop(1,c([49,75,88]));
surface([[71-depth,-61],[97-depth,-89],[98,-89],[72,-58]],glass);
surface([[76-depth,-63],[96-depth,-87],[103-depth,-87],[82-depth,-62]],this._rgba(L.mid,.44));
surface([[1,-46],[-depth+1,-48],[12-depth,-55],[68-depth,-61],[75,-57],[13,-51]],c(P.trim));
surface([[1,-42],[-depth,-44],[-depth,-24],[3,-21]],c(P.bumper,.5));
for(let i=0;i<4;i++) surface([[-depth+2,-41+4*i],[1,-39+4*i],[1,-38+4*i],[-depth+2,-40+4*i]],c(P.metal));
surface([[2,-27],[-depth-1,-30],[-depth-1,-22],[3,-17]],c(P.tire));
surface([[2,-27],[-depth-1,-30],[-depth-1,-27],[3,-24]],c(P.metal));
ctx.fillStyle='#ffde9c'; this._rr(ctx,-depth,-48,4.8,7,1.4);ctx.fill();
surface([[-5,-47],[6,-47],[6,-40],[-5,-41]],'#fff4d3');
ctx.fillStyle=c(P.bumper); this._rr(ctx,-depth/2-3,-37,7,5,2);ctx.fill();
ctx.fillStyle=c(P.trim); this._rr(ctx,-depth/2-1,-36,3,3,1);ctx.fill();
ctx.restore();
}

/* Small pools of shadow, varied plant heights and a path through
   the garden tie the house to the curb. */
_planting(ctx,t) {
const P=this._P, L=this._L, c=(m,s)=>this._c(m,s);
ctx.save();
for (const [x,y,k] of [[-109,5,.86],[-12,7,.68],[64,6,1.16],[152,8,.95],[218,9,1],[264,7,.75]]) {
  ctx.save(); ctx.translate(x,y); ctx.scale(k,k);
  ctx.fillStyle=this._shadow(.2);
  ctx.beginPath();ctx.ellipse(2,0,31,3.8,0,0,2*Math.PI);ctx.fill();
  for(let i=0;i<15;i++){
    const root=(i*17)%41-21;
    const tip=root*1.45+Math.sin(x+i*3.8+t*.86)*4;
    const high=-6-(i*11)%17;
    ctx.fillStyle=c([P.shrubA,P.shrubB,[142,166,70]][i%3],i%2*.64);
    ctx.beginPath();ctx.moveTo(root-2,0);
    ctx.quadraticCurveTo(root-6,high,tip,high);
    ctx.quadraticCurveTo(root+3,high*.74,root+3,.1);ctx.fill();
    if(i%3===1){
      ctx.fillStyle=c(i%2?[255,159,87]:[255,239,202]);
      ctx.beginPath();ctx.ellipse(tip,high,2.7,2.2,-.25,0,6.3);ctx.fill();
    }
  }
  ctx.restore();
}
ctx.restore();
}

_mailbox(ctx) {
const P=this._P, L=this._L, c=(m,s)=>this._c(m,s);
this._layer(ctx,1.16);
ctx.save(); ctx.translate(-126,-7);
ctx.fillStyle=this._shadow(.22);
this._poly(ctx,[[-5,0],[6,0],[L.shDir*43+6,5],[L.shDir*43-8,5]]);ctx.fill();
ctx.fillStyle=c(P.trim);ctx.fillRect(-4,-58,8,58);ctx.fillRect(-22,-46,49,5);
ctx.fillStyle=c(P.trim,.72); ctx.fillRect(2,-41,3,41);
ctx.fillStyle=c(P.trim);this._poly(ctx,[[-2,-29],[-2,-36],[11,-43],[18,-43]]);ctx.fill();
ctx.fillStyle=c(P.roofEdge);
this._rr(ctx,-18,-65,41,19,5);ctx.fill();ctx.fillRect(-18,-55,41,9);
ctx.fillStyle=c([55,80,100]);
this._rr(ctx,-18,-65,14,18,6);ctx.fill();ctx.fillRect(-18,-56,14,9);
ctx.fillStyle=c(P.metal);ctx.fillRect(-13,-63,5,2);
ctx.fillStyle=c([227,83,53]);ctx.fillRect(8,-72,2.2,19);ctx.fillRect(8,-72,9,6);
ctx.fillStyle=c(P.bumper);ctx.fillRect(7,-55,4,4);
ctx.restore();
}

_truck(ctx, t, T) {
const G = this._G, P = this._P, L = this._L, me = this;
const c = (b, sh, dp, a) => me._c(b, sh, dp, a);
const sd = (al) => me._shadow(al);
this._layer(ctx, G.k);
ctx.save();
ctx.translate(G.xF, G.yG);
/* Soft contact under the chassis and a narrower patch under each tyre. */
ctx.save(); ctx.translate(151 + L.shDir * 6, 1.2); ctx.scale(179, 10);
const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
shade.addColorStop(0, sd(0.62)); shade.addColorStop(0.78, sd(0.37)); shade.addColorStop(1, sd(0));
ctx.fillStyle = shade; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
/* tailgate, down */
ctx.fillStyle = c(P.truck, 0.12); this._poly(ctx, [[298, -57], [340, -54], [340, -48], [298, -51]]); ctx.fill();
ctx.fillStyle = c(P.truck, 0.75); this._poly(ctx, [[298, -51], [340, -48], [340, -45.4], [298, -48.4]]); ctx.fill();
ctx.fillStyle = c(P.bumper); ctx.fillRect(39, -24, 208, 11);
ctx.fillStyle = c(P.box); this._rr(ctx, 83, -16, 103, 4, 1.5); ctx.fill();
const wheel = (x) => {
  ctx.save(); ctx.translate(x, -19);
  const disc = (r, fill) => {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  };
  ctx.fillStyle = sd(0.7);
  ctx.beginPath(); ctx.ellipse(0, 19, 22, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c(P.box, 0.5);
  ctx.beginPath(); ctx.arc(0, 0, 25.3, Math.PI, Math.PI * 2); ctx.fill();
  disc(19, c(P.tire, 0.6)); disc(16.5, c(P.box));
  disc(12.5, c(P.tire));
  const rim = ctx.createLinearGradient(0, -11, 0, 11);
  rim.addColorStop(0, c(P.trim)); rim.addColorStop(1, c(P.metalD));
  disc(11.5, rim); disc(9.4, c(P.bumper, 0.7));
  ctx.fillStyle = c(P.rim);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    this._poly(ctx, [[-1.7, -10], [1.7, -10], [1, -2], [-1, -2]]); ctx.fill();
  }
  disc(4.2, c(P.metalD)); disc(2.8, c(P.bumper));
  ctx.restore();
};
this._truckNose(ctx);
wheel(52); wheel(232);
/* body */
const body = () => {
ctx.beginPath();
ctx.moveTo(3, -16); ctx.lineTo(1, -38); ctx.quadraticCurveTo(2, -50, 13, -52);
ctx.lineTo(74, -57); ctx.lineTo(100, -90); ctx.quadraticCurveTo(103, -93, 109, -93);
ctx.lineTo(174, -93); ctx.quadraticCurveTo(181, -93, 181, -86);
ctx.lineTo(182, -58); ctx.lineTo(298, -58); ctx.lineTo(300, -52); ctx.lineTo(300, -18);
ctx.lineTo(258, -16); ctx.arc(232, -19, 25, 0, Math.PI, true);
ctx.lineTo(77, -16); ctx.arc(52, -19, 25, 0, Math.PI, true);
ctx.closePath();
};
let g = ctx.createLinearGradient(0, -93, 0, -16);
g.addColorStop(0, c(P.truck)); g.addColorStop(0.42, c(P.truck, 0.15));
g.addColorStop(0.46, c(P.truck)); g.addColorStop(0.9, c(P.truck, 0.48)); g.addColorStop(1, c(P.truck, 0.87));
ctx.fillStyle = g; body(); ctx.fill();
ctx.strokeStyle = sd(0.20); ctx.lineWidth = 0.8;
ctx.beginPath();
ctx.moveTo(182, -58); ctx.lineTo(182, -18);
ctx.moveTo(142, -90); ctx.lineTo(142, -20);
ctx.moveTo(92, -60); ctx.lineTo(88, -20);
ctx.moveTo(14, -40); ctx.lineTo(298, -40);
ctx.stroke();
/* The cab reflects the sky, even after the house lights turn on. */
const glass = ctx.createLinearGradient(0, -88, 0, -62);
glass.addColorStop(0, c([29, 45, 64])); glass.addColorStop(0.62, c([67, 93, 116])); glass.addColorStop(1, c([36, 55, 72]));
ctx.fillStyle = glass;
this._poly(ctx, [[96, -62], [110, -87.5], [139, -87.5], [139, -62]]); ctx.fill();
this._poly(ctx, [[146, -87.5], [172, -87.5], [176, -62], [146, -62]]); ctx.fill();
ctx.fillStyle = sd(0.6);
this._poly(ctx, [[80, -59.5], [101, -89], [105, -89], [91, -60.5]]); ctx.fill();
this._rr(ctx, 127, -79, 8, 12, 3); ctx.fill();
this._rr(ctx, 122, -69, 13, 7, 2); ctx.fill();
ctx.fillStyle = this._rgba(L.cloud, 0.22);
this._poly(ctx, [[101, -66], [112, -86], [121, -86], [108, -62]]); ctx.fill();
this._poly(ctx, [[147, -71], [156, -87], [166, -87], [152, -62], [147, -62]]); ctx.fill();
/* Light rolls off the shoulder and across the mirror as the camera pushes in. */
ctx.fillStyle = this._rgba(L.sun, 0.64 * L.shade);
ctx.fillRect(96, -59.8, 81, 1.2);
ctx.fillStyle = c(P.bumper); ctx.fillRect(185, -56, 108, 1.4);
ctx.strokeStyle = c(P.metalD, 0.4); ctx.lineWidth = 0.85;
this._rr(ctx, 207, -53, 10.5, 9, 2); ctx.stroke();
/* the phone on the dash, seen through the window: it rings until Mia answers, stays lit through the call,
   and dims once the job is booked */
const ringing = this._ramp(1.57, 1.59, T) * (1 - this._ramp(2.02, 2.1, T));
ctx.fillStyle = '#15171B'; this._rr(ctx, 103.5, -74, 5.2, 9.6, 1.2); ctx.fill();
if (ringing > 0) {
const cu = this._call ? this._callU || 0 : 0;
const taken = this._ease(this._ramp(CALL_BEATS[1], CALL_BEATS[1] + 0.035, cu)), over = this._ease(this._ramp(CALL_BEATS[6], CALL_BEATS[6] + 0.035, cu));
const pulse = (0.72 + 0.28 * Math.sin(t * 9)) * (1 - taken) + taken * (1 - 0.6 * over);
ctx.fillStyle = 'rgba(190,228,255,' + (ringing * pulse).toFixed(3) + ')'; this._rr(ctx, 104.2, -73.2, 3.8, 8, 0.8); ctx.fill();
ctx.globalCompositeOperation = 'lighter';
const gl = ctx.createRadialGradient(106, -69, 0, 106, -69, 26);
gl.addColorStop(0, 'rgba(150,205,255,' + (0.55 * ringing * pulse).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(150,205,255,0)');
ctx.fillStyle = gl; ctx.fillRect(80, -95, 52, 52);
ctx.globalCompositeOperation = 'source-over';
}
/* trim, lights, handles */
ctx.fillStyle = c(P.bumper); this._rr(ctx, 87, -69, 10, 7, 2); ctx.fill();
ctx.fillRect(91, -64, 3.2, 6);
ctx.fillStyle = c(P.truck); this._rr(ctx, 87, -69, 9.6, 3, 1.4); ctx.fill();
this._halo(ctx, 87, -67, 17, [255, 239, 193], this._dawn * 0.55);
ctx.fillStyle = c(P.bumper, 0.2); this._rr(ctx, 126, -55, 9, 2.6, 1.2); ctx.fill(); this._rr(ctx, 160, -55, 9, 2.6, 1.2); ctx.fill();
ctx.fillStyle = c(P.bumper); this._rr(ctx, -2, -27, 13, 10, 3); ctx.fill(); this._rr(ctx, 294, -27, 11, 10, 3); ctx.fill();
ctx.fillStyle = '#FFF4CF'; this._rr(ctx, 1.5, -47, 9, 7, 2); ctx.fill();
ctx.fillStyle = '#B3261E'; this._rr(ctx, 296, -53, 4.2, 13, 1.2); ctx.fill();
ctx.strokeStyle = c(P.bumper); ctx.lineWidth = 2.4;
ctx.beginPath(); ctx.moveTo(182, -58.5); ctx.lineTo(298, -58.5); ctx.stroke();
const ink = c(P.cap, 0.24);
this._mark(ctx, 95, -37.5, 11, ink);
ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
ctx.font = '800 5.2px ' + this._FONT;
ctx.fillText('HOME', 108, -34.5);
ctx.fillText('INSPECTION', 108, -28.9);
/* Recessed wheel arches, running board and paint reflections. */
ctx.strokeStyle=c(P.metalD,.2); ctx.lineWidth=1.7;
for(const x of [52,232]){
  ctx.beginPath(); ctx.arc(x,-19,26.6,Math.PI,Math.PI*2);ctx.stroke();
}
ctx.fillStyle=c(P.metalD);ctx.fillRect(90,-17,95,1.8);
ctx.fillStyle=c(P.cap,.36);ctx.fillRect(91,-15,94,2.7);
ctx.fillStyle=c(P.vest);ctx.fillRect(11,-46,2,6);
ctx.fillStyle=this._rgba([255,255,241],L.shade*.58);ctx.fillRect(19,-49,62,1.5);
ctx.fillStyle=this._rgba([255,255,241],L.shade*.5);ctx.fillRect(224,-54,68,1);
ctx.fillStyle=c(P.metal,.12);ctx.fillRect(296,-50,4,2);
this._halo(ctx,1,-44,19,[255,224,141],.36*(1-L.win));
/* the office on the tailgate: a tablet and a coffee */
ctx.strokeStyle = '#17191D'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
ctx.beginPath(); ctx.moveTo(333.5, -70); ctx.lineTo(338.6, -54.6); ctx.stroke();
ctx.fillStyle = '#17191D'; this._poly(ctx, [[310, -56.2], [333, -54.5], [336, -77], [313, -78.7]]); ctx.fill();
const lit = 0.45 + 0.55 * this._ramp(2.4, 2.6, T) * (1 - this._ramp(3.4, 3.6, T));
/* The little schedule fills as the same jobs land on the large calendar. */
ctx.save();
ctx.translate(314.4, -76.4); ctx.transform(1, 0.072, -0.13, 1, 0, 0);
ctx.globalAlpha = lit;
ctx.fillStyle = '#F6FAFF'; ctx.fillRect(0, 0, 19.4, 18.5);
ctx.fillStyle = '#1D324A'; ctx.fillRect(0, 0, 19.4, 3.7);
const bookings = [this._callU, this._deskU, this._deskU];
for (let i = 0; i < 3; i++) {
  const u = bookings[i] || 0, beat = i ? DESK_BEATS[i * 3 - 1] : CALL_BEATS[6];
  const p = this._ease(this._ramp(beat, beat + 0.04, u));
  ctx.fillStyle = '#E2E6ED'; ctx.fillRect(1.5, 5 + 4.3 * i, 16, 3.2);
  ctx.fillStyle = ['#3975CF', '#299F8B', '#DB8344'][i]; ctx.fillRect(1.5, 5 + 4.3 * i, 16 * p, 3.2);
}
ctx.restore();
ctx.fillStyle = c(P.trim); this._rr(ctx, 301, -65.6, 6, 8.8, 1.3); ctx.fill();
ctx.fillStyle = c(P.door); ctx.fillRect(301, -63, 6, 3.5);
ctx.fillStyle = c(P.bumper); ctx.fillRect(300.5, -67, 7, 2);
if (T < 3.45) {
  ctx.strokeStyle = 'rgba(255,250,240,0.64)'; ctx.lineWidth = 0.8;
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.44 + i * 0.5) % 1, y = -67 - u * 13;
    ctx.globalAlpha = Math.sin(Math.PI * u);
    ctx.beginPath(); ctx.moveTo(304, y);
    ctx.bezierCurveTo(309, y - 4, 298, y - 6, 305, y - 11); ctx.stroke();
  }
}
ctx.restore();
}

_fx(ctx, W, H, t, T) {
const L = this._L;
this._screen(ctx);
const sx = L.sx * W, sy = this._sunY;
ctx.globalCompositeOperation = 'lighter';
if (L.stars < 1) {
  const day = 1 - L.stars;
  this._halo(ctx, sx, sy, W * 0.68, L.sun, 0.12 * L.glow * day);
  this._halo(ctx, sx, sy, W * 0.36, [255, 159, 57], 0.37 * this._dawn);
  if (this._dawn && this._isWide) {
    /* Soft shafts of dawn between the trees. */
    ctx.save();ctx.translate(sx,sy);
    const rays=ctx.createLinearGradient(0,W*.06,0,W*.73);
    rays.addColorStop(0,'rgba(255,187,94,0)');
    rays.addColorStop(.4,'rgba(255,202,127,.12)');
    rays.addColorStop(1,'rgba(255,193,124,0)');
    ctx.fillStyle=rays;ctx.globalAlpha=this._dawn;
    for(const a of [-.93,-.69,-.57,.14,.43]){
      ctx.save();ctx.rotate(a+.027*Math.sin(t*.4+a*5));
      this._poly(ctx,[[0,0],[-W*.036,W*.76],[W*.028,W*.76]]);ctx.fill();ctx.restore();
    }
    ctx.restore();
  }
}
if (L.win > 0.02) {
this._layer(ctx, 1);
const spots = [[152, -201, 78], [115, -73, 105], [232, -79, 74], [-37, -83, 52], [-76, -93, 58], [-382, -95, 66], [-108, -95, 66], [-245, -88, 120]];
for (let i = 0; i < spots.length; i++) {
const s = spots[i];
const gl = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], s[2]);
gl.addColorStop(0, 'rgba(255,190,110,' + (0.46 * L.win).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(255,190,110,0)');
ctx.fillStyle = gl; ctx.fillRect(s[0] - s[2], s[1] - s[2], s[2] * 2, s[2] * 2);
}
}
ctx.globalCompositeOperation = 'source-over';
this._screen(ctx);
}

/* A branch close to the lens frames the wide opening shot. It sweeps
   out of the way first as we move toward the truck. On phones this
   space belongs to the headline and navigation. */
_bough(ctx, W, t, intro, T) {
if (!this._isWide || T >= 1.52) return;
const push = this._ease(this._ramp(1.04, 1.52, T));
const wind = Math.sin(t * 0.95) * 0.028;
ctx.save(); ctx.translate(-W*(this._pan||0)*.055, -W*(this._tilt||0)*.046);
ctx.save();
ctx.translate(W * (1.06 - 0.052 * intro + 0.21 * push), W * (0.015 + intro * 0.062 - push * 0.33));
ctx.scale(W / 480, W / 480);
ctx.rotate(wind);
const twig = (x, y, angle, len, n) => {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(0, -2.2); ctx.quadraticCurveTo(len * 0.6, 1, len, 10);
  ctx.quadraticCurveTo(len * 0.53, 3, 0, 2.2); ctx.fillStyle = '#293D3B'; ctx.fill();
  for (let i = 0; i < n; i++) {
    const u = 0.17 + 0.83 * (i / (n - 1)), a = u * u * 10;
    const k = (1 - u * 0.58) * (0.88 + 0.14 * Math.cos(i + len));
    ctx.save(); ctx.translate(len * u, a);
    ctx.rotate((i % 2 ? -0.88 : 1.07) + 0.19 * Math.sin(i * 15 + t * 1.6) + u * 0.16);
    ctx.scale(k, k);
    ctx.fillStyle = ['#35554B', '#4D6951', '#567B58', '#6B8456'][i % 4];
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(12, -13, 30, -11, 43, 2);
    ctx.bezierCurveTo(23, 15, 10, 13, 0, 0); ctx.fill();
    ctx.fillStyle = 'rgba(22,46,44,0.32)'; ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(22, -3, 43, 2); ctx.bezierCurveTo(23, 15, 10, 13, 0, 0); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
};
ctx.fillStyle = '#2D413B';
ctx.beginPath(); ctx.moveTo(10, -45); ctx.quadraticCurveTo(-32, 59, -134, 66);
ctx.quadraticCurveTo(-42, 48, -8, -48); ctx.fill();
twig(-49, 28, 3.28, 124, 11);
twig(-71, 49, 2.83 - wind, 84, 9);
twig(-37, 25, 2.19, 86, 8);
twig(-18, -21, 2.02 + wind, 162, 13);
twig(-21, -12, 2.82, 105, 9);
ctx.restore(); ctx.restore();
}

/* Morning mist, only where a short screen would put the first screen's words over the trees. */
_mist(ctx, W, H) {
const hy = this._heroY;
if (!(hy > 40)) return;
const tt = this._pt(0.84, 0, -290)[1];
const over = hy + 14 - tt;
if (over <= 0) return;
const L = this._L;
const al = Math.min(1, over / 42) * 0.72;
const col = [(L.hor[0] + 510) / 3, (L.hor[1] + 510) / 3, (L.hor[2] + 510) / 3];
const y0 = Math.max(0, tt - 115), y1 = hy + 24;
const p1 = Math.min(0.70, Math.max(0.01, (tt - 37 - y0) / (y1 - y0)));
const p2 = Math.min(0.94, Math.max(p1 + 0.01, (hy - 15 - y0) / (y1 - y0)));
this._screen(ctx);
const g = ctx.createLinearGradient(0, y0, 0, y1);
g.addColorStop(0, this._rgba(col, 0)); g.addColorStop(p1, this._rgba(col, al)); g.addColorStop(p2, this._rgba(col, al)); g.addColorStop(1, this._rgba(col, 0));
ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0);
}

/* Each demo control points at the place its assistant is working.
   This is a visual cue only. It never opens a mic or a session. */
_signals(ctx,t,mia,spex,opacity) {
const G=this._G;
const pulse = (where,amount,kind,col) => {
  if (amount < .01) return;
  const [x,y]=where, v=amount*opacity;
  const dy=60*v + (kind==='mic' ? 18 : 0) + 3*Math.sin(t*3.2);
  const p=(t*.92)%1;
  ctx.save(); ctx.translate(x,y);
  ctx.globalAlpha=v;
  ctx.strokeStyle='#fff'; ctx.lineWidth=1.5;
  ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(0,-dy); ctx.stroke();
  this._halo(ctx,0,0,24,col,.9);
  ctx.beginPath();ctx.arc(0,0,4,0,2*Math.PI);ctx.fillStyle=this._rgba(col);ctx.fill();ctx.stroke();
  ctx.globalAlpha=v*(1-p);ctx.beginPath();ctx.arc(0,0,5+p*25,0,2*Math.PI);ctx.stroke();
  ctx.globalAlpha=v;
  ctx.shadowColor='#0a152950';ctx.shadowBlur=10*this._dpr;ctx.shadowOffsetY=3*this._dpr;
  ctx.fillStyle='white';ctx.beginPath();ctx.arc(0,-dy,21*v,0,2*Math.PI);ctx.fill();
  ctx.shadowColor='transparent';
  this._icon(ctx,kind,0,-dy,18*v);
  ctx.restore();
};
pulse(this._pt(G.k,G.xF+106,G.yG-69),mia,'phone',[0,165,127]);
pulse(this._pt(1,40,-182),spex,'mic',[30,121,252]);
}

/* ---- small interface pieces laid over the film ---- */

/* A little pool of shade under the type. Borrow only this patch of the
   scene, downsample it and feather it back into the original. In particular
   there is no hard edge across the door, windows or beams. */
_shade(ctx, x, y, w, h, alpha, s) {
if (alpha <= 0 || w <= 0 || h <= 0) return;
const solid = this._solidCaptions && this._solidCaptions.matches;
ctx.save();
ctx.globalAlpha = alpha;
if (solid) {
  this._rr(ctx,x-9*s,y-7*s,w+18*s,h+14*s,15*s);
  ctx.fillStyle = '#0d1b2b'; ctx.fill();
} else {
  const d = this._dpr, px = 57*s, py = 36*s;
  const left = x-px, top = y-py, width = w+2*px, height = h+2*py;
  if (!this._shadeCanvas) {
    this._shadeCanvas = doc.createElement('canvas');
    this._shadeCanvas.width = 112; this._shadeCanvas.height = 56;
  }
  const cv = this._shadeCanvas, g = cv.getContext('2d');
  const kx = cv.width/width, ky = cv.height/height;
  g.clearRect(0,0,cv.width,cv.height);
  g.drawImage(ctx.canvas,-left*kx,-top*ky,ctx.canvas.width*kx/d,ctx.canvas.height*ky/d);
  g.fillStyle = 'rgba(4,14,29,.775)'; g.fillRect(0,0,cv.width,cv.height);
  g.save();
  g.globalCompositeOperation = 'destination-in';
  const feather = (dx,dy,r) => {
    const mask = g.createLinearGradient(0,0,dx,dy);
    for (const [f,a] of [[0,0],[.25,.12],[.52,.56],[.8,.94],[1,1]]) {
      mask.addColorStop(f*r,'rgba(0,0,0,'+a+')');
      mask.addColorStop(1-f*r,'rgba(0,0,0,'+a+')');
    }
    g.fillStyle = mask; g.fillRect(0,0,cv.width,cv.height);
  };
  feather(cv.width,0,px/width); feather(0,cv.height,py/height);
  g.restore();
  ctx.globalAlpha *= .84;
  ctx.drawImage(cv,left,top,width,height);
}
ctx.restore();
}

_ink(ctx) {
ctx.shadowColor = 'rgba(0,7,18,.76)';
ctx.shadowBlur = 3*this._dpr; ctx.shadowOffsetY = this._dpr;
ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
ctx.fillStyle = '#fff';
}

/* One smooth path between the device and the speaker. Offset the strands
   along the normal of the curve, so they converge at both real endpoints.
   The moving highlight follows that same curve on a backwards seek. */
_signal(ctx, from, to, light, s, t, alpha, reverse, attic) {
if (alpha < .005) return;
const [x0,y0] = from, [x3,y3] = to, dy = y0-y3;
if (dy < 14*s) return;
/* In the attic sweep over the shoulder, outside the camera loupe. */
const bend = attic ? 126*s : 0;
const ax=x0+bend*.34, ay=y0-dy*.62;
const bx=x3+bend, by=y3+(attic ? Math.min(dy*.4,52*s) : dy*.6);
const phase = t ? (t*.83)%1 : .52;
const p = reverse ? 1-phase : phase;
ctx.save();
ctx.globalAlpha = alpha;
ctx.lineCap = 'round';
const curve = (u,offset) => {
  const v = 1-u, z = Math.sin(u*Math.PI);
  const x = x0*v*v*v + 3*ax*u*v*v + 3*bx*u*u*v + x3*u*u*u;
  const y = y0*v*v*v + 3*ay*u*v*v + 3*by*u*u*v + y3*u*u*u;
  const dx = 3*((ax-x0)*v*v + 2*(bx-ax)*u*v + (x3-bx)*u*u);
  const dy = 3*((ay-y0)*v*v + 2*(by-ay)*u*v + (y3-by)*u*u);
  const a = offset*z*(5+4*Math.sin(8*u-4*t+offset*.66))*s/Math.max(1,Math.hypot(dx,dy));
  return [x-dy*a,y+dx*a];
};
const beam = ctx.createLinearGradient(x0,y0,x3,y3);
beam.addColorStop(0,light.edge); beam.addColorStop(.47,light.ink); beam.addColorStop(1,light.edge);
ctx.strokeStyle = beam;
for (const i of [0,-1,-.55,.55,1]) {
  ctx.globalAlpha = alpha * (i===0 ? .86 : .48);
  ctx.beginPath(); ctx.moveTo(x0,y0);
  for (let k=1;k<=32;k++) ctx.lineTo(...curve(k/32,i));
  ctx.lineWidth = (i===0 ? 1.45 : .78)*s;
  if (i===0) {
    ctx.shadowColor=light.face; ctx.shadowBlur=5*this._dpr;
    ctx.stroke(); ctx.shadowBlur=0;
  }
  ctx.stroke();
}
for (const u of [0,p]) {
  const [x,y]=curve(u,0);
  const k = u===0 ? 1 : Math.sin(Math.PI*u);
  const r = (u===0 ? 22 : 11)*s;
  ctx.globalAlpha = alpha*k;
  const glow=ctx.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,'#fff'); glow.addColorStop(.12,light.edge);
  glow.addColorStop(.38,light.face+'88'); glow.addColorStop(1,light.face+'00');
  ctx.fillStyle=glow; ctx.fillRect(x-r,y-r,2*r,2*r);
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(x,y,s*(u===0?2.8:2.2),0,Math.PI*2); ctx.fill();
}
if (t) {
  ctx.globalAlpha = alpha*.76*(1-phase); ctx.lineWidth=1.3*s;
  ctx.beginPath(); ctx.ellipse(x0,y0,(6+22*phase)*s,(5+13*phase)*s,-.12,0,2*Math.PI); ctx.stroke();
}
ctx.restore();
}

/* A circular speaker portrait clipped into the glowing frame, leaving the
   face clear while matching the scene's light colour along the rim. */
_face(ctx, cx, cy, r, slot, light, t, live) {
const img = filmFaces();
if (!img || slot == null) return false;
const cell = img.naturalHeight || 192;
const breath = live && t ? 1 + 0.018 * Math.sin(t * 4.5) : 1;
ctx.save();
ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.clip();
const d = r * 2 * breath;
ctx.drawImage(img, slot * cell, 0, cell, cell, cx - d / 2, cy - d / 2, d, d);
const rim = ctx.createRadialGradient(cx, cy, r * 0.64, cx, cy, r);
rim.addColorStop(0, 'rgba(0,0,0,0)');
rim.addColorStop(0.68, light.core + '24');
rim.addColorStop(0.92, light.edge + '85');
rim.addColorStop(1, light.ink + 'ee');
ctx.fillStyle = rim; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
ctx.restore();
ctx.save();
const lw = Math.max(1.2, r * 0.075);
ctx.lineWidth = lw;
ctx.strokeStyle = light.ink + 'e8';
ctx.beginPath(); ctx.arc(cx, cy, r - lw * 0.4, 0, 2 * Math.PI); ctx.stroke();
if (live) {
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.2, r * 0.065);
  ctx.strokeStyle = '#ffffffb8';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.87, -2.35, -1.72); ctx.stroke();
}
ctx.restore();
return true;
}

/* A portrait medallion (or glass status bead for confirmations) for the
   current speaker. Project the two halves of the orbit on opposite sides
   so the moving glint passes behind, then across its lower edge. */
_voice(ctx,x,y,r,light,kind,t,alpha,arrive,turn,slot) {
if (alpha<=.003 || r<=0) return;
const tau=2*Math.PI, R=26;
ctx.save();
ctx.globalAlpha=alpha;
ctx.translate(x,y);
const scale=r/R*(.78+.22*arrive+.08*Math.sin(arrive*Math.PI)-.065*Math.sin(turn*Math.PI));
ctx.scale(scale,scale);
const disc=(x,y,r,fill)=>{
  ctx.beginPath(); ctx.arc(x,y,r,0,tau); ctx.fillStyle=fill; ctx.fill();
};
const tint=(x,y,r,stops)=>{
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for (const [u,c] of stops) g.addColorStop(u,c);
  return g;
};
const halo=tint(0,0,48,[[0,light.face+'cf'],[.48,light.face+'80'],[1,light.face+'00']]);
disc(0,0,48,halo);
if (kind==='ring' && t) {
  const pulse = (t * 1.15) % 1;
  ctx.save();
  ctx.globalAlpha = alpha * 0.72 * (1 - pulse);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = light.ink;
  ctx.beginPath(); ctx.arc(0, 0, R + 3 + pulse * 16, 0, tau); ctx.stroke();
  ctx.restore();
}
const angle=-.36+.19*Math.sin(t*1.8)+turn*.40;
const tilt=.51+.12*Math.cos(t*1.5);
const orbit=(front)=>{
  ctx.save(); ctx.rotate(angle);
  const start=front?0:Math.PI;
  ctx.beginPath(); ctx.ellipse(0,0,34,34*tilt,0,start,start+Math.PI);
  ctx.lineWidth=front?1.1:1.5; ctx.strokeStyle=light.ink+(front?'ab':'cf'); ctx.stroke();
  const a=(t*2.75+turn*2.6+.2)%tau;
  if ((a<Math.PI)===front) {
    const x=34*Math.cos(a), y=34*tilt*Math.sin(a);
    disc(x,y,7,tint(x,y,7,[[0,'#fff'],[.22,light.edge],[1,light.edge+'00']]));
    disc(x,y,1.85,'#fff');
  }
  ctx.restore();
};
orbit(false);
const hasFace = slot != null && !!filmFaces();
if (hasFace) {
  ctx.save();
  /* The portrait coin-flips edge-on at the change of speaker. */
  ctx.scale(Math.max(.055,Math.abs(Math.cos(turn*Math.PI))),1);
  ctx.shadowColor='rgba(0,10,28,.48)'; ctx.shadowBlur=7*this._dpr; ctx.shadowOffsetY=3*this._dpr;
  disc(0,0,R,light.core);
  ctx.shadowBlur=ctx.shadowOffsetY=0;
  this._face(ctx,0,0,R,slot,light,t,true);
  ctx.restore();
} else {
  ctx.shadowColor='rgba(0,10,28,.44)'; ctx.shadowBlur=7*this._dpr; ctx.shadowOffsetY=3*this._dpr;
  disc(0,0,R,tint(-7,-12,39,[[0,light.edge],[.31,light.face],[.67,light.base],[.85,light.core],[1,light.face]]));
  ctx.shadowBlur=ctx.shadowOffsetY=0;
  ctx.save(); ctx.clip();
  const rim=tint(0,0,R,[[0,light.core+'35'],[.65,light.core+'30'],[.86,light.edge+'47'],[.965,light.ink+'db'],[1,'#fff']]);
  disc(0,0,R,rim);
  ctx.save();
  ctx.rotate(-.40+.22*Math.sin(t*2));
  const reflect=ctx.createLinearGradient(0,-26,0,-4);
  reflect.addColorStop(0,'#ffffffbe'); reflect.addColorStop(1,'#ffffff00');
  ctx.fillStyle=reflect; ctx.beginPath(); ctx.ellipse(0,-14,18.7,9.1,0,0,tau); ctx.fill();
  ctx.lineCap='round'; ctx.lineWidth=1.8; ctx.strokeStyle='#ffffffce';
  ctx.beginPath(); ctx.arc(0,0,22.6,-2.36,-1.65); ctx.stroke();
  ctx.strokeStyle=light.edge; ctx.lineWidth=2.1;
  ctx.beginPath(); ctx.arc(0,0,21.7,.5,1.72); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.save();
  /* The glyph turns edge-on at the change of speaker. */
  ctx.scale(Math.max(.045,Math.abs(Math.cos(turn*Math.PI))),1);
  ctx.shadowBlur=2.7*this._dpr; ctx.shadowColor=light.core; ctx.shadowOffsetY=.8*this._dpr;
  if (kind==='voice') {
    ctx.fillStyle='#fff';
    for (let i=-2;i<=2;i++) {
      const h=6+(18-6*Math.abs(i))*(.68+.32*Math.cos(t*8+i*1.7));
      this._rr(ctx,i*5.1-1.75,-h/2,3.5,h,1.75); ctx.fill();
    }
  } else if (kind==='check') {
    const b = Math.min(1,arrive*2.6), c = Math.max(0,(arrive-.38)/.62);
    ctx.lineCap='round'; ctx.lineJoin='round'; ctx.lineWidth=4.3; ctx.strokeStyle='#fff';
    ctx.beginPath(); ctx.moveTo(-10,0); ctx.lineTo(-10+7*b,7*b);
    if (c>0) ctx.lineTo(-3+14*c,7-15*c);
    ctx.stroke();
  } else {
    this._icon(ctx,kind,0,0,19,false,'transparent');
  }
  ctx.restore();
}
if (turn>0 && turn<1) {
  const gleam = Math.pow(Math.sin(turn*Math.PI),4);
  ctx.globalAlpha=alpha*gleam*.78;
  disc(0,0,R,tint(0,0,R,[[0,'#fff'],[.58,light.ink+'8c'],[1,light.edge+'00']]));
  ctx.globalAlpha=alpha;
}
orbit(true);
ctx.restore();
}

/* A round badge with a small sign in it: white on black, or (inv) black on white for the dark cards. */
_icon(ctx, kind, cx, cy, r, inv, tint) {
const accent = kind==='mic' ? '#1465d8' : ['phone','ring','check'].includes(kind) ? '#087f68' : '#152032';
const disc = tint || (inv ? '#FFFFFF' : accent), ink = inv ? '#101114' : '#FFFFFF';
ctx.save();
ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.fill();
ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = r * 0.17; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
if (kind === 'mail') {
/* an envelope */
this._rr(ctx, cx - r * 0.5, cy - r * 0.35, r, r * 0.7, r * 0.12); ctx.stroke();
ctx.beginPath(); ctx.moveTo(cx - r * 0.44, cy - r * 0.26); ctx.lineTo(cx, cy + r * 0.08); ctx.lineTo(cx + r * 0.44, cy - r * 0.26); ctx.stroke();
} else if (kind === 'form') {
/* a web page with a form on it: its top bar, a field and a button */
this._rr(ctx, cx - r * 0.48, cy - r * 0.42, r * 0.96, r * 0.84, r * 0.14); ctx.stroke();
ctx.beginPath(); ctx.moveTo(cx - r * 0.48, cy - r * 0.16); ctx.lineTo(cx + r * 0.48, cy - r * 0.16);
ctx.moveTo(cx - r * 0.24, cy + r * 0.06); ctx.lineTo(cx + r * 0.24, cy + r * 0.06); ctx.stroke();
this._rr(ctx, cx - r * 0.26, cy + r * 0.2, r * 0.3, r * 0.1, r * 0.05); ctx.fill();
} else if (kind === 'sent') {
/* a paper plane: the reply has gone */
ctx.beginPath(); ctx.moveTo(cx - r * 0.52, cy - r * 0.04); ctx.lineTo(cx + r * 0.5, cy - r * 0.46); ctx.lineTo(cx + r * 0.1, cy + r * 0.52); ctx.lineTo(cx - r * 0.08, cy + r * 0.12); ctx.closePath(); ctx.fill();
ctx.strokeStyle = disc; ctx.lineWidth = r * 0.1;
ctx.beginPath(); ctx.moveTo(cx - r * 0.08, cy + r * 0.12); ctx.lineTo(cx + r * 0.42, cy - r * 0.38); ctx.stroke();
} else if (kind === 'phone') {
/* a telephone handset, lying at a slant: the handle, with the earpiece and the mouthpiece standing up from its ends */
ctx.translate(cx - r * 0.06, cy + r * 0.06); ctx.rotate(0.7854);
ctx.lineWidth = r * 0.24;
ctx.beginPath(); ctx.arc(0, -r * 0.66, r * 0.84, Math.PI * 0.31, Math.PI * 0.69); ctx.stroke();
this._rr(ctx, -r * 0.62, -r * 0.24, r * 0.3, r * 0.36, r * 0.1); ctx.fill();
this._rr(ctx, r * 0.32, -r * 0.24, r * 0.3, r * 0.36, r * 0.1); ctx.fill();
} else if (kind === 'check') {
ctx.beginPath(); ctx.moveTo(cx - r * 0.42, cy + r * 0.04); ctx.lineTo(cx - r * 0.1, cy + r * 0.36); ctx.lineTo(cx + r * 0.46, cy - r * 0.32); ctx.stroke();
} else if (kind === 'ring') {
ctx.beginPath(); ctx.arc(cx - r * 0.3, cy + r * 0.3, r * 0.14, 0, 6.2832); ctx.fill();
ctx.beginPath(); ctx.arc(cx - r * 0.3, cy + r * 0.3, r * 0.48, -1.5708, 0); ctx.stroke();
ctx.beginPath(); ctx.arc(cx - r * 0.3, cy + r * 0.3, r * 0.82, -1.5708, 0); ctx.stroke();
} else if (kind === 'cal') {
this._rr(ctx, cx - r * 0.46, cy - r * 0.4, r * 0.92, r * 0.84, r * 0.14); ctx.stroke();
ctx.beginPath(); ctx.moveTo(cx - r * 0.46, cy - r * 0.12); ctx.lineTo(cx + r * 0.46, cy - r * 0.12); ctx.stroke();
} else if (kind === 'mic') {
this._rr(ctx, cx - r * 0.17, cy - r * 0.52, r * 0.34, r * 0.66, r * 0.17); ctx.fill();
ctx.beginPath(); ctx.arc(cx, cy - r * 0.02, r * 0.38, 0.15, Math.PI - 0.15); ctx.stroke();
ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.36); ctx.lineTo(cx, cy + r * 0.56); ctx.stroke();
} else if (kind === 'msg') {
this._rr(ctx, cx - r * 0.48, cy - r * 0.36, r * 0.96, r * 0.66, r * 0.16); ctx.stroke();
ctx.beginPath(); ctx.moveTo(cx - r * 0.2, cy + r * 0.3); ctx.lineTo(cx - r * 0.3, cy + r * 0.54); ctx.lineTo(cx + r * 0.06, cy + r * 0.3); ctx.fill();
}
ctx.restore();
}

/* Voice captions share a baseline instead of stacking chat cards. The
   first sentence lifts into a smaller line of context as the reply lands.
   All positions come from the scene clock, including the hand-off. */
_phrase(ctx, line, s, limit) {
const text = line.caption.replace(/'/g,'’');
const key = line.focus || '';
const big = key && text.endsWith(key);
const head = big ? text.slice(0,-key.length) : text;
const font = (size) => '700 '+size+'px '+this._FONT;
const measure = (str,size) => {
  ctx.font=font(size);
  return ctx.measureText(str).width;
};
const length = (size) => measure(head,size) + (big ? measure(key,size*1.16) : 0);
let size = s*(text.length<=14 ? 28 : 23);
const fit = Math.min(1,limit/Math.max(1,length(size)));
if (fit*size >= 17*s || !text.includes(' ')) {
  size *= fit;
  return { width:length(size), h:size*1.2, size, pieces:[
    {value:head,x:0,y:0,size}, ...(big ? [{value:key,x:measure(head,size),y:-size*.05,size:size*1.16,accent:true}] : [])
  ] };
}
/* Balance two lines, using the real font metrics at this viewport. */
let best=Infinity, rows;
for (let i=1;i<text.length;i++) {
  if (text[i]!==' ' || (big && i>=head.length)) continue;
  const a=text.slice(0,i), b=text.slice(i+1);
  const w=Math.max(measure(a,size),measure(b,size));
  if (w<best) { rows=[a,b]; best=w; }
}
if (!rows) rows=[text];
size *= Math.min(1,limit/best);
return {width:Math.min(best,limit),h:size*1.1*rows.length,size,
  pieces:rows.map((value,i)=>({value,x:0,y:(i-(rows.length-1)/2)*size*1.1,size,accent:value===key}))};
}

_label(ctx,text,x,y,s,color,room,t) {
ctx.save();
ctx.font = '700 '+(12.5*s)+'px '+this._FONT;
ctx.fillStyle=color;
for (const ch of text.toUpperCase()) {
  ctx.fillText(ch,x,y);
  x+=ctx.measureText(ch).width+1.3*s;
}
const len = Math.min(74*s,room-x-11*s);
if (len>16*s && t!=null) {
  x+=10*s;
  const g=ctx.createLinearGradient(x,y,x+len,y);
  g.addColorStop(0,color+'44'); g.addColorStop(.36,color); g.addColorStop(1,color+'00');
  ctx.strokeStyle=g; ctx.lineWidth=1.25*s; ctx.shadowBlur=0;
  for (let k=0;k<3;k++) {
    ctx.beginPath();
    for(let j=0;j<=40;j++){
      const v=j/40;
      const a=Math.sin(v*Math.PI)*(5+1.9*Math.sin(5*t-v*7));
      const h=a*Math.sin(v*11+k*1.9-t*5);
      ctx.lineTo(x+v*len,y+h*s);
    }
    ctx.stroke();
  }
}
ctx.restore();
}

_words(ctx,shape,x,y,p,light) {
for (const part of shape.pieces) {
  const u=part.accent ? this._ease(this._ramp(.16,1,p)) : p;
  if (!u) continue;
  ctx.save(); ctx.globalAlpha*=u;
  ctx.font='700 '+part.size+'px '+this._FONT;
  ctx.fillStyle=part.accent ? light.ink : '#fff';
  ctx.fillText(part.value,x+part.x,y+part.y+part.size*(1-u)*.4);
  ctx.restore();
}
}

_dialog(ctx, options) {
const {first, reply, pq, pr, out, both, s, mid, from, t, align, boxes, live} = options;
if (!first || pq<=0 || out<=0) return;
const W=this._W;
const maxW = Math.min(W-30,354*s), gutter=78*s;
if (maxW<=gutter) return;
const q=this._phrase(ctx,first,s,maxW-gutter);
const a=reply && this._phrase(ctx,reply,s,maxW-gutter);
const z=reply ? pr : 0;
const compact=both && !!reply;
const x=15+(W-30-maxW)*align;
const tx=x+gutter;
const dy=(1-pq)*13*s - (1-out)*7*s;
const base=mid+dy;
const y=base+(compact ? z*14*s : 0);
const cx=x+33*s, cy=y;
const alpha=pq*out;
const line=z>=.5 ? reply : first;
const light = (line.who==='mia'||line.who==='booked'||line.who==='answered') ? FILM_LIGHT.mia :
              (line.who==='spex'||line.who==='biz') ? FILM_LIGHT.spex : FILM_LIGHT.person;
const kind = {call:'phone',ring:'ring',answered:'voice',booked:'check',mia:'voice',you:'mic',spex:'voice',mail:'mail',form:'form',biz:'sent'}[line.who];
const slot = FACE_SLOT[line.who];
const qh=first.speaker?q.h+23*s:q.h;
const ah=reply?a.h+23*s:0;
const rowH=Math.max(55*s,qh*(1-z)+ah*z);
const quoteY=base-32*s;
const top = y-rowH/2 + (compact ? (quoteY-10*s-y+rowH/2)*z : 0);
const bottom=y+rowH/2;
ctx.font='600 '+(15*s)+'px '+this._FONT;
const quoteW=Math.min(maxW-gutter,ctx.measureText(first.caption).width);
const textEnd=tx+Math.min(maxW-gutter,Math.max(130*s,q.width*(1-z)+(a?a.width:0)*z,compact?quoteW*z:0));
this._shade(ctx,x+28*s,top-2*s,textEnd-x-24*s,bottom-top+4*s,alpha,s);
this._signal(ctx,from,[cx,cy+22*s],light,s,t,alpha,line.who==='you'||line.who==='biz',first.who==='you');
this._voice(ctx,cx,cy,27*s,light,kind,t,alpha,pq,z,slot);
ctx.save(); this._ink(ctx);
const title=(item,shape,p)=>{
  const label=item.speaker;
  if (p<=0) return;
  if (label) {
    ctx.save();ctx.globalAlpha*=p;
    this._label(ctx,label,tx,y-shape.h/2-1*s,s,light.ink,textEnd,item.who==='booked'?null:t);
    ctx.restore();
  }
  this._words(ctx,shape,tx,y+(label?11.5*s:0),p,light);
};
ctx.globalAlpha=out;
if (compact && z>0) {
  // Move the question itself up and out of the way. Never crossfade two
  // copies of the same sentence, even if scrolling stops mid-transition.
  const lift=this._ease(this._ramp(0,.75,z));
  const topY=base+11.5*s+(quoteY-base-11.5*s)*lift;
  const fs=q.size+(15*s-q.size)*lift;
  if (z<.23) {
    ctx.save(); ctx.globalAlpha*=1-z/.23;
    this._label(ctx,first.speaker,tx,base-q.h/2-s,s,FILM_LIGHT.person.ink,textEnd,t);
    ctx.restore();
  }
  ctx.save();
  ctx.fillStyle='#f7faff';
  ctx.font=(lift>.68?'600 ':'700 ')+fs+'px '+this._FONT;
  ctx.fillText(first.caption,tx,topY,maxW-gutter);
  ctx.globalAlpha*=lift;
  const icon={mail:'mail',form:'form',you:'mic',call:'phone'}[first.who];
  if (!this._face(ctx,tx-15*s,topY,10.5*s,FACE_SLOT[first.who],FILM_LIGHT.person,0,false))
    this._icon(ctx,icon,tx-15*s,topY,12*s,false,'transparent');
  ctx.restore();
} else if (z<1) {
  title(first,q,pq*(1-this._ease(this._ramp(0,.5,z))));
}
if (z>0) title(reply,a,this._ease(this._ramp(.47,.97,z)));
ctx.restore();
const record=(item,left,ty,w,h)=>{
  live.push(item.caption);
  if (boxes) boxes.push([item.who,left,ty,w,h]);
};
if (alpha>=.5) {
  if (z<.5) record(first,x,y-rowH/2,gutter+q.width,rowH);
  else {
    if (compact) record(first,tx-26*s,quoteY-10*s,quoteW+26*s,20*s);
    record(reply,x,y-rowH/2,gutter+a.width,rowH);
  }
}
}

/* Mia answers the phone on the dash while the inspector is on the roof. */
_reception(ctx, W, H, t, T) {
const D = this._call;
const ramp = this._ramp, ease = this._ease, G = this._G;
const fade = 1 - ramp(2.06, 2.2, T);
if (!D || fade <= 0) { this._callLive = []; this._callBoxes = []; return; }
const u = this._callU || 0, B = CALL_BEATS;
const pop = (i) => ease(ramp(B[i], B[i] + (i%2 ? .04 : .035), u));
this._screen(ctx);
const pp = this._pt(G.k, G.xF + 106, G.yG - 69), eave = this._pt(1, 0, -139)[1];
const yTop = Math.max(this._tops[1] + 14, eave + 8);
const room = pp[1]-yTop;
const s = Math.min(1.32,W/390,Math.max(.7,room/132));
const mid = yTop+Math.min(room*.42,87*s);
const pRing = pop(0), pAns = pop(1), pq1 = pop(2), pr1 = pop(3), pq2 = pop(4), pr2 = pop(5), pc = pop(6);
const live = [], boxes = [];
const cue = (first,reply,pq,pr,out,both) => this._dialog(ctx,{
  first,reply,pq,pr,out:out*fade,both,s,mid,from:pp,t,align:.38,boxes,live
});
const clear = (i)=>1-ease(ramp(B[i]-.027,B[i]+.006,u));
cue({who:'ring',caption:D.ring},{who:'answered',caption:D.answered},pRing,pAns,clear(2),false);
cue(D.say[0],D.say[1],pq1,pr1,clear(4),this._callRoomy);
cue(D.say[2],D.say[3],pq2,pr2,clear(6),this._callRoomy);
cue({who:'booked',speaker:D.confirmed,caption:D.booked[0]},null,pc,0,1,false);
this._callLive = live; this._callBoxes = boxes;
}

/* Spex Business replies by email and web. The same illuminated line
   carries each confirmation down to a new stop on the calendar. */
_office(ctx, W, H, t, T) {
const D = this._desk;
const ramp = this._ramp, ease = this._ease, G = this._G;
const inn = ease(ramp(2.575, 2.635, T));
const fade = 1 - ramp(3.14, 3.255, T);
if (!D || fade <= 0 || inn <= 0) { this._deskLive = []; return; }
const u = this._deskU || 0, B = DESK_BEATS;
const pop = (i) => ease(ramp(B[i], B[i] + .044, u));
const A = fade * inn;
this._screen(ctx);
const tp = this._pt(G.k, G.xF + 324, G.yG - 79);
const top=this._tops[2]+9, room=tp[1]-top;
const s=Math.min(W/390,1.35,Math.max(.72,room/157));
const mid=Math.max(top+56*s,tp[1]-Math.min(room*.52,136*s));
const live=[];
const reveal1=pop(2), reveal2=pop(5);
const afterFirst=reveal1*(1-ease(ramp(B[3]-.035,B[3],u)));
const cal=Math.max(afterFirst,reveal2);
for (let e=0;e<2;e++) {
  const out=1-ease(ramp(B[3*e+2]-.018,B[3*e+2]+.012,u));
  const pq = pop(3 * e), pr = pop(3 * e + 1);
  if (out<=0 || pq<=0) continue;
  this._dialog(ctx,{first:D.say[e*2],reply:D.say[e*2+1],pq,pr,out:A*out,both:this._deskRoomy,
    s,mid,from:tp,t,align:.56,live});
}
if (cal>0) {
  const n = reveal2>0 ? 3 : 2;
  const w=276*s, x=(W-w)*.54;
  const row=32*s, titleH=28*s, h=titleH+row*n;
  const y=Math.max(top,tp[1]-Math.min(room*.44,111*s)-h/2)+(1-cal)*10*s;
  const bottom=y+h-row/2;
  const light=FILM_LIGHT.mia;
  this._shade(ctx,x-4*s,y-3*s,w+8*s,h+6*s,A*cal,s);
  this._signal(ctx,tp,[x+12*s,bottom],light,s,t,A*cal,true);
  ctx.save();
  ctx.globalAlpha=A*cal;
  this._ink(ctx);
  this._label(ctx,D.title,x+3*s,y+11*s,s,'#e7f3ff',x+w,null);
  ctx.font='700 '+(15*s)+'px '+this._FONT;
  ctx.fillStyle=light.ink; ctx.textAlign='right';
  ctx.fillText(n+' '+D.count,x+w,y+11*s);
  ctx.fillStyle=light.edge+'ba'; ctx.fillRect(x+11.3*s,y+titleH+row/2,1.4*s,(n-1)*row);
  for (let i=0;i<n;i++) {
    const item=D.rows[i], last=i===n-1;
    const p=ease(ramp(i*.115,.76+i*.115,cal));
    const cy=y+titleH+(i+.5)*row;
    ctx.save(); ctx.globalAlpha*=p; ctx.translate((1-p)*11*s,0);
    this._icon(ctx,'check',x+12*s,cy,(last?10.2:8.4)*s,false,last?'#008d70':'#1a4563');
    ctx.fillStyle=last?light.ink:'#fff';
    ctx.textAlign='left'; ctx.font='700 '+(17*s)+'px '+this._FONT;
    ctx.fillText(item.when,x+33*s,cy+.6*s,169*s);
    ctx.font='600 '+(13.5*s)+'px '+this._FONT; ctx.textAlign='right';
    ctx.fillText(item.from,x+w,cy+.6*s);
    ctx.restore();
    if (cal>=.5) live.push(item.when);
  }
  ctx.restore();
}
this._deskLive = live;
}

/* What he photographs in the attic: the stain a leak has left on the underside of the roof, with its tide line
   and the streaks that ran down from it. Drawn flat around (cx, cy); the caller lays it on the roof's slope. */
_stain(ctx, cx, cy, s) {
const blob = (x, y, rx, ry, rot, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot, 0, 6.2832); ctx.fill(); };
const run = [[-21, 22, 64, 6], [4, 26, 92, 8], [25, 20, 52, 5]];
ctx.strokeStyle = 'rgba(60,38,22,0.62)'; ctx.lineCap = 'round';
for (let i = 0; i < run.length; i++) { const r = run[i]; ctx.lineWidth = r[3] * s; ctx.beginPath(); ctx.moveTo(cx + r[0] * s, cy + r[1] * s); ctx.lineTo(cx + (r[0] + 3) * s, cy + (r[1] + r[2]) * s); ctx.stroke(); }
blob(0, 0, 47, 36, -0.2, 'rgba(104,72,42,0.6)');
blob(1, 1, 41, 30, -0.2, 'rgba(62,40,24,0.82)');
blob(-12, -6, 23, 17, 0.4, 'rgba(36,24,16,0.82)');
blob(15, 7, 18, 13, -0.5, 'rgba(36,24,16,0.72)');
}

/* One illustration for the live camera, the captured tile and the report.
   The caller supplies the crop, so the stain stays in the same place. */
_cameraView(ctx, x, y, w, h, k) {
ctx.save(); ctx.translate(x, y);
ctx.fillStyle = '#B28A61'; ctx.fillRect(-w, -h, w * 2, h * 2);
ctx.strokeStyle='rgba(100,59,32,.2)'; ctx.lineWidth=k;
ctx.beginPath();
for(let i=-6;i<=6;i++){
  const y=i*k*9;
  ctx.moveTo(-w,y);
  ctx.bezierCurveTo(-w*.6,y+k*12*Math.sin(i),w*.36,y-k*9*Math.cos(i*23),w,y);
}
ctx.stroke();
ctx.fillStyle = 'rgba(40,26,14,0.32)';
for (let i = -3; i <= 3; i++) ctx.fillRect(-w, (i * 62 + 31) * k, w * 2, 2.4 * k);
ctx.fillStyle = '#D5AD7A'; ctx.fillRect(-78 * k, -h, 20 * k, h * 2);
this._stain(ctx, 0, 10 * k, k);
const pipe = ctx.createLinearGradient(-9 * k, 0, 9 * k, 0);
pipe.addColorStop(0, '#868B94'); pipe.addColorStop(0.34, '#F6F3ED'); pipe.addColorStop(1, '#9AA1A4');
ctx.fillStyle = pipe; ctx.fillRect(-9 * k, 0, 18 * k, h);
ctx.fillStyle = 'rgba(30,20,12,0.85)';
ctx.beginPath(); ctx.ellipse(0, 0, 12.8 * k, 5.6 * k, 0, 0, Math.PI * 2); ctx.fill();
ctx.restore();
}

_snapshot(ctx, cx, cy, size) {
ctx.save();
this._rr(ctx, cx - size / 2, cy - size / 2, size, size, size * 0.18);
ctx.fillStyle = '#FFF'; ctx.fill(); ctx.clip();
this._cameraView(ctx, cx, cy - size * 0.08, size, size, size / 130);
ctx.restore();
}

/* The brackets close on the actual patch illuminated by the beam. After
   the shutter, the same crop travels to the filed card, in either scroll
   direction. There is no independent timer to get ahead of the voice. */
_focus(ctx, s, u) {
const beat = TALK_BEATS[3], shoot = TALK_BEATS[5];
const on = this._ease(this._ramp(beat, beat + 0.055, u));
const out = this._ease(this._ramp(shoot - 0.05, shoot, u));
if (!on || out === 1) return;
const [x, y] = this._atticSpot;
const r = Math.min(x - 3, s * (61 - 21 * on - 8 * out));
if (r <= 0) return;
ctx.save(); ctx.translate(x, y); ctx.globalAlpha = on * (1 - out);
ctx.lineWidth = Math.max(1.4, 1.7 * s); ctx.lineCap = 'round';
ctx.strokeStyle = '#FFE086'; ctx.beginPath();
for (const x of [-r,r]) for (const y of [-r,r]) {
  ctx.moveTo(x,y*.63); ctx.lineTo(x,y); ctx.lineTo(x*.63,y);
}
ctx.stroke();
const level = this._ease(this._ramp(beat+.012,beat+.090,u));
if(level>0){
  ctx.save();
  const rr = r*.8*level;
  ctx.beginPath();ctx.arc(0,0,rr,0,Math.PI*2);ctx.clip();
  this._cameraView(ctx,0,-rr*.14,rr*2,rr*2,rr*(.010+.007*level));
  ctx.restore();
  ctx.beginPath();ctx.arc(0,0,rr,0,Math.PI*2);
  ctx.strokeStyle='#fff9df';ctx.stroke();
  ctx.globalAlpha*=level;
  ctx.fillStyle='#ffda77';this._rr(ctx,-16*s,r-1*s,32*s,19*s,10*s);ctx.fill();
  ctx.fillStyle='#242127';ctx.font='700 '+(12*s)+'px '+this._FONT;
  ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText('4×',0,r+9*s);
}
ctx.restore();
}

/* The Spex scene. He is up in a dark attic with his iPhone in his hand, at its real size, and talks with
   Spex. The labels and waveform identify the speaker, and the scene does what Spex says
   it did. The camera comes up; the light comes on and shows the attic, and the stain a leak has left under the
   roof; the flash fires and lights all of it for an instant.
   The words are read from the page (index.html, [data-talk]); u runs 0 to 1 through the conversation.
   (Until 2026-11-12 he stood at an electrical panel on an outside wall, in daylight. Moises: "it'd send a
   bolder statement to have them like in an attic ... turn the flashlight on and the flash on to take photos
   and basically light up the dark attic".) */
_shotD(ctx, W, H, t, T) {
const P = this._P, me = this;
const c = (b, sh, dp, a) => me._c(b, sh, dp, a);
const ramp = this._ramp, ease = this._ease;
const d = this._dpr, Hc = this._Hc || H;
const top = this._tops[3];
/* on a very short screen the scene is drawn smaller, down to 0.6, so the panel, the phone and his head still fit under the words */
const s = Math.max(Math.min(0.76, Math.max(0.6, (H - top - 6) / 336)), Math.min(W / 390, (H - top) / 440));
const ox = W / 2 - 195 * s, oy = Math.max(top, H - 492 * s);
const X = (v) => ox + v * s, Y = (v) => oy + v * s;
const u = this._talkU || 0, B = TALK_BEATS;
const pop = (i) => ease(ramp(B[i], B[i] + 0.035, u));
const raise = ease(ramp(B[1] - 0.045, B[1] + 0.035, u));
const light = ease(ramp(B[3] - 0.035, B[3] + 0.035, u));
const zin = ease(ramp(B[3] - 0.035, B[3] + 0.05, u));
const flash = ramp(B[5] - 0.05, B[5] - 0.035, u) * (1 - ramp(B[5] - 0.035, B[5] + 0.045, u));
ctx.setTransform(d, 0, 0, d, 0, 0);
ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
const zoom = 1 + 0.044 * ease(u) + .055*(1-ease(ramp(3.4,3.75,T))), zx = X(170), zy = Y(285);
const Z = (p) => [zx + (p[0] - zx) * zoom, zy + (p[1] - zy) * zoom];
ctx.save();
ctx.translate(zx, zy); ctx.scale(zoom, zoom); ctx.translate(-zx, -zy);

/* The attic, drawn as it looks lit, in one-point perspective toward the far gable. Every pair of rafters is
   the far gable's triangle again, k times nearer: its top at PA(k), its feet at PL(k) and PR(k). The dark is
   laid over all of it further down. */
const vx = 150, vy = 236, far = 12;
const PA = (k) => [X(vx), Y(vy - 64 * k)], PL = (k) => [X(vx - 54 * k), Y(vy + 32 * k)], PR = (k) => [X(vx + 54 * k), Y(vy + 32 * k)];
const KS = [1, 1.5, 2.3, 3.6, 5.7, 9];
let g;
ctx.fillStyle = '#2B2118'; ctx.fillRect(-60, -60, W + 120, Hc + 120);
/* the two slopes of the roof from underneath: boards, lighter the nearer they are */
for (let i = 0; i < 2; i++) {
const PF = i === 0 ? PL : PR, a = PA(1), f1 = PF(1), n = PF(far), an = PA(far);
g = ctx.createLinearGradient(f1[0], f1[1], f1[0] + (n[0] - f1[0]) * 0.45, f1[1] + (n[1] - f1[1]) * 0.45);
g.addColorStop(0, i === 0 ? '#8C6C48' : '#7E6040'); g.addColorStop(1, i === 0 ? '#B8925F' : '#A6835A');
ctx.fillStyle = g; this._poly(ctx, [a, f1, n, [n[0], an[1]], an]); ctx.fill();
ctx.strokeStyle = 'rgba(40,26,14,0.3)'; ctx.lineWidth = 1 * s;
for (let j = 1; j < 5; j++) {
const h = j * 0.2;
ctx.beginPath(); ctx.moveTo(f1[0] + (a[0] - f1[0]) * h, f1[1] + (a[1] - f1[1]) * h); ctx.lineTo(n[0] + (an[0] - n[0]) * h, n[1] + (an[1] - n[1]) * h); ctx.stroke();
}
}
/* where the pipe goes through the roof, on the left slope: the stain lies there, and his light and his camera
   are aimed at it. Across, the stain runs toward the far gable; down, it runs down the rafters. */
const sl = PL(2.9), sa = PA(2.9);
const bx = sl[0] + (sa[0] - sl[0]) * 0.42, by = sl[1] + (sa[1] - sl[1]) * 0.42;
{
const ax = X(vx) - bx, ay = Y(vy) - by, al = Math.hypot(ax, ay), rx = sl[0] - sa[0], ry = sl[1] - sa[1], rl = Math.hypot(rx, ry), q = 0.86 * s;
ctx.save(); ctx.transform(ax / al * q, ay / al * q, rx / rl * q, ry / rl * q, bx, by + 8 * s);
this._stain(ctx, 0, 0, 1);
ctx.restore();
}
/* the far gable, with the vent that lets a little daylight in */
ctx.fillStyle = '#8F7150'; this._poly(ctx, [PA(1), PL(1), PR(1)]); ctx.fill();
ctx.strokeStyle = '#6F553A'; ctx.lineWidth = 2.2 * s; ctx.lineCap = 'butt';
for (let j = -2; j <= 2; j++) {
if (j === 0) continue;
ctx.beginPath(); ctx.moveTo(X(vx + j * 18), Y(vy + 32)); ctx.lineTo(X(vx + j * 18), Y(vy - 64 + Math.abs(j) * 18 / 54 * 96)); ctx.stroke();
}
ctx.fillStyle = '#5E4C39'; ctx.fillRect(X(vx - 11.5), Y(vy - 35.5), 23 * s, 27 * s);
ctx.fillStyle = '#BFD6F2'; ctx.fillRect(X(vx - 9.5), Y(vy - 33.5), 19 * s, 23 * s);
ctx.fillStyle = '#5E4C39';
for (let j = 0; j < 5; j++) ctx.fillRect(X(vx - 9.5), Y(vy - 31 + j * 4.6), 19 * s, 2.3 * s);
/* the floor: joists from eave to eave, and insulation lying between them */
ctx.save();
this._poly(ctx, [PL(1), PR(1), PR(far), [PR(far)[0], Hc + 80], [PL(far)[0], Hc + 80], PL(far)]); ctx.clip();
ctx.fillStyle = '#A88C62'; ctx.fillRect(-60, PL(1)[1], W + 120, Hc + 120);
for (let i = 0; i < KS.length; i++) {
const k = KS[i], k2 = i + 1 < KS.length ? KS[i + 1] : far, y0 = PL(k)[1], y1 = PL(k2)[1], xl = PL(k2)[0] - 20, xr = PR(k2)[0] + 20, hump = 9 * k * s;
g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#DCC49A'); g.addColorStop(1, '#A98D64');
ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(xl, y1); ctx.lineTo(xl, y0);
for (let x = xl; x < xr; x += hump) ctx.quadraticCurveTo(x + hump / 2, y0 - 0.36 * hump, x + hump, y0);
ctx.lineTo(xr, y1); ctx.closePath(); ctx.fill();
/* The top edges of the floor joists. */
const thick=k*s;
ctx.fillStyle = 'rgba(92,59,29,.14)';
for(let x=xl;x<xr;x+=hump*1.3){
  ctx.beginPath(); ctx.ellipse(x,y0+2.2*thick,hump*.23,thick*.62,-.14,0,Math.PI*2);ctx.fill();
}
ctx.fillStyle='#745438';ctx.fillRect(xl,y0,xr-xl,2.6*thick);
ctx.fillStyle='#d3b285';ctx.fillRect(xl,y0,xr-xl,.8*thick);
ctx.fillStyle='#7C5E3D';ctx.fillRect(xl,y1-1.5*k2*s,xr-xl,2.4*k2*s);
}
ctx.restore();
/* the rafters, pair by pair, and the ridge they meet at */
for (let i = 0; i < KS.length; i++) {
const k = KS[i], a = PA(k), w = 3.1 * k * s;
for (let j = 0; j < 2; j++) {
const pf = (j === 0 ? PL : PR)(k);
ctx.strokeStyle = '#5F452C'; ctx.lineWidth = w + 1.8 * s; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(pf[0], pf[1]); ctx.stroke();
ctx.strokeStyle = j === 0 ? '#CDAA78' : '#B8966A'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1] + 1.3 * s); ctx.lineTo(pf[0], pf[1] + 1.3 * s); ctx.stroke();
}
}
ctx.fillStyle = '#6E5134'; this._poly(ctx, [[X(vx) - 1.8 * s, PA(1)[1]], [X(vx) + 1.8 * s, PA(1)[1]], [X(vx) + 1.8 * far * s, PA(far)[1]], [X(vx) - 1.8 * far * s, PA(far)[1]]]); ctx.fill();
/* two ties across, from rafter to rafter */
for (let i = 0; i < 2; i++) {
const k = i === 0 ? 2.3 : 5.7, l = PL(k), a = PA(k), y = l[1] + (a[1] - l[1]) * 0.55, x0 = l[0] + (a[0] - l[0]) * 0.55, x1 = 2 * X(vx) - x0, w = 2.5 * k * s;
ctx.fillStyle = '#5F452C'; ctx.fillRect(x0, y - w / 2 - 0.9 * s, x1 - x0, w + 1.8 * s);
ctx.fillStyle = '#C4A070'; ctx.fillRect(x0, y - w / 2 + 0.5 * s, x1 - x0, w);
}
/* the vent pipe, up from the floor and through the roof where the stain is */
{
const kf = (X(vx) - bx) / (54 * s), yf = Y(vy + 32 * kf) + 7 * s;
ctx.fillStyle = '#A9AEB2'; ctx.fillRect(bx - 4.5 * s, by, 9 * s, yf - by);
ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(bx - 2.6 * s, by, 2.2 * s, yf - by);
ctx.fillStyle = 'rgba(40,46,58,0.3)'; ctx.fillRect(bx + 2 * s, by, 2.5 * s, yf - by);
ctx.fillStyle = '#979CA1'; ctx.fillRect(bx - 5.6 * s, by + (yf - by) * 0.52, 11.2 * s, 7 * s);
ctx.fillStyle = 'rgba(30,20,12,0.75)'; ctx.beginPath(); ctx.ellipse(bx, by, 6.4 * s, 2.8 * s, -0.5, 0, 6.2832); ctx.fill();
}

/* The phone is low at first and comes up to aim once the camera opens. */
const wx = 181 - 4 * raise, wy = 372 - 36 * raise, hx = wx - 9, hy = wy - 27;

/* The inspector, from behind. He is drawn to a man's proportions, counted in heads (his head with its cap
   is 67 units tall): his shoulders two heads wide with his arms, the hem of his vest three heads below the top
   of his head, his legs under it, and arms that are thicker above the elbow than below it.
   Until 2026-11-12 his body was one slab, two and three quarter heads wide, that ran off the bottom of the
   screen with no waist and no legs, and his arms were two thin bars. On a phone with its bars tucked away the
   slab was four heads long. Moises saw it on the live page: he did not look like a person. */
const mx = 272, yFloor = Y(492) + Math.max(0, Hc - Y(492)) + 90;
/* his jeans: his hips, and two legs with a gap between them */
ctx.fillStyle = c(P.jeans, 0.12);
ctx.beginPath();
ctx.moveTo(X(mx - 52.8), Y(466)); ctx.lineTo(X(mx + 52.8), Y(466));
ctx.bezierCurveTo(X(mx + 57.2), Y(500), X(mx + 56.1), Y(560), X(mx + 50.6), Y(640));
ctx.lineTo(X(mx + 50.6), yFloor); ctx.lineTo(X(mx + 7.7), yFloor); ctx.lineTo(X(mx + 5.5), Y(640));
ctx.quadraticCurveTo(X(mx + 3.3), Y(560), X(mx), Y(534));
ctx.quadraticCurveTo(X(mx - 3.3), Y(560), X(mx - 5.5), Y(640));
ctx.lineTo(X(mx - 7.7), yFloor); ctx.lineTo(X(mx - 50.6), yFloor); ctx.lineTo(X(mx - 50.6), Y(640));
ctx.bezierCurveTo(X(mx - 56.1), Y(560), X(mx - 57.2), Y(500), X(mx - 52.8), Y(466));
ctx.closePath(); ctx.fill();
ctx.fillStyle = 'rgba(12,18,34,0.2)';
this._rr(ctx, X(mx - 40), Y(494), 28 * s, 29 * s, 5 * s); ctx.fill();
this._rr(ctx, X(mx + 12), Y(494), 28 * s, 29 * s, 5 * s); ctx.fill();
/* his navy shirt: his shoulders and his sides, where the vest leaves them bare */
ctx.fillStyle = c(P.cap, 0.2);
ctx.beginPath();
ctx.moveTo(X(mx - 18.7), Y(344));
ctx.quadraticCurveTo(X(mx - 44), Y(348), X(mx - 64.9), Y(357));
ctx.lineTo(X(mx - 57.2), Y(404)); ctx.lineTo(X(mx - 51.7), Y(472)); ctx.lineTo(X(mx + 51.7), Y(472)); ctx.lineTo(X(mx + 57.2), Y(404));
ctx.lineTo(X(mx + 64.9), Y(357));
ctx.quadraticCurveTo(X(mx + 44), Y(348), X(mx + 18.7), Y(344));
ctx.closePath(); ctx.fill();
/* his vest: straps over his shoulders, cut in at the arms, and a hem at his hips */
g = ctx.createLinearGradient(0, Y(350), 0, Y(484));
g.addColorStop(0, c(P.vest)); g.addColorStop(1, c(P.vest, 0.7));
ctx.fillStyle = g;
ctx.beginPath();
ctx.moveTo(X(mx - 23.1), Y(346));
ctx.quadraticCurveTo(X(mx - 41.8), Y(349), X(mx - 55), Y(356));
ctx.quadraticCurveTo(X(mx - 47.3), Y(380), X(mx - 56.1), Y(406));
ctx.bezierCurveTo(X(mx - 57.2), Y(430), X(mx - 55), Y(456), X(mx - 56.1), Y(478));
ctx.quadraticCurveTo(X(mx), Y(486), X(mx + 56.1), Y(478));
ctx.bezierCurveTo(X(mx + 55), Y(456), X(mx + 57.2), Y(430), X(mx + 56.1), Y(406));
ctx.quadraticCurveTo(X(mx + 47.3), Y(380), X(mx + 55), Y(356));
ctx.quadraticCurveTo(X(mx + 41.8), Y(349), X(mx + 23.1), Y(346));
ctx.quadraticCurveTo(X(mx), Y(374), X(mx - 23.1), Y(346));
ctx.closePath(); ctx.fill();
/* the vest's pale stripes, kept inside the vest: one around his back, two down from his shoulders */
ctx.save(); ctx.clip();
ctx.fillStyle = 'rgba(245,245,235,0.78)';
ctx.beginPath();
ctx.moveTo(X(mx - 61.6), Y(436)); ctx.quadraticCurveTo(X(mx), Y(443), X(mx + 61.6), Y(436));
ctx.lineTo(X(mx + 61.6), Y(450)); ctx.quadraticCurveTo(X(mx), Y(457), X(mx - 61.6), Y(450));
ctx.closePath(); ctx.fill();
this._poly(ctx, [[X(mx - 44), Y(344)], [X(mx - 31.9), Y(344)], [X(mx - 30.8), Y(441)], [X(mx - 42.9), Y(440)]]); ctx.fill();
this._poly(ctx, [[X(mx + 44), Y(344)], [X(mx + 31.9), Y(344)], [X(mx + 30.8), Y(441)], [X(mx + 42.9), Y(440)]]); ctx.fill();
ctx.restore();
/* The reflective webbing turns with the shoulders. */
ctx.save();
const fold = ctx.createLinearGradient(X(mx-56),0,X(mx+59),0);
fold.addColorStop(0,'rgba(36,21,13,.42)');fold.addColorStop(.18,'rgba(255,254,226,.18)');
fold.addColorStop(.46,'rgba(245,187,137,0)');fold.addColorStop(.84,'rgba(51,19,8,.18)');
fold.addColorStop(1,'rgba(17,19,31,.47)');
ctx.fillStyle=fold;
this._poly(ctx,[[X(mx-53),Y(355)],[X(mx-41),Y(346)],[X(mx+44),Y(346)],[X(mx+55),Y(354)],[X(mx+60),Y(490)],[X(mx-60),Y(490)]]);ctx.fill();
this._mark(ctx,X(mx-15),Y(384),30*s,'#fff3d0');
ctx.restore();
/* His neck, his ears, his collar, his hair and his cap keep the size and the place they had: the lines from
   the captions end at his head. */
ctx.save();
const f = 0.66;
ctx.translate(X(272), Y(300)); ctx.scale(f, f); ctx.translate(-X(319), -Y(304));
/* his neck, and his ears either side of his hair: the same skin as his hand */
ctx.fillStyle = c(P.skin, 0.28); this._rr(ctx, X(292), Y(338), 54 * s, 50 * s, 14 * s); ctx.fill();
ctx.fillStyle = c(P.skin, 0.25);
ctx.beginPath(); ctx.ellipse(X(272.5), Y(322), 7.5 * s, 11 * s, -0.12, 0, 6.2832); ctx.fill();
ctx.beginPath(); ctx.ellipse(X(365.5), Y(322), 7.5 * s, 11 * s, 0.12, 0, 6.2832); ctx.fill();
ctx.fillStyle = c(P.cap, 0.3);
ctx.beginPath(); ctx.moveTo(X(282), Y(380)); ctx.quadraticCurveTo(X(319), Y(400), X(356), Y(380)); ctx.lineTo(X(356), Y(372)); ctx.quadraticCurveTo(X(319), Y(388), X(282), Y(372)); ctx.closePath(); ctx.fill();
ctx.fillStyle = c(P.hair); ctx.beginPath(); ctx.arc(X(319), Y(304), 47 * s, 0, 6.2832); ctx.fill();
ctx.fillStyle = c(P.cap);
ctx.beginPath(); ctx.arc(X(319), Y(298), 49 * s, Math.PI * 0.98, Math.PI * 2.02); ctx.quadraticCurveTo(X(319), Y(322), X(270), Y(301)); ctx.closePath(); ctx.fill();
ctx.fillStyle = c(P.cap, 0.5); this._rr(ctx, X(303), Y(310), 32 * s, 8 * s, 4 * s); ctx.fill();
ctx.fillStyle = c(P.cap); this._poly(ctx, [[X(272), Y(296)], [X(248), Y(304)], [X(250), Y(311)], [X(274), Y(306)]]); ctx.fill();
ctx.restore();

/* His arms, in the sleeves of his navy shirt. One hangs at his side, with his hand below the cuff; the other
   holds the phone up, his elbow low and his forearm rising to it. */
ctx.lineCap = 'round'; ctx.lineJoin = 'round';
ctx.fillStyle = c(P.skin, 0.25); this._rr(ctx, X(mx + 56), Y(526), 17 * s, 38 * s, 8 * s); ctx.fill();
ctx.strokeStyle = c(P.cap, 0.2);
ctx.lineWidth = 22 * s; ctx.beginPath(); ctx.moveTo(X(mx + 68), Y(456)); ctx.lineTo(X(mx + 65), Y(528)); ctx.stroke();
ctx.lineWidth = 26 * s; ctx.beginPath(); ctx.moveTo(X(mx + 63), Y(368)); ctx.lineTo(X(mx + 68), Y(456)); ctx.stroke();
const ex = 194 - 2 * raise, ey = 416 - 6 * raise;
ctx.lineWidth = 22 * s; ctx.beginPath(); ctx.moveTo(X(ex), Y(ey)); ctx.lineTo(X(wx), Y(wy)); ctx.stroke();
ctx.lineWidth = 26 * s; ctx.beginPath(); ctx.moveTo(X(mx - 63), Y(368)); ctx.lineTo(X(ex), Y(ey)); ctx.stroke();

/* The dark, over the attic and over him. `amb` is how dark it is away from the light, `core` how dark it is
   where the light falls. Before the light there is no difference; the flash takes nearly all of it away. */
const amb = (0.85 - 0.16 * light) * (1 - 0.95 * flash), core = amb * (1 - 0.96 * light);
const dk = (a) => 'rgba(5,14,31,' + Math.max(0, Math.min(1, a)).toFixed(3) + ')';
g = ctx.createRadialGradient(bx, by, 0, bx, by, 230 * s);
g.addColorStop(0, dk(core)); g.addColorStop(0.26, dk(core)); g.addColorStop(0.55, dk(core + (amb - core) * 0.62)); g.addColorStop(1, dk(amb));
ctx.fillStyle = g; ctx.fillRect(-60, -60, W + 120, Hc + 120);
ctx.save(); ctx.globalCompositeOperation = 'lighter';
/* Three angled ribbons of light come through the far louver. */
const shaft=ctx.createLinearGradient(X(vx),Y(vy-32),X(vx-41),Y(vy+66));
shaft.addColorStop(0,'rgba(140,190,255,.23)');shaft.addColorStop(1,'rgba(86,145,229,0)');
ctx.fillStyle=shaft;
for(let i=0;i<3;i++){
  const a=vx-9+i*6;
  this._poly(ctx,[[X(a),Y(vy-29)],[X(a+5),Y(vy-29)],[X(a-23+i*18),Y(vy+66)],[X(a-40+i*18),Y(vy+66)]]);ctx.fill();
}
/* daylight through the vent in the far gable: all the light there is before Spex's */
g = ctx.createRadialGradient(X(vx), Y(vy - 22), 0, X(vx), Y(vy - 22), 50 * s);
g.addColorStop(0, 'rgba(150,185,255,0.46)'); g.addColorStop(0.28, 'rgba(120,160,240,0.17)'); g.addColorStop(1, 'rgba(120,160,240,0)');
ctx.fillStyle = g; ctx.fillRect(X(vx - 52), Y(vy - 74), 104 * s, 104 * s);
g = ctx.createLinearGradient(0, Y(vy - 22), 0, Y(vy + 60));
g.addColorStop(0, 'rgba(140,175,250,0.10)'); g.addColorStop(1, 'rgba(140,175,250,0)');
ctx.fillStyle = g; this._poly(ctx, [[X(vx - 9), Y(vy - 22)], [X(vx + 9), Y(vy - 22)], [X(vx + 62), Y(vy + 60)], [X(vx - 30), Y(vy + 60)]]); ctx.fill();
if (light > 0) {
/* Spex's light: the beam from the back of the phone to the roof, the dust in it, and the glow where it lands */
const lx = X(hx) - 2 * s, ly = Y(hy) - 19 * s, ang = Math.atan2(by - ly, bx - lx), nx = -Math.sin(ang), ny = Math.cos(ang), half = 58 * s;
g = ctx.createLinearGradient(lx, ly, bx, by);
g.addColorStop(0, 'rgba(255,244,214,' + (0.3 * light).toFixed(3) + ')'); g.addColorStop(0.5, 'rgba(255,244,214,' + (0.1 * light).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,244,214,' + (0.03 * light).toFixed(3) + ')');
ctx.fillStyle = g; this._poly(ctx, [[lx + nx * 2.5 * s, ly + ny * 2.5 * s], [bx + nx * half, by + ny * half], [bx - nx * half, by - ny * half], [lx - nx * 2.5 * s, ly - ny * 2.5 * s]]); ctx.fill();
g = ctx.createRadialGradient(bx, by, 0, bx, by, 84 * s);
g.addColorStop(0, 'rgba(255,240,205,' + (0.1 * light).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,240,205,0)');
ctx.fillStyle = g; ctx.fillRect(bx - 86 * s, by - 86 * s, 172 * s, 172 * s);
for (let i = 0; i < 16; i++) {
const along = (i * 0.137 + t * 0.012 * (1 + i % 3)) % 1, side = ((i * 37) % 17 / 8.5 - 1) * along * 0.8;
ctx.fillStyle = 'rgba(255,246,224,' + (0.5 * light * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + i * 2.1)))).toFixed(3) + ')';
ctx.beginPath(); ctx.arc(lx + (bx - lx) * along + nx * half * side, ly + (by - ly) * along + ny * half * side + Math.sin(t * 0.9 + i) * 2 * s, (0.7 + (i % 3) * 0.35) * s, 0, 6.2832); ctx.fill();
}
/* the instant it comes on */
const on = ramp(B[3] - 0.035, B[3], u) * (1 - ramp(B[3], B[3] + 0.07, u));
if (on > 0) {
g = ctx.createRadialGradient(bx, by, 0, bx, by, 170 * s);
g.addColorStop(0, 'rgba(255,246,224,' + (0.4 * on).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,246,224,0)');
ctx.fillStyle = g; ctx.fillRect(bx - 174 * s, by - 174 * s, 348 * s, 348 * s);
}
}
if (flash > 0) {
g = ctx.createRadialGradient(bx, by, 0, bx, by, 230 * s);
g.addColorStop(0, 'rgba(255,255,255,' + (0.95 * flash).toFixed(3) + ')'); g.addColorStop(0.4, 'rgba(255,255,255,' + (0.42 * flash).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
ctx.fillStyle = g; ctx.fillRect(bx - 234 * s, by - 234 * s, 468 * s, 468 * s);
}
/* Cool edge light on the cap and raised sleeve. */
ctx.strokeStyle='rgba(138,191,255,.19)'; ctx.lineWidth=1.35*s; ctx.lineCap='round';
ctx.beginPath();ctx.moveTo(X(228),Y(304));ctx.lineTo(X(240),Y(299));
ctx.bezierCurveTo(X(241),Y(270),X(262),Y(260),X(280),Y(265));ctx.stroke();
ctx.beginPath();ctx.moveTo(X(wx-10),Y(wy+10));ctx.lineTo(X(ex-11),Y(ey));ctx.stroke();
/* his phone's screen lights his hand and the side of his head a little */
g = ctx.createRadialGradient(X(hx), Y(hy), 0, X(hx), Y(hy), 44 * s);
g.addColorStop(0, 'rgba(170,195,255,0.16)'); g.addColorStop(1, 'rgba(170,195,255,0)');
ctx.fillStyle = g; ctx.fillRect(X(hx - 46), Y(hy - 46), 92 * s, 92 * s);
ctx.restore();
/* his hand is as dark as the attic around it, less a little for the screen's light */
const skin = (sh) => { const v = me._rgb(P.skin, sh), q = amb * 0.7; return me._rgba([v[0] + (9 - v[0]) * q, v[1] + (12 - v[1]) * q, v[2] + (24 - v[2]) * q]); };

/* his hand and the iPhone, at its real size beside his head */
ctx.save();
ctx.translate(X(hx), Y(hy)); ctx.rotate(-0.26 + 0.2 * raise);
const pw = 22 * s, ph = 45 * s;
ctx.fillStyle = skin(0.25); this._rr(ctx, -pw / 2 - 1.5 * s, ph * 0.03, pw + 9 * s, ph * 0.6, 8 * s); ctx.fill();
ctx.shadowColor = 'rgba(0,0,0,0.38)'; ctx.shadowBlur = 9 * d; ctx.shadowOffsetY = 3 * d;
ctx.fillStyle = '#0E0F12'; this._rr(ctx, -pw / 2, -ph / 2, pw, ph, 5.2 * s); ctx.fill();
ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
ctx.save();
this._rr(ctx, -pw / 2 + 1.5 * s, -ph / 2 + 1.5 * s, pw - 3 * s, ph - 3 * s, 3.9 * s); ctx.clip();
ctx.fillStyle = '#16181C'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
if (raise > 0) {
/* the camera's view: the underside of the roof, dark until the light comes on, then closer in on the stain at 4x */
ctx.globalAlpha = raise;
const k = 0.11 * (1 + 3 * zin), cy0 = -ph * 0.07;
this._cameraView(ctx, 0, cy0, pw, ph, k * s);
ctx.fillStyle = 'rgba(9,12,24,' + (0.8 * (1 - light) * (1 - flash)).toFixed(3) + ')'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
if (light > 0) { ctx.fillStyle = 'rgba(255,244,214,' + (0.12 * light).toFixed(3) + ')'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph); }
ctx.globalAlpha = 1;
}
/* Spex listening: its voice, low on the screen */
for (let i = 0; i < 5; i++) {
const hh = (1.6 + 3.2 * Math.abs(Math.sin(t * 6 + i * 0.9))) * s;
ctx.fillStyle = 'rgba(255,255,255,0.92)'; this._rr(ctx, (-5.6 + i * 2.5) * s, ph / 2 - 7.5 * s - hh / 2, 1.3 * s, hh, 0.65 * s); ctx.fill();
}
if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * flash).toFixed(3) + ')'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph); }
ctx.restore();
/* fingertips on the far edge, thumb on the near one */
ctx.fillStyle = skin(0.2);
for (let i = 0; i < 3; i++) { this._rr(ctx, -pw / 2 - 2.6 * s, ph * (0.05 + i * 0.135), 5.2 * s, 5 * s, 2.4 * s); ctx.fill(); }
ctx.fillStyle = skin(0.18);
ctx.save(); ctx.translate(pw / 2 - 0.5 * s, ph * 0.2); ctx.rotate(-0.42); this._rr(ctx, -4.2 * s, -10 * s, 8.4 * s, 21 * s, 4.2 * s); ctx.fill(); ctx.restore();
ctx.restore();
ctx.restore();

ctx.setTransform(d, 0, 0, d, 0, 0);
/* The film's last rows are the attic's floor, away from the light: as dark as the attic is at that moment, and
   brighter for the instant of the flash. The page under the film takes that colour on a phone. */
this._atticGround = ATTIC_FLOOR.map((v, i) => { const q = v + ([9, 12, 24][i] - v) * amb; return q + (255 - q) * 0.22 * flash; });
/* where the light falls, in the screen's own pixels (for the page's self-checks) */
this._atticSpot = Z([bx, by]);
/* the whole scene brightens for an instant as the flash fires */
if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (0.22 * flash).toFixed(3) + ')'; ctx.fillRect(0, 0, W, Hc); }

this._focus(ctx, s, u);

/* The trail follows the actual handset, including its lift and camera zoom.
   Keep the captions high enough to leave the lit patch visible. */
const say = this._say || [];
const phoneAngle = -.26+.2*raise;
const phone = Z([X(hx)+.45*ph*Math.sin(phoneAngle), Y(hy)-.45*ph*Math.cos(phoneAngle)]);

const room = this._atticSpot[1]-top;
const cs = Math.min(W/390,1.34,Math.max(.7,room/161));
const mid = top+Math.min(.43*room,99*cs);
const live = [];
for (let k=0;k<3;k++) {
  const out = k<2 ? 1-ease(ramp(B[2*k+2]-.027,B[2*k+2]+.006,u)) : 1-ease(ramp(B[6]-.029,B[6]-.005,u));
  const pq = pop(2*k), pr = pop(2*k+1);
  if (!out || !pq) continue;
  this._dialog(ctx,{first:say[2*k],reply:say[2*k+1],pq,pr,out,both:true,
    s:cs,mid,from:phone,t,align:.73,live});
}
const filed = this._filed;
/* Develop the print at the lens until the last reply has finished,
   then move it into the space where the receipt will appear. */
const develop = ease(ramp(B[5],B[5]+.03,u));
const progress = ease(ramp(B[6]-.027,B[6]+.04,u));
const pf = pop(6);
if (develop>0 && filed) {
  const w=286*cs, x=(W-w)*.58;
  if (pf>0) {
    this._shade(ctx,x,mid-30*cs,w,60*cs,pf,cs);
    ctx.save(); ctx.globalAlpha=pf;
    this._ink(ctx);
    const tx=x+(86+(1-pf)*12)*cs;
    ctx.font='700 '+(21*cs)+'px '+this._FONT;
    ctx.fillText(filed[0],tx,mid-9*cs,195*cs);
    ctx.font='600 '+(15*cs)+'px '+this._FONT;
    ctx.fillStyle=FILM_LIGHT.spex.ink;
    ctx.fillText(filed[1],tx,mid+15*cs);
    ctx.restore();
    if (pf>=.5) live.push(filed[0]);
  }
  const [ax,ay] = this._atticSpot;
  const arc = Math.sin(progress*Math.PI);
  const tx = ax+(x+35*cs-ax)*progress+arc*cs*36;
  const ty = ay+(mid-ay)*progress-arc*cs*18;
  const size = cs*(60+18*arc);
  ctx.save(); ctx.globalAlpha=develop;
  ctx.translate(tx,ty); ctx.rotate(-.07+arc*.23);
  ctx.scale(1-.22*arc,1);
  ctx.shadowColor='#061321aa'; ctx.shadowBlur=8*d; ctx.shadowOffsetY=4*d;
  ctx.fillStyle='#fff';
  this._rr(ctx,-size/2-2,-size/2-2,size+4,size+4,size*.2); ctx.fill();
  ctx.shadowBlur=ctx.shadowOffsetY=0;
  this._snapshot(ctx,0,0,size);
  if (pf>0) {
    this._icon(ctx,'check',.43*size,.42*size,11*cs*pf);
    ctx.lineWidth=1.5*cs; ctx.strokeStyle='#fff';
    ctx.beginPath();ctx.arc(.43*size,.42*size,11*cs*pf,0,2*Math.PI);ctx.stroke();
  }
  ctx.restore();
}
this._talkLive = live;
}

/* A second clock for the opt-in player. Both clocks feed the very same
   shots, lighting, dialogue and photos. No scrolling or video download. */
playFrame(ctx, w, h, dpr, sec, still) {
const part = (a,b) => Math.max(0, Math.min(1, (sec-a)/(b-a)));
const beat = (scene,a,b) => {
  const x = part(a,b), list = SEQ_STILLS[scene];
  return !still || !x ? x : list[Math.min(list.length-1,Math.floor(x*list.length))];
};
this._Hc = h;
this._isWide = true; this._heroB0 = this._heroY = 0;
this._tops = { 1: 63, 2: 63, 3: 63, 4: 55 };
this._intro = still ? 0 : Math.pow(1-part(0,3.15),2.5);
this._callU = beat(1,4.1,14.3);
this._deskU = beat(2,15.9,26.9);
this._talkU = beat(3,29.3,39.9);
const chapter = sec < 3.6 ? 0 : sec < 15 ? 1 : sec < 28 ? 2 : sec < 40.7 ? 3 : 4;
const T = still ? [1,1.6,2.65,3.8,5][chapter] :
    1 + .6*part(2.1,4.1) + .44*part(4.1,14.25) + .61*part(14.25,15.9)
      + .49*part(15.9,26.9) + .44*part(26.9,29.3) + .76*part(29.3,40.1)
      + .23*part(40.1,41.65) + .43*part(41.65,43.7);
const stillKey = [w,h,dpr,!!(this._solidCaptions && this._solidCaptions.matches),chapter,this._callU,this._deskU,this._talkU].join('/');
if (still && this._held === stillKey) return;
this._held = still ? stillKey : '';
this._draw(ctx,w,h,dpr,T,still ? 0 : sec);
const names = this._chapters;
if (!names || !names[chapter]) return;
this._screen(ctx);
ctx.save();
/* A soft top light and a moving chapter ring leave the skyline open. */
const y=32, x=31;
const stops=[0,3.6,15,28,40.7,45];
const title=names[chapter], elapsed=sec-stops[chapter];
const p=still ? 1 : this._ease(this._ramp(0,.32,elapsed));
const fraction=still ? 1 : part(stops[chapter],stops[chapter+1]);
const wash=ctx.createLinearGradient(0,0,0,85);
wash.addColorStop(0,'rgba(4,14,31,.78)');
wash.addColorStop(.43,'rgba(4,14,31,.65)');
wash.addColorStop(1,'rgba(4,14,31,0)');
ctx.fillStyle=wash; ctx.fillRect(0,0,w,85);
const hue = [FILM_LIGHT.person,FILM_LIGHT.mia,FILM_LIGHT.spex,FILM_LIGHT.spex,FILM_LIGHT.person][chapter];
ctx.beginPath(); ctx.arc(x,y,15,0,Math.PI*2);
ctx.strokeStyle='#ffffff61'; ctx.lineWidth=1.7; ctx.stroke();
ctx.beginPath();ctx.arc(x,y,15,-Math.PI/2,2*Math.PI*fraction-Math.PI/2);
ctx.strokeStyle=hue.edge;ctx.lineCap='round';ctx.stroke();
this._mark(ctx,x-9,y-9,18,'white');
ctx.globalAlpha=p;
ctx.translate(0,-5*(1-p));
this._ink(ctx);
ctx.font='600 '+Math.min(15,w*.039)+'px '+this._FONT;
ctx.fillText(title,56,y+.5,Math.max(1,w-118));
ctx.restore();
}

_coverShot() {
if (!this._cover) {
  const cv = doc.createElement('canvas');
  cv.width = 480; cv.height = 246;
  const scene = Object.create(this);
  scene._W = cv.width; scene._Hc = scene._Hh = cv.height; scene._dpr = 1;
  scene._cam = { x: -45, y: -112, z: 0.59 };
  scene._L = scene._lightAt(0.13);
  scene._dawn = 0; scene._sunY = 32; scene._isWide = true;
  scene._callU = scene._deskU = 0;
  const g = cv.getContext('2d');
  scene._sky(g, cv.width, cv.height, 0);
  scene._world(g, cv.width, cv.height, 0, 1);
  scene._fx(g, cv.width, cv.height, 0, 1);
  this._cover = cv;
}
return this._cover;
}

_coverPage(ctx) {
const ink = '#162130';
this._mark(ctx, 13, 11, 16, ink);
ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
ctx.font = '700 12px ' + this._FONT; ctx.fillText(this._brand, 34, 20);
this._icon(ctx, 'check', 150, 19, 8.5);
ctx.save();
this._rr(ctx, 12, 36, 148, 76, 6); ctx.clip();
ctx.drawImage(this._coverShot(), 12, 36, 148, 76);
ctx.restore();
ctx.fillStyle = ink;
ctx.font='700 12.5px '+this._FONT;
ctx.fillText(this._reportTitle,13,129,146);
ctx.fillStyle = '#E8ECF0'; ctx.fillRect(13, 144, 146, 1);
this._snapshot(ctx, 32, 174, 38);
if (this._filed) {
  ctx.fillStyle = ink; ctx.font = '700 11.5px ' + this._FONT;
  ctx.fillText(this._filed[0], 59, 167, 102);
  ctx.fillStyle = '#546171'; ctx.font = '500 10.5px ' + this._FONT;
  ctx.fillText(this._filed[1], 59, 182, 102);
}
ctx.fillStyle = '#E8ECF0'; ctx.fillRect(13, 204, 146, 1);
}

_pagesE(ctx, W, H, t, T) {
const ramp = this._ramp, ease = this._ease, G = this._G;
const top = this._tops[4], room = H - top;
const s = Math.min(W / 390, room / 364);
const a = ramp(4.54, 4.90, T);
if (a <= 0 || s <= 0) return;
this._screen(ctx);
const ex = W / 2, ey = top + Math.max(130 * s, room * 0.35);
const from = [this._pt(1, 115, -73), this._pt(1, -37, -60), this._pt(1, -245, -55),
              this._pt(G.k, G.xF + 118, G.yG - 75), this._pt(1, 232, -79), this._pt(1, 40, -175)];
/* The pages fan into place, then hold long enough to recognise the
   property and the finding before the web report scrolls over the film. */
for (let i = 0; i < from.length; i++) {
  const u = ease(ramp(i * 0.104, i * 0.104 + 0.48, a));
  if (!u) continue;
  const f = from[i], side = i % 2 ? 1 : -1;
  const fan = i === 5 ? 0 : side * (5 - i);
  const arc = Math.sin(Math.PI * u);
  const x = f[0] + (ex + fan * 1.6 * s - f[0]) * u + side * arc * 16 * s;
  const y = f[1] + (ey + (5 - i) * 1.4 * s - f[1]) * u - arc * 42 * s;
  const sc = s * (0.12 + 0.88 * u);
  ctx.save(); ctx.globalAlpha = Math.min(1, u * 4);
  ctx.translate(x, y); ctx.rotate(side * (1 - u) * 0.5 + fan * 0.026); ctx.scale(sc, sc);
  ctx.translate(-86, -110);
  ctx.shadowColor = 'rgba(0,12,31,0.36)'; ctx.shadowBlur = (i ? 8 : 24) * this._dpr;
  ctx.shadowOffsetY = (i ? 3 : 12) * this._dpr;
  ctx.fillStyle = i === 5 ? '#FFFFFF' : '#F2F5FC';
  this._rr(ctx, 0, 0, 172, 220, 9); ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  if (i === 5) this._coverPage(ctx);
  else {
    /* Secondary sheets carry the same evidence as the cover. */
    ctx.fillStyle = '#384D62'; ctx.fillRect(14, 14, 65, 5);
    ctx.fillStyle = '#CBD4DF';
    for (let k = 0; k < 9; k++) ctx.fillRect(14, 32 + k * 11, (k + i) % 4 === 3 ? 92 : 144, 3.2);
    if (i % 2 === 0) this._snapshot(ctx, 40, 167, 52);
  }
  ctx.restore();
}
}
}

var cv = doc.querySelector('canvas[data-film]');
if (cv && cv.getContext && window.requestAnimationFrame) {
var film = new Film(cv);
film.start();
window.__inspyxFilm = film;
bindCinema(film);
doc.addEventListener('DOMContentLoaded', bindKeys, {once:true});
}

/* Only a fine pointer tilts the surface. Phones get the same press
   depth without gyroscope permissions or a touchmove listener. */
function bindKeys() {
  if (!window.matchMedia || !window.PointerEvent) return;
  const active = window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  const box = film._box;
  box.addEventListener('pointermove',e => {
    if (!active.matches || e.pointerType !== 'mouse') return;
    const r = box.getBoundingClientRect();
    film._aim = {pan: (e.clientX-r.left)/r.width-.5,tilt: (e.clientY-r.top)/r.height-.5};
  });
  const center = () => { film._aim = null; };
  box.addEventListener('pointerleave',center);
  box.addEventListener('pointercancel',center);
  const keys = doc.querySelectorAll('.hero-actions > button,.hero-actions > a,.bar .btn-sm');
  keys.forEach((el) => {
    const cue = el.hasAttribute('data-try') ? 'spex' : el.hasAttribute('data-try-mia') ? 'mia' : '';
    const reset = () => {
      ['--rx','--ry','--beam'].forEach(k => el.style.removeProperty(k));
      if (film._cue === cue) film._cue = '';
    };
    el.addEventListener('focus',() => { if (active.matches) film._cue = cue; });
    el.addEventListener('click',reset);
    el.addEventListener('pointermove',e => {
      if (!active.matches || e.pointerType !== 'mouse') return;
      film._cue = cue;
      const r = el.getBoundingClientRect();
      const x = (e.clientX-r.left)/r.width, y = (e.clientY-r.top)/r.height;
      el.style.setProperty('--rx', ((.5-y)*10).toFixed(2)+'deg');
      el.style.setProperty('--ry', ((x-.5)*7).toFixed(2)+'deg');
      el.style.setProperty('--beam', Math.round(100*x)+'%');
    });
    el.addEventListener('pointerleave',reset);
    el.addEventListener('pointercancel',reset);
    el.addEventListener('blur',reset);
  });
}

function bindCinema(background) {
  const open = doc.querySelector('[data-watch]'), modal = doc.querySelector('[data-cinema]');
  if (!open || !modal || !modal.showModal) return;
  const screen = modal.querySelector('canvas'), toggle = modal.querySelector('[data-toggle]');
  const slider = modal.querySelector('input'), time = modal.querySelector('[data-time]');
  const length = Number(slider.max);
  let player, ctx, frame = 0, pos = 0, start = 0, last = -1, playing = false;
  function draw() {
    const w = screen.clientWidth, h = screen.clientHeight, d = Math.min(2,window.devicePixelRatio || 1);
    if (!w || !h) return;
    if (screen.width !== Math.round(w*d) || screen.height !== Math.round(h*d)) {
      screen.width = Math.round(w*d); screen.height = Math.round(h*d);
      player._held = '';
    }
    player.playFrame(ctx,w,h,d,pos,player._still());
    slider.value = pos.toFixed(1);
    const clock = '0:'+String(Math.floor(pos)).padStart(2,'0')+' / 0:'+length;
    if (time.textContent !== clock) time.textContent = clock;
  }
  function run(on) {
    cancelAnimationFrame(frame);
    playing = on;
    if (on) {
      if (pos >= length) { pos = 0; draw(); }
      start = performance.now()-pos*1000;
      last = -1;
      frame = requestAnimationFrame(tick);
    }
    toggle.toggleAttribute('data-paused',!on && pos < length);
    toggle.toggleAttribute('data-ended',!on && pos >= length);
    toggle.setAttribute('aria-label',on ? 'Pause' : pos >= length ? 'Replay' : 'Play');
  }
  function tick(now) {
    if (!playing || !modal.open) return;
    pos = Math.min(length, Math.max(0,(now-start)/1000));
    if (last < 0 || now-last >= 1000/30-1 || pos >= length) { draw(); last = now; }
    if (pos >= length) run(false);
    else frame = requestAnimationFrame(tick);
  }
  open.hidden = false;
  open.addEventListener('click',() => {
    if (!player) {
      player = new Film(screen);
      ctx = screen.getContext('2d');
      filmFaces(() => { if (player && modal.open) { player._held = ''; draw(); } });
    }
    pos = 0;
    modal.showModal();
    background._watching = true;
    draw(); run(true);
  });
  const flip = () => run(!playing);
  toggle.addEventListener('click',flip);
  screen.addEventListener('click',flip);
  let dragging = false;
  slider.addEventListener('pointerdown',() => {
    dragging = playing;
    if (playing) run(false);
  });
  const release = () => {
    if (dragging && pos < length && modal.open && !doc.hidden) run(true);
    dragging = false;
  };
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  slider.addEventListener('input',() => {
    pos = Number(slider.value);
    draw(); run(playing && pos < length);
  });
  modal.addEventListener('keydown',e => {
    if (e.key === ' ' && e.target === slider) { e.preventDefault(); if (!e.repeat) flip(); }
  });
  modal.querySelector('[data-close]').addEventListener('click',() => modal.close());
  modal.addEventListener('click',e => { if (e.target === modal) modal.close(); });
  modal.addEventListener('close',() => {
    if (modal.open) return;
    dragging = false;
    run(false); background._watching = false;
    screen.width = screen.height = 1;
    player = null; ctx = null;
    open.focus({preventScroll:true});
  });
  window.addEventListener('resize',() => { if (modal.open) draw(); });
  doc.addEventListener('visibilitychange',() => { if (modal.open && doc.hidden) { dragging = false; run(false); } });
}

/* ------------------------------------------------------------------
   The time-back calculator
   ------------------------------------------------------------------ */
(function () {
var box = doc.querySelector('[data-calc]');
if (!box) return;
/* The starting numbers are low on purpose (Moises, 2026-11-12): the visitor raises them to their own. */
var v = { insp: 3, hrs: 1, calls: 1, fee: 400 };
var lim = { insp: [1, 20, 1], hrs: [0.5, 8, 0.5], calls: [0, 40, 1], fee: [150, 1500, 25] };
var num = function (n) { return String(Math.round(n * 10) / 10); };
var put = function (k, t) { var el = box.querySelector('[data-v="' + k + '"]'); if (el && el.textContent !== t) el.textContent = t; };
var render = function () {
var callsMonth = Math.round(v.calls * 52 / 12);
put('insp', String(v.insp)); put('hrs', num(v.hrs)); put('calls', String(v.calls)); put('fee', '$' + v.fee);
put('hoursWeek', num(v.insp * v.hrs)); put('hoursUnit', v.insp * v.hrs === 1 ? 'hour' : 'hours');
put('dollars', '$' + (callsMonth * v.fee).toLocaleString('en-US'));
var btns = box.querySelectorAll('[data-step]');
for (var i = 0; i < btns.length; i++) {
var k = btns[i].getAttribute('data-step'), d = parseFloat(btns[i].getAttribute('data-d'));
btns[i].disabled = d < 0 ? v[k] <= lim[k][0] : v[k] >= lim[k][1];
}
};
box.addEventListener('click', function (e) {
var b = e.target && e.target.closest ? e.target.closest('[data-step]') : null;
if (!b || b.disabled) return;
var k = b.getAttribute('data-step'), d = parseFloat(b.getAttribute('data-d'));
if (!lim[k]) return;
v[k] = Math.min(lim[k][1], Math.max(lim[k][0], v[k] + d * lim[k][2]));
render();
});
render();
})();

/* ------------------------------------------------------------------
   The waitlist form. It saves to Inspyx's own database (Supabase):
   join_waitlist() takes the email and the two answers and gives back
   "ok", "invalid" or "busy". The key below is the public one that is
   meant to sit in a web page.
   ------------------------------------------------------------------ */
(function () {
var form = doc.querySelector('[data-join]');
if (!form) return;
var API = 'https://btxlrfvqifnrnxffohsz.supabase.co/rest/v1/rpc/join_waitlist';
var KEY = 'sb_publishable_iFfCyDj7e5cnTsWC7aDO8Q_BD5bG_io';
/* the words for a busy moment and a failed send are written on the form in index.html */
var MSG = {
busy: form.getAttribute('data-msg-busy') || '',
fail: form.getAttribute('data-msg-fail') || '',
wait: form.getAttribute('data-label-busy') || ''
};
var email = form.querySelector('input[type=email]');
var err = form.querySelector('.err');
var fail = form.querySelector('[data-fail]');
var btn = form.querySelector('[data-submit]');
var done = doc.querySelector('[data-joined]');
var label = btn ? btn.textContent : '';
var picked = { who: '', uses: '' };
var busy = false;

form.addEventListener('click', function (e) {
var b = e.target && e.target.closest ? e.target.closest('[data-pick]') : null;
if (!b) return;
var k = b.getAttribute('data-pick'), val = b.getAttribute('data-val');
picked[k] = picked[k] === val ? '' : val;
var all = form.querySelectorAll('[data-pick="' + k + '"]');
for (var i = 0; i < all.length; i++) all[i].setAttribute('aria-pressed', all[i].getAttribute('data-val') === picked[k] ? 'true' : 'false');
});

var showErr = function (on) {
if (err) err.hidden = !on;
if (email) { if (on) email.setAttribute('aria-invalid', 'true'); else email.removeAttribute('aria-invalid'); }
};
var showFail = function (text) {
if (!fail) return;
fail.textContent = text || '';
fail.hidden = !text;
};
var setBusy = function (on) {
busy = on;
if (!btn) return;
btn.disabled = on;
btn.textContent = on && MSG.wait ? MSG.wait : label;
};
var finish = function () {
form.hidden = true;
if (done) { done.hidden = false; try { done.focus({ preventScroll: true }); } catch (e) { done.focus(); } }
};
if (email) email.addEventListener('input', function () { showErr(false); showFail(''); });

/* which page, and which ad or link, brought them here (no cookies) */
var source = function () {
var out = [];
try {
var q = new URLSearchParams(location.search), keys = ['utm_source', 'utm_medium', 'utm_campaign', 'ref'];
for (var i = 0; i < keys.length; i++) { var s = q.get(keys[i]); if (s) out.push(keys[i].replace('utm_', '') + '=' + s.slice(0, 40)); }
} catch (e) { /* older browsers: no source */ }
return out.join(' ').slice(0, 160);
};

form.addEventListener('submit', function (e) {
e.preventDefault();
if (busy) return;
var value = ((email && email.value) || '').trim();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) || value.length > 160) { showErr(true); if (email) email.focus(); return; }
showErr(false); showFail('');
/* a hidden field people never see; whatever fills it in is not a person */
var trap = form.querySelector('input[name="website"]');
if (trap && trap.value) { finish(); return; }
/* a preview copy of the page (the form is marked data-preview) shows the result and sends nothing */
if (form.hasAttribute('data-preview')) { finish(); return; }
setBusy(true);
var ctl = window.AbortController ? new AbortController() : null;
var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
fetch(API, {
method: 'POST',
headers: { 'Content-Type': 'application/json', 'apikey': KEY, 'Authorization': 'Bearer ' + KEY },
body: JSON.stringify({ p_email: value, p_who: picked.who, p_uses: picked.uses, p_page: (location.host + location.pathname).slice(0, 120), p_source: source() }),
signal: ctl ? ctl.signal : undefined
}).then(function (r) {
return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status));
}).then(function (answer) {
clearTimeout(timer); setBusy(false);
if (answer === 'ok') finish();
else if (answer === 'invalid') { showErr(true); if (email) email.focus(); }
else if (answer === 'busy') showFail(MSG.busy);
else showFail(MSG.fail);
}).catch(function () {
clearTimeout(timer); setBusy(false);
showFail(MSG.fail);
});
});
})();

/* The report's product shot under the film: --p runs 0 to 1 as it scrolls into view, and the stylesheet
   turns the phone toward the reader by it. With "reduce motion" on it is left alone, at its resting pose. */
(function () {
var shot = doc.querySelector('[data-shot]');
if (!shot || !window.requestAnimationFrame) return;
if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
var asked = false;
function turn() {
asked = false;
var r = shot.getBoundingClientRect(), vh = window.innerHeight || 1;
var p = (vh - r.top) / (vh * 0.62 + r.height * 0.3);
shot.style.setProperty('--p', Math.max(0, Math.min(1, p)).toFixed(3));
}
function ask() { if (!asked) { asked = true; window.requestAnimationFrame(turn); } }
window.addEventListener('scroll', ask, { passive: true });
window.addEventListener('resize', ask);
turn();
// a mouse over the stage leans the scene a little toward it (never on touch screens, where a finger is scrolling)
if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
shot.addEventListener('pointermove', function (e) {
if (e.pointerType && e.pointerType !== 'mouse') return;
var r = shot.getBoundingClientRect();
if (!r.width || !r.height) return;
shot.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
shot.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
});
shot.addEventListener('pointerleave', function () {
shot.style.setProperty('--mx', '0');
shot.style.setProperty('--my', '0');
});
})();

})();

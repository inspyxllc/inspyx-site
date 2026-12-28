/* The Gablewalk home page: its four row videos, the waitlist form and the promise's place under the first
   screen's buttons. Plain JavaScript, no libraries. The words all live in index.html.
   The page loads the minified copy of this file, home.min.<hash>.js (the first 8 of its SHA-256): after a change here,
   make it again with esbuild --minify and name it in index.html and vercel.json. */
(function () {
'use strict';

var doc = document;
/* The wide layout's rule, as the page's stylesheet writes it. */
var WIDE_Q = '(min-width: 960px) and (min-height: 520px)';
/* After Stripe's checkout the page shows one message and nothing else runs. */
if (doc.documentElement.hasAttribute('data-billing')) return;

/* A raised key that presses itself: soon after it is wanted, then every few seconds until it is not. A movement that
   starts is what the eye catches; one that never stops is soon not seen. (Less motion asked for: the page's style.) */
function nudger(key) {
  var tick = 0, on = false;
  function soon(ms) { tick = setTimeout(function () { key.classList.add('is-nudge'); }, ms); }
  key.addEventListener('animationend', function (e) {
    if (e.target !== key || e.animationName !== 'key-hop') return;
    key.classList.remove('is-nudge');
    if (on) soon(6000);
  });
  return function (want) {
    if (want === on) return;
    on = want; clearTimeout(tick);
    if (on) soon(1200); else key.classList.remove('is-nudge');
  };
}
/* The first screen's pair: each presses itself once, one after the other, when the opening is over; no more than that,
   so that "Start your plan" stays the first thing seen. */
Array.prototype.forEach.call(doc.querySelectorAll('.cta .key'), function (key, i) {
  setTimeout(function () { if (!doc.hidden && window.pageYOffset < 200) key.classList.add('is-nudge'); }, 2600 + i * 1700);
  key.addEventListener('animationend', function (e) { if (e.target === key && e.animationName === 'key-hop') key.classList.remove('is-nudge'); });
});

/* ------------------------------------------------------------------
   The videos
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var small = window.matchMedia('(max-width: 719px) and (orientation: portrait)');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = Array.prototype.map.call(document.querySelectorAll('[data-row-video] .nr-media'), function (box) {
    var v = box.querySelector('video');
    var it = { box: box, v: v, pp: box.querySelector('.nv-pp'), big: box.querySelector('.nv-big'), hear: box.querySelector('.nv-hear'), seen: false, held: false, asked: still };
    v.muted = true;
    if (it.hear) it.nudge = nudger(it.hear);
    return it;
  });
  if (!items.length) return;
  /* the file for this width of screen; the still picture under it is the page's own <picture> */
  function file(it) { return it.v.getAttribute(small.matches ? 'data-phone' : 'data-wide'); }
  function load(it) { if (!it.v.getAttribute('src')) { it.v.preload = 'auto'; it.v.src = file(it); } }
  /* the phone was turned: the other shape's file, from the same moment, with the sound if it was on */
  function resize() {
    items.forEach(function (it) {
      if (!it.v.getAttribute('src')) return;
      var at = it.v.currentTime, on = it.seen && !it.held && !it.asked;
      it.box.classList.remove('started', 'failed');
      it.v.src = file(it);
      if (at) it.v.addEventListener('loadedmetadata', function () { try { it.v.currentTime = at; } catch (e) {} }, { once: true });
      if (on) play(it);
    });
  }
  function paint(it) {
    var on = !it.v.paused;
    var had = doc.activeElement === it.big;
    it.box.classList.toggle('playing', on);
    it.box.classList.toggle('still', !on && it.asked);
    /* the large button is going: its focus moves to the small one */
    if (had && !it.box.classList.contains('still')) it.pp.focus({ preventScroll: true });
    it.pp.setAttribute('aria-label', on ? 'Pause the video' : 'Play the video');
    if (it.hear) {
      var loud = on && !it.v.muted;
      if (loud) it.heard = true;   /* once it has been pressed, it has been found */
      it.nudge(on && it.seen && !it.heard);
      it.hear.setAttribute('aria-pressed', String(loud));
      it.hear.querySelector('span').textContent = loud ? 'Turn sound off' : it.hear.getAttribute('data-hear');
    }
  }
  /* play() is asked for at once: Safari loads nothing until it is */
  function play(it) {
    load(it);
    var p = it.v.play();
    if (p && p.catch) p.catch(function (e) {
      if (!e || e.name !== 'NotAllowedError') return;
      if (!it.v.muted) { it.v.muted = true; play(it); return; }
      it.asked = true; paint(it);
    });
  }
  function hush(it) { it.v.muted = true; paint(it); }
  items.forEach(function (it) {
    /* the video shows once it runs; until then, and if its file cannot be had, the still picture stands */
    it.v.addEventListener('playing', function () { it.box.classList.add('started'); });
    it.v.addEventListener('error', function () { it.box.classList.remove('started'); it.box.classList.add('failed'); });
    ['play', 'pause', 'volumechange'].forEach(function (n) { it.v.addEventListener(n, function () { paint(it); }); });
    function toggle() {
      if (it.v.paused) { it.held = false; it.asked = false; play(it); }
      else { it.held = true; it.v.pause(); }
    }
    it.pp.addEventListener('click', toggle);
    it.big.addEventListener('click', toggle);
    if (it.hear) it.hear.addEventListener('click', function () {
      if (!it.v.paused && !it.v.muted) { hush(it); return; }
      items.forEach(hush);
      it.held = false; it.asked = false; load(it);
      it.v.muted = false;
      try { it.v.currentTime = 0; } catch (e) {}
      play(it);
    });
  });
  if (small.addEventListener) small.addEventListener('change', resize); else if (small.addListener) small.addListener(resize);
  doc.addEventListener('visibilitychange', function () {
    items.forEach(function (it) {
      if (doc.hidden) { it.v.muted = true; it.v.pause(); paint(it); }
      else if (it.seen && !it.held && !it.asked) play(it);
    });
  });
  if (!window.IntersectionObserver) { items.forEach(function (it) { it.asked = true; paint(it); }); return; }
  var near = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (!e.isIntersecting) return; items.forEach(function (it) { if (it.box === e.target && !still) load(it); }); });
  }, { rootMargin: window.innerHeight + 'px 0px' });
  /* a file is asked for about a screen before it is wanted, and never while the page is only loading: the watch for
     "about a screen away" starts at the first scroll, or at once for a visitor who arrives further down */
  var armed = false;
  function arm() {
    if (armed) return;
    armed = true;
    window.removeEventListener('scroll', arm);
    items.forEach(function (it) { near.observe(it.box); });
  }
  window.addEventListener('scroll', arm, { passive: true });
  if (window.pageYOffset > 0) arm();
  var view = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      items.forEach(function (it) {
        if (it.box !== e.target) return;
        /* half of it in view, or enough of it to fill most of the window: no screen is too low to play it */
        it.seen = e.intersectionRatio >= 0.5 || (e.isIntersecting && e.intersectionRect.height >= 0.6 * window.innerHeight);
        if (!it.seen) { it.v.muted = true; if (!it.v.paused) it.v.pause(); if (still) it.asked = true; paint(it); }
        else if (!it.held && !it.asked && !doc.hidden) play(it);
      });
    });
  }, { threshold: Array.apply(null, Array(21)).map(function (x, i) { return i / 20; }) });
  items.forEach(function (it) { view.observe(it.box); paint(it); });
})();

/* ------------------------------------------------------------------
   The office In/Out board: the opening, the badges' swing, and what each badge does
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var board = document.querySelector('.bd');
  if (!board) return;
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  /* what each badge does */
  function go(id) {
    var h = document.getElementById(id);
    if (!h) return;
    var how = reduce.matches ? 'instant' : 'smooth';
    h.focus({ preventScroll: true });
    h.scrollIntoView({ behavior: how, block: 'start' });
  }
  Array.prototype.forEach.call(board.querySelectorAll('[data-bd]'), function (b) {
    b.addEventListener('click', function () {
      var who = b.getAttribute('data-bd');
      if (who === 'mia') { if (window.InspyxDemos) window.InspyxDemos.openMia(b); }
      else go(who === 'booker' ? 'office-h' : 'agents-h');
    });
  });
  /* a badge reached with the keyboard is brought on screen, its label with it */
  Array.prototype.forEach.call(board.querySelectorAll('.bd-card'), function (b) {
    b.addEventListener('focus', function () {
      if (!b.matches(':focus-visible')) return;
      var r = b.getBoundingClientRect(), tip = b.querySelector('.bd-tip').getBoundingClientRect(), bar = document.querySelector('.bar');
      if (r.top < (bar ? bar.getBoundingClientRect().bottom : 0) || Math.max(r.bottom, tip.bottom) > window.innerHeight) b.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    });
  });
  /* "reduce motion" is read each time, so that switching it on during the visit holds */
  if (reduce.matches || !window.IntersectionObserver || !window.requestAnimationFrame) { root.classList.remove('board-wait'); return; }

  var MAX = 9, PUSH = 69;   /* degrees; and the speed (degrees a second) that swings that far */
  function clamp(x, m) { return x > m ? m : x < -m ? -m : x; }
  var shadows = board.querySelectorAll('.bd-sh');
  var badges = Array.prototype.map.call(board.querySelectorAll('.bd-badge'), function (el, i) {
    return { el: el, sh: shadows[i], a: 0, va: 0, t: 0, vt: 0, s: 0, moving: false, x: null, at: 0 };
  });
  /* a tag: at = 0 is OUT, 1 is IN; the two tags stand 1.4 cm apart and the pictures change over halfway */
  var tags = Array.prototype.map.call(board.querySelectorAll('.bd-tag'), function (el) {
    var home = el.getAttribute('data-at') === 'IN' ? 1 : 0;
    return { el: el, home: home, at: home, from: home, to: home, t: 0, sliding: false };
  });
  var you = tags[tags.length - 1];
  function place(g) {
    var d = g.at - g.home;
    g.el.style.transform = d ? 'translateX(calc(var(--u) * ' + (1.4 * d).toFixed(3) + '))' : '';
    g.el.setAttribute('data-at', g.at >= 0.5 ? 'IN' : 'OUT');
  }
  function slide(g, to) { g.from = g.at; g.to = to; g.t = 0; g.sliding = true; wake(); }

  var clock = 0, events = [], raf = 0, last = 0, seen = false, enough = false, opened = false;
  function later(s, f) { events.push({ t: clock + s, f: f }); wake(); }
  function paint(b) {
    var on = b.a || b.t || b.s;
    b.el.style.transform = on ? 'perspective(900px) rotate(' + b.a.toFixed(3) + 'deg) rotateY(' + b.t.toFixed(3) + 'deg)' : '';
    b.sh.style.transform = on ? 'rotate(' + b.s.toFixed(3) + 'deg)' : '';
  }
  function step(dt) {
    clock += dt;
    var due = events.filter(function (e) { return e.t <= clock; });
    events = events.filter(function (e) { return e.t > clock; });
    due.forEach(function (e) { e.f(); });
    var busy = events.length > 0;
    tags.forEach(function (g) {
      if (!g.sliding) return;
      g.t += dt;
      var p = Math.min(1, g.t / 0.26), q = p - 1;
      /* a tiny overshoot, as a real slider clicks home */
      g.at = g.from + (g.to - g.from) * (1 + 2.3 * q * q * q + 1.3 * q * q);
      if (p === 1) { g.at = g.to; g.sliding = false; } else busy = true;
      place(g);
    });
    badges.forEach(function (b) {
      if (!b.moving) return;
      for (var left = dt; left > 0; left -= 0.008) {
        var h = Math.min(0.008, left);
        b.va += (-38 * b.a - 1.7 * b.va) * h; b.a = clamp(b.a + b.va * h, MAX);
        b.vt += (-60 * b.t - 2.6 * b.vt) * h; b.t = clamp(b.t + b.vt * h, MAX);
        b.s += (b.a - b.s) * Math.min(1, h / 0.07);
      }
      if (Math.abs(b.a) < 0.06 && Math.abs(b.va) < 0.4 && Math.abs(b.t) < 0.1 && Math.abs(b.vt) < 0.8 && Math.abs(b.s) < 0.08) { b.a = b.va = b.t = b.vt = b.s = 0; b.moving = false; }
      else busy = true;
      paint(b);
    });
    return busy;
  }
  function frame(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    raf = step(dt) ? window.requestAnimationFrame(frame) : 0;
    if (!raf) board.removeAttribute('data-moving');
  }
  function wake() {
    if (raf || !seen || document.hidden || reduce.matches) return;
    last = 0; board.setAttribute('data-moving', '');
    raf = window.requestAnimationFrame(frame);
  }
  /* off screen or hidden: everything comes to rest where it belongs */
  function rest() {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0; events = []; board.removeAttribute('data-moving');
    badges.forEach(function (b) { b.a = b.va = b.t = b.vt = b.s = 0; b.moving = false; paint(b); });
    if (opened) tags.forEach(function (g) { g.at = g.home; g.sliding = false; place(g); });
  }
  function push(b, va, vt) {
    if (reduce.matches) return;
    if (Math.abs(va) > Math.abs(b.va)) b.va = clamp(va, PUSH);
    if (Math.abs(vt) > Math.abs(b.vt)) b.vt = clamp(vt, PUSH);
    badges.forEach(function (o) { if (o !== b) o.el.removeAttribute('data-top'); });
    b.el.setAttribute('data-top', '');
    b.moving = true; wake();
  }
  badges.forEach(function (b) {
    var card = b.el.querySelector('button');
    card.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      var at = e.timeStamp, dt = (at - b.at) / 1000;
      if (b.x !== null && dt > 0 && dt < 0.1) {
        var vx = (e.clientX - b.x) / dt;
        push(b, -vx * 0.04, vx * 0.05);
      }
      b.x = e.clientX; b.at = at;
    });
    card.addEventListener('pointerleave', function () { b.x = null; });
    card.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch' || e.pointerType === 'pen') push(b, b.va < 0 ? -24 : 24, 16); });
  });
  var me = board.querySelector('.bd-me');
  me.hidden = false;
  me.addEventListener('click', function () {
    if (reduce.matches || !opened || events.length) return;
    slide(you, 1);
    later(0.9, function () { slide(you, 0); });
  });

  /* the opening, once */
  if (root.classList.contains('board-wait')) {
    window.__board = true;
    tags.forEach(function (g) { g.at = 1 - g.home; place(g); });
    root.classList.remove('board-wait');
  } else opened = true;
  function open() {
    if (opened || !enough || document.hidden || reduce.matches) return;
    opened = true;
    [0.5, 0.8, 1.1].forEach(function (s, i) {
      later(s, function () { slide(tags[i], 1); });
      later(s + 0.13, function () { badges[i].va = i % 2 ? -19 : 19; badges[i].moving = true; });
    });
    later(1.9, function () { slide(you, 0); });
  }
  var started = false;
  new IntersectionObserver(function (es) {
    var e = es[es.length - 1];
    seen = e.isIntersecting;
    enough = e.intersectionRatio >= 0.4;
    if (!seen) { if (started) rest(); return; }
    if (enough) { open(); if (opened) started = true; }
  }, { threshold: [0, 0.4] }).observe(board);
  document.addEventListener('visibilitychange', function () { if (document.hidden) { if (opened) rest(); } else open(); });
  function motion() {
    if (reduce.matches) { opened = true; rest(); }
    me.hidden = reduce.matches;
  }
  if (reduce.addEventListener) reduce.addEventListener('change', motion); else if (reduce.addListener) reduce.addListener(motion);
})();

/* ------------------------------------------------------------------
   The closing board: your badge settles on its hook, once, when the board comes into view
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var end = document.querySelector('.eb');
  if (!end || !window.IntersectionObserver) return;
  var io = new IntersectionObserver(function (es) {
    if (!es[es.length - 1].isIntersecting) return;
    io.disconnect();
    end.classList.add('is-in');
  }, { threshold: 0.3 });
  io.observe(end);
})();

/* ------------------------------------------------------------------
   The page's own ground: what an iPhone shows past the page's ends and behind Safari's bars
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var rows = document.querySelector('.nrows'), end = document.querySelector('.guides-home');
  if (!rows || !end) return;
  var now = '';
  /* the stylesheet's sky on the first screen, white once the rows fill the lower half, black from the guides
     on (the footer's black), at every width */
  function ground() {
    var h = window.innerHeight, c = '';
    if (end.getBoundingClientRect().top < h) c = '#000';
    else if (rows.getBoundingClientRect().top < h / 2) c = '#fff';
    if (c === now) return;
    now = c;
    document.documentElement.style.backgroundColor = c;
    document.body.style.backgroundColor = c;
  }
  window.addEventListener('scroll', ground, { passive: true });
  window.addEventListener('resize', ground);
  window.addEventListener('load', ground);
  ground();
})();

/* ------------------------------------------------------------------
   Who Gablewalk is for: its row takes the keyboard's focus only where it is wider than the window
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var row = document.querySelector('.who-row');
  if (!row) return;
  function reach() {
    if (row.scrollWidth > row.clientWidth + 1) row.setAttribute('tabindex', '0');
    else row.removeAttribute('tabindex');
  }
  window.addEventListener('resize', reach);
  window.addEventListener('load', reach);
  reach();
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

/* The first screen's promise is read where it is seen. On a phone it stands above the two buttons, as in the page's
   source; on a wide screen the stylesheet shows it under them. A screen reader reads the source's order, so on a wide
   screen the promise is put after the row of buttons, and back before it when the layout turns narrow. It is not a
   control, so the keyboard's order is the same either way, and the stylesheet places it the same either way. */
(function () {
var p = doc.querySelector('.hero-in > .promise'), row = doc.querySelector('.hero-in > .cta');
if (!p || !row || !window.matchMedia) return;
var wide = window.matchMedia(WIDE_Q);
function place() {
if (wide.matches) { if (row.nextElementSibling !== p) row.parentNode.insertBefore(p, row.nextSibling); }
else if (p.nextElementSibling !== row) row.parentNode.insertBefore(p, row);
}
place();
if (wide.addEventListener) wide.addEventListener('change', place); else if (wide.addListener) wide.addListener(place);
})();

/* ------------------------------------------------------------------
   The report on a phone, a tablet and a laptop (agents section)
   ------------------------------------------------------------------
   Each device holds the real report page on the made-up sample (report-demo.html, one frame a device, loaded when the
   section is near). The one in front plays its short run, then the next comes forward. Tapping a device behind brings
   it forward; "Try it yourself" hands the one in front to the visitor: in place on a wide
   screen, at full size on a small one. */
(function () {
  var show = doc.querySelector('.ag-show');
  if (!show || !window.IntersectionObserver || !window.Promise || !window.matchMedia) return;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var wide = window.matchMedia(WIDE_Q);
  var act = show.querySelector('.ag-act'), pp = show.querySelector('.ag-pp'), tryIt = show.querySelector('.ag-try');
  var on = 0, seen = false, held = still, taken = false, full = null, turn = 0;
  var devs = Array.prototype.map.call(show.querySelectorAll('.ag-dev'), function (el) {
    return { el: el, kind: el.getAttribute('data-dev'), view: el.querySelector('.ag-view'), frame: null, up: null };
  });

  /* the frame's own page, once its report stands; asked for once, and again after each run */
  function wake(d) {
    if (d.up) return d.up;
    var up = d.up = new Promise(function (done, no) {
      var came = function () {
        var demo = demoOf(d);
        if (demo) demo.ready.then(function () { done(demo); }, no); else no(new Error('no page'));
      };
      if (d.frame) { d.frame.onload = came; d.frame.contentWindow.location.reload(); return; }
      var f = d.frame = doc.createElement('iframe');
      f.title = 'A sample report';
      f.setAttribute('inert', ''); f.setAttribute('tabindex', '-1'); f.setAttribute('aria-hidden', 'true');
      f.onload = came;
      f.src = '/report-demo?d=' + d.kind;
      d.view.insertBefore(f, d.view.firstChild);
    });
    /* it couldn't be had: the still picture stands, and the next time it is wanted it is asked for again */
    up.catch(function () {
      if (d.up !== up) return;
      d.up = null;
      if (d.frame) { d.view.removeChild(d.frame); d.frame = null; }
    });
    return up;
  }
  function quiet() { /* wake() has seen to it */ }
  function demoOf(d) {
    try { return d.frame && d.frame.contentWindow && d.frame.contentWindow.REPORT_DEMO; } catch (e) { return null; /* the browser's own error page */ }
  }
  /* back to its picture, and a fresh page for the next time */
  function rest(d) {
    var demo = demoOf(d);
    if (demo) demo.pause();
    d.el.classList.remove('is-ready', 'is-mine');
    if (d.frame) { d.frame.setAttribute('inert', ''); d.frame.setAttribute('tabindex', '-1'); d.frame.setAttribute('aria-hidden', 'true'); }
    d.up = null;
  }
  var nudge = nudger(tryIt);
  function paint() {
    var d = devs[on], going = seen && !held && !taken && !doc.hidden && !full;
    show.setAttribute('data-on', d.kind);
    show.classList.toggle('is-playing', !held && !taken);
    if (!taken) show.classList.remove('is-taken');
    pp.setAttribute('aria-label', !held && !taken ? 'Pause' : 'Play');
    nudge(going);
    if (!going) { var demo = demoOf(d); if (demo && !taken) demo.pause(); return; }
    var mine = turn;
    wake(d).then(function (demo) {
      if (mine !== turn || taken) return;
      d.el.classList.add('is-ready');
      if (seen && !held && !doc.hidden && !full) demo.play(function () { if (mine === turn && !taken) front((on + 1) % devs.length); });
      wake(devs[(on + 1) % devs.length]).catch(quiet);
    }, quiet);
  }
  function front(i) {
    rest(devs[on]);
    turn++; taken = false; on = i;
    paint();
  }
  function take() {
    if (!wide.matches) { openFull(); return; }
    if (taken) return;
    var d = devs[on], mine = turn;
    taken = true; paint();
    wake(d).then(function (demo) {
      if (mine !== turn || !taken) return;
      demo.take();
      d.el.classList.add('is-ready', 'is-mine'); show.classList.add('is-taken');
      d.frame.removeAttribute('inert'); d.frame.removeAttribute('tabindex'); d.frame.removeAttribute('aria-hidden');
      d.frame.focus({ preventScroll: true });
    }, function () { if (mine === turn) location.assign('/sample'); });
  }
  function openFull() {
    var box = doc.createElement('dialog');
    if (!box.showModal) { location.assign('/sample'); return; }
    box.className = 'ag-full';
    box.setAttribute('aria-label', 'A sample report');
    var bar = doc.createElement('div'), name = doc.createElement('span'), shut = doc.createElement('button'), f = doc.createElement('iframe');
    bar.className = 'ag-bar'; name.textContent = 'Sample report'; name.tabIndex = -1; name.setAttribute('autofocus', ''); shut.type = 'button'; shut.textContent = 'Close';
    f.title = 'A sample report'; f.src = '/report-demo?free&d=' + devs[on].kind;
    bar.appendChild(name); bar.appendChild(shut); box.appendChild(bar); box.appendChild(f);
    shut.addEventListener('click', function () { box.close(); });
    box.addEventListener('close', function () { full = null; doc.documentElement.style.overflow = ''; box.parentNode.removeChild(box); tryIt.focus({ preventScroll: true }); paint(); });
    doc.body.appendChild(box);
    full = box; doc.documentElement.style.overflow = 'hidden';
    box.showModal(); paint();
  }

  devs.forEach(function (d, i) {
    d.el.addEventListener('click', function () {
      if (i !== on) { held = still; front(i); }
      else if (!taken) take();
    });
  });
  tryIt.addEventListener('click', take);
  pp.addEventListener('click', function () {
    if (taken) { held = false; still = false; front(on); return; }
    held = !held; if (!held) still = false;
    paint();
  });
  act.hidden = false;
  show.classList.add('is-live');
  doc.addEventListener('visibilitychange', paint);
  /* as the videos above: nothing is asked for while the page is only loading */
  var near = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (!e.isIntersecting || still) return;
      /* already on its first screen when the visitor gets here */
      var d = devs[on], mine = turn;
      near.disconnect();
      wake(d).then(function () { if (mine === turn) d.el.classList.add('is-ready'); }, quiet);
    });
  }, { rootMargin: '600px 0px' });
  function arm() { window.removeEventListener('scroll', arm); near.observe(show); }
  window.addEventListener('scroll', arm, { passive: true });
  if (window.pageYOffset > 0) arm();
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { seen = e.intersectionRatio >= .45; paint(); });
  }, { threshold: [0, .45] }).observe(show.querySelector('.ag-stage'));
  paint();
})();
})();

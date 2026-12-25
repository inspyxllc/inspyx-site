/* edit.js: the clock, the timeline and the eased camera. No scene content, no page layout.
   Everything is drawn as a pure function of time, so a recording is exact and a press can take over cleanly.
   Hand-driven clock: set window.__labClock = {now: 0, mode: 'step'} before this file loads,
   then call window.__labStep(milliseconds). */
(function () {
  'use strict';
  var clock = window.__labClock || (window.__labClock = { now: 0, mode: 'live' });
  function now() { return clock.mode === 'step' ? clock.now : performance.now(); }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function bezier(x1, y1, x2, y2) {
    function axis(a, b, s) { return 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s; }
    return function (p) {
      if (p <= 0) return 0; if (p >= 1) return 1;
      var lo = 0, hi = 1, s = p;
      for (var i = 0; i < 24; i++) { s = (lo + hi) / 2; if (axis(x1, x2, s) < p) lo = s; else hi = s; }
      return axis(y1, y2, s);
    };
  }
  /* no springs, no overshoot */
  var E = { lin: function (p) { return clamp(p, 0, 1); }, inOut: bezier(0.65, 0, 0.35, 1), out: bezier(0.16, 1, 0.3, 1) };
  /* progress of a move that starts at `at` and lasts `dur` seconds */
  function tw(t, at, dur, ease) {
    if (dur <= 0) return t >= at ? 1 : 0;
    var p = clamp((t - at) / dur, 0, 1);
    return ease ? ease(p) : p;
  }
  /* 0 -> 1 -> 0 */
  function bump(t, at, dur) { var p = (t - at) / dur; return p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p); }

  /* box of an element in the layout coordinates of `root` (transforms do not count) */
  function boxIn(el, root) {
    var x = 0, y = 0, n = el;
    while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight };
  }

  /* ---------- the camera ----------
     A pose places the device: {x, y, s} = translate(x,y) scale(s) of its top left corner.
     A zoom target is {box (device px), z}: the box is centred in the safe rectangle, z times the resting size,
     less if the box would not fit, and the device never pulls away from a side it already covers. */
  function frame(box, z, home, dev, safe) {
    var s = Math.max(home.s, Math.min(home.s * z, (safe.x1 - safe.x0 - 8) / box.w, (safe.y1 - safe.y0 - 8) / box.h));
    function axis(c, mid, size, a, b) {
      var v = mid - c * s;
      return size * s > b - a ? clamp(v, b - size * s, a) : (a + b - size * s) / 2;
    }
    return { s: s, x: axis(box.x + box.w / 2, (safe.x0 + safe.x1) / 2, dev.w, safe.x0, safe.x1), y: axis(box.y + box.h / 2, (safe.y0 + safe.y1) / 2, dev.h, safe.y0, safe.y1) };
  }
  function mix(a, b, p) { return { s: lerp(a.s, b.s, p), x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p) }; }
  /* keys = [{at, dur, to, cut}] in time order. `to` is a function returning a pose.
     cut: the screen changed, so the camera starts afresh there. While it holds, it creeps in very slightly. */
  function camera(t, keys, home) {
    var i, first = -1, v = home, centre;
    for (i = 0; i < keys.length; i++) if (keys[i].cut && keys[i].at <= t) first = i;
    function creep(pose, secs) {
      var k = 1 + 0.012 * clamp(secs / 2.5, 0, 1);
      centre = centre || { x: home.x + home.w * home.s / 2, y: home.y + home.h * home.s / 2 };
      return { s: pose.s * k, x: centre.x + (pose.x - centre.x) * k, y: centre.y + (pose.y - centre.y) * k };
    }
    for (i = Math.max(0, first); i < keys.length; i++) {
      var k = keys[i], next = keys[i + 1];
      if (k.at > t) break;
      var until = next && next.at <= t ? next.at : t, dur = k.cut ? 0 : (k.dur == null ? 0.42 : k.dur);
      var to = creep(k.to(), until - k.at - dur);
      v = mix(v, to, tw(until, k.at, dur, E.inOut));
    }
    return v;
  }

  /* ---------- a flat element mapped onto any four corners ---------- */
  function solve(A, b) {
    var n = b.length, i, j, k;
    for (i = 0; i < n; i++) {
      var m = i; for (j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j;
      var ta = A[i]; A[i] = A[m]; A[m] = ta; var tb = b[i]; b[i] = b[m]; b[m] = tb;
      for (j = i + 1; j < n; j++) { var f = A[j][i] / A[i][i]; for (k = i; k < n; k++) A[j][k] -= f * A[i][k]; b[j] -= f * b[i]; }
    }
    var r = new Array(n);
    for (i = n - 1; i >= 0; i--) { var s = b[i]; for (k = i + 1; k < n; k++) s -= A[i][k] * r[k]; r[i] = s / A[i][i]; }
    return r;
  }
  /* css matrix3d taking the rectangle (ox,oy,w,h) of an element onto quad [tl,tr,br,bl] */
  function quadMatrix(w, h, q, ox, oy) {
    ox = ox || 0; oy = oy || 0;
    var src = [[ox, oy], [ox + w, oy], [ox + w, oy + h], [ox, oy + h]], A = [], b = [];
    for (var i = 0; i < 4; i++) {
      var x = src[i][0], y = src[i][1], X = q[i][0], Y = q[i][1];
      A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]); b.push(X);
      A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]); b.push(Y);
    }
    var m = solve(A, b);
    return 'matrix3d(' + [m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, 1].join(',') + ')';
  }
  function quadMix(a, b, p) { return a.map(function (pt, i) { return [lerp(pt[0], b[i][0], p), lerp(pt[1], b[i][1], p)]; }); }

  /* a softly blurred copy of a picture, made once (never animate a blur) */
  function blurCanvas(img, width, radius) {
    var h = Math.round(width * (img.naturalHeight || img.height) / (img.naturalWidth || img.width));
    var c = document.createElement('canvas'); c.width = width; c.height = h;
    var x = c.getContext('2d');
    if (typeof x.filter === 'string') {
      x.filter = 'blur(' + radius + 'px)';
      x.drawImage(img, -radius * 2, -radius * 2, width + radius * 4, h + radius * 4);
    } else {
      var s = document.createElement('canvas'); s.width = Math.max(1, Math.round(width / radius)); s.height = Math.max(1, Math.round(h / radius));
      s.getContext('2d').drawImage(img, 0, 0, s.width, s.height);
      x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, width, h);
    }
    return c;
  }

  /* ---------- director: plays one segment at a time: {name, dur, beats:[{at,name}], render(t)} ---------- */
  var directors = [];
  function Director() { this.seg = null; this.t0 = 0; this.raf = 0; this.done = true; }
  Director.prototype.play = function (seg, from) { this.seg = seg; this.t0 = now() - (from || 0) * 1000; this.done = false; this.tick(); this.loop(); };
  Director.prototype.seek = function (t) { if (this.seg) this.play(this.seg, t); };
  Director.prototype.time = function () { return this.seg ? Math.min((now() - this.t0) / 1000, this.seg.dur) : 0; };
  Director.prototype.beat = function () {
    var t = this.time(), name = '';
    (this.seg && this.seg.beats || []).forEach(function (b) { if (t >= b.at) name = b.name; });
    return name;
  };
  Director.prototype.tick = function () {
    if (!this.seg) return;
    var t = this.time();
    this.seg.render(t);
    this.done = t >= this.seg.dur;
  };
  Director.prototype.loop = function () {
    var self = this;
    if (clock.mode === 'step') return;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(function f() { self.tick(); if (!self.done) self.raf = requestAnimationFrame(f); });
  };
  window.__labStep = function (ms) { clock.now = ms; directors.forEach(function (d) { d.tick(); }); };

  window.Edit = {
    now: now, clock: clock, E: E, tw: tw, bump: bump, lerp: lerp, clamp: clamp, boxIn: boxIn, frame: frame, camera: camera,
    quadMatrix: quadMatrix, quadMix: quadMix, blurCanvas: blurCanvas,
    director: function () { var d = new Director(); directors.push(d); return d; }
  };
})();

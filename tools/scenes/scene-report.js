/* The finished report on the client's iPhone: the web report (report.js / report.css) rebuilt one to one in the
   app's own points, with the anonymized sample. It scrolls, plays the leak clip and saves the PDF. */
(function () {
  'use strict';
  var Ed = window.Edit;
  var ICON = {
    download: 'M12 3v11m0 0l-4.5-4.5M12 14l4.5-4.5M5 19h14', list: 'M5 7h14M5 12h14M5 17h14',
    home: 'M4.5 11.2L12 4.6l7.5 6.6M6.6 9.8V19h10.8V9.8M10.2 19v-5h3.6v5', right: 'M9.5 5.5L16 12l-6.5 6.5'
  };
  function ic(n, cls) { return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[n] + '"/></svg>'; }
  var PLAY = '<svg viewBox="0 0 26 28" aria-hidden="true"><path d="M2 1.8v24.4a1.3 1.3 0 0 0 2 1.1l20-12.2a1.3 1.3 0 0 0 0-2.2L4 .7a1.3 1.3 0 0 0-2 1.1z"/></svg>';
  var LEN = 12, api, el = {}, mode = 'film', W = 393;
  var live = { play: false, at: 0, base: 0, done: false, raf: 0 };
  var photo = new Image(), poster = new Image(); photo.src = 'assets/report-leak.jpg';
  var vid = { ready: false, blocked: false, asked: false };

  /* film times */
  var T = { s1: 1.45, z1: 2.3, mark2: 2.8, fade2: 3.7, out1: 4.0, s2: 4.1, press: 5.1, play: 5.25, z2: 5.4, mark3: 5.85, fade3: 7.05, out2: 7.5,
    s3: 7.7, z3: 8.5, mark4: 8.95, fade4: 9.8, glide3: 10.1, dl: 10.65, done: 10.8, out3: 11.3, end: 11.8 };

  function html() {
    return '<div class="r-status" aria-hidden="true"><span>9:41</span><svg viewBox="0 0 62 13"><path d="M1 9h3v3H1zM6 7h3v5H6zM11 4h3v8h-3zM16 1h3v11h-3z"/><path d="M31 2c3.300 0 6.200 1.200 8.400 3.300L31 13l-8.400-7.700C24.800 3.200 27.700 2 31 2z"/><rect x="44" y="1" width="15" height="11" rx="3"/><rect x="60" y="4" width="2" height="5" rx="1"/></svg></div>' +
      '<div class="r-bar"><p class="r-co"><span class="r-mark" aria-hidden="true">' + ic('home') + '</span>Avila Home Inspections</p>' +
      '<button type="button" class="r-btn" data-pdf aria-label="Download the PDF, top of the report">' + ic('download') + '<span>PDF</span></button>' +
      '<button type="button" class="r-btn" data-toc aria-label="Contents">' + ic('list') + '</button></div>' +
      '<div class="r-area scroll film" data-area tabindex="0" role="region" aria-label="The report, scrollable"><div class="r-inner" data-inner>' +
      '<img class="r-hero" src="assets/report-cover.jpg" alt="The property">' +
      '<div class="r-in"><p class="r-kicker">Home inspection report <span class="r-tag">Sample report</span></p><h1>7314 Willet Marsh Ct.</h1>' +
      '<p class="r-sub">Tampa, FL 33635 · Prepared for Rachel Whitaker</p><p class="r-sub">Inspection date: October 21, 2026, 9:00 AM</p>' +
      '<div class="r-people"><div class="r-card main"><img class="r-face" src="assets/report-face.jpg" alt=""><div><p class="r-eye">Inspector of record</p><p class="r-who">Moises Avila</p><p class="r-l">License number: HI18352</p><p class="r-l">Avila Home Inspections</p><span class="r-tel">(813) 555-0142</span></div></div>' +
      '<div class="r-card"><p class="r-eye">Client</p><p class="r-who">Rachel Whitaker</p></div>' +
      '<div class="r-card"><p class="r-eye">Buyer’s agent</p><p class="r-who">Dana Okafor</p><span class="r-tel">(813) 555-0177</span></div></div></div>' +
      '<section class="r-part" data-glance><h2 data-h2>At a glance — <br>every finding, ranked</h2><p class="r-lead">Every finding, the most urgent first.</p>' +
      '<h3 class="r-group">Recommendations — plan the repair</h3>' +
      '<button type="button" class="r-row" data-row aria-label="Active leak, Attic: see it in its section"><img src="assets/report-leak.jpg" alt=""><span class="r-rb" data-rb><span class="r-pill">Recommendation</span><span class="r-t"><span class="r-hl" data-hl2>Active leak</span></span><span class="r-place">Attic</span></span>' + ic('right') + '</button></section>' +
      '<section class="r-sec" data-sec><h3>Attic</h3><article class="r-find" data-find><header class="r-fh"><span class="r-pill">Recommendation</span><h5 class="r-t"><span class="r-hl" data-hl3>Active leak</span></h5><p class="r-place">Attic</p></header>' +
      '<div class="r-fb"><div class="r-video" data-video><canvas width="720" height="540" role="img" aria-label="Video of the leak in the attic, circled"></canvas><video muted playsinline loop preload="auto" aria-hidden="true" tabindex="-1" disablepictureinpicture></video>' +
      '<button type="button" class="r-hit" data-play aria-label="Play the video"></button><span class="r-play" data-big>' + PLAY + '</span>' +
      '<span class="r-badge"><svg viewBox="0 0 14 12" aria-hidden="true"><rect x=".8" y="1.3" width="8.6" height="9.4" rx="2"/><path d="M9.6 4.6l3.4-2v6.8l-3.4-2z"/></svg>Video</span>' +
      '<span class="r-len" data-len>0:12</span><span class="r-ctl" data-ctl><svg viewBox="0 0 12 12" data-pp><path d=""/></svg><span data-now>0:00</span><span class="r-track"><i data-bar></i><u data-knob></u></span><span>0:12</span></span></div></div></article></section>' +
      '<section class="r-sig" data-sig><img src="assets/report-signature.png" width="560" height="174" alt="Inspector signature"><p>Inspector signature: <span class="r-hl" data-hl4>Moises Avila</span></p><p>License number: HI18352</p></section>' +
      '<section class="r-end" data-end><button type="button" class="r-dl" data-pdf data-dl aria-label="Download the PDF">' + ic('download', 'r-get') + ic('download', 'r-ok').replace(ICON.download, 'M5 12.5l4.5 4.5L19 7.5') + '<span data-dltext>Download the PDF</span></button><p class="r-fine">The PDF is the document of record.</p></section>' +
      '<footer class="r-foot">Delivered by Gablewalk</footer></div></div>';
  }

  /* ---------- the leak clip: a 12 s loop made from the sample's photo (assets/report-leak.mp4 / .webm).
     Under it the canvas holds its first frame, or the photo itself cropped the same way, so there is never a black box:
     the video is shown only once it has been pressed and has a picture to show. ---------- */
  function still() {
    var c = el.canvas.getContext('2d'), w = 720, h = 540, z = 1.07;
    if (poster.complete && poster.naturalWidth) c.drawImage(poster, 0, 0, w, h);
    else if (photo.complete && photo.naturalWidth) c.drawImage(photo, w * (1 - z) / 2, h * (1 - z) / 2, w * z, h * z);
  }
  function loadClip() {
    /* H.264 first (phones decode it in hardware), VP9 where there is no H.264; if one fails, the other is tried */
    var v = el.vid, h264 = !!v.canPlayType('video/mp4; codecs="avc1.64001F"'), webm = !h264, src = 'assets/report-leak.' + (webm ? 'webm' : 'mp4'), second = false;
    v.muted = v.defaultMuted = true; v.loop = true; v.playsInline = true;
    vid.loaded = new Promise(function (done) {
      v.addEventListener('loadeddata', function () {
        var k = v.seekable;
        if (!/^data:/.test(v.src) && !(k.length && k.end(k.length - 1) > LEN - .5)) return;
        vid.ready = true; done(); api.redraw(); if (mode === 'live') paintLive();
      });
      v.addEventListener('error', function () {
        vid.ready = false; v.classList.remove('on');
        if (second) { done(); return; }
        second = true; webm = !webm; src = 'assets/report-leak.' + (webm ? 'webm' : 'mp4'); v.src = src;
      });
    });
    /* a recording and the film set the video to a time, so it must be able to seek. A server without byte ranges
       cannot give that: then the file is held whole, as a data: address. */
    v.addEventListener('loadedmetadata', function () {
      var k = v.seekable;
      if (/^data:/.test(v.src) || (k.length && k.end(k.length - 1) > LEN - .5)) return;
      vid.ready = false;
      fetch(src).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
        var read = new FileReader();
        read.onload = function () { v.src = read.result; };
        read.readAsDataURL(new Blob([b], { type: webm ? 'video/webm' : 'video/mp4' }));
      }).catch(function () {});
    });
    v.src = src;
  }
  function ask(v) {
    if (!v.paused || vid.asked) return;
    vid.asked = true;
    v.play().then(function () { vid.asked = false; vid.blocked = false; }, function (e) {
      vid.asked = false;
      if (e && e.name === 'NotAllowedError') { vid.blocked = true; v.classList.remove('on'); }
    });
  }
  /* put the video where the player says it is. A recording (step mode) sets the exact frame; otherwise it runs by itself
     and is only pulled back if it has drifted. */
  function clip(started, playing, at) {
    var v = el.vid, stepping = Ed.clock.mode === 'step';
    at = at % LEN;
    v.classList.toggle('on', started && vid.ready && !vid.blocked);
    if (!vid.ready) {
      /* Safari's engine loads no frame until play() is asked for, so it cannot wait to be ready (a recording does) */
      if (!stepping) { if (playing) ask(v); else if (!v.paused) v.pause(); }
      return;
    }
    var off = Math.abs(v.currentTime - at); off = Math.min(off, LEN - off);
    if (stepping) {
      var f = (Math.floor(at * 30 + .001) + .5) / 30;
      if (Math.abs(v.currentTime - f) > .001) v.currentTime = f;
    } else if (playing) {
      if (off > .25 && !v.seeking) v.currentTime = at;
      ask(v);
    } else {
      if (!v.paused) v.pause();
      if (off > .05) v.currentTime = at;
    }
  }
  /* a recorder's step is done only when the video shows that frame */
  function settle() {
    var frame = function () { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); }); };
    return Promise.race([vid.loaded, new Promise(function (r) { setTimeout(r, 5000); })]).then(function () {
      if (!vid.ready || !el.vid.seeking) return;
      return new Promise(function (r) { el.vid.addEventListener('seeked', r, { once: true }); setTimeout(r, 3000); });
    }).then(frame);
  }
  if (Ed.clock.mode === 'step') {
    var step = window.__labStep;
    window.__labStep = function (ms) { step(ms); return settle(); };
  }
  function mmss(s) { s = Math.floor(s); return '0:' + (s < 10 ? '0' : '') + s; }
  /* at = seconds into the clip; started = has it been pressed */
  function player(started, playing, at) {
    el.big.style.display = started && playing ? 'none' : '';
    el.len.style.display = started ? 'none' : '';
    el.ctl.style.display = started ? '' : 'none';
    el.now.textContent = mmss(at);
    el.bar.style.width = (at / LEN * 100).toFixed(2) + '%'; el.knob.style.left = (at / LEN * 100).toFixed(2) + '%';
    el.pp.setAttribute('d', playing ? 'M2 1h3v10H2zM7 1h3v10H7z' : 'M2 1l9 5-9 5z');
    el.hit.setAttribute('aria-label', playing ? 'Pause the video' : 'Play the video');
    clip(started, playing, at);
  }
  function download(done, tick) {
    el.dl.classList.toggle('done', done); el.dl.style.setProperty('--tick', tick);
    el.dltext.textContent = done ? 'Downloaded' : 'Download the PDF';
    el.dl.setAttribute('aria-label', done ? 'Downloaded' : 'Download the PDF');
  }
  /* a highlight sweeps the whole phrase, holds, then fades */
  function hl(e, p, a) { e.style.backgroundSize = (p * 100).toFixed(1) + '% 100%'; e.style.setProperty('--a', (.24 * (a == null ? 1 : a)).toFixed(3)); }

  /* ---------- scroll ---------- */
  function maxScroll() { return Math.max(0, el.inner.offsetHeight - el.area.clientHeight); }
  function topOf(e) { return Ed.boxIn(e, el.inner).y; }
  function stops() {
    var max = maxScroll(), view = el.area.clientHeight;
    return {
      glance: Math.min(max, topOf(el.glance) + 8),
      /* the whole finding, a little of its heading above */
      find: Math.min(max, topOf(el.sec) - Math.max(0, (view - el.sec.offsetHeight) / 2 - 10)),
      end: max
    };
  }
  /* a thumb's flick: quick to start, long to settle */
  function flick(p) { var q = p * p * (3 - 2 * p); return 1 - Math.pow(1 - q, 1.7); }
  function scrollAt(t) {
    var s = stops(), y = 0;
    y = Ed.lerp(y, s.glance, flick(Ed.tw(t, T.s1, .85)));
    y = Ed.lerp(y, s.find, flick(Ed.tw(t, T.s2, .85)));
    y = Ed.lerp(y, s.end, flick(Ed.tw(t, T.s3, .85)));
    return y;
  }
  var cur = 0;
  function setScroll(y) { cur = y; el.area.scrollTop = 0; el.inner.style.marginTop = -y.toFixed(1) + 'px'; }

  /* a camera target: the box round some elements as they will lie when the report is scrolled to `at` */
  function shot(at, z, phoneZ, names) {
    return function () {
      var k = api.L.gw / W, y = scrollAt(at), a = null;
      names.forEach(function (n) {
        var b = api.box(el[n]); b.y += (cur - y) * k;
        if (!a) a = b; else { var x1 = Math.max(a.x + a.w, b.x + b.w), y1 = Math.max(a.y + a.h, b.y + b.h); a.x = Math.min(a.x, b.x); a.y = Math.min(a.y, b.y); a.w = x1 - a.x; a.h = y1 - a.y; }
      });
      return Ed.frame(a, api.L.phone ? phoneZ : z, api.L.home, api.L.home, api.L.safe);
    };
  }

  /* ---------- live ---------- */
  function liveAt() { return live.play ? (live.base + (Ed.now() - live.at) / 1000) % LEN : live.base; }
  function paintLive() {
    var started = live.play || live.base > 0;
    player(started, live.play, liveAt());
    download(live.done, 1);
  }
  function loop() {
    cancelAnimationFrame(live.raf);
    if (mode !== 'live' || !live.play) return;
    live.raf = requestAnimationFrame(function () { paintLive(); loop(); });
  }
  function scrollTo(y) { el.area.scrollTo({ top: y, behavior: api.reduce ? 'auto' : 'smooth' }); }

  /* ---------- the phone goes back down (and can come up again). The page calls these. ---------- */
  var away = { p: 0, raf: 0 };
  function move(to, done) {
    var hero = document.querySelector('.hero'), root = document.documentElement, from = away.p, t0 = performance.now();
    cancelAnimationFrame(away.raf);
    if (to && live.play) { live.base = liveAt(); live.play = false; paintLive(); }
    root.classList.add('r-moving'); root.classList.toggle('r-away', !!to);
    function set(p) {
      away.p = p; hero.style.transform = p ? 'translateY(' + ((api.L.H - api.L.home.y + 60) * p).toFixed(1) + 'px)' : '';
      hero.style.visibility = p >= 1 ? 'hidden' : '';
    }
    if (api.reduce) { set(to); if (done) done(); return; }
    (function step(now) {
      var q = Ed.clamp((now - t0) / 550, 0, 1);
      set(Ed.lerp(from, to, Ed.E.inOut(q)));
      if (q < 1) away.raf = requestAnimationFrame(step); else { root.classList.remove('r-moving'); if (done) done(); }
    })(t0);
  }
  function reset() {
    cancelAnimationFrame(away.raf); cancelAnimationFrame(live.raf); away.p = 0;
    var hero = document.querySelector('.hero'); hero.style.transform = ''; hero.style.visibility = '';
    document.documentElement.classList.remove('r-away', 'r-moving');
    mode = 'film'; live.play = false; live.base = 0; live.done = false;
    el.area.classList.add('film'); el.pdftop.classList.remove('done');
  }
  window.ReportScene = { leave: function (done) { move(1, done); }, back: function (done) { move(0, done); } };

  var wide = 'assets/report-evening-wide.jpg', tall = 'assets/report-evening-phone.jpg';
  window.Shell.scene({
    name: 'report', device: 'iphone',
    card: { tag: 'Available now', kicker: 'The finished report', title: 'More inspections on your calendar, not more nights at your laptop.',
      say: 'Every finding Spex files goes straight into the report, so there is far less left to write when you get home.' },
    /* the picture holds no device; layout() puts the start just under the window */
    picture: { wide: { src: wide, w: 1920, h: 1080, quad: [[.5, 1.05], [.7, 1.05], [.7, 1.8], [.5, 1.8]] },
      phone: { src: tall, w: 780, h: 1690, quad: [[.1, 1.05], [.9, 1.05], [.9, 1.8], [.1, 1.8]] } },
    up: { at: 0.5, dur: 0.55 }, dur: T.end,
    beats: [{ at: 0, name: 'street' }, { at: .5, name: 'cover' }, { at: T.s1, name: 'summary' }, { at: T.s2, name: 'leak' }, { at: T.s3, name: 'signature' }, { at: T.dl, name: 'pdf' }],
    layout: function (a) {
      var L = a.L, x = L.home.x + L.bz * L.home.s, y = L.home.y + L.bz * L.home.s, w = L.gw * L.home.s, h = L.gh * L.home.s, d = L.H - L.home.y + 40;
      L.quad = [[x, y + d], [x + w, y + d], [x + w, y + h + d], [x, y + h + d]];
      /* room for the island, which is a fixed size on the glass */
      if (el.view) el.view.style.setProperty('--st', Math.round(Ed.clamp(42 / (L.gw / W), 52, 74)) + 'px');
    },
    build: function (a) {
      api = a;
      el.view = a.view('report', function () { return W; }, html());
      var q = function (s) { return el.view.querySelector(s); };
      el.area = q('[data-area]'); el.inner = q('[data-inner]'); el.glance = q('[data-glance]'); el.h2 = q('[data-h2]');
      el.hl2 = q('[data-hl2]'); el.hl3 = q('[data-hl3]'); el.hl4 = q('[data-hl4]');
      el.row = q('[data-row]'); el.thumb = q('[data-row] img'); el.rb = q('[data-rb]'); el.sec = q('[data-sec]'); el.find = q('[data-find]'); el.video = q('[data-video]');
      el.canvas = q('canvas'); el.vid = q('video'); el.hit = q('[data-play]'); el.big = q('[data-big]'); el.len = q('[data-len]'); el.ctl = q('[data-ctl]');
      el.now = q('[data-now]'); el.bar = q('[data-bar]'); el.knob = q('[data-knob]'); el.pp = q('[data-pp] path');
      el.sig = q('[data-sig]'); el.end = q('[data-end]'); el.dl = q('[data-dl]'); el.dltext = q('[data-dltext]'); el.pdftop = q('.r-bar [data-pdf]');
      el.sigline = el.hl4.parentNode;
      photo.onload = poster.onload = still;
      poster.onerror = function () { if (!/\.jpg$/.test(poster.src)) poster.src = 'assets/report-leak-poster.jpg'; };
      poster.src = 'assets/report-leak-poster.webp';
      still(); loadClip();
      document.querySelector('[data-replay]').addEventListener('click', reset, true);
      /* a wheel or a swipe on the report while the film plays takes over, and scrolls */
      var lastY = null;
      a.device.addEventListener('wheel', function (ev) {
        if (mode === 'live') return;
        a.device.click(); el.area.scrollTop += ev.deltaY; ev.preventDefault();
      }, { passive: false });
      a.device.addEventListener('touchstart', function (ev) { lastY = mode === 'film' ? ev.touches[0].clientY : null; }, { passive: true });
      a.device.addEventListener('touchmove', function (ev) {
        if (lastY == null) return;
        if (mode !== 'live') a.device.click();
        var y = ev.touches[0].clientY; el.area.scrollTop += (lastY - y) / (api.L.gw / W * api.L.home.s); lastY = y;
      }, { passive: true });
    },
    render: function (t) {
      if (api.isLive) return;
      if (mode !== 'film') reset();
      api.show('report');
      el.area.classList.add('film');
      setScroll(scrollAt(t));
      [[el.hl2, T.mark2, T.fade2], [el.hl3, T.mark3, T.fade3], [el.hl4, T.mark4, T.fade4]].forEach(function (h) {
        hl(h[0], Ed.tw(t, h[1], .4, Ed.E.inOut), 1 - Ed.tw(t, h[2], .25));
      });
      el.row.classList.add('r-glow'); el.row.style.setProperty('--g', Ed.bump(t, T.mark2 + .2, .8).toFixed(3));
      var playing = t >= T.play;
      player(playing, playing, playing ? t - T.play : 0);
      el.big.style.transform = 'scale(' + (1 - .12 * Ed.bump(t, T.press, .3)).toFixed(3) + ')';
      el.dl.style.transform = 'scale(' + (1 - .04 * Ed.bump(t, T.dl, .3)).toFixed(3) + ')';
      download(t >= T.done, Ed.tw(t, T.done, .4, Ed.E.inOut));
      if (t > T.press - .15 && t < T.press + .35) api.tap(el.hit, (t - T.press + .15) / .5);
      else if (t > T.dl - .15 && t < T.dl + .35) api.tap(el.dl, (t - T.dl + .15) / .5);
    },
    camera: function () {
      /* on a phone the whole device stays in the window (1.12 at most), so nothing shown is ever cut */
      return [{ at: 0, cut: true, to: api.home },
        { at: T.z1, dur: .45, to: shot(T.z1, 1.9, 1.12, ['thumb', 'rb']) },
        { at: T.out1, dur: .4, to: api.home },
        { at: T.z2, dur: .45, to: shot(T.z2, 1.6, 1.12, ['find']) },
        { at: T.out2, dur: .4, to: api.home },
        { at: T.z3, dur: .45, to: shot(T.z3, 1.8, 1.12, ['sigline']) },
        { at: T.glide3, dur: .42, to: shot(T.glide3, 1.8, 1.12, ['dl']) },
        { at: T.out3, dur: .45, to: api.home }];
    },
    enterLive: function (a, byPress) {
      if (mode === 'live') return;
      mode = 'live';
      var y = cur, playing = el.ctl.style.display !== 'none', at = 0;
      api.show('report');
      if (playing) at = +el.bar.style.width.replace('%', '') / 100 * LEN;
      if (api.reduce) { y = 0; live.base = 0; live.play = false; live.done = false; }
      else { live.base = at; live.play = playing; live.at = Ed.now(); live.done = el.dl.classList.contains('done'); }
      el.area.classList.remove('film'); el.inner.style.marginTop = '0px'; el.area.scrollTop = y; cur = 0;
      [el.hl2, el.hl3, el.hl4].forEach(function (e) { hl(e, 0); });
      el.row.style.setProperty('--g', 0); el.big.style.transform = el.dl.style.transform = '';
      paintLive(); loop();
    },
    live: function () { api.show('report'); api.banner(0); paintLive(); },
    /* gone from the window: the video pauses and nothing goes on drawing */
    leave: function () {
      if (live.play) { live.base = liveAt(); live.play = false; }
      cancelAnimationFrame(live.raf);
      if (mode === 'live') paintLive();
      el.vid.pause();
    },
    press: function (b) {
      if (b.hasAttribute('data-play')) {
        if (live.play) { live.base = liveAt(); live.play = false; }
        else { live.at = Ed.now(); live.play = true; if (!live.base) live.base = .001; }
      } else if (b.hasAttribute('data-pdf')) { live.done = true; el.pdftop.classList.add('done'); }
      else if (b.hasAttribute('data-row')) scrollTo(stops().find);
      else if (b.hasAttribute('data-toc')) scrollTo(stops().glance);
      paintLive(); loop();
    }
  });
})();

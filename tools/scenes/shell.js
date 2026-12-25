/* shell.js: everything a scene page shares. Page header and card, backdrop, iPad and iPhone bodies, layout,
   the device coming up out of the picture and going back, the camera, notification banner, tap mark,
   press-takes-over, replay and motion off. A scene is one file that calls Shell.scene({...}); see README.md. */
(function () {
  'use strict';
  var Ed = window.Edit, E = Ed.E, tw = Ed.tw, lerp = Ed.lerp, clamp = Ed.clamp;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function h(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }

  var LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M31.72 13A16 16 0 1 0 31.97 17L18.5 17A.5.5 0 0 0 18 17.5V20.5A.5.5 0 0 0 18.5 21H22.5A.5.5 0 0 1 23 21.5V24.5A.5.5 0 0 1 22.5 25H9.5A.5.5 0 0 1 9 24.5V13.21A.5.5 0 0 1 9.15 12.85L15.65 6.35A.5.5 0 0 1 16.35 6.35L22.85 12.85A.5.5 0 0 0 23.21 13Z"/></svg>';

  function chrome(card) {
    document.body.appendChild(h('<header class="bar"><a class="logo" href="#" aria-label="Gablewalk, home">' + LOGO + '<span>GABLEWALK</span></a>' +
      '<nav class="bar-r"><a class="price" href="#">Pricing</a><a class="in" href="#">Sign in</a><a class="start" href="#">Start your plan</a></nav></header>'));
    var main = h('<main><div class="stage" data-stage><div class="scenery" data-scenery aria-hidden="true"></div><div class="glow" aria-hidden="true"></div><div class="hero" data-hero></div></div>' +
      '<section class="card"><div class="tag"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"></circle><path d="M8 4.8V8L10.2 9.6"></path></svg><span>' + card.tag + '</span></div>' +
      '<p class="kicker">' + card.kicker + '</p><h2>' + card.title + '</h2><p class="say">' + card.say + '</p></section>' +
      '<button class="replay" type="button" data-replay aria-label="Replay the scene">&#8635; Replay</button></main>');
    document.body.appendChild(main);
  }

  function scene(def) {
    chrome(def.card);
    var stage = $('[data-stage]'), scenery = $('[data-scenery]'), glow = $('.glow'), hero = $('[data-hero]');
    var phoneDevice = def.device === 'iphone';
    var device = h('<div class="device ' + def.device + '"><div class="glass"><div class="screen"></div>' +
      (phoneDevice ? '<div class="island" aria-hidden="true"></div>' : '') +
      '<div class="banner" data-banner role="button" tabindex="0"><span class="bi"></span><span class="bt"><small></small><b></b><span></span></span></div>' +
      '<div class="tapdot" aria-hidden="true"></div><div class="glare" aria-hidden="true"></div></div></div>');
    hero.appendChild(device);
    var glass = $('.glass', device), screen = $('.screen', device), banner = $('[data-banner]', device), tapdot = $('.tapdot', device);
    var L = {}, views = {}, pics = {}, bannerKey = '';
    var director = Ed.director(), pose = null, from = null, tilt = { x: 0, y: 0 };

    var api = {
      L: L, E: E, tw: tw, bump: Ed.bump, lerp: lerp, clamp: clamp, h: h, $: $, $$: $$, screen: screen, device: device, reduce: reduce,
      /* a screen of the app. width(L) = the width in the app's own points it is laid out at; it is scaled to the glass */
      view: function (name, width, html) {
        var el = h('<div class="view v-' + name + '" data-view="' + name + '">' + (html || '') + '</div>');
        screen.appendChild(el); views[name] = { el: el, width: width, k: 1 };
        return el;
      },
      show: function (name) { Object.keys(views).forEach(function (k) { views[k].el.classList.toggle('on', k === name); }); api.shown = name; },
      shown: '',
      /* the box of something on the glass, in device pixels */
      box: function (el) {
        var v = el.closest('.view'), k = v ? views[v.dataset.view].k : 1, b = Ed.boxIn(el, v || screen);
        return { x: b.x * k + L.bz, y: b.y * k + L.bz, w: b.w * k, h: b.h * k };
      },
      /* camera targets: an element (or a function giving one, or a box in device px) and how far to zoom */
      home: function () { return L.home; },
      zoom: function (el, z, phoneZ) { return function () { var e = typeof el === 'function' ? el() : el; return Ed.frame(e.nodeType ? api.box(e) : e, L.phone && phoneZ ? phoneZ : z, L.home, L.home, L.safe); }; },
      /* notification banner, p = 0 hidden .. 1 down. n = {icon, app, title, text (html)} */
      banner: function (p, n) {
        if (n && bannerKey !== n.title + n.text) {
          bannerKey = n.title + n.text;
          $('.bi', banner).innerHTML = n.icon; $('small', banner).textContent = n.app; $('b', banner).textContent = n.title; $('.bt>span', banner).innerHTML = n.text;
        }
        banner.style.visibility = p > 0 ? 'visible' : 'hidden';
        banner.style.transform = 'translateY(' + (-(1 - p) * (banner.offsetHeight + 40)).toFixed(1) + 'px)';
        return banner;
      },
      /* a soft mark where the finger lands; p = 0..1 through the tap */
      tap: function (el, p) {
        if (!el || p <= 0 || p >= 1) { tapdot.style.opacity = 0; return; }
        var b = api.box(el);
        tapdot.style.transform = 'translate(' + (b.x - L.bz + b.w / 2 - 22) + 'px,' + (b.y - L.bz + b.h / 2 - 22) + 'px) scale(' + (1.15 - 0.3 * Math.sin(Math.PI * p)).toFixed(3) + ')';
        tapdot.style.opacity = Math.sin(Math.PI * p);
      },
      redraw: function () { director.tick(); }
    };

    /* ---------- layout: computer, narrow computer (.slim), phone, short phone (.short) ---------- */
    function layout() {
      var W = window.innerWidth, H = window.innerHeight, root = document.documentElement;
      var phone = W < 960 || H < 520;
      var pic = def.picture[phone ? 'phone' : 'wide'];
      var cover = Math.max(W / pic.w, H / pic.h), sw = pic.w * cover, sh = pic.h * cover, ox = (W - sw) / 2, oy = (H - sh) / 2;
      var bz, gw, gh, safe, k = 1, cx, cy, short = false, slim = false;
      if (phone) {
        bz = 9;
        var dh = Math.round(clamp(H - 140 - 46, 466, 700)), dw = Math.round(W * 0.92);
        if (phoneDevice) { dh = Math.round(H - 140 - 46); dw = Math.min(dw, Math.round(dh * 0.49)); }
        short = dh < 630;
        gw = dw - 2 * bz; gh = dh - 2 * bz; cx = W / 2; cy = 140 + dh / 2;
        safe = { x0: 8, x1: W - 8, y0: 138, y1: H - 46 };
      } else {
        bz = 16;
        if (phoneDevice) { gh = Math.round(Math.min(760, H - 108 - 2 * bz)); gw = Math.round(gh * 0.47); }
        else {
          gw = Math.round(Math.min(892, W - 438 - 16 - 2 * bz)); slim = gw < 800;
          /* narrow windows: a squarer iPad, so the free height shows what is under the calendar */
          gh = Math.round(Math.min(616, H - 108 - 2 * bz, slim ? gw / 0.9 : 1e9));
          k = clamp(Math.min(W / 1440, H / 900), 1, 1.25);
        }
        cx = Math.round((438 + W - 16) / 2); cy = Math.round((84 + H - 24) / 2);
        safe = { x0: 438, x1: W - 16, y0: 80, y1: H - 16 };
      }
      root.classList.toggle('phone', phone); root.classList.toggle('short', short); root.classList.toggle('slim', slim);
      var dW = gw + 2 * bz, dH = gh + 2 * bz;
      var home = { s: k, x: Math.round(cx - dW * k / 2), y: Math.round(cy - dH * k / 2), w: dW, h: dH };
      var quad = pic.quad.map(function (q) { return [ox + q[0] * sw, oy + q[1] * sh]; });
      var o = { W: W, H: H, phone: phone, short: short, slim: slim, bz: bz, gw: gw, gh: gh, safe: safe, home: home, quad: quad, pic: pic, sw: sw, sh: sh, ox: ox, oy: oy };
      Object.keys(o).forEach(function (key) { L[key] = o[key]; });
      device.style.width = dW + 'px'; device.style.height = dH + 'px'; device.style.setProperty('--bz', bz + 'px');
      Object.keys(views).forEach(function (n) {
        var v = views[n], w = v.width(L); v.k = gw / w;
        v.el.style.width = w + 'px'; v.el.style.height = (gh / v.k) + 'px'; v.el.style.transform = 'scale(' + v.k + ')';
      });
      scenery.style.width = sw + 'px'; scenery.style.height = sh + 'px';
      glow.style.width = dW * 1.3 + 'px'; glow.style.height = dH * 1.3 + 'px';
      if (def.layout) def.layout(api);
    }

    function loadPicture(done) {
      var p = def.picture[L.phone ? 'phone' : 'wide'];
      if (pics[p.src]) return done(pics[p.src]);
      var img = new Image(); img.alt = ''; img.src = p.src;
      img.onload = function () {
        var cw = Math.min(1600, img.naturalWidth), clean = def.clean ? def.clean(img, L.phone) : img;
        /* about 4 px of blur on screen, the picture's own colours */
        var soft = Ed.blurCanvas(clean, cw, 4 * cw / L.sw); img.className = 'sharp'; soft.className = 'soft';
        pics[p.src] = { sharp: img, soft: soft }; done(pics[p.src]);
      };
    }
    function usePicture(then) {
      loadPicture(function (got) { scenery.innerHTML = ''; scenery.appendChild(got.sharp); scenery.appendChild(got.soft); then(); });
    }

    /* ---------- place the device and the picture behind it. out: 0 in the picture .. 1 up ---------- */
    function place(P, out) {
      var zoomed = P.s / L.home.s - 1, rx = zoomed > 0.01 ? 0 : tilt.x, ry = zoomed > 0.01 ? 0 : tilt.y;
      if (out >= 1 && !rx && !ry) device.style.transform = 'translate(' + P.x.toFixed(2) + 'px,' + P.y.toFixed(2) + 'px) scale(' + P.s.toFixed(4) + ')';
      else {
        var mx = P.x + L.home.w * P.s / 2, my = P.y + L.home.h * P.s / 2, d = Math.PI / 180;
        var q = [[L.bz, L.bz], [L.bz + L.gw, L.bz], [L.bz + L.gw, L.bz + L.gh], [L.bz, L.bz + L.gh]].map(function (c) {
          var x = (c[0] - L.home.w / 2) * P.s, y = (c[1] - L.home.h / 2) * P.s;
          var z = -x * Math.sin(ry * d) + y * Math.sin(rx * d), f = 2200 / (2200 - z);
          return [mx + x * Math.cos(ry * d) * f, my + y * Math.cos(rx * d) * f];
        });
        if (out < 1) q = Ed.quadMix(L.quad, q, out);
        device.style.transform = Ed.quadMatrix(L.gw, L.gh, q, L.bz, L.bz);
      }
      var up = clamp(out, 0, 1);
      /* the picture: in place while the device is in it, then a slight crop that follows the camera a little */
      var z = lerp(1, 1.08, up) + 0.07 * Math.max(0, zoomed);
      var shiftX = (P.x + L.home.w * P.s / 2 - (L.home.x + L.home.w * L.home.s / 2)) * 0.06;
      var shiftY = (P.y + L.home.h * P.s / 2 - (L.home.y + L.home.h * L.home.s / 2)) * 0.06;
      var px = L.W / 2 - (L.W / 2 - L.ox) * z + shiftX - ry * 3, py = L.H / 2 - (L.H / 2 - L.oy) * z + shiftY + rx * 3;
      px = clamp(px, L.W - L.sw * z, 0); py = clamp(py, L.H - L.sh * z, 0);
      scenery.style.transform = 'translate(' + px.toFixed(2) + 'px,' + py.toFixed(2) + 'px) scale(' + z.toFixed(4) + ')';
      var soft = $('.soft', scenery); if (soft) soft.style.opacity = up;
      glow.style.transform = 'translate(' + (L.home.x + L.home.w * L.home.s / 2 - L.home.w * 0.65).toFixed(1) + 'px,' + (L.home.y + L.home.h * L.home.s / 2 - L.home.h * 0.65).toFixed(1) + 'px)';
      glow.style.opacity = up;
      document.documentElement.classList.toggle('zoomed', zoomed > 0.06);
      stage.style.setProperty('--scrim', clamp(zoomed / 0.12, 0, 1).toFixed(2));
      pose = P;
    }

    /* ---------- the film, and the live screen after it ---------- */
    var UP = def.up || { at: 0.5, dur: 0.55 };
    var film = {
      name: 'main', dur: def.dur, beats: def.beats || [],
      render: function (t) {
        api.tap(null); def.render(t, api);
        place(Ed.camera(t, def.camera(api), L.home), tw(t, UP.at, UP.dur, E.inOut));
        device.ownerDocument.documentElement.classList.toggle('playing', t < def.dur);
        if (t >= def.dur && !api.isLive) { api.isLive = true; def.enterLive(api, false); }
      }
    };
    /* the screen as the visitor uses it; the camera eases back to rest from wherever it was */
    function liveSeg() {
      return { name: 'live', dur: 0.45, beats: [], render: function (t) {
        api.tap(null); def.live(api);
        var p = tw(t, 0, 0.45, E.inOut), a = from || L.home;
        place({ s: lerp(a.s, L.home.s, p), x: lerp(a.x, L.home.x, p), y: lerp(a.y, L.home.y, p) }, 1);
      } };
    }
    function goLive() {
      if (director.seg && director.seg.name === 'live') return false;
      from = pose; api.isLive = true; def.enterLive(api, true);
      document.documentElement.classList.remove('playing');
      director.play(liveSeg(), reduce ? 0.45 : 0);
      return true;
    }
    function replay() { api.isLive = false; from = null; api.banner(0); director.play(film); }

    device.addEventListener('click', function (ev) {
      /* any touch on the device takes over from the film; a control also does its job */
      var b = ev.target.closest('button, [data-banner]');
      var took = goLive();
      if (b) def.press(b, api);
      if (b || took) director.tick();
    });
    banner.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); banner.click(); } });
    /* a focused control inside the clipped screen must never scroll it */
    device.addEventListener('scroll', function (ev) { if (ev.target.classList.contains('scroll') && api.isLive) return; ev.target.scrollTop = 0; ev.target.scrollLeft = 0; }, true);
    glass.addEventListener('scroll', function () { glass.scrollTop = 0; glass.scrollLeft = 0; });
    $('[data-replay]').addEventListener('click', replay);

    /* lean a little with the pointer (3 degrees at most), never while zoomed */
    var want = { x: 0, y: 0 }, raf = 0;
    function step() {
      tilt.x += (want.x - tilt.x) * 0.16; tilt.y += (want.y - tilt.y) * 0.16;
      var still = Math.abs(want.x - tilt.x) < 0.01 && Math.abs(want.y - tilt.y) < 0.01;
      if (still) { tilt.x = want.x; tilt.y = want.y; }
      if (director.done) director.tick();
      raf = still ? 0 : requestAnimationFrame(step);
    }
    function lean(x, y) { want.x = x; want.y = y; if (!raf) raf = requestAnimationFrame(step); }
    if (!reduce) {
      window.addEventListener('pointermove', function (ev) { lean((0.5 - ev.clientY / L.H) * 3, (ev.clientX / L.W - 0.5) * 4); });
      document.addEventListener('pointerleave', function () { lean(0, 0); });
      window.addEventListener('pointerup', function (ev) { if (ev.pointerType === 'touch') lean(0, 0); });
      window.addEventListener('pointercancel', function () { lean(0, 0); });
    }

    def.build(api);
    layout();
    window.addEventListener('resize', function () { layout(); usePicture(function () { director.tick(); }); });
    usePicture(function () {
      if (reduce) { $('[data-replay]').hidden = true; api.isLive = true; def.enterLive(api, true); director.play(liveSeg(), 0.45); }
      else director.play(film);
      document.body.dataset.ready = '1';
    });
    window.__scene = { name: def.name, director: director, api: api };
  }

  window.Shell = { scene: scene };
})();

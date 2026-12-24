/* page.js: the live scenes in the home page. The scene files and the shell are the lab's (site-film/lab); this file is
   what differs in the page. It gives the shell a host: a fixed layer over the film's canvas (a shadow root, so no style
   passes either way), the space the page's header and card leave, the place the canvas draws the device, and a clock
   that home.js drives from the film's own frame. It loads before the scene files, which only register themselves.
   To add a scene: its files in tools/build_scenes.js and one line in SCENES. */
(function () {
  'use strict';
  var Shell = window.Shell, Ed = window.Edit, doc = document;
  Shell.page = { defs: {} };
  /* n: the page's scene. shot: the film's shot whose picture holds the device. beats: what the scroll's 2nd, 3rd...
     mark asks to have been reached (a beat of the scene by name; its end for null or a name it does not have).
     tablet(at): the screen the picture's own tablet shows after the scene was left, where at(name) says whether that
     beat had been passed. Nothing here depends on how long a scene is or how many beats it has.
     A later scene may add: from: 'below' (the device rises from under the frame: the picture has none); pack, lines()
     and again for its spoken lines (as Mia's); a def.leave(api) is called as the device goes down. */
  var SCENES = [
    /* Mia's words are the call's recordings; the scene says when each starts (its own window.__mia). Sound switched on
       once she has answered: the call is told again from there. */
    { n: 1, name: 'mia', shot: 'cab', beats: ['price', null], tablet: function (at) { return at('message') ? 2 : 1; }, pack: 'call', again: 'answered',
      lines: function () { return window.__mia.lines; } },
    { n: 2, name: 'business', shot: 'desk', beats: ['booked', null], tablet: function (at) { return at('marcus') ? 3 : at('booked') ? 2 : 1; } },
    /* The attic: the film still flies in through the vent and draws the room; `frame` is its picture with his phone up
       in the dark, `litFrame` the same one lit, shown from the scene's 'light' beat. tablet() 2 = the light is on.
       Its phone rises only once the man's own is up in the picture. */
    { n: 3, name: 'attic', shot: 'attic', frame: 1, litFrame: 4, beats: ['zoom', null], tablet: function (at) { return at('light') ? 2 : 1; }, pack: 'talk', again: 'up',
      lines: function () { return window.__gwAtticLines; }, ready: function (film) { return film._raise >= 1; } },
    /* The finished report: its phone rises from under the frame, over the evening street, and goes down before the
       truck pulls away. */
    { n: 4, name: 'report', shot: 'evening', from: 'below', beats: ['leak', null], tablet: function () { return 1; } }
  ];
  var LEAD = 0.06, LATE = 0.3;
  /* a rise or a descent the page makes by itself, s (the scene's first rise is its own); and how far above the
     window's foot the device ends, px */
  var MOVE_S = 0.35, FAST = 900, CATCH = 3;

  function el(tag, cls, parent) { var e = doc.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
  function pageLeft(e) { var x = 0; for (; e; e = e.offsetParent) x += e.offsetLeft; return x; }
  function beat(def, name) { var all = def.beats || [], i = 0; for (; i < all.length; i++) if (all[i].name === name) return all[i].at; return null; }
  function mix(a, b, p) { return { s: Ed.lerp(a.s, b.s, p), x: Ed.lerp(a.x, b.x, p), y: Ed.lerp(a.y, b.y, p) }; }

  function Live(film, cfg, css) {
    var S = this;
    this.film = film; this.cfg = cfg; this.def = Shell.page.defs[cfg.name];
    this.state = 'off'; this.reached = 0; this.calm = null; this.said = {}; this.seen = false; this.k = 0; this.ready = false; this.sheet = false; this.key = ''; this.up = false;
    this.section = doc.querySelector('[data-scene="' + cfg.n + '"]');
    this.card = this.section.querySelector('[data-card]');
    var host = this.host = el('div', 'lv-host', this.section);
    host.setAttribute('data-live', cfg.name);
    host.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:-1;visibility:hidden;pointer-events:none';
    var sr = host.attachShadow({ mode: 'open' }), link = el('link', '', sr);
    var root = this.root = el('div', 'lv gone s-' + cfg.name, sr);
    root.innerHTML = '<div class="stage" data-stage><div class="scenery" data-scenery aria-hidden="true"></div><div class="glow" aria-hidden="true"></div><div class="hero" data-hero></div></div>' +
      '<button class="replay" type="button" data-replay aria-label="Replay the scene">&#8635; Replay</button>';
    var D = this.director = {
      seg: null, t: 0, done: true,
      play: function (seg, from) { this.seg = seg; this.t = from || 0; this.done = false; this.tick(); },
      time: function () { return this.seg ? Math.min(this.t, this.seg.dur) : 0; },
      tick: function () {
        if (!this.seg || S.state !== 'up') return;
        this.seg.render(this.time());
        this.done = this.t >= this.seg.dur;
        S.after();
      }
    };
    link.rel = 'stylesheet';
    link.onload = function () {
      Shell.scene(S.def, {
        root: root, director: D, still: function () { return film._still(); },
        geometry: function () { return S.g; },
        control: function (p) { S.p = p; return S; }
      });
      /* the lit room over the dark one, 0 to 1, as far as the picture behind shows at all */
      if (S.cfg.litFrame != null) S.p.api.light = function (a) {
        var soft = root.querySelector('[data-scenery] .soft');
        if (S.lit && soft) S.lit.style.opacity = a * +(soft.style.opacity || 0);
      };
      S.ready = true; S.wake();
    };
    link.onerror = function () { film._lvFail(); };
    link.href = css;
    root.addEventListener('click', function () { S.wake(); });
    /* Replay: told again from the start at its own pace; only a mark not crossed before hurries it */
    root.querySelector('[data-replay]').addEventListener('click', function () { S.hush(); S.unsay(0); S.calm = S.reached; });
    /* the keys: a scrolled screen hands them back to the page at its ends (Safari's engine keeps them otherwise) */
    root.addEventListener('keydown', function (ev) {
      var up = ev.key === 'PageUp' || ev.key === 'ArrowUp', down = ev.key === 'PageDown' || ev.key === 'ArrowDown';
      var box = (up || down) && !ev.defaultPrevented && ev.target.closest && ev.target.closest('.scroll');
      if (!box || (down ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0)) return;
      ev.preventDefault();
      window.scrollBy(0, (down ? 1 : -1) * (ev.key.indexOf('Page') === 0 ? Math.round(window.innerHeight * 0.85) : 40));
    });
  }

  /* the scene's spoken lines, each at its own start on the scene's clock: said once, dropped if the voice cannot take
     it within LATE of then, or if the scene is catching up */
  Live.prototype.heard = function (t, hurried) {
    var cfg = this.cfg, film = this.film, said = this.said;
    if (!cfg.lines) return;
    cfg.lines().forEach(function (l, i) {
      var from = l.start - LEAD;
      if (said[i] || t < from) return;
      if (hurried || t > from + LATE) said[i] = 'dropped';
      else if (film._lvSay(cfg.pack, i)) said[i] = 'said';
    });
  };
  /* the lines from `t` on are still to be said */
  Live.prototype.unsay = function (t) {
    var said = this.said = {};
    if (this.cfg.lines && t > 0) this.cfg.lines().forEach(function (l, i) { if (l.start - LEAD < t) said[i] = 'past'; });
  };
  Live.prototype.hush = function () { if (this.cfg.pack) this.film._lvHush(this.cfg.pack); };
  /* motion off: the still's lines, once each, in order */
  Live.prototype.stillSaid = function () {
    var cfg = this.cfg;
    var V = this.film._vo;
    /* (one at a time: asked for while another is being said, a line would cut it off) */
    if (!cfg.lines || !this.film._still() || (V && V.now)) return;
    var n = cfg.lines().length;
    for (var i = 0; i < n; i++) if (!this.said[i]) { if (this.film._lvSay(cfg.pack, i)) this.said[i] = 'said'; return; }
  };
  /* sound switched on while the scene is up */
  Live.prototype.asked = function () {
    var V = this.film._vo, on = !!(this.cfg.pack && V && V.on && V.mode[this.cfg.pack] === 'voice');
    var turned = on && this.soundWas === false;
    this.soundWas = on;
    if (!turned || this.state !== 'up' || this.film._still()) return;
    var from = beat(this.def, this.cfg.again), p = this.p, D = this.director;
    if (from == null || (D.seg === p.film && D.t < from)) return;
    this.unsay(from);
    p.api.isLive = false; p.setFrom(null); this.k = 1;
    D.play(p.film, from);
    this.wake();
  };

  Live.prototype.wake = function () { this.film._picsNew = true; this.film.wake(); };

  /* ---- where things stand, in the layer's px (the canvas's) ---- */
  Live.prototype.measure = function () {
    var f = this.film, cv = f._cv, r = cv.getBoundingClientRect(), W = cv.clientWidth, Hc = cv.clientHeight;
    var wide = !!f._isWide, H = wide ? Hc : Math.min(Hc, f._Hs || Hc), shot = this.shot();
    var was = f._coverOf; f._coverOf = shot.id;
    var C = f._cover(W, Hc);
    f._coverOf = was;
    var card = this.card, had = card.classList.contains('lv-head'), g = { W: W, H: H, phone: !wide, pic: { x: C.x, y: C.y, w: C.w, h: C.h }, box: C };
    if (wide) g.left = Math.round(pageLeft(card) + card.offsetWidth - r.left + 24);
    else {
      card.classList.add('lv-head');
      /* (with room to spare: the card's height, read before it is stuck, can come out a few px short) */
      g.top = Math.max(140, Math.ceil(parseFloat(window.getComputedStyle(card).top) + card.offsetHeight) + 9);
      if (!had) card.classList.remove('lv-head');
    }
    g.quad = this.quad(g);
    var h = this.host.style;
    h.left = r.left + 'px'; h.width = W + 'px'; h.height = Hc + 'px';
    var replay = this.root.querySelector('[data-replay]').style;
    replay.left = wide ? Math.round(pageLeft(card) - r.left) + 'px' : 'auto';
    replay.bottom = (Hc - H + (wide ? 20 : 4)) + 'px';
    return g;
  };

  Live.prototype.shot = function () { var id = this.cfg.shot; return this.film._shots().filter(function (s) { return s.id === id; })[0]; };
  /* the shot the scroll is in now, and the shot last painted */
  Live.prototype.shotAt = function () { var at = this.film._shotAt(this.film._lastFs); return !!at && at.shot.id === this.cfg.shot; };
  Live.prototype.onShot = function () { var s = this.film._shotNow; return !!s && s.shot.id === this.cfg.shot; };

  /* the device's four corners in the picture, as the canvas draws it now; while another shot is on, where it rests */
  Live.prototype.quad = function (g) {
    var f = this.film;
    if (this.cfg.from === 'below') return null;
    if (f._quad && this.onShot()) return f._quad.pts.map(function (p) { return [p[0], p[1]]; });
    var keys = f._keys(this.shot()), q = null;
    keys.forEach(function (k) { if (k.quad) q = k.quad; });
    return f._quadOn(q, g.box);
  };

  /* the picture behind the device, without its own device and softly blurred: made from the film's own frame, once
     for each layout. False until that frame is in. */
  Live.prototype.backdrop = function () {
    var f = this.film, shot = this.shot(), cfg = this.cfg;
    var url = f._url(shot, cfg.frame != null ? cfg.frame : f._stillOnly() ? f._stillOf(shot) : f._count(shot) - 1);
    var pic = f._pic(url), lit = cfg.litFrame != null ? f._pic(f._url(shot, cfg.litFrame)) : null;
    if (!pic.ok || (lit && !lit.ok)) return false;
    var key = url + '|' + this.g.phone;
    if (this.softKey !== key) {
      var img = pic.img, cw = Math.min(1280, img.naturalWidth), from = this.def.clean && this.cfg.from !== 'below' ? this.def.clean(img, this.g.phone) : img;
      var soft = Ed.blurCanvas(from, cw, 4 * cw / this.g.pic.w), box = this.root.querySelector('[data-scenery]');
      soft.className = 'soft'; box.innerHTML = ''; box.appendChild(soft);
      this.lit = null;
      if (lit) {
        this.lit = Ed.blurCanvas(lit.img, cw, 4 * cw / this.g.pic.w);
        this.lit.className = 'lit-soft'; this.lit.style.opacity = 0; box.appendChild(this.lit);
      }
      this.softKey = key;
    }
    return true;
  };

  /* everything it needs is in: its own pictures (one that will not come holds nothing back), the film's frame, a size */
  Live.prototype.lay = function () {
    var f = this.film, key = f._geoKey + '|' + f._Hs + '|' + f._cv.clientWidth + 'x' + f._cv.clientHeight + '|' + f._stillOnly();
    var imgs = this.root.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) if (!imgs[i].complete) return false;
    if (this.key !== key) {
      this.g = this.measure();
      if (!this.backdrop()) return false;
      this.p.layout();
      this.key = key;
      if (this.cfg.from === 'below') { var L = this.p.L, o = L.home; L.quad = [[o.x, L.H + 40], [o.x + o.w * o.s, L.H + 40], [o.x + o.w * o.s, L.H + 40 + o.h * o.s], [o.x, L.H + 40 + o.h * o.s]]; }
      if (this.state !== 'off') this.director.tick();
    }
    return true;
  };

  /* ---- up and down ---- */
  Live.prototype.start = function (finished, atOnce) {
    var p = this.p, api = p.api;
    this.state = 'up'; this.calm = null; this.unsay(0);
    this.root.querySelector('[data-replay]').hidden = !!this.film._still();
    if (finished) {
      this.k = atOnce ? 1 : 0.001;
      api.isLive = true; this.def.enterLive(api, true);
      this.director.play(p.liveSeg(), 0.45);
    } else {
      this.k = 1;
      api.isLive = false; p.setFrom(null); api.banner(0);
      this.director.play(p.film);
    }
  };

  Live.prototype.finish = function () {
    var p = this.p, api = p.api, D = this.director;
    this.k = 1;
    this.hush();
    if (D.seg === p.film) {
      D.t = D.seg.dur; D.tick();
      api.isLive = true; D.play(p.liveSeg(), 0.45);
    } else if (!D.done) { D.t = D.seg.dur; D.tick(); }
    this.seen = true;
  };

  /* how far out of the picture the device is, 0 to 1 */
  Live.prototype.out = function () {
    if (this.state === 'down') return this.from.out * Ed.E.inOut(this.k);
    if (this.k < 1) return (this.from ? this.from.out : 0) + (1 - (this.from ? this.from.out : 0)) * Ed.E.inOut(this.k);
    return this.p.state().out;
  };

  /* after the shell has painted: the page's own rise or descent laid over it, and what the page does meanwhile */
  Live.prototype.after = function () {
    var p = this.p, L = p.L;
    if (this.state === 'down') p.place(mix(L.home, this.from.pose, Ed.E.inOut(this.k)), this.out());
    else if (this.k < 1) p.place(mix(this.from ? this.from.pose : L.home, L.home, Ed.E.inOut(this.k)), this.out());
    this.look();
  };

  Live.prototype.look = function () {
    var out = this.state === 'off' ? 0 : this.out(), op = 1;
    if (this.state === 'down') {
      op = Math.min(1, out / 0.15);
      if (!this.onShot()) op = Math.min(op, this.k * this.k);
    } else if (this.state === 'up') {
      if (this.k < 1 && !this.from) op = Math.min(1, out / 0.15);
      else if (this.director.seg === this.p.film) op = Math.min(1, this.director.time() / 0.2);
    }
    var v = this.state === 'off' ? 'hidden' : 'visible', s = this.host.style, o = op.toFixed(3);
    if (s.opacity !== o) s.opacity = o;
    if (s.visibility !== v) s.visibility = v;
    this.root.classList.toggle('gone', this.state === 'off');
    /* the page's card: its heading only while a device is up (phones) */
    var head = this.g && this.g.phone && ((this.state === 'up' && (this.up || out > 0.001)) || (this.state === 'down' && out > 0.3));
    this.up = !!head;
    if (this.card.classList.contains('lv-head') !== this.up) this.card.classList.toggle('lv-head', this.up);
    var cl = doc.documentElement.classList, any = this.all.some(function (x) { return x.state === 'up'; });
    if (cl.contains('lv-up') !== any) cl.toggle('lv-up', any);
  };

  Live.prototype.down = function (atOnce) {
    var st = this.p.state();
    this.from = { pose: st.pose || this.p.L.home, out: this.out() };
    this.state = 'down'; this.k = atOnce ? 0 : 1;
    this.hush();
    if (this.def.leave) this.def.leave(this.p.api);
  };

  Live.prototype.off = function () {
    this.state = 'off'; this.from = null; this.k = 0;
    this.look();
  };

  /* One frame of the film. o: e (px into the scene's stretch), h, away, marks (px), settle (land at once), held,
     still, speed (px a second), dt (s), gone (the film is off the screen). */
  Live.prototype.step = function (o) {
    if (!this.ready) return;
    var crossed = o.marks.filter(function (m) { return o.e >= m; }).length;
    if (!o.gone && crossed > this.reached) this.reached = crossed;
    if (this.calm != null && this.reached > this.calm) this.calm = null;
    var up = this.state === 'up', inside = o.e >= o.marks[0] - (up ? 40 : 0) && o.e < o.h + o.away;
    var wanted = inside && this.shotAt() && !o.gone;
    /* (with the film off the screen nothing draws again: whatever is on its way ends now) */
    var atOnce = o.settle || o.held || o.still || o.gone;
    if (!o.gone && o.e > -o.vh && o.e < o.h + 2 * o.vh && !this.lay()) return;
    if (this.state === 'off') {
      if (!wanted || !this.p || !this.lay()) return;
      if (!atOnce && this.cfg.ready && !this.cfg.ready(this.film)) return;
      if (!atOnce && Math.abs(o.speed) >= FAST) return;
      this.from = null;
      this.start(atOnce || this.seen, atOnce);
      this.wake();
    } else if (up && !wanted) {
      if (!inside && o.e >= o.marks[0]) this.seen = true;
      this.down(atOnce);
      this.wake();
    } else if (this.state === 'down' && wanted) {
      /* back again before it had gone: up again from where it is */
      var out = this.out(), st = this.p.state();
      this.from = { pose: st.pose || this.p.L.home, out: out };
      this.state = 'up'; this.k = 0.001;
      this.wake();
    }
    if (this.p && this.g && this.onShot()) { var q = this.quad(this.g); if (q) this.p.L.quad = q; }
    if (this.state === 'down') {
      this.k = o.gone ? 0 : Math.max(0, this.k - o.dt / MOVE_S);
      if (this.k <= 0) { this.off(); this.wake(); return; }
      this.after();
    } else if (this.state === 'up') {
      this.asked();
      this.stillSaid();
      var D = this.director, film = D.seg === this.p.film;
      if (o.settle || o.held) { if (this.k < 1 || !D.done) { this.finish(); this.after(); } return; }
      if (this.k < 1) {
        this.k = Math.min(1, this.k + o.dt / MOVE_S);
        if (this.k >= 1) this.from = null;
        if (D.done) D.tick();
      }
      if (!D.done) {
        var rate = 1;
        if (film) {
          var to = 0, marks = o.marks, def = this.def, dur = D.seg.dur;
          this.cfg.beats.forEach(function (name, i) {
            if (o.e < marks[i + 1]) return;
            var t = name == null ? null : beat(def, name);
            to = t == null ? dur : t;
          });
          if (D.t < to && this.calm == null) rate = CATCH;
        }
        var was = D.t;
        if (rate > 1) this.hush();
        D.t += o.dt * rate;
        if (film && rate > 1) D.t = Math.min(D.t, Math.max(to, was + o.dt));
        D.tick();
        if (film) this.heard(D.t, rate > 1);
      }
      if (film && D.t >= D.seg.dur) this.seen = true;
    }
  };

  /* something of it is still on its way */
  Live.prototype.busy = function () { return this.state === 'down' || (this.state === 'up' && (this.k < 1 || !this.director.done)); };

  /* the screen the picture's own device shows: what the scene had got to */
  Live.prototype.tablet = function () {
    var def = this.def, t = this.seen ? Infinity : this.p && this.director.seg === this.p.film ? this.director.time() : -1;
    return this.cfg.tablet(function (name) { var at = beat(def, name); return t >= (at == null ? Infinity : at) || t === Infinity; });
  };

  window.__gwScenes = {
    list: SCENES,
    mount: function (film, css) {
      var all = SCENES.filter(function (c) { return Shell.page.defs[c.name]; }).map(function (c) { return new Live(film, c, css); });
      all.forEach(function (x) { x.all = all; });
      /* (a hidden tab draws no frame: whatever a scene runs by itself is stopped here) */
      doc.addEventListener('visibilitychange', function () {
        if (doc.hidden) all.forEach(function (x) { if (x.state === 'up' && x.def.leave) x.def.leave(x.p.api); });
      });
      return { all: all, of: function (n) { return all.filter(function (s) { return s.cfg.n === n; })[0]; } };
    }
  };
})();

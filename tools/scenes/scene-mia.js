/* Mia on the iPhone in the truck: the phone rings, Mia answers, the call is heard word by word while the app's real
   message card fills in, and the screen settles into the app's Message screen (screens/phone-booked.png,
   mia_message_screen.dart). The live call view is not in the app.

   FILM TIME EACH SPOKEN LINE STARTS (words from the page's own voice table, coming-soon/assets/voice/call.js):
     2.80 s  Caller  "How much for a 2,000-square-foot house?"
     5.37 s  Mia     "A house that size is $425."
     9.04 s  Caller  "Can you come tomorrow morning?"
    10.52 s  Mia     "Yes. You're booked for 9:00 AM."
   A word shows VOICE.lead (0.06 s) before it is heard, as on the page. */
(function () {
  'use strict';

  /* call.js, scene "call": at = the line's start in the pack (s), words = [from, to] inside the line */
  var PACK = [
    { who: 'call', at: 0.25, text: 'How much for a 2,000-square-foot house?', words: [[0.01, 0.2], [0.2, 0.44], [0.44, 0.67], [0.67, 0.91], [0.91, 1.95], [1.95, 2.28]] },
    { who: 'mia', at: 2.819, text: 'A house that size is $425.', words: [[0.01, 0.25], [0.25, 0.5], [0.5, 0.75], [0.75, 1.05], [1.05, 1.35], [1.35, 3.38]] },
    { who: 'call', at: 6.491, text: 'Can you come tomorrow morning?', words: [[0.01, 0.21], [0.21, 0.4], [0.4, 0.58], [0.58, 0.94], [0.94, 1.19]] },
    { who: 'mia', at: 7.969, text: 'Yes. You’re booked for 9:00 AM.', words: [[0.01, 0.68], [0.75, 1], [1, 1.42], [1.42, 1.66], [1.66, 1.9], [1.9, 2.04]] }
  ];
  var V0 = 2.8, LEAD = 0.06;
  var LINES = PACK.map(function (l) { var s = V0 + l.at - PACK[0].at; return { who: l.who, start: s, end: s + l.words[l.words.length - 1][1], words: l.text.split(' ').map(function (w, i) { return { w: w, from: s + l.words[i][0], to: s + l.words[i][1] }; }) }; });

  var T = {
    up: 0.5, got: 1.9, cut: 2.6, wants: 4.9, price: 6.72, when: 12.15, prop: 14.25, name: 15.5, ended: 16.4, settle: 16.6, sum: 17.0, btn: 17.45, end: 18.7
  };

  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + d + '"/></svg>'; }
  var I = {
    wifi: '<svg class="wifi" viewBox="0 0 17 12" aria-hidden="true"><path fill="currentColor" d="M8.5 2.200c2.5 0 4.700 1 6.300 2.600l1.200-1.200C14 1.600 11.400.5 8.500.5S3 1.600 1 3.600l1.200 1.200C3.800 3.200 6 2.200 8.500 2.200zm0 3.400c1.500 0 2.900.6 3.900 1.600l1.200-1.200C12.300 4.700 10.500 3.900 8.500 3.900S4.700 4.700 3.400 6l1.2 1.2c1-1 2.400-1.6 3.9-1.600zm0 3.400c-.6 0-1.200.200-1.600.700L8.500 11.500l1.600-1.800c-.4-.5-1-.7-1.600-.7z"/></svg>',
    signal: '<svg class="sig" viewBox="0 0 18 12" aria-hidden="true"><g fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.500" width="3" height="6.500" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></g></svg>',
    batt: '<svg class="bat" viewBox="0 0 27 13" aria-hidden="true"><rect x=".5" y=".5" width="23" height="12" rx="3.800" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2.300" fill="currentColor"/><path d="M25 4.500c1 .3 1.5 1 1.5 2s-.5 1.700-1.500 2z" fill="currentColor" opacity=".4"/></svg>',
    back: '<svg viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2 2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    mia: svg('M12 1a9 9 0 0 0-9 9v7c0 1.66 1.34 3 3 3h3v-8H5v-2c0-3.87 3.13-7 7-7s7 3.13 7 7v2h-4v8h4v1h-7v2h6c1.66 0 3-1.34 3-3V10a9 9 0 0 0-9-9zM7 14v4H6c-.55 0-1-.45-1-1v-3h2zm12 3c0 .55-.45 1-1 1h-1v-4h2v3z'),
    phone: svg('M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z'),
    alarm: svg('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.2 13.2L11 12V7h1.5v4.2l4.5 2.7-.8 1.3z'),
    msg: svg('M12 3C6.5 3 2 6.58 2 11c0 2.13 1.050 4.050 2.750 5.480L4 21l4.800-2.200c1 .28 2.080.43 3.200.43 5.500 0 10-3.680 10-8.230S17.500 3 12 3z')
  };

  var api, ring, msg, el = {};
  var live = { done: false };

  function status(time) { return '<div class="st"><b data-clock>' + time + '</b><span>' + I.signal + I.wifi + I.batt + '</span></div>'; }

  /* ---------- the iPhone's own incoming call ---------- */
  function ringHTML() {
    function round(cls, icon, label) { return '<div class="rb ' + cls + '"><i>' + icon + '</i><span>' + label + '</span></div>'; }
    return '<div class="rbg" data-rbg></div>' + status('9:37') +
      '<p class="rnum">(305) 555-0142</p><p class="rsub" data-rsub>mobile</p>' +
      '<div class="got" data-got><i>' + I.mia + '<svg class="tick" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11"/><path d="m6.5 12.5 4 4 7-8.500"/></svg></i><b>Mia answered</b></div>' +
      '<div class="ract" data-ract><div class="small">' + round('g', I.alarm, 'Remind Me') + round('g', I.msg, 'Message') + '</div>' +
      '<div class="big">' + round('no', I.phone, 'Decline') + round('yes', I.phone, 'Accept') + '</div></div>';
  }

  /* ---------- the Message screen ---------- */
  function row(id, key, value) {
    return '<div class="row r-' + id + '"><div class="ri" data-ri="' + id + '"><i class="hl"></i><span class="k">' + key + '</span><span class="v"><span class="vt">' + value + '</span><i class="ph"></i></span></div></div>';
  }
  function msgHTML() {
    var bubbles = LINES.map(function (l, i) {
      return '<div class="turn ' + l.who + '" data-turn="' + i + '"><small>' + (l.who === 'mia' ? 'Mia' : 'Caller') + '</small><p data-bub="' + i + '">' +
        l.words.map(function (w) { return '<span class="w"><i></i><u>' + w.w + '</u></span>'; }).join(' ') + '</p></div>';
    }).join('');
    return status('9:37') +
      '<div class="abar"><span class="back">' + I.back + '</span><h3>Message</h3></div>' +
      '<div class="strip" data-strip><i class="tile">' + I.mia + '</i><b data-say>Mia is on the call</b><span class="wave" data-wave>' + new Array(13).join('<i></i>') + '</span><time data-time>0:00</time></div>' +
      '<div class="col" data-col>' +
      '<div class="mcard"><h4><span data-ri="title" class="tt"><i class="hl"></i><span class="num">(305) 555-0142</span><span class="name">Jordan Reyes</span></span></h4>' +
      '<p class="head" data-head>Today 9:37 AM<span> · 3 min</span></p>' +
      row('back', 'Call back', '(305) 555-0142') +
      row('wants', 'Wants', 'Book a residential home<br>inspection.') +
      row('prop', 'Property', '53 Mangrove Point Drive,<br>Hollywood, FL 33019') +
      row('when', 'When', 'Thursday, January 21 at 9:00 AM') +
      row('quoted', 'Mia quoted', '$425') +
      '</div>' +
      '<div class="under">' +
      '<div class="talk" data-talk>' + bubbles + '</div>' +
      '<div class="sum" data-sum><span>Jordan Reyes booked a residential inspection for</span> <span>tomorrow, Thursday, January 21 at 9:00 AM at</span> <span>53 Mangrove Point Drive, Hollywood, FL 33019,</span> <span>about 2,000 square feet. The price is $425;</span> <span>details and the agreement will be emailed to</span> <span>jordan.reyes@example.com.</span></div>' +
      '<div class="acts"><div class="two" data-b="0"><button type="button" class="o" data-act="call">Call back</button><button type="button" class="o" data-act="text">Text back</button></div>' +
      '<button type="button" class="f" data-b="1" data-act="start">Start an inspection</button>' +
      '<button type="button" class="t" data-b="2" data-act="done">Mark as done</button></div>' +
      '</div></div>';
  }

  /* ---------- painters ---------- */
  function clock(s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function vis(e, p, dy) {
    e.style.opacity = p.toFixed(3); e.style.visibility = p > 0.001 ? '' : 'hidden';   /* '' so a hidden parent hides it too */
    e.style.transform = p < 1 && dy ? 'translateY(' + ((1 - p) * dy).toFixed(1) + 'px)' : 'none';
  }
  /* a fact arrives: its value, then the pale stroke runs behind it (from .. from+sweep) and fades at `off` */
  function fact(id, t, at, sweep, off) {
    var r = el.ri[id], p = api.tw(t, at, 0.35, api.E.inOut);
    if (id !== 'title') {
      vis(api.$('.vt', r), p, 5);
      api.$('.ph', r).style.opacity = (1 - api.tw(t, at - 0.14, 0.14)).toFixed(3);
      api.$('.k', r).classList.toggle('wait', p < 0.5);
    } else {
      /* one out, then the other in: never two titles on top of each other */
      api.$('.num', r).style.opacity = (1 - api.tw(t, at, 0.14)).toFixed(3); vis(api.$('.name', r), api.tw(t, at + 0.14, 0.3, api.E.inOut), 5);
    }
    var hl = api.$('.hl', r);
    hl.style.transform = 'scaleX(' + api.tw(t, at, sweep, api.E.lin).toFixed(3) + ')';
    hl.style.opacity = t < at ? 0 : (1 - api.tw(t, off, 0.4)).toFixed(3);
  }

  function paintRing(t) {
    var got = api.tw(t, T.got + 0.12, 0.3, api.E.inOut);
    el.rbg.style.transform = 'translate(' + (Math.sin(t * 1.9) * 24).toFixed(1) + 'px,' + (Math.cos(t * 1.4) * 30).toFixed(1) + 'px)';
    el.rsub.textContent = 'mobile';
    vis(el.ract, 1 - api.tw(t, T.got, 0.14));
    var yes = api.$('.yes i', ring), beat = 0.5 - 0.5 * Math.cos(t * Math.PI * 2 / 0.9);
    yes.style.transform = 'scale(' + (1 + 0.07 * beat * (1 - got)).toFixed(3) + ')';
    yes.style.boxShadow = '0 0 ' + (8 + 18 * beat).toFixed(1) + 'px rgba(52,199,89,' + (0.2 + 0.5 * beat).toFixed(2) + ')';
    vis(el.got, got, 14);
    api.$('.tick path', ring).style.strokeDashoffset = (24 * (1 - api.tw(t, T.got + 0.2, 0.4, api.E.inOut))).toFixed(1);
  }

  function paintMsg(t) {
    var s = api.tw(t, T.settle, 0.5, api.E.inOut), ended = t >= T.ended;
    msg.classList.toggle('live', t < T.settle + 0.25);
    api.$('[data-clock]', msg).textContent = t < T.settle ? '9:37' : '9:41';
    /* the strip over the card while the call runs */
    var gonep = api.tw(t, T.settle - 0.2, 0.25);
    el.strip.style.opacity = (1 - gonep).toFixed(3); el.strip.style.visibility = gonep < 1 ? 'visible' : 'hidden';
    el.say.textContent = ended ? 'Call ended' : 'Mia is on the call';
    var secs = t < 12.8 ? Math.max(0, t - T.got) : api.lerp(12.8 - T.got, 161, api.tw(t, 12.8, T.ended - 12.8, api.E.inOut));
    el.time.textContent = clock(secs);
    var talking = LINES.some(function (l) { return t >= l.start && t <= l.end; });
    api.$$('i', el.wave).forEach(function (b, i) {
      var h = ended ? 3 : 3 + (talking ? 17 : 4) * Math.abs(Math.sin(t * (talking ? 9.5 : 3.2) + i * 1.7) * Math.sin(t * 4.3 + i * 0.9));
      b.style.height = h.toFixed(1) + 'px';
    });
    el.col.style.top = api.lerp(156, 110, s).toFixed(2) + 'px';
    /* the talk, word by word */
    vis(el.talk, 1 - api.tw(t, T.settle - 0.1, 0.3));
    LINES.forEach(function (l, i) {
      var turn = el.turns[i];
      vis(turn, api.tw(t, l.words[0].from - LEAD, 0.25, api.E.inOut), 8);
      var spans = api.$$('.w', turn);
      l.words.forEach(function (w, k) {
        var from = w.from - LEAD, next = k + 1 < l.words.length ? l.words[k + 1].from - LEAD : w.to;
        spans[k].lastChild.style.opacity = api.tw(t, from, 0.12).toFixed(3);
        /* the pale stroke is on the word being said; it grows as long as the word lasts */
        var on = t >= from && t < next, last = k === l.words.length - 1;
        if (last) on = t >= from && t < w.to + 0.45;
        spans[k].firstChild.style.opacity = on ? (last ? 1 - api.tw(t, w.to + 0.15, 0.3) : 1) : 0;
        spans[k].firstChild.style.transform = 'scaleX(' + api.clamp((t - from) / Math.min(w.to - w.from, 1.9) + 0.15, 0, 1).toFixed(3) + ')';
      });
    });
    /* the facts */
    var gone = T.ended - 0.2;
    fact('back', t, T.cut + 0.15, 0.5, T.cut + 1.3);
    fact('wants', t, T.wants, 0.6, T.wants + 1.6);
    fact('quoted', t, T.price, 1.9, 8.9);
    fact('when', t, T.when, 0.9, 14.0);
    fact('prop', t, T.prop, 0.9, 15.3);
    fact('title', t, T.name, 0.6, gone);
    el.tick.style.strokeDashoffset = (20 * (1 - api.tw(t, T.when + 0.45, 0.4, api.E.inOut))).toFixed(1);
    el.tick.parentNode.style.opacity = t >= T.when + 0.45 ? (1 - api.tw(t, T.settle, 0.25)).toFixed(3) : 0;
    var min = api.$('.head span', msg); min.style.opacity = api.tw(t, T.settle + 0.1, 0.35).toFixed(3);
    /* the summary, a line at a time, then the buttons */
    var sp = api.tw(t, T.sum, 0.3, api.E.inOut); vis(el.sum, sp);
    api.$$('span', el.sum).forEach(function (line, i) { vis(line, api.tw(t, T.sum + 0.08 + i * 0.09, 0.25, api.E.inOut)); });
    el.btns.forEach(function (b, i) { vis(b, api.tw(t, T.btn + i * 0.28, 0.35, api.E.inOut), 10); });
    api.$('[data-act="done"]', msg).textContent = 'Mark as done';
  }

  function render(t) {
    var view = t < T.cut ? 'ring' : 'msg';
    api.show(view);
    api.device.classList.toggle('dark', view === 'ring');
    if (view === 'ring') paintRing(t); else paintMsg(t);
  }

  /* While words are spoken the camera keeps them low in the window, the card's rows above them; then it reads the
     rows. A phone's own lettering is already large, so there the zoom is small and the whole width stays in the window. */
  var PHONE_Z = 1.15;
  function camera() {
    /* the device centred across, `sel` at `frac` of the window's height */
    function low(sel, z, frac) {
      return function () {
        var L = api.L, b = api.box(msg.querySelector(sel)), s = L.home.s * (L.phone ? PHONE_Z : z);
        var y = frac * L.H - (b.y + b.h / 2) * s;
        if (L.phone) y = api.clamp(y, L.safe.y1 - L.home.h * s, L.safe.y0);
        return { s: s, x: (L.safe.x0 + L.safe.x1) / 2 - L.home.w * s / 2, y: y };
      };
    }
    /* words: about 30 px on a computer */
    var said = 30.5 / (16 * api.L.gw / 360 * api.L.home.s);
    var bub = function (i, frac) { return low('[data-bub="' + i + '"]', i === 3 ? said * 0.92 : said, frac); };
    /* a row, so that `fs` point lettering reads at about 30 px on a computer */
    var ri = function (id, fs) {
      var sel = '[data-ri="' + id + '"]';
      if (api.L.phone) return low(sel, PHONE_Z, 0.55);
      return api.zoom(function () { return msg.querySelector(sel); }, 30.5 / (fs * api.L.gw / 360 * api.L.home.s));
    };
    return [
      { at: 0, cut: true, to: api.home },
      { at: T.cut, cut: true, to: bub(0, 0.66) },
      { at: 5.3, dur: 0.45, to: bub(1, 0.66) },
      { at: 8.95, dur: 0.45, to: bub(2, 0.66) },
      { at: 10.45, dur: 0.45, to: bub(3, 0.7) },
      { at: 12.75, dur: 0.45, to: ri('when', 14) },
      { at: 14.0, dur: 0.45, to: ri('prop', 14) },
      { at: 15.25, dur: 0.45, to: ri('title', 22) },
      { at: 16.45, dur: 0.45, to: api.home }
    ];
  }

  /* ---------- the visitor's turn ---------- */
  function paintDone() {
    api.show('msg'); api.device.classList.remove('dark');
    paintMsg(T.end + 5);
    api.$('[data-act="done"]', msg).textContent = live.done ? 'Mark as not done' : 'Mark as done';
  }

  window.Shell.scene({
    name: 'mia',
    device: 'iphone',
    card: {
      tag: 'Available now', kicker: 'Mia, your voice receptionist', title: 'Keep your calendar filled without answering the phone.',
      say: 'Mia picks up every call, answers the usual questions and books the job on your calendar while you stay on the roof.'
    },
    /* the glass in the render, the phone's screen dark: seq/{wide,phone}/cab.json, last frame */
    picture: {
      wide: { src: 'assets/mia-cab-wide.jpg', w: 1920, h: 1080, quad: [[0.553506, 0.343603], [0.687684, 0.343103], [0.689639, 0.868468], [0.551151, 0.861362]] },
      phone: { src: 'assets/mia-cab-phone.jpg', w: 780, h: 1690, quad: [[0.251753, 0.551686], [0.538437, 0.55283], [0.549669, 0.839686], [0.255314, 0.843598]] }
    },
    up: { at: T.up, dur: 0.55 },
    dur: T.end,
    beats: [{ at: 0, name: 'ringing' }, { at: T.up, name: 'up' }, { at: T.got, name: 'answered' }, { at: LINES[0].start, name: 'call' }, { at: T.price, name: 'price' }, { at: T.when, name: 'time' }, { at: T.ended, name: 'message' }],
    build: function (a) {
      api = a;
      /* (for test-mia.js) */
      window.__mia = { lines: LINES, fills: this.fills };
      /* the app's own points (the capture is 360 wide); the shell scales them to the glass */
      var w = function () { return 360; };
      ring = a.view('ring', w, ringHTML());
      msg = a.view('msg', w, msgHTML());
      el.rbg = a.$('[data-rbg]', ring); el.rsub = a.$('[data-rsub]', ring); el.got = a.$('[data-got]', ring); el.ract = a.$('[data-ract]', ring);
      el.strip = a.$('[data-strip]', msg); el.say = a.$('[data-say]', msg); el.time = a.$('[data-time]', msg); el.wave = a.$('[data-wave]', msg);
      el.col = a.$('[data-col]', msg); el.talk = a.$('[data-talk]', msg); el.turns = a.$$('[data-turn]', msg); el.sum = a.$('[data-sum]', msg);
      el.btns = a.$$('[data-b]', msg);
      el.ri = {}; a.$$('[data-ri]', msg).forEach(function (r) { el.ri[r.dataset.ri] = r; });
      var tick = a.h('<svg class="rtick" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12.5 5 5L20 6.500"/></svg>');
      msg.querySelector('.r-when .k').appendChild(tick); el.tick = tick.firstChild;
    },
    fills: [T.cut + 0.15, T.wants, T.price, T.when, T.prop, T.name],
    render: render, camera: camera,
    enterLive: function () { live.done = false; },
    live: paintDone,
    /* the buttons press like real ones; nothing is called or sent from a film */
    press: function (b) {
      if (!b.dataset.act) return;
      if (b.dataset.act === 'done') live.done = !live.done;
      b.classList.add('pressed');
      setTimeout(function () { b.classList.remove('pressed'); }, 220);
    }
  });
})();

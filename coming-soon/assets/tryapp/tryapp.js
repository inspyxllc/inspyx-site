/* Try the app (draft for Ro's review, 2026-12-21). Pick iPhone, iPad or computer and tap around a demo account:
   your day, the calendar, an inspection with Spex, Mia's calls and the client's report. Demo data only: nothing is
   sent anywhere. The report screen reads the public sample report (/sample-public/report.json). Every word is set
   with textContent, never as markup. */
(function () {
  'use strict';
  var root = document.querySelector('[data-tryapp]');
  if (!root) return;
  var mount = root.querySelector('.ta-stage');
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var PH = '/assets/try/photos/';

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (k === 'text') el.textContent = v;
      else if (k === 'cls') el.className = v;
      else if (k === 'onclick') tap(el, v);
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  /* A tap fires once, from the click, or from a pointer that went down and up on the same control. 3D transforms can
     make a browser send the click to the wrong element, so the pointer path is the backup. */
  var downOn = null;
  function tap(el, fn) {
    var last = 0;
    function run(e) { var t = Date.now(); if (t - last < 400) return; last = t; fn.call(el, e); }
    el.addEventListener('click', run);
    el.addEventListener('pointerdown', function () { downOn = el; });
    el.addEventListener('pointerup', function (e) { if (downOn === el && e.button === 0) { downOn = null; run(e); } });
  }
  var NS = 'http://www.w3.org/2000/svg';
  function icon(d) {
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    d.split('|').forEach(function (p) { var e = document.createElementNS(NS, 'path'); e.setAttribute('d', p); s.appendChild(e); });
    return s;
  }
  var I = {
    today: 'M4 13h4l2 3h4l2-3h4|M5.5 6.5 4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5l-1.5-6.5A2 2 0 0 0 16.6 5H7.4a2 2 0 0 0-1.9 1.5Z',
    cal: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z|M4 10h16M9 3v4M15 3v4',
    insp: 'M7 4h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z|M9 4h6v3H9z|m9 13 2 2 4-4',
    msg: 'M4 6h16v10H8l-4 4Z',
    rep: 'M7 3h7l5 5v13H7Z|M14 3v5h5|M10 13h6M10 17h6',
    phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z|M11 18h2',
    pad: 'M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z|M11 18h2',
    mac: 'M5 5h14v10H5Z|M3 19h18',
    mic: 'M12 4a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V7a3 3 0 0 1 3-3Z|M6 12a6 6 0 0 0 12 0M12 18v3'
  };

  /* demo data (made up). Prices and features match the rest of the site. */
  var D = {
    company: 'Coastal Home Inspections',
    day: [
      { t: '10:00 AM', a: '907 Coral Way', c: 'Coral Gables, FL 33134', who: 'Elena Brooks', kind: 'Home inspection' },
      { t: '2:00 PM', a: '285 Aragon Ave', c: 'Coral Gables, FL 33134', who: 'Marcus Lee', kind: 'Pre-listing inspection' },
      { t: '4:30 PM', a: '61 Sunrise Ct', c: 'Miami, FL 33133', who: 'Jordan Ellis', kind: 'Home inspection' }
    ],
    busy: { 1: 1, 2: 1, 4: 1, 8: 2, 11: 1, 15: 1, 16: 2, 17: 3, 18: 1, 21: 1, 22: 2, 23: 1, 29: 1 },
    calls: [
      { id: 'rk', name: 'Rachel Kim', via: 'Mia answered', when: 'Today 9:02 AM · while you were inspecting', back: '(305) 555-0118',
        wants: 'Home inspection', prop: '2,000 sq ft single-family home', booked: 'Fri, Dec 18 at 9:00 AM', quote: '$425',
        note: 'Rachel is buying a 2,000 sq ft home. Mia quoted $425 and booked Friday at 9:00 AM.' },
      { id: 'je', name: 'Jordan Ellis', via: 'Spex Business replied', when: 'Today 8:21 AM · by email', back: '',
        wants: 'Home inspection, 61 Sunrise Ct', prop: '', booked: 'Waiting for Jordan to pick a time', quote: '$425',
        note: 'Hi Jordan,\nThanks for reaching out. Open times for a home inspection:\n· Fri Dec 18, 1:00 PM\n· Sat Dec 19, 9:00 AM\n· Mon Dec 21, 9:00 AM\nPrice: $425. Book here with your booking link.' }
    ]
  };

  var state = { dev: 'phone', tab: 'today', day: 17, spex: 0, spexDone: false, call: null, open: null, report: null };
  var els = {};

  function toast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg; els.toast.classList.add('on');
    clearTimeout(els.tt); els.tt = setTimeout(function () { els.toast.classList.remove('on'); }, 2600);
  }

  var TABS = [
    { id: 'today', label: 'Today', web: 'What needs you', ic: 'today' },
    { id: 'cal', label: 'Calendar', web: 'Calendar', ic: 'cal' },
    { id: 'insp', label: 'Inspect', web: 'Inspections', ic: 'insp' },
    { id: 'msg', label: 'Messages', web: 'Emails and calls', ic: 'msg' },
    { id: 'rep', label: 'Report', web: 'Reports', ic: 'rep' }
  ];
  var URLS = { today: 'gablewalk.com/today', cal: 'gablewalk.com/calendar', insp: 'gablewalk.com/inspections', msg: 'gablewalk.com/emails', rep: 'gablewalk.com/sample' };

  function go(tab) { state.tab = tab; state.open = null; state.call = null; render(); }

  /* ---------- screens ---------- */
  function scrToday() {
    var n = D.day[0];
    var up = h('div', { cls: 'ta-card ta-up' }, [
      h('span', { cls: 'ta-tag', text: 'Up next · in 18 min' }),
      h('div', { cls: 'ta-time', text: n.t }),
      h('h4', { text: n.a }), h('p', { text: n.c + ' · ' + n.who }),
      h('button', { cls: 'ta-btn blue wide', type: 'button', onclick: function () { go('insp'); } }, [icon(I.mic), 'Start with Spex'])
    ]);
    var list = h('div', { cls: 'ta-card' }, [h('h4', { text: 'Later today' })].concat(D.day.slice(1).map(function (x) {
      return h('div', { cls: 'ta-row' }, [h('b', { text: x.t }), h('span', { text: x.a + ' · ' + x.kind })]);
    })));
    var need = h('div', { cls: 'ta-card' }, [
      h('h4', { text: 'Needs you' }),
      h('div', { cls: 'ta-row' }, [h('button', { type: 'button', onclick: function () { go('msg'); } }, [h('b', { text: 'Mia' }), h('span', { text: 'Booked Rachel Kim for Friday at 9:00 AM' })])]),
      h('div', { cls: 'ta-row' }, [h('button', { type: 'button', onclick: function () { go('insp'); } }, [h('b', { text: 'Spex' }), h('span', { text: '1 finding waiting for your OK' })])]),
      h('div', { cls: 'ta-row' }, [h('button', { type: 'button', onclick: function () { go('rep'); } }, [h('b', { text: 'Report' }), h('span', { text: '4821 Sample Oak Lane is ready to send' })])])
    ]);
    return h('div', { cls: 'ta-pane' }, [
      h('p', { cls: 'ta-eyebrow', text: 'My day · Thursday, Dec 17' }),
      h('h3', { cls: 'ta-h', text: 'Good morning' }),
      h('div', { cls: 'ta-pills' }, [h('span', { text: '3 inspections · first at 10:00 AM' }), h('span', { text: '3 reports to finish' })]),
      h('div', { cls: 'ta-grid2' }, [up, h('div', null, [need, list])])
    ]);
  }

  function scrCal() {
    var grid = h('div', { cls: 'ta-cal' });
    'SMTWTFS'.split('').forEach(function (d) { grid.appendChild(h('div', { cls: 'wd', text: d })); });
    [29, 30].forEach(function (d) { grid.appendChild(h('button', { cls: 'mute', type: 'button', tabindex: '-1', 'aria-hidden': 'true' }, [String(d)])); });
    for (var d = 1; d <= 31; d++) (function (d) {
      var b = h('button', { type: 'button', 'aria-pressed': String(state.day === d), 'aria-label': 'December ' + d + (D.busy[d] ? ', ' + D.busy[d] + ' inspection' + (D.busy[d] > 1 ? 's' : '') : ''), onclick: function () { state.day = d; render(); } }, [String(d)]);
      if (D.busy[d]) b.appendChild(h('i'));
      grid.appendChild(b);
    })(d);
    var n = D.busy[state.day] || 0;
    var list = h('div', { cls: 'ta-card' }, [h('h4', { text: 'December ' + state.day + (n ? ' · ' + n + ' inspection' + (n > 1 ? 's' : '') : ' · nothing booked') })]);
    D.day.slice(0, n).forEach(function (x) { list.appendChild(h('div', { cls: 'ta-row' }, [h('b', { text: x.t }), h('span', { text: x.a + ' · Booked' })])); });
    if (!n) list.appendChild(h('p', { text: 'Open all day. Mia and your booking page can fill it.' }));
    list.appendChild(h('p', { text: 'Also on your iPhone calendar: changes and cancellations update by themselves.' }));
    return h('div', { cls: 'ta-pane' }, [
      h('p', { cls: 'ta-eyebrow', text: 'Calendar' }), h('h3', { cls: 'ta-h', text: 'December 2026' }),
      h('div', { cls: 'ta-grid2' }, [h('div', { cls: 'ta-card' }, [grid]), list])
    ]);
  }

  var SPEX = [
    { you: 'Three cracked tiles on the rear slope. Call it a recommendation.' },
    { spex: 'Got it. Filed under Roof covering, needs your OK.' }
  ];
  function scrInsp() {
    var mic = h('div', { cls: 'ta-mic' + (state.spex === 1 ? ' live' : '') }, [
      h('button', { type: 'button', 'aria-label': 'Hear Spex file a finding', onclick: runSpex }, [icon(I.mic)]),
      h('p', { text: state.spex === 0 ? 'Tap the mic to watch Spex file a finding from one sentence.' : state.spex === 1 ? 'You: \u201c' + SPEX[0].you + '\u201d' : 'Spex: \u201c' + SPEX[1].spex + '\u201d' }),
      h('span', { cls: 'ta-wave', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i'), h('i'), h('i')])
    ]);
    var kids = [
      h('p', { cls: 'ta-eyebrow', text: '907 Coral Way · Roof' }), h('h3', { cls: 'ta-h', text: 'Roof covering' }),
      h('div', { cls: 'ta-item' }, [h('span', { text: 'Clay tile' }), h('span', { text: 'Approximate age: 18 years' }), h('span', { text: 'Drone' })]),
      mic
    ];
    if (state.spex === 2 && !state.spexDone) {
      kids.push(h('div', { cls: 'ta-card ta-find ta-new' }, [
        h('span', { cls: 'ta-from', text: 'From Spex · needs your OK' }),
        h('h4', { text: 'Cracked roof tiles' }), h('span', { cls: 'ta-sev', text: 'Recommendation' }),
        h('p', { text: 'Three cracked tiles on the rear slope. Recommend repair by a licensed roofer.' }),
        h('img', { cls: 'ta-thumb', src: PH + 'roof.jpg', alt: 'Roof tiles on the rear slope', loading: 'lazy' }),
        h('div', { cls: 'ta-acts' }, [
          h('button', { cls: 'ta-btn', type: 'button', onclick: function () { state.spexDone = 'ok'; render(); toast('Confirmed. It\u2019s in the report.'); } }, ['Confirm']),
          h('button', { cls: 'ta-btn link', type: 'button', onclick: function () { toast('In the app you change the words, the severity or the photo, then confirm.'); } }, ['Edit']),
          h('button', { cls: 'ta-btn red', type: 'button', onclick: function () { state.spexDone = 'no'; render(); toast('Removed. Nothing goes in the report without your OK.'); } }, ['Remove'])
        ])
      ]));
    }
    kids.push(h('div', { cls: 'ta-card ta-find' }, [h('h4', { text: 'Covering near the end of its life' }), h('span', { cls: 'ta-sev', text: 'Recommendation' }), h('p', { text: 'Heavy wear across the field tiles. Budget for replacement.' })]));
    if (state.spexDone === 'ok') kids.push(h('div', { cls: 'ta-card ta-find ta-new' }, [h('h4', { text: 'Cracked roof tiles' }), h('span', { cls: 'ta-sev', text: 'Recommendation · confirmed' }), h('p', { text: 'Three cracked tiles on the rear slope.' })]));
    kids.push(h('div', { cls: 'ta-card ta-find mn' }, [h('h4', { text: 'Debris in the valleys' }), h('span', { cls: 'ta-sev mn', text: 'Maintenance' }), h('p', { text: 'Leaves collected in two valleys. Clear them to keep water moving.' })]));
    return h('div', { cls: 'ta-pane' }, kids);
  }
  /* On a computer, Gablewalk's web dashboard lists the inspections; Spex itself runs in the iPhone and iPad app. */
  function scrList() {
    var rows = [
      { a: '907 Coral Way', s: 'In progress · Spex filed 2 findings from the iPhone app', go: null },
      { a: '4821 Sample Oak Lane', s: 'Report ready · open it the way your client sees it', go: 'rep' },
      { a: '285 Aragon Ave', s: 'Booked · today at 2:00 PM', go: 'cal' },
      { a: '61 Sunrise Ct', s: 'Booked · today at 4:30 PM', go: 'cal' }
    ];
    return h('div', { cls: 'ta-pane' }, [
      h('p', { cls: 'ta-eyebrow', text: 'Your inspections' }), h('h3', { cls: 'ta-h', text: 'Inspections' }),
      h('div', { cls: 'ta-card' }, rows.map(function (r) {
        return h('div', { cls: 'ta-row' }, [h('button', { type: 'button', onclick: function () { if (r.go) go(r.go); else toast('Spex works in the iPhone and iPad app. Switch to iPhone above to watch it file a finding.'); } }, [h('b', { text: r.a }), h('span', { text: r.s })])]);
      }))
    ]);
  }
  function runSpex() {
    if (state.spex === 1) return;
    state.spex = 1; state.spexDone = false; render();
    setTimeout(function () { state.spex = 2; if (state.tab === 'insp') render(); }, still ? 200 : 2200);
  }

  function scrMsg() {
    if (state.call) {
      var c = D.calls.filter(function (x) { return x.id === state.call; })[0];
      var kv = h('dl', { cls: 'ta-kv' }, []);
      [['Wants', c.wants], ['Property', c.prop], ['When', c.booked], ['Price', c.quote], ['Call back', c.back]].forEach(function (r) {
        if (r[1]) { kv.appendChild(h('dt', { text: r[0] })); kv.appendChild(h('dd', { text: r[1] })); }
      });
      return h('div', { cls: 'ta-pane' }, [
        h('button', { cls: 'ta-btn link', type: 'button', onclick: function () { state.call = null; render(); } }, ['\u2039 Messages']),
        h('div', { cls: 'ta-card' }, [h('h4', { text: c.name }), h('p', { text: c.when }), kv, h('div', { cls: 'ta-quote', text: c.note })]),
        h('div', { cls: 'ta-acts' }, c.id === 'rk' ? [
          h('button', { cls: 'ta-btn light', type: 'button', onclick: function () { toast('In the app this calls Rachel back from your phone.'); } }, ['Call back']),
          h('button', { cls: 'ta-btn light', type: 'button', onclick: function () { toast('In the app this opens a text to Rachel.'); } }, ['Text back']),
          h('button', { cls: 'ta-btn', type: 'button', onclick: function () { go('insp'); } }, ['Start an inspection'])
        ] : [h('button', { cls: 'ta-btn light', type: 'button', onclick: function () { toast('Spex Business sent this while you were inspecting. You get a copy of every reply.'); } }, ['See the email'])])
      ]);
    }
    return h('div', { cls: 'ta-pane' }, [
      h('p', { cls: 'ta-eyebrow', text: 'New messages · 2' }), h('h3', { cls: 'ta-h', text: 'Messages' }),
      h('div', { cls: 'ta-card' }, D.calls.map(function (c) {
        return h('div', { cls: 'ta-row' }, [h('button', { type: 'button', onclick: function () { state.call = c.id; render(); } }, [
          h('span', { cls: 'ta-av' + (c.id === 'je' ? ' b' : ''), text: c.name.split(' ').map(function (w) { return w[0]; }).join('') }),
          h('span', null, [h('strong', { text: c.name }), document.createElement('br'), h('small', { text: c.via + ' · ' + c.when.split(' · ')[0] })])
        ])]);
      })),
      h('p', { cls: 'ta-note', text: 'Mia answers your phone. Spex Business answers new clients by email with your open times, your price and your booking link.' })
    ]);
  }

  var CAT = { SH: ['sh', 'Safety hazard'], MD: ['md', 'Recommendation'], MN: ['mn', 'Maintenance'], NT: ['nt', 'Information'] };
  function scrRep() {
    var r = state.report;
    if (!r) {
      loadReport();
      return h('div', { cls: 'ta-pane' }, [h('div', { cls: 'ta-rep-in' }, [h('p', { text: 'Opening the sample report\u2026' })])]);
    }
    var rep = r.report, files = r.files || {};
    function img(id) { var f = files[id]; return f ? f.thumb || f.url : ''; }
    var cover = h('div', { cls: 'ta-cover' }, [h('div', null, [h('small', { text: 'HOME INSPECTION REPORT · SAMPLE' }), h('strong', { text: rep.cover.address }), h('span', { text: rep.cover.locality + ' · ' + rep.cover.inspected_day })])]);
    var src = img(rep.cover.photo); if (src) cover.style.backgroundImage = 'url("' + src.replace(/"/g, '') + '")';
    var counts = h('div', { cls: 'ta-counts' }, ['SH', 'MD', 'MN', 'NT'].filter(function (k) { return rep.counts[k]; }).map(function (k) {
      return h('span', { cls: CAT[k][0], text: rep.counts[k] + ' ' + CAT[k][1].toLowerCase() + (rep.counts[k] > 1 && (k === 'SH' || k === 'MD') ? 's' : '') });
    }));
    var body = [h('p', { cls: 'ta-gl', text: 'At a glance · every finding, the most urgent first' }), counts];
    var all = [];
    rep.sections.forEach(function (s) { s.items.forEach(function (it) { it.findings.forEach(function (f) { all.push(f); }); }); });
    var order = { SH: 0, MD: 1, MN: 2, NT: 3 };
    all.sort(function (a, b) { return order[a.category] - order[b.category]; });
    all.forEach(function (f) {
      var ph = f.photos && f.photos[0] ? img(f.photos[0].file) : '';
      var row = h('button', { cls: 'ta-fr', type: 'button', 'aria-expanded': String(state.open === f.id), onclick: function () { state.open = state.open === f.id ? null : f.id; render(); } }, [
        ph ? h('img', { src: ph, alt: '', loading: 'lazy' }) : null,
        h('span', null, [h('strong', { text: f.number + ' ' + f.title }), h('small', { cls: 'ta-sev ' + CAT[f.category][0], text: CAT[f.category][1] + ' · ' + f.crumb })])
      ]);
      body.push(row);
      if (state.open === f.id) {
        var det = h('div', { cls: 'ta-det' }, []);
        [['OBSERVED', f.observed], ['WHY IT MATTERS', f.implication], ['WHAT TO DO', f.recommendation], ['WHO TO CALL', f.trade]].forEach(function (p) {
          if (p[1]) { det.appendChild(h('h5', { text: p[0] })); det.appendChild(h('p', { text: p[1] })); }
        });
        if (ph) det.appendChild(h('img', { src: (files[f.photos[0].file] || {}).url || ph, alt: f.photos[0].caption || '', loading: 'lazy' }));
        body.push(det);
      }
    });
    body.push(h('p', { cls: 'ta-note', text: rep.standards }));
    return h('div', { cls: 'ta-pane' }, [cover, h('div', { cls: 'ta-rep-in' }, body),
      h('div', { cls: 'ta-pdf' }, [h('button', { cls: 'ta-btn', type: 'button', onclick: function () { toast('Your client gets the PDF with one tap. This sample stays on the page.'); } }, ['Download the PDF'])])]);
  }
  var loading = false;
  function loadReport() {
    if (loading) return; loading = true;
    fetch('/sample-public/report.json', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.report) throw new Error('no report');
      var t = JSON.stringify(j).split('{{company}}').join(D.company).split('{{inspector}}').join('Sample inspector');
      state.report = JSON.parse(t); if (state.tab === 'rep') render();
    }).catch(function () { loading = false; toast('The sample report didn\u2019t open. Try again in a moment.'); });
  }

  /* ---------- device and shell ---------- */
  function shell() {
    var dev = state.dev, web = dev === 'mac';
    var screens = { today: scrToday, cal: scrCal, insp: web ? scrList : scrInsp, msg: scrMsg, rep: scrRep };
    var main = h('div', { cls: 'ta-main' + (state.tab === 'rep' ? ' ta-rep' : ''), role: 'region', 'aria-label': 'Demo screen' }, [screens[state.tab]()]);
    var navBtn = function (t) {
      var b = h('button', { type: 'button', 'aria-current': state.tab === t.id ? 'page' : null, onclick: function () { go(t.id); } }, [icon(I[t.ic]), web || dev === 'pad' ? (web ? t.web : t.label) : t.label]);
      if (t.id === 'insp' && state.spex !== 2 && !state.spexDone && dev === 'phone') b.appendChild(h('span', { cls: 'ta-dot', text: '1' }));
      return b;
    };
    var app = h('div', { cls: 'ta-app' });
    if (web) app.appendChild(h('div', { cls: 'ta-chrome', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i'), h('span', { cls: 'ta-url', text: URLS[state.tab] })]));
    else app.appendChild(h('div', { cls: 'ta-status', 'aria-hidden': 'true' }, [h('span', { text: '9:41' }), h('span', { text: '100%' })]));
    var body = h('div', { cls: 'ta-body' });
    if (dev !== 'phone') body.appendChild(h('nav', { cls: 'ta-side', 'aria-label': 'Demo app sections' }, [h('div', { cls: 'ta-brand', 'aria-hidden': 'true' }, [h('b'), 'GABLEWALK'])].concat(TABS.map(navBtn))));
    body.appendChild(main);
    app.appendChild(body);
    if (dev === 'phone') app.appendChild(h('nav', { cls: 'ta-tabs', 'aria-label': 'Demo app tabs' }, TABS.map(navBtn)));
    els.toast = h('div', { cls: 'ta-toast', role: 'status', 'aria-live': 'polite' });
    var scr = h('div', { cls: 'ta-scr' }, [app, els.toast, h('div', { cls: 'ta-gloss', 'aria-hidden': 'true' })]);
    if (dev === 'phone') return h('div', { cls: 'ta-dev ta-phone' }, [h('div', { cls: 'ta-island', 'aria-hidden': 'true' }), scr]);
    if (dev === 'pad') return h('div', { cls: 'ta-dev ta-pad' }, [scr]);
    return h('div', { cls: 'ta-dev ta-mac' }, [h('div', { cls: 'ta-lid' }, [scr]), h('div', { cls: 'ta-base', 'aria-hidden': 'true' })]);
  }

  var fit, tilt, keepScroll = 0, swapped = false;
  function render() {
    var old = mount.querySelector('.ta-main');
    keepScroll = old && !swapped ? old.scrollTop : 0;
    var dev = shell();
    tilt.replaceChildren(dev);
    if (swapped && !still) { dev.classList.add('ta-swap'); }
    swapped = false;
    var m = dev.querySelector('.ta-main'); if (m && keepScroll && state.open) m.scrollTop = keepScroll;
    size();
  }
  function size() {
    var dev = tilt.firstChild; if (!dev) return;
    var avail = mount.clientWidth - 8;
    var w = dev.offsetWidth + (state.dev === 'mac' ? 88 : 0), hgt = dev.offsetHeight + 40;
    var s = Math.min(1, avail / w);
    fit.style.transform = 'scale(' + s + ')';
    fit.style.height = (hgt * s) + 'px';
    mount.style.height = (hgt * s + 34) + 'px';
  }

  function build() {
    root.classList.add('on');
    var seg = h('div', { cls: 'ta-seg', role: 'group', 'aria-label': 'Pick a device' });
    [['phone', 'iPhone', I.phone], ['pad', 'iPad', I.pad], ['mac', 'Computer', I.mac]].forEach(function (d) {
      seg.appendChild(h('button', { type: 'button', 'aria-pressed': String(state.dev === d[0]), onclick: function () {
        if (state.dev === d[0]) return; state.dev = d[0]; swapped = true;
        Array.prototype.forEach.call(seg.children, function (b) { b.setAttribute('aria-pressed', String(b === this)); }, this);
        render();
      } }, [icon(d[2]), d[1]]));
    });
    root.querySelector('.ta-pick').appendChild(seg);
    tilt = h('div', { cls: 'ta-tilt' });
    var float = h('div', { cls: 'ta-float' }, [tilt, h('div', { cls: 'ta-shadow', 'aria-hidden': 'true' })]);
    fit = h('div', { cls: 'ta-fit' }, [float]);
    mount.appendChild(h('span', { cls: 'ta-hint', 'aria-hidden': 'true', text: 'Tap anything' }));
    mount.appendChild(fit);
    render();
    window.addEventListener('resize', size);
    mount.addEventListener('pointerdown', function () { var hn = mount.querySelector('.ta-hint'); if (hn) hn.remove(); }, { once: true });
    if (fine && !still) {
      mount.addEventListener('pointermove', function (e) {
        // Hold still while the pointer is on the screen, so taps land where they're aimed.
        if (e.target.closest && e.target.closest('.ta-scr')) { if (!tilt.classList.contains('hold')) { tilt.classList.remove('live'); tilt.classList.add('hold'); tilt.style.removeProperty('--ry'); tilt.style.removeProperty('--rx'); } return; }
        tilt.classList.remove('hold');
        var r = mount.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        tilt.classList.add('live');
        tilt.style.setProperty('--ry', (x * 14).toFixed(2) + 'deg');
        tilt.style.setProperty('--rx', (-y * 10).toFixed(2) + 'deg');
        var g = tilt.querySelector('.ta-gloss'); if (g) g.style.setProperty('--gx', (50 - x * 80).toFixed(1) + '%');
      });
      mount.addEventListener('pointerleave', function () { tilt.classList.remove('live', 'hold'); tilt.style.removeProperty('--ry'); tilt.style.removeProperty('--rx'); });
    }
  }

  // When the reader is already below the demo (a jump link, a page opened at an anchor), building it makes the
  // section taller above them; move the page by the same amount so what they jumped to stays where it is.
  function buildKeep() {
    var r = root.getBoundingClientRect(), above = r.top < 0 && r.bottom <= window.innerHeight, before = r.height;
    build();
    if (above) window.scrollBy({ top: root.getBoundingClientRect().height - before, behavior: 'instant' });
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) { if (en.some(function (e) { return e.isIntersecting; })) { io.disconnect(); buildKeep(); } }, { rootMargin: '400px 0px' });
    io.observe(root);
  } else build();
})();

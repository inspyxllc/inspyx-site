/* Spex Business on the iPad: the app's Calendar and "What Spex sent", rebuilt from the app (tablet captures,
   calendar_tab.dart, spex_answers_screen.dart, the reply words in the spex-business function). */
(function () {
  'use strict';

  var JOBS = [
    { id: 'jordan', day: 21, title: 'Tomorrow', time: '9:00 AM', ad: '53 Mangrove Point Drive', city: 'Hollywood, FL 33019', who: 'Jordan Reyes · Residential Inspection' },
    { id: 'dana', day: 22, title: 'Fri, Jan 22', time: '2:00 PM', ad: '412 Palm Ave', city: 'Hollywood, FL 33019', who: 'Dana Whitfield · Residential Inspection' },
    { id: 'marcus', day: 25, title: 'Mon, Jan 25', time: '10:00 AM', ad: '2406 Heron Glade Court', city: 'Coral Springs, FL 33071', who: 'Marcus Ellison · Pre-listing Inspection' }
  ];
  var LINK = 'https://gablewalk.com/book/coastal-home';

  /* the app's three states, its words and its colours (calendar_tab.dart, CalendarJobState and _light) */
  var STATES = { booked: 'Booked', started: 'In progress', toFinish: 'Report not made', done: 'Report made' };
  /* the rest of a one-person firm's January: sample names and addresses. `always`: there from the first frame */
  function past(day, state, time, ad, city, zip, who, kind) {
    JOBS.push({ id: 'd' + day, day: day, state: state, always: true, time: time, ad: ad, city: city + ', FL ' + zip, who: who + ' · ' + (kind || 'Residential Inspection') });
  }
  past(5, 'done', '9:00 AM', '118 Coral Reed Way', 'Hollywood', '33019', 'Alana Brooks');
  past(7, 'done', '1:00 PM', '27 Tamarind Court', 'Dania Beach', '33004', 'Victor Hale', 'Four-Point Inspection');
  past(8, 'done', '10:00 AM', '640 Sable Palm Drive', 'Hollywood', '33021', 'Nina Castell');
  past(11, 'done', '9:00 AM', '35 Heron Bay Terrace', 'Coral Springs', '33076', 'Owen Pratt');
  past(13, 'done', '2:00 PM', '902 Mahogany Lane', 'Hallandale Beach', '33009', 'Grace Lin', 'Wind Mitigation Inspection');
  past(14, 'done', '9:00 AM', '74 Pelican Cove Road', 'Hollywood', '33019', 'Marco Diaz');
  past(15, 'done', '1:00 PM', '218 Buttonwood Street', 'Davie', '33314', 'Tess Moreland');
  past(18, 'toFinish', '10:00 AM', '56 Silver Thatch Way', 'Hollywood', '33020', 'Leo Barrett');
  past(19, 'toFinish', '9:00 AM', '431 Lignum Vitae Drive', 'Cooper City', '33328', 'Hannah Osei');
  past(20, 'started', '9:00 AM', '118 Seabreeze Lane', 'Fort Lauderdale', '33301', 'Elena Brooks');
  past(28, 'booked', '9:00 AM', '12 Frangipani Court', 'Hollywood', '33019', 'Ben Alvarez');
  function jobsOn(day, booked) { return JOBS.filter(function (j) { return j.day === day && (j.always || booked.indexOf(j.id) >= 0); }); }

  function svg(d, fill) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path ' + (fill ? '' : 'fill="currentColor" ') + 'd="' + d + '"/></svg>'; }
  var I = {
    home: svg('M12 5.7 17 10.2V18h-2v-6H9v6H7v-7.8L12 5.7M12 3 2 12h3v8h6v-6h2v6h6v-8h3L12 3z'),
    cal: svg('M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zM7 12h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2zm-8 4h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z'),
    people: svg('M16.7 13.1C18.1 14 19 15.3 19 17v3h4v-3c0-2.2-3.6-3.5-6.3-3.9zM9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0-6c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2zm0 7c-2.7 0-8 1.3-8 4v3h16v-3c0-2.700-5.300-4-8-4zm6 5H3v-1c.2-.7 3.3-2 6-2s5.800 1.300 6 2v1zm0-6a4 4 0 0 0 0-8c-.5 0-.9.1-1.3.2a6 6 0 0 1 0 7.500c.4.2.8.3 1.3.3z'),
    more: svg('M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z'),
    left: svg('M15.4 7.4 14 6l-6 6 6 6 1.4-1.4-4.6-4.6z'),
    right: svg('M10 6 8.6 7.4l4.6 4.6-4.6 4.6L10 18l6-6z'),
    check: svg('M16.5 3h-1V1.5h-1.8V3H10.3V1.5H8.5V3h-1C6 3 5 4 5 5.3v13.4C5 20 6 21 7.5 21h9c1.5 0 2.5-1 2.5-2.3V5.3C19 4 18 3 16.500 3zm.7 15.500c0 .4-.3.7-.7.7h-9c-.4 0-.7-.3-.7-.7V9h10.4v9.500zM10.6 17l-2.8-2.8 1.2-1.2 1.6 1.6 4-4 1.2 1.2z'),
    refresh: svg('M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z'),
    mail: '<svg viewBox="0 0 46 46" aria-hidden="true"><rect width="46" height="46" fill="#1d8bf5"/><path fill="#fff" d="M9 14h28v18H9z"/><path fill="none" stroke="#1d8bf5" stroke-width="2" d="m9 15 14 11 14-11"/></svg>',
    wifi: svg('M12 4C7.3 4 3.1 5.8 0 8.8L12 21 24 8.800C20.900 5.800 16.700 4 12 4z'),
    batt: '<svg viewBox="0 0 27 13" aria-hidden="true"><rect x=".5" y=".5" width="23" height="12" rx="3.500" fill="none" stroke="currentColor" opacity=".5"/><rect x="2" y="2" width="20" height="9" rx="2" fill="currentColor"/><rect x="25" y="4" width="2" height="5" rx="1" fill="currentColor" opacity=".5"/></svg>'
  };

  var api, cal, sent;
  var el = {};
  var shownDay = 21, filmPicks = false;
  var state = { day: 21, booked: ['jordan'], view: 'cal', replies: [], open: {} };

  /* ---------- the Calendar tab ---------- */
  function status(extra) { return '<div class="status"><span class="clock">9:41 <i>AM&ensp;Wed Jan 20</i></span><span class="right">' + (extra || '') + I.wifi + I.batt + '</span></div>'; }
  function calHTML() {
    var days = [27, 28, 29, 30, 31], i; for (i = 1; i <= 31; i++) days.push(i); for (i = 1; i <= 6; i++) days.push(i);
    var cells = days.map(function (n, k) {
      var out = k < 5 || k > 35;
      return '<button type="button" class="day' + (out ? ' out' : '') + (!out && n === 20 ? ' today' : '') + '"' + (out ? ' disabled' : ' data-day="' + n + '" aria-label="January ' + n + '"') + '><b><em></em><span>' + n + '</span></b><span class="dots"></span></button>';
    }).join('');
    function tab(icon, label, on, extra) { return '<button type="button" class="tab' + (on ? ' on' : '') + '" ' + (extra || 'tabindex="-1"') + '>' + icon + '<small>' + label + '</small></button>'; }
    return '<div class="band">' + status() +
      '<div class="tools"><span class="seg"><span class="on">Month</span><span>Week</span></span><span class="sp"></span><button type="button" class="today-btn" data-today>Today</button><span class="ic">' + I.check + '</span></div>' +
      '<div class="month"><h3>January 2027</h3><span class="ic">' + I.left + '</span><span class="ic">' + I.right + '</span></div>' +
      '<div class="dows">' + 'SMTWTFS'.split('').map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
      '<div class="grid">' + cells + '</div>' +
      '<ul class="key" aria-label="What the dots mean">' + ['booked', 'toFinish', 'done'].map(function (k) { return '<li class="' + k + '" data-state="' + k + '"><i aria-hidden="true"></i>' + STATES[k] + '</li>'; }).join('') + '</ul></div>' +
      '<div class="list"><div class="lhead"><div><h4 data-title></h4><p data-count></p></div><span class="new">+ New</span></div>' +
      '<div class="jobs" data-jobs>' + JOBS.map(function (j) {
        return '<div class="job ' + (j.state || 'booked') + '" data-job="' + j.id + '"><div class="when"><b>' + j.time + '</b><span>3 h</span></div><div class="jc"><span class="ad">' + j.ad + '</span><span class="city">' + j.city + '</span><span class="who">' + j.who + '</span><span class="pill">' + STATES[j.state || 'booked'] + '</span>' + I.right + '</div></div>';
      }).join('') + '</div></div>' +
      '<nav class="tabs">' + tab(I.home, 'Inspections') + tab(I.cal, 'Calendar', true) + '<button type="button" class="tab s" data-spex aria-label="Spex: what Spex sent"><img src="assets/spex-tab.png" alt=""></button>' + tab(I.people, 'People') + tab(I.more, 'More') + '</nav>';
  }

  /* ---------- "Spex answers new clients", at "What Spex sent" ---------- */
  function body(r) {
    return [
      '<p>Hi ' + r.first + ',</p>',
      '<p class="gap">Thank you for reaching out to Coastal Home Inspections. We would be glad to help with your ' + r.kind + ', and our pricing and availability are listed below.</p>',
      '<p class="gap"><span data-k="times-head">Open times for ' + r.service + ':</span></p>',
      '<p class="times" data-k="times">' + r.times.map(function (x) { return '<span>&ensp;- <b data-h="' + (r.times[0] === x ? 'time' : '') + '">' + x + ' EST</b></span>'; }).join('') + '</p>',
      '<p><span data-k="price">Price: <b data-h="price">' + r.price + '</b></span></p>',
      '<p class="link"><span data-k="link">Book here: <u data-h="link">' + LINK.replace('gablewalk.com/', 'gablewalk.com/<br class="pb">') + '</u></span></p>',
      '<p class="gap">Reply to this email to reach Moises Avila directly.</p>',
      '<p class="gap">Coastal Home Inspections · You’re getting this one reply because you ' + r.footer + '</p>'
    ].join('');
  }
  var REPLIES = {
    marcus: { subject: 'Re: Question from the booking page', meta: 'Jan 20, 11:12 AM · Reply to marcus.ellison@example.com', first: 'Marcus', kind: 'pre-listing inspection', service: 'Pre-listing Inspection', times: ['Mon Jan 25, 10:00 AM', 'Tue Jan 26, 1:00 PM', 'Wed Jan 27, 9:00 AM'], price: '$375', footer: 'asked a question on Coastal Home Inspections’s booking page.' },
    dana: { subject: 'Re: Inspection at 412 Palm Ave', meta: 'Jan 20, 9:41 AM · Reply to dana.whitfield@example.com', first: 'Dana', kind: 'residential inspection', service: 'Residential Inspection', times: ['Fri Jan 22, 2:00 PM', 'Mon Jan 25, 10:00 AM', 'Tue Jan 26, 1:00 PM'], price: '$425', footer: 'wrote to Coastal Home Inspections.' },
    priya: { subject: 'Re: Do you do condos?', meta: 'Jan 18, 4:05 PM · Reply to priya.nair@example.com', first: 'Priya', kind: 'residential inspection', service: 'Residential Inspection', times: ['Tue Jan 19, 9:00 AM', 'Wed Jan 20, 1:00 PM', 'Thu Jan 21, 1:00 PM'], price: '$350', footer: 'wrote to Coastal Home Inspections.' },
    sam: { subject: 'Re: Question from the booking page', meta: 'Jan 15, 10:20 AM · Reply to sam.ortiz@example.com', first: 'Sam', kind: 'residential inspection', service: 'Residential Inspection', times: ['Mon Jan 18, 9:00 AM', 'Tue Jan 19, 1:00 PM', 'Wed Jan 20, 9:00 AM'], price: '$400', footer: 'asked a question on Coastal Home Inspections’s booking page.' }
  };
  function sentHTML() {
    return status() + '<div class="abar"><button type="button" class="ic" data-back aria-label="Back to the calendar">' + I.left + '</button><h3>Spex answers new clients</h3><span class="ic">' + I.refresh + '</span></div>' +
      '<div class="scroll"><div class="inner" data-inner><div class="peek"></div><h4 class="sh">WHAT SPEX SENT</h4><p class="counts" data-counts></p>' +
      Object.keys(REPLIES).map(function (id) {
        var r = REPLIES[id];
        return '<div class="slot" data-slot="' + id + '"><article class="row"><i class="hl" aria-hidden="true"></i><div class="sub"><span>' + r.subject + '</span><em class="st" data-st>Delivered</em></div><p class="meta">' + r.meta + '</p>' +
          '<div class="body">' + body(r) + '</div><button type="button" class="more" data-more="' + id + '">Show more</button><p class="quoted"><span data-k="quoted">Price quoted: <b data-h="price">' + r.price + '</b></span></p></article></div>';
      }).join('') + '</div></div>';
  }

  /* ---------- painters ---------- */
  function paintCal(o) {   /* o = {day, booked, dot: {day, glow}, slide, glow, lit: the key's word 0..1, picked} */
    api.$$('[data-day]', cal).forEach(function (b) {
      var n = +b.dataset.day, on = jobsOn(n, o.booked), dots = api.$('.dots', b), want = on.map(function (j) { return j.state || 'booked'; }).join(' ');
      if (dots.dataset.has !== want) { dots.dataset.has = want; dots.innerHTML = on.map(function (j) { return '<i class="' + (j.state || 'booked') + '"></i>'; }).join(''); }
      b.classList.toggle('has', !!on.length); b.classList.toggle('sel', n === o.day);
      b.setAttribute('aria-pressed', n === o.day ? 'true' : 'false');
      b.setAttribute('aria-label', 'January ' + n + (n === 20 ? ', today' : '') + ', ' + (on.length ? on.map(function (j) { return STATES[j.state || 'booked']; }).join(', ') : 'nothing booked'));
      var g = o.dot && o.dot.day === n ? o.dot.glow : 0;
      api.$('em', b).style.opacity = g.toFixed(3);
    });
    var job = jobsOn(o.day, o.booked)[0];
    api.$$('.key li', cal).forEach(function (li) {
      var lit = job && (job.state === 'started' ? 'booked' : job.state || 'booked') === li.dataset.state ? (o.lit || 0) : 0;
      li.style.setProperty('--lit', lit.toFixed(3));
      li.classList.toggle('lit', lit > 0.5);
    });
    cal.classList.toggle('picked', !!o.picked);
    var d = new Date(2027, 0, o.day), name = o.day === 21 ? 'Tomorrow' : o.day === 20 ? 'Today' : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ', Jan ' + o.day;
    el.title.textContent = name;
    el.count.textContent = job ? '1 inspection' : 'Nothing booked.';
    api.$('[data-today]', cal).style.visibility = o.day === 20 ? 'hidden' : 'visible';
    shownDay = o.day;
    JOBS.forEach(function (j) {
      var row = api.$('[data-job="' + j.id + '"]', cal), on = job === j, p = o.slide == null ? 1 : o.slide;
      row.style.display = on ? '' : 'none';
      row.style.opacity = on ? Math.min(1, p * 1.6) : 1;
      row.style.transform = on && p < 1 ? 'translateX(' + ((1 - p) * 70).toFixed(1) + 'px)' : 'none';
      row.style.setProperty('--glow', on && o.glow ? o.glow.toFixed(3) : 0);
    });
  }
  function slot(id) { return api.$('[data-slot="' + id + '"]', sent); }
  var ST = { queued: 'Sending', sent: 'Sent', delivered: 'Delivered' };
  /* one reply row: {p: arrived 0..1, open, status, lines: how many of its lines are filled, glow} */
  function paintRow(id, o) {
    var s = slot(id), row = s.firstChild, st = api.$('[data-st]', s), ps = api.$$('.body>p', s);
    s.style.display = o.p > 0 ? '' : 'none';
    if (o.p <= 0) return;
    s.style.maxHeight = o.p < 1 ? (row.offsetHeight + 10) * o.p + 'px' : 'none';
    row.style.opacity = Math.min(1, o.p * 1.5);
    row.style.setProperty('--glow', (o.glow || 0).toFixed(3));
    row.classList.toggle('open', !!o.open);
    api.$('.more', s).textContent = o.open ? 'Show less' : 'Show more';
    api.$('.more', s).setAttribute('aria-expanded', o.open ? 'true' : 'false');
    ps.forEach(function (p, i) {
      var q = o.lines == null ? 1 : api.clamp(o.lines - i, 0, 1);
      p.style.opacity = q; p.style.transform = q < 1 ? 'translateY(' + ((1 - q) * 6).toFixed(1) + 'px)' : 'none';
    });
    api.$('.hl', s).style.opacity = 0;
    st.textContent = ST[o.status || 'delivered']; st.className = 'st ' + (o.status || 'delivered');
    st.style.setProperty('--tick', o.tick == null ? 1 : o.tick);
  }
  function counts(today, week) { el.counts.textContent = 'Spex answered ' + today + ' today, ' + week + ' in the last 7 days'; }
  function scrollTo(px) { el.inner.style.marginTop = -Math.round(px) + 'px'; }
  /* keep what is being read inside the glass (short screens scroll) */
  function need(target) {
    scrollTo(0);
    var view = el.inner.parentNode, over = Ed.boxIn(target, el.inner).y + target.offsetHeight + 14 - view.offsetHeight;
    /* a scroll goes at least to the top of the reply, so no heading is left cut in half */
    return over > 0 ? Math.max(over, Ed.boxIn(slot('dana'), el.inner).y - 4) : 0;
  }
  var Ed = window.Edit;

  /* ---------- the film ---------- */
  var T = {
    note: 1.1, zoom: 1.4, mark: 1.75, cut: 2.95, row: 3.0, fill: 3.05, times: 3.75, hl: 4.1, price: 5.05, link: 6.0, back: 7.0, sent: 7.1, delivered: 7.5,
    cal: 8.05, book: 8.15, near: 8.65, out: 9.95, note2: 10.35, cut2: 11.35, row2: 11.4, near2: 11.65, hl2: 11.8, cal2: 12.6, book2: 12.7, near3: 13.2, yellow: 13.8, green: 14.8, blue: 15.8, out3: 16.65, end: 17.2
  };
  /* the pale blue mark behind the exact words being talked about; it travels between them */
  function mark(id, stops, shown) {
    var s = slot(id), row = s.firstChild, hl = api.$('.hl', s), r = null;
    stops.forEach(function (st) {
      var b = Ed.boxIn(st[0], row);
      if (!r) r = b; else ['x', 'y', 'w', 'h'].forEach(function (k) { r[k] = api.lerp(r[k], b[k], st[1]); });
    });
    hl.style.opacity = Math.min(1, shown * 2).toFixed(3);
    hl.style.transform = 'translate(' + (r.x - 4).toFixed(1) + 'px,' + (r.y - 1).toFixed(1) + 'px)';
    hl.style.width = ((r.w + 8) * shown).toFixed(1) + 'px';
    hl.style.height = (r.h + 2) + 'px';
  }
  function words(id, k) { return slot(id).querySelector('[data-h="' + k + '"]'); }
  var NOTE = {
    dana: { app: 'MAIL · now', title: 'Dana Whitfield', text: 'Can you inspect 412 Palm Ave on <mark><i></i><u>Friday afternoon</u></mark>?' },
    marcus: { app: 'MAIL · now', title: 'Marcus Ellison · booking page', text: 'I need a pre-listing inspection early next week.' }
  };

  function render(t) {
    var view = t < T.cut ? 'cal' : t < T.cal ? 'sent' : t < T.cut2 ? 'cal' : t < T.cal2 ? 'sent' : 'cal';
    api.show(view);
    var n = t < T.note2 ? NOTE.dana : NOTE.marcus; n.icon = I.mail;
    var down = t < T.note2 ? api.tw(t, T.note, 0.36, api.E.inOut) * (t < T.cut ? 1 : 0) : api.tw(t, T.note2, 0.36, api.E.inOut) * (t < T.cut2 ? 1 : 0);
    var b = api.banner(down, n);
    var mk = b.querySelector('mark i'); if (mk) mk.style.transform = 'scaleX(' + api.tw(t, T.mark, 0.4, api.E.inOut).toFixed(3) + ')';
    api.tap(b.querySelector('.bt'), (t - T.cut + 0.3) / 0.3);
    if (t >= T.cut2 - 0.3 && t < T.cut2) api.tap(b.querySelector('.bt'), (t - T.cut2 + 0.3) / 0.3);

    if (view === 'cal') {
      if (t < T.cut) paintCal({ day: 21, booked: ['jordan'] });
      else if (t < T.cut2) {
        var got = t >= T.book;
        paintCal({ day: 22, booked: got ? ['jordan', 'dana'] : ['jordan'], dot: { day: 22, glow: api.bump(t, T.book, 1.1) }, slide: api.tw(t, T.book + 0.1, 0.45, api.E.inOut), glow: api.bump(t, T.book + 0.45, 0.8) });
      } else if (t >= T.yellow) {
        /* the dots, picked: a yellow day, a green one, and home to the 25th */
        var at = t < T.green ? T.yellow : t < T.blue ? T.green : T.blue, day = at === T.yellow ? 19 : at === T.green ? 15 : 25;
        paintCal({ day: day, booked: ['jordan', 'dana', 'marcus'], dot: { day: day, glow: api.bump(t, at, 0.95) }, slide: api.tw(t, at, 0.3, api.E.inOut), lit: api.tw(t, at, 0.35, api.E.inOut), picked: true });
        var next = t < T.green - 0.25 ? null : t < T.blue - 0.25 ? T.green : T.blue;
        if (next) api.tap(api.$('[data-day="' + (next === T.green ? 15 : 25) + '"]', cal), (t - next + 0.25) / 0.35);
        else api.tap(api.$('[data-day="19"]', cal), (t - T.yellow + 0.25) / 0.35);
      } else {
        var g2 = t >= T.book2;
        paintCal({ day: 25, booked: g2 ? ['jordan', 'dana', 'marcus'] : ['jordan', 'dana'], dot: { day: 25, glow: api.bump(t, T.book2, 1.1) }, slide: api.tw(t, T.book2 + 0.1, 0.45, api.E.inOut), glow: api.bump(t, T.book2 + 0.45, 0.8), lit: api.tw(t, T.near3, 0.4, api.E.inOut), picked: t >= T.near3 });
        if (t > T.yellow - 0.3) api.tap(api.$('[data-day="19"]', cal), (t - T.yellow + 0.25) / 0.35);
      }
      return;
    }
    var second = t >= T.cut2;
    paintRow('priya', { p: 1 }); paintRow('sam', { p: 1 });
    if (!second) {
      var status = t < T.sent ? 'queued' : t < T.delivered ? 'sent' : 'delivered';
      counts(t < T.row ? 0 : 1, t < T.row ? 2 : 3);
      paintRow('marcus', { p: 0 });
      paintRow('dana', {
        p: api.tw(t, T.row, 0.4, api.E.inOut), open: true, status: status, tick: api.tw(t, T.delivered, 0.45),
        lines: api.tw(t, T.fill, 0.7) * 7 + (t >= T.fill + 0.7 ? 2 : 0), glow: api.bump(t, T.row, 1.2)
      });
      mark('dana', [[words('dana', 'time'), 0], [words('dana', 'price'), api.tw(t, T.price, 0.4, api.E.inOut)], [words('dana', 'link'), api.tw(t, T.link, 0.4, api.E.inOut)]],
        api.tw(t, T.hl, 0.35, api.E.inOut) * (1 - api.tw(t, T.back, 0.3, api.E.inOut)));
      /* short screens scroll down to what the camera reads next */
      var line = function (k) { return slot('dana').querySelector('[data-k="' + k + '"]'); };
      var a = need(line('times')), p = need(line('price')), l = need(line('link').parentNode);
      var y = a * api.tw(t, T.times, 0.4, api.E.inOut);
      y += (p - a) * api.tw(t, T.price, 0.4, api.E.inOut);
      y += (l - p) * api.tw(t, T.link, 0.4, api.E.inOut);
      y *= 1 - api.tw(t, T.back, 0.45, api.E.inOut);
      scrollTo(y);
    } else {
      counts(2, 4); scrollTo(0);
      paintRow('dana', { p: 1 });
      paintRow('marcus', { p: api.tw(t, T.row2, 0.35, api.E.inOut), status: t < T.row2 + 0.25 ? 'sent' : 'delivered', tick: api.tw(t, T.row2 + 0.25, 0.45), glow: api.bump(t, T.row2, 1) });
      mark('marcus', [[slot('marcus').querySelector('.quoted [data-h]'), 0]], api.tw(t, T.hl2, 0.35, api.E.inOut));
    }
  }

  /* a zoom that on a phone, does not slide the device's top under the page heading while the words still fit below it */
  function aim(target, z, phoneZ) {
    var pose = api.zoom(target, z, phoneZ);
    return function () {
      var p = pose(), e = target(), b = e.nodeType ? api.box(e) : e, safe = api.L.safe;
      if (api.L.phone) p.y = Math.max(p.y, Math.min(safe.y0, safe.y1 - 60 - (b.y + b.h) * p.s));
      return p;
    };
  }
  /* one line of Dana's reply, framed as wide as the block it belongs to, so the glide only travels down */
  function line(k) {
    return function () {
      var row = slot('dana'), xs = ['times-head', 'times', 'price', 'link'].map(function (n) { return api.box(row.querySelector('[data-k="' + n + '"]')); });
      var y = api.box(row.querySelector('[data-k="' + k + '"]')), x = xs[0].x, w = Math.max.apply(null, xs.map(function (b) { return b.x + b.w - x; }));
      return { x: x - 8, w: w + 16, y: y.y, h: y.h };
    };
  }
  /* the booked day and its row */
  function booking() {
    var d = api.box(api.$('[data-day="22"]', cal)), row = api.$('[data-job="dana"]', cal), a = api.box(row.querySelector('.when')), c = api.box(row.querySelector('.jc'));
    var x = api.L.phone ? 0 : a.x;   /* a phone keeps its left edge, so the first tab label stays whole */
    return { x: x, w: d.x + d.w - x, y: d.y, h: c.y + c.h - d.y };
  }
  /* the dots' zoom: the days being picked, the key and the day's row */
  function meanings() {
    var d = api.box(api.$('[data-day="15"]', cal)), j = api.box(api.$('[data-jobs]', cal)), x = api.L.phone ? 0 : j.x;
    return { x: x, w: d.x + d.w - x, y: d.y, h: j.y + j.h - d.y };
  }
  function camera() {
    var banner = function () { return api.device.querySelector(api.L.phone ? '[data-banner] .bt' : '[data-banner]'); };
    var quoted = function () { return slot('marcus').querySelector('[data-k="quoted"]'); };
    return [
      { at: 0, cut: true, to: api.home },
      { at: T.zoom, dur: 0.45, to: aim(banner, 1.8, 1.4) },
      { at: T.cut, cut: true, to: api.home },
      { at: T.times, dur: 0.45, to: aim(line('times'), 2, 1.4) },
      { at: T.price, dur: 0.4, to: aim(line('price'), 2, 1.4) },
      { at: T.link, dur: 0.4, to: aim(line('link'), 2, 1.4) },
      { at: T.back, dur: 0.45, to: api.home },
      { at: T.cal, cut: true, to: api.home },
      { at: T.near, dur: 0.4, to: aim(booking, 1.45, 1.22) },
      { at: T.out, dur: 0.4, to: api.home },
      { at: T.cut2, cut: true, to: api.home },
      { at: T.near2, dur: 0.4, to: aim(quoted, 2, 1.45) },
      { at: T.cal2, cut: true, to: api.home },
      { at: T.near3, dur: 0.45, to: aim(meanings, 1.45, 1.22) },
      { at: T.out3, dur: 0.45, to: api.home }
    ];
  }

  /* ---------- live: the visitor's turn ---------- */
  function enterLive(a, byPress) {
    var was = api.shown;
    state.booked = ['jordan', 'dana', 'marcus'];
    state.day = cal.classList.contains('picked') ? shownDay : 25;
    state.picked = cal.classList.contains('picked');
    state.view = was === 'sent' ? 'sent' : 'cal';
    state.open = {}; el.inner.parentNode.scrollTop = 0;
  }
  function live() {
    api.show(state.view); api.banner(0);
    if (state.view === 'cal') paintCal({ day: state.day, booked: state.booked, lit: 1, picked: state.picked });
    else {
      counts(2, 4); scrollTo(0);
      Object.keys(REPLIES).forEach(function (id) { paintRow(id, { p: 1, open: !!state.open[id] }); });
    }
  }
  function press(b) {
    if (b.hasAttribute('data-banner')) { state.view = 'sent'; return; }
    if (b.dataset.day) { state.day = +b.dataset.day; state.view = 'cal'; state.picked = true; return; }
    if (b.hasAttribute('data-today')) { state.day = 20; return; }
    if (b.hasAttribute('data-spex')) { state.view = 'sent'; setTimeout(function () { sent.querySelector('[data-back]').focus({ preventScroll: true }); }, 0); return; }
    if (b.hasAttribute('data-back')) { state.view = 'cal'; setTimeout(function () { cal.querySelector('[data-spex]').focus({ preventScroll: true }); }, 0); return; }
    if (b.dataset.more) { state.open[b.dataset.more] = !state.open[b.dataset.more]; }
  }

  /* the picture without its own iPad, so there is never a second one behind the one that came up */
  function clean(img, phone) {
    var W = img.naturalWidth, H = img.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'); x.drawImage(img, 0, 0);
    var p = document.createElement('canvas'); p.width = W; p.height = H; var y = p.getContext('2d'), g;
    if (!phone) {
      y.save(); y.translate(W * 0.83, 0); y.scale(-1, 1); y.drawImage(img, 0, H * 0.34, W * 0.45, H * 0.66, 0, H * 0.34, W * 0.45, H * 0.66); y.restore();
      y.drawImage(img, W * 0.16, H * 0.34, W * 0.1, H * 0.66, W * 0.825, H * 0.34, W * 0.085, H * 0.66);
      g = y.createLinearGradient(0, H * 0.34, 0, H * 0.4);
    } else {
      y.save(); y.translate(0, H * 0.97); y.scale(1, -1); y.drawImage(img, 0, H * 0.19, W, H * 0.29, 0, 0, W, H * 0.29); y.restore();
      g = y.createLinearGradient(0, H * 0.45, 0, H * 0.49);
    }
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000');
    y.globalCompositeOperation = 'destination-in'; y.fillStyle = g; y.fillRect(0, 0, W, H);
    x.drawImage(p, 0, 0);
    return c;
  }

  window.Shell.scene({
    name: 'business',
    device: 'ipad',
    card: {
      tag: 'Available now', kicker: 'Spex Business, your office', title: 'Grow your inspection business and leave the office to us.',
      say: 'A new client\'s request comes in by email or through your booking page. Spex Business writes back with your open times, your price and your booking link.'
    },
    /* the glass in the render: fractions of the picture, tl tr br bl (seq/{wide,phone}/desk.json, last frame) */
    picture: {
      wide: { src: 'assets/desk-wide.jpg', w: 1920, h: 1080, quad: [[0.457987, 0.43189], [0.878234, 0.440886], [0.885443, 0.980162], [0.44385, 0.938726]] },
      phone: { src: 'assets/desk-phone.jpg', w: 780, h: 1690, quad: [[0.149044, 0.505845], [0.857257, 0.507135], [0.865624, 0.738925], [0.133848, 0.735677]] }
    },
    clean: clean,
    up: { at: 0.5, dur: 0.55 },
    dur: T.end,
    beats: [{ at: 0, name: 'wide' }, { at: 0.5, name: 'up' }, { at: T.note, name: 'email' }, { at: T.cut, name: 'reply' }, { at: T.cal, name: 'booked' }, { at: T.note2, name: 'marcus' }, { at: T.near3, name: 'dots' }],
    build: function (a) {
      api = a;
      /* the widths the app is laid out at, in its own points; the shell scales them to the glass */
      cal = a.view('cal', function (L) { return L.phone ? L.gw : Math.min(1210, Math.round(L.gw / 0.737)); }, calHTML());
      sent = a.view('sent', function (L) { return L.phone ? L.gw : Math.round(Math.min(760, L.gw / 1.17)); }, sentHTML());
      el.title = a.$('[data-title]', cal); el.count = a.$('[data-count]', cal);
      el.counts = a.$('[data-counts]', sent); el.inner = a.$('[data-inner]', sent);
    },
    render: render, camera: camera, enterLive: enterLive, live: live, press: press
  });
})();

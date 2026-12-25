/* The report inside the home page's phone, tablet and laptop (report-demo.html?d=phone|tablet|laptop).
   It is the client's and the agent's own report page (report.js) with the repair request (repair.js), on the made-up
   sample report. Two things are added: it plays itself, one short run a device, and a visitor can take it over. Before
   report.js runs, this file puts stand-ins where the page would reach outside its little screen:
     - the browser's history: a sheet opened in here must not become a step of the home page's Back button;
     - the server: a repair request is "saved" and "shared" right here, and nothing is sent;
     - the clipboard, the share sheet and links: they do nothing;
     - the focus: while it plays by itself it never takes the focus from the home page.
   The home page talks to it through window.REPORT_DEMO: play(), pause() and take(). */
(function () {
  'use strict';
  var doc = document;
  var asked = new URLSearchParams(location.search);
  var kind = ({ phone: 'phone', tablet: 'tablet', laptop: 'laptop' })[asked.get('d')] || 'phone';
  var taken = asked.has('free');   // opened for a visitor's own hands from the start: no run
  var frame = null;
  try { frame = window.frameElement; } catch (e) { /* not in our own page: no pointer is drawn */ }

  /* ---- the stand-ins ---- */
  (function () {
    var steps = [null], at = 0;
    var tell = function () { setTimeout(function () { window.dispatchEvent(new PopStateEvent('popstate', { state: steps[at] })); }, 0); };
    var go = function (n) { var to = at + (n || 0); if (to < 0 || to >= steps.length || to === at) return; at = to; tell(); };
    var mine = {
      state: { get: function () { return steps[at]; } },
      pushState: { value: function (s) { steps.length = at + 1; steps.push(s); at++; } },
      replaceState: { value: function (s) { steps[at] = s; } },
      go: { value: go }, back: { value: function () { go(-1); } }, forward: { value: function () { go(1); } }
    };
    Object.keys(mine).forEach(function (k) { mine[k].configurable = true; Object.defineProperty(history, k, mine[k]); });
  })();

  var realFetch = window.fetch.bind(window);
  window.fetch = function (url, init) {
    if (!init || !init.body) return realFetch(url, init);
    var b = {}, out;
    try { b = JSON.parse(init.body); } catch (e) { /* nothing is asked */ }
    if (b.repair === 'get') out = { state: 'repair', role: 'agent', items: [], note: '' };
    else if (b.repair === 'save') out = { state: 'saved', total_cents: (b.items || []).reduce(function (n, i) { return n + (i.cents || 0); }, 0) };
    else if (b.repair === 'share') out = { state: 'shared', key: 'SampleRepairRequest_01' };
    else out = { state: 'gone' };
    return Promise.resolve(new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  };
  var none = { configurable: true, value: undefined };
  try { Object.defineProperty(navigator, 'share', none); } catch (e) { /* it has none */ }
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function () { return Promise.resolve(); } } }); } catch (e) { /* it has none */ }
  window.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (a) e.preventDefault();
  });
  var realFocus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (o) { if (taken) realFocus.call(this, o); };
  /* a sheet takes the focus by itself as it opens: it goes straight back to where it was on the home page */
  if (frame && window.HTMLDialogElement && HTMLDialogElement.prototype.showModal) {
    var realShow = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () {
      var out = frame.ownerDocument, was = out.activeElement;
      realShow.call(this);
      if (taken || out.activeElement === was || out.activeElement !== frame) return;
      frame.blur();
      if (was && was !== out.body) was.focus({ preventScroll: true });
    };
  }

  /* ---- the report: the public sample's, with the water heater's rust as the safety hazard and the subpanel as a
     recommendation, so that the first finding in the list has a photo, and no "Sample report" tag (the page around
     it says what it is) ---- */
  function adapt(answer) {
    var a = JSON.parse(JSON.stringify(answer).split('{{company}}').join('Rivera Home Inspections').split('{{inspector}}').join('Alex Rivera'));
    var r = a.report, swap = { '4.1': 'MD', '5.1': 'SH' };
    delete a.sample;
    r.sections.forEach(function (s) {
      s.counts = { SH: 0, MD: 0, MN: 0, NT: 0 };
      s.items.forEach(function (i) { i.findings.forEach(function (f) { if (swap[f.number]) f.category = swap[f.number]; s.counts[f.category]++; }); });
    });
    var rows = function (code) { return r.glance2.groups.filter(function (g) { return g.code === code; })[0].rows; };
    var take = function (from, n) { return from.splice(from.map(function (x) { return x.number; }).indexOf(n), 1)[0]; };
    var sh = rows('SH'), md = rows('MD'), panel = take(sh, '4.1'), rust = take(md, '5.1');
    sh.unshift(rust); md.push(panel);
    adapted = a;
    return a;
  }
  var adapted = null;
  window.INSPYX_REPORT = { sample: '/sample-public/', adapt: adapt };

  /* ---- time: a clock of its own, that stands still while the home page's button says pause ---- */
  var running = false, last = 0, jobs = [];
  function tick(now) {
    if (!running) return;
    var d = Math.min(now - last, 60); last = now;
    jobs = jobs.filter(function (j) { return !j(d); });
    requestAnimationFrame(tick);
  }
  function during(ms, each) {
    return new Promise(function (done) {
      var t = 0;
      jobs.push(function (d) {
        if (taken) return true;
        t += d;
        if (each) each(Math.min(1, t / ms));
        if (t < ms) return false;
        done(); return true;
      });
    });
  }
  function wait(ms) { return during(ms); }
  function ease(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }

  /* ---- the finger, or the laptop's pointer: drawn by the home page over this screen, in this screen's own pixels ---- */
  var hand = frame && frame.parentNode.querySelector('.ag-hand');
  var pos = { x: innerWidth * .62, y: innerHeight * .8 };
  function place() { if (hand) hand.style.transform = 'translate(' + pos.x.toFixed(1) + 'px,' + pos.y.toFixed(1) + 'px)'; }
  function show(on) { if (hand) hand.classList.toggle('is-on', on); }
  function moveTo(x, y, ms) {
    var a = pos.x, b = pos.y;
    return during(ms, function (t) { var k = ease(t); pos.x = a + (x - a) * k; pos.y = b + (y - b) * k; place(); });
  }
  function q(s, root) { return (root || doc).querySelector(s); }
  async function tap(el, ms, dx) {
    if (!el) return;
    if (kind !== 'laptop') show(true);
    var r = el.getBoundingClientRect();
    await moveTo(r.left + r.width * (dx || .5), r.top + r.height / 2, ms || 700);
    if (hand) hand.classList.add('is-down');
    await wait(170);
    if (hand) hand.classList.remove('is-down');
    doc.documentElement.classList.add('by-touch');
    el.click();
    await wait(120);
    if (kind !== 'laptop') show(false);
  }
  /* glides a scrolling thing (the page when none is named) until [el] stands [gap] below its top */
  function glide(el, gap, ms, box) {
    var from = box ? box.scrollTop : window.scrollY;
    var top = box ? box.getBoundingClientRect().top : 0;
    var to = el === null ? 0 : from + el.getBoundingClientRect().top - top - gap;
    var most = box ? box.scrollHeight - box.clientHeight : doc.documentElement.scrollHeight - innerHeight;
    to = Math.max(0, Math.min(to, most));
    return during(ms, function (t) {
      var y = from + (to - from) * ease(t);
      if (box) box.scrollTop = y; else window.scrollTo({ top: y, behavior: 'instant' });
    });
  }
  function jump(el, gap) { window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - gap, behavior: 'instant' }); }

  /* ---- the three runs ---- */
  var row = function (n) { return q('.row[data-finding="C' + n + '"]'); };
  var chip = function (c) { return q('.chip[data-filter="' + c + '"]'); };
  var addOf = function (words) {
    var c = Array.prototype.filter.call(doc.querySelectorAll('[data-finding-card]'), function (x) { return x.textContent.indexOf(words) >= 0; })[0];
    return c && q('.rr-add', c);
  };
  var runs = {
    /* Opens with one tap: the email, the tap, the report. */
    phone: async function () {
      await wait(900);
      await tap(mail.go, 900);
      mail.box.classList.add('is-gone');
      await wait(1700);
      await glide(q('#glance'), 76, 2300);
      await wait(1300);
      await glide(q('.group-t.cat-MD'), 300, 1500);
      await wait(1700);
    },
    /* Most urgent first: the list, the first safety hazard, its photo. */
    tablet: async function () {
      await wait(900);
      await tap(chip('SH'), 800);
      await wait(900);
      await tap(row('5.1'), 700, .4);
      await wait(1700);
      await tap(q('.sheet-finding[open] .ph'), 700);
      await wait(1900);
      await tap(q('.viewer[open] .ibtn'), 700);
      await wait(700);
      await tap(q('.sheet-finding[open] .ibtn[aria-label="Close"]'), 600);
      await wait(400);
      await tap(chip('all'), 600);
      await wait(1000);
    },
    /* Repair requests, built in: two findings, a credit, the link. */
    laptop: async function () {
      show(true);
      await wait(500);
      await tap(addOf('Roof leak'), 800);
      await wait(500);
      await glide(addOf('Rust at').closest('[data-finding-card]'), 110, 1500);
      await tap(addOf('Rust at'), 600);
      await wait(500);
      await tap(q('.rr-open'), 800);
      await wait(700);
      var s = q('.rr-sheet');
      await glide(q('.rr-item', s), q('.rr-h', s).getBoundingClientRect().bottom - s.getBoundingClientRect().top + 14, 700, s);
      await tap(q('.rr-item [data-rr-ask="credit"]', s), 600);
      var box = q('[data-rr-amount]', s), sum = '850.00';
      await tap(box, 450);
      for (var i = 1; i <= sum.length; i++) {
        box.value = sum.slice(0, i);
        box.dispatchEvent(new Event('input', { bubbles: true }));
        await wait(i === 3 ? 260 : 120);
      }
      await wait(600);
      await glide(q('.rr-share', s), innerHeight, 1100, s);
      await wait(500);
      await tap(q('.rr-share', s), 600);
      await wait(350);
      var end = q('.rr-done', s);
      if (end) await glide(end, 200, 700, s);
      await wait(2000);
    }
  };

  /* ---- the email the phone starts on ---- */
  var mail = { box: null, go: null };
  function setMail() {
    var t = q('#mail');
    mail.box = doc.createElement('div');
    mail.box.className = 'demo-mail';
    var root = mail.box.attachShadow({ mode: 'open' });
    root.appendChild(t.content.cloneNode(true));
    mail.go = Array.prototype.filter.call(root.querySelectorAll('a'), function (a) { return a.textContent.indexOf('View the report') === 0; })[0];
    root.addEventListener('click', function (e) {
      e.preventDefault();
      if (e.target.closest('a') === mail.go) mail.box.classList.add('is-gone');
    });
    doc.body.appendChild(mail.box);
  }

  /* ---- ready: the report is drawn, the pictures it starts on are in, the first screen stands. However long that takes;
     refused once report.js says that it couldn't load the report ---- */
  var ready = new Promise(function (done, no) {
    (function look() {
      if (q('[data-state="failed"]')) { no(new Error('the report did not load')); return; }
      if (!q('#glance')) { setTimeout(look, 40); return; }
      doc.dispatchEvent(new CustomEvent('inspyx:report-open', { detail: { key: 'SampleReportOnTheHome', version: 1, report: adapted.report } }));
      Array.prototype.forEach.call(doc.querySelectorAll('.row img, .cover img, header img'), function (i) { i.loading = 'eager'; });
      setTimeout(function () {
        if (kind === 'phone' && !taken) setMail();
        if (kind === 'tablet') jump(q('#glance'), 84);
        if (kind === 'laptop' && addOf('Roof leak')) jump(addOf('Roof leak').closest('[data-finding-card]'), 110);
        place();
        setTimeout(done, 250);
      }, 60);
    })();
  });

  ready.catch(function () { /* the home page keeps the still picture */ });
  var started = false;
  window.REPORT_DEMO = {
    ready: ready,
    kind: kind,
    /* plays from where it stands; [done] is told once, at the end of the run */
    play: function (done) {
      if (taken || running) return;
      running = true; last = performance.now(); requestAnimationFrame(tick);
      if (started) return;
      started = true;
      runs[kind]().then(function () { running = false; show(false); if (done) done(); });
    },
    pause: function () { running = false; },
    /* the visitor's from here on */
    take: function () {
      taken = true; running = false; jobs = []; show(false);
    }
  };
})();

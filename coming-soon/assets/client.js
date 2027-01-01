/* A client's own page for one inspection: inspyx.com/c#<key>.
   Contract: the client function's header (inspyx-mobile, backend/supabase/functions/client/index.ts): POST /client,
   no sign-in, {key} answers the job and its steps; {key, report: true} answers the report exactly as the client's
   own report link would.
   - The key comes after the "#", which a browser never sends to any server. It is read once, kept for this tab only,
     and taken out of the address at once. It travels only in a request's body.
   - Three views, each a page load of its own: the page (/c), the signing (/c#sign) and the report (/c#report).
     Signing and the report are the sign page's and the report page's own: the signing is sign.html's markup and
     words run by sign.js with the signing's key handed over, and the report is report.js asked through this page's
     function. So nothing about how a signature, a payment or a report is checked or shown is made twice.
   - Paying goes to the pay link the function hands over while money is due, as every Pay button does.
   - Everything the job says is put on the page as text, never as markup.
   This file says no words. The page holds every sentence. */
(function () {
  'use strict';
  var SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
  var API = SERVER + '/functions/v1/client';
  var KEY = /^[A-Za-z0-9_-]{22}$/;
  var KEPT = 'inspyx.client.key';
  var DEADLINE = 20000;   // an ask that takes longer counts as no answer
  // The links the function hands over, and nothing else: the signing page's, and a pay link.
  var SIGN_LINK = /^https:\/\/(?:inspyx|gablewalk)\.com\/sign#([0-9a-f-]{36}\.[A-Za-z0-9_-]{22})$/;
  var PAY_LINK = /^https:\/\/(?:(?:inspyx|gablewalk)\.com\/pay\/|btxlrfvqifnrnxffohsz\.supabase\.co\/functions\/v1\/pay\/)[A-Za-z0-9_-]{22}$/;
  var PDF_LINK = /^https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co\/storage\/v1\/object\/sign\/reports\/[^\s"<>]+$/;

  var doc = document;
  var main = doc.querySelector('[data-cp]');
  if (!main) return;
  var one = function (sel, root) { return (root || doc).querySelector(sel); };
  var all = function (sel, root) { return [].slice.call((root || doc).querySelectorAll(sel)); };
  var fill = function (name, value) { all('[data-v="' + name + '"]', main).forEach(function (e) { e.textContent = value; }); };
  var text = function (v) { return typeof v === 'string' ? v.trim() : ''; };
  var words = function (k) { var w = one('template[data-t="client-words"]').content.querySelector('[data-w="' + k + '"]'); return w ? w.textContent : ''; };

  /* The key, and which view (a word after the "#", put there by this page itself). */
  var mark = (location.hash || '').replace(/^#/, '');
  var key = null, view = '';
  if (KEY.test(mark)) {
    key = mark;
    try { sessionStorage.setItem(KEPT, key); } catch (e) { /* storage off: a reload asks for the link again */ }
    try { history.replaceState(null, '', '/c'); } catch (e) { /* an old browser keeps the address */ }
  } else {
    try { var kept = sessionStorage.getItem(KEPT); if (kept && KEY.test(kept)) key = kept; } catch (e) { /* storage off */ }
    if (mark === 'sign' || mark === 'report') view = mark;
  }
  // Each view is a page load of its own: the sign page's and the report page's scripts each draw once.
  window.addEventListener('hashchange', function () { location.reload(); });

  var again = one('[data-again]');
  function state(name) {
    all('[data-state]', main).forEach(function (e) { e.hidden = e.getAttribute('data-state') !== name; });
    again.hidden = name !== 'slow' && name !== 'down';
    one('.cp-state', main).hidden = name === 'open';
  }

  /* Every request of this page. One deadline covers the whole answer, its headers and its body. */
  function ask(body) {
    var stop = typeof AbortController === 'function' ? new AbortController() : null;
    return new Promise(function (resolve) {
      var done = false, timer = null;
      var finish = function (a) { if (done) return; done = true; if (timer) clearTimeout(timer); resolve(a || { state: 'down' }); };
      timer = setTimeout(function () { if (stop) stop.abort(); finish({ state: 'down' }); }, DEADLINE);
      fetch(API, {
        method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: stop ? stop.signal : undefined,
      }).then(function (res) {
        if (res.status === 404) return finish({ state: 'gone' });
        if (res.status === 429) return finish({ state: 'slow' });
        if (!res.ok) return finish({ state: 'down' });
        return res.json().then(finish, function () { finish({ state: 'down' }); });
      }, function () { finish({ state: 'down' }); });
    });
  }
  var failed = function (a) { state(a && (a.state === 'gone' || a.state === 'slow') ? a.state : 'down'); };

  /* ---- dates, in the inspector's time zone ------------------------------------------------------------------------ */
  function fmt(o, zone) {
    if (zone) { try { return new Intl.DateTimeFormat('en-US', Object.assign({ timeZone: zone }, o)); } catch (e) { /* an unknown zone: the reader's own */ } }
    return new Intl.DateTimeFormat('en-US', o);
  }
  function zoneName(ms, zone) {
    var kinds = ['longGeneric', 'short'];
    for (var i = 0; i < kinds.length; i++) {
      try {
        var part = fmt({ hour: 'numeric', timeZoneName: kinds[i] }, zone).formatToParts(ms).filter(function (p) { return p.type === 'timeZoneName'; })[0];
        if (part) return part.value;
      } catch (e) { /* this browser doesn't name it this way */ }
    }
    return '';
  }
  function timeOf(start, end, zone) {
    var t = fmt({ hour: 'numeric', minute: '2-digit' }, zone);
    var range = t.format(start);
    if (!isNaN(end) && end > start && typeof t.formatRange === 'function') { try { range = t.formatRange(start, end); } catch (e) { /* the start alone */ } }
    var z = zoneName(start, zone);
    return range + (z ? ' ' + z : '');
  }
  var ms = function (iso) { return typeof iso === 'string' ? Date.parse(iso) : NaN; };
  function usd(cents) {
    var n = typeof cents === 'number' && isFinite(cents) && cents >= 0 ? cents : 0;
    return (n / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  }
  function initials(name) {
    return name.split(/\s+/).map(function (w) { var m = /[A-Za-z\u00C0-\u024F]/.exec(w); return m ? m[0] : ''; })
      .filter(Boolean).slice(0, 2).join('').toUpperCase();
  }

  /* ---- Add to calendar: one event, made here (an .ics file) ------------------------------------------------------- */
  function icsText(v) { return String(v).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function icsTime(t) { return new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function calendar(start, end, company, place) {
    var stop = !isNaN(end) && end > start ? end : start + 2 * 3600 * 1000;
    var title = words('ics-title') + (company ? ' ' + words('ics-with') + ' ' + company : '');
    var lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gablewalk//Client page//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + icsTime(start) + '-' + Math.random().toString(36).slice(2) + '@inspyx.com',
      'DTSTAMP:' + icsTime(Date.now()), 'DTSTART:' + icsTime(start), 'DTEND:' + icsTime(stop),
      'SUMMARY:' + icsText(title),
    ];
    if (place) lines.push('LOCATION:' + icsText(place));
    lines.push('END:VEVENT', 'END:VCALENDAR');
    try { return URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' })); } catch (e) { return null; }
  }

  /* Directions: the phone's own maps app. An Apple device opens Apple Maps; anything else, Google Maps. */
  function directions(place) {
    var apple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent || '');
    return (apple ? 'https://maps.apple.com/?daddr=' : 'https://www.google.com/maps/dir/?api=1&destination=') + encodeURIComponent(place);
  }

  /* ---- the page --------------------------------------------------------------------------------------------------- */
  function showOnly(root, wanted) {
    all('[data-show]', root).forEach(function (e) { e.hidden = wanted.indexOf(e.getAttribute('data-show')) < 0; });
  }
  function subs(node, which) { all('[data-sub]', node).forEach(function (e) { e.hidden = e.getAttribute('data-sub') !== which; }); }
  function look(node, card, how) {
    [node, card].forEach(function (e) { e.classList.remove('now', 'done'); if (how) e.classList.add(how); });
  }

  function page(a) {
    var job = a.job || {}, steps = a.steps || {};
    var company = text(job.company && job.company.name);
    fill('company', company);
    fill('company-initials', initials(company));
    var zone = text(job.time_zone);
    var start = ms(job.starts_at), end = ms(job.ends_at);
    one('[data-when]').hidden = isNaN(start);
    if (!isNaN(start)) {
      fill('day', fmt({ weekday: 'long', month: 'long', day: 'numeric' }, zone).format(start));
      fill('time', timeOf(start, end, zone));
    }
    var address = (Array.isArray(job.address) ? job.address : []).map(text).filter(Boolean);
    fill('street', address[0] || '');
    fill('locality', address.slice(1).join(', '));
    one('[data-where]').hidden = address.length === 0;
    var place = address.join(', ');
    var cal = !isNaN(start) ? calendar(start, end, company, place) : null;
    one('[data-calendar]').hidden = cal === null;
    if (cal) one('[data-calendar]').href = cal;
    one('[data-directions]').hidden = place === '';
    if (place) one('[data-directions]').href = directions(place);

    var client = text(a.client && a.client.name);
    fill('client', client);
    one('[data-for]').hidden = client === '';
    one('[data-private]').hidden = client === '';

    // The steps this job has, numbered as they show; the one that needs the client is ringed.
    var sign = steps.sign && (steps.sign.state === 'signed' || (steps.sign.state === 'to_sign' && SIGN_LINK.test(steps.sign.url || ''))) ? steps.sign : null;
    var pay = steps.pay && (steps.pay.state === 'paid' || steps.pay.state === 'due') ? steps.pay : null;
    var report = steps.report && /^(waiting|locked|ready)$/.test(steps.report.state) ? steps.report : { state: 'waiting' };
    var signOwed = sign !== null && sign.state === 'to_sign';
    var payOwed = pay !== null && pay.state === 'due';
    var n = 0;

    var signNode = one('[data-node="sign"]'), signCard = one('[data-step="sign"]');
    signNode.hidden = signCard.hidden = sign === null;
    if (sign) {
      fill('n-sign', String(++n));
      subs(signNode, sign.state);
      showOnly(signCard, [sign.state]);
      look(signNode, signCard, signOwed ? 'now' : 'done');
      var signedAt = ms(sign.signed_at);
      fill('signed-on', isNaN(signedAt) ? '' : fmt({ month: 'short', day: 'numeric', year: 'numeric' }, zone).format(signedAt));
      fill('signer', text(sign.signer_name));
      one('[data-signed-by]').hidden = text(sign.signer_name) === '';
    }

    var payNode = one('[data-node="pay"]'), payCard = one('[data-step="pay"]');
    payNode.hidden = payCard.hidden = pay === null;
    if (pay) {
      fill('n-pay', String(++n));
      subs(payNode, pay.state);
      var due = typeof pay.amount_due_cents === 'number' ? pay.amount_due_cents : 0;
      var total = typeof pay.total_cents === 'number' ? pay.total_cents : due;
      fill('due', usd(due));
      fill('total', usd(total));
      var part = payOwed && total > due;
      one('[data-paid-part]').hidden = !part;
      one('[data-due-label]').hidden = part;
      one('[data-paid-label]').hidden = !part;
      var link = payOwed && PAY_LINK.test(pay.url || '') ? pay.url : null;
      one('[data-pay]').hidden = link === null;
      if (link) one('[data-pay]').href = link;
      showOnly(payCard, [pay.state === 'paid' ? 'paid' : signOwed ? 'after-sign' : 'due']);
      look(payNode, payCard, pay.state === 'paid' ? 'done' : signOwed ? '' : 'now');
    }

    var repNode = one('[data-node="report"]'), repCard = one('[data-step="report"]');
    fill('n-report', String(++n));
    var waits = Array.isArray(report.waiting_for) ? report.waiting_for : [];
    var held = waits.indexOf('sign') >= 0 && waits.indexOf('pay') >= 0 ? 'both' : waits.indexOf('sign') >= 0 ? 'sign' : 'pay';
    var owed = signOwed || payOwed;
    if (report.state === 'ready') {
      subs(repNode, 'ready');
      showOnly(repCard, ['title-ready', 'badge-ready', 'ready']);
      var c = report.counts;
      var counted = c && [c.safety, c.repairs, c.to_watch].every(function (x) { return typeof x === 'number' && x >= 0 && x % 1 === 0; });
      one('[data-counts]').hidden = !counted;
      if (counted) { fill('safety', String(c.safety)); fill('repairs', String(c.repairs)); fill('to-watch', String(c.to_watch)); }
    } else if (report.state === 'locked') {
      subs(repNode, 'locked-' + held);
      showOnly(repCard, ['title-other', 'badge-locked', 'locked-' + held]);
    } else {
      subs(repNode, 'waiting');
      showOnly(repCard, ['title-other', 'badge-waiting', owed ? 'waiting-owed' : 'waiting-ready']);
    }
    var open = report.state === 'ready';
    one('[data-rep]').classList.toggle('locked', !open);
    one('[data-lockmsg]').hidden = open;
    var published = ms(report.published_at);
    one('[data-published]').hidden = report.state === 'waiting' || isNaN(published);
    if (!isNaN(published)) fill('published', fmt({ month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }, zone).format(published));
    look(repNode, repCard, open && !owed ? 'now' : '');

    // The inspector.
    var who = job.inspector || {};
    var name = text(who.name) || company;
    one('[data-who]').hidden = name === '';
    fill('inspector', name);
    if (window.InspectorFace) window.InspectorFace.draw(one('[data-face]'), { name: name, photo: text(who.name) ? who.photo : '' });
    fill('license', text(who.license));
    one('[data-license]').hidden = text(who.license) === '';
    var phone = text(job.company && job.company.phone).replace(/[^\d+]/g, '');
    one('[data-call]').hidden = phone.replace(/\D/g, '').length < 7;
    if (phone) one('[data-call]').href = 'tel:' + phone;

    state('open');
  }

  /* The PDF, from the report's own answer: the same file the report's Download button gives. */
  var pdfButton = one('[data-pdf]');
  pdfButton.addEventListener('click', function () {
    pdfButton.disabled = true;
    one('[data-pdf-failed]').hidden = true;
    ask({ key: key, report: true }).then(function (a) {
      pdfButton.disabled = false;
      var url = a && a.pdf && typeof a.pdf.url === 'string' ? a.pdf.url : '';
      if ((a.state === 'open' || a.state === 'plain') && PDF_LINK.test(url)) { location.href = url; return; }
      one('[data-pdf-failed]').hidden = false;
    });
  });

  function load() {
    state('loading');
    ask({ key: key }).then(function (a) {
      if (a && a.state === 'open') return page(a);
      failed(a);
    });
  }

  /* ---- the signing, on this page: the sign page's own markup and script ------------------------------------------- */
  function sheet(href) { var l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = href; doc.head.appendChild(l); }
  function script(src) { var s = doc.createElement('script'); s.src = src; doc.body.appendChild(s); }
  function away() { main.parentNode.removeChild(main); one('[data-back]').hidden = false; sheet('/assets/client-back.css'); }

  function signing() {
    state('loading');
    ask({ key: key }).then(function (a) {
      if (!a || a.state !== 'open') return failed(a);
      var s = a.steps && a.steps.sign;
      var m = s && s.state === 'to_sign' ? SIGN_LINK.exec(s.url || '') : null;
      // Nothing to sign (signed already, or no agreement): the page itself says so.
      if (!m) { location.replace('/c'); return; }
      fetch('/sign', { credentials: 'same-origin', cache: 'no-store' }).then(function (res) {
        if (!res.ok) throw new Error('sign page');
        return res.text();
      }).then(function (html) {
        var got = new DOMParser().parseFromString(html, 'text/html');
        var part = got.querySelector('[data-sg]'), said = got.querySelector('template[data-t="words"]');
        if (!part || !said) throw new Error('sign page');
        away();
        doc.body.insertBefore(doc.adoptNode(part), one('#app'));
        doc.body.appendChild(doc.adoptNode(said));
        sheet('/assets/app.css');
        sheet('/assets/sign.css');
        window.INSPYX_SIGN = { key: m[1], signed: function () { location.replace('/c'); } };
        script('/assets/sign.js');
      }).catch(function () { state('down'); });
    });
  }

  /* ---- the report, on this page: report.js asked through this page's function ------------------------------------- */
  function reading() {
    all('link[data-own]').forEach(function (l) { l.parentNode.removeChild(l); });
    sheet('/assets/report.css');
    away();
    one('#app').hidden = false;
    window.INSPYX_REPORT = { ask: { url: API, body: { key: key, report: true } } };
    script('/assets/report.js');
  }

  again.addEventListener('click', function () { location.reload(); });
  if (!key) return state('gone');
  if (view === 'sign') return signing();
  if (view === 'report') return reading();
  load();
})();

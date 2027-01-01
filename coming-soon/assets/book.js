/* An inspector's booking page (2026-11-21, Inspyx 4): inspyx.com/book/<name>. Contract: shared notes "booking and
   signing - data contract v1" §2–§3, and the booking function's header (inspyx-mobile,
   backend/supabase/functions/booking/index.ts): page → times → quote → save → book, all POST /booking, no sign-in.
   Times come first (for the shortest service), then the services and their price; a time that no longer fits the
   picked services is said so and the fitting times shown. A draft is saved once the client has a time or an email
   (the inspector may follow up). The "OK to text me" box is unticked; a tick sends client.smsOk and the version of
   the words shown (SMS_CONSENT_VERSION, which must match the server's own copy: the server keeps the words).
   /book/sms-consent (and ?preview=sms-consent): the whole form with sample details, never asking the server and
   never booking: the texting registration's proof of the consent step.
   This file says no words. The page holds every sentence. */
(function () {
  'use strict';
  var main = document.querySelector('[data-bk]');
  if (!main) return;
  var ENDPOINT = 'https://btxlrfvqifnrnxffohsz.supabase.co/functions/v1/booking';
  var SMS_CONSENT_VERSION = 'v2';
  var DEADLINE = 15000;

  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var all = function (sel, el) { return [].slice.call((el || document).querySelectorAll(sel)); };
  var words = (function () {
    var box = document.querySelector('template[data-t="words"]').content;
    return function (key) { var w = box.querySelector('[data-w="' + key + '"]'); return w ? w.textContent : ''; };
  })();
  var setAll = function (name, text) { all('[data-v="' + name + '"]').forEach(function (el) { el.textContent = text; }); };
  var state = function (which) { all('[data-state]', main).forEach(function (el) { el.hidden = el.getAttribute('data-state') !== which; }); };
  var say = function (which) {
    var shown = null;
    all('[data-say]', main).forEach(function (el) {
      var on = el.getAttribute('data-say') === which;
      el.hidden = !on;
      if (on) shown = el;
    });
    all('[data-book-say]', main).forEach(function (el) {
      el.hidden = el.getAttribute('data-book-say') !== which;
    });
    if (shown && typeof shown.scrollIntoView === 'function') {
      try { shown.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { shown.scrollIntoView(); }
      showInHost(shown);
    }
  };

  // Shown inside an inspector's own website (the embed code on /booking): a compact look, the page's height sent up so
  // the host's frame fits it, and nothing that must leave the page (Stripe refuses frames) opens inside the frame.
  // A try: reading window.top is allowed cross-origin, but a sandboxed frame may refuse anything else.
  var framed = false;
  try { framed = window.self !== window.top; } catch (e) { framed = true; }
  // This page can't scroll the site it is shown in, so the host's embed.js is asked to: to [el], or to the top. A spot is
  // no secret, and the host may be any site.
  function showInHost(el) {
    if (!framed) return;
    var top = el ? Math.max(0, Math.round(el.getBoundingClientRect().top + window.pageYOffset)) : 0;
    try { window.parent.postMessage({ type: 'gablewalk-show', top: top }, '*'); } catch (e) { /* no parent to tell */ }
  }
  // The answer to Book takes the form's place, at the top of the page.
  function toTop() { window.scrollTo(0, 0); showInHost(null); }
  // A website builder's own box (Wix's "Embed a site") has no embed.js to ask: it stays as tall as it was made and can't be
  // scrolled from here, so an answer at the top would be off the client's screen. There it goes where they are looking.
  var hosted = false;   // true once the host's embed.js has spoken
  function answer(which) {
    if (!framed || hosted || typeof IntersectionObserver !== 'function') { state(which); toTop(); return; }
    var said = false;
    var put = function (seen) {
      if (said) return;
      said = true;
      var from = window.pageYOffset, box = $('[data-state="' + which + '"]', main);
      state(which);
      box.style.marginTop = '0';
      var top = seen ? Math.max(0, Math.round(from + seen.top + (seen.height - box.offsetHeight) / 2)) : 0;
      box.style.marginTop = top + 'px';
      window.scrollTo(0, seen ? from : 0);
    };
    // The part of this page that is on the client's screen, as only the browser can say across two websites.
    new IntersectionObserver(function (list, watch) {
      watch.disconnect();
      put(list[0].isIntersecting ? list[0].intersectionRect : null);
    }).observe(document.documentElement);
    setTimeout(function () { put(null); }, 1000);
  }
  // Stripe refuses frames, and a page inside another site's frame may not read or steer the window above it. So in a
  // frame the payment goes to a tab opened by the click itself (only a click's own moment may open one: after the
  // booking call the browser would block it), then to the top window (written, never read), then to a link the client taps.
  var payTab = null;
  function openPayTab() {
    closePayTab();
    if (framed) { try {
        // No noopener (it would give the tab an empty copy of this tab's storage and lose the client's email). The link back
        // is cut in leave(), not here: in a sandboxed frame (Wix) a browser lets this page close or steer only a tab that
        // still names it as its opener, and the client would be left with an empty tab.
        payTab = window.open('', '_blank');
      } catch (e) { payTab = null; } }
  }
  function closePayTab() {
    if (payTab) { try { payTab.close(); } catch (e) { /* already gone */ } }
    payTab = null;
  }
  function leave(url) {
    if (!framed) { window.location.assign(url); return; }
    var tab = payTab; payTab = null;
    if (tab && !tab.closed) { try {
        // The link back is cut while the tab is still a blank page of this site: Stripe's page then cannot steer this one.
        tab.location.href = url; tab.opener = null; return;
      } catch (e) { /* fall through to the next way */ } }
    try { window.top.location.href = url; return; } catch (e) { /* a frame that may not steer the page above it */ }
    var link = $('[data-pay-open]', main);
    link.href = url; $('[data-pay-open-box]', main).hidden = false;
    lockBooking($('[data-book]', main), false);
  }
  if (framed) {
    document.documentElement.classList.add('bk-framed');
    all('a[href]', main).forEach(function (a) {
      if (a.getAttribute('href').charAt(0) !== '#') { a.target = '_blank'; a.rel = 'noopener'; }
    });
    var lastSent = 0;
    var sendHeight = function () {
      var h = Math.ceil(main.getBoundingClientRect().height);
      if (h === lastSent) return;
      lastSent = h;
      // Any origin: the host page is whatever site the inspector pasted the code into, and a height is not secret.
      try { window.parent.postMessage({ type: 'gablewalk-height', height: h }, '*'); } catch (e) { /* no parent to tell */ }
    };
    if (typeof ResizeObserver === 'function') new ResizeObserver(sendHeight).observe(main);
    window.addEventListener('load', sendHeight);
    sendHeight();
    // The host's embed.js may start after the first height was sent (and lost): it asks, and is answered now. Only the
    // page above is answered, and at the address it came from.
    window.addEventListener('message', function (event) {
      if (event.source !== window.parent || !event.data || event.data.type !== 'gablewalk-ping') return;
      hosted = true;
      try { window.parent.postMessage({ type: 'gablewalk-height', height: Math.ceil(main.getBoundingClientRect().height) }, event.origin); } catch (e) { /* no parent to tell */ }
    });
  }

  // The texting consent step's own page (a reserved name: no inspector can have it), or the same as ?preview.
  var preview = /^\/book\/sms-consent\/?$/.test(location.pathname) || /(?:^|[?&])preview=sms-consent(?:&|$)/.test(location.search);
  var slug = (location.pathname.match(/^\/book\/([a-z0-9-]{3,40})\/?$/) || [])[1] || '';

  var page = null;       // the page's answer: inspector, timeZone, services, questions, days
  var pickedTime = null; // UTC ms
  var activeDayDate = null; // YYYY-MM-DD whose times show
  var mainId = null;     // the picked main service
  var addOns = {};       // id → true
  var draftKey = null;
  var saving = false, savedOnce = false;
  var fitting = null;    // the days for the picked services, or null for the page's own
  var code = null;       // the discount code applied (Apply), sent with every price, the draft and the booking
  var payInfo = null;    // what is paid when booking, from the price (the company's rule), or null: nothing now
  var BOOK_WORDS = null; // the button's own words, when nothing is paid now
  var payTerms = '';     // the deposit's terms as last drawn: the amounts, the refund rule and the consent's words
  var payOkFor = null;   // the terms the client ticked the consent box for, or null: not ticked for these
  var lastTotalText = '';

  function shortDayParts(ms) {
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: tz(), weekday: 'short', month: 'short', day: 'numeric' }).formatToParts(ms);
      var wk = '', mo = '', dy = '';
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === 'weekday') wk = parts[i].value;
        if (parts[i].type === 'month') mo = parts[i].value;
        if (parts[i].type === 'day') dy = parts[i].value;
      }
      return { wk: wk, mo: mo, dy: dy };
    } catch (e) { return { wk: '', mo: '', dy: '' }; }
  }
  // "Your booking", beside the form: what is picked so far. Each line's empty words are the page's own.
  var EMPTY = {};
  function sumLine(name, text) {
    var el = $('[data-pass-' + name + ']', main);
    if (!(name in EMPTY)) EMPTY[name] = el.textContent;
    el.textContent = text || EMPTY[name];
    el.classList.toggle('is-empty', !text);
  }
  function drawSummary() {
    var picked = null;
    if (page && mainId) (page.services || []).forEach(function (s) { if (s.id === mainId) picked = s; });
    var extras = (page && page.services || []).filter(function (s) { return addOns[s.id]; }).map(function (s) { return s.name; });
    var street = $('#bk-street').value.trim(), city = $('#bk-city').value.trim();
    sumLine('when', pickedTime !== null ? dayLabel(pickedTime) + words('at') + timeLabel(pickedTime) : '');
    sumLine('service', picked ? [picked.name].concat(extras).join(', ') : '');
    sumLine('addr', street ? street + (city ? ', ' + city : '') : '');
    var total = picked ? lastTotalText || money(picked.feeCents) : '';
    sumLine('total', total);
    // The same total by the Book button, for a phone, where "Your booking" isn't on the screen.
    var by = $('[data-book-total]', main);
    if (by) { $('[data-book-total-v]', by).textContent = total; by.hidden = !total; }
    booked = { service: picked ? [picked.name].concat(extras).join(', ') : '', total: total };
  }
  // What was picked, said again on "You're booked".
  var booked = { service: '', total: '' };
  function drawBooked(booked) {
    var box = $('[data-done-what]', main);
    if (!box) return;
    $('[data-done-service]', box).textContent = booked.service;
    $('[data-done-total]', box).textContent = booked.total;
    $('[data-done-total-box]', box).hidden = !booked.total;
    box.hidden = !booked.service;
  }

  function call(body) {
    if (preview) return Promise.resolve({ status: 0, body: {} });
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, DEADLINE) : null;
    return fetch(ENDPOINT, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: ctl ? ctl.signal : undefined, credentials: 'omit', referrerPolicy: 'no-referrer',
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (b) { return { status: res.status, body: b || {} }; });
    }).catch(function () { return { status: 0, body: {} }; })
      .then(function (r) { if (timer) clearTimeout(timer); return r; });
  }

  // ---- money, time and length, in the inspector's time zone ---------------------------------------------------------
  function money(cents) {
    if (cents === 0) return words('free');
    var neg = cents < 0, c = Math.abs(cents);
    var s = '$' + Math.floor(c / 100).toLocaleString('en-US') + (c % 100 ? '.' + String(c % 100).padStart(2, '0') : '');
    return neg ? '−' + s : s;
  }
  // The pay step's amounts always with cents, as the approved words write them ("$425.00").
  function cents(c) { return '$' + Math.floor(c / 100).toLocaleString('en-US') + '.' + String(c % 100).padStart(2, '0'); }
  // What the client says yes to with the deposit's box: the amounts, the refund rule and the consent's words.
  function termsOf(p) {
    return p && p.kind === 'deposit' ? JSON.stringify([p.nowCents, p.laterCents, p.refundHoursBefore, p.consentVersion, p.consentWords]) : '';
  }
  /* What is paid when booking (the price's "pay"): the pay step's words, and the button's. */
  function drawPay(pay) {
    payInfo = pay && (pay.kind === 'full' || pay.kind === 'deposit') && pay.nowCents > 0 ? pay : null;
    // A yes is to the terms it was given for: new amounts or words untick the box, and need a new tick.
    var terms = termsOf(payInfo);
    if (terms !== payTerms) { payTerms = terms; payOkFor = null; $('#bk-pay-ok').checked = false; }
    var box = $('[data-pay]', main), btn = $('[data-book]', main);
    if (BOOK_WORDS === null) BOOK_WORDS = btn.textContent;
    box.hidden = payInfo === null;
    $('[data-pay-full]', box).hidden = !payInfo || payInfo.kind !== 'full';
    $('[data-pay-deposit]', box).hidden = !payInfo || payInfo.kind !== 'deposit';
    btn.textContent = payInfo ? words('pay-button').split('{amount}').join(cents(payInfo.nowCents)) : BOOK_WORDS;
    if (!payInfo || payInfo.kind !== 'deposit') return;
    setAll('pay-now', cents(payInfo.nowCents));
    setAll('pay-later', cents(payInfo.laterCents));
    setAll('pay-consent', payInfo.consentWords || '');
    $('[data-pay-refund]', box).textContent = payInfo.refundHoursBefore === null ? words('pay-keep')
      : words('pay-refund').split('{hours}').join(String(payInfo.refundHoursBefore));
  }
  function length(min) {
    if (!min) return '';
    var h = Math.floor(min / 60), m = min % 60;
    return (h ? h + ' ' + words('hours') : '') + (h && m ? ' ' : '') + (m ? m + ' ' + words('minutes') : '');
  }
  function tz() { return page && page.timeZone ? page.timeZone : 'America/New_York'; }
  function dayLabel(ms) { return new Intl.DateTimeFormat('en-US', { timeZone: tz(), weekday: 'short', month: 'short', day: 'numeric' }).format(ms); }
  function timeLabel(ms) { return new Intl.DateTimeFormat('en-US', { timeZone: tz(), hour: 'numeric', minute: '2-digit' }).format(ms); }
  function fullLabel(ms) {
    return new Intl.DateTimeFormat('en-US', { timeZone: tz(), weekday: 'long', month: 'long', day: 'numeric' }).format(ms) + words('at') + timeLabel(ms);
  }
  function zoneName() {
    try {
      var p = new Intl.DateTimeFormat('en-US', { timeZone: tz(), timeZoneName: 'long' }).formatToParts(Date.now());
      for (var i = 0; i < p.length; i++) if (p[i].type === 'timeZoneName') return p[i].value;
    } catch (e) { /* the zone's own id below */ }
    return tz();
  }

  // ---- step 1: the times (a row of days, and the picked day's times) -------------------------------------------------------------
  function drawDays() {
    var days = (fitting || page.days || []).filter(function (d) { return d.times && d.times.length; });
    var tabsBox = $('[data-day-tabs]', main);
    var box = $('[data-days]', main);
    if (tabsBox) tabsBox.textContent = '';
    box.textContent = '';
    var any = days.length > 0;
    // Keep activeDayDate aligned with pickedTime (if any), else first open day.
    if (pickedTime !== null) {
      for (var i = 0; i < days.length; i++) {
        if (days[i].times.indexOf(pickedTime) >= 0) { activeDayDate = days[i].date; break; }
      }
    }
    if (!activeDayDate || !days.some(function (d) { return d.date === activeDayDate; })) {
      activeDayDate = any ? days[0].date : null;
    }
    days.forEach(function (d) {
      var isActive = d.date === activeDayDate;
      var hasPicked = pickedTime !== null && d.times.indexOf(pickedTime) >= 0;
      if (tabsBox) {
        var dp = shortDayParts(d.times[0]);
        var tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'bk-day-tab' + (isActive ? ' is-active' : '') + (hasPicked ? ' has-picked' : '');
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', String(isActive));
        var wk = document.createElement('span'); wk.className = 'bk-dt-wk'; wk.textContent = dp.wk; tab.appendChild(wk);
        var dy = document.createElement('span'); dy.className = 'bk-dt-num'; dy.textContent = dp.dy; tab.appendChild(dy);
        var mo = document.createElement('span'); mo.className = 'bk-dt-mo'; mo.textContent = dp.mo; tab.appendChild(mo);
        tab.addEventListener('click', function () { activeDayDate = d.date; drawDays(); });
        tabsBox.appendChild(tab);
      }
      var row = document.createElement('div');
      row.className = 'bk-day ' + (isActive ? 'bk-day-active' : 'bk-day-inactive');
      var h = document.createElement('h3'); h.textContent = dayLabel(d.times[0]); row.appendChild(h);
      var list = document.createElement('div'); list.className = 'bk-times';
      d.times.forEach(function (t) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'bk-time';
        b.textContent = timeLabel(t); b.setAttribute('aria-pressed', String(t === pickedTime));
        b.setAttribute('data-time', String(t));
        b.addEventListener('click', function () {
          pickedTime = t; activeDayDate = d.date; say(null); drawDays(); drawSummary();
          // A weekend day may add its fee: the price is asked again for the time picked.
          if (page.dayFees && mainId) changed(); else saveSoon();
        });
        list.appendChild(b);
      });
      row.appendChild(list); box.appendChild(row);
    });
    if (tabsBox) tabsBox.hidden = !any;
    $('[data-none]', main).hidden = any;
    drawSummary();
  }

  // ---- step 2: the services, the questions and the price -----------------------------------------------------------------
  function servicesOf(parent) { return (page.services || []).filter(function (s) { return (s.parentId || null) === parent; }); }
  function pickedIds() { return mainId ? [mainId].concat(Object.keys(addOns).filter(function (k) { return addOns[k]; })) : []; }

  function drawServices() {
    var box = $('[data-services]', main);
    box.textContent = '';
    servicesOf(null).forEach(function (s) {
      var selected = s.id === mainId;
      var lab = document.createElement('label');
      lab.className = 'bk-svc' + (selected ? ' is-selected' : '');
      var r = document.createElement('input'); r.type = 'radio'; r.name = 'bk-main'; r.value = s.id; r.checked = selected;
      r.addEventListener('change', function () { mainId = s.id; addOns = {}; lastTotalText = ''; drawServices(); drawSummary(); changed(); });
      lab.appendChild(r);
      var t = document.createElement('span'); t.className = 'bk-svc-name'; t.textContent = s.name; lab.appendChild(t);
      var f = document.createElement('span'); f.className = 'bk-svc-fee'; f.textContent = money(s.feeCents) + (s.minutes ? ' · ' + length(s.minutes) : ''); lab.appendChild(f);
      if (s.description) { var d = document.createElement('span'); d.className = 'bk-svc-desc'; d.textContent = s.description; lab.appendChild(d); }
      box.appendChild(lab);
      var kids = servicesOf(s.id);
      if (selected && kids.length) {
        var add = document.createElement('div'); add.className = 'bk-addons';
        var p = document.createElement('p'); p.className = 'bk-note'; p.textContent = words('addons'); add.appendChild(p);
        kids.forEach(function (a) {
          var l = document.createElement('label'); l.className = 'bk-check';
          var c = document.createElement('input'); c.type = 'checkbox'; c.value = a.id; c.checked = !!addOns[a.id];
          // An add-on can bring its own price questions: show (or drop) them before the price is asked again.
          c.addEventListener('change', function () { addOns[a.id] = c.checked; drawAsks(); drawSummary(); changed(); });
          l.appendChild(c);
          var n = document.createElement('span'); n.textContent = ' ' + a.name + ' · ' + money(a.feeCents); l.appendChild(n);
          add.appendChild(l);
        });
        box.appendChild(add);
      }
    });
    drawAsks();
    drawSummary();
  }

  function asksNeeded() {
    var need = {};
    pickedIds().forEach(function (id) {
      (page.services || []).forEach(function (s) { if (s.id === id) (s.asks || []).forEach(function (a) { need[a] = true; }); });
    });
    return need;
  }
  function drawAsks() {
    var need = asksNeeded();
    var shown = false;
    ['squareFeet', 'yearBuilt', 'foundation'].forEach(function (k) {
      // On the inspector's own form (book-form.js) a box may already stand under their words: it isn't asked twice.
      var el = $('[data-ask="' + k + '"]', main), here = need[k] && !!$('input', el); el.hidden = !here; shown = shown || here;
    });
    var qbox = $('[data-questions]', main);
    var keep = {};
    all('[data-q]', qbox).forEach(function (el) { keep[el.getAttribute('data-q')] = el; });
    qbox.textContent = '';
    (page.questions || []).forEach(function (q) {
      if (!need[q.id]) return;
      shown = true;
      var el = keep[q.id];
      if (!el) {
        el = document.createElement('label'); el.setAttribute('data-q', q.id); el.setAttribute('data-kind', q.kind);
        el.appendChild(document.createTextNode(q.name + ' '));
        var input;
        if (q.kind === 'yes_no') {
          input = document.createElement('select');
          [['', ''], ['yes', words('yes')], ['no', words('no')]].forEach(function (o) {
            var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; input.appendChild(op);
          });
        } else {
          input = document.createElement('input'); input.type = 'number'; input.inputMode = 'numeric'; input.min = '0'; input.max = '1000';
        }
        input.addEventListener('change', changed);
        el.appendChild(input);
      }
      qbox.appendChild(el);
    });
    $('[data-asks]', main).hidden = !shown;
  }
  function intIn(id, lo, hi) {
    var v = $('#' + id).value.trim();
    if (!/^\d+$/.test(v)) return null;
    var n = Number(v);
    return n >= lo && n <= hi ? n : null;
  }
  function facts() {
    var need = asksNeeded(), f = {};
    if (need.squareFeet) { var sq = intIn('bk-sqft', 1, 1000000); if (sq !== null) f.squareFeet = sq; }
    if (need.yearBuilt) { var yr = intIn('bk-year', 1600, 2200); if (yr !== null) f.yearBuilt = yr; }
    if (need.foundation) { var fd = $('#bk-found').value.trim(); if (fd) f.foundation = fd.slice(0, 40); }
    var zip = $('#bk-zip').value.trim();
    if (zip) f.zip = zip.slice(0, 10);
    all('[data-q]', main).forEach(function (el) {
      var id = el.getAttribute('data-q'), input = el.lastChild, v = String(input.value || '').trim();
      if (el.getAttribute('data-kind') === 'yes_no') {
        if (v === 'yes' || v === 'no') { f.yesNo = f.yesNo || {}; f.yesNo[id] = v === 'yes'; }
      } else if (/^\d+$/.test(v) && Number(v) <= 1000) { f.counts = f.counts || {}; f.counts[id] = Number(v); }
    });
    return f;
  }

  // The price shown is for exactly these choices (services and facts), or there is none: a change hides the old
  // total at once, and Book waits until a price for the current choices has come back.
  // pending: the price being asked for pendingKey's choices; it settles true when that price came back.
  var asked = 0, quotedFor = null, pending = null, pendingKey = null;
  function choicesKey() { return JSON.stringify([pickedIds(), facts(), code, page && page.dayFees ? pickedTime : null]); }
  // The choices whose home is larger than any the inspector has a price for: said, and never booked at a guess.
  var tooLargeFor = null;
  function drawSize(most) {
    $('[data-size]', main).hidden = most === null;
    if (most === null) return;
    setAll('most', most.toLocaleString('en-US'));
    lastTotalText = words('ask');
    $('[data-quote]', main).hidden = true;
    drawSummary();
  }
  // The code's line under the price: on (it took money off), off (it took nothing off these choices), or none.
  var codeSay = function (which) { all('[data-code-say]', main).forEach(function (el) { el.hidden = el.getAttribute('data-code-say') !== which; }); };
  function changed() {
    say(null);
    quotedFor = null;
    // The old total stays where it is (nothing on the page jumps) but is marked as updating: it's not this price.
    var box = $('[data-quote]', main);
    box.classList.add('bk-pending'); box.setAttribute('aria-busy', 'true');
    var ids = pickedIds();
    if (!ids.length || preview) {
      if (preview) { drawQuote(sampleQuote()); drawTravel(null); quotedFor = choicesKey(); }
      pending = null; pendingKey = null;
      return Promise.resolve(quotedFor !== null);
    }
    var mine = ++asked;
    var f = facts(), key = choicesKey();
    pendingKey = key;
    // Waited for only while it's on its way: once it settles it's forgotten, so a failed price is asked for again
    // on the next try (Codex on site PR 64).
    var q = { action: 'quote', slug: slug, serviceIds: ids, facts: f };
    if (code) q.discountCode = code;
    if (page.dayFees && pickedTime !== null) q.startsAt = pickedTime;
    codeSay(null);
    var thisOne = call(q).then(function (r) {
      var priced = mine === asked && r.status === 200 && !!r.body.quote;
      if (priced) {
        tooLargeFor = null; drawSize(null);
        drawQuote(r.body.quote); quotedFor = key;
        drawTravel(r.body.travel || null, f.zip);
        drawPay(r.body.pay || null);
        setAll('code', code || '');
        codeSay(!code ? null : r.body.quote.discount === true ? 'on' : 'off');
      }
      if (mine === asked && r.status === 409 && r.body.error === 'size') { tooLargeFor = key; drawSize(r.body.most); }
      if (pending === thisOne) { pending = null; pendingKey = null; }
      return priced;
    });
    pending = thisOne;
    var from = (page.days && page.days[0] && page.days[0].date) || null;
    if (!from) { saveSoon(); return pending; }
    call({ action: 'times', slug: slug, serviceIds: ids, from: from, days: 14, facts: f }).then(function (r) {
      if (mine !== asked || r.status !== 200 || !r.body.days) return;
      fitting = r.body.days;
      var still = pickedTime !== null && fitting.some(function (d) { return (d.times || []).indexOf(pickedTime) >= 0; });
      var lost = pickedTime !== null && !still;
      if (lost) { pickedTime = null; if (page.dayFees) changed(); say('moved'); }
      drawDays();
    });
    saveSoon();
    return pending;
  }
  /* A fee by the mile (the server works out the miles, in a straight line, and what they add): said under the total,
     or said to be left out when the home's ZIP code isn't known yet or couldn't be placed. */
  function drawTravel(t, zip) {
    var which = !t ? '' : typeof t.miles === 'number' ? (t.cents > 0 ? 'fee' : 'free') : zip ? 'unknown' : 'zip';
    [].forEach.call(main.querySelectorAll('[data-travel]'), function (p) { p.hidden = p.getAttribute('data-travel') !== which; });
    if (which === 'fee' || which === 'free') { setAll('miles', String(t.miles)); setAll('travel', money(t.cents || 0)); }
  }
  function drawQuote(q) {
    var box = $('[data-quote]', main), list = $('[data-lines]', box);
    list.textContent = '';
    (q.lines || []).forEach(function (l) {
      var li = document.createElement('li');
      var n = document.createElement('span'); n.textContent = l.name; li.appendChild(n);
      var c = document.createElement('span'); c.textContent = money(l.cents); li.appendChild(c);
      list.appendChild(li);
    });
    var tot = money(q.totalCents || 0);
    lastTotalText = tot;
    setAll('total', tot);
    box.hidden = false;
    box.classList.remove('bk-pending'); box.removeAttribute('aria-busy');
    drawSummary();
  }

  // ---- step 3: the details, the draft, and booking ------------------------------------------------------------------------
  function val(id) { var v = $('#' + id).value.trim(); return v === '' ? null : v; }
  function details() {
    return {
      client: { name: val('bk-name'), email: val('bk-email'), phone: val('bk-phone'), smsOk: $('#bk-sms').checked },
      agent: { name: val('bk-agent-name'), email: val('bk-agent-email'), phone: val('bk-agent-phone') },
      property: { street: val('bk-street'), unit: val('bk-unit'), city: val('bk-city'), state: val('bk-state'), zip: val('bk-zip') },
      notes: val('bk-notes'),
    };
  }
  var saveTimer = null;
  function saveSoon() {
    if (preview) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 1500);
  }
  function save() {
    if (saving) { saveSoon(); return; }
    var d = details();
    if (pickedTime === null && !(d.client.email && /@/.test(d.client.email))) return;
    saving = true;
    var body = { action: 'save', slug: slug, serviceIds: pickedIds(), facts: facts(), details: d };
    withAnswers(body);
    if (code) body.discountCode = code;
    if (draftKey) body.draftKey = draftKey;
    call(body).then(function (r) {
      saving = false;
      if (r.status === 200 && r.body.draftKey) {
        draftKey = r.body.draftKey;
        if (!savedOnce) { savedOnce = true; $('[data-saved]', main).hidden = false; }
      }
    });
  }
  // The answers to the questions only this inspector asks, by the question's id: the server knows their words. The home's
  // size and year go along where their form asks them, whether or not they change the price.
  function withAnswers(body) {
    if (!window.BookForm) return;
    var a = window.BookForm.answers();
    if (Object.keys(a).length) body.answers = a;
    if (!page || !page.form) return;
    var home = {}, sq = $('#bk-sqft').value.trim(), yr = $('#bk-year').value.trim(), fd = $('#bk-found').value.trim();
    if (sq) home.sqft = sq.slice(0, 40);
    if (yr) home.year = yr.slice(0, 40);
    if (fd) home.foundation = fd.slice(0, 40);
    if (Object.keys(home).length) body.home = home;
  }
  // What's wrong with the form as it stands now, or null: checked when Book is pressed and again just before sending.
  function problem(d) {
    if (pickedTime === null || !mainId) return 'pick';
    if (!d.client.name || !d.client.email || !d.property.street || !d.property.city || !d.property.state || !d.property.zip) return 'missing';
    if (d.client.smsOk && !d.client.phone) return 'phone';
    if (window.BookForm && window.BookForm.missing()) return 'asked';
    return null;
  }
  // While a booking is on its way, the code can't change under it (Codex on #124): the booking goes with the code its
  // price was asked for.
  function lockBooking(btn, on) {
    btn.disabled = on;
    $('#bk-code').disabled = on; $('[data-apply]', main).disabled = on;
  }
  function book() {
    if (preview) return;
    var first = problem(details());
    if (first) { say(first); return; }
    // A code typed but not applied goes with the booking too: applied now, so its price is the one waited for.
    if (typedCode() !== code) { code = typedCode(); if (!code) codeSay(null); changed(); }
    // Never book against a price for other choices (or none). A price already on its way for these choices (the last
    // field's change, as Book is pressed) is waited for; otherwise it's asked for. If it can't be had, say so.
    var key = choicesKey();
    var ready = quotedFor === key ? Promise.resolve(true) : (pendingKey === key && pending ? pending : changed());
    var btn = $('[data-book]', main);
    lockBooking(btn, true);
    $('[data-pay-open-box]', main).hidden = true;
    // The address the confirmation goes to is kept before the new tab opens: a tab takes a copy of this tab's storage as it
    // opens, never later. (It never goes in an address.)
    // A price still on its way may turn out to need payment, and the tab can only be opened now, in the click: so a tab is
    // reserved whenever payment is due or not yet known, and closed again if the answer needs none.
    var mayPay = !!payInfo || quotedFor !== key;
    if (mayPay && val('bk-email')) { try { sessionStorage.setItem('bk-email', val('bk-email')); } catch (e) { /* none kept: the line is worded without it */ } }
    if (mayPay) openPayTab(); else closePayTab();
    ready.then(function (priced) {
      if (!priced || quotedFor !== choicesKey()) {
        closePayTab(); lockBooking(btn, false); say(tooLargeFor === choicesKey() ? null : 'price');
        if (tooLargeFor === choicesKey()) $('[data-size]', main).scrollIntoView({ block: 'center' });
        return;
      }
      // The form may have changed while the price was on its way (the text box unticked, a new phone): send what it
      // says now, checked again (Codex on site PR 64).
      var d = details(), now = problem(d);
      if (now) { closePayTab(); lockBooking(btn, false); say(now); return; }
      if (!payInfo) closePayTab();
      // A deposit: the client's yes to the balance on their card, in the words the server keeps.
      if (payInfo && payInfo.kind === 'deposit' && !($('#bk-pay-ok').checked && payOkFor === termsOf(payInfo))) { closePayTab(); lockBooking(btn, false); say('consent'); return; }
      send(d, btn);
    });
  }
  function send(d, btn) {
    var body = { action: 'book', slug: slug, serviceIds: pickedIds(), facts: facts(), details: d, startsAt: pickedTime };
    withAnswers(body);
    // "You're booked" repeats what was sent, whatever is changed on the form while the answer is on its way.
    var sent = booked;
    if (code) body.discountCode = code;
    if (draftKey) body.draftKey = draftKey;
    if (d.client.smsOk) body.smsConsentVersion = SMS_CONSENT_VERSION;
    if (payInfo && payInfo.kind === 'deposit') body.depositConsent = payInfo.consentVersion;
    call(body).then(function (r) {
      // Paying: on to Stripe's own page (its address only: never anywhere else).
      if (r.status === 200 && r.body.state === 'pay' && /^https:\/\/checkout\.stripe\.com\//.test(String(r.body.url || ''))) {
        // The address the confirmation goes to, for the booked screen when the client comes back (this tab only).
        try { sessionStorage.setItem('bk-email', d.client.email); } catch (e) { /* none kept: the line leaves it out */ }
        leave(r.body.url);
        return;
      }
      closePayTab();
      lockBooking(btn, false);
      if (r.status === 400 && r.body.error === 'consent') { say('consent'); return; }
      if (r.status === 502 && r.body.error === 'pay') { say('pay'); return; }
      if (r.status === 200 && r.body.state === 'booked') {
        setAll('when', fullLabel(r.body.startsAt));
        setAll('email', d.client.email);
        drawBooked(sent);
        if (window.InspectorFace) window.InspectorFace.line($('[data-who]', main), r.body.inspector);
        answer('booked');
        return;
      }
      if (r.status === 409 && r.body.error === 'taken') {
        pickedTime = null;
        if (Array.isArray(r.body.days)) {
          var fresh = r.body.days;
          fitting = (fitting || page.days || []).map(function (day) {
            var match = fresh.filter(function (f) { return f.date === day.date; })[0];
            return match || day;
          });
        }
        drawDays(); say('taken'); return;
      }
      if (r.status === 404) { answer('gone'); return; }
      if (r.status === 429) { answer('slow'); return; }
      if (r.status === 400 && r.body.error === 'details') { say((r.body.missing || []).indexOf('client.phone') >= 0 ? 'phone' : 'missing'); return; }
      say('failed');
    });
  }

  // ---- "Ask a question" (Spex Business, piece 3): hidden, and asking no server, until spex-biz.js says on ---------------
  // The only place this form's server calls are written: the booking function's ask_token and ask actions. A change in
  // their shape is a change in this one adapter. ask_token {slug} -> {token, bits}; ask {slug, token, pow, name?, email,
  // message, website} -> {state:"sent"} (the same answer when the server quietly drops it, so the page can't be probed).
  var askApi = {
    token: function () { return call({ action: 'ask_token', slug: slug }); },
    send: function (token, pow, v) {
      var b = { action: 'ask', slug: slug, token: token, pow: pow, email: v.email, message: v.message, website: v.website };
      if (v.name) b.name = v.name;
      return call(b);
    },
    // What an answer means: 'sent', 'gone' (the page is off), or 'down' (anything else, a limit included).
    outcome: function (r) {
      if (r.status === 200 && r.body && r.body.state === 'sent') return 'sent';
      if (r.status === 404) return 'gone';
      return 'down';
    },
  };
  var MIN_TOKEN_AGE = 5000, TOKEN_LIFE = 50 * 60 * 1000;   // the server wants a token 4 s to 1 h old
  var askToken = null;   // {token, bits, at} once fetched
  function askSay(which) { all('[data-qsay]', main).forEach(function (el) { el.hidden = el.getAttribute('data-qsay') !== which; }); }
  function askFresh() {
    if (askToken && Date.now() - askToken.at < TOKEN_LIFE) return Promise.resolve(askToken);
    return askApi.token().then(function (r) {
      var b = r.body || {};
      if (r.status !== 200 || typeof b.token !== 'string' || !(b.bits >= 0)) return null;
      askToken = { token: b.token, bits: b.bits, at: Date.now() };
      return askToken;
    });
  }
  function askStart() {
    if (!window.SpexBiz || !window.SpexBiz.on || preview || !window.InspyxPow) return;
    var box = $('[data-qform]', main), form = $('[data-qform-form]', box), send = $('[data-qform-send]', form);
    box.hidden = false;
    // The token is fetched when the section is opened, so its first seconds pass while the person types.
    $('[data-qform-box]', box).addEventListener('toggle', function () { if (this.open) askFresh(); });
    var busy = false;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      if (!form.checkValidity()) { form.reportValidity(); return; }
      busy = true; send.disabled = true; form.setAttribute('aria-busy', 'true'); askSay(null);
      var v = { name: val('ask-name'), email: $('#ask-email').value.trim(), message: $('#ask-message').value.trim(), website: $('#ask-site').value };
      var end = function (which) {
        busy = false; send.disabled = false; form.removeAttribute('aria-busy');
        if (which === 'gone') { state('gone'); return; }
        if (which === 'sent') { $('[data-qform-fields]', form).hidden = true; $('#ask-message').value = ''; }
        askSay(which);
      };
      askFresh().then(function (t) {
        if (!t) { end('down'); return; }
        var wait = Math.max(0, MIN_TOKEN_AGE - (Date.now() - t.at));
        setTimeout(function () {
          window.InspyxPow.find(t.token, v.email, t.bits, function (pow) {
            askApi.send(t.token, pow, v).then(function (r) {
              askToken = null;   // a token works once
              end(askApi.outcome(r));
            });
          });
        }, wait);
      });
    });
  }

  // A link from Spex's reply (?at=<utc ms>&svc=<service id>): that service and time are picked when the page opens.
  function preselect() {
    var at = Number((location.search.match(/[?&]at=(\d{10,15})(?:&|$)/) || [])[1] || 0);
    var svc = (location.search.match(/[?&]svc=([A-Za-z0-9_-]{1,64})(?:&|$)/) || [])[1] || null;
    var main1 = svc ? servicesOf(null).filter(function (s) { return s.id === svc; })[0] : null;
    if (main1) mainId = main1.id;
    var days = page.days || [];
    if (at && days.some(function (d) { return (d.times || []).indexOf(at) >= 0; })) pickedTime = at;
    if (!main1 && pickedTime === null) return false;
    drawServices(); drawDays();
    return !!main1;
  }

  // ---- the page -------------------------------------------------------------------------------------------------------
  /* What their own website tells beside its prices, in its own words: fees and rules, where they work, answers, what
     clients said, and about them. On their own site (a frame) it is all around the page already. */
  function drawAbout(a) {
    var box = $('[data-about]', main), any = false;
    var el = function (tag, text) { var e = document.createElement(tag); e.textContent = text; return e; };
    var part = function (name, list, into, make) {
      var sec = $('[data-about-part="' + name + '"]', box), on = !framed && !!list && list.length > 0;
      sec.hidden = !on;
      if (!on) return;
      any = true;
      var to = $(into, sec); to.textContent = '';
      list.forEach(function (x) { to.appendChild(make(x)); });
    };
    a = a || {};
    part('fees', a.fees, 'ul', function (x) { return el('li', x); });
    part('areas', a.areas, 'ul', function (x) { return el('li', x); });
    part('faq', a.faq, 'div', function (x) { var d = document.createElement('details'); d.appendChild(el('summary', x.q)); d.appendChild(el('p', x.a)); return d; });
    part('reviews', a.reviews, 'div', function (x) { var q = document.createElement('blockquote'); q.appendChild(el('p', x.text)); q.appendChild(el('cite', x.by)); return q; });
    var about = $('[data-about-part="about"]', box); about.hidden = framed || !a.about;
    if (!about.hidden) { any = true; $('p', about).textContent = a.about; }
    box.hidden = !any;
    var more = $('[data-foot-more]', main), said = [a.address, a.phone, a.email, a.license ? words('license').split('{n}').join(a.license) : null].concat(a.associations || []).filter(Boolean);
    more.hidden = said.length === 0; more.textContent = said.join(' · ');
  }

  var askStarted = false;
  function show(p) {
    page = p;
    setAll('company', (p.inspector && (p.inspector.company || p.inspector.name)) || '');
    setAll('inspector', (p.inspector && p.inspector.company && p.inspector.name) ? p.inspector.name : '');
    setAll('zone', zoneName());
    if (window.BookLook) window.BookLook.wear(main, p.look, p.inspector);
    if (window.BookForm) window.BookForm.wear(main, p.form || null, p.extra || null);
    document.title = $('h1', main.querySelector('[data-state="open"]')).textContent;
    drawAbout(p.about);
    drawDays(); drawServices();
    // Their own form asks for a code only where theirs does.
    $('[data-code]', main).hidden = !(p.services && p.services.length) || (!!p.form && !$('.cf [data-code]', main));
    state('open');
    drawSummary();
    if (!askStarted) { askStarted = true; askStart(); }
    if (!preview && preselect()) changed();
  }
  function sample() {
    var day = 86400000, base = Date.UTC(2026, 11, 2, 14);
    return {
      state: 'open', timeZone: 'America/New_York', inspector: { name: 'Marco Rivera', company: 'Rivera Home Inspections' },
      services: [
        { id: 'home', name: 'Full home inspection', description: 'Every system, top to bottom, with photos.', feeCents: 45000, minutes: 180, parentId: null, asks: ['squareFeet'] },
        { id: 'radon', name: 'Radon test', description: '', feeCents: 15000, minutes: 30, parentId: 'home', asks: [] },
        { id: 'wdo', name: 'Termite (WDO) inspection', description: '', feeCents: 9500, minutes: 30, parentId: 'home', asks: [] },
      ],
      questions: [],
      days: [0, 1, 2].map(function (n) { return { date: '2026-12-0' + (2 + n), times: [base + n * day, base + n * day + 3 * 3600000] }; }),
    };
  }
  function sampleQuote() {
    var lines = [{ kind: 'service', id: 'home', name: 'Full home inspection', cents: 45000 }];
    if (addOns.radon) lines.push({ kind: 'add_on', id: 'radon', name: 'Radon test', cents: 15000 });
    if (addOns.wdo) lines.push({ kind: 'add_on', id: 'wdo', name: 'Termite (WDO) inspection', cents: 9500 });
    return { lines: lines, totalCents: lines.reduce(function (s, l) { return s + l.cents; }, 0) };
  }

  ['bk-name', 'bk-email', 'bk-phone', 'bk-street', 'bk-city', 'bk-state', 'bk-zip', 'bk-agent-name', 'bk-agent-email', 'bk-agent-phone', 'bk-notes'].forEach(function (id) {
    var el = $('#' + id);
    el.addEventListener('change', saveSoon);
    el.addEventListener('input', function () { drawSummary(); });
  });
  // The inspector's own questions (book-form.js) are kept too.
  main.addEventListener('change', function (e) { if (e.target.closest('.cf')) saveSoon(); });
  ['bk-sqft', 'bk-year', 'bk-found', 'bk-zip'].forEach(function (id) { $('#' + id).addEventListener('change', changed); });
  $('[data-book]', main).addEventListener('click', book);
  $('#bk-pay-ok').addEventListener('change', function () { payOkFor = this.checked ? payTerms : null; });
  // Apply (or Enter in the box): the code as typed, the server's spaces rule aside; an empty box takes it off.
  function typedCode() { var typed = $('#bk-code').value.trim().slice(0, 60); return typed === '' ? null : typed.toUpperCase(); }
  function applyCode() {
    var next = typedCode();
    if (next === code && quotedFor === choicesKey()) return;
    code = next;
    if (!code) codeSay(null);
    changed();
  }
  $('[data-apply]', main).addEventListener('click', applyCode);
  $('#bk-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyCode(); } });

  if (preview) {
    $('[data-preview]', main).hidden = false;
    $('[data-book]', main).disabled = true;
    show(sample());
    mainId = 'home'; addOns = { radon: true }; pickedTime = page.days[0].times[0];
    drawServices(); drawDays(); drawQuote(sampleQuote());
    [['bk-name', 'Jordan Lee'], ['bk-email', 'jordan@example.com'], ['bk-phone', '(512) 555-0142'], ['bk-street', '1842 Willow Creek Dr'],
      ['bk-unit', 'Apt 103'], ['bk-city', 'Austin'], ['bk-state', 'TX'], ['bk-zip', '78704'], ['bk-sqft', '1850']].forEach(function (p) { $('#' + p[0]).value = p[1]; });
    return;
  }
  if (!slug) { state('gone'); return; }
  // Back from Stripe's page: paid (?paid=<its page>) or not (?unpaid=1). The address is put back as it was.
  var paidSession = (location.search.match(/[?&]paid=(cs_[A-Za-z0-9_]{1,250})(?:&|$)/) || [])[1] || null;
  // A payment not yet settled is kept for this tab until the server says booked or not paid, so a reload goes on
  // waiting for it instead of offering the form (and a second payment).
  var PENDING = 'bk-paying-' + slug;
  var pendingPay = function (v) {
    try { if (v) sessionStorage.setItem(PENDING, v); else sessionStorage.removeItem(PENDING); return !v || sessionStorage.getItem(PENDING) === v; } catch (e) { return false; }
  };
  // Kept nowhere else (the browser refuses storage): the address keeps ?paid= instead, so a reload still finds it.
  var held = true;
  if (paidSession) held = pendingPay(paidSession);
  else if (/[?&]unpaid=1(?:&|$)/.test(location.search)) pendingPay(null);
  else { try { var kept = sessionStorage.getItem(PENDING); if (kept && /^cs_[A-Za-z0-9_]{1,250}$/.test(kept)) paidSession = kept; } catch (e) { /* none */ } }
  var unpaid = /[?&]unpaid=1(?:&|$)/.test(location.search);
  if ((paidSession && held) || unpaid) { try { history.replaceState(null, '', location.pathname); } catch (e) { /* an old browser keeps it */ } }
  // The page first (the company's name and time zone), then what Stripe said of the payment.
  function paidBack(tries) {
    call({ action: 'paid', slug: slug, session: paidSession }).then(function (r) {
      if (r.status === 200 && r.body.state === 'booked') {
        pendingPay(null);
        setAll('when', fullLabel(r.body.startsAt));
        var email = null;
        try { email = sessionStorage.getItem('bk-email'); } catch (e) { /* none */ }
        setAll('email', email || '');
        all('[data-booked-email]', main).forEach(function (el) { el.hidden = !email; });
        all('[data-booked-noemail]', main).forEach(function (el) { el.hidden = !!email; });
        if (window.InspectorFace) window.InspectorFace.line($('[data-who]', main), r.body.inspector);
        state('booked');
        window.scrollTo(0, 0);
        return;
      }
      // Only Stripe's own "not paid" reopens the form. Still paying, or no clear answer (a timeout, the server or
      // Stripe down): the money may still land, so the form, and a second payment, is never offered on a guess.
      if (r.status === 200 && r.body.state === 'unpaid') { pendingPay(null); state('open'); say('unpaid'); return; }
      if (tries > 0) { state('paying'); setTimeout(function () { paidBack(tries - 1); }, 3000); return; }
      $('[data-check-again]', main).disabled = false;
      state('still-paying');
    });
  }
  // "?as=" is the inspector looking at one of the three ways their page can look (their settings' "See your page").
  var askPage = { action: 'page', slug: slug }, as = (location.search.match(/[?&]as=(site|copy|plain)(?:&|$)/) || [])[1];
  if (as) askPage.as = as;
  function openPage(then) {
    call(askPage).then(function (r) {
      if (r.status === 200 && r.body.state === 'open') { show(r.body); then(); return; }
      if (r.status === 404) { state('gone'); return; }
      if (r.status === 429) { state('slow'); return; }
      state('down');
    });
  }
  $('[data-check-again]', main).addEventListener('click', function () { this.disabled = true; state('paying'); paidBack(10); });
  if (paidSession) { state('paying'); openPage(function () { state('paying'); paidBack(10); }); return; }
  if (unpaid) { openPage(function () { say('unpaid'); }); return; }
  call(askPage).then(function (r) {
    if (r.status === 200 && r.body.state === 'open') { show(r.body); return; }
    if (r.status === 404) { state('gone'); return; }
    if (r.status === 429) { state('slow'); return; }
    state('down');
  });
})();

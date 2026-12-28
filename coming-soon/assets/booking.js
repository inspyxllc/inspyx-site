/* Booking page settings (2026-11-23, job 2 of the lead's inspector review: the website sets up the whole business).
   The inspector's own booking page (inspyx.com/book/<slug>): on or off, its address, the hours it offers, and its
   limits; the same settings as the phone's Settings -> Booking hours.
   How: the sync function keeps them as one row (booking_settings, id "booking"), newest change wins, the phone's
   own row (inspyx-mobile lib/src/data/booking_settings.dart). This page pulls once, then what changed every half
   minute while in view. It writes the row whole, checked first against the server's twin rules
   (booking_row_rules.dart): an address of 3 to 40 lower-case letters, digits and single dashes, not a reserved one;
   a zone from the list; at most 28 spans, each on a 5-minute step, ending after it starts, none overlapping on its
   day; each limit within its range. An address is checked as free with the booking function's "slug" action
   (taking it is the synced row's own trigger on the server).
   This file says no words: the page holds every sentence. */
(function () {
  'use strict';
  var main = document.querySelector('[data-bkg]');
  var auth = window.InspyxAuth;
  if (!main || !auth) return;
  var DEADLINE = 20000, POLL = 30000;
  var KINDS = ['booking_settings', 'inspector_profile', 'price_services', 'booking_pay'];
  var ID = 'booking';
  var ZONES = ['America/New_York', 'America/Detroit', 'America/Indiana/Indianapolis', 'America/Kentucky/Louisville',
    'America/Chicago', 'America/Denver', 'America/Boise', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage',
    'Pacific/Honolulu', 'America/Puerto_Rico'];
  var RESERVED = ['admin', 'api', 'app', 'book', 'booking', 'bookings', 'help', 'inspyx', 'gablewalk', 'login', 'new', 'pay', 'sign',
    'signin', 'sms-consent', 'support', 'test', 'www'];
  var SLUG = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$/;
  var LIMITS = { maxPerDay: [1, 20], minNoticeHours: [0, 168], daysAhead: [1, 120], gapMinutes: [0, 240] };
  var DEFAULTS = { on: false, timeZone: 'America/New_York', maxPerDay: 2, minNoticeHours: 24, daysAhead: 60, gapMinutes: 30,
    week: [1, 2, 3, 4, 5].map(function (d) { return { day: d, from: '08:00', to: '17:00' }; }) };
  var MAX_SPANS = 28, STEP = 15;

  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var all = function (sel, el) { return [].slice.call((el || document).querySelectorAll(sel)); };
  var tpl = function (name) { return document.querySelector('template[data-t="' + name + '"]').content.firstElementChild.cloneNode(true); };
  var showOne = function (el, attr, which) { all('[' + attr + ']', el).forEach(function (x) { x.hidden = x.getAttribute(attr) !== which; }); };
  var words = (function () {
    var box = document.querySelector('template[data-t="words"]').content;
    return function (key) { var w = box.querySelector('[data-w="' + key + '"]'); return w ? w.textContent : ''; };
  })();

  // ---- the rows ---------------------------------------------------------------------------------------------------
  var me = null, rows = Object.create(null), point = null, loaded = false, failing = false, pulling = null;
  function take(r) {
    if (!r || KINDS.indexOf(r.kind) < 0 || typeof r.id !== 'string' || !r.data || r.data.ownerAccountId !== me) return;
    var k = r.kind + '/' + r.id, held = rows[k];
    if (!held || r.updated_at >= held.updated_at) rows[k] = r;
  }
  function exchange(push) {
    return auth.ask('sync', { push: push, after: point, limit: 500 }, DEADLINE).then(function (r) {
      if (r === null) { window.location.replace('/signin'); return null; }
      if (r.status !== 200 || !r.json || !Array.isArray(r.json.rows)) throw new Error('sync');
      r.json.rows.forEach(take);
      if (r.json.next) point = r.json.next;
      return r.json;
    });
  }
  function pull() {
    if (pulling) return pulling;
    var loop = function () { return exchange([]).then(function (a) { return a && a.more ? loop() : null; }); };
    pulling = loop().then(function () { loaded = true; failing = false; }, function () { failing = true; })
      .then(function () { pulling = null; shown(); });
    return pulling;
  }
  var standing = function (kind) {
    return Object.keys(rows).map(function (k) { return rows[k]; }).filter(function (r) {
      return r.kind === kind && r.deleted_at === null && r.data.deletedAt == null;
    }).map(function (r) { return r.data; });
  };
  var held = function () { var r = rows['booking_settings/' + ID]; return r && r.deleted_at === null ? r.data : null; };

  // ---- times ------------------------------------------------------------------------------------------------------
  var minutesOf = function (hhmm) {
    var m = /^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(hhmm || '');
    if (!m) return null;
    var v = Number(m[1]) * 60 + Number(m[2]);
    return v % 5 === 0 ? v : null;
  };
  var hhmmOf = function (min) { var h = Math.floor(min / 60), m = min % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; };
  var label = function (min) {
    var h = Math.floor(min / 60), m = min % 60, h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + (m === 0 ? '' : ':' + (m < 10 ? '0' : '') + m) + ' ' + words(h < 12 ? 'am' : 'pm');
  };
  function fillTimes(select, chosen, from, to) {
    select.textContent = '';
    for (var t = from; t <= to; t += STEP) {
      var o = document.createElement('option');
      o.value = hhmmOf(t); o.textContent = label(t);
      select.appendChild(o);
    }
    // A time from the phone on a 5-minute step off this list still shows as itself.
    if (chosen && !all('option', select).some(function (o) { return o.value === chosen; }) && minutesOf(chosen) !== null) {
      var extra = document.createElement('option');
      extra.value = chosen; extra.textContent = label(minutesOf(chosen));
      select.appendChild(extra);
    }
    if (chosen) select.value = chosen;
  }

  // ---- the form ---------------------------------------------------------------------------------------------------
  var form = $('[data-form]', main), daysBox = $('[data-days]', main);
  var field = function (name) { return $('[data-f="' + name + '"]', form); };
  var editing = false;   // the inspector has changed something not yet saved: a pull never overwrites it
  function readOnly() {
    var role = window.InspyxRole;
    return role && typeof role.setsCompanySettings === 'function' ? !role.setsCompanySettings() : document.documentElement.getAttribute('data-role') === 'inspector';
  }
  function canSeeMoney() {
    return document.documentElement.getAttribute('data-money') !== '0';
  }
  function applyReadOnly() {
    var ro = readOnly();
    if (ro) clearTimeout(slugTimer);
    $('[data-role-ro]', main).hidden = !ro;
    var how = $('.bkg-how', main);
    if (how) how.hidden = ro;
    all('input,select,textarea', form).forEach(function (el) { el.disabled = ro; });
    all('[data-remove]', form).forEach(function (b) { b.hidden = ro; });
    all('.bkg-day', form).forEach(function (li) {
      $('[data-add-span]', li).hidden = ro || !$('[data-open]', li).checked;
    });
    $('[data-save]', form).hidden = ro;
    if (payForm) {
      all('input,select,textarea', payForm).forEach(function (el) { el.disabled = ro; });
      if (!ro) pf('kind').forEach(function (r) { r.disabled = ready !== true && r.value !== 'off'; });
      $('[data-pay-save]', payForm).hidden = ro;
    }
  }

  function suggestSlug() {
    var p = standing('inspector_profile')[0] || {};
    var base = String(p.companyName || p.inspectorName || '').toLowerCase()
      .normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
    return SLUG.test(base) && RESERVED.indexOf(base) < 0 ? base : '';
  }
  function guessZone() {
    try { var z = Intl.DateTimeFormat().resolvedOptions().timeZone; return ZONES.indexOf(z) >= 0 ? z : DEFAULTS.timeZone; }
    catch (e) { return DEFAULTS.timeZone; }
  }

  function addSpan(dayLi, span) {
    var box = $('[data-spans]', dayLi), el = tpl('span');
    fillTimes($('[data-from]', el), span.from, 0, 24 * 60 - STEP);
    fillTimes($('[data-to]', el), span.to, STEP, 24 * 60 - 5);
    $('[data-remove]', el).addEventListener('click', function () { if (readOnly()) return; el.remove(); dayChanged(dayLi); changed(); });
    all('select', el).forEach(function (s) { s.addEventListener('change', function () { if (readOnly()) return; changed(); }); });
    box.appendChild(el);
  }
  function dayChanged(li) {
    var spans = all('.bkg-span', li).length;
    var open = $('[data-open]', li);
    if (spans === 0) open.checked = false;
    $('[data-closed]', li).hidden = open.checked;
    $('[data-spans]', li).hidden = !open.checked;
    $('[data-add-span]', li).hidden = readOnly() || !open.checked;
  }
  function drawDays(week) {
    daysBox.textContent = '';
    for (var d = 1; d <= 7; d++) {
      (function (day) {
        var li = tpl('day');
        li.dataset.day = String(day);
        $('[data-day-name]', li).textContent = words('day-' + day);
        var spans = week.filter(function (s) { return s.day === day; })
          .sort(function (a, b) { return minutesOf(a.from) - minutesOf(b.from); });
        spans.forEach(function (s) { addSpan(li, s); });
        var open = $('[data-open]', li);
        open.checked = spans.length > 0;
        open.addEventListener('change', function () {
          if (readOnly()) return;
          if (open.checked && all('.bkg-span', li).length === 0) addSpan(li, { from: '08:00', to: '17:00' });
          dayChanged(li); changed();
        });
        $('[data-add-span]', li).addEventListener('click', function () {
          if (readOnly()) return;
          var last = all('.bkg-span', li).pop();
          var after = last ? minutesOf($('[data-to]', last).value) + 60 : 8 * 60;
          var from = Math.min(after, 24 * 60 - 2 * 60), to = Math.min(from + 4 * 60, 24 * 60 - 5);
          from -= from % STEP; to -= to % STEP;
          addSpan(li, { from: hhmmOf(from), to: hhmmOf(to) });
          changed();
        });
        dayChanged(li);
        daysBox.appendChild(li);
      })(d);
    }
  }

  function fill(s) {
    field('on').checked = s.on === true;
    field('slug').value = s.slug || '';
    field('timeZone').value = ZONES.indexOf(s.timeZone) >= 0 ? s.timeZone : DEFAULTS.timeZone;
    Object.keys(LIMITS).forEach(function (k) { field(k).value = String(s[k]); });
    drawDays(Array.isArray(s.week) ? s.week : []);
    onText(); linkShown(s); applyReadOnly();
  }
  function read() {
    var week = [];
    all('.bkg-day', daysBox).forEach(function (li) {
      if (!$('[data-open]', li).checked) return;
      all('.bkg-span', li).forEach(function (el) {
        week.push({ day: Number(li.dataset.day), from: $('[data-from]', el).value, to: $('[data-to]', el).value });
      });
    });
    var out = { on: field('on').checked, slug: field('slug').value.trim().toLowerCase(), timeZone: field('timeZone').value, week: week };
    Object.keys(LIMITS).forEach(function (k) { out[k] = Number(field(k).value); });
    return out;
  }
  /* The server's rules, before sending: the first problem's words, or null. */
  function problem(s) {
    if (!SLUG.test(s.slug) || RESERVED.indexOf(s.slug) >= 0) return 'p-slug';
    if (s.week.length > MAX_SPANS) return 'p-spans';
    var byDay = {};
    for (var i = 0; i < s.week.length; i++) {
      var sp = s.week[i], a = minutesOf(sp.from), b = minutesOf(sp.to);
      if (a === null || b === null || b <= a) return 'p-order';
      var list = byDay[sp.day] || (byDay[sp.day] = []);
      if (list.some(function (x) { return a < x[1] && x[0] < b; })) return 'p-overlap';
      list.push([a, b]);
    }
    for (var k in LIMITS) {
      var v = s[k];
      if (!Number.isInteger(v) || v < LIMITS[k][0] || v > LIMITS[k][1]) return 'p-limits';
    }
    return null;
  }

  function onText() { showOne(form, 'data-on-text', field('on').checked ? 'on' : 'off'); }
  function linkShown(s) {
    var box = $('[data-link]', main), ok = s && SLUG.test(s.slug || '') && held() !== null && held().slug === s.slug;
    box.hidden = !ok;
    if (ok) { var url = bookUrl(s.slug); $('[data-link-a]', box).href = url; $('[data-link-a]', box).textContent = url.replace(/^https:\/\//, ''); }
    embedShown(s, ok);
    samplesShown();
  }
  // The two codes for an inspector's own website. Every value that goes into the markup is escaped, so a company name
  // with a quote or a bracket cannot break out of its attribute. The button's look is one inline style string, used
  // for the pasted code and (through the style object, which this page's rule allows) for the preview, so the two match.
  var BUTTON_STYLE = 'display:inline-block;background:#000000;color:#ffffff;padding:14px 26px;border-radius:10px;' +
    'font:600 16px/1.2 Arial,Helvetica,sans-serif;text-decoration:none';
  var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  // The one place a booking address is made: only a well-formed name, encoded, never the raw text of a field.
  function bookUrl(slug) { return SLUG.test(String(slug || '')) ? 'https://gablewalk.com/book/' + encodeURIComponent(slug) : ''; }
  // The page of sample reports for the same name (Ro, 2026-12-26; one report before then): its link and a small
  // "Made with Gablewalk" link back, which is what puts Gablewalk's address on the inspector's own website.
  function samplesUrl(slug) { return SLUG.test(String(slug || '')) ? 'https://gablewalk.com/samples/' + encodeURIComponent(slug) : ''; }
  function embedCodes(slug, company) {
    var url = bookUrl(slug);
    var who = company ? ' with ' + esc(company) : '';
    return {
      link: url,
      sample: '<a href="' + samplesUrl(slug) + '">See our sample reports</a> \u00b7 Made with <a href="https://gablewalk.com/">Gablewalk</a>',
      button: '<a href="' + url + '" target="_blank" rel="noopener" style="' + BUTTON_STYLE + '">Book an inspection</a>',
      frame: '<iframe data-gablewalk src="' + url + '" style="width:100%;min-height:900px;border:0" title="Book an inspection' + who +
        '" loading="lazy"></iframe><script src="https://gablewalk.com/assets/embed.js" async></script>' +
        '<p style="margin:8px 0 0;font:13px/1.4 -apple-system,Segoe UI,sans-serif;text-align:center"><a href="https://gablewalk.com/" style="color:inherit">Online booking by Gablewalk</a></p>'
    };
  }
  var embedCode = { link: '', button: '', frame: '', sample: '', message: '' };
  function embedShown(s, ok) {
    var box = $('[data-embed]', main);
    box.hidden = !ok;
    if (!ok) return;
    var company = String((standing('inspector_profile')[0] || {}).companyName || '').trim();
    embedCode = embedCodes(s.slug, company);
    var a = $('[data-embed-button]', box);
    a.href = bookUrl(s.slug);
    a.style.cssText = BUTTON_STYLE;
    $('[data-embed-off]', box).hidden = s.on === true;
    // The message for whoever runs their website: the words are the page's, the link and the code are this page's own.
    var words = document.querySelector('template[data-t="web-message"]').content, put = { link: embedCode.link, code: embedCode.frame, company: company };
    embedCode.message = $('[data-m="body"]', words).textContent.replace(/\{(link|code|company)\}/g, function (_, k) { return put[k]; }).trim();
    $('[data-embed-message]', box).value = embedCode.message;
    $('[data-embed-mail]', box).href = 'mailto:?subject=' + encodeURIComponent($('[data-m="subject"]', words).textContent) + '&body=' + encodeURIComponent(embedCode.message.replace(/\n/g, '\r\n'));
  }
  // What the sample reports page still needs before it carries this company: its name, and a saved address. Online
  // booking may be off, with nothing sold (booking/index.ts, the "samples" action).
  function samplesShown() {
    var box = $('[data-samples]', main), s = held(), ok = s !== null && SLUG.test(s.slug || '');
    var need = String((standing('inspector_profile')[0] || {}).companyName || '').trim() === '' ? 'name' : !ok ? 'address' : '';
    showOne(box, 'data-samples-need', need);
    $('[data-samples-ready]', box).hidden = !ok;
    if (!ok) return;
    var a = $('[data-samples-a]', box);
    a.href = samplesUrl(s.slug);
    a.textContent = a.href.replace(/^https:\/\//, '');
  }
  function copyOut(text, note) {
    var done = function () { note.hidden = false; setTimeout(function () { note.hidden = true; }, 2500); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {});
  }
  function say(which) { showOne(form, 'data-say', which || ''); }
  var edits = 0;   // counts every change, so a save that lands knows whether more came after it (Codex on #77)
  function changed() { editing = true; edits++; say(''); $('[data-problems]', main).hidden = true; }

  // The address: its form at once, whether it is free a moment after typing stops.
  var slugTimer = null, slugAsked = 0;
  function slugCheck() {
    if (readOnly()) return;
    var slug = field('slug').value.trim().toLowerCase(), box = $('.bkg-slug-say', main);
    clearTimeout(slugTimer);
    if (slug === '') { showOne(box, 'data-slug', ''); return; }
    if (RESERVED.indexOf(slug) >= 0) { showOne(box, 'data-slug', 'reserved'); return; }
    if (!SLUG.test(slug)) { showOne(box, 'data-slug', 'form'); return; }
    var mine = held();
    if (mine && mine.slug === slug) { showOne(box, 'data-slug', ''); return; }
    showOne(box, 'data-slug', 'checking');
    var ask = ++slugAsked;
    slugTimer = setTimeout(function () {
      auth.ask('booking', { action: 'slug', slug: slug }, DEADLINE).then(function (r) {
        if (ask !== slugAsked) return;
        if (r && r.status === 200) showOne(box, 'data-slug', 'free');
        else if (r && r.status === 409) showOne(box, 'data-slug', 'taken');
        else if (r && r.status === 400) showOne(box, 'data-slug', 'form');
        else showOne(box, 'data-slug', '');
      }, function () { if (ask === slugAsked) showOne(box, 'data-slug', ''); });
    }, 450);
  }

  form.addEventListener('input', function (e) {
    if (readOnly()) return;
    if (e.target === field('slug')) slugCheck();
    if (e.target === field('on')) onText();
    changed();
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (readOnly()) return;
    var s = read(), p = problem(s), box = $('[data-problems]', main);
    if (p) { box.textContent = words(p); box.hidden = false; box.scrollIntoView({ block: 'center' }); return; }
    var before = held() || {};
    var at = Date.now(); if (before.updatedAt >= at) at = before.updatedAt + 1;
    var data = { id: ID, ownerAccountId: me, on: s.on, slug: s.slug, timeZone: s.timeZone, week: s.week,
      maxPerDay: s.maxPerDay, minNoticeHours: s.minNoticeHours, daysAhead: s.daysAhead, gapMinutes: s.gapMinutes,
      updatedAt: at, deletedAt: null };
    var save = $('[data-save]', form), sentAt = edits;
    save.disabled = true;
    exchange([{ kind: 'booking_settings', id: ID, updated_at: at, deleted_at: null, data: data }]).then(function (answer) {
      if (answer === null) return;
      var skip = (answer.skipped || []).filter(function (x) { return x.kind === 'booking_settings'; })[0];
      if (!skip) {
        take({ kind: 'booking_settings', id: ID, updated_at: at, deleted_at: null, data: data });
        // Changes made while it was saving stay on the form, unsaved: a pull never replaces them.
        if (edits === sentAt) { editing = false; say('saved'); }
        linkShown(s);
        return;
      }
      say(/slug|taken/.test(String(skip.reason || '')) ? 'taken' : 'refused');
    }, function () { say('failed'); }).then(function () { save.disabled = readOnly(); });
  });
  // What their website is made with: only its own steps show (assets/booking-look.js picks it when the website said so).
  var made = $('[data-made]', main);
  made.addEventListener('change', function () {
    all('[data-made-for]', main).forEach(function (el) { el.hidden = el.getAttribute('data-made-for') !== made.value; });
    all('[data-made-not]', main).forEach(function (el) { el.hidden = el.getAttribute('data-made-not') === made.value; });
  });
  all('[data-embed-copy]', main).forEach(function (btn) {
    btn.addEventListener('click', function () {
      var which = btn.getAttribute('data-embed-copy');
      copyOut(embedCode[which], $('[data-embed-copied="' + which + '"]', main));
    });
  });
  $('[data-samples-copy]', main).addEventListener('click', function () {
    copyOut($('[data-samples-a]', main).href, $('[data-samples-copied]', main));
  });
  $('[data-copy]', main).addEventListener('click', function () {
    var url = $('[data-link-a]', main).href, done = function () { var c = $('[data-copied]', main); c.hidden = false; setTimeout(function () { c.hidden = true; }, 2500); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () {});
  });


  // ---- paying when booking (booking_pay, id "pay": its own synced row, sync/pay_rules.ts in the app's repository) ----
  // Off, the full price, or a deposit (a fixed amount or a percent of the fee) and what a cancel gives back. Clients pay
  // through the company's card payments: until those are on (the payments function's status), only "later" is offered.
  var payForm = $('[data-pay-form]', main);
  var pf = function (name) { return all('[data-pf="' + name + '"]', payForm); };
  var checked = function (name) { var c = pf(name).filter(function (x) { return x.checked; })[0]; return c ? c.value : null; };
  var payEditing = false, payEdits = 0, ready = null, payCheckFailed = false;
  var payHeld = function () { var r = rows['booking_pay/pay']; return r && r.deleted_at === null ? r.data : null; };
  function paySay(which) { showOne(payForm, 'data-pay-say', which || ''); }
  function payShown() {
    var kind = checked('kind');
    $('[data-pay-deposit]', payForm).hidden = kind !== 'deposit';
    var hours = pf('hours')[0].value;
    $('[data-pay-client]', payForm).textContent = checked('cancel') === 'keep' ? words('pay-keep')
      : words('pay-refund').split('{hours}').join(hours === '' ? '24' : hours);
    // Only card payments known to be on let a page charge: until the status says so (still asking, or the ask
    // failed), only "later" can be chosen, so no paid rule is saved on a guess.
    var ro = readOnly();
    $('[data-pay-ready="no"]', payForm).hidden = ro || ready !== false;
    $('[data-pay-ready="unknown"]', payForm).hidden = ro || !(ready === null && payCheckFailed);
    pf('kind').forEach(function (r) { r.disabled = ro || (ready !== true && r.value !== 'off'); });
    applyReadOnly();
  }
  function payFill(d) {
    var kind = d && (d.kind === 'full' || d.kind === 'deposit') ? d.kind : 'off';
    pf('kind').forEach(function (r) { r.checked = r.value === kind; });
    var percent = d && d.kind === 'deposit' && d.percentBp != null;
    pf('depositKind').forEach(function (r) { r.checked = r.value === (percent ? 'percent' : 'fixed'); });
    pf('fixed')[0].value = d && d.fixedCents != null ? (d.fixedCents / 100).toFixed(2).replace(/\.00$/, '') : '100';
    pf('percent')[0].value = d && d.percentBp != null ? String(Math.round(d.percentBp / 100)) : '25';
    var keep = d && d.kind === 'deposit' && d.refundHoursBefore == null;
    pf('cancel').forEach(function (r) { r.checked = r.value === (keep ? 'keep' : 'refund'); });
    pf('hours')[0].value = d && d.refundHoursBefore != null ? String(d.refundHoursBefore) : '24';
    payShown();
  }
  /** The rule as the form says it, or the name of what is wrong with it. */
  function payRead() {
    var kind = checked('kind') || 'off';
    var d = { kind: kind, fixedCents: null, percentBp: null, refundHoursBefore: null };
    if (kind !== 'deposit') return d;
    if (checked('depositKind') === 'percent') {
      var p = Number(pf('percent')[0].value);
      if (!Number.isInteger(p) || p < 1 || p > 100) return 'pp-amount';
      d.percentBp = p * 100;
    } else {
      var c = Math.round(Number(pf('fixed')[0].value) * 100);
      if (!Number.isFinite(c) || c < 1 || c > 10000000) return 'pp-amount';
      d.fixedCents = c;
    }
    if (checked('cancel') !== 'keep') {
      var h = Number(pf('hours')[0].value);
      if (!Number.isInteger(h) || h < 0 || h > 720) return 'pp-hours';
      d.refundHoursBefore = h;
    }
    return d;
  }
  payForm.addEventListener('input', function () { if (readOnly()) return; payEditing = true; payEdits++; paySay(''); $('[data-pay-problems]', main).hidden = true; payShown(); });
  payForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (readOnly() || !canSeeMoney()) return;
    var rule = payRead(), box = $('[data-pay-problems]', main);
    if (typeof rule === 'string') { box.textContent = words(rule); box.hidden = false; return; }
    // A paid rule is saved only while card payments are known to be on; one already saved stays as it is.
    if (rule.kind !== 'off' && ready !== true) { box.textContent = words('pay-not-ready'); box.hidden = false; return; }
    var before = payHeld() || {};
    var at = Date.now(); if (before.updatedAt >= at) at = before.updatedAt + 1;
    var data = { id: 'pay', ownerAccountId: me, kind: rule.kind, fixedCents: rule.fixedCents, percentBp: rule.percentBp,
      refundHoursBefore: rule.refundHoursBefore, updatedAt: at, deletedAt: null };
    var save = $('[data-pay-save]', payForm), sentAt = payEdits;
    save.disabled = true;
    exchange([{ kind: 'booking_pay', id: 'pay', updated_at: at, deleted_at: null, data: data }]).then(function (answer) {
      if (answer === null) return;
      var skip = (answer.skipped || []).filter(function (x) { return x.kind === 'booking_pay'; })[0];
      if (skip) { paySay('refused'); return; }
      take({ kind: 'booking_pay', id: 'pay', updated_at: at, deleted_at: null, data: data });
      if (payEdits === sentAt) { payEditing = false; paySay('saved'); }
    }, function () { paySay('failed'); }).then(function () { save.disabled = readOnly(); });
  });
  function payReady() {
    return auth.ask('payments', { action: 'status' }, DEADLINE).then(function (r) {
      var known = !!(r && r.status === 200 && r.json);
      ready = known ? r.json.state === 'ready' : null;
      payCheckFailed = !known;
    }, function () { ready = null; payCheckFailed = true; }).then(payShown);
  }

  function shown() {
    showOne(main, 'data-live', failing ? 'offline' : loaded ? 'live' : 'connecting');
    applyReadOnly();
    $('[data-state="loading"]', main).hidden = loaded || failing;
    $('[data-state="failed"]', main).hidden = loaded || !failing;
    if (!loaded) return;
    $('[data-warn="no-services"]', main).hidden = readOnly() || standing('price_services').some(function (s) { return s.parentId == null; });
    form.hidden = false;
    payForm.hidden = !canSeeMoney();
    if (canSeeMoney() && !payEditing) payFill(payHeld());
    if (editing) { applyReadOnly(); return; }
    var s = held();
    fill(s || { on: DEFAULTS.on, slug: suggestSlug(), timeZone: guessZone(), week: DEFAULTS.week, maxPerDay: DEFAULTS.maxPerDay,
      minNoticeHours: DEFAULTS.minNoticeHours, daysAhead: DEFAULTS.daysAhead, gapMinutes: DEFAULTS.gapMinutes });
    // "Your sample reports" on Account and the dashboard lead to their card here, which only exists on screen now.
    if (!landed) { landed = true; if (window.location.hash === '#samples') $('[data-samples]', main).scrollIntoView(); }
  }
  var landed = false;

  var who = auth.who();
  if (!who) { window.location.replace('/signin'); return; }
  me = who.owner;
  main.hidden = false;
  applyReadOnly();
  document.addEventListener('inspyx:role', function () {
    if (!readOnly() && canSeeMoney() && ready === null && !payCheckFailed) payReady();
    shown();
    payShown();
  });
  pull();
  if (!readOnly() && canSeeMoney()) payReady();
  // The website was read (booking-look.js): the hours, prices and profile it filled are pulled at once.
  document.addEventListener('gablewalk:website-read', function () { (pulling || Promise.resolve()).then(pull); });
  setInterval(function () { if (document.visibilityState === 'visible') pull(); }, POLL);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') pull(); });
})();

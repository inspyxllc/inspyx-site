/* The inspector's own booking form, on their booking page (gablewalk.com/book/<name>): the questions their website asks,
   in their order and words and as wide as they are there, booking for real (Ro, 2026-12-26). The booking function's "page"
   answer brings it (inspyx-mobile, backend/supabase/functions/booking-look/form.ts).
   book.js still does the booking: a question that is one of ours (a name, the address, the time, the inspection) is asked
   with our own box, moved under their words, so the times are the real open ones and the price is the real price. A
   question of theirs alone gets a box of its own, and its answer goes with the booking.
   window.BookForm.wear(main, form, extra): form null = our own three steps; extra: the inspector's own added questions,
   asked just above "Anything we should know?".
   window.BookForm.answers(): {<question id>: <answer>}; window.BookForm.missing(): the first required one left empty.
   This file says no words: theirs come with the form, ours are the page's. */
(function () {
  'use strict';
  var KINDS = { text: 'text', email: 'email', phone: 'tel', number: 'text', date: 'date', time: 'time' };
  var own = [];    // [{id, required, read, el}] the questions only they ask
  var ours = [];   // the same, for ours their form requires: [{required, read, el}]
  var HEX = /^#[0-9a-f]{6}$/i;

  function $(sel, el) { return el.querySelector(sel); }
  function make(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function words(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function tell(el) { ['input', 'change'].forEach(function (n) { el.dispatchEvent(new Event(n, { bubbles: true })); }); }
  var ids = 0;

  /* One question's place on the page: its words, then whatever box goes in it. */
  function row(q, inside, always) {
    if (q.required) q = Object.assign({}, q, { label: words(q.label, 200).replace(/\s*\(\s*optional\s*\)/i, ''), example: words(q.example, 100).replace(/\s*\(\s*optional\s*\)/i, '') });
    var r = make('div', 'cf-q cf-w' + ([3, 4, 6, 8, 9, 12].indexOf(q.wide) >= 0 ? q.wide : 12));
    var name = make('div', 'cf-label', words(q.label, 200));
    name.id = 'cf-l' + (++ids);
    if (q.required) name.appendChild(make('span', 'cf-star', ' *'));
    if (inside && !always) name.classList.add('cf-inside');
    r.appendChild(name);
    return { el: r, label: name };
  }
  function hint(r, q) { if (q.hint) { var h = make('p', 'cf-hint', words(q.hint, 300)); r.el.appendChild(h); } }

  /* A box of ours or theirs under [q]'s words. */
  function put(r, box, q, inside) {
    if (!box.id) box.id = 'cf-b' + (++ids);
    box.setAttribute('aria-labelledby', r.label.id);
    if (q.required) box.setAttribute('aria-required', 'true');
    if (box.tagName !== 'SELECT') {
      var example = words(q.example, 100);
      if (inside) box.placeholder = (example || words(q.label, 200)) + (q.required && !/\*/.test(example) ? ' *' : '');
      else if (example && example !== q.label) box.placeholder = example;
      else box.removeAttribute('placeholder');
    }
    r.el.appendChild(box);
    hint(r, q);
  }

  /* A question only they ask. */
  function theirs(q, inside) {
    var kind = q.kind, r, read;
    if (kind === 'pick' || kind === 'ticks' || kind === 'tick') {
      r = row(q, inside, true);
      var list = make('div', 'cf-ticks');
      list.setAttribute('role', kind === 'pick' ? 'radiogroup' : 'group');
      list.setAttribute('aria-labelledby', r.label.id);
      var alone = kind === 'tick' && (q.options || [])[0] === q.label;
      if (alone) r.label.classList.add('cf-inside');
      (q.options || []).forEach(function (o) {
        var l = make('label', 'bk-check'), c = make('input');
        c.type = kind === 'pick' ? 'radio' : 'checkbox'; c.name = 'cf-' + q.id; c.value = words(o, 200);
        l.appendChild(c); l.appendChild(make('span', '', words(o, 200) + (alone && q.required ? ' *' : ''))); list.appendChild(l);
      });
      r.el.appendChild(list); hint(r, q);
      read = function () { return [].filter.call(list.querySelectorAll('input'), function (c) { return c.checked; }).map(function (c) { return c.value; }).join(', '); };
      own.push({ id: q.id, required: q.required === true, read: read, el: r.el });
      return r.el;
    }
    r = row(q, inside, kind === 'date' || kind === 'time');
    var box;
    if (kind === 'choice') {
      box = make('select');
      var first = make('option', '', inside ? (words(q.example, 100) || words(q.label, 200)) + (q.required ? ' *' : '') : words(q.example, 100)); first.value = ''; box.appendChild(first);
      (q.options || []).forEach(function (o) { var op = make('option', '', words(o, 200)); op.value = words(o, 200); box.appendChild(op); });
    } else if (kind === 'long') { box = make('textarea'); box.rows = 4; box.maxLength = 500; }
    else { box = make('input'); box.type = KINDS[kind] || 'text'; box.maxLength = 300; if (kind === 'number') box.inputMode = 'numeric'; }
    put(r, box, q, inside);
    read = function () { return String(box.value || '').trim(); };
    own.push({ id: q.id, required: q.required === true, read: read, el: r.el });
    return r.el;
  }

  /* First and last name in two boxes, kept as one name in ours. */
  function names(main) {
    var parts = { client: {}, agent: {} };
    var home = { client: $('#bk-name', main), agent: $('#bk-agent-name', main) };
    return function (who, which, q, inside) {
      var r = row(q, inside), box = make('input');
      box.type = 'text'; box.maxLength = 99;
      if (who === 'client') box.autocomplete = which === 'first' ? 'given-name' : 'family-name';
      put(r, box, q, inside);
      parts[who][which] = box;
      box.addEventListener('input', function () {
        home[who].value = ['first', 'last'].map(function (k) { return parts[who][k] ? parts[who][k].value.trim() : ''; }).filter(Boolean).join(' ');
        tell(home[who]);
      });
      return r.el;
    };
  }

  var BOX = {
    'client.name': '#bk-name', 'client.email': '#bk-email', 'client.phone': '#bk-phone', 'agent.name': '#bk-agent-name',
    'agent.email': '#bk-agent-email', 'agent.phone': '#bk-agent-phone', street: '#bk-street', unit: '#bk-unit', city: '#bk-city',
    state: '#bk-state', zip: '#bk-zip', sqft: '#bk-sqft', year: '#bk-year', foundation: '#bk-found', notes: '#bk-notes',
  };

  /* Our words for one of ours their form never asks: the label it has on our own page. */
  function oursLabel(main, sel) {
    var l = $(sel, main).closest('label');
    return l ? l.firstChild.textContent.trim() : '';
  }

  function wear(main, form, extra) {
    own = []; ours = [];
    var added = Array.isArray(extra) ? extra : [];
    if (!form || !Array.isArray(form.items)) {
      if (added.length) {
        var box = make('div', 'cf cf-added'), notes = $('#bk-notes', main).closest('label');
        added.forEach(function (q) { box.appendChild(theirs(q, false)); });
        notes.parentNode.insertBefore(box, notes);
      }
      return;
    }
    var inside = !!form.style && form.style.labels === 'inside', look = (form.style && form.style.box) || null;
    var root = document.documentElement, flow = $('.bk-flow', main), grid = make('div', 'cf');
    var set = function (k, v) { root.style.setProperty('--cf-' + k, v); };
    root.classList.add('bk-copied');
    if (look && HEX.test(look.bg) && HEX.test(look.ink) && HEX.test(look.line)) {
      set('bg', look.bg); set('ink', look.ink); set('line', look.line);
      set('edge', Math.min(3, Math.max(0, Number(look.edge) || 0)) + 'px'); set('r', Math.min(30, Math.max(0, Number(look.radius) || 0)) + 'px');
      root.classList.toggle('cf-under', look.under === true);
    }
    var pair = function (v) { return v && HEX.test(v.bg) && HEX.test(v.ink) ? v : null; };
    var panel = pair(form.style && form.style.panel), face = pair(form.style && form.style.button);
    root.classList.toggle('cf-panel', !!panel);
    if (panel) { set('panel', panel.bg); set('panel-ink', panel.ink); }
    if (face) {
      root.style.setProperty('--lk-btn', face.bg); root.style.setProperty('--lk-btn-ink', face.ink);
      root.style.setProperty('--lk-btn-r', Math.min(30, Math.max(0, Number(face.radius) || 0)) + 'px');
      root.style.setProperty('--lk-btn-caps', face.caps === true ? 'uppercase' : 'none');
    }
    if (form.title) $('.bk-band h1', main).textContent = words(form.title, 200);
    var send = $('[data-book]', main);
    if (form.button) send.textContent = words(form.button, 60);

    // On the page from the start: a box moved into it must still be found there.
    flow.insertBefore(grid, flow.firstChild);
    // On a panel the title stands inside it, as theirs does.
    // Light words mean a dark panel: its empty ticks and circles are drawn for one.
    if (panel) grid.style.colorScheme = parseInt(panel.ink.slice(3, 5), 16) > 127 ? 'dark' : 'light';
    if (panel) grid.appendChild(make('h2', 'cf-title', $('.bk-band h1', main).textContent));
    var asked = {}, name = names(main);
    form.items.forEach(function (i) { if (i.t === 'ask' && i.to) asked[i.to] = true; });
    var add = function (el) { grid.appendChild(el); return el; };
    var need = function (q, el, read) { if (q.required) ours.push({ required: true, el: el, read: read }); };

    // Our time picker and our priced inspections, under their words.
    var when = function (q) {
      var step = $('#bk-when', main).closest('.bk-step'), r = row({ label: q.label, required: true, wide: 12 }, false, true);
      [].slice.call(step.children).forEach(function (k) { if (k.id !== 'bk-when') r.el.appendChild(k); });
      r.el.classList.add('cf-when');
      return r.el;
    };
    var service = function (q) {
      var r = row({ label: q.label, required: true, wide: 12 }, false, true);
      r.el.appendChild($('[data-services]', main)); r.el.appendChild($('[data-asks]', main)); hint(r, q);
      return r.el;
    };
    var mine = function (to, q) {
      var part = /^(client|agent)\.(first|last)$/.exec(to);
      if (part) { var e = name(part[1], part[2], q, inside); need(q, e, function () { return $('input', e).value.trim(); }); return add(e); }
      if (to === 'when') return add(when(q));
      if (to === 'service') return add(service(q));
      if (to === 'code') { var c = $('[data-code]', main), r0 = row(q, false, true); $('label', c).remove(); r0.el.appendChild(c); return add(r0.el); }
      var r = row(q, inside), b = $(BOX[to], main);
      put(r, b, q, inside);
      need(q, r.el, function () { return String(b.value || '').trim(); });
      return add(r.el);
    };
    var plainRow = function (to, wide, required) { return { label: oursLabel(main, BOX[to]), wide: wide, required: required }; };
    var rest = function () {
      // The home's city, state and ZIP follow the street where their form asks for one address.
      if (!asked.city) { asked.city = true; mine('city', plainRow('city', 6, true)); }
      if (!asked.state) { asked.state = true; mine('state', plainRow('state', 3, true)); }
      if (!asked.zip) { asked.zip = true; mine('zip', plainRow('zip', 3, true)); }
    };
    // Every booking needs these; where their form lacks one, ours is asked with it.
    var lacking = function () {
      if (!asked['client.name'] && !asked['client.first'] && !asked['client.last']) { asked['client.name'] = true; mine('client.name', plainRow('client.name', 12, true)); }
      if (!asked['client.email']) { asked['client.email'] = true; mine('client.email', plainRow('client.email', 12, true)); }
      if (!asked.street) { asked.street = true; mine('street', plainRow('street', 12, true)); rest(); }
      if (!asked.service) { asked.service = true; mine('service', { label: $('#bk-what', main).textContent.replace(/^\d+\.\s*/, '') }); }
      if (!asked.when) { asked.when = true; mine('when', { label: $('#bk-when', main).textContent.replace(/^\d+\.\s*/, '') }); }
      added.forEach(function (q) { add(theirs(q, inside)); });
      added = [];
    };
    var hasNotes = asked.notes === true, split = asked.city || asked.state || asked.zip;
    form.items.forEach(function (i) {
      if (i.t === 'head' || i.t === 'text' || i.t === 'label') {
        var h = make(i.t === 'head' ? 'h2' : 'p', 'cf-' + i.t, words(i.text, 600));
        if (i.required) h.appendChild(make('span', 'cf-star', ' *'));
        add(h);
        return;
      }
      if (i.t !== 'ask') return;
      // What is missing goes before their last word, "anything else".
      if (i.to === 'notes') lacking();
      if (!i.to) { add(theirs(i, inside)); return; }
      mine(i.to, i.to === 'street' || i.to === 'city' || i.to === 'state' || i.to === 'zip' ? { label: i.label, wide: i.wide, hint: i.hint, example: i.example, required: true } : i);
      if (i.to === 'street' && !split) rest();
    });
    if (!hasNotes) lacking();
    if (split) rest();

    // A yes to texts needs a number to text: where their form asks for none, ours is asked under the tick, once it is on.
    if (!asked['client.phone']) {
      var q = plainRow('client.phone', 12, true), ring = row(q, false), sms = $('#bk-sms', main), box = $(BOX['client.phone'], main);
      put(ring, box, q, false);
      ring.el.classList.add('cf-ring'); ring.el.hidden = !sms.checked;
      sms.addEventListener('change', function () { ring.el.hidden = !sms.checked; if (!sms.checked) { box.value = ''; tell(box); } });
      $('.bk-consent', main).appendChild(ring.el);
    }
    // The texting yes and the price stand just above the button, and so does what is said when a home has no price.
    [$('.bk-consent', main), $('[data-size]', main), $('[data-quote]', main)].forEach(function (e) { grid.parentNode.insertBefore(e, $('[data-pay]', main)); });
    [].forEach.call(flow.querySelectorAll('.bk-step'), function (s) { s.hidden = true; });
    // Beside it only our summary goes: "Ask a question" stays, under the form.
    flow.appendChild($('[data-qform]', main));
    $('.bk-side', main).hidden = true;
  }

  function answers() {
    var out = {};
    own.forEach(function (q) { var v = q.read(); if (v) out[q.id] = v.slice(0, 500); });
    return out;
  }
  function missing() {
    var left = ours.concat(own).filter(function (q) { return q.required && !q.read(); });
    return left.length ? left[0].el : null;
  }
  window.BookForm = { wear: wear, answers: answers, missing: missing };
})();

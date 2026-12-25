/* TRY MIA (inspyx.com home page, 2026-12-05):
   Call Mia, Saltmeadow Home Inspections' live AI phone receptionist, directly in your browser and watch
   Inspyx's automations run in real time beside the call:
   - Property lookup -> Dynamic quote -> Live inspector calendar -> Full post-booking cascade
     (Calendar event, auto-filled Pre-Inspection Agreement preview, Stripe Payment Link preview,
     SMS confirmation bubble, and Inspector push notification) + Message taking.
   - Runs over spex-relay's existing spend-capped demo lane ("mode": "mia_demo", Aoede female voice) using the
     same /demo-challenge proof-of-work and $20/day cap.
   - All DOM nodes are built strictly via createElement + textContent (zero innerHTML / zero XSS). */
(function () {
  'use strict';
  var RELAY = 'chat---spex-relay-yu5bdad2fa-uc.a.run.app';
  var COMPANY = 'Saltmeadow Home Inspections';
  var W = {
    kicker: 'LIVE AI RECEPTIONIST + AUTOMATIONS',
    sw_spex: 'Spex',
    sw_mia: 'Mia',
    close: 'Close the Mia demo',
    side_title: 'While you stay on the roof, Mia runs the office.',
    side_text: 'Tap \u201cCall Mia live\u201d to speak live, or click any caller prompt below to watch Mia quote a home, check your calendar, book the job, and fire off the agreement, payment link, and confirmation text automatically.',
    prompts: [
      { id: 'quote', text: 'I need a home inspection on a 2,400 sq ft house built in 1998 at 418 Bayshore Blvd in Tampa', tag: 'Lookup + Quote' },
      { id: 'addons', text: 'Can you add a 4-point and wind mitigation inspection too?', tag: 'Add-ons' },
      { id: 'times', text: 'What do you have open tomorrow or the next day?', tag: 'Calendar' },
      { id: 'book', text: 'Yes, lock in the 9:00 AM slot for Alex Rivera at alex@example.com', tag: 'Auto-Book' },
      { id: 'msg', text: 'Also tell the inspector the gate code is 4482', tag: 'Message' }
    ],
    cmd_placeholder: 'Or type what you\u2019d say to Mia\u2026',
    cmd_send: 'Say',
    call_now: 'Call Mia live',
    connecting: 'Dialing Saltmeadow\u2026',
    ringing: 'Ringing\u2026',
    connected: 'Live with Mia',
    ready_sub: 'AI Phone Receptionist \u00b7 Ready',
    mute: 'Mute',
    unmute: 'Unmute',
    end: 'End',
    left: '{t} left',
    no_mic: 'Microphone is off \u2014 open Prompts & Desk to watch Mia run every automation live.',
    busy_title: 'Mia\u2019s demo line is busy',
    busy_text: 'A lot of inspectors are calling Mia right now. Try again in a few minutes, or open the caller prompts for an instant walkthrough.',
    busy_again: 'Try again',
    done_title: 'That\u2019s Mia.',
    done_text: 'Every call answered on the first ring. Quotes, calendar, agreements, payment links, and texts \u2014 handled automatically.',
    done_cta: 'Get Mia ($24.95/mo)',
    done_both: 'Start Gablewalk plan + Mia',
    done_spex: 'Try Spex next \u2192',
    done_again: 'Keep exploring',
    note: 'About 3 minutes on a live demo line. Nothing real is charged, texted, or saved.'
  };

  var SERVICES = {
    home_inspection: { name: 'Standard Home Inspection', mins: 150 },
    condo_inspection: { name: 'Condo / Townhome Inspection', mins: 105 },
    pre_listing: { name: 'Pre-Listing Inspection', mins: 135 },
    four_point: { name: '4-Point Insurance Inspection', mins: 60 },
    wind_mitigation: { name: 'Wind Mitigation Inspection', mins: 45 }
  };
  var ADDONS = {
    four_point: { name: '4-Point Insurance', price: 85, mins: 25 },
    wind_mitigation: { name: 'Wind Mitigation', price: 95, mins: 25 },
    sewer_scope: { name: 'Sewer Scope', price: 175, mins: 30 },
    termite_wdo: { name: 'Termite / WDO', price: 90, mins: 20 },
    radon: { name: 'Radon Testing', price: 145, mins: 15 },
    pool_spa: { name: 'Pool & Spa', price: 95, mins: 25 }
  };

  var clip = function (v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n); };
  var cleanSpeech = function (v) {
    return String(v == null ? '' : v)
      .replace(/(?:<|\{)\s*(?:no[\s_-]*speech|noise|silence|pause|applause|laugh\w*|music|cough|sigh|breath|inaudible|unintelligible|crosstalk|beep|ring)\s*(?:>|\})/gi, ' ')
      .replace(/(?:<|\{)[a-z\s_-]*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  };
  var fill = function (s, o) { Object.keys(o).forEach(function (k) { s = s.split('{' + k + '}').join(o[k]); }); return s; };
  function el(tag, cls, text, attrs) {
    var e = document.createElement(tag);
    if (cls) e.className = cls.split(' ').map(function (c) { return 'ty-' + c; }).join(' ');
    if (text != null) e.textContent = text;
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function cl(e, op) { for (var i = 2; i < arguments.length; i++) e.classList[op]('ty-' + arguments[i]); }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }

  /* Build realistic upcoming 3-day open slots relative to today. */
  function buildSlots() {
    var days = [];
    var fmt = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    var times = [
      ['9:00 AM', '1:30 PM'],
      ['9:30 AM', '2:00 PM'],
      ['8:30 AM', '1:00 PM']
    ];
    for (var i = 1; i <= 3; i++) {
      var d = new Date(Date.now() + i * 86400000);
      var label = i === 1 ? 'Tomorrow (' + fmt.format(d) + ')' : fmt.format(d);
      var shortDay = i === 1 ? 'Tomorrow' : new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(d);
      times[i - 1].forEach(function (t, j) {
        days.push({ id: 'slot_' + i + '_' + j, dayLabel: label, shortDay: shortDay, timeLabel: t, booked: false });
      });
    }
    return days;
  }

  function computeQuote(args) {
    var svcKey = SERVICES[args.service] ? args.service : 'home_inspection';
    var svc = SERVICES[svcKey];
    var sqft = Math.max(600, Math.min(12000, Math.round(Number(args.square_feet) || 2000)));
    var yr = Math.round(Number(args.year_built) || 1998);
    var found = String(args.foundation || 'slab').toLowerCase();
    var lines = [];
    var base = 400;
    if (svcKey === 'condo_inspection') base = 325;
    else if (svcKey === 'pre_listing') base = 395;
    else if (svcKey === 'four_point') base = 150;
    else if (svcKey === 'wind_mitigation') base = 150;
    else {
      if (sqft <= 1500) base = 350;
      else if (sqft <= 2000) base = 400;
      else if (sqft <= 2500) base = 445;
      else if (sqft <= 3000) base = 495;
      else base = 550 + Math.ceil((sqft - 3000) / 500) * 50;
    }
    lines.push({ label: svc.name + (svcKey === 'home_inspection' ? ' (' + sqft.toLocaleString('en-US') + ' sq ft)' : ''), amount: base });
    var total = base, mins = svc.mins;
    if (yr > 1800 && yr < 1970 && svcKey === 'home_inspection') {
      lines.push({ label: 'Older home adjustment (built ' + yr + ')', amount: 45 });
      total += 45; mins += 20;
    }
    if ((found === 'crawlspace' || found === 'pier_and_beam') && svcKey === 'home_inspection') {
      lines.push({ label: 'Crawlspace / raised foundation', amount: 50 });
      total += 50; mins += 20;
    }
    var seen = {};
    var addList = Array.isArray(args.add_ons) ? args.add_ons : [];
    var addNames = [], addKeys = [];
    addList.forEach(function (k) {
      if (ADDONS[k] && !seen[k]) {
        seen[k] = true;
        lines.push({ label: ADDONS[k].name, amount: ADDONS[k].price });
        total += ADDONS[k].price; mins += ADDONS[k].mins;
        addNames.push(ADDONS[k].name);
        addKeys.push(k);
      }
    });
    return { serviceKey: svcKey, serviceName: svc.name, addOnNames: addNames, addOnKeys: addKeys, lines: lines, total: total, mins: mins, sqft: sqft, yearBuilt: yr, foundation: found };
  }

  var S = null;
  var root, callWrap, orbEl, statusEl, timerEl, transcriptEl, callBtn, activeRow, muteBtn, endBtn, busyEl, doneEl, waveBars;
  var propCard, propBody, quoteCard, quoteBody, calCard, calBody, autoCard, autoBody, msgCard, msgBody, previewWrap, deskStatus;

  function fresh() {
    return {
      voice: null, ended: false, muted: false, opener: null,
      property: null, quote: null, slots: buildSlots(), slotsShown: false,
      booking: null, messages: [], preview: null, donePrompts: {}
    };
  }

  function addBubble(who, text) {
    if (!transcriptEl || text == null) return null;
    var b = el('div', 'bubble bubble-' + who, text);
    transcriptEl.appendChild(b);
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
    return b;
  }

  // One phrase is lit at a time: the first one not yet said, so a visitor always knows what comes next.
  function lightNext() {
    if (!S || !root) return;
    var next = W.prompts.filter(function (p) { return !S.donePrompts[p.id]; })[0];
    [].forEach.call(root.querySelectorAll('[data-mia-prompt]'), function (b) {
      var on = !!next && b.getAttribute('data-mia-prompt') === next.id;
      cl(b, on ? 'add' : 'remove', 'chip-next');
      if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  }
  function markPromptDone(id) {
    if (!S || !root) return;
    S.donePrompts[id] = true;
    var btn = root.querySelector('[data-mia-prompt="' + id + '"]');
    if (btn) {
      cl(btn, 'add', 'chip-done');
      var badge = btn.querySelector('.ty-chip-badge');
      if (badge) badge.textContent = '\u2713 Done';
    }
    lightNext();
  }

  function renderDesk() {
    if (!S || !propBody) return;
    // 1. Property card
    propBody.textContent = '';
    if (S.property) {
      cl(propCard, 'add', 'card-lit');
      var p = S.property;
      var line1 = (p.address || 'Demo property') + (p.city ? ', ' + p.city : '') + (p.zip ? ' ' + p.zip : '');
      var bits = [];
      if (p.square_feet) bits.push(Number(p.square_feet).toLocaleString('en-US') + ' sq ft');
      if (p.year_built) bits.push('Built ' + p.year_built);
      if (p.foundation) bits.push(p.foundation.replace(/_/g, ' '));
      add(propBody, el('b', null, line1), el('div', null, bits.join(' \u00b7 ') || 'Tampa Bay service area'));
    } else {
      cl(propCard, 'remove', 'card-lit');
      propBody.appendChild(el('span', 'desk-empty', 'Fills automatically when the caller mentions the house.'));
    }

    // 2. Quote card
    quoteBody.textContent = '';
    if (S.quote) {
      cl(quoteCard, 'add', 'card-lit');
      var ql = el('div', 'quote-lines');
      S.quote.lines.forEach(function (ln) {
        ql.appendChild(add(el('div', 'quote-row'), el('span', null, ln.label), el('span', null, '$' + ln.amount)));
      });
      var hrs = (S.quote.mins / 60).toFixed(1).replace(/\.0$/, '');
      var tot = add(el('div', 'quote-total'), el('span', null, 'Total \u00b7 ~' + hrs + ' hrs'), el('span', null, '$' + S.quote.total));
      add(quoteBody, ql, tot);
    } else {
      cl(quoteCard, 'remove', 'card-lit');
      quoteBody.appendChild(el('span', 'desk-empty', 'Calculates live using your exact sq ft, age, and add-on pricing rules.'));
    }

    // 3. Calendar card
    calBody.textContent = '';
    if (S.slotsShown || S.booking) {
      cl(calCard, 'add', 'card-lit');
      var wrap = el('div', 'slots');
      S.slots.slice(0, 6).forEach(function (sl) {
        var label = sl.shortDay + ' ' + sl.timeLabel + (sl.booked ? ' \u2713 Booked' : '');
        wrap.appendChild(el('span', sl.booked ? 'slot slot-booked' : 'slot', label));
      });
      calBody.appendChild(wrap);
    } else {
      cl(calCard, 'remove', 'card-lit');
      calBody.appendChild(el('span', 'desk-empty', 'Shows live open slots respecting drive gaps and your daily limit.'));
    }

    // 4. Post-booking cascade card
    autoBody.textContent = '';
    if (S.booking) {
      cl(autoCard, 'add', 'card-lit');
      var bk = S.booking;
      var casc = el('div', 'cascade');
      var steps = [
        { label: '\u2713 Booked on Calendar: ' + bk.dayLabel + ' at ' + bk.timeLabel, action: null },
        { label: '\u2713 Pre-Inspection Agreement emailed to ' + bk.clientName, action: 'agreement', btn: 'Preview' },
        { label: '\u2713 Stripe Payment Link ($' + bk.total + ') sent', action: 'pay', btn: 'Preview' },
        { label: '\u2713 Confirmation SMS sent to client' + (bk.agentName ? ' & ' + bk.agentName : ''), action: 'sms', btn: 'Read SMS' },
        { label: '\u2713 Roof notification: New $' + bk.total + ' job booked', action: null }
      ];
      steps.forEach(function (st) {
        var row = el('div', 'casc-step');
        row.appendChild(el('span', null, st.label));
        if (st.action) {
          var pb = el('button', null, st.btn, { type: 'button', 'data-mia-preview': st.action });
          pb.addEventListener('click', function () { S.preview = S.preview === st.action ? null : st.action; renderPreview(); });
          row.appendChild(pb);
        }
        casc.appendChild(row);
      });
      autoBody.appendChild(casc);
    } else {
      cl(autoCard, 'remove', 'card-lit');
      autoBody.appendChild(el('span', 'desk-empty', 'Agreement, Stripe pay link, SMS confirmation, and calendar fire automatically once booked.'));
    }

    // 5. Messages card
    msgBody.textContent = '';
    if (S.messages.length) {
      cl(msgCard, 'add', 'card-lit');
      S.messages.forEach(function (m) {
        var row = el('div', 'casc-step');
        row.appendChild(el('span', null, (m.urgency === 'urgent' ? '! ' : '\u2713 ') + m.topic + ': ' + m.summary + (m.callerName ? ' (' + m.callerName + ')' : '')));
        msgBody.appendChild(row);
      });
    } else {
      cl(msgCard, 'remove', 'card-lit');
      msgBody.appendChild(el('span', 'desk-empty', 'Lockbox codes, reschedules, and callbacks land on your Today feed.'));
    }

    if (deskStatus) {
      deskStatus.textContent = S.booking ? 'Booked automatically!' : S.quote ? 'Quoting live' : S.voice ? 'Mia on call' : 'Ready for call';
    }
    renderPreview();
  }

  function renderPreview() {
    if (!previewWrap) return;
    previewWrap.textContent = '';
    if (!S || !S.booking || !S.preview) return;
    var bk = S.booking;
    var box = el('div', 'preview-box', null, { 'data-mia-preview-box': S.preview });
    var head = el('header');
    var title = S.preview === 'agreement' ? 'Auto-Filled Pre-Inspection Agreement'
      : S.preview === 'pay' ? 'Stripe Payment Link — $' + bk.total + '.00'
      : 'Confirmation SMS Sent';
    var closeP = el('button', null, 'Hide', { type: 'button' });
    closeP.addEventListener('click', function () { S.preview = null; renderPreview(); });
    add(head, el('span', null, title), closeP);
    box.appendChild(head);
    if (S.preview === 'agreement') {
      add(box,
        el('div', null, COMPANY + ' \u00b7 Standard Pre-Inspection Agreement'),
        el('div', null, 'Client: ' + bk.clientName + (bk.clientEmail ? ' (' + bk.clientEmail + ')' : '')),
        el('div', null, 'Property: ' + bk.address),
        el('div', null, 'Scheduled: ' + bk.dayLabel + ' at ' + bk.timeLabel + ' \u00b7 Fee: $' + bk.total + '.00'),
        el('div', null, 'Status: Ready for 1-tap e-signature on client\u2019s phone (demo preview).')
      );
    } else if (S.preview === 'pay') {
      add(box,
        el('div', null, 'Invoice for ' + bk.clientName + ' \u00b7 ' + bk.service),
        el('div', null, 'Amount due: $' + bk.total + '.00 (Card, Apple Pay, or ACH via Stripe)'),
        el('div', null, 'Property: ' + bk.address),
        el('div', null, 'Status: Auto-sent with agreement (demo preview \u2014 no real charge).')
      );
    } else {
      add(box,
        el('div', null, 'To ' + bk.clientName + ': \u201cHi ' + bk.clientName + '! Your ' + bk.service + ' at ' + bk.address + ' with ' + COMPANY + ' is confirmed for ' + bk.dayLabel + ' at ' + bk.timeLabel + ' ($' + bk.total + '). Your agreement and payment link are in your email. Reply here anytime!\u201d')
      );
    }
    previewWrap.appendChild(box);
  }

  function focusDeskCard(card) {
    [propCard, quoteCard, calCard, autoCard, msgCard].forEach(function (c) { if (c) cl(c, 'remove', 'card-focus'); });
    if (!card) return;
    void card.offsetWidth;
    cl(card, 'add', 'card-focus');
    try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { /* older browsers */ }
  }

  // ---- Mia Tool Execution -------------------------------------------------------------------------------------------
  function runTool(name, args) {
    args = args || {};
    if (name === 'lookup_property') {
      S.property = {
        address: clip(args.address, 80) || (S.property && S.property.address) || '418 Bayshore Blvd',
        city: clip(args.city, 40) || (S.property && S.property.city) || 'Tampa',
        zip: clip(args.zip, 10) || (S.property && S.property.zip) || '33606',
        square_feet: Number(args.square_feet) || (S.property && S.property.square_feet) || 2400,
        year_built: Number(args.year_built) || (S.property && S.property.year_built) || 1998,
        foundation: clip(args.foundation, 24) || (S.property && S.property.foundation) || 'slab'
      };
      markPromptDone('quote');
      renderDesk();
      focusDeskCard(propCard);
      return { ok: true, property: S.property };
    }
    if (name === 'calculate_quote') {
      var merged = Object.assign({}, S.property || {}, args);
      if (!Array.isArray(args.add_ons) && S.quote && S.quote.addOnKeys && S.quote.addOnKeys.length) {
        merged.add_ons = S.quote.addOnKeys.slice();
      }
      var q = computeQuote(merged);
      S.quote = q;
      if (!S.property && (args.square_feet || args.year_built)) {
        S.property = { address: 'Tampa Property', city: 'Tampa', zip: '33606', square_feet: q.sqft, year_built: q.yearBuilt, foundation: q.foundation };
      }
      markPromptDone('quote');
      if (q.addOnNames.length) markPromptDone('addons');
      renderDesk();
      focusDeskCard(quoteCard);
      return { ok: true, service: q.serviceName, add_ons: q.addOnNames, total_dollars: q.total, duration_minutes: q.mins, itemized: q.lines };
    }
    if (name === 'check_availability') {
      S.slotsShown = true;
      markPromptDone('times');
      renderDesk();
      focusDeskCard(calCard);
      var openSlots = S.slots.filter(function (sl) { return !sl.booked; }).slice(0, 4).map(function (sl) {
        return { slot_id: sl.id, day: sl.dayLabel, time: sl.timeLabel };
      });
      return { ok: true, open_slots: openSlots, note: 'Offer two convenient times from open_slots.' };
    }
    if (name === 'book_inspection') {
      var slotId = clip(args.slot_id, 24);
      var openSlots = S.slots.filter(function (sl) { return !sl.booked; });
      var exact = slotId ? S.slots.filter(function (sl) { return sl.id === slotId; })[0] : null;
      if (exact && exact.booked) {
        S.slotsShown = true;
        renderDesk();
        return {
          ok: false,
          booked: false,
          error: 'That time slot is already booked.',
          open_slots: openSlots.slice(0, 4).map(function (sl) { return { slot_id: sl.id, day: sl.dayLabel, time: sl.timeLabel }; })
        };
      }
      var picked = (exact && !exact.booked) ? exact : (!slotId ? openSlots[0] : null);
      if (!picked) {
        S.slotsShown = true;
        renderDesk();
        return {
          ok: false,
          booked: false,
          error: slotId ? 'That time slot is not available.' : 'No open slots remain.',
          open_slots: openSlots.slice(0, 4).map(function (sl) { return { slot_id: sl.id, day: sl.dayLabel, time: sl.timeLabel }; })
        };
      }
      picked.booked = true;
      S.slotsShown = true;
      var qTotal = S.quote ? S.quote.total : Math.max(50, Math.round(Number(args.total_dollars) || 445));
      S.booking = {
        slotId: picked.id,
        dayLabel: picked.dayLabel,
        timeLabel: picked.timeLabel,
        address: (S.property ? S.property.address + ', ' + S.property.city : '') || clip(args.address, 90) || '418 Bayshore Blvd, Tampa',
        clientName: clip(args.client_name, 50) || 'Alex Rivera',
        clientEmail: clip(args.client_email, 70) || 'alex@example.com',
        clientPhone: clip(args.client_phone, 30) || '(813) 555-0194',
        agentName: clip(args.agent_name, 50) || '',
        service: S.quote ? S.quote.serviceName : (clip(args.service, 60) || 'Standard Home Inspection'),
        addOns: S.quote ? S.quote.addOnNames.slice() : (Array.isArray(args.add_ons) ? args.add_ons.map(function (a) { return clip(a, 30); }) : []),
        total: Math.max(50, Math.round(qTotal))
      };
      markPromptDone('book');
      S.lastBookedAt = Date.now();
      renderDesk();
      focusDeskCard(autoCard);
      return {
        ok: true,
        booked: true,
        slot_id: picked.id,
        day_label: picked.dayLabel,
        time_label: picked.timeLabel,
        total_dollars: S.booking.total,
        confirmation_code: 'SM-' + String(Math.floor(1000 + Math.random() * 9000)),
        automations_sent: ['calendar_booked', 'pre_inspection_agreement_emailed', 'stripe_pay_link_sent', 'sms_confirmation_sent', 'inspector_push_sent']
      };
    }
    if (name === 'take_message') {
      var msg = {
        callerName: clip(args.caller_name, 50),
        callbackNumber: clip(args.callback_number, 30),
        topic: clip(args.topic, 40) || 'Callback',
        urgency: args.urgency === 'urgent' ? 'urgent' : 'normal',
        summary: clip(args.summary, 180) || 'Caller requested a callback.'
      };
      S.messages.unshift(msg);
      markPromptDone('msg');
      renderDesk();
      focusDeskCard(msgCard);
      return { ok: true, logged: true, delivered_to: 'Inspector Today screen' };
    }
    if (name === 'end_call') {
      var saidBye = /\b(bye|goodbye|good\s*bye|that'?s\s+(?:all|it)|all\s+done|have\s+a\s+(?:good|great|nice|wonderful)|see\s+you)\b/i.test((S.voice && S.voice.heard) || '');
      if (S.lastBookedAt && (Date.now() - S.lastBookedAt) < 4000 && !saidBye) {
        return { ok: false, note: 'Do not hang up yet — the caller just booked and did not say goodbye. Stay on the line and ask if they have any other questions or want to leave a note for the inspector.' };
      }
      var owner = S.voice;
      setTimeout(function () { if (S && owner && S.voice === owner) endCall(true); }, 2400);
      return { ok: true, note: 'Your goodbye is playing, and the call ends after it. Say nothing more.' };
    }
    return { ok: false, error: 'Unknown tool' };
  }

  // ---- Synthesized US Phone Ring Tone (440 Hz + 480 Hz) -------------------------------------------------------------
  function playRing() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.05);
      g.gain.setValueAtTime(0.09, ctx.currentTime + 0.85);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.95);
      g.connect(ctx.destination);
      [440, 480].forEach(function (hz) {
        var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz;
        o.connect(g); o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.98);
      });
      setTimeout(function () { ctx.close().catch(function () {}); }, 1150);
    } catch (e) { /* audio optional */ }
  }

  // ---- Interactive prompt chip / no-mic runner ----------------------------------------------------------------------
  function sendOrSimulatePrompt(pObj) {
    if (!S) return;
    if (S.voice && S.voice.ws && S.voice.ws.readyState === 1) {
      addBubble('you', pObj.text);
      S.voice.curYou = null; S.voice.curMia = null;
      S.voice.ws.send(JSON.stringify({ client_content: { turns: [{ role: 'user', parts: [{ text: pObj.text }] }], turn_complete: true } }));
      return;
    }
    // Instant interactive walkthrough when not on a live mic call!
    addBubble('you', pObj.text);
    if (pObj.id === 'quote') {
      runTool('lookup_property', { address: '418 Bayshore Blvd', city: 'Tampa', zip: '33606', square_feet: 2400, year_built: 1998, foundation: 'slab' });
      var q = runTool('calculate_quote', { service: 'home_inspection', square_feet: 2400, year_built: 1998, foundation: 'slab' });
      addBubble('mia', 'Got 418 Bayshore Blvd pulled up — a 2,400 sq ft home built in 1998 is $' + q.total_dollars + ' and takes about 2.5 hours. Would you like to add a 4-Point or Wind Mitigation?');
    } else if (pObj.id === 'addons') {
      var q2 = runTool('calculate_quote', { service: 'home_inspection', add_ons: ['four_point', 'wind_mitigation'], square_feet: 2400, year_built: 1998, foundation: 'slab' });
      addBubble('mia', 'Adding 4-Point ($85) and Wind Mitigation ($95) brings the total to $' + q2.total_dollars + '. Want me to check our open times?');
    } else if (pObj.id === 'times') {
      var av = runTool('check_availability', { preferred_day: 'tomorrow' });
      var s0 = av.open_slots[0], s1 = av.open_slots[1];
      if (s0 && s1) addBubble('mia', 'We have ' + s0.day + ' at ' + s0.time + ' or ' + s1.day + ' at ' + s1.time + ' open. Would you like me to lock one of those in?');
      else if (s0) addBubble('mia', 'We have ' + s0.day + ' at ' + s0.time + ' open. Would you like me to lock that in?');
      else addBubble('mia', 'Every demo time slot is already booked! You can still test messages or review your confirmation packet.');
    } else if (pObj.id === 'book') {
      if (!S.property) runTool('lookup_property', { address: '418 Bayshore Blvd', city: 'Tampa', zip: '33606', square_feet: 2400, year_built: 1998, foundation: 'slab' });
      if (!S.quote) runTool('calculate_quote', { service: 'home_inspection', add_ons: ['four_point', 'wind_mitigation'], square_feet: 2400, year_built: 1998 });
      var nextOpen = S.slots.filter(function (sl) { return !sl.booked; })[0];
      if (!nextOpen) {
        addBubble('mia', 'All demo time slots are already booked — your inspection is locked in for ' + (S.booking ? S.booking.dayLabel + ' at ' + S.booking.timeLabel : 'your selected time') + '.');
      } else {
        runTool('book_inspection', {
          slot_id: nextOpen.id, day_label: nextOpen.dayLabel, time_label: nextOpen.timeLabel,
          address: '418 Bayshore Blvd, Tampa', client_name: 'Alex Rivera', client_email: 'alex@example.com',
          service: S.quote.serviceName, add_ons: S.quote.addOnNames, total_dollars: S.quote.total
        });
        addBubble('mia', 'You\u2019re all booked for ' + nextOpen.dayLabel + ' at ' + nextOpen.timeLabel + '! Your pre-inspection agreement, Stripe payment link, and confirmation text just went out automatically.');
      }
    } else if (pObj.id === 'msg') {
      runTool('take_message', { caller_name: 'Alex Rivera', topic: 'Gate code', urgency: 'normal', summary: 'Gate code for 418 Bayshore Blvd is 4482.' });
      addBubble('mia', 'Got it — I logged gate code 4482 straight onto the inspector\u2019s Today screen.');
    }
  }

  function sendTypedCaller(text) {
    text = clip(text, 240);
    if (!text || !S) return;
    if (S.voice && S.voice.ws && S.voice.ws.readyState === 1) {
      addBubble('you', text);
      S.voice.curYou = null; S.voice.curMia = null;
      S.voice.ws.send(JSON.stringify({ client_content: { turns: [{ role: 'user', parts: [{ text: text }] }], turn_complete: true } }));
      return;
    }
    var low = text.toLowerCase();
    if (/gate|lockbox|(access|entry|door)\s*code|reschedule|message|call back/.test(low)) return sendOrSimulatePrompt(W.prompts[4]);
    if (/\b(book|confirm|reserve)\b|lock it in|\byes\b/.test(low)) return sendOrSimulatePrompt(W.prompts[3]);
    if (/4.?point|wind|sewer|radon|termite|pool/.test(low)) return sendOrSimulatePrompt(W.prompts[1]);
    if (/open|time|avail|tomorrow|thursday|friday|schedule/.test(low)) return sendOrSimulatePrompt(W.prompts[2]);
    sendOrSimulatePrompt(W.prompts[0]);
  }

  // ---- Live Voice Connection (mode: "mia_demo") ---------------------------------------------------------------------
  function solveChallenge() {
    var owner = S;
    return fetch('https://' + RELAY + '/demo-challenge', { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(function (r) { if (!r.ok) throw new Error('challenge'); return r.json(); })
      .then(function (ch) {
        if (!owner || S !== owner) throw new Error('closed');
        return new Promise(function (resolve, reject) {
          var w = new Worker('/assets/try/pow-worker.js');
          owner.worker = w;
          w.onmessage = function (e) {
            w.terminate();
            if (owner.worker === w) owner.worker = null;
            if (S === owner && e.data) resolve(e.data); else reject(new Error('unsolved'));
          };
          w.onerror = function () {
            w.terminate();
            if (owner.worker === w) owner.worker = null;
            reject(new Error('worker'));
          };
          w.postMessage(ch);
        });
      });
  }
  function b64(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(s) { var bin = atob(s), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a.buffer; }

  function animateWave(v) {
    if (!S || S.voice !== v || !waveBars || !waveBars.length) return;
    var outBins = new Uint8Array(32), micBins = new Uint8Array(32), peak = 0;
    if (v.outAn) { v.outAn.getByteFrequencyData(outBins); for (var j = 0; j < outBins.length; j++) if (outBins[j] > peak) peak = outBins[j]; }
    if (v.micAn && !S.muted) v.micAn.getByteFrequencyData(micBins);
    var t = Date.now() / 300;
    for (var i = 0; i < waveBars.length; i++) {
      var idx = Math.min(31, Math.floor(i * 1.1));
      var val = Math.max(outBins[idx] || 0, micBins[idx] || 0);
      var pct = val > 8 ? Math.min(96, Math.round(18 + (val / 255) * 82)) : Math.round(15 + Math.abs(Math.sin(t + i * 0.4)) * 16);
      waveBars[i].style.height = pct + '%';
    }
    if (orbEl) orbEl.style.transform = 'scale(' + (1 + (peak / 255) * 0.12).toFixed(3) + ')';
    v.raf = requestAnimationFrame(function () { animateWave(v); });
  }

  function ensurePow() {
    if (!S) return Promise.reject(new Error('closed'));
    if (!S.pow) {
      var owner = S;
      var p = solveChallenge();
      S.pow = p;
      p.catch(function () { if (S === owner && S.pow === p) S.pow = null; });
    }
    return S.pow;
  }

  function startCall() {
    if (S.voice) return;
    S.ended = false; S.muted = false;
    var v = S.voice = { ws: null, stream: null, mic: null, micAn: null, out: null, outAn: null, playAt: 0, sources: [], tick: 0, raf: 0, ringTimer: 0, startedAt: 0, curYou: null, curMia: null, heard: '', said: '', turnDone: true };
    callBtn.disabled = true; callBtn.textContent = W.connecting;
    statusEl.textContent = W.ringing;
    cl(callWrap, 'add', 'mia-ringing');
    playRing();
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
      if (!S || S.voice !== v) { stream.getTracks().forEach(function (t) { t.stop(); }); return null; }
      v.stream = stream;
      return ensurePow();
    }, function () {
      if (S && S.voice === v) {
        endCall(false);
        addBubble('sys', W.no_mic);
      }
      throw null;
    }).then(function (pow) {
      if (!pow || !S || S.voice !== v) return;
      S.pow = null;
      var ws = v.ws = new WebSocket('wss://' + RELAY + '/');
      ws.onopen = function () { ws.send(JSON.stringify({ hello: { mode: 'mia_demo', client: 'inspyx-web-mia-demo', pow: pow } })); };
      ws.onmessage = function (e) { if (typeof e.data === 'string' && S && S.voice === v) onMessage(v, e.data); };
      ws.onclose = function () { if (S && S.voice === v && !S.ended) endCall(false); };
    }).catch(function (e) { if (e !== null && S && S.voice === v) { S.pow = null; endCall(false); cl(busyEl, 'add', 'show'); } });
  }

  function onMessage(v, text) {
    var m; try { m = JSON.parse(text); } catch (e) { return; }
    if (m.relay) {
      var st = m.relay.status;
      if (st === 'admitted') beginLiveCall(v, m.relay.seconds || 180);
      else if (st === 'denied') { endCall(false); cl(busyEl, 'add', 'show'); }
      else if (st === 'ended') { S.ended = true; endCall(true); }
      return;
    }
    var c = m.serverContent || m.server_content;
    if (c) {
      if (c.interrupted) stopPlayback(v);
      var turn = c.modelTurn || c.model_turn;
      ((turn && turn.parts) || []).forEach(function (part) {
        var d = part.inlineData || part.inline_data;
        if (d && /audio\/pcm/.test(d.mimeType || d.mime_type || '')) play(v, unb64(d.data));
      });
      var ti = c.inputTranscription || c.input_transcription, to = c.outputTranscription || c.output_transcription;
      if (ti && ti.text) {
        if (v.turnDone || v.curMia) { v.heard = ''; v.curMia = null; v.curYou = null; v.turnDone = false; }
        v.heard += ti.text;
        var heardClean = cleanSpeech(v.heard);
        if (heardClean) {
          if (!v.curYou) { v.curMia = null; v.curYou = addBubble('you', ''); }
          v.curYou.textContent = clip(heardClean, 220);
          transcriptEl.scrollTop = transcriptEl.scrollHeight;
        }
      }
      if (to && to.text) {
        if (v.curYou) { v.said = ''; v.curYou = null; v.curMia = null; }
        v.said += to.text;
        var saidClean = cleanSpeech(v.said);
        if (saidClean) {
          if (!v.curMia) v.curMia = addBubble('mia', '');
          v.curMia.textContent = clip(saidClean, 320);
          transcriptEl.scrollTop = transcriptEl.scrollHeight;
        } else if (v.curMia) {
          v.curMia.remove();
          v.curMia = null;
        }
      }
      if (c.turnComplete || c.turn_complete) { v.turnDone = true; v.curYou = null; v.curMia = null; v.said = ''; }
    }
    var tc = m.toolCall || m.tool_call;
    if (tc) {
      var calls = tc.functionCalls || tc.function_calls || [];
      var out = calls.slice(0, 8).map(function (f) { return { id: f.id, name: f.name, response: runTool(f.name, f.args) }; });
      if (out.length && v.ws && v.ws.readyState === 1) v.ws.send(JSON.stringify({ tool_response: { function_responses: out } }));
    }
  }

  function beginLiveCall(v, seconds) {
    cl(callWrap, 'remove', 'mia-ringing'); cl(callWrap, 'add', 'mia-live');
    callBtn.hidden = true; activeRow.hidden = false;
    timerEl.hidden = false;
    v.startedAt = Date.now();
    var ends = v.startedAt + seconds * 1000;
    var tick = function () {
      var elapsed = Math.max(0, Math.floor((Date.now() - v.startedAt) / 1000));
      var left = Math.max(0, Math.round((ends - Date.now()) / 1000));
      statusEl.textContent = W.connected + ' \u00b7 ' + ('0' + Math.floor(elapsed / 60)).slice(-2) + ':' + ('0' + elapsed % 60).slice(-2);
      timerEl.textContent = fill(W.left, { t: Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2) });
    };
    tick(); v.tick = setInterval(tick, 1000);
    renderDesk();
    var ctx = v.mic = new AudioContext();
    ctx.audioWorklet.addModule('/assets/try/mic-worklet.js').then(function () {
      if (!S || S.voice !== v) return;
      var src = ctx.createMediaStreamSource(v.stream);
      var an = v.micAn = ctx.createAnalyser(); an.fftSize = 64; src.connect(an);
      var node = new AudioWorkletNode(ctx, 'mic-chunks');
      node.port.onmessage = function (e) {
        if (!S.muted && v.ws && v.ws.readyState === 1) {
          v.ws.send(JSON.stringify({ realtime_input: { media_chunks: [{ mime_type: 'audio/pcm;rate=16000', data: b64(e.data) }] } }));
        }
      };
      src.connect(node);
      animateWave(v);
      // Trigger Mia's warm pickup greeting immediately after ring!
      v.ringTimer = setTimeout(function () {
        if (S && S.voice === v && v.ws && v.ws.readyState === 1) {
          v.ws.send(JSON.stringify({ client_content: { turns: [{ role: 'user', parts: [{ text: '[Call connected — answer the phone warmly now.]' }] }], turn_complete: true } }));
        }
      }, 350);
    }).catch(function () { if (S && S.voice === v) { endCall(false); cl(busyEl, 'add', 'show'); } });
  }

  function play(v, buf) {
    if (!v.out) {
      v.out = new AudioContext({ sampleRate: 24000 });
      v.outAn = v.out.createAnalyser(); v.outAn.fftSize = 64;
      v.outAn.connect(v.out.destination);
      v.playAt = 0;
    }
    var pcm = new Int16Array(buf), f = new Float32Array(pcm.length);
    for (var i = 0; i < pcm.length; i++) f[i] = pcm[i] / 0x8000;
    var b = v.out.createBuffer(1, f.length, 24000); b.copyToChannel(f, 0);
    var s = v.out.createBufferSource(); s.buffer = b; s.connect(v.outAn);
    var at = Math.max(v.out.currentTime, v.playAt); s.start(at); v.playAt = at + b.duration;
    v.sources.push(s); s.onended = function () { v.sources.splice(v.sources.indexOf(s), 1); };
  }
  function stopPlayback(v) { v.sources.slice().forEach(function (s) { try { s.stop(); } catch (e) { /* done */ } }); v.sources = []; v.playAt = 0; }

  function toggleMute() {
    if (!S || !S.voice) return;
    S.muted = !S.muted;
    if (S.voice.stream) S.voice.stream.getAudioTracks().forEach(function (t) { t.enabled = !S.muted; });
    cl(muteBtn, S.muted ? 'add' : 'remove', 'muted');
    muteBtn.textContent = S.muted ? W.unmute : W.mute;
  }

  function endCall(showDone) {
    var v = S && S.voice;
    if (v) {
      S.voice = null;
      clearInterval(v.tick); clearTimeout(v.ringTimer);
      if (v.raf) cancelAnimationFrame(v.raf);
      if (v.ws) { try { v.ws.close(); } catch (e) { /* closed */ } }
      if (v.stream) v.stream.getTracks().forEach(function (t) { t.stop(); });
      if (v.mic) v.mic.close().catch(function () {});
      if (v.out) { stopPlayback(v); v.out.close().catch(function () {}); }
    }
    if (callWrap) cl(callWrap, 'remove', 'mia-ringing', 'mia-live');
    if (orbEl) orbEl.style.transform = '';
    if (callBtn) { callBtn.hidden = false; callBtn.disabled = false; callBtn.textContent = W.call_now; }
    if (activeRow) activeRow.hidden = true;
    if (timerEl) timerEl.hidden = true;
    if (statusEl) statusEl.textContent = W.ready_sub;
    if (showDone && doneEl) cl(doneEl, 'add', 'show');
    if (S) renderDesk();
  }

  function switchToSpex() {
    var opener = S && S.opener;
    close();
    if (window.InspyxDemos && window.InspyxDemos.openSpex) window.InspyxDemos.openSpex(opener);
  }

  // ---- Build Overlay DOM --------------------------------------------------------------------------------------------
  function build() {
    root = el('div', 'try-veil', null, { role: 'dialog', 'aria-modal': 'true', 'aria-label': W.call_now, 'data-mia-veil': '' });
    var topBar = el('div', 'top-bar'), sw = el('div', 'switcher');
    var swSpex = el('button', null, null, { type: 'button', 'data-ty-sw': 'spex' });
    add(swSpex, el('i', 'sw-dot'), el('span', null, W.sw_spex));
    swSpex.addEventListener('click', switchToSpex);
    var swMia = el('button', 'sw-on', null, { type: 'button', 'data-ty-sw': 'mia' });
    add(swMia, el('i', 'sw-dot sw-dot-mia'), el('span', null, W.sw_mia));
    var mobDesk = el('button', 'mob-desk-btn', 'Desk & Prompts', { type: 'button', 'data-ty-mob-desk': '' });
    mobDesk.addEventListener('click', function () {
      var on = root.classList.toggle('ty-side-open');
      mobDesk.textContent = on ? 'Back to Call' : 'Desk & Prompts';
    });
    add(topBar, add(sw, swSpex, swMia), mobDesk);

    var x = el('button', 'try-x', '\u00d7', { type: 'button', 'aria-label': W.close });
    x.addEventListener('click', close);

    var stage = el('div', 'stage');
    var slot = el('div', 'iph-slot');
    var iph = el('div', 'iph'), scr = el('div', 'iph-screen mia-screen');
    add(scr, el('div', 'iph-island'), add(el('div', 'iph-status'), el('span', null, '9:41'), el('span', null, '\u25cf\u25cf\u25cf 100%')), el('div', 'iph-glare'));
    timerEl = el('div', 'timer', null, { 'data-mia-timer': '' }); timerEl.hidden = true;

    callWrap = el('div', 'mia-call', null, { 'data-mia-call': '' });
    var who = add(el('div', 'mia-who'), el('small', null, 'Incoming Demo Line'), el('b', null, COMPANY));
    statusEl = el('div', 'mia-status', W.ready_sub, { 'data-mia-status': '' });
    var orbWrap = el('div', 'mia-orb-wrap');
    orbEl = el('div', 'mia-orb', 'M');
    add(orbWrap, el('div', 'mia-ring'), orbEl);

    var wave = el('div', 'wave wave-mia mia-wave'); waveBars = [];
    for (var i = 0; i < 18; i++) { var b = el('i'); waveBars.push(b); wave.appendChild(b); }

    transcriptEl = el('div', 'mia-transcript', null, { 'data-mia-transcript': '', 'aria-live': 'polite' });
    addBubble('sys', 'Tap Call Mia live or try a prompt on the right.');

    var controls = el('div', 'mia-controls');
    callBtn = el('button', 'call-btn', W.call_now, { type: 'button', 'data-mia-start': '' });
    callBtn.addEventListener('click', startCall);
    activeRow = el('div', 'call-row'); activeRow.hidden = true;
    muteBtn = el('button', 'call-round call-mute', W.mute, { type: 'button', 'data-mia-mute': '' });
    muteBtn.addEventListener('click', toggleMute);
    endBtn = el('button', 'call-round call-end', W.end, { type: 'button', 'data-mia-end': '' });
    endBtn.addEventListener('click', function () { endCall(true); });
    add(activeRow, muteBtn, endBtn);
    add(controls, callBtn, activeRow, el('div', 'mia-hint-note', 'Mia answers in her live voice \u00b7 $24.95/mo'));
    add(callWrap, who, statusEl, orbWrap, wave, transcriptEl, controls);

    busyEl = el('div', 'busy', null, { 'data-mia-busy': '' });
    var again = el('button', null, W.busy_again, { type: 'button' });
    again.addEventListener('click', function () { cl(busyEl, 'remove', 'show'); ensurePow(); });
    add(busyEl, add(el('div'), el('b', null, W.busy_title), el('p', null, W.busy_text), again));

    doneEl = el('div', 'done-card', null, { 'data-mia-done': '' });
    var ctaMia = el('a', null, W.done_cta, { href: '/signup?want=mia' });
    ctaMia.addEventListener('click', close);
    var toSpex = el('button', null, W.done_spex, { type: 'button' });
    toSpex.addEventListener('click', switchToSpex);
    var keepBtn = el('button', null, W.done_again, { type: 'button' });
    keepBtn.addEventListener('click', function () { cl(doneEl, 'remove', 'show'); });
    add(doneEl, add(el('div'), el('b', null, W.done_title), el('p', null, W.done_text), ctaMia, el('br'), toSpex, el('br'), keepBtn));

    add(scr, timerEl, callWrap, busyEl, doneEl);
    add(slot, add(iph, scr));

    // Right panel: Live Automation Desk
    var side = el('aside', 'try-side', null, { 'data-mia-desk': '' });
    deskStatus = el('span', null, 'Ready for call');
    var kicker = add(el('div', 'try-kicker try-kicker-mia'), el('i'), el('span', null, W.kicker + ' \u00b7 '), deskStatus);

    var ul = el('ul');
    W.prompts.forEach(function (pObj) {
      var li = el('li');
      var chip = el('button', 'prompt-chip prompt-chip-mia', null, { type: 'button', 'data-mia-prompt': pObj.id });
      add(chip, el('b', null, '\u201c' + pObj.text + '\u201d'), el('span', 'chip-badge', pObj.tag));
      chip.addEventListener('click', function () { sendOrSimulatePrompt(pObj); });
      ul.appendChild(add(li, chip));
    });

    var cmdForm = el('form', 'cmd-form cmd-form-mia');
    var cmdInput = el('input', null, null, { type: 'text', placeholder: W.cmd_placeholder, 'aria-label': W.cmd_placeholder, 'data-mia-cmd': '' });
    var cmdBtn = el('button', null, W.cmd_send, { type: 'submit' });
    cmdForm.addEventListener('submit', function (e) { e.preventDefault(); sendTypedCaller(cmdInput.value); cmdInput.value = ''; });
    add(cmdForm, cmdInput, cmdBtn);

    var grid = el('div', 'desk-grid');
    propBody = el('div', 'desk-body', null, { 'data-mia-prop': '' });
    propCard = add(el('section', 'desk-card'), el('h3', null, '1. Property Lookup'), propBody);

    quoteBody = el('div', 'desk-body', null, { 'data-mia-quote': '' });
    quoteCard = add(el('section', 'desk-card'), el('h3', null, '2. Dynamic Price Quote'), quoteBody);

    calBody = el('div', 'desk-body', null, { 'data-mia-cal': '' });
    calCard = add(el('section', 'desk-card'), el('h3', null, '3. Live Inspector Calendar'), calBody);

    autoBody = el('div', 'desk-body', null, { 'data-mia-auto': '' });
    autoCard = add(el('section', 'desk-card'), el('h3', null, '4. Automatic Booking Cascade'), autoBody);

    previewWrap = el('div', null, null, { 'data-mia-preview-wrap': '' });

    msgBody = el('div', 'desk-body', null, { 'data-mia-msg': '' });
    msgCard = add(el('section', 'desk-card'), el('h3', null, '5. Inspector Messages & Callbacks'), msgBody);

    add(grid, propCard, quoteCard, calCard, autoCard, previewWrap, msgCard);

    var ctaRow = el('div', 'side-cta');
    var aMia = el('a', 'cta-primary', W.done_cta, { href: '/signup?want=mia' }); aMia.addEventListener('click', close);
    var aBoth = el('a', 'cta-ghost', W.done_both, { href: '/signup?want=both' }); aBoth.addEventListener('click', close);
    var bSpex = el('button', 'cta-ghost', W.done_spex, { type: 'button' }); bSpex.addEventListener('click', switchToSpex);
    add(ctaRow, aMia, aBoth, bSpex);

    add(side, kicker, el('h2', null, W.side_title), el('p', null, W.side_text), ul, cmdForm, grid, ctaRow, el('p', 'try-meter', W.note));
    add(stage, slot, side);
    add(root, topBar, x, stage);
    root.addEventListener('click', function (e) { if (e.target === root || e.target === stage) close(); });
    renderDesk(); lightNext();
  }

  function onKey(e) { if (e.key === 'Escape') close(); }
  function fit() {
    if (!root) return;
    var s = Math.min(1, (window.innerHeight - 96) / 844, (window.innerWidth - 32) / 400);
    root.style.setProperty('--s', String(Math.max(0.5, s)));
  }

  function open(opener) {
    if (window.TrySpex && window.TrySpex.isOpen && window.TrySpex.isOpen()) window.TrySpex.close();
    if (S) return;
    S = fresh(); S.opener = opener || null;
    build();
    document.body.appendChild(root);
    S.overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', fit); fit();
    root.querySelector('.ty-try-x').focus();
    ensurePow();
  }

  function close() {
    if (!S) return;
    var v = S.voice;
    if (v) {
      S.voice = null;
      clearInterval(v.tick); clearTimeout(v.ringTimer);
      if (v.raf) cancelAnimationFrame(v.raf);
      if (v.ws) { try { v.ws.close(); } catch (e) { /* closed */ } }
      if (v.stream) v.stream.getTracks().forEach(function (t) { t.stop(); });
      if (v.mic) v.mic.close().catch(function () {});
      if (v.out) { stopPlayback(v); v.out.close().catch(function () {}); }
    }
    if (S.worker) S.worker.terminate();
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', fit);
    document.documentElement.style.overflow = S.overflow || '';
    var opener = S.opener;
    root.remove(); root = null; S = null;
    if (opener) opener.focus({ preventScroll: true });
  }

  window.TryMia = {
    open: open,
    close: close,
    isOpen: function () { return !!S; },
    _run: function (n, a) { return S ? runTool(n, a) : null; }
  };
})();

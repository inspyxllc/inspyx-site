/* TRY SPEX (inspyx.com home page, 2026-11-23; upgraded studio 2026-12-05):
   Talk to the real Spex on a demo house. Loaded lazily by try.js on click.
   - Web copies of the real app's screens (Walk, Item with Details/Photos/Findings, Camera with Zoom/Light/Flash,
     Photo Viewer with live SVG Voice Markup & Close-ups, and Live Report) in Look A.
   - Real Web Audio AnalyserNode drives the live voice waveform from both mic and Spex's 24 kHz voice.
   - Every model output (findings, captions, labels) is written as textContent only (zero HTML injection).
   - Interactive prompt chips and a type-a-command bar let visitors trigger live voice turns or try actions even
     without a microphone. */
(function () {
  'use strict';
  var RELAY = 'chat---spex-relay-yu5bdad2fa-uc.a.run.app';
  var PHOTOS = '/assets/try/photos/';
  var W = {
    kicker: 'LIVE VOICE COMPANION',
    side_title: 'Inspect a house, hands-free.',
    side_text: 'This is the real Spex. Talk naturally — or tap any step below — to navigate, zoom the camera, circle defects on photos, and build the report live.',
    side_prompts: [
      { id: 'place', text: 'Go to the water heater', tag: 'Navigate' },
      { id: 'cam', text: 'Open the camera, zoom to 2x, turn on the light, take it', tag: 'Camera' },
      { id: 'mark', text: 'Pull up the photo and put a red arrow on the rust', tag: 'Markup' },
      { id: 'find', text: 'Rust flakes in the burner compartment, call it a repair', tag: 'Finding' },
      { id: 'rate', text: 'Mark the water heater inspected', tag: 'Status' }
    ],
    cmd_placeholder: 'Or type a command to Spex\u2026',
    cmd_send: 'Send',
    feed_title: 'Live app automations',
    feed_empty: 'Actions Spex performs appear here in real time.',
    side_note: 'About 3 minutes on a demo house. Nothing is saved or stored.',
    credits: 'Photos: Zach Miller, Robin Joshua and Canada\u2019s Restoration Services on Unsplash; Wikimedia Commons contributors (CC0, CC BY, CC BY-SA).',
    credits_link: 'Photo credits',
    close: 'Close the demo',
    sw_spex: 'Spex',
    sw_mia: 'Mia',
    cta_plan: 'Start your plan',
    cta_mia: 'Try Mia next \u2192',
    talk: 'Talk to Spex', connecting: 'Connecting to Spex\u2026', listening: 'Spex is listening', stop: 'Tap to stop',
    left: '{t} left',
    hint_first: 'Tap \u201cTalk to Spex\u201d and say: \u201cGo to the water heater\u201d',
    hint_camera: 'Try: \u201cOpen the camera, zoom to 2x, turn on the light\u201d or \u201cPull up the photo\u201d',
    hint_take: 'Say \u201cZoom to 2x\u201d, \u201cLight on\u201d, or \u201cTake it\u201d',
    hint_photo: 'Try: \u201cPut a red arrow on the rust\u201d or \u201cCircle the gas valve\u201d',
    hint_finding: 'Try: \u201cRust flakes in the burner, call it a repair\u201d',
    hint_report: 'Tap Report to see your live report with marked photos',
    photo_n: 'Photo {n}', photo_of: 'Photo {i} of {n}', photo_close: 'Close', photo_prev: 'Previous photo', photo_next: 'Next photo',
    no_mic: 'The microphone is off \u2014 you can still tap around or open Commands & Feed.',
    busy_title: 'Spex is busy right now', busy_text: 'A lot of inspectors are trying Spex at the moment. Try again in a few minutes, or tap around the phone right now.',
    busy_again: 'Try again',
    done_title: 'That\u2019s Spex.', done_text: 'You talk. Spex runs the camera, marks photos, and writes the report while you walk.', done_cta: 'Start your plan', done_mia: 'Try Mia next', done_again: 'Keep looking around',
    today: 'Today', inspection: 'Inspection', report: 'Report', walk: 'Walk', done: 'Done', walk_label: 'Walk the house',
    details: 'Details', condition: 'Condition', photos: 'Photos', findings: 'Findings', camera_close: 'Close',
    rate: ['Inspected', 'Not inspected', 'Not present'],
    mark_saved: 'Marked copy saved to report',
    report_title: 'Home Inspection Report', prepared: 'Prepared by {c}', report_ready: 'Report synced \u2014 ready to deliver in 1 tap',
    kinds: { safety_hazard: 'Safety', recommendation: 'Repair', maintenance: 'Maintenance', information: 'Note', none: 'Severity to set' },
    done_of: '{d} of {n} done', one_finding: '1 finding', findings_n: '{n} findings'
  };
  var COMPANY = 'Saltmeadow Home Inspections';
  var ADDRESS = '7314 Willet Marsh Ct.';
  var HOUSE = 'Tampa, FL \u00b7 2 stories \u00b7 1925 \u00b7 2,480 sq ft';
  var PLACES = [
    { id: 'exterior', title: 'Exterior', room: 'Exterior', photo: 'exterior.jpg', n: 8, d: 8,
      info: { Siding: 'Stucco', 'Approximate age': 'Original' } },
    { id: 'roof', title: 'Roof', room: 'Roof', photo: 'roof.jpg', n: 6, d: 5,
      info: { Material: 'Clay tile', 'Viewed from': 'Drone' } },
    { id: 'kitchen', title: 'Kitchen', room: 'Kitchen', photo: 'kitchen.jpg', n: 9, d: 3,
      info: { Countertops: 'Quartz', 'GFCI protection': 'Present' } },
    { id: 'water heater', title: 'Water heater', room: 'Garage', photo: 'water-heater.jpg', shot: 'water-heater-rust.jpg', n: 4, d: 0,
      info: { 'Fuel type': 'Gas', Capacity: '50 gal', 'Approximate age': '10 years (2016)' },
      fact: ['Equipment note', 'Gas, 50 gallons, made 2016 (about 10 years old).'] },
    { id: 'electrical panel', title: 'Electrical panel', room: 'Garage', photo: 'electrical-panel.jpg', n: 7, d: 0,
      info: { 'Panel rating': '200 amp', 'Main disconnect': 'Present' } },
    { id: 'attic', title: 'Attic', room: 'Attic', photo: 'attic.jpg', n: 5, d: 0,
      info: { Insulation: 'Blown cellulose', Ventilation: 'Ridge vent' } }
  ];
  var SAMPLE_REPORT_FINDS = [
    { place: 'Roof', title: 'Cracked clay ridge tiles', text: 'Two cracked clay tiles observed along the west ridge. Recommend a licensed roofing contractor repair to prevent moisture intrusion.', sev: 'recommendation' },
    { place: 'Exterior', title: 'Tree limbs contacting stucco', text: 'Foliage contacts the north exterior wall; trim back 18 inches to prevent moisture retention and pest access.', sev: 'maintenance' }
  ];
  var KINDS = ['safety_hazard', 'recommendation', 'maintenance', 'information'];
  var MARK_COLORS = { red: '#EF4444', yellow: '#FACC15', orange: '#F97316', green: '#22C55E', blue: '#3B82F6', white: '#FFFFFF', black: '#0E1420' };
  var MARKS_ON = true;
  var FULL_APP = 'Say: "In the full app I\'d do that; this demo shows a few things," and offer something to try.';
  var CONDITIONS = ['inspected', 'not inspected', 'not present'];
  var place = function (id) { return PLACES.filter(function (p) { return p.id === id; })[0] || null; };
  var fill = function (s, o) { Object.keys(o).forEach(function (k) { s = s.split('{' + k + '}').join(o[k]); }); return s; };
  var clip = function (v, n) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n); };
  var cleanSpeech = function (v) {
    return String(v == null ? '' : v)
      .replace(/(?:<|\{)\s*(?:no[\s_-]*speech|noise|silence|pause|applause|laugh\w*|music|cough|sigh|breath|inaudible|unintelligible|crosstalk|beep|ring)\s*(?:>|\})/gi, ' ')
      .replace(/(?:<|\{)[a-z\s_-]*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  function el(tag, cls, text, attrs) {
    var e = document.createElement(tag);
    if (cls) e.className = cls.split(' ').map(function (c) { return 'ty-' + c; }).join(' ');
    if (text != null) e.textContent = text;
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    return e;
  }
  function cl(e, op) { for (var i = 2; i < arguments.length; i++) e.classList[op]('ty-' + arguments[i]); }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }

  var S = null;
  function fresh() {
    var details = {};
    PLACES.forEach(function (p) { details[p.id] = Object.assign({}, p.info || {}); });
    return {
      screen: 'walk', at: null, camera: false, camZoom: 1, camLight: false, camFlash: 'auto',
      rates: {}, photos: {}, marks: {}, savedMarks: {}, finds: {}, details: details, freshDetail: null,
      seq: 0, markSeq: 0, view: -1, voice: null, ended: false, opener: null,
      donePrompts: {}, feed: [], toastTimer: 0, removesAsked: {}
    };
  }

  var root, screen, timer, hint, spex, you, say, busy, doneCard, feedEl, toastEl, waveBars;

  function logActivity(title, detail) {
    if (!S) return;
    S.feed.unshift({ title: title, detail: detail || '' });
    if (S.feed.length > 12) S.feed.length = 12;
    renderFeed();
  }
  function renderFeed() {
    if (!feedEl) return;
    feedEl.textContent = '';
    if (!S || !S.feed.length) {
      feedEl.appendChild(el('div', 'feed-empty', W.feed_empty));
      return;
    }
    S.feed.forEach(function (item) {
      var row = el('div', 'feed-item');
      var txt = el('div');
      add(txt, el('b', null, item.title), item.detail ? el('span', null, ' \u00b7 ' + item.detail) : null);
      add(row, el('i', 'feed-dot'), txt);
      feedEl.appendChild(row);
    });
  }
  // One phrase is lit at a time: the first one not yet said, so a visitor always knows what comes next.
  function lightNext() {
    if (!S || !root) return;
    var next = W.side_prompts.filter(function (p) { return !S.donePrompts[p.id]; })[0];
    [].forEach.call(root.querySelectorAll('[data-ty-prompt]'), function (b) {
      var on = !!next && b.getAttribute('data-ty-prompt') === next.id;
      cl(b, on ? 'add' : 'remove', 'chip-next');
      if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    if (!next) setHint(W.hint_report);
  }
  function markPromptDone(id) {
    if (!S || !root) return;
    S.donePrompts[id] = true;
    var btn = root.querySelector('[data-ty-prompt="' + id + '"]');
    if (btn) {
      cl(btn, 'add', 'chip-done');
      var b = btn.querySelector('.ty-chip-badge');
      if (b) b.textContent = '\u2713 Done';
    }
    lightNext();
  }
  function showToast(text, onUndo) {
    if (!root) return;
    clearTimeout(S.toastTimer);
    if (toastEl) { toastEl.remove(); toastEl = null; }
    toastEl = el('div', 'toast', null, { role: 'status' });
    toastEl.appendChild(el('span', null, text));
    if (onUndo) {
      var u = el('button', null, 'Undo', { type: 'button' });
      u.addEventListener('click', function () {
        if (toastEl) { toastEl.remove(); toastEl = null; }
        onUndo();
      });
      toastEl.appendChild(u);
    }
    root.querySelector('.ty-iph-screen').appendChild(toastEl);
    S.toastTimer = setTimeout(function () { if (toastEl) { toastEl.remove(); toastEl = null; } }, 4500);
  }

  /* Synthesized short camera shutter click (Web Audio API — zero external assets). */
  function playShutter() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      var len = Math.floor(ctx.sampleRate * 0.055);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.18)) * 0.35;
      var src = ctx.createBufferSource(); src.buffer = buf;
      var filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 2400;
      src.connect(filt).connect(ctx.destination);
      src.start();
      setTimeout(function () { ctx.close().catch(function () {}); }, 250);
    } catch (e) { /* audio optional */ }
  }

  /* Render SVG annotations (arrow, circle, box + label) in 0-1000 normalized coordinates. */
  function marksSvg(list) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 1000 1000');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'ty-marks-svg');
    (list || []).forEach(function (m) {
      var b = m.box || [420, 320, 680, 680];
      var ymin = b[0], xmin = b[1], ymax = b[2], xmax = b[3];
      var col = MARK_COLORS[m.color] || MARK_COLORS.red;
      var cx = (xmin + xmax) / 2, cy = (ymin + ymax) / 2;
      var w = Math.max(40, xmax - xmin), h = Math.max(40, ymax - ymin);
      if (m.shape === 'circle') {
        var e = document.createElementNS(NS, 'ellipse');
        e.setAttribute('cx', String(cx)); e.setAttribute('cy', String(cy));
        e.setAttribute('rx', String(w / 2)); e.setAttribute('ry', String(h / 2));
        e.setAttribute('fill', 'none'); e.setAttribute('stroke', col); e.setAttribute('stroke-width', '18');
        svg.appendChild(e);
      } else if (m.shape === 'box') {
        var r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', String(xmin)); r.setAttribute('y', String(ymin));
        r.setAttribute('width', String(w)); r.setAttribute('height', String(h));
        r.setAttribute('rx', '18'); r.setAttribute('fill', 'none'); r.setAttribute('stroke', col); r.setAttribute('stroke-width', '18');
        svg.appendChild(r);
      } else {
        // Arrow pointing into (cx, cy) from upper-left (or upper-right if near left edge)
        var sx = cx > 300 ? Math.max(60, cx - 220) : Math.min(940, cx + 220);
        var sy = cy > 260 ? Math.max(60, cy - 220) : Math.min(940, cy + 220);
        var ang = Math.atan2(cy - sy, cx - sx);
        var head = 66;
        var line = document.createElementNS(NS, 'line');
        line.setAttribute('x1', String(sx)); line.setAttribute('y1', String(sy));
        line.setAttribute('x2', String(cx - Math.cos(ang) * 28)); line.setAttribute('y2', String(cy - Math.sin(ang) * 28));
        line.setAttribute('stroke', col); line.setAttribute('stroke-width', '22'); line.setAttribute('stroke-linecap', 'round');
        svg.appendChild(line);
        var p1x = cx - head * Math.cos(ang - 0.45), p1y = cy - head * Math.sin(ang - 0.45);
        var p2x = cx - head * Math.cos(ang + 0.45), p2y = cy - head * Math.sin(ang + 0.45);
        var poly = document.createElementNS(NS, 'polygon');
        poly.setAttribute('points', cx + ',' + cy + ' ' + p1x + ',' + p1y + ' ' + p2x + ',' + p2y);
        poly.setAttribute('fill', col);
        svg.appendChild(poly);
      }
      if (m.label) {
        var g = document.createElementNS(NS, 'g');
        var lx = Math.max(40, Math.min(620, xmin));
        var ly = Math.max(70, ymin - 24);
        var bg = document.createElementNS(NS, 'rect');
        bg.setAttribute('x', String(lx - 14)); bg.setAttribute('y', String(ly - 42));
        bg.setAttribute('width', String(Math.min(460, m.label.length * 24 + 36))); bg.setAttribute('height', '54');
        bg.setAttribute('rx', '14'); bg.setAttribute('fill', col);
        var tx = document.createElementNS(NS, 'text');
        tx.setAttribute('x', String(lx + 4)); tx.setAttribute('y', String(ly - 4));
        tx.setAttribute('fill', m.color === 'yellow' || m.color === 'white' ? '#0E1420' : '#FFFFFF');
        tx.setAttribute('font-size', '34'); tx.setAttribute('font-weight', '700');
        tx.setAttribute('font-family', '-apple-system,sans-serif');
        tx.textContent = m.label;
        g.appendChild(bg); g.appendChild(tx); svg.appendChild(g);
      }
    });
    return svg;
  }

  function photoKey(pid, idx) { return pid + ':' + idx; }

  /* Item photos list: initial photo, then taken photos & cropped close-ups. */
  function photosOf(p) {
    var base = [{ src: p.photo, label: fill(W.photo_n, { n: 1 }), crop: null }];
    var extra = (S.photos[p.id] || []).map(function (item, idx) {
      if (typeof item === 'string') return { src: item, label: fill(W.photo_n, { n: idx + 2 }), crop: null };
      return { src: item.src, label: item.label || fill(W.photo_n, { n: idx + 2 }), crop: item.crop || null };
    });
    return base.concat(extra);
  }

  // ---- Screens ------------------------------------------------------------------------------------------------------
  function bar(left, title, right, onLeft, onRight, rightPill) {
    var b = el('div', 'bar');
    var l = left ? el('button', 'back', left, { type: 'button' }) : el('span', 'back');
    if (onLeft) l.addEventListener('click', onLeft);
    var r = right ? el('button', rightPill ? 'more rep-pill' : 'more', right, { type: 'button' }) : el('span', 'more');
    if (onRight) r.addEventListener('click', onRight);
    return add(b, l, el('b', null, title), r);
  }

  function walkScreen() {
    var s = el('section', 'scr', null, { 'data-ty-scr': 'walk' });
    var totalNew = listAll().length;
    add(s, bar(W.today, W.inspection, totalNew ? W.report + ' (' + totalNew + ')' : W.report, null, function () { show('report'); }, totalNew > 0));
    var body = el('div', 'body'), house = el('div', 'house'), img = el('img', null, null, { src: PHOTOS + 'exterior.jpg', alt: '' });
    var info = el('div'), prog = el('div', 'prog'), bar2 = el('span', 'prog-fill');
    var done = 0, all = 0;
    PLACES.forEach(function (p) { all += p.n; done += Math.min(p.n, p.d + (S.rates[p.id] ? 1 : 0)); });
    bar2.style.width = Math.round(done / all * 100) + '%';
    add(info, el('strong', null, ADDRESS), el('span', null, HOUSE), add(prog, bar2));
    add(body, add(house, img, info), el('p', 'label', W.walk_label));
    var list = el('div', 'list');
    PLACES.forEach(function (p) {
      var row = el('button', 'row', null, { type: 'button', 'data-ty-place': p.id });
      var d = Math.min(p.n, p.d + (S.rates[p.id] ? 1 : 0)), finds = (S.finds[p.id] || []).length;
      var status = fill(W.done_of, { d: d, n: p.n }) + (finds === 1 ? ' \u00b7 ' + W.one_finding : finds > 1 ? ' \u00b7 ' + fill(W.findings_n, { n: finds }) : '');
      var t = add(el('span', 't', p.room === p.title ? p.title : p.room + ' \u00b7 ' + p.title), el('small', null, status));
      add(row, ring(d, p.n), t, el('span', 'chev', '\u203a', { 'aria-hidden': 'true' }));
      row.addEventListener('click', function () { openPlace(p.id); });
      list.appendChild(row);
    });
    return add(s, add(body, list));
  }

  /* The app's RoomRing (walk_marks.dart): exact Look A colors checked by tools/check_try.js. */
  function ring(done, total) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 26 26'); svg.setAttribute('class', 'ty-ring'); svg.setAttribute('aria-hidden', 'true');
    var c = function (attrs) { var e = document.createElementNS(NS, 'circle'); Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); }); svg.appendChild(e); return e; };
    if (total > 0 && done >= total) {
      c({ cx: 13, cy: 13, r: 13, fill: '#157347' });
      var path = document.createElementNS(NS, 'path');
      path.setAttribute('d', 'M8 13.5l3.2 3.2L18.5 9.4'); path.setAttribute('fill', 'none'); path.setAttribute('stroke', '#fff'); path.setAttribute('stroke-width', '2.4'); path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(path);
    } else {
      var r = 10, len = 2 * Math.PI * r;
      c({ cx: 13, cy: 13, r: r, fill: 'none', stroke: 'rgba(128,138,152,.45)', 'stroke-width': 3 });
      c({ cx: 13, cy: 13, r: r, fill: 'none', stroke: '#1D62D8', 'stroke-width': 3, 'stroke-dasharray': (len * (total ? done / total : 0)).toFixed(2) + ' ' + len.toFixed(2), transform: 'rotate(-90 13 13)', 'stroke-linecap': 'butt' });
    }
    return svg;
  }

  function itemScreen(p) {
    var s = el('section', 'scr', null, { 'data-ty-scr': 'item' });
    add(s, bar('\u2039 ' + W.walk, p.title, W.report, function () { show('walk'); }, function () { show('report'); }));
    var body = el('div', 'body');
    var rate = el('div', 'rate');
    W.rate.forEach(function (label, i) {
      var b = el('button', S.rates[p.id] === CONDITIONS[i] ? 'on' : null, label, { type: 'button', 'data-ty-rate': CONDITIONS[i] });
      b.addEventListener('click', function () { setRate(p.id, CONDITIONS[i]); });
      rate.appendChild(b);
    });
    // Structured item details (editable via set_item_info)
    var detObj = S.details[p.id] || {};
    var detKeys = Object.keys(detObj);
    var detGrid = detKeys.length ? el('div', 'details', null, { 'data-ty-details': '' }) : null;
    if (detGrid) {
      detKeys.forEach(function (k) {
        var chip = el('div', 'detail-chip' + (S.freshDetail === p.id + ':' + k ? ' new' : ''));
        add(chip, el('small', null, k), el('b', null, detObj[k]));
        detGrid.appendChild(chip);
      });
    }

    var photos = el('div', 'photos');
    photosOf(p).forEach(function (f, n) {
      var i = el('button', 'shot', null, { type: 'button', 'aria-label': f.label, 'data-ty-photo': String(n + 1) });
      if (n > 0) i.setAttribute('data-ty-taken', '');
      i.style.backgroundImage = 'url(' + PHOTOS + f.src + ')';
      if (f.crop) {
        i.style.backgroundSize = '210%';
        i.style.backgroundPosition = Math.round((f.crop[1] + f.crop[3]) / 20) + '% ' + Math.round((f.crop[0] + f.crop[2]) / 20) + '%';
        i.appendChild(el('span', 'shot-crop', 'Close-up'));
      }
      var mks = S.marks[photoKey(p.id, n)] || [];
      if (mks.length) {
        i.appendChild(marksSvg(mks));
        i.appendChild(el('span', 'shot-badge', S.savedMarks[photoKey(p.id, n)] ? 'Marked' : String(mks.length)));
      }
      i.addEventListener('click', function () { showPhoto(n); });
      photos.appendChild(i);
    });
    var cam = el('button', 'add', '+', { type: 'button', 'aria-label': 'Camera' });
    cam.addEventListener('click', function () { openCamera(); });
    photos.appendChild(cam);

    var finds = el('div', null, null, { 'data-ty-finds': '' });
    if (p.fact) finds.appendChild(findCard(p.fact[0], p.fact[1], null));
    (S.finds[p.id] || []).forEach(function (f) { finds.appendChild(findCard(f.title, f.text, f.sev || 'none')); });
    add(body, el('p', 'label', W.condition), rate);
    if (detGrid) add(body, el('p', 'label', W.details), detGrid);
    add(body, el('p', 'label', W.photos), photos, el('p', 'label', W.findings), finds);
    return add(s, body);
  }

  function findCard(title, text, kind, photoObj, photoMarks) {
    var c = el('div', 'find' + (kind ? ' new sev-' + kind : ''));
    if (!kind) c.style.boxShadow = 'inset 3.5px 0 0 #157347, 0 1px 0 var(--a-hair)';
    add(c, el('b', null, title), el('p', null, text));
    if (photoObj) {
      var th = el('div', 'find-thumb');
      th.style.backgroundImage = 'url(' + PHOTOS + photoObj.src + ')';
      if (photoMarks && photoMarks.length) th.appendChild(marksSvg(photoMarks));
      c.appendChild(th);
    }
    if (kind) c.appendChild(el('span', 'tag', W.kinds[kind]));
    return c;
  }

  function cameraScreen(p) {
    var s = el('section', 'scr cam', null, { 'data-ty-scr': 'camera', 'data-ty-zoom': String(S.camZoom), 'data-ty-light': S.camLight ? 'on' : 'off' });
    var close = el('button', 'close', W.camera_close, { type: 'button' });
    close.addEventListener('click', function () { S.camera = false; show('item'); });
    var hud = el('div', 'cam-hud');
    var lightBtn = el('button', 'cam-pill' + (S.camLight ? ' pill-on' : ''), S.camLight ? 'Light ON' : 'Light', { type: 'button', 'data-ty-light-btn': '' });
    lightBtn.addEventListener('click', function () { S.camLight = !S.camLight; show('camera'); });
    var flashBtn = el('button', 'cam-pill' + (S.camFlash === 'on' ? ' pill-on' : ''), 'Flash ' + S.camFlash, { type: 'button', 'data-ty-flash-btn': '' });
    flashBtn.addEventListener('click', function () { S.camFlash = S.camFlash === 'auto' ? 'on' : S.camFlash === 'on' ? 'off' : 'auto'; show('camera'); });
    add(hud, lightBtn, flashBtn);

    var wrap = el('div', 'view-wrap');
    var view = el('div', 'view'); view.style.backgroundImage = 'url(' + PHOTOS + (p.shot || p.photo) + ')';
    var scale = S.camZoom <= 0.6 ? 0.88 : Math.min(2.6, 1 + (S.camZoom - 1) * 0.45);
    view.style.transform = 'scale(' + scale.toFixed(2) + ')';
    var beam = el('div', 'cam-beam' + (S.camLight ? ' beam-on' : ''));
    var zooms = el('div', 'cam-zooms');
    [0.5, 1, 2, 4].forEach(function (z) {
      var zb = el('button', Math.abs(S.camZoom - z) < 0.2 ? 'z-on' : null, z + '\u00d7', { type: 'button' });
      zb.addEventListener('click', function () { S.camZoom = z; show('camera'); });
      zooms.appendChild(zb);
    });
    add(wrap, view, beam, zooms);
    var shut = el('div', 'shut'), b = el('button', null, null, { type: 'button', 'aria-label': 'Take the photo' });
    b.addEventListener('click', function () { takePhoto(); });
    return add(s, close, hud, wrap, add(shut, b), el('div', 'flash', null, { 'data-ty-flash': '' }));
  }

  function photoScreen(p) {
    var all = photosOf(p), f = all[S.view] || all[0];
    var pk = photoKey(p.id, S.view);
    var mks = S.marks[pk] || [];
    var s = el('section', 'scr cam view-scr', null, { 'data-ty-scr': 'photo' });
    var close = el('button', 'close', W.photo_close, { type: 'button' });
    close.addEventListener('click', function () { S.view = -1; show('item'); });
    var savedBadge = S.savedMarks[pk] ? el('div', 'mark-saved', '\u2713 ' + W.mark_saved, { 'data-ty-mark-saved': '' }) : null;
    var wrap = el('div', 'view-wrap');
    var stage = el('div', 'photo-stage', null, { role: 'img', 'aria-label': f.label });
    var img = el('img', null, null, { src: PHOTOS + f.src, alt: f.label });
    if (f.crop) {
      img.style.transformOrigin = Math.round((f.crop[1] + f.crop[3]) / 20) + '% ' + Math.round((f.crop[0] + f.crop[2]) / 20) + '%';
      img.style.transform = 'scale(2.1)';
    }
    add(stage, img, marksSvg(mks));
    wrap.appendChild(stage);
    var nav = el('div', 'photo-nav'), prev = el('button', null, '\u2039', { type: 'button', 'aria-label': W.photo_prev }), next = el('button', null, '\u203a', { type: 'button', 'aria-label': W.photo_next });
    prev.disabled = S.view <= 0; next.disabled = S.view >= all.length - 1;
    prev.addEventListener('click', function () { showPhoto(S.view - 1); });
    next.addEventListener('click', function () { showPhoto(S.view + 1); });
    add(nav, prev, el('span', null, fill(W.photo_of, { i: S.view + 1, n: all.length }) + (mks.length ? ' \u00b7 ' + mks.length + ' mark' + (mks.length > 1 ? 's' : '') : '')), next);
    return add(s, close, savedBadge, wrap, nav);
  }

  function reportScreen() {
    var s = el('section', 'scr rep', null, { 'data-ty-scr': 'report' });
    var cover = el('div', 'cover'); cover.style.backgroundImage = 'url(' + PHOTOS + 'exterior.jpg)';
    add(cover, add(el('div'), el('b', null, W.report_title), el('span', null, ADDRESS + ' \u00b7 ' + fill(W.prepared, { c: COMPANY }))));
    var liveFinds = listAll();
    var all = liveFinds.map(function (x) {
      var ps = photosOf(x.p);
      var lastIdx = ps.length - 1;
      var mks = S.marks[photoKey(x.p.id, lastIdx)] || S.marks[photoKey(x.p.id, 0)] || [];
      return { place: x.p.title, title: x.f.title, text: x.f.text, sev: x.f.sev || 'none', photo: ps[lastIdx], marks: mks };
    }).concat(SAMPLE_REPORT_FINDS.map(function (x) { return Object.assign({ photo: null, marks: [] }, x); }));
    var count = function (k) { return all.filter(function (x) { return x.sev === k; }).length; };
    var sum = el('div', 'sum');
    [['safety_hazard', 'Safety'], ['recommendation', 'Repair'], ['maintenance', 'Maintenance']].forEach(function (k) {
      add(sum, add(el('div'), el('b', null, String(count(k[0]))), el('span', null, k[1])));
    });
    var ready = el('div', 'rep-ready', '\u2713 ' + W.report_ready);
    var body = el('div', 'body'); body.style.paddingTop = '0';
    KINDS.concat(['none']).forEach(function (k) {
      var these = all.filter(function (x) { return x.sev === k; });
      if (!these.length) return;
      body.appendChild(el('p', 'label', W.kinds[k]));
      these.forEach(function (x) { body.appendChild(findCard(x.place + ': ' + x.title, x.text, k, x.photo, x.marks)); });
    });
    var back = bar('\u2039 ' + W.walk, W.report, null, function () { show('walk'); });
    return add(s, back, cover, sum, ready, body);
  }

  function show(name) {
    S.screen = name;
    if (name !== 'camera') S.camera = false;
    var p = S.at && place(S.at);
    if (name !== 'photo') S.view = -1;
    if (name === 'report') setHint(null);
    var next = name === 'item' && p ? itemScreen(p) : name === 'camera' && p ? cameraScreen(p) : name === 'photo' && p ? photoScreen(p)
      : name === 'report' ? reportScreen() : walkScreen();
    if (screen) screen.replaceWith(next); else root.querySelector('.ty-iph-screen').insertBefore(next, timer);
    cl(root.querySelector('.ty-iph-screen'), name === 'camera' || name === 'photo' ? 'add' : 'remove', 'cam-on');
    screen = next;
  }

  // ---- Actions ------------------------------------------------------------------------------------------------------
  function openPlace(id) {
    var p = place(id); if (!p) return false;
    S.at = id; show('item');
    setHint(p.shot ? W.hint_camera : null);
    if (id === 'water heater') markPromptDone('place');
    logActivity('Opened ' + where(p), p.n + ' items');
    return true;
  }
  function openCamera(opts) {
    if (!S.at) return false;
    opts = opts || {};
    S.camera = true;
    S.camZoom = typeof opts.zoom === 'number' ? Math.max(0.5, Math.min(4, opts.zoom)) : (opts.lens === 'ultraWide' ? 0.5 : opts.lens === 'zoom2x' ? 2 : opts.lens === 'telephoto' ? 4 : 1);
    S.camLight = opts.light === true;
    S.camFlash = opts.flash === 'on' || opts.flash === 'off' ? opts.flash : 'auto';
    show('camera'); setHint(W.hint_take);
    logActivity('Camera open', S.camZoom + '\u00d7' + (S.camLight ? ' \u00b7 Light ON' : '') + (S.camFlash === 'on' ? ' \u00b7 Flash ON' : ''));
    return true;
  }
  function takePhoto() {
    if (!S.camera || !S.at) return false;
    var p = place(S.at), f = root.querySelector('[data-ty-flash]');
    playShutter();
    if (f) { cl(f, 'remove', 'go'); void f.offsetWidth; cl(f, 'add', 'go'); }
    var nextNum = photosOf(p).length + 1;
    var photoLabel = p.shot ? (fill(W.photo_n, { n: nextNum }) + ' \u2014 Burner rust') : fill(W.photo_n, { n: nextNum });
    (S.photos[p.id] = S.photos[p.id] || []).push({ src: p.shot || p.photo, label: photoLabel });
    markPromptDone('cam');
    logActivity('Photo saved to ' + p.title, S.camZoom + '\u00d7' + (S.camLight ? ' \u00b7 Light ON' : ''));
    setTimeout(function () { if (S && S.screen === 'camera') { S.camera = false; show('item'); } }, 420);
    setHint(W.hint_photo);
    return true;
  }
  function showPhoto(n) {
    var p = S.at && place(S.at);
    if (!p || n < 0 || n >= photosOf(p).length) return false;
    S.view = n; show('photo'); setHint(W.hint_photo);
    logActivity('Opened photo ' + (n + 1), p.title);
    return true;
  }
  function setRate(id, c) {
    if (!place(id) || CONDITIONS.indexOf(c) < 0) return false;
    S.rates[id] = c;
    if (S.screen === 'item' || S.screen === 'walk') show(S.screen);
    if (id === 'water heater') markPromptDone('rate');
    return true;
  }

  // ---- Tool Execution (16 real app tools from spex.py) --------------------------------------------------------------
  var lc = function (v) { return clip(v, 80).toLowerCase(); };
  var where = function (p) { return p.room === p.title ? p.title : p.room + ' \u203a ' + p.title; };
  function findingById(ref) {
    ref = clip(ref, 12).toUpperCase();
    for (var i = 0; i < PLACES.length; i++) {
      var list = S.finds[PLACES[i].id] || [];
      for (var j = 0; j < list.length; j++) if (list[j].id === ref) return { p: PLACES[i], f: list[j], list: list };
    }
    return null;
  }
  function placeFor(stop, item) {
    stop = lc(stop); item = lc(item);
    var hit = function (a, b) { return a && b && (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0); };
    var byItem = PLACES.filter(function (p) { return hit(p.title.toLowerCase(), item); });
    if (byItem.length === 1) return { p: byItem[0] };
    var byStop = PLACES.filter(function (p) { return hit(p.room.toLowerCase(), stop) || hit(p.title.toLowerCase(), stop); });
    if (byStop.length === 1) return { p: byStop[0] };
    if (byStop.length > 1) return { ask: 'Which one in the ' + byStop[0].room + ': ' + byStop.map(function (p) { return p.title; }).join(' or ') + '?' };
    return null;
  }
  function photoAnswer(p, extra) {
    var o = { item: p.title, stop: p.room, photos: photosOf(p).map(function (f, n) { return { number: n + 1, label: f.label }; }) };
    Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  function clampBox(raw) {
    if (!Array.isArray(raw) || raw.length !== 4) return null;
    var nums = raw.map(function (x) { var n = Number(x); return isFinite(n) ? Math.max(0, Math.min(1000, Math.round(n))) : NaN; });
    if (nums.some(isNaN)) return null;
    return [Math.min(nums[0], nums[2]), Math.min(nums[1], nums[3]), Math.max(nums[0], nums[2]), Math.max(nums[1], nums[3])];
  }
  var SEV = { safety_hazard: 1, recommendation: 1, maintenance: 1, information: 1 };
  var SHAPES = { arrow: 1, circle: 1, box: 1 };
  var summary = function (x) { return { finding_id: x.f.id, where: where(x.p), title: x.f.title, severity: x.f.sev || null }; };

  function runTool(name, args) {
    args = args || {};
    var p = S.at && place(S.at);
    if (name === 'open_place') {
      var found = args.finding_id ? findingById(args.finding_id) : null;
      var to = found ? { p: found.p } : placeFor(args.stop, args.item);
      if (!to) return { ok: false, error: 'No stop or item by that name in this demo house. Its places: ' + PLACES.map(where).join(', ') + '.' };
      if (to.ask) return { ok: false, ask: to.ask };
      openPlace(to.p.id);
      return photoAnswer(to.p, { on_screen: where(to.p), details: S.details[to.p.id] || {} });
    }
    if (name === 'show_photo') {
      if (!p) { openPlace('water heater'); p = place('water heater'); }
      var all = photosOf(p), up = S.screen === 'photo' ? S.view : -1;
      if (args.close === true) {
        if (up < 0) return photoAnswer(p, { ok: false, say: 'No photo is open. Say so in a few words.' });
        S.view = -1; show('item'); return photoAnswer(p, { ok: true });
      }
      var word = lc(args.label), byLabel = -1;
      all.forEach(function (f, n) { if (word && byLabel < 0 && f.label.toLowerCase().indexOf(word) >= 0) byLabel = n; });
      if (byLabel < 0 && word && /\b(rust|burner|latest|newest|last|that)\b/.test(word) && all.length > 1) byLabel = all.length - 1;
      var num = typeof args.number === 'number' ? Math.round(args.number) : null, step = args.step;
      if (word && byLabel < 0 && num === null && !step && all.length > 1) {
        return photoAnswer(p, up < 0 ? { ok: false, say: 'None of its photos is labeled that. Say what its photos are, and ask which one.' }
          : { ok: false, showing: up + 1, say: 'None of its photos is labeled that. Say what its photos are, and ask which one.' });
      }
      var at = byLabel >= 0 && !step && num === null ? byLabel
        : step === 'next' ? up + 1 : step === 'previous' ? (up < 0 ? -1 : up - 1) : step === 'last' ? all.length - 1 : step === 'first' ? 0 : (num === null ? all.length - 1 : num - 1);
      if (at < 0 || at >= all.length) {
        var why = step === 'next' ? 'That was its last photo. Say so; the same one stays open.' : step === 'previous' ? 'That was its first photo. Say so; the same one stays open.'
          : 'The item has no photo by that number. Say how many it has.';
        return photoAnswer(p, up < 0 ? { ok: false, say: why } : { ok: false, showing: up + 1, say: why });
      }
      showPhoto(at);
      return photoAnswer(p, { ok: true, showing: at + 1 });
    }
    if (name === 'open_camera') {
      if (!p) { openPlace('water heater'); p = place('water heater'); }
      if (args.mode && args.mode !== 'photo') return { ok: false, say: FULL_APP };
      openCamera(args);
      return { camera: 'up', item: p.title, zoom: S.camZoom, light: S.camLight, flash: S.camFlash, max_zoom: 4, how: 'It stays up while they aim. They can ask to zoom, toggle the light or flash, or say "take it".' };
    }
    if (name === 'camera') {
      if (!S.camera) return { ok: false, say: 'The camera is not up: open it with open_camera.' };
      if (args.mode && args.mode !== 'photo') return { ok: false, say: FULL_APP };
      if (args.stop === true) return { ok: false, say: FULL_APP };
      var changed = false;
      if (typeof args.zoom === 'number' && isFinite(args.zoom)) { S.camZoom = Math.max(0.5, Math.min(4, args.zoom)); changed = true; }
      if (typeof args.light === 'boolean') { S.camLight = args.light; changed = true; }
      if (args.flash === 'on' || args.flash === 'off' || args.flash === 'auto') { S.camFlash = args.flash; changed = true; }
      if (changed) {
        show('camera');
        logActivity('Camera adjusted', S.camZoom + '\u00d7' + (S.camLight ? ' \u00b7 Light ON' : '') + ' \u00b7 Flash ' + S.camFlash);
      }
      if (args.look === true) return { view: 'sent', zoom: S.camZoom, light: S.camLight, max_zoom: 4 };
      if (Array.isArray(args.focus)) return { focused: true, zoom: S.camZoom, light: S.camLight, max_zoom: 4 };
      if (args.take === true) { takePhoto(); return { ok: true, taken: true, camera: 'closed', zoom: S.camZoom, light: S.camLight, flash: S.camFlash, how: 'The photo is saved on the item and the camera is closed. Confirm in a few words and ask what it shows.' }; }
      if (changed) return { ok: true, zoom: S.camZoom, light: S.camLight, flash: S.camFlash, max_zoom: 4 };
      return { ok: false, say: FULL_APP };
    }
    if (name === 'mark_photo') {
      if (!p) { openPlace('water heater'); p = place('water heater'); }
      if (S.screen !== 'photo') showPhoto(photosOf(p).length - 1);
      var box = clampBox(args.box_2d) || [460, 260, 740, 740];
      var shape = SHAPES[args.shape] ? args.shape : 'arrow';
      var color = MARK_COLORS[args.color] ? args.color : 'red';
      var label = clip(args.label, 32);
      var pk = photoKey(p.id, S.view);
      var mk = { id: 'M' + (++S.markSeq), shape: shape, box: box, color: color, label: label };
      (S.marks[pk] = S.marks[pk] || []).push(mk);
      S.savedMarks[pk] = false;
      show('photo');
      markPromptDone('mark');
      logActivity('Photo marked (' + color + ' ' + shape + ')', label || p.title);
      return { ok: true, mark_id: mk.id, shape: shape, color: color, showing: S.view + 1 };
    }
    if (name === 'change_mark') {
      if (!p || S.screen !== 'photo') return { ok: false, say: 'No photo is open to adjust.' };
      var pk2 = photoKey(p.id, S.view), arr = S.marks[pk2] || [];
      var target = args.mark_id ? arr.filter(function (x) { return x.id === clip(args.mark_id, 12).toUpperCase(); })[0] : arr[arr.length - 1];
      if (!target) return { ok: false, error: 'No mark on this photo.' };
      if (SHAPES[args.shape]) target.shape = args.shape;
      if (MARK_COLORS[args.color]) target.color = args.color;
      if (args.label !== undefined) target.label = clip(args.label, 32);
      var nb = clampBox(args.box_2d); if (nb) target.box = nb;
      show('photo');
      logActivity('Updated mark ' + target.id, target.color + ' ' + target.shape);
      return { ok: true, mark_id: target.id, shape: target.shape, color: target.color };
    }
    if (name === 'remove_mark') {
      if (!p || S.screen !== 'photo') return { ok: false, say: 'No photo is open.' };
      var pk3 = photoKey(p.id, S.view), arr3 = S.marks[pk3] || [];
      if (args.all === true) { S.marks[pk3] = []; show('photo'); return { ok: true, removed: 'all' }; }
      var id3 = clip(args.mark_id, 12).toUpperCase();
      var idx3 = -1; arr3.forEach(function (m, i) { if (m.id === id3) idx3 = i; });
      if (idx3 < 0 && arr3.length) idx3 = arr3.length - 1;
      if (idx3 < 0) return { ok: false, error: 'No mark to remove.' };
      var gone = arr3.splice(idx3, 1)[0];
      show('photo');
      return { ok: true, removed: gone.id };
    }
    if (name === 'keep_marked_photo') {
      if (!p || S.screen !== 'photo') return { ok: false, say: 'No photo is open.' };
      var pk4 = photoKey(p.id, S.view);
      S.savedMarks[pk4] = true;
      show('photo');
      logActivity('Marked photo saved to report', p.title);
      return { ok: true, saved: true, photo: S.view + 1 };
    }
    if (name === 'close_up') {
      if (!p) return { ok: false, say: 'No item is open.' };
      var crop = clampBox(args.box_2d) || [360, 260, 740, 740];
      var srcPhoto = S.screen === 'photo' ? (photosOf(p)[S.view] || photosOf(p)[0]) : photosOf(p)[photosOf(p).length - 1];
      (S.photos[p.id] = S.photos[p.id] || []).push({ src: srcPhoto.src, label: 'Close-up ' + (photosOf(p).length + 1), crop: crop });
      show('item');
      logActivity('Close-up photo added', p.title);
      return { ok: true, added_photo: photosOf(p).length };
    }
    if (name === 'set_item_info') {
      var targetPlace = args.item ? placeFor(null, args.item) : (p ? { p: p } : null);
      if (!targetPlace || !targetPlace.p) return { ok: false, say: 'No item is open. Open an item first.' };
      var fk = clip(args.field, 40), fv = clip(args.value, 60);
      if (!fk || !fv) return { error: 'field and value are required' };
      var dObj = S.details[targetPlace.p.id] = S.details[targetPlace.p.id] || {};
      // Match existing field case-insensitively if present
      var matched = Object.keys(dObj).filter(function (k) { return k.toLowerCase() === fk.toLowerCase(); })[0] || fk;
      dObj[matched] = fv;
      S.freshDetail = targetPlace.p.id + ':' + matched;
      if (S.at !== targetPlace.p.id) S.at = targetPlace.p.id;
      show('item');
      logActivity('Updated ' + matched, fv + ' (' + targetPlace.p.title + ')');
      return { ok: true, item: targetPlace.p.title, field: matched, value: fv };
    }
    if (name === 'record_finding') {
      var into = args.item ? placeFor(null, args.item) : null;
      into = into && into.p ? into.p : p;
      var title = clip(args.title, 60), text = clip(args.report_text, 300);
      if (!into) return { ok: false, say: 'No item is open here. Ask where it is, then open it with open_place.' };
      if (!title || !text) return { error: 'title and report_text are required' };
      var sev = SEV[args.severity] ? args.severity : null;
      var f = { id: 'F' + (++S.seq), title: title, text: text, sev: sev };
      (S.finds[into.id] = S.finds[into.id] || []).push(f);
      if (S.at !== into.id) S.at = into.id;
      show('item'); setHint(sev ? W.hint_report : null);
      markPromptDone('find');
      logActivity('Filed ' + f.id + ': ' + title, where(into) + (sev ? ' \u00b7 ' + W.kinds[sev] : ''));
      return { finding_id: f.id, filed_in: where(into), missing: sev ? [] : ['severity'] };
    }
    if (name === 'update_finding') {
      var x = findingById(args.finding_id);
      if (!x) return { error: 'no finding called "' + clip(args.finding_id, 12) + '"', findings: listAll().map(summary) };
      if (SEV[args.severity]) x.f.sev = args.severity;
      if (args.title) x.f.title = clip(args.title, 60);
      if (args.report_text) x.f.text = clip(args.report_text, 300);
      if (args.note) x.f.text = clip(x.f.text + ' ' + clip(args.note, 200), 500);
      if (S.screen === 'item' || S.screen === 'report') show(S.screen);
      if (x.f.sev) setHint(W.hint_report);
      logActivity('Updated ' + x.f.id, x.f.sev ? W.kinds[x.f.sev] : x.f.title);
      return { ok: true, finding_id: x.f.id, filed_in: where(x.p), severity: x.f.sev || null };
    }
    if (name === 'remove_finding') {
      var r = findingById(args.finding_id);
      if (!r) return { error: 'no finding called "' + clip(args.finding_id, 12) + '"', findings: listAll().map(summary) };
      var confirmed = args.confirmed === true || args.confirmed === 'true';
      var asked = S.removesAsked[r.f.id];
      var curTurn = S.voice ? (S.voice.turnSeq || 0) : null;
      var heardLow = S.voice ? cleanSpeech(S.voice.heard).toLowerCase().replace(/[\u2018\u2019\u02bc]/g, "'") : '';
      if (S.voice && asked && !S.voice.turnDone && curTurn === asked.turnSeq + 1 && REMOVE_NO_WORD.test(heardLow)) {
        delete S.removesAsked[r.f.id];
        return { ok: false, cancelled: true, note: 'They said not to remove it. Nothing was removed; keep the finding and confirm briefly.' };
      }
      var voiceOk = !S.voice || (
        asked && !S.voice.turnDone && curTurn === asked.turnSeq + 1
        && REMOVE_YES_WORD.test(heardLow) && !REMOVE_NO_WORD.test(heardLow)
      );
      if (!confirmed || !asked || !voiceOk) {
        S.removesAsked[r.f.id] = { turnSeq: curTurn };
        return {
          ok: false,
          ask: 'Remove ' + r.f.title + '?',
          note: 'Nothing is removed yet. Ask it once, in those words; only after their yes, call remove_finding again with confirmed=true.'
        };
      }
      delete S.removesAsked[r.f.id];
      var rmIdx = r.list.indexOf(r.f);
      r.list.splice(rmIdx, 1);
      if (S.screen === 'item' || S.screen === 'report' || S.screen === 'walk') show(S.screen);
      logActivity('Removed ' + r.f.id, r.f.title);
      showToast('Removed ' + r.f.title, function () {
        if (!S) return;
        var list = S.finds[r.p.id] = S.finds[r.p.id] || [];
        if (list.indexOf(r.f) < 0) list.splice(Math.min(rmIdx, list.length), 0, r.f);
        logActivity('Restored ' + r.f.id, r.f.title);
        if (S.screen === 'item' || S.screen === 'report' || S.screen === 'walk') show(S.screen);
      });
      return { ok: true, removed: r.f.id, title: r.f.title };
    }
    if (name === 'mark_item' && !MARKS_ON) return { ok: false, say: FULL_APP };
    if (name === 'mark_item') {
      var want = { inspected: 'inspected', not_inspected: 'not inspected', not_present: 'not present' }[args.status];
      if (!want) return { error: 'status must be inspected, not_inspected or not_present' };
      if (S.voice && (S.voice.turnDone || !markWordSaid(S.voice.heard))) {
        return { ok: false, error: 'Nothing was marked: they did not say which. Ask only "Inspected, not inspected, or not present?" and mark it when they say.' };
      }
      var at = args.item ? placeFor(null, args.item) : (p ? { p: p } : null);
      if (!at || !at.p) return { ok: false, say: 'No item page is open. Ask which item, and open it with open_place first.' };
      var word = W.rate[CONDITIONS.indexOf(want)];
      var sayBack = 'Say back, in these words: "Marked ' + at.p.title + ' ' + word + '."';
      if (S.rates[at.p.id] === want) return { ok: true, item: at.p.title, mark: word, already: true, say: sayBack };
      var prev = S.rates[at.p.id];
      setRate(at.p.id, want);
      if (S.at !== at.p.id || S.screen !== 'item') openPlace(at.p.id);
      logActivity('Marked ' + at.p.title, word);
      showToast('Marked ' + at.p.title + ' ' + word, function () {
        if (prev) S.rates[at.p.id] = prev; else delete S.rates[at.p.id];
        if (S && (S.screen === 'item' || S.screen === 'walk')) show(S.screen);
      });
      return { ok: true, item: at.p.title, mark: word, say: sayBack };
    }
    if (name === 'list_findings') {
      var allFinds = listAll().map(summary);
      return { count: allFinds.length, findings: allFinds };
    }
    if (name === 'end_conversation') {
      var owner = S.voice;
      setTimeout(function () { if (S && owner && S.voice === owner) { stopVoice(); cl(doneCard, 'add', 'show'); } }, 2200);
      return { ok: true, note: 'Your goodbye is playing, and the call ends after it. Say nothing more.' };
    }
    return { ok: false, say: FULL_APP };
  }

  /* Exact app voice-mark gate (spex_online.dart / spex_mark_cases.json). */
  var MARK_WORD = /\b(inspected|not present|satisfactory|fine|good|ok|okay|checked|all set|no (issues?|problems?)|nothing wrong|pass(es|ed)?|acceptable|serviceable|couldn'?t|could not|can'?t|cannot|didn'?t|did not|unable|blocked|inaccessible|no access|locked|skip(ped)?|there'?s no|there is no|doesn'?t have|does not have|isn'?t (one|any|there)|none|missing|no (?!wait\b|sorry\b|actually\b|i\b|no\b|yes\b)[a-z]+)\b/;
  function markWordSaid(heard) { return MARK_WORD.test(String(heard || '').toLowerCase()); }
  /* Two-step voice confirmation words for remove_finding (mirrors spex_online.dart + guards against same-turn/negative deletion). */
  var REMOVE_NO_WORD = /\b(no|nope|nah|not|never|keep|cancel|stop|hold\s+off|forget\s+it|leave\s+it|never\s*mind|changed\s+my\s+mind|[a-z]+n't)\b/;
  var REMOVE_YES_WORD = /\b(yes|yeah|yep|yup|sure|do\s+it|go\s+ahead|remove|delete|scratch|confirm|ok|okay|please|affirmative|right|correct|absolutely|definitely|sounds\s+good|that'?s\s+right|mm[\s-]?hmm|uh[\s-]?huh|take\s+it\s+off|get\s+rid\s+of)\b/;
  function listAll() {
    var out = [];
    PLACES.forEach(function (q) { (S.finds[q.id] || []).forEach(function (f) { out.push({ p: q, f: f }); }); });
    return out;
  }

  function setHint(t) { hint.textContent = t || ''; hint.style.opacity = t ? '1' : '0'; }

  // ---- Interactive prompt chip / no-mic fallback runner -------------------------------------------------------------
  function runPromptChip(pObj) {
    if (!S) return;
    if (S.voice && S.voice.ws && S.voice.ws.readyState === 1) {
      // Live voice is connected — send directly as a user turn to real Spex!
      S.voice.heard = pObj.text; S.voice.said = ''; S.voice.turnDone = false; S.voice.modelSpoke = false; S.voice.turnSeq = (S.voice.turnSeq || 0) + 1;
      you.textContent = pObj.text; say.textContent = '';
      S.voice.ws.send(JSON.stringify({ client_content: { turns: [{ role: 'user', parts: [{ text: pObj.text }] }], turn_complete: true } }));
      return;
    }
    // Not on live mic — execute an instant visual walkthrough step so quiet-office visitors see the real UI react!
    if (pObj.id === 'place') {
      openPlace('water heater');
    } else if (pObj.id === 'cam') {
      if (!S.at) openPlace('water heater');
      openCamera({ zoom: 2, light: true });
      setTimeout(function () { if (S && S.camera) takePhoto(); }, 900);
    } else if (pObj.id === 'mark') {
      if (!S.at) openPlace('water heater');
      if (photosOf(place(S.at)).length < 2) {
        (S.photos[S.at] = S.photos[S.at] || []).push({ src: place(S.at).shot || place(S.at).photo, label: 'Photo 2' });
      }
      showPhoto(photosOf(place(S.at)).length - 1);
      runTool('mark_photo', { shape: 'arrow', box_2d: [460, 260, 740, 740], color: 'red', label: 'Rust flakes' });
      runTool('keep_marked_photo', {});
    } else if (pObj.id === 'find') {
      if (!S.at) openPlace('water heater');
      runTool('record_finding', {
        title: 'Rust flakes in burner',
        report_text: 'Rust flakes and heavy scale observed inside the water heater burner compartment. Recommend a licensed plumber evaluate and service the unit.',
        severity: 'recommendation',
        said: pObj.text
      });
    } else if (pObj.id === 'rate') {
      if (!S.at) openPlace('water heater');
      runTool('mark_item', { status: 'inspected', item: 'water heater' });
    }
  }

  function sendTypedCommand(text) {
    text = clip(text, 240);
    if (!text || !S) return;
    if (S.voice && S.voice.ws && S.voice.ws.readyState === 1) {
      S.voice.heard = text; S.voice.said = ''; S.voice.turnDone = false; S.voice.modelSpoke = false; S.voice.turnSeq = (S.voice.turnSeq || 0) + 1;
      you.textContent = text; say.textContent = '';
      S.voice.ws.send(JSON.stringify({ client_content: { turns: [{ role: 'user', parts: [{ text: text }] }], turn_complete: true } }));
      return;
    }
    // Start a text-assisted live session (no mic needed!) or match a local quick command
    var low = text.toLowerCase();
    var namedPlace = /panel|breaker|electrical/.test(low) ? 'electrical panel' : (/roof|shingle|tile/.test(low) ? 'roof' : (/kitchen|sink|counter/.test(low) ? 'kitchen' : (/attic|insulation/.test(low) ? 'attic' : (/exterior|stucco|siding/.test(low) ? 'exterior' : (/water heater|garage/.test(low) ? 'water heater' : '')))));
    if (/\b(not inspected|not present|inspected|satisfactory)\b/.test(low)) {
      if (namedPlace) openPlace(namedPlace); else if (!S.at) openPlace('water heater');
      var st = /not present/.test(low) ? 'not_present' : (/not inspected/.test(low) ? 'not_inspected' : 'inspected');
      return runTool('mark_item', { status: st, item: S.at ? place(S.at).title : 'Water heater' });
    }
    if (/arrow|circle|box|annotate|draw|highlight/.test(low) || (/\bmark\b/.test(low) && /photo|picture|image/.test(low))) return runPromptChip(W.side_prompts[2]);
    if (/camera|zoom|\b(flashlight|flash|torch)\b|turn on.*light|\blight on\b|take a photo|take photo|snap|shoot/.test(low)) return runPromptChip(W.side_prompts[1]);
    if (/rust|repair|safety|finding|leak|crack|defect|hazard|corros|note|record|flag/.test(low)) {
      if (namedPlace) openPlace(namedPlace); else if (!S.at) openPlace('water heater');
      return runTool('record_finding', { title: clip(text, 44), report_text: text, severity: /safety|hazard/.test(low) ? 'safety_hazard' : 'recommendation', said: text });
    }
    if (/report/.test(low)) { show('report'); return; }
    if (namedPlace) { openPlace(namedPlace); return; }
    if (/photo/.test(low)) return runPromptChip(W.side_prompts[2]);
    talk();
  }

  // ---- Voice & Real-Time Audio Analyser -----------------------------------------------------------------------------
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
    var bins = new Uint8Array(32);
    var level = 0;
    if (v.outAn) {
      v.outAn.getByteFrequencyData(bins);
      for (var j = 0; j < bins.length; j++) if (bins[j] > level) level = bins[j];
    }
    var micBins = new Uint8Array(32);
    if (v.micAn) v.micAn.getByteFrequencyData(micBins);
    var t = Date.now() / 320;
    for (var i = 0; i < waveBars.length; i++) {
      var idx = Math.min(31, Math.floor(i * 1.1));
      var val = Math.max(bins[idx] || 0, micBins[idx] || 0);
      var pct = val > 8 ? Math.min(96, Math.round(18 + (val / 255) * 82)) : Math.round(16 + Math.abs(Math.sin(t + i * 0.45)) * 18);
      waveBars[i].style.height = pct + '%';
    }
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

  function talk() {
    if (S.voice) { stopVoice(); return; }
    S.ended = false;
    S.removesAsked = {};
    var v = S.voice = { ws: null, stream: null, mic: null, micAn: null, out: null, outAn: null, playAt: 0, sources: [], seconds: 0, tick: 0, raf: 0, heard: '', said: '', turnDone: true, modelSpoke: false, turnSeq: 0 };
    cl(spex, 'add', 'wait'); spex.querySelector('.ty-spex-talk span').textContent = W.connecting;
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
      if (!S || S.voice !== v) { stream.getTracks().forEach(function (t) { t.stop(); }); return null; }
      v.stream = stream;
      return ensurePow();
    }, function () { if (S && S.voice === v) noMic(); throw null; }).then(function (pow) {
      if (!pow || !S || S.voice !== v) return;
      S.pow = null;
      var ws = v.ws = new WebSocket('wss://' + RELAY + '/');
      ws.onopen = function () { ws.send(JSON.stringify({ hello: { mode: 'demo', client: 'inspyx-web-demo', pow: pow } })); };
      ws.onmessage = function (e) { if (typeof e.data === 'string' && S && S.voice === v) heard(v, e.data); };
      ws.onclose = function () { if (S && S.voice === v && !S.ended) { stopVoice(); } };
    }).catch(function (e) { if (e !== null && S && S.voice === v) { S.pow = null; stopVoice(); showBusy(); } });
  }

  function heard(v, text) {
    var m; try { m = JSON.parse(text); } catch (e) { return; }
    if (m.relay) {
      var st = m.relay.status;
      if (st === 'admitted') startLive(v, m.relay.seconds || 180);
      else if (st === 'denied') { stopVoice(); showBusy(); }
      else if (st === 'ended') { S.ended = true; stopVoice(); cl(doneCard, 'add', 'show'); }
      return;
    }
    var c = m.serverContent || m.server_content;
    if (c) {
      if (c.interrupted) {
        stopPlayback(v);
        if (v.modelSpoke) { v.turnDone = true; v.modelSpoke = false; }
      }
      var turn = c.modelTurn || c.model_turn;
      var parts = (turn && turn.parts) || [];
      if (parts.length) v.modelSpoke = true;
      parts.forEach(function (part) {
        var d = part.inlineData || part.inline_data;
        if (d && /audio\/pcm/.test(d.mimeType || d.mime_type || '')) play(v, unb64(d.data));
      });
      var ti = c.inputTranscription || c.input_transcription, to = c.outputTranscription || c.output_transcription;
      if (ti && ti.text) {
        var tiClean = cleanSpeech(ti.text);
        if (tiClean && (v.turnDone || v.modelSpoke)) {
          v.heard = ''; v.said = ''; v.turnDone = false; v.modelSpoke = false; v.turnSeq += 1;
        }
        if (tiClean || !v.turnDone) v.heard += ti.text;
        var hc = cleanSpeech(v.heard);
        if (hc) { you.textContent = clip(hc, 140); say.textContent = ''; }
      }
      if (to && to.text) {
        v.modelSpoke = true;
        v.said += to.text;
        var sc = cleanSpeech(v.said);
        if (sc) say.textContent = clip(sc, 200);
      }
      if (c.turnComplete || c.turn_complete) { v.turnDone = true; v.modelSpoke = false; }
    }
    var tc = m.toolCall || m.tool_call;
    if (tc) {
      var calls = tc.functionCalls || tc.function_calls || [];
      var out = calls.slice(0, 8).map(function (f) { return { id: f.id, name: f.name, response: runTool(f.name, f.args) }; });
      if (out.length && v.ws && v.ws.readyState === 1) v.ws.send(JSON.stringify({ tool_response: { function_responses: out } }));
    }
  }

  function startLive(v, seconds) {
    cl(spex, 'remove', 'wait'); cl(spex, 'add', 'on');
    v.seconds = seconds; timer.hidden = false;
    var ends = Date.now() + seconds * 1000;
    var tick = function () {
      var left = Math.max(0, Math.round((ends - Date.now()) / 1000));
      timer.textContent = fill(W.left, { t: Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2) });
    };
    tick(); v.tick = setInterval(tick, 1000);
    var ctx = v.mic = new AudioContext();
    ctx.audioWorklet.addModule('/assets/try/mic-worklet.js').then(function () {
      if (!S || S.voice !== v) return;
      var src = ctx.createMediaStreamSource(v.stream);
      var an = v.micAn = ctx.createAnalyser(); an.fftSize = 64; src.connect(an);
      var node = new AudioWorkletNode(ctx, 'mic-chunks');
      node.port.onmessage = function (e) {
        if (v.ws && v.ws.readyState === 1) v.ws.send(JSON.stringify({ realtime_input: { media_chunks: [{ mime_type: 'audio/pcm;rate=16000', data: b64(e.data) }] } }));
      };
      src.connect(node);
      animateWave(v);
      // Warm spoken greeting so Spex comes alive immediately instead of sitting silently.
      if (v.ws && v.ws.readyState === 1) {
        v.ws.send(JSON.stringify({ client_content: { turns: [{ role: 'user', parts: [{ text: '[Visitor just tapped Talk to Spex — greet them briefly and invite them to try a command.]' }] }], turn_complete: true } }));
      }
    }).catch(function () { if (S && S.voice === v) { stopVoice(); showBusy(); } });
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

  function stopVoice() {
    var v = S && S.voice; if (!v) return;
    S.voice = null;
    S.removesAsked = {};
    clearInterval(v.tick);
    if (v.raf) cancelAnimationFrame(v.raf);
    if (v.ws) { try { v.ws.close(); } catch (e) { /* closed */ } }
    if (v.stream) v.stream.getTracks().forEach(function (t) { t.stop(); });
    if (v.mic) v.mic.close().catch(function () {});
    if (v.out) { stopPlayback(v); v.out.close().catch(function () {}); }
    cl(spex, 'remove', 'on', 'wait'); spex.querySelector('.ty-spex-talk span').textContent = W.talk;
    timer.hidden = true;
  }
  function noMic() { stopVoice(); you.textContent = ''; say.textContent = ''; setHint(W.no_mic); }
  function showBusy() { cl(busy, 'add', 'show'); }

  function switchToMia() {
    var opener = S && S.opener;
    close();
    if (window.InspyxDemos && window.InspyxDemos.openMia) window.InspyxDemos.openMia(opener);
  }

  // ---- Overlay DOM --------------------------------------------------------------------------------------------------
  function build() {
    root = el('div', 'try-veil', null, { role: 'dialog', 'aria-modal': 'true', 'aria-label': W.talk });
    var topBar = el('div', 'top-bar'), sw = el('div', 'switcher');
    var swSpex = el('button', 'sw-on', null, { type: 'button', 'data-ty-sw': 'spex' });
    add(swSpex, el('i', 'sw-dot'), el('span', null, W.sw_spex));
    var swMia = el('button', null, null, { type: 'button', 'data-ty-sw': 'mia' });
    add(swMia, el('i', 'sw-dot sw-dot-mia'), el('span', null, W.sw_mia));
    swMia.addEventListener('click', switchToMia);
    var mobDesk = el('button', 'mob-desk-btn', 'Commands', { type: 'button', 'data-ty-mob-desk': '' });
    mobDesk.addEventListener('click', function () {
      var on = root.classList.toggle('ty-side-open');
      mobDesk.textContent = on ? 'Phone' : 'Commands';
    });
    add(topBar, add(sw, swSpex, swMia), mobDesk);

    var x = el('button', 'try-x', '\u00d7', { type: 'button', 'aria-label': W.close });
    x.addEventListener('click', close);

    var stage = el('div', 'stage');
    var slot = el('div', 'iph-slot');
    var iph = el('div', 'iph'), scr = el('div', 'iph-screen');
    add(scr, el('div', 'iph-island'), add(el('div', 'iph-status'), el('span', null, '9:41'), el('span', null, '\u25cf\u25cf\u25cf 100%')), el('div', 'iph-glare'));
    timer = el('div', 'timer', null, { 'data-ty-timer': '' }); timer.hidden = true;
    hint = el('div', 'hint', null, { 'data-ty-hint': '' });
    spex = el('div', 'spex', null, { 'data-ty-spex': '' });
    var tb = el('button', 'spex-talk', null, { type: 'button', 'data-ty-talk': '' }); add(tb, el('i'), el('span', null, W.talk));
    tb.addEventListener('click', talk);
    var live = el('div', 'spex-live', null, { role: 'button', tabindex: '0', 'data-ty-live': '' });
    var wave = el('div', 'wave'); waveBars = [];
    for (var i = 0; i < 22; i++) { var wb = el('i'); waveBars.push(wb); wave.appendChild(wb); }
    you = el('p', 'cap you', null, { 'data-ty-you': '' }); say = el('p', 'cap spexsay', null, { 'data-ty-say': '', 'aria-live': 'polite' });
    add(live, add(el('div', 'spex-who'), el('span', null, '\u25cf ' + W.listening), el('span', null, W.stop)), wave, you, say);
    live.addEventListener('click', stopVoice);
    live.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stopVoice(); } });
    add(spex, tb, live);

    busy = el('div', 'busy', null, { 'data-ty-busy': '' });
    var again = el('button', null, W.busy_again, { type: 'button' });
    again.addEventListener('click', function () { cl(busy, 'remove', 'show'); ensurePow(); });
    add(busy, add(el('div'), el('b', null, W.busy_title), el('p', null, W.busy_text), again));

    doneCard = el('div', 'done-card', null, { 'data-ty-done': '' });
    var cta = el('a', null, W.done_cta, { href: '/signup?want=plan' });
    cta.addEventListener('click', close);
    var tryMiaBtn = el('button', null, W.done_mia, { type: 'button' });
    tryMiaBtn.addEventListener('click', switchToMia);
    var more = el('button', null, W.done_again, { type: 'button' });
    more.addEventListener('click', function () { cl(doneCard, 'remove', 'show'); });
    add(doneCard, add(el('div'), el('b', null, W.done_title), el('p', null, W.done_text), cta, el('br'), tryMiaBtn, el('br'), more));

    add(scr, timer, hint, spex, busy, doneCard);
    add(slot, add(iph, scr));

    var side = el('aside', 'try-side');
    var kicker = add(el('div', 'try-kicker'), el('i'), el('span', null, W.kicker));
    var ul = el('ul');
    W.side_prompts.forEach(function (pObj) {
      var li = el('li');
      var chip = el('button', 'prompt-chip', null, { type: 'button', 'data-ty-prompt': pObj.id });
      add(chip, el('b', null, '\u201c' + pObj.text + '\u201d'), el('span', 'chip-badge', pObj.tag));
      chip.addEventListener('click', function () {
        if (root && root.classList.contains('ty-side-open')) {
          root.classList.remove('ty-side-open');
          var mb = root.querySelector('[data-ty-mob-desk]'); if (mb) mb.textContent = 'Commands';
        }
        runPromptChip(pObj);
      });
      ul.appendChild(add(li, chip));
    });

    var cmdForm = el('form', 'cmd-form');
    var cmdInput = el('input', null, null, { type: 'text', placeholder: W.cmd_placeholder, 'aria-label': W.cmd_placeholder, 'data-ty-cmd': '' });
    var cmdBtn = el('button', null, W.cmd_send, { type: 'submit' });
    cmdForm.addEventListener('submit', function (e) { e.preventDefault(); sendTypedCommand(cmdInput.value); cmdInput.value = ''; });
    add(cmdForm, cmdInput, cmdBtn);

    var feedWrap = el('div', 'feed-wrap');
    feedEl = el('div', 'feed', null, { 'data-ty-feed': '' });
    add(feedWrap, add(el('div', 'feed-head'), el('span', null, W.feed_title)), feedEl);

    var ctaRow = el('div', 'side-cta');
    var planA = el('a', 'cta-primary', W.cta_plan, { href: '/signup?want=plan' });
    planA.addEventListener('click', close);
    var miaNext = el('button', 'cta-ghost', W.cta_mia, { type: 'button' });
    miaNext.addEventListener('click', switchToMia);
    add(ctaRow, planA, miaNext);

    var credits = el('p', 'try-credits', W.credits + ' ');
    add(credits, el('a', null, W.credits_link, { href: '/assets/try/photos/CREDITS.md', target: '_blank', rel: 'noopener' }));
    add(side, kicker, el('h2', null, W.side_title), el('p', null, W.side_text), ul, cmdForm, feedWrap, ctaRow, el('p', 'try-meter', W.side_note), credits);

    add(stage, slot, side);
    add(root, topBar, x, stage);
    root.addEventListener('click', function (e) { if (e.target === root || e.target === stage) close(); });
    renderFeed(); lightNext();
  }

  function onKey(e) { if (e.key === 'Escape') close(); }
  function fit() {
    if (!root) return;
    var s = Math.min(1, (window.innerHeight - 96) / 844, (window.innerWidth - 32) / 400);
    root.style.setProperty('--s', String(Math.max(0.5, s)));
  }

  function open(opener) {
    if (window.TryMia && window.TryMia.isOpen && window.TryMia.isOpen()) window.TryMia.close();
    if (S) return;
    // the film's voices stop as the demo opens: never two Spexes heard at once
    if (window.__inspyxFilm && window.__inspyxFilm.sound) window.__inspyxFilm.sound(false);
    S = fresh(); S.opener = opener || null;
    screen = null; toastEl = null;
    build();
    document.body.appendChild(root);
    show('walk'); setHint(W.hint_first);
    S.overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', fit); fit();
    root.querySelector('.ty-try-x').focus();
    ensurePow();
  }

  function close() {
    if (!S) return;
    stopVoice();
    clearTimeout(S.toastTimer);
    if (S.worker) S.worker.terminate();
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', fit);
    document.documentElement.style.overflow = S.overflow || '';
    var opener = S.opener;
    root.remove(); root = null; screen = null; toastEl = null; S = null;
    if (opener) opener.focus({ preventScroll: true });
  }

  window.TrySpex = {
    open: open,
    close: close,
    isOpen: function () { return !!S; },
    _run: function (n, a) { return S ? runTool(n, a) : null; },
    _markWordSaid: markWordSaid,
    _marksOn: function () { return MARKS_ON; }
  };
})();

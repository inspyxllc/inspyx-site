/* A shared repair request (2026-11-24, his list item 11): inspyx.com/repair#<key>. The key is read once and taken out
   of the address at once; the report function answers what the request said when it was shared ({"repair_doc"}).
   Read-only: nothing here changes or sends anything. Each finding's photos (2026-12-28) stand under its words, and a
   tapped one opens large; one is loaded only from Gablewalk's own addresses. "Save as PDF" is the browser's own print. This file says no
   words: the page holds every sentence. */
(function () {
  'use strict';
  var API = 'https://btxlrfvqifnrnxffohsz.supabase.co/functions/v1/report';
  var KEY = /^[A-Za-z0-9_-]{22}$/;
  var KEPT = 'inspyx.repair.key', PRINT = 'inspyx.repair.print';
  var doc = document;
  var $ = function (s) { return doc.querySelector(s); };
  var all = function (s) { return [].slice.call(doc.querySelectorAll(s)); };
  var word = function (w) { var e = doc.querySelector('[data-rd-words] [data-w="' + w + '"]'); return e ? e.textContent : ''; };
  function state(name) { all('[data-rd-state]').forEach(function (e) { e.hidden = e.getAttribute('data-rd-state') !== name; }); }
  function money(cents) {
    var abs = Math.abs(cents), d = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var c = String(abs % 100); if (c.length < 2) c = '0' + c;
    return '$' + d + '.' + c;
  }
  var key = (function () {
    var h = (location.hash || '').replace(/^#/, '');
    if (KEY.test(h)) {
      try { sessionStorage.setItem(KEPT, h); } catch (e) { /* storage off: a reload asks for the link again */ }
      try { history.replaceState(history.state, '', '/repair'); } catch (e) { /* an old browser keeps the address */ }
      return h;
    }
    try { var k = sessionStorage.getItem(KEPT); if (k && KEY.test(k)) return k; } catch (e) { /* storage off */ }
    return null;
  })();
  /* An address for a photo, or null when it is not one of Gablewalk's own. */
  var OWN = [new URL(API).origin, location.origin];
  function ownUrl(value) {
    if (typeof value !== 'string' || !value) return null;
    try { var u = new URL(value, location.href); return OWN.indexOf(u.origin) < 0 ? null : u.href; } catch (e) { return null; }
  }
  /* The addresses work for two hours: after that a photo opened large asks for the document again, for new ones. */
  var FRESH_MS = 110 * 60 * 1000;
  var files = {}, drawnAt = 0;
  function fileOf(sha) {
    var f = Object.prototype.hasOwnProperty.call(files, sha) ? files[sha] : null, full = f && ownUrl(f.url);
    return full ? { full: full, small: ownUrl(f.thumb) || full, tall: f.w > 0 && f.h > 0 && f.w / f.h < 1.2 } : null;
  }
  function photosRow(list) {
    var shown = (Array.isArray(list) ? list : []).filter(function (p) { return p && fileOf(p.file); });
    if (!shown.length) return null;
    var row = doc.createElement('span'); row.className = 'rd-photos';
    shown.forEach(function (p, n) {
      var f = fileOf(p.file), fig = doc.createElement('span'); fig.className = 'rd-fig';
      var b = doc.createElement('button'); b.type = 'button'; b.className = 'rd-ph' + (f.tall ? ' rd-ph-tall' : '');
      b.setAttribute('aria-label', word('photo-open') + (p.caption ? ': ' + p.caption : ' ' + (n + 1)));
      // Never lazy: a photo not scrolled to yet would be missing from the PDF.
      var img = doc.createElement('img'); img.alt = ''; img.decoding = 'async'; img.src = f.small;
      img.addEventListener('error', function () { b.classList.add('is-missing'); });
      b.appendChild(img);
      b.addEventListener('click', function () { view(shown, n, b); });
      fig.appendChild(b);
      if (p.caption) { var c = doc.createElement('span'); c.className = 'rd-cap'; c.textContent = p.caption; fig.appendChild(c); }
      row.appendChild(fig);
    });
    return row;
  }

  /* ---- a photo, large: arrows, a swipe or the keys step through its finding's photos; a tap beside it, Esc or the
     phone's Back closes it ---- */
  var box = $('[data-rd-view]'), big = $('[data-rd-big]'), from = null, list = [], at = 0, wentBack = false;
  function paint() {
    var p = list[at], f = fileOf(p.file);
    big.hidden = !f; $('[data-rd-lost]').hidden = !!f;
    if (f) { big.alt = p.caption || ''; big.src = f.full; } else big.removeAttribute('src');
    set('view-cap', p.caption || '');
    set('view-n', list.length > 1 ? (at + 1) + ' / ' + list.length : '');
    $('[data-rd-prev]').hidden = $('[data-rd-next]').hidden = list.length < 2;
    $('[data-rd-prev]').disabled = at === 0; $('[data-rd-next]').disabled = at === list.length - 1;
  }
  function step(by) { if (at + by >= 0 && at + by < list.length) { at += by; paint(); } }
  function view(photos, n, button) {
    list = photos; at = n; from = button;
    var show = function () {
      paint();
      if (box.open) return;
      try { history.pushState({ photo: true }, ''); } catch (e) { /* its own button still closes it */ }
      box.showModal();
    };
    if (Date.now() - drawnAt > FRESH_MS) ask().then(function (a) { if (a && a.doc) { files = a.doc.files || {}; drawnAt = Date.now(); } show(); }, show);
    else show();
  }
  if (box) {
    big.addEventListener('error', function () { if (big.getAttribute('src')) { big.hidden = true; $('[data-rd-lost]').hidden = false; } });
    $('[data-rd-close]').addEventListener('click', function () { box.close(); });
    $('[data-rd-prev]').addEventListener('click', function () { step(-1); });
    $('[data-rd-next]').addEventListener('click', function () { step(1); });
    box.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
    var x0 = null, y0 = 0, swiped = false;
    var stage = $('[data-rd-stage]');
    stage.addEventListener('touchstart', function (e) { swiped = false; x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; step(dx < 0 ? 1 : -1); }
    }, { passive: true });
    stage.addEventListener('click', function (e) { if (e.target !== big && !swiped) box.close(); });
    box.addEventListener('close', function () {
      if (history.state && history.state.photo) history.back();
      if (from && doc.contains(from)) from.focus({ preventScroll: true });
    });
    window.addEventListener('popstate', function () { if (box.open && !(history.state && history.state.photo)) { wentBack = true; box.close(); } });
  }

  function set(name, text) { all('[data-rd-v="' + name + '"]').forEach(function (e) { e.textContent = text; }); }
  function draw(d) {
    files = d.files && typeof d.files === 'object' ? d.files : {}; drawnAt = Date.now();
    set('address', d.address || '');
    set('locality', d.locality || '');
    set('inspected', d.inspected ? (d.locality ? ' · ' : '') + word('inspected') + d.inspected : '');
    set('by', word(d.role === 'agent' ? 'by-agent' : 'by-client') + (d.company || ''));
    set('footer', (d.report ? word('report') + d.report + '.' : ''));
    set('total', money(typeof d.total_cents === 'number' ? d.total_cents : 0));
    var body = $('[data-rd-items]');
    body.textContent = '';
    (Array.isArray(d.items) ? d.items : []).forEach(function (i) {
      var tr = doc.createElement('tr');
      tr.className = 'cat-' + (i.category || '');
      var th = doc.createElement('th'); th.scope = 'row';
      var t = doc.createElement('strong'); t.textContent = (i.number ? i.number + ' ' : '') + (i.title || ''); th.appendChild(t);
      if (i.place) { var p = doc.createElement('span'); p.className = 'rd-place'; p.textContent = i.place; th.appendChild(p); }
      if (i.recommendation) { var r = doc.createElement('span'); r.className = 'rd-rec'; r.textContent = i.recommendation; th.appendChild(r); }
      var photos = photosRow(i.photos); if (photos) th.appendChild(photos);
      var askTd = doc.createElement('td');
      var a = doc.createElement('span'); a.className = 'rd-ask'; a.textContent = word(i.ask) || ''; askTd.appendChild(a);
      if (i.note) { var n = doc.createElement('span'); n.className = 'rd-inote'; n.textContent = i.note; askTd.appendChild(n); }
      var c = doc.createElement('td'); c.className = 'rd-num';
      c.textContent = i.ask === 'credit' && typeof i.cents === 'number' ? money(i.cents) : word('none');
      tr.appendChild(th); tr.appendChild(askTd); tr.appendChild(c);
      body.appendChild(tr);
    });
    $('[data-rd-note]').hidden = !d.note;
    set('note', d.note || '');
    if (d.address) doc.title = doc.title + ' · ' + d.address;
    state('none');
    $('[data-rd-sheet]').hidden = false;
    $('#doc').removeAttribute('aria-busy');
  }
  function ask() {
    return fetch(API, {
      method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ repair_doc: key })
    }).then(function (res) {
      if (res.status === 404) return { state: 'gone' };
      if (!res.ok) throw new Error('status ' + res.status);
      return res.json();
    });
  }
  function open() {
    if (!key) return state('gone');
    state('wait');
    ask().then(function (a) {
      if (a && a.state === 'repair_doc' && a.doc && typeof a.doc === 'object') { draw(a.doc); return printAfterLoad(); }
      state(a && a.state === 'gone' ? 'gone' : 'failed');
    }, function () { state('failed'); });
  }
  var again = $('[data-rd-again]'); if (again) again.addEventListener('click', open);

  /* ---- Save as PDF: the browser's own print. After its Back closed a photo, Safari on an iPhone takes no notice of
     being asked (seen in the simulator, 2026-12-28): no print starts, and only a fresh page prints again. So then the
     page loads itself anew and asks once its photos are there. ---- */
  function keptKey() { try { return key !== null && sessionStorage.getItem(KEPT) === key; } catch (e) { return false; } }
  function printNow() {
    if (!wentBack || !keptKey()) return window.print();
    var started = false, mark = function () { started = true; };
    window.addEventListener('beforeprint', mark);
    window.print();
    setTimeout(function () {
      window.removeEventListener('beforeprint', mark);
      if (started) return;
      try { sessionStorage.setItem(PRINT, '1'); } catch (e) { return; }
      location.reload();
    }, 400);
  }
  function printAfterLoad() {
    try { if (sessionStorage.getItem(PRINT) !== '1') return; sessionStorage.removeItem(PRINT); } catch (e) { return; }
    // Each photo is there or has failed; one that hangs is not waited for longer than this. Then a moment for the page to
    // be drawn: asked at once, Safari's preview came out empty one time in nine.
    var late = new Promise(function (done) { setTimeout(done, 8000); });
    var loaded = Promise.all(all('.rd-ph img').map(function (i) {
      return i.decode ? i.decode().catch(function () { /* lost: printed without it */ }) : null;
    }));
    Promise.race([loaded, late]).then(function () { setTimeout(function () { window.print(); }, 600); });
  }
  var print = $('[data-rd-print]'); if (print) print.addEventListener('click', printNow);
  open();
})();

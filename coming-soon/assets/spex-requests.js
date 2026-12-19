/* Spex requests (founder only): the ranked requests from the spex-requests function (backend/supabase/functions/
   spex-requests in the app's repo). The server decides who may look: anyone else gets 403 and sees only that this page
   is for the team. Every word from the server goes in with textContent, never as markup. */
(function () {
  'use strict';
  var main = document.querySelector('[data-spexreq]');
  var auth = window.InspyxAuth;
  if (!main || !auth) return;
  var DEADLINE = 20000;
  var KINDS = { cant_do: 'Wished for', correction: 'Corrected', thumbs_down: 'Thumbs-down', reworded: 'Reworded' };
  var days = 30, asked = 0;

  var one = function (sel) { return main.querySelector(sel); };
  var all = function (sel) { return [].slice.call(main.querySelectorAll(sel)); };
  var table = one('[data-table]'), rows = one('[data-rows]');
  function state(name) {
    all('[data-state]').forEach(function (p) { p.hidden = p.getAttribute('data-state') !== name; });
    table.hidden = name !== null;
  }
  function signedOut() { window.location.replace('/signin'); }

  function cell(tr, label, text, cls) {
    var td = document.createElement('td');
    td.setAttribute('data-label', label);
    if (cls) td.className = cls;
    td.textContent = text;
    tr.appendChild(td);
    return td;
  }

  function shipCell(tr, r) {
    var td = cell(tr, 'Status', r.shipped ? 'Shipped' : '');
    if (r.shipped || r.kind !== 'cant_do') return;
    var note = document.createElement('input');
    note.className = 'spexreq-note';
    note.type = 'text';
    note.maxLength = 160;
    note.placeholder = 'Spex can now …';
    note.setAttribute('aria-label', 'What inspectors are told when this ships');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn quiet spexreq-ship';
    btn.textContent = 'Mark shipped';
    btn.addEventListener('click', function () {
      btn.disabled = true;
      var body = { action: 'ship', id: r.id };
      if (note.value.trim().length >= 3) body.note = note.value.trim();
      auth.ask('spex-requests', body, DEADLINE).then(function (res) {
        if (res && res.status === 200) { td.textContent = 'Shipped'; return; }
        btn.disabled = false;
        btn.textContent = 'Try again';
      }, function () { btn.disabled = false; btn.textContent = 'Try again'; });
    });
    td.appendChild(note);
    td.appendChild(btn);
  }

  function show(list) {
    rows.textContent = '';
    list.forEach(function (r) {
      var tr = document.createElement('tr');
      var first = cell(tr, 'Request', r.summary);
      if (r.is_new) {
        var badge = document.createElement('span');
        badge.className = 'spexreq-new';
        badge.textContent = 'new';
        first.appendChild(badge);
      }
      cell(tr, 'Kind', KINDS[r.kind] || r.kind);
      cell(tr, 'Area', r.area);
      cell(tr, 'Inspectors', String(r.inspectors), 'num');
      cell(tr, 'Asks', String(r.asks), 'num');
      shipCell(tr, r);
      rows.appendChild(tr);
    });
    state(list.length ? null : 'empty');
  }

  function look() {
    var mine = ++asked;
    state('loading');
    return auth.ask('spex-requests', { action: 'list', days: days }, DEADLINE).then(function (r) {
      if (mine !== asked) return;
      if (r === null) { signedOut(); return; }
      if (r.status === 403) { state('denied'); return; }
      if (r.status === 200 && r.json && Array.isArray(r.json.rows)) { show(r.json.rows); return; }
      state('failed');
    }, function () { if (mine === asked) state('failed'); });
  }

  all('[data-days]').forEach(function (b) {
    b.addEventListener('click', function () {
      days = Number(b.getAttribute('data-days'));
      all('[data-days]').forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      look();
    });
  });

  var me = auth.who();
  if (!me) { signedOut(); return; }
  all('[data-email]').forEach(function (e) { e.textContent = me.email; });
  main.hidden = false;
  look();
})();

/* Spex Business on the Booking page (piece 4): the switch "Spex answers new clients" and the list "What Spex sent".
   Hidden, and asking no server at all, until spex-biz.js says on. Everything the server's spex-business function
   is asked or answers is written in ONE place, the adapter below (actions settings, set, sent, confirmations); a
   change in the server's answer is a change there, and nowhere else. Turning it on shows the consent words first
   (kept as consent_version); only the owner or office may switch (the same rule as the page's other settings).
   This file says no words. The page holds every sentence. */
(function () {
  'use strict';
  var box = document.querySelector('[data-sb]');
  var auth = window.InspyxAuth;
  if (!box || !auth || !window.SpexBiz || !window.SpexBiz.on) return;
  var DEADLINE = 20000, POLL = 60000, PAGE = 20, CONSENT_VERSION = 'v1';

  var $ = function (sel, el) { return (el || box).querySelector(sel); };
  var all = function (sel, el) { return [].slice.call((el || box).querySelectorAll(sel)); };
  var words = (function () {
    var tpl = document.querySelector('template[data-t="sb-words"]').content;
    return function (key) { var w = tpl.querySelector('[data-w="' + key + '"]'); return w ? w.textContent : ''; };
  })();
  var rowTpl = document.querySelector('template[data-t="sb-row"]');

  // ---- the adapter: every call to the spex-business function, and what its answers mean ---------------------------------
  // settings -> {on, address?}; set {on, consent} -> {on} or the unmet need (needs_page|needs_price|needs_hours|
  // needs_reply_address|locked, as reason or error); sent {after, limit} -> {rows, next?, counters:{today, week}};
  // confirmations -> {items:[{code, link?}]}. Null from auth.ask is "not signed in".
  var api = {
    ask: function (body) { return auth.ask('spex-business', body, DEADLINE); },
    settings: function () {
      return api.ask({ action: 'settings' }).then(function (r) {
        if (!r || r.status !== 200 || !r.json) return null;
        var j = r.json;
        return { on: j.on === true || j.answers_new_clients === true, address: typeof j.address === 'string' ? j.address : (typeof j.slug === 'string' ? j.slug + '@book.gablewalk.com' : '') };
      });
    },
    // -> {ok:true, on} | {ok:false, need:'needs_price'|...|'locked'|'other'}
    set: function (on) {
      var body = { action: 'set', on: on };
      if (on) body.consent = CONSENT_VERSION;
      return api.ask(body).then(function (r) {
        if (!r) return { ok: false, need: 'other' };
        var j = r.json || {}, why = j.reason || j.error || j.need || null;
        if (r.status === 423 || why === 'locked' || why === 'account_locked') return { ok: false, need: 'locked' };
        if (typeof why === 'string' && /^needs_/.test(why)) return { ok: false, need: why };
        if (r.status !== 200) return { ok: false, need: 'other' };
        return { ok: true, on: j.on === true || (j.on === undefined && on) };
      });
    },
    sent: function (after) {
      var body = { action: 'sent', limit: PAGE };
      if (after) body.after = after;
      return api.ask(body).then(function (r) {
        if (!r || r.status !== 200 || !r.json) return null;
        var j = r.json, rows = j.rows || j.items || j.sent || [], c = j.counters || {};
        return {
          rows: rows.map(function (x) {
            var at = typeof x.created_at === 'number' ? x.created_at : Date.parse(x.created_at || x.at || '');
            return { id: String(x.id || ''), at: isNaN(at) ? 0 : at, kind: x.kind, to: x.to_address || x.to || '', subject: x.subject || '',
              said: x.body_text || x.body || '', quoteCents: typeof x.quote_cents === 'number' ? x.quote_cents : null,
              status: x.status || null, reason: x.reason || x.handled_reason || '' };
          }),
          next: j.next || null,
          today: Number(c.today) || 0, week: Number(c.week !== undefined ? c.week : (c.d7 !== undefined ? c.d7 : c.days7)) || 0,
        };
      });
    },
    confirmations: function () {
      return api.ask({ action: 'confirmations' }).then(function (r) {
        if (!r || r.status !== 200 || !r.json) return [];
        return (r.json.items || r.json.confirmations || []).map(function (x) { return { code: String(x.code || ''), link: x.link || '' }; });
      });
    },
  };

  // ---- the switch ---------------------------------------------------------------------------------------------------------
  var on = false, busy = false, rows = [], next = null;
  var sw = $('[data-sb-on]'), dialog = $('[data-sb-confirm]');
  function readOnly() {
    var role = window.InspyxRole;
    return role && typeof role.setsCompanySettings === 'function' ? !role.setsCompanySettings() : document.documentElement.getAttribute('data-role') === 'inspector';
  }
  function drawSwitch() {
    var ro = readOnly();
    sw.checked = on; sw.disabled = ro || busy;
    $('[data-sb-ro]').hidden = !ro;
    all('[data-sb-on-text]').forEach(function (el) { el.hidden = el.getAttribute('data-sb-on-text') !== (on ? 'on' : 'off'); });
  }
  function say(which) { all('[data-sb-say]').forEach(function (el) { el.hidden = el.getAttribute('data-sb-say') !== which; }); }
  function need(which) {
    var el = $('[data-sb-need]');
    el.hidden = !which;
    if (which) el.textContent = words('need-' + which) || words('need-other');
  }
  function closeDialog() { dialog.hidden = true; need(null); drawSwitch(); }
  function change(want) {
    busy = true; drawSwitch(); say(null); need(null);
    return api.set(want).then(function (r) {
      busy = false;
      if (r === null || r.ok) { if (r) on = r.on; if (r) closeDialog(); drawSwitch(); return r && r.ok; }
      if (want) { dialog.hidden = false; need(r.need); }   // the unmet need, shown with the words it was asked in
      else say('failed');
      drawSwitch();
      return false;
    }, function () { busy = false; say('failed'); drawSwitch(); });
  }
  sw.addEventListener('change', function () {
    if (readOnly()) { drawSwitch(); return; }
    if (sw.checked) { sw.checked = false; need(null); dialog.hidden = false; $('[data-sb-turn-on]').focus(); }   // on only after the consent words
    else change(false);
  });
  $('[data-sb-turn-on]').addEventListener('click', function () { if (!readOnly() && !busy) change(true); });
  $('[data-sb-not-now]').addEventListener('click', closeDialog);

  // ---- the address, and the Gmail code ----------------------------------------------------------------------------------
  function drawAddress(address) {
    $('[data-sb-address]').hidden = !address;
    $('[data-sb-address-text]').textContent = address || '';
  }
  $('[data-sb-copy]').addEventListener('click', function () {
    var text = $('[data-sb-address-text]').textContent, done = function () { var c = $('[data-sb-copied]'); c.hidden = false; setTimeout(function () { c.hidden = true; }, 2500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
  });
  var CONFIRM_HOST = /^https:\/\/(mail-settings|mail)\.google\.com\/mail\/vf-/;
  function drawCode(list) {
    var c = list[0], el = $('[data-sb-code]');
    el.hidden = !c || !/^\d{4,12}$/.test(c.code);
    if (el.hidden) return;
    $('[data-sb-code-text]').textContent = c.code;
    var a = $('[data-sb-code-link]');
    a.hidden = !CONFIRM_HOST.test(c.link);
    if (!a.hidden) a.href = c.link;
  }

  // ---- What Spex sent -----------------------------------------------------------------------------------------------------
  function when(ms) {
    return ms ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(ms) : '';
  }
  function money(c) { return '$' + Math.floor(c / 100).toLocaleString('en-US') + (c % 100 ? '.' + String(c % 100).padStart(2, '0') : ''); }
  function drawRow(x) {
    var li = rowTpl.content.firstElementChild.cloneNode(true), q = function (s) { return $(s, li); };
    q('[data-sb-subject]').textContent = x.subject || words('no-subject');
    q('[data-sb-when]').textContent = when(x.at);
    q('[data-sb-kind]').textContent = words('kind-' + x.kind) || words('kind-reply');
    q('[data-sb-to]').textContent = x.to;
    if (x.kind === 'filed') {
      q('[data-sb-status]').hidden = true;
      var why = q('[data-sb-why]'); why.hidden = false;
      why.textContent = words('why-prefix') + ' ' + (words('why-' + x.reason) || words('why-other'));
    } else {
      q('[data-sb-status]').textContent = words('st-' + x.status) || words('st-sent');
    }
    q('[data-sb-said]').textContent = x.said;
    if (x.quoteCents !== null) {
      q('[data-sb-price]').hidden = false;
      q('[data-sb-price-label]').textContent = words('price');
      q('[data-sb-price-text]').textContent = money(x.quoteCents);
    }
    return li;
  }
  function drawList(counts) {
    var list = $('[data-sb-list]');
    list.textContent = '';
    rows.forEach(function (x) { list.appendChild(drawRow(x)); });
    $('[data-sb-empty]').hidden = rows.length > 0;
    $('[data-sb-more]').hidden = !next;
    var c = $('[data-sb-count]');
    c.hidden = !counts;
    if (counts) c.textContent = words('count-sent') + ' ' + counts.today + ' ' + words('count-today') + ', ' + counts.week + ' ' + words('count-week');
  }
  var counts = null, loading = false, loadedOlder = false;
  function rowKey(r) { return r.id || (r.at + '\0' + r.kind + '\0' + r.to + '\0' + r.subject); }
  function load(more) {
    if (loading) return Promise.resolve();
    loading = true;
    var moreBtn = $('[data-sb-more]');
    if (more && moreBtn) moreBtn.disabled = true;
    return api.sent(more ? next : null).then(function (a) {
      loading = false;
      if (moreBtn) moreBtn.disabled = false;
      $('[data-sb-list-failed]').hidden = a !== null;
      if (a === null) return;
      if (more) {
        var seen = new Set(rows.map(rowKey));
        a.rows.forEach(function (r) { var k = rowKey(r); if (!seen.has(k)) { seen.add(k); rows.push(r); } });
        next = a.next;
        loadedOlder = true;
      } else if (loadedOlder) {
        // Keep older history and its pagination cursor when auto-refreshing the latest page.
        var freshMap = Object.create(null);
        a.rows.forEach(function (r) { freshMap[rowKey(r)] = r; });
        var have = new Set(rows.map(rowKey));
        var added = a.rows.filter(function (r) { return !have.has(rowKey(r)); });
        rows = added.concat(rows.map(function (r) { var k = rowKey(r); return freshMap[k] || r; }));
      } else {
        rows = a.rows;
        next = a.next;
      }
      counts = { today: a.today, week: a.week };
      drawList(counts);
    }, function () {
      loading = false;
      if (moreBtn) moreBtn.disabled = false;
      $('[data-sb-list-failed]').hidden = false;
    });
  }
  $('[data-sb-more]').addEventListener('click', function () { load(true); });

  function refresh() {
    return api.settings().then(function (s) {
      if (s) { on = s.on; drawAddress(s.address); }
      drawSwitch();
    }, function () { drawSwitch(); }).then(function () {
      return Promise.all([load(false), api.confirmations().then(drawCode, function () {})]);
    });
  }

  $('[data-sb-app]').textContent = words('app');
  drawSwitch();
  if (!auth.who()) return;
  document.addEventListener('inspyx:role', drawSwitch);
  refresh();
  setInterval(function () { if (document.visibilityState === 'visible' && !busy && !loading) refresh(); }, POLL);
})();

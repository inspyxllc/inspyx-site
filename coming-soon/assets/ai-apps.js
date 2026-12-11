/* The Account page's "AI apps": the apps the inspector has let work with their inspections (oauth/consent.html), each
   with Disconnect, which ends that app's access at once (docs/ai-connect.md in the app's repo). The list comes from the
   sign-in server (auth.js's aiApps). The section stays hidden until the list is read: before AI apps are turned on, or
   when the list can't be read, the page shows nothing of it. It says no words: each sentence is a line of the page. */
(function () {
  'use strict';
  var A = window.InspyxAuth;
  var box = document.querySelector('[data-ai]');
  if (!A || !box || !A.aiApps) return;
  var list = box.querySelector('[data-ai-list]');
  var row = box.querySelector('[data-ai-row]');
  var none = box.querySelector('[data-ai-none]');
  var changesBox = box.querySelector('[data-ai-changes]');
  var changesList = box.querySelector('[data-ai-changes-list]');
  var changeRow = box.querySelector('[data-ai-change-row]');
  var changesNone = box.querySelector('[data-ai-changes-none]');
  var wordsEl = box.querySelector('[data-ai-words]');

  function say(kind) {
    [].forEach.call(box.querySelectorAll('[data-aisay]'), function (p) { p.hidden = p.getAttribute('data-aisay') !== kind; });
  }
  function sayChange(kind) {
    [].forEach.call(box.querySelectorAll('[data-aichangesay]'), function (p) { p.hidden = p.getAttribute('data-aichangesay') !== kind; });
  }
  function word(key) {
    return (wordsEl && wordsEl.getAttribute('data-' + key)) || '';
  }
  function put(template, token, val) {
    return template.replace(token, function () { return val; });
  }
  /* The list gives each app's name only (no redirect addresses), so the name is all there is to go by. Gemini's own
     registration names its client "Google" (seen 2026-12-10): shown as Gemini. Exact match only. */
  function shown(name) {
    return name === 'Google' ? 'Gemini' : name;
  }
  /* One app as the server lists it: its client id, its name, when it was let in. The server's exact shape is read
     loosely: the client's fields under "client" or on the grant itself. */
  function appOf(g) {
    if (!g || typeof g !== 'object') return null;
    var c = g.client && typeof g.client === 'object' ? g.client : g;
    var id = [c.client_id, c.id, g.client_id].filter(function (v) { return typeof v === 'string' && v; })[0];
    if (!id) return null;
    var name = [c.name, c.client_name].filter(function (v) { return typeof v === 'string' && v.trim(); })[0];
    var at = Date.parse(g.granted_at || g.created_at || '');
    return { id: id, name: name ? shown(name.trim().slice(0, 60)) : 'An app', at: isFinite(at) ? at : null };
  }
  function draw(apps) {
    list.textContent = '';
    apps.forEach(function (app) {
      var li = row.content.firstElementChild.cloneNode(true);
      li.querySelector('[data-v="name"]').textContent = app.name;
      var since = li.querySelector('[data-v="since"]');
      if (app.at === null) since.hidden = true;
      else since.textContent = put(since.getAttribute('data-word'), '{date}', new Date(app.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }));
      var off = li.querySelector('[data-ai-off]');
      off.addEventListener('click', function () { disconnect(app, off); });
      list.appendChild(li);
    });
    list.hidden = apps.length === 0;
    none.hidden = apps.length !== 0;
  }
  function read() {
    return A.aiApps().then(function (r) {
      if (!r || r.status !== 200) return null;
      var raw = Array.isArray(r.json) ? r.json : r.json && Array.isArray(r.json.grants) ? r.json.grants : null;
      if (!raw) return null;
      return raw.map(appOf).filter(Boolean);
    }, function () { return null; });
  }
  function disconnect(app, button) {
    var idle = button.textContent;
    button.disabled = true;
    button.textContent = button.getAttribute('data-busy') || idle;
    say('');
    A.aiDisconnect(app.id).then(function (r) {
      if (r && (r.status === 200 || r.status === 204)) return read().then(function (apps) {
        if (apps) { draw(apps); return; }
        // Disconnected, but the list can't be read again: the app is taken off here, as the server now has it.
        var li = button.closest('li');
        if (li) li.remove();
        var left = list.children.length;
        list.hidden = left === 0;
        none.hidden = left !== 0;
      });
      throw new Error('refused');
    }).catch(function () {
      button.disabled = false;
      button.textContent = idle;
      say('off-failed');
    });
  }
  function changeLabel(c) {
    var kind = typeof c.kind === 'string' ? c.kind.replace(/_/g, '-') : 'other';
    var name = typeof c.name === 'string' && c.name.trim() ? c.name.trim().slice(0, 120) : '';
    var tmpl = name ? word(kind) : (word(kind + '-unnamed') || word(kind));
    if (!tmpl) tmpl = word('other');
    return put(tmpl, '{name}', name);
  }
  function changeWhere(c) {
    var title = typeof c.inspection === 'string' ? c.inspection.trim() : '';
    var addr = typeof c.address === 'string' ? c.address.trim() : '';
    if (title && addr) {
      if (addr.toLowerCase().indexOf(title.toLowerCase()) === 0) return addr;
      if (title.toLowerCase().indexOf(addr.toLowerCase()) !== -1) return title;
      return put(put(word('where'), '{inspection}', title), '{address}', addr);
    }
    return title || addr;
  }
  function changeMeta(c) {
    var app = typeof c.app === 'string' && c.app.trim() ? c.app.trim().slice(0, 40) : '';
    var ms = Date.parse(c.when || '');
    var when = isFinite(ms) ? new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
    if (app && when) return put(put(word('meta'), '{app}', app), '{when}', when);
    return app || when;
  }
  function setRowState(li, button, status) {
    var tag = li.querySelector('[data-v="state"]');
    var label = word('state-' + String(status || '').replace(/_/g, '-'));
    button.hidden = true;
    button.disabled = true;
    if (label) {
      tag.textContent = label;
      tag.hidden = false;
    } else {
      tag.hidden = true;
    }
  }
  function drawChanges(items) {
    changesList.textContent = '';
    items.forEach(function (c) {
      if (!c || typeof c !== 'object') return;
      var li = changeRow.content.firstElementChild.cloneNode(true);
      li.querySelector('[data-v="what"]').textContent = changeLabel(c);
      var where = li.querySelector('[data-v="where"]');
      var whereText = changeWhere(c);
      if (whereText) where.textContent = whereText;
      else where.hidden = true;
      var meta = li.querySelector('[data-v="meta"]');
      var metaText = changeMeta(c);
      if (metaText) meta.textContent = metaText;
      else meta.hidden = true;
      var btn = li.querySelector('[data-ai-undo]');
      if (c.can_undo === true && typeof c.inspection_id === 'string' && typeof c.change_id === 'string') {
        btn.addEventListener('click', function () { undoItem(c, btn, li); });
      } else {
        setRowState(li, btn, c.undo_status);
      }
      changesList.appendChild(li);
    });
    var count = changesList.children.length;
    changesList.hidden = count === 0;
    changesNone.hidden = count !== 0;
  }
  function readChanges() {
    if (!A.aiChanges) return Promise.resolve({ kind: 'hide' });
    return A.aiChanges().then(function (r) {
      if (!r || r.status === 403) return { kind: 'hide' };
      if (r.status === 200 && r.json && Array.isArray(r.json.changes)) return { kind: 'ok', changes: r.json.changes };
      return { kind: 'err' };
    }, function () { return { kind: 'err' }; });
  }
  function loadChanges() {
    if (!changesBox) return;
    readChanges().then(function (res) {
      if (res.kind === 'hide') { changesBox.hidden = true; return; }
      if (res.kind === 'err') {
        changesList.hidden = true;
        changesNone.hidden = true;
        sayChange('load-failed');
        changesBox.hidden = false;
        return;
      }
      sayChange('');
      drawChanges(res.changes);
      changesBox.hidden = false;
    });
  }
  function undoItem(item, button, li) {
    var idle = button.textContent;
    button.disabled = true;
    button.textContent = button.getAttribute('data-busy') || idle;
    sayChange('');
    A.aiUndo(item.inspection_id, item.change_id).then(function (r) {
      if (r && r.status === 200) {
        var meanwhile = Boolean(r.json && r.json.report_published === true);
        setRowState(li, button, 'undone');
        if (meanwhile) sayChange('undo-meanwhile');
        return readChanges().then(function (res) {
          if (res.kind === 'ok') drawChanges(res.changes);
        });
      }
      if (r && r.status === 409 && r.json && typeof r.json.error === 'string') {
        var err = r.json.error;
        if (err === 'published') { setRowState(li, button, 'published'); sayChange('undo-published'); return; }
        if (err === 'stale') { setRowState(li, button, 'changed_since'); sayChange('undo-stale'); return; }
        if (err === 'deleted' || err === 'not_undoable') { setRowState(li, button, err); return; }
      }
      throw new Error('refused');
    }).catch(function () {
      button.disabled = false;
      button.textContent = idle;
      sayChange('undo-failed');
    });
  }
  read().then(function (apps) {
    if (apps === null) return;
    draw(apps);
    box.hidden = false;
    loadChanges();
  });
})();

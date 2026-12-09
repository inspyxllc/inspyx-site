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

  function say(kind) {
    [].forEach.call(box.querySelectorAll('[data-aisay]'), function (p) { p.hidden = p.getAttribute('data-aisay') !== kind; });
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
    return { id: id, name: name ? name.trim().slice(0, 60) : 'An app', at: isFinite(at) ? at : null };
  }
  function draw(apps) {
    list.textContent = '';
    apps.forEach(function (app) {
      var li = row.content.firstElementChild.cloneNode(true);
      li.querySelector('[data-v="name"]').textContent = app.name;
      var since = li.querySelector('[data-v="since"]');
      if (app.at === null) since.hidden = true;
      else since.textContent = since.getAttribute('data-word').replace('{date}', new Date(app.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }));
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
  read().then(function (apps) {
    if (apps === null) return;
    draw(apps);
    box.hidden = false;
  });
})();

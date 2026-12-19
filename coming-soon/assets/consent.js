/* An AI app asking to connect to the inspector's account (docs/ai-connect.md in the app's repo). Supabase Auth's
   OAuth server sends the browser here, to /oauth/consent?authorization_id=<id>. With no one signed in, the id is kept
   for this tab and the person signs in first (auth.js's landing brings them back). Then the page shows what the app
   asks, by its name and where it sends the person back to, and the person allows it or not; Auth's answer is the
   address to go back to, which this page opens. It says no words: each sentence is a line of the page. */
(function () {
  'use strict';
  var A = window.InspyxAuth;
  var page = document.querySelector('[data-consent]');
  if (!A || !page) return;
  var ID = /^[A-Za-z0-9._~-]{8,200}$/;
  var id = '';
  try { id = new URLSearchParams(window.location.search).get('authorization_id') || ''; } catch (e) { id = ''; }
  var busy = false;

  function show(state) {
    [].forEach.call(page.querySelectorAll('[data-state]'), function (el) { el.hidden = el.getAttribute('data-state') !== state; });
  }
  function fill(name, value) {
    [].forEach.call(page.querySelectorAll('[data-v="' + name + '"]'), function (el) { el.textContent = value; });
  }
  function say(kind) {
    [].forEach.call(page.querySelectorAll('[data-say]'), function (p) { p.hidden = p.getAttribute('data-say') !== kind; });
  }
  function signInFirst() {
    A.consentKeep(id);
    window.location.replace('/signin');
  }
  /* Back to the app, at the address Auth answered. Never a script or a page made of data: a scheme the app owns
     (a phone app's own address) or http(s). */
  function back(url) {
    var u = null;
    try { u = new URL(url); } catch (e) { u = null; }
    if (!u || /^(javascript|data|vbscript|file|blob):$/i.test(u.protocol)) { show('server'); return; }
    window.location.replace(u.href);
  }
  function appName(details) {
    var c = details && details.client && typeof details.client === 'object' ? details.client : {};
    var n = [c.name, c.client_name, details && details.client_name].filter(function (v) { return typeof v === 'string' && v.trim(); })[0];
    return n ? n.trim().slice(0, 60) : 'An app';
  }
  function hostOf(details) {
    try { return new URL(details.redirect_uri).hostname; } catch (e) { return ''; }
  }

  function render(details) {
    var app = appName(details), host = hostOf(details);
    page.setAttribute('data-app', app);
    fill('app', app);
    fill('host', host);
    page.querySelector('[data-back]').hidden = host === '';
    var who = A.who();
    fill('email', who ? who.email : '');
    var scopes = String((details && details.scope) || '').split(/\s+/);
    [].forEach.call(page.querySelectorAll('[data-scope]'), function (li) { li.hidden = scopes.indexOf(li.getAttribute('data-scope')) < 0; });
    say('');
  }

  function load() {
    if (!ID.test(id)) { show('missing'); return; }
    if (!A.stored()) { signInFirst(); return; }
    // Signed in and here: the request is no longer waiting on a sign-in.
    A.consentKeep('');
    show('checking');
    A.aiRequest(id).then(function (r) {
      if (r === null) { signInFirst(); return; }
      var j = r.json;
      if (r.status === 200 && j && typeof j === 'object') {
        // Allowed before: Auth answers only where to go back to.
        if (!j.authorization_id && typeof j.redirect_url === 'string') { back(j.redirect_url); return; }
        render(j);
        show('ask');
        return;
      }
      show(r.status === 400 || r.status === 404 || r.status === 410 ? 'gone' : 'server');
    }, function (e) { show(e && e.kind === 'network' ? 'network' : 'server'); });
  }

  function decide(yes) {
    if (busy) return;
    busy = true;
    var allow = page.querySelector('[data-allow]'), deny = page.querySelector('[data-deny]');
    var idle = allow.textContent;
    allow.disabled = deny.disabled = true;
    if (yes) allow.textContent = allow.getAttribute('data-busy') || idle;
    say('');
    var done = function () { busy = false; allow.disabled = deny.disabled = false; allow.textContent = idle; };
    A.aiDecide(id, yes).then(function (r) {
      if (r === null) { signInFirst(); return; }
      if (r.status === 200 && r.json && typeof r.json.redirect_url === 'string') {
        show(yes ? 'allowed' : 'denied');
        back(r.json.redirect_url);
        return;
      }
      done();
      if (r.status === 400 || r.status === 404 || r.status === 410) show('gone');
      else say('server');
    }, function (e) {
      done();
      say(e && e.kind === 'network' ? 'network' : 'server');
    });
  }

  page.querySelector('[data-allow]').addEventListener('click', function () { decide(true); });
  page.querySelector('[data-deny]').addEventListener('click', function () { decide(false); });
  page.querySelector('[data-signout]').addEventListener('click', function () {
    A.signOut().then(signInFirst, signInFirst);
  });
  [].forEach.call(page.querySelectorAll('[data-again]'), function (b) { b.addEventListener('click', load); });
  load();
})();

/* Joining a company from its owner's invitation: inspyx.com/join#<key> (the team function's invitation email).
   It reads the invitation (the company, the role and the address it went to: no sign-in needed), keeps the key for
   this tab while the person signs in or makes their account (auth.js brings them back here), then joins as the
   signed-in person. The server checks the address is theirs and that their own account holds nothing a company
   would lose; each refusal is said as the server gave it.
   This file says no words. The pages hold every sentence. */
(function (root) {
  'use strict';
  var main = root.document.querySelector('main[data-join]');
  var A = root.InspyxAuth;
  if (!main || !A) return;
  var $ = function (sel) { return main.querySelector(sel); };
  var all = function (sel) { return [].slice.call(main.querySelectorAll(sel)); };
  var key = (root.location.hash || '').replace(/^#/, '');

  function step(name) { all('[data-step]').forEach(function (d) { d.hidden = d.getAttribute('data-step') !== name; }); }
  function say(kind) { all('.say [data-say]').forEach(function (p) { p.hidden = p.getAttribute('data-say') !== kind; }); }
  function text(sel, v) { all(sel).forEach(function (e) { e.textContent = v; }); }

  if (!/^[A-Za-z0-9_-]{22}$/.test(key)) { step(''); say('bad'); return; }
  // The key is in the address only for this page: the rest of the visit has no need of it.
  A.joinKeep(key);

  function signedIn(s) {
    $('[data-out]').hidden = !!s;
    $('[data-in]').hidden = !s;
    if (s) text('[data-me]', s.email);
  }

  A.invitation(key).then(function (r) {
    var j = r && r.json;
    if (r && r.status === 200 && j && j.state === 'open') {
      text('[data-company]', j.company || '');
      text('[data-role-words]', ($('[data-word-' + (j.role === 'office' ? 'office' : 'inspector') + ']') || {}).textContent || '');
      text('[data-email]', j.email || '');
      step('open');
      return A.current().then(signedIn, function () { signedIn(A.stored()); });
    }
    step('');
    A.joinKeep('');
    say(r && r.status === 404 ? 'gone' : 'server');
  }, function (why) {
    step('');
    say(why && why.kind === 'network' ? 'network' : 'server');
  });

  $('[data-accept]').addEventListener('click', function () {
    var go = $('[data-accept]');
    go.disabled = true;
    say('');
    A.join(key).then(function (r) {
      var state = r && r.json && r.json.state;
      if (r && r.status === 200 && state === 'joined') { step('joined'); return; }
      if (!r) { A.joinKeep(key); root.location.replace('/signin'); return; }
      say(['gone', 'other_email', 'already', 'in_company', 'has_data'].indexOf(state) >= 0 ? state : 'server');
      if (state === 'gone') A.joinKeep('');
    }, function (why) {
      say(why && why.kind === 'network' ? 'network' : 'server');
    }).then(function () { go.disabled = false; });
  });
})(window);

/* The company's people, as its owner manages them: the server's team function (in the app's repository,
   backend/supabase/functions/team). Each person with their role and whether they see money, the open invitations
   with when they end, and the owner's changes: invite, resend, cancel an invitation, change a role or money,
   remove (which asks first). The server checks that the caller is the owner; a member is sent away by role.js.
   This file says no words. The pages hold every sentence. */
(function (root) {
  'use strict';
  var main = root.document.querySelector('main[data-team-page]');
  if (!main || !root.InspyxAuth) return;
  var $ = function (sel, at) { return (at || main).querySelector(sel); };
  var word = function (name) { var w = $('[data-word-' + name + ']'); return w ? w.textContent : ''; };
  var lines = [].slice.call(main.querySelectorAll('.say [data-say]'));
  var me = null, company = '', busy = false;

  function say(kind) { lines.forEach(function (p) { p.hidden = p.getAttribute('data-say') !== kind; }); }

  function team(body) {
    return root.InspyxAuth.ask('team', body, 15000).then(function (r) {
      if (!r) { root.location.replace('/signin'); return null; }
      return r.status === 200 || r.status === 409 || r.status === 404 ? r.json : null;
    }, function () { return null; });
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(iso) { var d = new Date(iso); return isNaN(d) ? '' : MONTHS[d.getMonth()] + ' ' + d.getDate(); }
  function fill(tpl, who) {
    return tpl.split('{who}').join(who).split('{company}').join(company || word('your-company'));
  }

  function render(list) {
    company = list.company && typeof list.company.name === 'string' ? list.company.name : '';
    var people = $('[data-members]');
    people.textContent = '';
    (list.members || []).forEach(function (m) {
      if (!m || typeof m.account_id !== 'string') return;
      var row = $('[data-member]').content.firstElementChild.cloneNode(true);
      $('[data-email]', row).textContent = m.email || '';
      $('[data-role-word]', row).textContent = word(m.role);
      var owner = m.role === 'owner' || m.account_id === me;
      if (owner) { $('[data-changes]', row).remove(); }
      else {
        var money = $('[data-money]', row);
        money.checked = m.can_see_money === true;
        money.addEventListener('change', function () { change({ action: 'set', account_id: m.account_id, can_see_money: money.checked }, 'done'); });
        var pick = $('[data-role-pick]', row);
        pick.value = m.role;
        pick.addEventListener('change', function () { change({ action: 'set', account_id: m.account_id, role: pick.value }, 'done'); });
        $('[data-remove]', row).addEventListener('click', function () { remove(m); });
      }
      people.appendChild(row);
    });
    var invites = $('[data-invites]');
    invites.textContent = '';
    var open = (list.invites || []).filter(function (i) { return i && typeof i.id === 'string' && typeof i.email === 'string'; });
    $('[data-invites-heading]').hidden = open.length === 0;
    open.forEach(function (i) {
      var row = $('[data-invite]').content.firstElementChild.cloneNode(true);
      $('[data-email]', row).textContent = i.email;
      $('[data-role-word]', row).textContent = word(i.role);
      $('[data-invited]', row).textContent = word('invited') + ' ' + day(i.expires_at);
      // The server gives the open invitation to the same address a new link and a fresh week: the same
      // invitation, sent again. Nothing is cancelled.
      $('[data-resend]', row).addEventListener('click', function () { invite(i.email, i.role, i.can_see_money === true); });
      $('[data-cancel]', row).addEventListener('click', function () { change({ action: 'cancel', invite_id: i.id }, 'cancelled'); });
      invites.appendChild(row);
    });
  }

  function load() {
    return team({ action: 'list' }).then(function (list) {
      if (!list || !Array.isArray(list.members)) { main.hidden = false; say('failed'); return; }
      render(list);
      main.hidden = false;
      if (lines.some(function (p) { return !p.hidden && p.getAttribute('data-say') === 'loading'; })) say('');
    });
  }

  function lock(on) {
    busy = on;
    [].slice.call(main.querySelectorAll('button, input, select')).forEach(function (el) { el.disabled = on; });
  }

  /* One change; [done] is the answer's word for it having gone through. */
  function change(body, done) {
    if (busy) return;
    lock(true);
    team(body).then(function (got) {
      var ok = got && (done === 'cancelled' ? got.cancelled === true : got.state === done || got.state === 'removed');
      say(ok ? '' : 'changed');
      return load();
    }).then(function () { lock(false); });
  }

  function invite(email, role, money) {
    if (busy) return;
    lock(true);
    team({ action: 'invite', email: email, role: role, can_see_money: money }).then(function (got) {
      var state = got && got.state;
      say(state === 'invited' ? (got.email === 'sent' ? 'sent' : 'notsent') : state === 'member' ? 'member' : state === 'full' ? 'full' : 'changed');
      if (state === 'invited') $('[data-invite-form]').reset();
      return load();
    }).then(function () { lock(false); });
  }

  function remove(m) {
    var sheet = $('[data-remove-sheet]');
    $('[data-remove-q]').textContent = fill(word('remove-q'), m.email);
    $('[data-remove-body]').textContent = fill(word('remove-body'), m.email);
    $('[data-remove-yes]').textContent = fill(word('remove-yes'), m.email);
    sheet.returnValue = '';
    sheet.onclose = function () { if (sheet.returnValue === 'yes') change({ action: 'remove', account_id: m.account_id }, 'removed'); };
    sheet.showModal();
  }

  var form = $('[data-invite-form]');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = form.elements.email.value.trim();
    var bad = !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
    $('[data-isay="email"]').hidden = !bad;
    if (bad) return;
    invite(email, form.elements.role.value === 'office' ? 'office' : 'inspector', form.elements.money.checked);
  });
  $('[data-retry]').addEventListener('click', function () { say('loading'); load(); });

  root.InspyxAuth.current().then(function (s) {
    if (!s) { root.location.replace('/signin'); return; }
    me = typeof s.id === 'string' ? s.id : null;
    load();
  }, function () { main.hidden = false; say('failed'); });
})(window);

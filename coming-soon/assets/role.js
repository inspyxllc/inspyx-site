/* What the signed-in person is in their company (docs/org-tenant.md in the app's repository), as the dashboard
   shows it: the server's org function's role, whether they see money, and whether the company has a team. The
   page's root is marked with them (data-role, data-money, data-team) and dash.css leaves out what they don't
   reach; a page they don't reach at all sends them to What needs you. The server already withholds the data
   itself; this is the second layer, so nobody is shown a page that would only come up empty or refused.
   A one-person company is its owner, alone, and sees exactly what it saw before teams.
   The membership is kept with the sign-in (auth.js), so a page shows the right links from its first paint, and it
   is read again when it is ten minutes old.
   This file says no words. The pages hold every sentence. */
(function (root) {
  'use strict';
  if (!root.InspyxAuth) return;
  var html = root.document.documentElement;

  /* The pages each role or money setting doesn't reach, by path. */
  var NOT_WITHOUT_MONEY = ['/prices', '/payments', '/numbers', '/plan'];
  var NOT_FOR_OFFICE = ['/inspections', '/new', '/reports', '/templates', '/template', '/bring-business'];
  var NOT_FOR_MEMBERS = ['/team'];

  function path() { return root.location.pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/'; }

  function reaches(m, p) {
    // A company on hold for a failed plan payment: everyone reaches the plan page, which says why (auth.js).
    if (p === '/plan' && root.InspyxAuth && root.InspyxAuth.onHold && root.InspyxAuth.onHold()) return true;
    if (!m.money && NOT_WITHOUT_MONEY.indexOf(p) >= 0) return false;
    if (m.role === 'office' && NOT_FOR_OFFICE.indexOf(p) >= 0) return false;
    if (m.role !== 'owner' && NOT_FOR_MEMBERS.indexOf(p) >= 0) return false;
    return true;
  }

  /* Team, beside Account, for the owner of a company with a team (a one-person company finds it on Account). */
  function teamLink(m) {
    var show = m.role === 'owner' && m.team;
    [].slice.call(root.document.querySelectorAll('nav.dash ul')).forEach(function (ul) {
      var had = ul.querySelector('a[href="/team"]');
      if (!show) { if (had && had.parentNode.hasAttribute('data-team-link')) had.parentNode.remove(); return; }
      if (had) return;
      var account = ul.querySelector('a[href="/account"]');
      if (!account) return;
      var li = root.document.createElement('li');
      li.setAttribute('data-team-link', '');
      var a = root.document.createElement('a');
      a.href = '/team';
      if (path() === '/team') a.setAttribute('aria-current', 'page');
      a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="9.5" r="2.5"/>' +
        '<path d="M2.5 19a5.5 5.5 0 0 1 11 0M14 14.2a4.5 4.5 0 0 1 7.5 3.8"/></svg>';
      var label = root.document.createElement('span');
      label.className = 'dash-l';
      label.textContent = html.getAttribute('data-team-word') || 'Team';
      a.appendChild(label);
      li.appendChild(a);
      account.parentNode.parentNode.insertBefore(li, account.parentNode);
    });
  }

  function setsCompanySettings() {
    return html.getAttribute('data-role') !== 'inspector';
  }

  function mark(m) {
    html.setAttribute('data-role', m.role);
    html.setAttribute('data-money', m.money ? '1' : '0');
    html.setAttribute('data-team', m.team ? '1' : '0');
    if (!reaches(m, path())) { root.location.replace('/today'); return; }
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', function () { teamLink(m); });
    else teamLink(m);
    if (typeof root.CustomEvent === 'function') root.document.dispatchEvent(new root.CustomEvent('inspyx:role', { detail: m }));
  }

  /* The membership kept with the sign-in (auth.js keeps it as the person signs in), as this file shows it. */
  function shown(m) {
    if (!m || ['owner', 'inspector', 'office'].indexOf(m.role) < 0) return null;
    return { role: m.role, money: m.role === 'owner' || m.money === true, team: (m.members > 1) || m.role !== 'owner' };
  }

  var AGE = 10 * 60 * 1000;   // a membership older than this is read again: an owner may have changed it
  var s = root.InspyxAuth.stored();
  var now = s && shown(s.member);
  if (now) mark(now);
  // Read again only for a sign-in that knows its company (every sign-in since companies): one kept before has
  // nothing to show by, and is shown as its owner alone, as before teams.
  if (s && s.org !== undefined && (!now || !(s.member.at > Date.now() - AGE))) {
    root.InspyxAuth.ask('org', {}, 8000).then(function (r) {
      if (!r || r.status !== 200) return;
      var m = root.InspyxAuth.member(r.json);
      if (!m) return;
      root.InspyxAuth.keepMember(m);
      mark(shown(m));
    }, function () { /* no answer: the page stays as it is */ });
  }

  // Another tab signed in or was told anew: show what it kept.
  root.addEventListener('storage', function (e) {
    if (e.key !== 'inspyx.signin') return;
    var again = root.InspyxAuth.stored();
    var m = again && shown(again.member);
    if (m) mark(m);
  });

  root.InspyxRole = { reaches: reaches, shown: shown, setsCompanySettings: setsCompanySettings };
})(window);

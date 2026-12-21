/* Sign-in for the Inspyx website. The same accounts as the app, and the same calls its sign-in makes
   (lib/src/auth/auth_client.dart in the app's repo): sign in with email and password, renew a sign-in,
   sign out. One call differs on purpose: signing out here ends this browser's sign-in only (see signOut).
   It also asks Inspyx's own server functions as the signed-in inspector (see ask), so that no page's script
   ever holds a token.
   Nothing of a sign-in is ever written to a log, an address or an error: no password, no token.
   This file says no words. The pages hold every sentence. */
(function (root) {
  'use strict';
  var SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
  var BASE = SERVER + '/auth/v1';
  var FUNCTIONS = SERVER + '/functions/v1/';
  // The project's public key, the one the waitlist form already uses (assets/home.js). It grants nothing
  // by itself: every table sits behind row-level security, and new accounts are made by invitation only.
  var KEY = 'sb_publishable_iFfCyDj7e5cnTsWC7aDO8Q_BD5bG_io';
  var STORE = 'inspyx.signin';
  // The inspections this browser keeps between visits (assets/insp-cache.js): deleted whenever no one is signed in.
  var KEPT = 'inspyx-inspections';
  var GOING = 'inspyx.signin.google';   // kept for this tab only, while the browser is away at Google
  var DEADLINE = 30000;   // the longest one call may take, as in the app
  var EARLY = 60000;      // a sign-in with less than a minute left is renewed before it is used

  /* Why a call did not give a sign-in.
     rejected:  the email or password was not accepted (the server never says which, and neither do we)
     network:   the server said nothing (no connection, or no answer within the deadline)
     server:    the server refused or failed
     malformed: its answer cannot make a whole sign-in
     storage:   this browser would not keep the sign-in
     and, back from Google only:
     noaccount: no Inspyx account uses that Google address (accounts are made by invitation; Google makes none)
     cancelled: the person turned back at Google's page
     google:    anything else that went wrong on the way there or back */
  function Refusal(kind, status) { this.kind = kind; this.status = status || 0; }

  function send(method, url, token, body, deadline) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, deadline || DEADLINE);
    var headers = { apikey: KEY };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    var silent = function () { clearTimeout(timer); throw new Refusal('network'); };
    return root.fetch(url, {
      method: method, headers: headers, body: body ? JSON.stringify(body) : undefined,
      signal: ctl ? ctl.signal : undefined, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'
    }).then(function (res) {
      return res.text().then(function (text) {
        clearTimeout(timer);
        var json = null;
        try { json = JSON.parse(text); } catch (e) { json = null; }
        return { status: res.status, json: json };
      }, silent);
    }, silent);
  }

  /* A whole sign-in or none: both tokens, when it ends, and whose it is. */
  function whole(json) {
    var u = json && json.user;
    var ends = !json ? 0 : typeof json.expires_in === 'number' ? Date.now() + json.expires_in * 1000 : typeof json.expires_at === 'number' ? json.expires_at * 1000 : 0;
    var text = function (v) { return typeof v === 'string' && v.length > 0; };
    if (!json || !text(json.access_token) || !text(json.refresh_token) || !u || !text(u.id) || !text(u.email) || !ends) throw new Refusal('malformed');
    return { access: json.access_token, renew: json.refresh_token, ends: ends, id: u.id, email: u.email };
  }

  function stored() {
    try {
      var s = JSON.parse(root.localStorage.getItem(STORE));
      return s && typeof s.access === 'string' && typeof s.renew === 'string' && typeof s.ends === 'number' && typeof s.id === 'string' && typeof s.email === 'string' &&
        (s.org === undefined || ORG.test(String(s.org))) ? s : null;
    } catch (e) { return null; }
  }
  /* The company a fresh sign-in belongs to, asked once of the server's org function as the person signs in,
     before anything is kept (docs/org-tenant.md in the app's repository, phase 3): everything a page writes is the
     company's. No answer leaves none, and the company is then the account's own, whose id is the account's. A
     sign-in never fails for it. A renewal keeps the company it had; a sign-in kept before companies has none. */
  var ORG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  function withCompany(s) {
    return send('POST', FUNCTIONS + 'org', s.access, {}, 8000).then(function (r) {
      if (r.status === 200 && r.json && ORG.test(String(r.json.org))) {
        s.org = r.json.org;
        var m = member(r.json);
        if (m) s.member = m;
      }
      return s;
    }, function () { return s; });
  }
  /* What the person is in the company, from the same answer: role, money and the company's size, with when it was
     read (assets/role.js shows the dashboard by it, and reads it again now and then). Null when the answer has no
     role the server would send. */
  function member(j) {
    if (!j || ['owner', 'inspector', 'office'].indexOf(j.role) < 0) return null;
    var owner = j.role === 'owner';
    return {
      role: j.role,
      money: owner || j.can_see_money === true,
      members: typeof j.members === 'number' && j.members > 0 ? Math.floor(j.members) : (owner ? 1 : 2),
      at: Date.now()
    };
  }
  /* Keeps [m] as the signed-in person's membership, read again since they signed in (assets/role.js). */
  function keepMember(m) {
    var s = stored();
    if (!s || !m) return false;
    s.member = m;
    return keep(s);
  }
  function keep(s) {
    var prev = stored();
    try { root.localStorage.setItem(STORE, JSON.stringify(s)); if (stored() === null) return false; } catch (e) { return false; }
    if (!prev || prev.id !== s.id) hold(false);
    if (prev && prev.id !== s.id) planWant(null);
    else if (!prev) {
      var tabEntry = readSessionWant();
      if (!tabEntry || tabEntry.id !== s.id) {
        try { root.sessionStorage.removeItem(PLAN_WANT); } catch (e) { /* no storage */ }
      }
      try {
        var kept = JSON.parse(root.localStorage.getItem(PLAN_WANT));
        if (kept && kept.id !== s.id) root.localStorage.removeItem(PLAN_WANT);
      } catch (e) { /* no storage */ }
    }
    return true;
  }
  function forgetKept() { try { if (root.indexedDB) root.indexedDB.deleteDatabase(KEPT); } catch (e) { /* nothing was kept */ } }
  function forget() {
    try { root.localStorage.removeItem(STORE); } catch (e) { /* nothing was kept */ }
    // The payment hold belongs to the session that saw it: the next person to sign in this tab starts without it.
    try { root.sessionStorage.removeItem('inspyx.on-hold'); } catch (e) { /* no storage */ }
    planWant(null);
    forgetKept();
  }

  function signIn(email, password) {
    return send('POST', BASE + '/token?grant_type=password', null, { email: email, password: password }).then(function (r) {
      if (r.status === 400 || r.status === 401) throw new Refusal('rejected', r.status);
      if (r.status !== 200) throw new Refusal('server', r.status);
      return withCompany(whole(r.json)).then(function (s) {
        if (!keep(s)) { send('POST', BASE + '/logout?scope=local', s.access).then(function () {}, function () {}); throw new Refusal('storage'); }
        return s;
      });
    });
  }

  /* Signing in with Google. The browser goes to the account server,
     which sends it on to Google and takes it back, and returns it to /signin with a code good once. The code is
     worth nothing alone: it is exchanged together with a verifier this tab made before leaving and never sent
     anywhere until then (PKCE). So a code read off an address bar, a history or a log signs nobody in.
     Google can only sign in someone who already has an Inspyx account with that address: the server makes no
     new accounts. */
  function b64url(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return root.btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function googleStart(back) {
    var page = back === '/signup' ? '/signup' : '/signin';
    var c = root.crypto;
    if (!c || !c.subtle || !c.getRandomValues || typeof TextEncoder !== 'function') return Promise.reject(new Refusal('google'));
    var raw = new Uint8Array(48);
    c.getRandomValues(raw);
    var verifier = b64url(raw);
    return c.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function (hash) {
      // The verifier has to outlast the trip to Google and back, so it is kept, in the narrowest place a browser
      // has: this tab's own storage, gone when the tab closes, read once on the way back and removed then. It is
      // not a password and not a token: without the code Google's return brings, it signs nobody in, and that code
      // is good once and for minutes. (GitHub's code scanning flags this line as "clear text storage of sensitive
      // information"; it was reviewed and left as it is, for these reasons.)
      try { root.sessionStorage.setItem(GOING, verifier); } catch (e) { throw new Refusal('storage'); }
      if (root.sessionStorage.getItem(GOING) !== verifier) throw new Refusal('storage');
      root.location.assign(BASE + '/authorize?provider=google&redirect_to=' + encodeURIComponent(root.location.origin + page) +
        '&code_challenge=' + b64url(new Uint8Array(hash)) + '&code_challenge_method=s256');
    }, function () { throw new Refusal('google'); });
  }
  /* Back on the sign-in page: null when the browser did not come from Google, the sign-in when it did and the
     server gave one. Whatever came back is taken out of the address at once, before anything else happens. */
  function googleBack() {
    var q, h;
    try { q = new URLSearchParams(root.location.search); h = new URLSearchParams(root.location.hash.replace(/^#/, '')); } catch (e) { return Promise.resolve(null); }
    var code = q.get('code');
    var error = q.get('error') || h.get('error'), errorCode = q.get('error_code') || h.get('error_code');
    if (!code && !error && !errorCode) return Promise.resolve(null);
    var verifier = null;
    try { verifier = root.sessionStorage.getItem(GOING); root.sessionStorage.removeItem(GOING); } catch (e) { verifier = null; }
    try { root.history.replaceState(null, '', root.location.pathname); } catch (e) { /* the address stays; the code is still good only once */ }
    if (error || errorCode) {
      return Promise.reject(new Refusal(errorCode === 'signup_disabled' ? 'noaccount' : error === 'access_denied' && (!errorCode || errorCode === 'access_denied') ? 'cancelled' : 'google'));
    }
    if (!verifier || !/^[A-Za-z0-9._~-]{1,512}$/.test(code)) return Promise.reject(new Refusal('google'));
    return send('POST', BASE + '/token?grant_type=pkce', null, { auth_code: code, code_verifier: verifier }).then(function (r) {
      if (r.status === 400 || r.status === 401 || r.status === 403 || r.status === 404) throw new Refusal('google', r.status);
      if (r.status !== 200) throw new Refusal('server', r.status);
      return withCompany(whole(r.json)).then(function (s) {
        if (!keep(s)) { send('POST', BASE + '/logout?scope=local', s.access).then(function () {}, function () {}); throw new Refusal('storage'); }
        return s;
      });
    });
  }

  function renew(s) {
    return send('POST', BASE + '/token?grant_type=refresh_token', null, { refresh_token: s.renew }).then(function (r) {
      if (r.status === 400 || r.status === 401) { forget(); throw new Refusal('rejected', r.status); }
      if (r.status !== 200) throw new Refusal('server', r.status);
      var next = whole(r.json);
      if (s.org !== undefined) next.org = s.org;
      if (s.member !== undefined) next.member = s.member;
      if (!keep(next)) throw new Refusal('storage');
      return next;
    });
  }

  /* The sign-in to use right now, renewed first if it is about to end; null when nobody is signed in.
     The server gives each renewal token one use, so two tabs must not renew at once: where the browser has
     locks, one tab renews and the others read what it kept. A renewal the server rejects signs the browser out.
     A renewal that could not reach the server throws, and the stored sign-in stays.
     With `anew`, the sign-in is renewed whatever time it has left, unless another tab has renewed it since
     this one looked: that is how the browser finds out that a sign-in which still looks good was ended
     somewhere else (see ask). */
  var renewing = null;
  function current(anew) {
    var s = stored();
    if (!s) return Promise.resolve(null);
    if (!anew && s.ends - Date.now() > EARLY) return Promise.resolve(s);
    if (renewing) return renewing;
    var job = function () {
      var again = stored();
      if (!again) return null;
      var good = again.ends - Date.now() > EARLY;
      return good && !(anew && again.access === s.access) ? again : renew(again);
    };
    var locks = root.navigator && root.navigator.locks;
    renewing = (locks && locks.request ? locks.request('inspyx.signin.renew', job) : Promise.resolve().then(job)).then(
      function (v) { renewing = null; return v; },
      function (e) { renewing = null; if (e && e.kind === 'rejected') return null; throw e; });
    return renewing;
  }

  /* Signing out forgets the sign-in here first, then tells the server. As in the app, a server that cannot be
     reached never keeps the browser signed in.
     It ends THIS browser's sign-in only (scope=local). Left unsaid, the server ends every sign-in the person has.
     An inspector who signed out of the website on an office computer would then, within the hour, find the app
     on their phone asking them to sign in again: the app keeps the inspection going on the phone, but stops
     everything that needs the server until they do (lib/src/auth/session_manager.dart, reauthRequired). */
  function signOut() {
    var s = stored();
    forget();
    if (!s) return Promise.resolve();
    return send('POST', BASE + '/logout?scope=local', s.access).then(function () {}, function () {});
  }

  /* One request to one of Inspyx's own server functions, as the signed-in inspector: the function's name and
     what to send. It answers { status, json }, or null when nobody is signed in. The token stays in this file:
     a page's script says what it wants, and never holds what would let it be asked for by someone else.
     A function that refuses the sign-in (401) may be right: the app's own "Sign out" ends every sign-in the
     person has, this browser's too, and until its hour is up a sign-in ended that way still looks good from
     here. So the sign-in server is asked: renewed, the request goes once more with the new sign-in; rejected,
     the browser is signed out and this answers null. A sign-in server that cannot be reached throws, and the
     sign-in stays. */
  function askAt(name, sub, body, deadline) {
    if (!/^[a-z][a-z-]*$/.test(name)) return Promise.reject(new Refusal('malformed'));
    var once = function (s) { return send('POST', FUNCTIONS + name + sub, s.access, body, deadline).then(function (r) { return onHold(name, r); }); };
    return current().then(function (s) {
      if (!s) return null;
      return once(s).then(function (r) {
        if (r.status !== 401) return r;
        return current(true).then(function (fresh) { return fresh ? once(fresh) : null; });
      });
    });
  }
  function ask(name, body, deadline) { return askAt(name, '', body, deadline); }
  /* The payment lock: a company whose plan payment failed is answered 423 account_locked by every function but
     billing's. The plan page says why and how to fix it, so every other page goes there. This tab remembers it (role.js
     then lets a member without money's pages onto the plan page, which says to ask the owner) until billing says the
     plan is no longer locked. A company with no plan yet is answered the same way (using Gablewalk needs one, 2026-12-17),
     and making an account or joining a company comes before any plan: those two pages are never left for it. */
  var BEFORE_PLAN = /^\/(plan|signup|join)(\.html)?$/;
  var HOLD = 'inspyx.on-hold';
  var PLAN_WANT = 'inspyx.plan.want';
  function validWant(v) { return v === 'plan' || v === 'both' || v === 'mia' || v === 'ownai' ? v : null; }
  function readSessionWant() {
    try {
      var raw = root.sessionStorage.getItem(PLAN_WANT);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      var w = parsed && validWant(parsed.want);
      var id = parsed && typeof parsed.id === 'string' && parsed.id ? parsed.id : null;
      if (!w || !id) return null;
      return { id: id, want: w };
    } catch (e) { return null; }
  }
  function planWant(v) {
    var s = stored();
    var uid = s && s.id ? s.id : null;
    if (arguments.length > 0) {
      var ok = validWant(v);
      if (!ok) {
        try { root.sessionStorage.removeItem(PLAN_WANT); } catch (e) { /* no storage */ }
        try { root.localStorage.removeItem(PLAN_WANT); } catch (e) { /* no storage */ }
        return null;
      }
      if (!uid) {
        try { root.sessionStorage.removeItem(PLAN_WANT); } catch (e) { /* no storage */ }
        return null;
      }
      var payload = JSON.stringify({ id: uid, want: ok });
      try { root.sessionStorage.setItem(PLAN_WANT, payload); } catch (e) { /* no storage */ }
      try { root.localStorage.setItem(PLAN_WANT, payload); } catch (e) { /* no storage */ }
      return ok;
    }
    if (!uid) {
      try { root.sessionStorage.removeItem(PLAN_WANT); } catch (e) { /* no storage */ }
      return null;
    }
    var cur = readSessionWant();
    if (cur && cur.id === uid) return cur.want;
    try { root.sessionStorage.removeItem(PLAN_WANT); } catch (e) { /* no storage */ }
    try {
      var kept = JSON.parse(root.localStorage.getItem(PLAN_WANT));
      if (kept && kept.id === uid) return validWant(kept.want);
    } catch (e) { /* no storage */ }
    return null;
  }
  function hold(on) {
    try { if (on) root.sessionStorage.setItem(HOLD, '1'); else root.sessionStorage.removeItem(HOLD); } catch (e) { /* no storage: query fallback below */ }
  }
  function onHoldNow() {
    try { if (root.sessionStorage.getItem(HOLD) === '1') return true; } catch (e) { /* no storage */ }
    try { return new URLSearchParams(root.location.search).get('hold') === '1'; } catch (e) { return false; }
  }
  function onHold(name, r) {
    if (name === 'billing' && r && r.status === 200 && r.json && typeof r.json.status === 'string') {
      hold(r.json.locked === true);
      if (r.json.locked !== true) {
        try {
          var q = new URLSearchParams(root.location.search);
          if (q.has('hold')) {
            q.delete('hold');
            var s = q.toString();
            root.history.replaceState(null, '', root.location.pathname + (s ? '?' + s : '') + root.location.hash);
          }
        } catch (e) { /* none */ }
      }
    }
    if (r && r.status === 423 && r.json && r.json.error === 'account_locked') {
      hold(true);
      if (!BEFORE_PLAN.test(root.location.pathname)) {
        var storedHold = false;
        try { storedHold = root.sessionStorage.getItem(HOLD) === '1'; } catch (e) { storedHold = false; }
        root.location.assign(storedHold ? '/plan' : '/plan?hold=1');
      }
    }
    return r;
  }

  /* Joining a company (team.html's invitation, inspyx.com/join#<key>). The key comes in the address, and is kept
     for this tab only while the person signs in or makes their account, so the sign-in brings them back to join
     (landing). The invitation is read before anyone is signed in: it says only the company, the role and the
     address it was sent to. Joining is the signed-in person's own: the server checks the address is theirs.
     Once joined, the company the sign-in belongs to is read again, since it is a new one. */
  var JOIN = 'inspyx.join';
  var JOIN_KEY = /^[A-Za-z0-9_-]{22}$/;
  /* Kept for this tab, and for a day in this browser too: an email sign-up's link opens a new tab, which has to find
     the invitation it was made for. */
  var JOIN_DAY = 24 * 60 * 60 * 1000;
  function joinKeep(key) {
    var dated = JSON.stringify({ key: key, at: Date.now() });
    try { if (JOIN_KEY.test(key)) root.sessionStorage.setItem(JOIN, dated); else root.sessionStorage.removeItem(JOIN); } catch (e) { /* none */ }
    try { if (JOIN_KEY.test(key)) root.localStorage.setItem(JOIN, dated); else root.localStorage.removeItem(JOIN); } catch (e) { /* none */ }
  }
  /* A day old, in this tab as in the browser, and an invitation is no longer where a sign-in goes: a tab left open
     would otherwise send every later sign-in to a link long run out. */
  function joinFresh(text) {
    try {
      var kept = JSON.parse(text || 'null');
      if (kept && typeof kept.key === 'string' && JOIN_KEY.test(kept.key) && typeof kept.at === 'number' && Date.now() - kept.at < JOIN_DAY) return kept.key;
    } catch (e) { /* none */ }
    return null;
  }
  function joinKept() {
    var k = null;
    try { k = joinFresh(root.sessionStorage.getItem(JOIN)); } catch (e) { /* none */ }
    if (k) return k;
    try { k = joinFresh(root.localStorage.getItem(JOIN)); } catch (e) { /* none */ }
    return k;
  }
  /* An AI app asking to connect (docs/ai-connect.md in the app's repo). Supabase Auth sends the browser to
     /oauth/consent?authorization_id=<id>; with no one signed in, that page keeps the id for this tab while the person
     signs in, and the sign-in brings them back to it (landing). Kept 15 minutes: the request runs out about then. */
  var CONSENT = 'inspyx.consent';
  var CONSENT_ID = /^[A-Za-z0-9._~-]{8,200}$/;
  var CONSENT_FOR = 15 * 60 * 1000;
  function consentKeep(id) {
    try {
      if (typeof id === 'string' && CONSENT_ID.test(id)) root.sessionStorage.setItem(CONSENT, JSON.stringify({ id: id, at: Date.now() }));
      else root.sessionStorage.removeItem(CONSENT);
    } catch (e) { /* none */ }
  }
  function consentKept() {
    try {
      var kept = JSON.parse(root.sessionStorage.getItem(CONSENT) || 'null');
      if (kept && typeof kept.id === 'string' && CONSENT_ID.test(kept.id) && typeof kept.at === 'number' && Date.now() - kept.at < CONSENT_FOR) return kept.id;
    } catch (e) { /* none */ }
    return null;
  }
  /* Where a fresh sign-in goes: back to an AI app's request, when one is waiting; back to joining, when that is what it was for; to /plan when a purchase CTA brought them here; else What needs you. */
  function landing() {
    var c = consentKept();
    if (c) return '/oauth/consent?authorization_id=' + encodeURIComponent(c);
    var k = joinKept();
    if (k) return '/join#' + k;
    var w = planWant();
    if (w) return w === 'both' || w === 'mia' || w === 'ownai' ? '/plan?want=' + w : '/plan';
    return '/today';
  }
  function invitation(key) {
    if (!JOIN_KEY.test(key)) return Promise.reject(new Refusal('malformed'));
    return send('POST', FUNCTIONS + 'team', null, { action: 'invitation', key: key }, 15000);
  }
  function join(key) {
    if (!JOIN_KEY.test(key)) return Promise.reject(new Refusal('malformed'));
    return ask('team', { action: 'accept', key: key }, 15000).then(function (r) {
      if (!r || r.status !== 200 || !r.json || r.json.state !== 'joined') return r;
      joinKeep('');
      return current().then(function (s) {
        if (!s) return r;
        delete s.org;
        delete s.member;
        return withCompany(s).then(function (again) {
          // The company not read just now (offline, a timeout): the accept's own answer says the company and the
          // role, kept without money and as long out of date, so the next page reads it again rather than taking
          // the person for a one-person company of their own.
          if (again.org === undefined && ORG.test(String(r.json.org))) {
            var m = member({ role: r.json.role, can_see_money: false, members: 2 });
            if (m) { again.org = r.json.org; m.at = 0; again.member = m; }
          }
          keep(again);
          return r;
        });
      }, function () { return r; });
    });
  }

  /* A picture's file: the inspector's photo, logo or signature in the
     private store business-media, added (never over another: a file is named by its content and never changes) or
     read, as the signed-in inspector. Only that store, and only a name of its own shape in the signed-in
     inspector's company's folder: <its id>/<headshot|logo|signature>/<sha256>.<jpg|png> (the server's policies hold
     the same). It answers { status, inner, blob } (blob when read and found; inner, the status Storage put inside its answer),
     or null when nobody is signed in. The token
     stays in this file, as in ask; a refused sign-in (401) is renewed once, as in ask. */
  var PICTURES = SERVER + '/storage/v1/object/';
  var PICTURE = /^[0-9a-f-]{36}\/(headshot|logo|signature)\/[0-9a-f]{64}\.(jpg|png)$/;
  function sendPicture(method, url, token, blob, deadline) {
    // The file's bytes go as bytes (an ArrayBuffer), with its type said in the header.
    return (blob ? blob.arrayBuffer() : Promise.resolve(undefined)).then(function (bytes) {
      return sendPictureBytes(method, url, token, bytes, blob ? blob.type : null, deadline);
    }, function () { throw new Refusal('malformed'); });
  }
  function sendPictureBytes(method, url, token, bytes, type, deadline) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, deadline || DEADLINE);
    var headers = { apikey: KEY, Authorization: 'Bearer ' + token };
    if (bytes) { headers['Content-Type'] = type; headers['x-upsert'] = 'false'; }
    var silent = function () { clearTimeout(timer); throw new Refusal('network'); };
    return root.fetch(url, {
      method: method, headers: headers, body: bytes,
      signal: ctl ? ctl.signal : undefined, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'
    }).then(function (res) {
      // A found file comes back as itself; any other answer as its status, and the status Storage may put inside
      // its JSON (a file there already can come as 400 holding "409").
      if (res.status === 200 && method === 'GET') {
        return res.blob().then(function (b) { clearTimeout(timer); return { status: 200, inner: null, blob: b }; }, silent);
      }
      return res.text().then(function (text) {
        clearTimeout(timer);
        var inner = null;
        try { var j = JSON.parse(text); inner = j && j.statusCode != null ? String(j.statusCode) : null; } catch (e) { inner = null; }
        return { status: res.status, inner: inner, blob: null };
      }, silent);
    }, silent);
  }
  function picture(action, name, blob, deadline) {
    if (!PICTURE.test(String(name)) || (action !== 'add' && action !== 'read')) return Promise.reject(new Refusal('malformed'));
    if (action === 'add' && (!blob || (blob.type !== 'image/jpeg' && blob.type !== 'image/png'))) return Promise.reject(new Refusal('malformed'));
    var once = function (s) {
      if (name.split('/')[0] !== (s.org || s.id)) return Promise.reject(new Refusal('malformed'));
      return action === 'add'
        ? sendPicture('POST', PICTURES + 'business-media/' + name, s.access, blob, deadline)
        : sendPicture('GET', PICTURES + 'authenticated/business-media/' + name, s.access, null, deadline);
    };
    return current().then(function (s) {
      if (!s) return null;
      return once(s).then(function (r) {
        if (r.status !== 401) return r;
        return current(true).then(function (fresh) { return fresh ? once(fresh) : null; });
      });
    });
  }

  /* A template's file: one converted template's version file (its manifest
     JSON) in the private store business-templates, added (never over another: a file is named by its content), as the
     signed-in inspector's company: <its id>/<template id>/<sha256>.json (the app's templateFileName and the server's
     template_rules.ts hold the same name; the store's policies, the same folder). It answers { status, inner } as
     picture does, or null when nobody is signed in. The token stays in this file, as in ask; a refused sign-in (401)
     is renewed once. */
  var TEMPLATE_FILE = /^[0-9a-f-]{36}\/inspector\.[a-z0-9]+(-[a-z0-9]+)*\/[0-9a-f]{64}\.json$/;
  function templateFile(name, bytes, deadline) {
    if (!TEMPLATE_FILE.test(String(name)) || !(bytes instanceof Uint8Array) || !bytes.length) return Promise.reject(new Refusal('malformed'));
    var once = function (s) {
      if (name.split('/')[0] !== (s.org || s.id)) return Promise.reject(new Refusal('malformed'));
      return sendPictureBytes('POST', PICTURES + 'business-templates/' + name, s.access, bytes, 'application/json', deadline);
    };
    return current().then(function (s) {
      if (!s) return null;
      return once(s).then(function (r) {
        if (r.status !== 401) return r;
        return current(true).then(function (fresh) { return fresh ? once(fresh) : null; });
      });
    });
  }

  /* Reading a template's file back (for Save to template): the same store and the
     same name rule as templateFile, read as the signed-in inspector from their company's folder only. It answers
     { status, inner, blob } as picture does (blob when found), or null when nobody is signed in. */
  function templateRead(name, deadline) {
    if (!TEMPLATE_FILE.test(String(name))) return Promise.reject(new Refusal('malformed'));
    var once = function (s) {
      if (name.split('/')[0] !== (s.org || s.id)) return Promise.reject(new Refusal('malformed'));
      return sendPictureBytes('GET', PICTURES + 'authenticated/business-templates/' + name, s.access, null, null, deadline);
    };
    return current().then(function (s) {
      if (!s) return null;
      return once(s).then(function (r) {
        if (r.status !== 401) return r;
        return current(true).then(function (fresh) { return fresh ? once(fresh) : null; });
      });
    });
  }

  /* Converting a template over the Spex server (T4): the converter (assets/convert/inspyx_convert.js, the app's own
     converter compiled for the web) is handed the sign-in here, so the page's script never holds it. It answers the
     converter's own answer (parsed), or null when nobody is signed in. */
  function convertTemplate(fileName, bytes, url, onProgress) {
    var conv = root.inspyxConvert;
    if (!conv || typeof conv.convert !== 'function' || !(bytes instanceof Uint8Array)) return Promise.reject(new Refusal('malformed'));
    return current().then(function (s) {
      if (!s) return null;
      return conv.convert(fileName, bytes, { accessToken: s.access, url: url, onProgress: onProgress }).then(function (text) {
        return JSON.parse(text);
      });
    });
  }

  /* Edit with AI (the relay's contract is EDIT_WITH_AI.md v1): one
     finding's details sent to Spex on the Spex Chat connection, signed in inside this file as ask is (the page never
     holds the token). [request]: { action, title, text, item?, stop? }; with no action, only asks whether Edit with
     AI is open to this inspector (a hello alone is never billed). Answers:
       { admitted: true }                   (no action) the relay says "edit": true;
       { unavailable: true }                no sign-in, a denial, or a relay without "edit";
       { text: "..." }                      Spex's version of the details;
       { error: "<sentence>", code: "..." } a refusal, to show as given.
     It rejects when the relay can't be reached or doesn't answer in time. One socket per call, closed after. */
  var EDIT_WAIT = 90000;
  function editFinding(request, url) {
    if (typeof root.WebSocket !== 'function' || !/^wss:\/\//.test(String(url || ''))) return Promise.resolve({ unavailable: true });
    return current().then(function (s) {
      if (!s) return { unavailable: true };
      return new Promise(function (resolve, reject) {
        var ws, done = false, id = 'e' + Date.now().toString(36);
        var timer = setTimeout(function () { finish(null, new Error('timeout')); }, EDIT_WAIT);
        function finish(answer, err) {
          if (done) return; done = true; clearTimeout(timer);
          try { ws.onclose = ws.onerror = ws.onmessage = null; ws.close(); } catch (e) { /* already gone */ }
          if (err) reject(err); else resolve(answer);
        }
        try { ws = new root.WebSocket(url); } catch (e) { clearTimeout(timer); reject(e); return; }
        var say = function (m) { try { ws.send(JSON.stringify(m)); } catch (e) { finish(null, e); } };
        ws.onopen = function () { say({ hello: { access_token: s.access, client: 'inspyx-web', mode: 'chat' } }); };
        ws.onmessage = function (ev) {
          var m = null;
          try { m = JSON.parse(ev.data); } catch (e) { return; }
          var r = m && m.relay;
          if (!r || typeof r !== 'object') return;
          if (r.status === 'denied') return finish({ unavailable: true });
          if (r.status === 'admitted') {
            if (r.edit !== true) return finish({ unavailable: true });
            if (!request || !request.action) return finish({ admitted: true });
            return say({ chat: { id: id, edit: request } });
          }
          if (r.status === 'chat' && r.id === id) {
            var res = r.result || {};
            if (res.edit && typeof res.edit.text === 'string') return finish({ text: res.edit.text });
            if (typeof res.error === 'string') return finish({ error: res.error, code: typeof res.code === 'string' ? res.code : '' });
            return finish(null, new Error('answer'));
          }
        };
        ws.onerror = function () { finish(null, new Error('unreachable')); };
        ws.onclose = function () { finish(null, new Error('closed')); };
      });
    });
  }

  /* Hearing "something changed" (inspection sync): the server's pings for the signed-in inspector's
     company's inspections, on its private Realtime topic insp:<its id>. The sign-in goes to the server inside this
     file, as in ask: the page gives a function to call on each ping, and gets back a way to stop. Only the
     signed-in inspector's company's topic can be asked for (the server holds the same rule). It joins again after any
     drop, waiting a little longer each time, and with a renewed sign-in before the old one ends. A ping is only
     a nudge: the page then asks the inspection-sync function for what changed. */
  var REALTIME = SERVER.replace(/^https:/, 'wss:') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(KEY) + '&vsn=1.0.0';
  function listen(onPing) {
    var me = who();
    if (!me || typeof onPing !== 'function' || typeof root.WebSocket !== 'function') return null;
    var topic = 'realtime:insp:' + me.owner;
    var socket = null, beat = null, renewal = null, retry = null, stopped = false, failures = 0, ref = 0;
    var tell = function (what) { try { onPing(what); } catch (e) { /* a page's mistake never stops the listening */ } };
    function close() {
      clearInterval(beat); clearTimeout(renewal); beat = renewal = null;
      var s = socket; socket = null;
      if (s) { try { s.onclose = s.onerror = s.onmessage = null; s.close(); } catch (e) { /* already gone */ } }
    }
    function dropped() {
      close();
      if (stopped) return;
      failures = Math.min(failures + 1, 6);
      clearTimeout(retry);
      retry = setTimeout(open, 1000 * Math.pow(2, failures));   // 2 s, 4 s ... about 2 minutes
    }
    function open() {
      if (stopped) return;
      current().then(function (s) {
        if (stopped) return;
        // Signed out, or someone else signed in: nothing of the inspections kept here stays.
        if (!s || s.id !== me.id) { stopped = true; forgetKept(); tell({ signedOut: true }); return; }
        var ws;
        try { ws = new root.WebSocket(REALTIME); } catch (e) { dropped(); return; }
        socket = ws;
        var joinRef = String(++ref);
        var say = function (m) { try { ws.send(JSON.stringify(m)); } catch (e) { /* the drop handler follows */ } };
        ws.onopen = function () {
          say({ topic: topic, event: 'phx_join', ref: joinRef, join_ref: joinRef, payload: {
            config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [], private: true },
            access_token: s.access } });
          beat = setInterval(function () { say({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++ref) }); }, 25000);
          var left = s.ends - Date.now() - EARLY;
          renewal = setTimeout(function () { close(); open(); }, Math.max(left, 30000));
        };
        ws.onmessage = function (ev) {
          var m = null;
          try { m = JSON.parse(ev.data); } catch (e) { return; }
          if (!m || m.topic !== topic) return;
          if (m.event === 'phx_reply' && m.ref === joinRef) {
            if (m.payload && m.payload.status === 'ok') { failures = 0; tell({ joined: true }); return; }
            // Refused for the sign-in (ended somewhere else, say): the sign-in server is asked, as ask does; a
            // rejected sign-in signs this browser out, and the next try finds nobody and stops.
            var why = String((m.payload && m.payload.response && (m.payload.response.reason || m.payload.response.message)) || '');
            if (/auth|token|jwt|expired/i.test(why)) { close(); current(true).then(dropped, dropped); } else dropped();
            return;
          }
          if (m.event === 'broadcast' && m.payload && m.payload.event === 'changed') { tell(m.payload.payload || {}); return; }
          if (m.event === 'phx_error' || m.event === 'phx_close') dropped();
        };
        ws.onerror = dropped;
        ws.onclose = dropped;
      }, dropped);
    }
    open();
    return { stop: function () { stopped = true; clearTimeout(retry); close(); } };
  }

  /* Who is signed in: their address, their id, and whose data they work on (owner: their company, else their own
     account), and nothing that could sign anyone in. What a page needs to name its reader and the owner of every
     row and file it writes; a page that only shows things takes this, never the sign-in itself. */
  function who() {
    var s = stored();
    return s ? { id: s.id, email: s.email, owner: s.org || s.id } : null;
  }

  /* A forgotten password. Two halves, on two visits.
     requestReset asks the account server to email a reset link to an address. The answer never says whether an
     account uses that address: the server answers the same either way, and so does the page.
     The link comes back to /reset with a one-time sign-in in the address's fragment (the part after #, which no
     server ever receives). resetBack takes it out of the address at once and holds it here, in this file only,
     never in storage: closing or reloading the page drops it, and the person asks for a new link.
     setNewPassword uses it once to set the new password, then ends that one-time sign-in. The person then signs in
     on /signin with the new password, so a reset link never leaves anyone signed in on a borrowed computer.
     More kinds of trouble, here only:
     busy:    too many reset emails asked for at once (the server limits them); try again later
     expired: the link was used already, or is too old, or this page lost it (reloaded)
     weak:    the server would not take that password (too short, or the same as before) */
  var recovery = null;
  function requestReset(email) {
    var back = root.location.origin + '/reset';
    return send('POST', BASE + '/recover?redirect_to=' + encodeURIComponent(back), null, { email: email }).then(function (r) {
      if (r.status === 429) throw new Refusal('busy', r.status);
      if (r.status !== 200) throw new Refusal('server', r.status);
    });
  }
  /* 'ready' when a reset link brought a one-time sign-in, 'expired' when it brought an error instead, null when
     the page was opened without one. */
  function resetBack() {
    var h;
    try { h = new URLSearchParams(root.location.hash.replace(/^#/, '')); } catch (e) { return null; }
    var token = h.get('access_token'), type = h.get('type'), error = h.get('error') || h.get('error_code');
    if (!token && !error) return null;
    try { root.history.replaceState(null, '', root.location.pathname); } catch (e) { /* the fragment stays; it is good once */ }
    if (error || type !== 'recovery' || !/^[A-Za-z0-9._-]{20,4096}$/.test(token || '')) { recovery = null; return 'expired'; }
    recovery = token;
    return 'ready';
  }
  function setNewPassword(password) {
    var token = recovery;
    if (!token) return Promise.reject(new Refusal('expired'));
    return send('PUT', BASE + '/user', token, { password: password }).then(function (r) {
      if (r.status === 401 || r.status === 403) { recovery = null; throw new Refusal('expired', r.status); }
      if (r.status === 422) throw new Refusal('weak', r.status);
      if (r.status !== 200) throw new Refusal('server', r.status);
      recovery = null;
      send('POST', BASE + '/logout?scope=local', token).then(function () {}, function () {});
    });
  }

  /* A sign-in link by email. For an inspector who would rather
     not type a password, and for signing in on another device: the link opens the app on a phone that has it, the
     website anywhere else.
     linkRequest asks the account server to email a link to an account that already exists (create_user: false:
     this never makes an account). Its answer never says whether an account uses the address: the server answers
     an unknown address (422) and a second request too soon for a real one (429) differently, so all three are the
     same 'sent' here, and the page waits a minute before another either way. Only a server that can't be reached
     (network) or fails (server) says otherwise.
     linkTake reads the link's one-time key from the address's fragment (#token_hash=...&type=magiclink): a fragment
     never leaves the browser, so the key reaches no server's log and no other site's Referer. It is taken out of the
     address at once, before anything else happens; linkVerify exchanges it once (POST /verify, no PKCE verifier, so a link
     asked for on one device works on another). The server makes each key good once and for a limited time.
     'missing': the page was opened without a key. More trouble: expired (used already, too old, or not a key). */
  var LINK_KEY = /^[A-Za-z0-9_-]{20,256}$/;
  function linkRequest(email) {
    return send('POST', BASE + '/otp', null, { email: email, create_user: false }).then(function (r) {
      if (r.status === 200 || r.status === 422 || r.status === 429) return 'sent';
      throw new Refusal('server', r.status);
    });
  }
  function linkKey(fragment) {
    var h;
    try { h = new URLSearchParams(String(fragment || '').replace(/^#/, '')); } catch (e) { return { kind: 'expired' }; }
    var key = h.get('token_hash'), type = h.get('type'), error = h.get('error') || h.get('error_code');
    if (!key && !error) return { kind: 'missing' };
    if (error || type !== 'magiclink' || !LINK_KEY.test(key || '')) return { kind: 'expired' };
    return { kind: 'key', key: key };
  }
  // The key, taken out of the address at once; kept by the page (in memory only) so a check that could not reach
  // the server can be tried again without the link.
  function linkTake() {
    var found = linkKey(root.location.hash);
    if (root.location.hash || root.location.search) {
      try { root.history.replaceState(null, '', root.location.pathname); } catch (e) { /* the key stays in the address; it is good once */ }
    }
    return found;
  }
  function linkVerify(key) {
    if (!LINK_KEY.test(String(key || ''))) return Promise.reject(new Refusal('expired'));
    return send('POST', BASE + '/verify', null, { type: 'magiclink', token_hash: key }).then(function (r) {
      if (r.status >= 400 && r.status < 500 && r.status !== 429) throw new Refusal('expired', r.status);
      if (r.status !== 200) throw new Refusal('server', r.status);
      return withCompany(whole(r.json)).then(function (s) {
        if (!keep(s)) { send('POST', BASE + '/logout?scope=local', s.access).then(function () {}, function () {}); throw new Refusal('storage'); }
        return s;
      });
    });
  }

  /* Making an account (anyone may sign up, with Google or an email and a password; every
     account also has a password; the Terms tick is required). Nothing here opens sign-up: while the account server
     refuses new accounts, signUp answers 'closed'.
     signUp asks for an account with an email and a password. The server then emails a link that proves the address;
     until it is followed nobody is signed in. The answer never says whether the address already has an account.
     signupBack takes the one-time sign-in that link brings (the address's fragment) out of the address at once,
     asks the server who it belongs to, and keeps it like any sign-in.
     setPassword gives a signed-in account a password (one that came in with Google has none yet).
     More kinds of trouble: closed (sign-up is not open), weak (a password the server won't take), busy (too many at
     once), expired (a link used already or too old). */
  function signUp(email, password) {
    var back = root.location.origin + '/signup';
    return send('POST', BASE + '/signup?redirect_to=' + encodeURIComponent(back), null, { email: email, password: password }).then(function (r) {
      var code = r.json && (r.json.error_code || r.json.code || r.json.msg || r.json.message);
      if (r.status === 429) throw new Refusal('busy', r.status);
      if (r.status === 403 || /signup_disabled|signup_closed|not allowed/i.test(String(code || ''))) throw new Refusal('closed', r.status);
      if (r.status === 422 || r.status === 400) throw new Refusal(/weak|password/i.test(String(code || '')) ? 'weak' : 'server', r.status);
      if (r.status !== 200) throw new Refusal('server', r.status);
      if (r.json && r.json.access_token) {
        return withCompany(whole(r.json)).then(function (s) {
          if (!keep(s)) throw new Refusal('storage');
          return 'in';
        });
      }
      return 'confirm';
    });
  }
  function signupBack() {
    var h;
    try { h = new URLSearchParams(root.location.hash.replace(/^#/, '')); } catch (e) { return Promise.resolve(null); }
    var token = h.get('access_token'), renewal = h.get('refresh_token'), type = h.get('type'), error = h.get('error') || h.get('error_code');
    if (!token && !error) return Promise.resolve(null);
    try { root.history.replaceState(null, '', root.location.pathname); } catch (e) { /* the fragment stays; it is good once */ }
    if (error || (type !== 'signup' && type !== 'email') || !/^[A-Za-z0-9._-]{20,4096}$/.test(token || '') || !renewal) return Promise.reject(new Refusal('expired'));
    var expires = parseInt(h.get('expires_in') || '', 10);
    return send('GET', BASE + '/user', token).then(function (r) {
      if (r.status === 401 || r.status === 403) throw new Refusal('expired', r.status);
      if (r.status !== 200) throw new Refusal('server', r.status);
      return withCompany(whole({ access_token: token, refresh_token: renewal, expires_in: isFinite(expires) && expires > 0 ? expires : 3600, user: r.json })).then(function (s) {
        if (!keep(s)) throw new Refusal('storage');
        return s;
      });
    });
  }
  function setPassword(password) {
    return current().then(function (s) {
      if (!s) throw new Refusal('rejected');
      return send('PUT', BASE + '/user', s.access, { password: password }).then(function (r) {
        if (r.status === 422) throw new Refusal('weak', r.status);
        if (r.status === 401 || r.status === 403) throw new Refusal('rejected', r.status);
        if (r.status !== 200) throw new Refusal('server', r.status);
      });
    });
  }

  /* A choice the inspector made on the website, kept with their account so it follows them to every browser
     (2026-11-22, Moises on the setup checklist: "Hide and allow option to never see again"). Kept in the account's
     own details (user_metadata), each choice a top-level key of its own whose name starts "web_": the sign-in
     server merges top-level keys, so one choice never wipes another. choices() answers the "web_" keys held, or
     null when nobody is signed in; choose(key, value) answers true when kept. A refused sign-in (401) is renewed
     once, as in ask; anything else the server says throws. */
  var CHOICE = /^web_[a-z_]{1,40}$/;
  function asUser(method, body) { return asAuth(method, '/user', body); }
  /* One call to the sign-in server at [path], as the signed-in person; null when no one is signed in. */
  function asAuth(method, path, body) {
    var once = function (s) { return send(method, BASE + path, s.access, body); };
    return current().then(function (s) {
      if (!s) return null;
      return once(s).then(function (r) {
        if (r.status !== 401) return r;
        return current(true).then(function (fresh) { return fresh ? once(fresh) : null; });
      });
    });
  }
  function choices() {
    return asUser('GET').then(function (r) {
      if (r === null) return null;
      if (r.status !== 200 || !r.json) throw new Refusal('server', r.status);
      var meta = r.json.user_metadata, out = {};
      if (meta && typeof meta === 'object') Object.keys(meta).forEach(function (k) { if (CHOICE.test(k)) out[k] = meta[k]; });
      return out;
    });
  }
  function choose(key, value) {
    if (!CHOICE.test(key) || typeof value !== 'boolean') return Promise.reject(new Refusal('malformed'));
    var data = {}; data[key] = value;
    return asUser('PUT', { data: data }).then(function (r) {
      if (r === null) return false;
      if (r.status !== 200) throw new Refusal('server', r.status);
      return true;
    });
  }
  /* Optional self-reported discovery source saved on /signup finish (2026-12-21): stored in user_metadata
     under web_heard_* keys with allowlisted channel/AI values and bounded single-line text. */
  var HEARD_SOURCES = ['google', 'ai', 'youtube', 'social', 'community', 'word_of_mouth', 'other'];
  var HEARD_AIS = ['chatgpt', 'claude', 'gemini', 'google_ai_mode', 'perplexity', 'other'];
  function cleanText(s, max) {
    if (typeof s !== 'string') return '';
    return s.replace(/[\r\n\t]+/g, ' ').trim().slice(0, max);
  }
  function saveAttribution(fields) {
    if (!fields || typeof fields !== 'object') return Promise.resolve(false);
    var src = typeof fields.source === 'string' ? fields.source : '';
    if (HEARD_SOURCES.indexOf(src) < 0) return Promise.resolve(false);
    var data = { web_heard_about: src };
    if (src === 'ai') {
      if (typeof fields.ai === 'string' && HEARD_AIS.indexOf(fields.ai) >= 0) data.web_heard_ai = fields.ai;
      var prompt = cleanText(fields.prompt, 200);
      if (prompt) data.web_heard_prompt = prompt;
    } else if (src === 'other') {
      var detail = cleanText(fields.detail, 120);
      if (detail) data.web_heard_detail = detail;
    }
    return asUser('PUT', { data: data }).then(function (r) {
      if (r === null) return false;
      if (r.status !== 200) throw new Refusal('server', r.status);
      return true;
    });
  }

  /* AI apps (docs/ai-connect.md in the app's repo), through the sign-in server's OAuth calls, as the signed-in person:
     aiRequest(id) reads what an app asks; aiDecide(id, yes) answers it; aiApps() lists the apps let in; aiDisconnect(clientId)
     ends one app's sign-in. Each answers { status, json }, or null when no one is signed in. */
  var CLIENT_ID = /^[A-Za-z0-9._~-]{1,200}$/;
  function aiRequest(id) {
    if (!CONSENT_ID.test(String(id))) return Promise.reject(new Refusal('malformed'));
    return asAuth('GET', '/oauth/authorizations/' + encodeURIComponent(id));
  }
  function aiDecide(id, yes) {
    if (!CONSENT_ID.test(String(id)) || typeof yes !== 'boolean') return Promise.reject(new Refusal('malformed'));
    return asAuth('POST', '/oauth/authorizations/' + encodeURIComponent(id) + '/consent', { action: yes ? 'approve' : 'deny' });
  }
  function aiApps() { return asAuth('GET', '/user/oauth/grants'); }
  function aiDisconnect(clientId) {
    if (!CLIENT_ID.test(String(clientId))) return Promise.reject(new Refusal('malformed'));
    return asAuth('DELETE', '/user/oauth/grants?client_id=' + encodeURIComponent(clientId));
  }
  var AI_ID = /^[A-Za-z0-9_.:-]{1,64}$/;
  var AI_CHANGE_ID = /^[0-9]{1,16}:[a-z]:[A-Za-z0-9_.:-]{1,64}$/;
  function aiChanges(limit) {
    var body = { action: 'list' };
    if (typeof limit === 'number' && isFinite(limit)) body.limit = limit;
    return askAt('ai-connect', '/changes', body);
  }
  function aiUndo(inspectionId, changeId) {
    if (!AI_ID.test(String(inspectionId)) || !AI_CHANGE_ID.test(String(changeId))) return Promise.reject(new Refusal('malformed'));
    return askAt('ai-connect', '/changes', { action: 'undo', inspection_id: String(inspectionId), change_id: String(changeId) });
  }

  // A page opened with no one signed in keeps nothing of anyone's inspections.
  if (!stored()) forgetKept();

  root.InspyxAuth = { onHold: onHoldNow, planWant: planWant, kept: KEPT, member: member, keepMember: keepMember, landing: landing, joinKeep: joinKeep, invitation: invitation, join: join, signIn: signIn, signOut: signOut, current: current, stored: stored, ask: ask, picture: picture, templateFile: templateFile, templateRead: templateRead, convertTemplate: convertTemplate, editFinding: editFinding, listen: listen, who: who, googleStart: googleStart, googleBack: googleBack, requestReset: requestReset, resetBack: resetBack, linkRequest: linkRequest, linkKey: linkKey, linkTake: linkTake, linkVerify: linkVerify, setNewPassword: setNewPassword, signUp: signUp, signupBack: signupBack, setPassword: setPassword, choices: choices, choose: choose, saveAttribution: saveAttribution, consentKeep: consentKeep, aiRequest: aiRequest, aiDecide: aiDecide, aiApps: aiApps, aiDisconnect: aiDisconnect, aiChanges: aiChanges, aiUndo: aiUndo };

  /* The gate. A page for the signed-in (data-gate="in") sends a browser with no sign-in to the sign-in page; the
     sign-in page (data-gate="out") sends a browser that has one to the dashboard (/today, since 2026-11-15). It asks three times:
     as the page loads, before anything is drawn; when the sign-in changes in another tab; and when the Back
     button brings the page back, because a page brought back is shown as it was left, not loaded again. */
  function gate() {
    var want = root.document && root.document.documentElement.getAttribute('data-gate');
    if (want === 'in' && !stored()) root.location.replace('/signin');
    if (want === 'out' && stored()) root.location.replace(landing());
  }
  gate();
  root.addEventListener('storage', function (e) {
    if (e.key === STORE || e.key === null) {
      var now = stored();
      var tabEntry = readSessionWant();
      if (!now || !tabEntry || tabEntry.id !== now.id) {
        try { root.sessionStorage.removeItem(PLAN_WANT); } catch (err) { /* no storage */ }
      }
      gate();
    } else if (e.key === PLAN_WANT && e.newValue === null) {
      try { root.sessionStorage.removeItem(PLAN_WANT); } catch (err) { /* no storage */ }
    }
  });
  root.addEventListener('pageshow', function (e) { if (e.persisted) gate(); });
})(window);

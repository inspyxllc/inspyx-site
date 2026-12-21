/* The sign-up page (2026-11-13). Four steps, one shown at a time:
   start   Google, or an email and a password, with the Terms tick (required) and the metrics tick;
   check   "check your email" after an email sign-up, until the link brings the browser back;
   finish  the two ticks, recorded on Inspyx's server (the signup function) for a signed-in account that has none;
   password a password for an account that has none yet (one that came in with Google).
   The ticks chosen at the start are remembered on this device (never anything secret) so that the finish step,
   after the email link, is already ticked the same way; the person still taps Finish. It says no words: every
   sentence is a line of the page. */
(function () {
  'use strict';
  var A = window.InspyxAuth;
  if (!A || !A.signUp) return;
  var WANT_VALUES = ['plan', 'both', 'mia', 'ownai'];
  function cleanWant(v) { return WANT_VALUES.indexOf(v) >= 0 ? v : 'plan'; }
  var qs = null;
  try { qs = new URLSearchParams(window.location.search); } catch (e) { qs = null; }
  var rawUrlWant = qs ? qs.get('want') : null;
  var explicitUrlWant = WANT_VALUES.indexOf(rawUrlWant) >= 0 ? rawUrlWant : null;
  var urlWant = cleanWant(explicitUrlWant);
  var urlFounder = !!(qs && qs.get('tier') === 'founder');
  var PENDING = 'inspyx.signup.ticks';
  function savedWant(email) {
    if (explicitUrlWant) return explicitUrlWant;
    var p = email ? remembered(email) : null;
    return p && p.want ? cleanWant(p.want) : urlWant;
  }
  // A new account made to join a company goes back to joining; any other goes straight to Your plan to complete checkout.
  function afterSignup(want, email) {
    var next = A.landing();
    if (next.indexOf('/join#') === 0) return next;
    var me = email || (A.who() && A.who().email) || '';
    var w = cleanWant(want || savedWant(me));
    if (A.planWant) A.planWant(w === 'both' || w === 'mia' || w === 'ownai' ? w : null);
    return w === 'both' || w === 'mia' || w === 'ownai' ? '/plan?want=' + w : '/plan';
  }
  var TERMS_VERSION = '2026-12-05';
  var q = function (s) { return document.querySelector(s); };
  var start = q('[data-start]'), create = q('[data-create]'), check = q('[data-check]'), finish = q('[data-finish]'), pass = q('[data-password]'), trouble = q('[data-trouble]');
  var google = q('[data-google]');

  // Coming from a company invitation (/join#<key>): hide paid plan selection and founding-inspector options, show who
  // invited them, and pre-fill the invited email address (W-03).
  var inviteLanding = A.landing ? A.landing() : '';
  var inviteKey = inviteLanding.indexOf('/join#') === 0 ? inviteLanding.slice(6) : '';
  var joiningInvite = /^[A-Za-z0-9_-]{22}$/.test(inviteKey);
  function setInviteMode(on) {
    joiningInvite = !!on;
    [].slice.call(document.querySelectorAll('[data-paid-only]')).forEach(function (el) { el.hidden = joiningInvite; });
    if (joiningInvite) {
      [create, finish].forEach(function (form) {
        var m = form && form.querySelector('[name="metrics"]');
        if (m) m.checked = false;
      });
    } else {
      syncSummary(create);
      syncSummary(finish);
    }
  }
  if (joiningInvite) {
    setInviteMode(true);
    if (A.invitation) {
      A.invitation(inviteKey).then(function (r) {
        var j = r && r.json;
        if (r && r.status === 200 && j && j.state === 'open') {
          var banner = q('[data-invite]');
          if (banner) {
            var comp = banner.querySelector('[data-invite-company]');
            var roleEl = banner.querySelector('[data-invite-role]');
            var wordEl = q(j.role === 'office' ? '[data-invite-word-office]' : '[data-invite-word-inspector]');
            if (comp) comp.textContent = j.company || '';
            if (roleEl && wordEl) roleEl.textContent = wordEl.textContent;
            banner.hidden = false;
          }
          var emailInput = create && create.querySelector('[name="email"]');
          if (emailInput && !emailInput.value && typeof j.email === 'string' && j.email) emailInput.value = j.email;
        } else if (r && r.status === 404) {
          if (A.joinKeep) A.joinKeep('');
          setInviteMode(false);
        }
      }, function () { /* keep invite mode without failing signup */ });
    }
  }

  function pickedWant(form) {
    var el = form && form.querySelector('[name="want"]:checked');
    return cleanWant(el ? el.value : urlWant);
  }
  function setWant(form, val) {
    if (!form) return;
    var w = cleanWant(val);
    [].slice.call(form.querySelectorAll('[name="want"]')).forEach(function (r) { r.checked = r.value === w; });
    syncSummary(form);
  }
  function syncSummary(form) {
    if (!form) return;
    var w = pickedWant(form);
    var m = form.querySelector('[name="metrics"]');
    var founder = !joiningInvite && w !== 'mia' && w !== 'ownai' && !!(m && m.checked);
    var hideFounder = joiningInvite || w === 'mia' || w === 'ownai';
    [].slice.call(form.querySelectorAll('[data-founder-only]')).forEach(function (el) { el.hidden = hideFounder; });
    var box = form.querySelector('[data-signup-summary]');
    if (!box) return;
    box.hidden = joiningInvite;
    var key = w === 'mia' ? 'mia' : w === 'ownai' ? 'ownai' : (w === 'both' ? (founder ? 'both-founder' : 'both-early') : (founder ? 'plan-founder' : 'plan-early'));
    [].slice.call(box.querySelectorAll('[data-sum]')).forEach(function (p) { p.hidden = p.getAttribute('data-sum') !== key; });
  }
  function syncHeard(form) {
    if (!form) return;
    var sel = form.querySelector('[name="heard_about"]');
    if (!sel) return;
    var v = sel.value || '';
    var aiWrap = form.querySelector('[data-heard-ai-wrap]');
    var otherWrap = form.querySelector('[data-heard-other-wrap]');
    if (aiWrap) aiWrap.hidden = v !== 'ai';
    if (otherWrap) otherWrap.hidden = v !== 'other';
    if (v !== 'ai') {
      var aiSel = form.querySelector('[name="heard_ai"]');
      var aiPrompt = form.querySelector('[name="heard_prompt"]');
      if (aiSel) aiSel.value = '';
      if (aiPrompt) aiPrompt.value = '';
    }
    if (v !== 'other') {
      var detail = form.querySelector('[name="heard_detail"]');
      if (detail) detail.value = '';
    }
  }
  // Pre-select the plan / Mia choice from the link that brought the visitor here (e.g. /pricing).
  if (urlFounder && urlWant !== 'mia') {
    var m0 = create && create.querySelector('[name="metrics"]');
    if (m0) m0.checked = true;
  }
  setWant(create, urlWant);
  // Switching to Mia-only clears the Founding metrics tick so a Mia-only buyer doesn't claim a Founding Inspyx spot.
  // Signed-out radio clicks stay local to this form so browsing /signup never leaks an unsubmitted want into another account.
  [create, finish].forEach(function (form) {
    if (!form) return;
    form.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'want') {
        explicitUrlWant = null;
        if (e.target.value === 'mia') {
          var m = form.querySelector('[name="metrics"]');
          if (m) m.checked = false;
        }
        syncSummary(form);
      } else if (e.target && e.target.name === 'metrics') {
        syncSummary(form);
      } else if (e.target && e.target.name === 'heard_about') {
        syncHeard(form);
      }
    });
  });
  syncHeard(finish);

  function only(el) { [start, check, finish, pass].forEach(function (x) { x.hidden = x !== el; }); }
  function say(box, kind) { [].slice.call(box.querySelectorAll('[data-say]')).forEach(function (p) { p.hidden = p.getAttribute('data-say') !== kind; }); if (box === trouble) trouble.hidden = !kind; }
  function working(form, on) {
    var b = form.querySelector('button[type="submit"]');
    if (!b.getAttribute('data-idle')) b.setAttribute('data-idle', b.textContent);
    b.disabled = on; b.textContent = on ? b.getAttribute('data-busy') : b.getAttribute('data-idle');
    form.setAttribute('aria-busy', on ? 'true' : 'false');
  }
  function kindOf(why, known) { var k = why && why.kind; return known.indexOf(k) >= 0 ? k : 'server'; }
  function remember(email, metrics, want) { try { localStorage.setItem(PENDING, JSON.stringify({ email: email.toLowerCase(), terms: true, metrics: !!metrics, want: cleanWant(want) })); } catch (e) { /* nothing kept; the finish step asks again */ } }
  function remembered(email) { try { var p = JSON.parse(localStorage.getItem(PENDING)); return p && p.email === String(email || '').toLowerCase() ? p : null; } catch (e) { return null; } }
  function forget() { try { localStorage.removeItem(PENDING); } catch (e) { /* nothing kept */ } }

  // Where a signed-in account stands decides the step: no record yet → finish; no password → password; else done.
  function next() {
    var me = A.who();
    if (!me) { only(start); return; }
    A.ask('signup', { action: 'state' }).then(function (r) {
      if (!r) { only(start); return; }
      if (r.status !== 200 || !r.json) { only(finish); say(finish, 'server'); return; }
      if (!r.json.recorded) {
        q('[data-email]').textContent = me.email;
        var p = remembered(me.email);
        var finishWant = explicitUrlWant || (p && p.want) || urlWant;
        finish.querySelector('[name="terms"]').checked = !!(p && p.terms);
        finish.querySelector('[name="metrics"]').checked = !joiningInvite && finishWant !== 'mia' && !!((p && p.metrics) || urlFounder);
        setWant(finish, finishWant);
        setInviteMode(joiningInvite);
        only(finish);
      } else if (!r.json.has_password) {
        only(pass);
      } else {
        var dest = afterSignup(null, me.email);
        forget();
        window.location.replace(dest);
      }
    }, function () { only(finish); say(finish, 'network'); });
  }

  create.addEventListener('submit', function (e) {
    e.preventDefault();
    if (create.getAttribute('aria-busy') === 'true') return;
    if (create.reportValidity && !create.reportValidity()) return;
    say(create, '');
    var email = create.querySelector('[name="email"]').value.trim(), password = create.querySelector('[name="password"]');
    var want = pickedWant(create);
    remember(email, (joiningInvite || want === 'mia' || want === 'ownai') ? false : create.querySelector('[name="metrics"]').checked, want);
    working(create, true);
    A.signUp(email, password.value).then(function (how) {
      password.value = '';
      working(create, false);
      if (how === 'in') next(); else only(check);
    }, function (why) {
      working(create, false);
      say(create, kindOf(why, ['closed', 'weak', 'busy', 'network', 'server']));
    });
  });

  finish.addEventListener('submit', function (e) {
    e.preventDefault();
    if (finish.getAttribute('aria-busy') === 'true') return;
    if (finish.reportValidity && !finish.reportValidity()) return;
    say(finish, '');
    var want = pickedWant(finish);
    explicitUrlWant = null;
    if (A.planWant && !joiningInvite) A.planWant(want);
    var metrics = (joiningInvite || want === 'mia' || want === 'ownai') ? false : finish.querySelector('[name="metrics"]').checked;
    var heardFields = null;
    if (!joiningInvite) {
      var hSrc = (finish.querySelector('[name="heard_about"]') || {}).value || '';
      if (hSrc) {
        heardFields = { source: hSrc };
        if (hSrc === 'ai') {
          heardFields.ai = (finish.querySelector('[name="heard_ai"]') || {}).value || '';
          heardFields.prompt = (finish.querySelector('[name="heard_prompt"]') || {}).value || '';
        } else if (hSrc === 'other') {
          heardFields.detail = (finish.querySelector('[name="heard_detail"]') || {}).value || '';
        }
      }
    }
    var me = A.who();
    if (me) remember(me.email, metrics, want);
    working(finish, true);
    A.ask('signup', { action: 'record', terms: true, terms_version: TERMS_VERSION, metrics: metrics }).then(function (r) {
      if (!r) { working(finish, false); only(start); return; }
      if (r.status !== 200) { working(finish, false); say(finish, 'server'); return; }
      var finishNext = function () { working(finish, false); next(); };
      if (heardFields && A.saveAttribution) {
        var done = false;
        var proceed = function () { if (done) return; done = true; finishNext(); };
        var timer = setTimeout(proceed, 2000);
        A.saveAttribution(heardFields).then(function () { clearTimeout(timer); proceed(); }, function () { clearTimeout(timer); proceed(); });
        return;
      }
      finishNext();
    }, function () { working(finish, false); say(finish, 'network'); });
  });

  pass.addEventListener('submit', function (e) {
    e.preventDefault();
    if (pass.getAttribute('aria-busy') === 'true') return;
    if (pass.reportValidity && !pass.reportValidity()) return;
    say(pass, '');
    working(pass, true);
    var pw = pass.querySelector('[name="password"]');
    A.setPassword(pw.value).then(function () { pw.value = ''; var dest = afterSignup(); forget(); window.location.replace(dest); }, function (why) {
      working(pass, false);
      var k = kindOf(why, ['weak', 'network', 'server', 'rejected']);
      if (k === 'rejected') { only(start); return; }
      say(pass, k);
    });
  });

  if (google && A.googleStart) {
    google.addEventListener('click', function () {
      if (create.getAttribute('aria-busy') === 'true') return;
      // The Terms tick is needed before any account is made, Google's way too.
      var terms = create.querySelector('[name="terms"]');
      if (!terms.checked) { terms.reportValidity ? terms.reportValidity() : terms.focus(); return; }
      var want = pickedWant(create);
      remember('', want === 'mia' || want === 'ownai' ? false : create.querySelector('[name="metrics"]').checked, want);
      say(create, '');
      google.disabled = true;
      A.googleStart('/signup').then(function () {}, function () { google.disabled = false; say(create, 'google'); });
    });
  }

  // Back from the email link, or from Google: take what came back out of the address first.
  var returning = /[#&](access_token|error|error_code)=/.test(window.location.hash) || /[?&](code|error|error_code)=/.test(window.location.search);
  var fromEmail = A.signupBack();
  fromEmail.then(function (s) {
    if (s) { next(); return; }
    return A.googleBack().then(function (g) {
      if (g) {
        // Google's address is the one remembered for the ticks.
        try { var p = JSON.parse(localStorage.getItem(PENDING)); if (p && !p.email) remember(g.email, p.metrics, p.want); } catch (e) { /* asked again */ }
        next();
      } else if (!returning) next();
    }, function (why) {
      var k = why && why.kind;
      only(start);
      say(create, k === 'noaccount' ? 'closed' : k === 'cancelled' ? '' : 'google');
    });
  }, function (why) {
    only(start);
    say(trouble, why && why.kind === 'expired' ? 'expired' : 'expired');
  });
})();

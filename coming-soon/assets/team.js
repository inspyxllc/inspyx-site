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
      $('[data-cancel]', row).addEventListener('click', function () { change({ action: 'cancel', invite_id: i.id }, i.role === 'inspector' ? 'cancelled-inspector' : 'cancelled'); });
      invites.appendChild(row);
    });
  }

  function load() {
    return team({ action: 'list' }).then(function (list) {
      if (list && Array.isArray(list.members)) people = list.members;
      if (list) loadSeats();
      if (!list || !Array.isArray(list.members)) { main.hidden = false; say('failed'); return; }
      render(list);
      main.hidden = false;
      if (lines.some(function (p) { return !p.hidden && p.getAttribute('data-say') === 'loading'; })) say('');
    });
  }

  function lock(on) {
    busy = on;
    // The seat sheet keeps its own controls: what it can buy depends on its amounts and its purchase, not on this.
    [].slice.call(main.querySelectorAll('button, input, select')).forEach(function (el) { if (!el.closest('[data-seat-sheet]')) el.disabled = on; });
  }

  /* One change; [done] is the answer's word for it having gone through. */
  function change(body, done) {
    if (busy) return;
    lock(true);
    team(body).then(function (got) {
      var isCancel = done === 'cancelled' || done === 'cancelled-inspector';
      var ok = got && (isCancel ? got.cancelled === true : got.state === done || got.state === 'removed');
      say(ok ? (done === 'cancelled-inspector' ? 'cancelled-inspector' : '') : 'changed');
      return load();
    }).then(function () { lock(false); });
  }

  function invite(email, role, money) {
    if (busy) return;
    lock(true);
    team({ action: 'invite', email: email, role: role, can_see_money: money }).then(function (got) {
      var state = got && got.state;
      // An inspector needs an open paid seat: the owner adds one, seeing today's amount first, then it goes again.
      // The team's controls stay locked while the seat sheet is open, so no second invitation takes its place: closed
      // without a seat, they open again; with one, this invitation goes again.
      if (state === 'seat') {
        var sheet = $('[data-seat-sheet]');
        sheet.onclose = function () { sheet.onclose = null; if (sheet.returnValue !== 'added') lock(false); };
        addSeat(email, function () { sheet.onclose = null; lock(false); invite(email, role, money); });
        return 'open';
      }
      say(state === 'invited' ? (got.email === 'sent' ? 'sent' : 'notsent') : state === 'member' ? 'member' : state === 'full' ? 'full' : 'changed');
      if (state === 'invited') $('[data-invite-form]').reset();
      return load();
    }).then(function (left) { if (left !== 'open') lock(false); });
  }

  // ---- inspector seats (billing's seat_quote and seat_add; the amounts are Stripe's, confirmed exactly) ----

  /* Each quote is one purchase: its id goes with every Add of it, so Add pressed again after a lost answer buys one
     seat, never two (billing's "confirm"). A new quote is a new purchase. */
  function withConfirm(q) {
    var bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    var id = btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    var out = {};
    Object.keys(q).forEach(function (k) { out[k] = q[k]; });
    out.confirm = id;
    return out;
  }

  var seats = null;     // billing's status: the plan and its seats

  // Each opening of the seat sheet: an answer asked for an earlier one (closed, then opened again) is let go.

  var seatOpening = 0;
  var people = [];      // the members, for the seats line's names

  function billing(body) {
    return root.InspyxAuth.ask('billing', body, 20000).then(function (r) {
      if (!r) { root.location.replace('/signin'); return null; }
      return r;
    }, function () { return null; });
  }
  function money(cents) {
    var whole = cents % 100 === 0;
    return '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  }
  function put(tpl, values) {
    return Object.keys(values).reduce(function (t, k) { return t.split('{' + k + '}').join(values[k]); }, tpl);
  }
  function seatPrice(interval) {
    var offer = seats && seats.offer;
    var cents = offer && (interval === 'year' ? offer.yearly_cents : offer.monthly_cents);
    return typeof cents === 'number' && cents > 0 ? cents : null;
  }
  var seatsAsk = null;  // billing's status on its way, for a seat sheet opened before it lands
  var seatsAsked = 0;   // the latest status asked for: an older answer landing after it is out of date
  function loadSeats() {
    var mine = ++seatsAsked;
    seatsAsk = billing({ action: 'status' }).then(function (r) {
      if (mine !== seatsAsked) return;
      if (r && r.status === 200 && r.json) seats = r.json;
      showSeatsLine();
      showSeatsNeeded();
    });
    return seatsAsk;
  }
  function showSeatsLine() {
    var line = $('[data-seats]');
    var note = $('[data-seats-note]');
    var list = seats && Array.isArray(seats.seats) ? seats.seats : [];
    var held = list.filter(function (s) { return s && s.state === 'held'; });
    if (list.length === 0) {
      line.hidden = true;
      if (note) note.hidden = true;
      return;
    }
    var every = function (i) { return word(i === 'year' ? 'seats-yearly' : 'seats-monthly'); };
    var own = seats.has_plan && (seats.plan_interval === 'month' || seats.plan_interval === 'year') ? word('seats-you') + ' (' + every(seats.plan_interval) + ')' : word('seats-you');
    var names = held.map(function (s) {
      var m = people.filter(function (p) { return p.account_id === s.holder; })[0];
      var price = seatPrice(s.interval);
      return (m ? m.email : word('inspector').toLowerCase()) + ' (' + every(s.interval) + (price ? ', ' + money(price) : '') + ')';
    });
    var openSeats = list.filter(function (s) { return s && s.state !== 'held'; });
    var open = openSeats.length;
    var count = held.length + 1;
    var text = count === 1
      ? put(word('seats-line-1'), { people: own })
      : put(word('seats-line'), { n: String(count), people: [own].concat(names).join(', ') });
    if (open === 1) text += ' ' + word('seats-open-1');
    if (open > 1) text += ' ' + put(word('seats-open'), { n: String(open) });
    line.textContent = text;
    line.hidden = false;
    if (note) {
      if (open === 0) {
        note.hidden = true;
      } else {
        var free = openSeats.filter(function (s) { return s.state === 'free'; });
        var hasReserved = openSeats.some(function (s) { return s.state === 'reserved'; });
        if (free.length > 0 && !hasReserved) {
          var dates = free.map(function (s) { return s.paid_through ? Date.parse(s.paid_through) : NaN; }).filter(function (t) { return !isNaN(t); }).sort(function (a, b) { return a - b; });
          if (dates.length > 0) {
            var d = day(new Date(dates[0]).toISOString());
            note.textContent = free.length === 1 ? put(word('seats-note-free-1'), { day: d }) : put(word('seats-note-free-n'), { day: d });
          } else {
            note.textContent = word('seats-note-free');
          }
        } else {
          note.textContent = word('seats-note-reserved');
        }
        note.hidden = false;
      }
    }
  }
  /* Inspectors already on the team with no seat (theirs ended with an earlier plan): said, with the priced sheet. */
  function showSeatsNeeded() {
    var box = $('[data-seats-needed]');
    var n = seats && seats.has_plan && typeof seats.seats_needed === 'number' ? seats.seats_needed : 0;
    if (n <= 0) { box.hidden = true; return; }
    $('[data-seats-needed-line]', box).textContent = n === 1 ? word('seats-needed-1') : put(word('seats-needed'), { n: String(n) });
    $('[data-seats-needed-add]', box).onclick = function () { addSeat('', function () {}, true); };
    box.hidden = false;
  }

  /* The plan decides whether a seat can be yearly, and the offer gives its prices: the sheet opens at once, but
     offers nothing until billing's status is known (the one on its way, or asked again if none came). */
  function addSeat(email, then, forMember) {
    if (seats) { seatSheet(email, then, forMember); return; }
    var sheet = $('[data-seat-sheet]');
    var addButton = $('[data-seat-add]', sheet);
    addButton.onclick = null;
    addButton.disabled = true;
    sheet.oncancel = null;
    $('[data-seat-title]', sheet).textContent = word('seat-title');
    $('[data-seat-who]', sheet).hidden = true;
    $('[data-seat-loading]', sheet).hidden = false;
    $('[data-seat-one]', sheet).hidden = true;
    $('[data-seat-choice]', sheet).hidden = true;
    [].slice.call(sheet.querySelectorAll('[data-seat-say]')).forEach(function (p) { p.hidden = true; });
    sheet.returnValue = '';
    if (!sheet.open) sheet.showModal();
    var mine = ++seatOpening;
    (seatsAsk || loadSeats()).then(function () { return seats ? null : loadSeats(); }).then(function () {
      if (!sheet.open || mine !== seatOpening) return;
      if (seats) { seatSheet(email, then, forMember); return; }
      $('[data-seat-loading]', sheet).hidden = true;
      sheet.querySelector('[data-seat-say="failed"]').hidden = false;
    });
  }

  function seatSheet(email, then, forMember) {
    var sheet = $('[data-seat-sheet]');
    var choice = seats && seats.has_plan && seats.plan_interval === 'year';
    var quotes = {};
    var addButton = $('[data-seat-add]', sheet);
    var picked = function () { return choice ? (sheet.querySelector('input[name="interval"]:checked') || {}).value || 'month' : 'month'; };
    var sayIn = function (kind) { [].slice.call(sheet.querySelectorAll('[data-seat-say]')).forEach(function (p) { p.hidden = p.getAttribute('data-seat-say') !== kind; }); };
    var inspectors = people.filter(function (p) { return p.role !== 'office'; }).length;
    var ordinals = word('ordinals').split(',');
    $('[data-seat-title]', sheet).textContent = choice
      ? (forMember ? word('seat-choice-title-member') : put(word('seat-choice-title'), { who: email })) : word('seat-title');
    $('[data-seat-who]', sheet).textContent = forMember ? word('seat-for-member') : inspectors + 1 <= ordinals.length
      ? put(word('seat-who'), { who: email, nth: ordinals[inspectors] }) : put(word('seat-next'), { who: email });
    $('[data-seat-who]', sheet).hidden = choice && !forMember;
    var endOne = $('[data-seat-end-note]', sheet);
    var endChoice = $('[data-seat-end-note-choice]', sheet);
    if (endOne) endOne.hidden = !!forMember;
    if (endChoice) endChoice.hidden = !!forMember;
    addButton.textContent = forMember ? word('seat-add-member') : put(word('seat-add'), { who: email });
    addButton.disabled = true;
    $('[data-seat-loading]', sheet).hidden = false;
    $('[data-seat-one]', sheet).hidden = true;
    $('[data-seat-choice]', sheet).hidden = true;
    sayIn('');
    var buying = false;   // a seat_add on its way: Add and the monthly/yearly choice wait for its answer
    var span = function (q) { return { from: day(q.from), to: day(q.to) }; };
    function draw() {
      var q = quotes[picked()];
      if (choice) {
        $('[data-seat-monthly]', sheet).textContent = put(word('seat-monthly'), { price: money(seatPrice('month') || 0) });
        $('[data-seat-yearly]', sheet).textContent = put(word('seat-yearly'), { price: money(seatPrice('year') || 0) });
        var both = quotes.month && quotes.year;
        // What today costs is always shown for what can be chosen: both, or the one whose amount could be worked out.
        $('[data-seat-today-both]', sheet).textContent = both
          ? put(word('seat-today-both'), { month: money(quotes.month.today_cents), year: money(quotes.year.today_cents) })
          : q ? put(word('seat-rest-' + q.interval), Object.assign(span(q), { today: money(q.today_cents) })) : '';
        [].slice.call(sheet.querySelectorAll('input[name="interval"]')).forEach(function (r) {
          r.disabled = buying || !quotes[r.value];
          r.closest('label') && (r.closest('label').hidden = !quotes[r.value]);
        });
        $('[data-seat-choice]', sheet).hidden = false;
      } else if (q) {
        var price = seatPrice(q.interval);
        $('[data-seat-price]', sheet).textContent = price ? put(word('seat-price-' + q.interval), { price: money(price) }) : '';
        $('[data-seat-price]', sheet).hidden = !price;
        $('[data-seat-rest]', sheet).textContent = put(word('seat-rest-' + q.interval), Object.assign(span(q), { today: money(q.today_cents) }));
        $('[data-seat-credit]', sheet).hidden = !(q.credit_cents > 0);
        $('[data-seat-credit]', sheet).textContent = put(word('seat-credit'), { credit: money(q.credit_cents) });
        $('[data-seat-then]', sheet).textContent = price ? put(word('seat-then-' + q.interval), { price: money(price) }) : '';
        $('[data-seat-then]', sheet).hidden = !price;
        $('[data-seat-one]', sheet).hidden = false;
      }
      $('[data-seat-loading]', sheet).hidden = true;
      // Add buys only what the sheet shows today's amount for, and never a second seat while one is being bought.
      var today = $(choice ? '[data-seat-today-both]' : '[data-seat-rest]', sheet).textContent;
      addButton.disabled = buying || !q || today.indexOf(money(q.today_cents)) < 0;
    }
    var asked = choice ? ['month', 'year'] : ['month'];
    var mine = ++seatOpening;
    Promise.all(asked.map(function (i) { return billing({ action: 'seat_quote', interval: i }); })).then(function (answers) {
      if (mine !== seatOpening || !sheet.open) return;
      var noPlan = false;
      answers.forEach(function (r, k) {
        if (r && r.status === 200 && r.json && typeof r.json.today_cents === 'number') quotes[asked[k]] = withConfirm(r.json);
        if (r && r.status === 409 && r.json && r.json.error === 'no_plan') noPlan = true;
      });
      // A choice with one amount not worked out: the other, whose amount shows, is the one chosen.
      if (choice && !quotes[picked()]) {
        var other = quotes.month ? 'month' : quotes.year ? 'year' : null;
        var radio = other && sheet.querySelector('input[name="interval"][value="' + other + '"]');
        if (radio) radio.checked = true;
      }
      draw();
      if (noPlan) sayIn('noplan'); else if (!quotes[picked()]) sayIn('failed');
    });
    [].slice.call(sheet.querySelectorAll('input[name="interval"]')).forEach(function (r) { r.onchange = draw; });
    var cancelButton = sheet.querySelector('[data-seat-cancel]');
    // While a seat is being bought the sheet stays: Esc and Cancel do nothing (its answer still lands if it closes).
    sheet.oncancel = function (e) { if (buying) e.preventDefault(); };
    addButton.onclick = function () {
      var q = quotes[picked()];
      if (!q || buying) return;
      buying = true;
      draw();
      if (cancelButton) cancelButton.disabled = true;
      sayIn('');
      billing({ action: 'seat_add', interval: q.interval, expect_cents: q.today_cents, proration_date: q.proration_date, confirm: q.confirm }).then(function (r) {
        buying = false;
        if (cancelButton) cancelButton.disabled = false;
        if (r && r.status === 200 && r.json && r.json.added === true) {
          sheet.close('added');
          loadSeats();
          then();
          return;
        }
        var error = r && r.json && r.json.error;
        if (r && r.status === 409 && error === 'changed' && typeof r.json.today_cents === 'number') {
          // The new amount is shown; nothing is charged until it is confirmed.
          quotes[q.interval] = withConfirm(r.json);
          draw();
          sayIn('changed');
          return;
        }
        draw();
        sayIn(r && r.status === 402 ? 'card' : error === 'no_plan' ? 'noplan' : 'failed');
        if (error === 'quote_old') addSeat(email, then, forMember);
      });
    };
    sheet.returnValue = '';
    if (!sheet.open) sheet.showModal();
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

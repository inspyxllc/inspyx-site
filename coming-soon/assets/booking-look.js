/* "How your page looks" on the booking page settings (Ro, 2026-12-26): the booking page wears the look of the
   inspector's own website, or copies the booking form that website already has, or stays plain. The booking-look
   function (inspyx-mobile, backend/supabase/functions/booking-look) reads the website and keeps the choice; this card
   shows what it found and sends each choice as it is made, apart from the page's own Save.
   Until that function answers (or for a member it doesn't serve) the card stays hidden. This file says no words. */
(function () {
  'use strict';
  var card = document.querySelector('[data-look]'), auth = window.InspyxAuth;
  if (!card || !auth) return;
  // A reading of their website may take a minute and a half: its pages, then the model that reads the prices along.
  var DEADLINE = 120000, HEX = /^#[0-9a-f]{6}$/i;
  var $ = function (sel, el) { return (el || card).querySelector(sel); };
  var all = function (sel, el) { return [].slice.call((el || card).querySelectorAll(sel)); };
  var tpl = function (name) { return document.querySelector('template[data-t="' + name + '"]').content; };
  var word = function (key, q) { return $('[data-w="' + key + '"]', tpl('look-words')).textContent.replace('{q}', function () { return q; }); };
  var now = null, busy = false, waits = 0, timer = null, readAt = null, reads = false;

  var site = $('[data-look-website]');
  var shortOf = function (url) { return String(url || '').replace(/^https?:\/\//, '').replace(/\/$/, ''); };
  function say(which) { all('[data-look-say]').forEach(function (el) { el.hidden = el.getAttribute('data-look-say') !== which; }); }

  function draw() {
    var on = now.look || {}, found = !!now.look && !now.reading;
    $('[data-look-found]').hidden = !found;
    all('[data-look-go]').forEach(function (el) { el.hidden = (el.getAttribute('data-look-go') === 'again') !== found; });
    if (found) {
      $('[data-look-address]').textContent = String(now.address || '').replace(/^https?:\/\/(www\.)?/, '');
      var colors = { top: on.header && on.header.bg, btn: on.button && on.button.bg, page: on.page && on.page.bg };
      all('[data-look-c]').forEach(function (i) { var c = colors[i.getAttribute('data-look-c')]; i.style.backgroundColor = HEX.test(c) ? c : ''; });
      $('[data-look-logo]').hidden = !!now.logo;
    }
    var state = now.reading ? 'reading' : now.status && now.status !== 'ok' ? now.status : !now.look ? 'none' : '';
    all('[data-look-state]').forEach(function (el) { el.hidden = el.getAttribute('data-look-state') !== state; });
    all('[data-look-mode]').forEach(function (r) {
      r.checked = r.value === now.mode;
      r.disabled = busy || (r.value === 'copy' && !now.form);
    });
    $('[data-look-why="other"]').hidden = !!now.form || !now.other;
    $('[data-look-other]').textContent = now.other || '';
    $('[data-look-why="none"]').hidden = !!now.form || !!now.other || !found;
    all('[data-look-again], [data-own-add]').forEach(function (b) { b.disabled = busy || now.reading === true; });

    drawOffer();
    var list = $('[data-look-list]'), questions = now.form ? now.form.questions : [];
    $('[data-look-questions]').hidden = !(now.form && now.mode === 'copy');
    list.textContent = '';
    questions.forEach(function (q) {
      if (q.swap) return;
      var li = tpl('look-question').firstElementChild.cloneNode(true), c = $('[data-on]', li);
      $('[data-label]', li).textContent = q.label;
      c.checked = q.on; c.disabled = busy || q.needed;
      $('[data-why="needed"]', li).hidden = !q.needed;
      $('[data-why="sometimes"]', li).hidden = q.needed || !q.sometimes;
      c.addEventListener('change', function () {
        var switched = {};
        now.form.questions.forEach(function (x) { if (!x.needed) switched[x.id] = x.id === q.id ? c.checked : x.on; });
        send({ action: 'set', switched: switched }, function (n) { n.form.questions.forEach(function (x) { if (x.id === q.id) x.on = c.checked; }); });
      });
      list.appendChild(li);
    });
    var changes = $('[data-look-changes]'), said = {}, dropped = (now.form ? now.form.dropped : []).slice();
    questions.forEach(function (q) { if (q.swap) dropped.push({ label: q.label, why: q.swap }); });
    changes.textContent = '';
    dropped.forEach(function (d) {
      if (d.why === 'texts' && said.texts) return;
      said[d.why] = true;
      var li = document.createElement('li'); li.textContent = word(d.why, d.label); changes.appendChild(li);
    });
    $('[data-look-dropped]').hidden = dropped.length === 0;

    var own = $('[data-look-own-list]');
    own.textContent = '';
    (now.own || []).forEach(function (q) {
      var li = tpl('look-own').firstElementChild.cloneNode(true), b = $('[data-remove]', li);
      $('[data-label]', li).textContent = q.label; $('[data-must]', li).hidden = !q.required;
      b.disabled = busy;
      b.addEventListener('click', function () { send({ action: 'set', own: now.own.filter(function (x) { return x.id !== q.id; }) }); });
      own.appendChild(li);
    });
    see();
    if (made) install();
  }
  /* What came over from their website into their account and onto their page, and what the site gives no set price for. */
  var money = function (c) { return '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0 }); };
  var day = function (iso) { return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }); };
  function dayOff(c) {
    var span = c.split('/');
    if (span.length !== 2) return word('d-' + c, '');
    return span[0] === span[1] ? day(span[0]) : day(span[0]) + ' – ' + day(span[1]);
  }
  function drawOffer() {
    var o = now.offer, box = $('[data-offer]'), lines = [];
    if (o && !now.reading) {
      var mains = o.services.filter(function (s) { return !s.under; });
      if (!o.prices && mains.length) lines.push(word('o-own-prices', ''));
      if (o.prices) o.discounts.forEach(function (d) { lines.push(word('o-codes', d.code + ' (' + (d.kind === 'percent' ? d.value / 100 + '%' : money(d.value)) + ')')); });
      if (!o.hours && o.week) lines.push(word('o-own-hours', ''));
      if (o.closed.length) lines.push(word('o-closed', o.closed.map(dayOff).join(', ')));
      o.extras.forEach(function (x) { lines.push(word('o-extra', x.name + ': ' + money(x.cents))); });
      if (o.fees.length) lines.push(word('o-fees', ''));
      var told = [];
      ['areas', 'faq', 'reviews'].forEach(function (k) { if (o[k]) told.push(word('t-' + k, o[k])); });
      if (o.about) told.push(word('t-about', ''));
      if (told.length) lines.push(word('o-told', told.join(', ')));
      if (o.contact) lines.push(word('o-contact', ''));
    }
    var put = function (ul, list) { ul.textContent = ''; list.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }); };
    var shown = !!o && !now.reading, priced = shown && o.prices ? o.services : [];
    prove();
    $('[data-look-changed]').hidden = !(now.changed && !now.reading);
    box.hidden = lines.length === 0;
    // What to look at first: what the two readings didn't both state.
    var checks = $('[data-offer-check]');
    checks.textContent = '';
    (shown ? o.check || [] : []).forEach(function (c) {
      var li = tpl('look-check').firstElementChild.cloneNode(true);
      $('[data-what]', li).textContent = c.what;
      $('[data-at="' + (c.at === 'hours' ? 'hours' : 'prices') + '"]', li).hidden = false;
      checks.appendChild(li);
    });
    $('[data-offer-check-box]').hidden = !checks.firstChild;
    // Each price as it now stands in their price list, by size where the website has sizes.
    var rows = $('[data-offer-prices]'), feet = function (n) { return Number(n).toLocaleString('en-US'); };
    rows.textContent = '';
    priced.forEach(function (s) {
      var tr = tpl('look-price').firstElementChild.cloneNode(true), cell = $('[data-price]', tr);
      $('[data-name]', tr).textContent = s.name;
      $('[data-addon]', tr).hidden = !s.under;
      $('[data-flag]', tr).hidden = !s.check;
      var sizes = (s.tiers || []).map(function (t) {
        return (t.to === null ? word('p-over', feet(t.from - 1)) : t.from === null ? word('p-upto', feet(t.to)) : word('p-span', feet(t.from) + ' – ' + feet(t.to))) + ': ' + money(t.cents);
      });
      (sizes.length ? sizes : [money(s.cents)]).forEach(function (t) { var line = document.createElement('span'); line.textContent = t; cell.appendChild(line); });
      // What changes the price (an older home, a crawlspace, travel): said under it, so nothing brought over is out of sight.
      (s.adds || []).forEach(function (t) { var line = document.createElement('span'); line.className = 'bkl-adds'; line.textContent = t; cell.appendChild(line); });
      // The website's own words for the price, so a price under the wrong name or size shows at a glance.
      (s.said || []).forEach(function (t) { var line = document.createElement('span'); line.className = 'bkl-said'; line.textContent = word('p-said', t); cell.appendChild(line); });
      $('[data-long]', tr).textContent = s.minutes % 60 === 0 ? word('m-h', s.minutes / 60) : s.minutes > 60 ? word('m-h', Math.floor(s.minutes / 60)) + ' ' + word('m-min', s.minutes % 60) : word('m-min', s.minutes);
      rows.appendChild(tr);
    });
    $('[data-offer-prices-box]').hidden = priced.length === 0;
    $('[data-offer-untimed]').hidden = !(priced.length && o.untimed > 0);
    // The week, days with the same hours said once.
    var hours = shown && o.hours && o.week ? weekLines(o.week) : [];
    put($('[data-offer-hours]'), hours);
    $('[data-offer-hours-box]').hidden = hours.length === 0;
    $('[data-offer-nohours]').hidden = !(shown && !o.week && lines.length > 0);
    var usual = shown && o.hours && o.usual ? ['perDay', 'noticeHours', 'daysAhead'].filter(function (k) { return o.usual[k]; }).map(function (k) { return word('u-' + k, ''); }) : [];
    $('[data-offer-usual]').hidden = usual.length === 0;
    $('[data-offer-usual]').textContent = usual.length ? word('u-lead', usual.join(word('u-and', ''))) : '';
    $('[data-offer-rest]').hidden = lines.length === 0 || (priced.length === 0 && hours.length === 0);
    turn();
    put($('[data-offer-list]'), lines);
    // What has no set price on their website, apart from amounts that read as something other than a price.
    var all = o && !now.reading ? o.left : [], what = function (l) { return l.what; };
    var left = all.filter(function (l) { return l.why !== 'unclear'; }).map(what), skipped = all.filter(function (l) { return l.why === 'unclear'; }).map(what);
    $('[data-offer-left-box]').hidden = left.length === 0;
    put($('[data-offer-left]'), left);
    $('[data-offer-skipped-box]').hidden = skipped.length === 0;
    put($('[data-offer-skipped]'), skipped);
  }
  /* A website not shown to be theirs yet: a code to an address it shows, or their booking button on it. */
  var another = false;
  function prove() {
    var on = !!now.unproven && !now.reading, p = now.prove || { mails: [], sent: null }, link = document.querySelector('[data-link]');
    $('[data-look-unproven]').hidden = !on;
    if (!on) { another = false; return; }
    var step = p.sent && !another ? 'sent' : p.mails.length ? 'ask' : 'none';
    ['ask', 'sent', 'none'].forEach(function (k) { $('[data-prove="' + k + '"]').hidden = k !== step; });
    $('[data-prove="or"]').hidden = step === 'none';
    $('[data-prove="save"]').hidden = !link || !link.hidden;
    if (p.sent) $('[data-prove-to]').textContent = p.sent.to;
    var box = $('[data-prove-mails]');
    box.textContent = '';
    p.mails.forEach(function (m) {
      var b = tpl('look-mail').firstElementChild.cloneNode(true);
      $('[data-mail]', b).textContent = m; b.disabled = busy;
      b.addEventListener('click', function () { send({ action: 'prove', to: m }).then(function (done) { if (done) { another = false; draw(); $('[data-prove-code]').value = ''; $('[data-prove-code]').focus(); } }); });
      box.appendChild(b);
    });
    $('[data-prove-go]').disabled = busy;
  }
  function tryCode() {
    var code = $('[data-prove-code]').value.trim();
    if (!code || busy) return;
    // The right code makes it theirs; reading it again is what brings everything over.
    send({ action: 'code', code: code }).then(function (done) { if (done && !now.unproven) send({ action: 'read' }, function (n) { n.reading = true; }); });
  }
  $('[data-prove-go]').addEventListener('click', tryCode);
  $('[data-prove-code]').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tryCode(); } });
  $('[data-prove-again]').addEventListener('click', function () { another = true; say(''); prove(); });
  /* What the website is made with opens that maker's steps in "Put it on your website", unless they picked one. */
  var made = document.querySelector('[data-made]'), picked = false;
  if (made) made.addEventListener('change', function (e) { if (e.isTrusted) picked = true; });
  function install() {
    document.querySelector('[data-embed-found]').hidden = !now.linked;
    if (picked || !now.builder || made.value === now.builder || !made.querySelector('option[value="' + now.builder + '"]')) return;
    made.value = now.builder;
    made.dispatchEvent(new Event('change'));
  }
  /* "08:00" as "8 AM"; a week as lines, days that share their hours said together. */
  function clock(t) {
    var h = Number(t.slice(0, 2)), m = t.slice(3, 5);
    return (h % 12 || 12) + (m === '00' ? '' : ':' + m) + (h < 12 ? ' AM' : ' PM');
  }
  function weekLines(week) {
    var name = function (d) { return new Date(Date.UTC(2024, 0, d)).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }); };
    var by = {}, out = [];
    week.forEach(function (w) { (by[w.day] = by[w.day] || []).push(clock(w.from) + word('h-to', '') + clock(w.to)); });
    for (var d = 1; d <= 7; d++) {
      var said = by[d] ? by[d].join(', ') : word('h-closed', ''), last = out[out.length - 1];
      if (last && last.said === said) last.to = d; else out.push({ from: d, to: d, said: said });
    }
    return out.map(function (g) { return (g.from === g.to ? name(g.from) : name(g.from) + word('h-to', '') + name(g.to)) + ': ' + g.said; });
  }
  /* One tap turns the page on, once they have looked: the page's own switch, saved by the page's own form. */
  var onBox = document.querySelector('[data-f="on"]');
  function turn() {
    var o = now && now.offer, ready = !!o && !now.reading && (o.prices || o.hours) && !!onBox && !onBox.checked && !onBox.disabled;
    $('[data-offer-turn]').hidden = !ready;
    $('[data-offer-off]').hidden = !ready;
  }
  $('[data-offer-on]').addEventListener('click', function () {
    if (!onBox || !onBox.form) return;
    onBox.checked = true;
    onBox.dispatchEvent(new Event('input', { bubbles: true }));
    if (onBox.form.requestSubmit) onBox.form.requestSubmit(); else onBox.form.dispatchEvent(new Event('submit', { cancelable: true }));
    turn();
  });
  if (onBox) onBox.addEventListener('change', function () { if (now) turn(); });

  /* The page itself, as they'd see it with this choice: only once it is on, at the address it has. */
  function see() {
    var a = $('[data-look-see]'), link = document.querySelector('[data-link]'), at = document.querySelector('[data-link-a]');
    var on = !!link && !link.hidden && /^https:\/\/gablewalk\.com\/book\/[a-z0-9-]+$/.test(at.href) && now;
    a.hidden = !on;
    if (on) a.href = at.href.replace('https://gablewalk.com', '') + '?as=' + now.mode;
  }

  /* [guess]: the choice shown at once, while it is being kept; taken back if it can't be. */
  function send(body, guess) {
    if (busy) return Promise.resolve();
    var before = now;
    if (guess) { now = JSON.parse(JSON.stringify(now)); guess(now); }
    // A website that doesn't say where it is has this computer's time zone.
    try { body.zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* none */ }
    busy = true; say('');
    if (now) draw();
    return auth.ask('booking-look', body, DEADLINE).then(function (r) {
      if (r === null) { window.location.replace('/signin'); return; }
      if (r.status === 200 && r.json && typeof r.json.mode === 'string') {
        now = r.json;
        card.hidden = false;
        // Only what was kept is put in the box: a mistyped address stays there to be put right.
        if (body.action !== 'get' || document.activeElement !== site) site.value = shortOf(now.website || now.address);
        all('[data-look-only]', document).forEach(function (el) { el.hidden = false; });
        if (body.action === 'set') { say('saved'); setTimeout(function () { $('[data-look-say="saved"]').hidden = true; }, 2500); }
        if (now.reading) later(); else waits = 0;
        // A reading fills the form below with the hours it found, without a reload.
        if (now.readAt && now.readAt !== readAt) { if (readAt !== null || body.action !== 'get' || reads) document.dispatchEvent(new Event('gablewalk:website-read')); readAt = now.readAt; }
        if (now.reading) reads = true;
        return true;
      }
      if (body.action !== 'get') say(r.status === 429 ? (r.json && r.json.error === 'limit' ? 'limit' : body.action === 'prove' ? 'wait' : 'slow') : r.status === 410 ? 'gone' : r.json && r.json.error === 'code' ? 'code' : r.json && r.json.error === 'email' ? 'email' : r.status === 400 && r.json && (r.json.error === 'website' || r.json.error === 'own') ? r.json.error : 'failed');
    }, function () { if (body.action !== 'get') say('failed'); }).then(function (done) { busy = false; if (!done) { now = before; if (now && now.reading) later(); } if (now) draw(); return done; });
  }
  /* A website being read: asked again until it has been, for two minutes at most, also when one of the asks fails. */
  function later() {
    clearTimeout(timer);
    if (waits++ < 48) timer = setTimeout(function () { if (busy) later(); else send({ action: 'get' }); }, 2500);
  }

  all('[data-look-mode]').forEach(function (r) { r.addEventListener('change', function () { if (r.checked) send({ action: 'set', mode: r.value }, function (n) { n.mode = r.value; }); }); });
  function again() {
    var typed = site.value.trim();
    if (shortOf(typed) !== shortOf(now.website || now.address)) send({ action: 'set', website: typed });
    else if (typed) send({ action: 'read' }, function (n) { n.reading = true; });
  }
  $('[data-look-again]').addEventListener('click', again);
  $('[data-look-website]').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); again(); } });

  var own = function (k) { return $('[data-own="' + k + '"]'); };
  var listed = function () { return own('kind').value === 'pick' || own('kind').value === 'ticks'; };
  own('kind').addEventListener('change', function () { $('[data-own-options]').hidden = !listed(); });
  $('[data-own-add]').addEventListener('click', function () {
    var q = { label: own('label').value.trim(), kind: own('kind').value, required: own('required').checked };
    if (listed()) q.options = own('options').value.split('\n').map(function (o) { return o.trim(); }).filter(Boolean);
    if (!q.label || (q.options && !q.options.length)) { say('own'); return; }
    send({ action: 'set', own: (now.own || []).concat([q]) }).then(function (done) {
      if (done) { own('label').value = ''; own('options').value = ''; own('required').checked = false; }
    });
  });
  // The page's address and switch can change under the link.
  var link = document.querySelector('[data-link]');
  if (link && window.MutationObserver) new MutationObserver(function () { if (now) { see(); turn(); prove(); } }).observe(link, { attributes: true, subtree: true });
  if (auth.stored && auth.stored()) send({ action: 'get' });
})();

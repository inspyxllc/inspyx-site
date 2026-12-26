/* "How your page looks" on the booking page settings (Ro, 2026-12-26): the booking page wears the look of the
   inspector's own website, or copies the booking form that website already has, or stays plain. The booking-look
   function (inspyx-mobile, backend/supabase/functions/booking-look) reads the website and keeps the choice; this card
   shows what it found and sends each choice as it is made, apart from the page's own Save.
   Until that function answers (or for a member it doesn't serve) the card stays hidden. This file says no words. */
(function () {
  'use strict';
  var card = document.querySelector('[data-look]'), auth = window.InspyxAuth;
  if (!card || !auth) return;
  var DEADLINE = 60000, HEX = /^#[0-9a-f]{6}$/i;
  var $ = function (sel, el) { return (el || card).querySelector(sel); };
  var all = function (sel, el) { return [].slice.call((el || card).querySelectorAll(sel)); };
  var tpl = function (name) { return document.querySelector('template[data-t="' + name + '"]').content; };
  var word = function (key, q) { return $('[data-w="' + key + '"]', tpl('look-words')).textContent.replace('{q}', q); };
  var now = null, busy = false, waits = 0;

  var site = $('[data-look-website]');
  var shortOf = function (url) { return String(url || '').replace(/^https?:\/\//, '').replace(/\/$/, ''); };
  function say(which) { all('[data-look-say]').forEach(function (el) { el.hidden = el.getAttribute('data-look-say') !== which; }); }

  function draw() {
    var on = now.look || {}, found = !!now.look && !now.reading;
    $('[data-look-found]').hidden = !found;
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
  }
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
        return true;
      }
      if (body.action !== 'get') say(r.status === 429 ? 'slow' : r.status === 400 && r.json && (r.json.error === 'website' || r.json.error === 'own') ? r.json.error : 'failed');
    }, function () { if (body.action !== 'get') say('failed'); }).then(function (done) { busy = false; if (!done) now = before; if (now) draw(); return done; });
  }
  /* A website being read: asked again until it has been, for a minute at most. */
  function later() { if (waits++ < 12) setTimeout(function () { send({ action: 'get' }); }, 5000); }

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
  if (link && window.MutationObserver) new MutationObserver(function () { if (now) see(); }).observe(link, { attributes: true, subtree: true });
  if (auth.stored && auth.stored()) send({ action: 'get' });
})();

/* The stage on a product page (2026-12-22; written by tools/build_show.py): turns the 3D phone with a finger or the
   mouse, and its chips change what the phone and the cards show. A "call" stage replays one exchange on a screen drawn
   in the page; a "recordings" stage plays one recording of the app. It says no word of its own: every line it shows is
   already in the page. Without it the page shows the first one, still. The voice reports page has its own script
   (assets/show.js), whose turning this repeats. */
(function () {
  'use strict';
  var root = document.querySelector('.sh-set');
  if (!root) return;
  var stage = root.querySelector('.sh-stage'), tilt = root.querySelector('.sh-tilt'), chips = root.querySelector('.sh-chips');
  var face = root.querySelector('.sh-face'), video = face.querySelector('video');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var buttons = chips ? [].slice.call(chips.children) : [];   // one recording has no chips
  var stopped = still.matches, onScreen = !('IntersectionObserver' in window), loaded = false, shownAt = 0, moved = false, pressed = null;

  var pp = document.createElement('button');
  pp.type = 'button'; pp.className = 'sh-pp';
  face.appendChild(pp);

  // ---- what plays on the phone: go() starts or resumes it, halt() holds it, pick(n) changes it, held() says which
  var screen;
  if (video) {
    var source = video.querySelector('source');
    var start = function () { loaded = true; var p = video.play(); if (p) p.catch(mark); };   // refused: the poster stays
    screen = {
      name: 'recording',
      held: function () { return video.paused; },
      go: start,
      halt: function () { video.pause(); },
      pick: function (n) {
        // The name comes from the page, so it is encoded: it can only ever be a file's name in this folder.
        var key = encodeURIComponent(buttons[n].getAttribute('data-key'));
        video.pause();
        video.poster = '/assets/show/' + key + '-poster.jpg';
        video.setAttribute('aria-label', 'Screen recording of the Gablewalk app: ' + buttons[n].getAttribute('data-shows'));
        source.src = '/assets/show/' + key + '.mp4';
        video.load();
        mark();
        if (!stopped) start();
      }
    };
    video.muted = true;
    video.addEventListener('play', mark);
    video.addEventListener('pause', mark);
    video.addEventListener('click', toggle);
    // A loop that sticks at its end is started over: at once if it ended, or after half a second of waiting there.
    var stuck = 0;
    var over = function () { if (!stopped) { video.currentTime = 0; start(); } };
    var wait = function () {
      if (stuck || video.paused || !video.duration || video.currentTime <= video.duration - 0.6) return;
      var at = video.currentTime;
      stuck = setTimeout(function () { stuck = 0; if (!video.paused && video.currentTime === at) over(); }, 500);
    };
    video.addEventListener('ended', over);
    video.addEventListener('waiting', wait);
    video.addEventListener('stalled', wait);
  } else {
    var talk = face.querySelector('.sh-screen'), caller = talk.querySelector('.sc-caller'), mia = talk.querySelector('.sc-mia');
    var time = talk.querySelector('.sc-time'), seconds = 0, clock = 0, timers = [], running = false;
    var asks = root.querySelectorAll('.sh-ask .sh-v'), answers = root.querySelectorAll('.sh-say .sh-v');
    var clear = function () { timers.forEach(clearTimeout); timers = []; };
    var later = function (ms, f) { timers.push(setTimeout(f, ms)); };
    // One round: the caller's bubble, then Mia's, held to be read, then again.
    var round = function () {
      clear();
      talk.classList.add('sc-live'); talk.classList.remove('sc-one', 'sc-two');
      later(350, function () { talk.classList.add('sc-one'); });
      later(1700, function () { talk.classList.add('sc-two'); });
      later(6200, round);
    };
    screen = {
      name: 'call',
      held: function () { return !running; },
      go: function () {
        if (running) return;
        running = true; talk.classList.remove('sc-paused');
        clock = setInterval(function () { seconds++; time.textContent = Math.floor(seconds / 60) + ':' + ('0' + seconds % 60).slice(-2); }, 1000);
        round(); mark();
      },
      halt: function () {
        running = false; clear(); clearInterval(clock);
        talk.classList.add('sc-paused'); mark();
      },
      pick: function (n) {
        caller.textContent = asks[n].textContent; mia.textContent = answers[n].textContent;
        if (running) round(); else talk.classList.remove('sc-live', 'sc-one', 'sc-two');   // held: the whole exchange
      }
    };
    face.addEventListener('click', function (e) { if (e.target !== pp) toggle(e); });
  }

  function mark() {
    face.classList.toggle('sh-paused', screen.held());
    pp.setAttribute('aria-label', (screen.held() ? 'Play the ' : 'Pause the ') + screen.name);
  }
  function toggle(e) {
    if (e.detail && moved) return;   // that was a drag, not a tap
    stopped = !screen.held();
    if (stopped) screen.halt(); else screen.go();
  }
  pp.addEventListener('click', toggle);
  mark();

  // ---- the chips: each shows its own words on the cards and its own exchange or recording on the phone
  function play() {
    if (still.matches) return;
    stage.classList.remove('sh-play'); void stage.offsetWidth; stage.classList.add('sh-play');
  }
  buttons.forEach(function (b, n) {
    b.addEventListener('click', function () {
      if (n === shownAt) { play(); return; }
      shownAt = n;
      buttons.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      [].forEach.call(root.querySelectorAll('.sh-text'), function (t) {
        [].forEach.call(t.children, function (v, i) {
          v.classList.toggle('sh-other', i !== n);
          if (i === n) v.removeAttribute('aria-hidden'); else v.setAttribute('aria-hidden', 'true');
        });
      });
      // The recordings' cards: this one's are seen; one with none leaves the phone alone on the stage.
      var groups = root.querySelectorAll('.sh-group');
      [].forEach.call(groups, function (g, i) {
        g.classList.toggle('sh-other', i !== n);
        if (i === n) g.removeAttribute('aria-hidden'); else g.setAttribute('aria-hidden', 'true');
      });
      if (groups.length) root.classList.toggle('sh-bare', !groups[n].children.length);
      screen.pick(n);
      play();
    });
  });
  if (chips) chips.hidden = false;

  // ---- turning the stage: ±28 degrees sideways, ±12 up and down
  var from = null, turning = false;
  var clamp = function (v, m) { return Math.max(-m, Math.min(m, v)); };
  function turn(x, y) {
    var ry = clamp(x, 28);
    tilt.style.setProperty('--ry', ry.toFixed(2) + 'deg'); tilt.style.setProperty('--rx', clamp(y, 12).toFixed(2) + 'deg');
    tilt.style.setProperty('--sc', (1 - Math.abs(ry) / 28 * 0.14).toFixed(3));
  }
  function rest() {
    from = null; turning = false;
    stage.classList.remove('sh-drag', 'sh-near'); stage.classList.add('sh-back');
    // Read first: Chrome else leaves an empty attribute behind what the script set.
    if (tilt.hasAttribute('style')) tilt.removeAttribute('style');
  }
  stage.addEventListener('pointerdown', function (e) {
    pressed = { x: e.clientX, y: e.clientY }; moved = false;
    if (e.button) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId };
    stage.classList.remove('sh-back', 'sh-near');
  });
  stage.addEventListener('pointermove', function (e) {
    if (pressed && Math.abs(e.clientX - pressed.x) + Math.abs(e.clientY - pressed.y) > 8) moved = true;
    if (from && e.pointerId === from.id) {
      var dx = e.clientX - from.x, dy = e.clientY - from.y;
      // Only a mostly sideways drag turns it, so a finger moving up or down scrolls the page as ever.
      if (!turning) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
        turning = true; stage.classList.add('sh-drag');
        try { stage.setPointerCapture(e.pointerId); } catch (x) { /* gone */ }
      }
      turn(dx * 0.18, -dy * 0.12);
    } else if (e.pointerType === 'mouse' && !still.matches) {
      var box = stage.getBoundingClientRect();
      stage.classList.remove('sh-back'); stage.classList.add('sh-near');
      turn(((e.clientX - box.left) / box.width - 0.5) * 14, (0.5 - (e.clientY - box.top) / box.height) * 8);
    }
  });
  ['pointerup', 'pointercancel'].forEach(function (t) { window.addEventListener(t, function () { pressed = null; }); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { stage.addEventListener(t, function () { if (from) rest(); }); });
  stage.addEventListener('pointerleave', function () { if (!turning) rest(); });
  stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
  // Safari shows a press (:active) on a touch screen only where something listens for the touch.
  document.addEventListener('touchstart', function () {}, { passive: true });

  if (onScreen) { if (!stopped) screen.go(); return; }
  // ---- nothing is fetched or played until the stage is on the screen, and it rests while it is off it
  var played = false;
  new IntersectionObserver(function (es) {
    var on = es[es.length - 1].isIntersecting;
    stage.classList.toggle('sh-off', !on);
    if (on) { if (!stopped && screen.held()) screen.go(); } else if (onScreen) screen.halt();
    onScreen = on;
    if (on && !played) { played = true; play(); }
  }, { threshold: 0.15 }).observe(stage);
})();

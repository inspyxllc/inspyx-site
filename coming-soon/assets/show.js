/* A page that shows Spex working (2026-12-21): turns the 3D stage with a finger or the mouse, puts a chip for each row
   of the page's sample table under it, puts that row's recording on the phone, plays and pauses
   it, and pops the chat bubbles in as they come into view. It says no word of its
   own: every line it shows is read from the table already on the page. Without it the page shows the first row. */
(function () {
  'use strict';
  var stage = document.querySelector('.sh-stage'), chips = document.querySelector('.sh-chips');
  if (!stage || !chips) return;
  var tilt = stage.querySelector('.sh-tilt');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---- the rows: a chip for each; pressing one plays it on the cards
  var rows = [].map.call(document.querySelectorAll('#sample-findings ~ .table-wrap tbody tr'), function (tr) {
    var row = [].map.call(tr.querySelectorAll('td'), function (td) { return td.textContent; });
    row.key = tr.getAttribute('data-key'); row.shows = tr.getAttribute('data-shows');
    return row;
  }).filter(function (r) { return r.length === 3; });
  var words = [].slice.call(stage.querySelectorAll('.sh-words'));
  // The other rows' words lie unseen under each card's words, so a card is as tall as its longest.
  words.forEach(function (p, i) {
    rows.forEach(function (r) {
      var size = document.createElement('p'); size.className = 'sh-size'; size.setAttribute('aria-hidden', 'true'); size.textContent = r[i];
      p.parentNode.appendChild(size);
    });
  });
  function play() {
    if (still.matches) return;
    stage.classList.remove('sh-play'); void stage.offsetWidth; stage.classList.add('sh-play');
  }
  var buttons = rows.map(function (r, n) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'sh-chip'; b.textContent = r[0]; b.setAttribute('aria-pressed', n === 0 ? 'true' : 'false');
    b.addEventListener('click', function () {
      buttons.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      words.forEach(function (p, i) { p.textContent = r[i]; });
      play();
      film(r);
    });
    chips.appendChild(b);
    return b;
  });

  // ---- the recording on the phone: a tap on the screen, or its button, pauses and plays it
  var video = stage.querySelector('video'), stopped = false, pressed = null, moved = false;
  var pp = document.createElement('button');
  pp.type = 'button'; pp.className = 'sh-pp';
  video.parentNode.appendChild(pp);
  function shown() {
    video.parentNode.classList.toggle('sh-paused', video.paused);
    pp.setAttribute('aria-label', video.paused ? 'Play the recording' : 'Pause the recording');
  }
  // Refused (as in Low Power Mode): the poster stays, with the play button on it.
  function start() { var p = video.play(); if (p) p.catch(shown); }
  function toggle(e) {
    if (e.detail && moved) return;   // that was a drag, not a tap
    stopped = !video.paused;
    if (stopped) video.pause(); else start();
  }
  video.addEventListener('play', shown);
  video.addEventListener('pause', shown);
  video.addEventListener('click', toggle);
  pp.addEventListener('click', toggle);
  // The row's own recording, from its start; one the visitor paused stays on its poster until played.
  var on = rows.length ? rows[0].key : '';
  function film(r) {
    if (!r.key || r.key === on) return;
    on = r.key;
    video.pause();
    video.poster = '/assets/show/' + r.key + '-poster.jpg';
    video.setAttribute('aria-label', r.shows);
    video.querySelector('source').src = '/assets/show/' + r.key + '.mp4';
    video.load();
    if (!stopped) start(); else shown();
  }
  video.muted = true;
  stopped = still.matches;   // less motion asked for: the poster, and nothing loaded, until the visitor presses play
  shown();
  // A loop that sticks at its end is started over: at once if it ended, or after half a second of waiting there.
  var stuck = 0;
  var atEnd = function () { return video.duration && video.currentTime > video.duration - 0.6; };
  var over = function () { if (!stopped) { video.currentTime = 0; start(); } };
  var wait = function () {
    if (stuck || video.paused || !atEnd()) return;
    var at = video.currentTime;
    stuck = setTimeout(function () { stuck = 0; if (!video.paused && video.currentTime === at) over(); }, 500);
  };
  video.addEventListener('ended', over);
  video.addEventListener('waiting', wait);
  video.addEventListener('stalled', wait);
  stage.addEventListener('pointerdown', function (e) { pressed = { x: e.clientX, y: e.clientY }; moved = false; });
  stage.addEventListener('pointermove', function (e) { if (pressed && Math.abs(e.clientX - pressed.x) + Math.abs(e.clientY - pressed.y) > 8) moved = true; });
  ['pointerup', 'pointercancel'].forEach(function (t) { window.addEventListener(t, function () { pressed = null; }); });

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
    ['--ry', '--rx', '--sc'].forEach(function (p) { tilt.style.removeProperty(p); });
  }
  stage.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId };
    stage.classList.remove('sh-back', 'sh-near');
  });
  stage.addEventListener('pointermove', function (e) {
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
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { stage.addEventListener(t, function () { if (from) rest(); }); });
  stage.addEventListener('pointerleave', function () { if (!turning) rest(); });
  stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
  // Safari shows a press (:active) on a touch screen only where something listens for the touch.
  document.addEventListener('touchstart', function () {}, { passive: true });

  if (!('IntersectionObserver' in window)) { if (!stopped) start(); return; }
  // ---- the recording is fetched and started only as the stage comes within 300 px of the screen
  new IntersectionObserver(function (es, o) {
    if (!es[es.length - 1].isIntersecting) return;
    o.disconnect(); if (!stopped) start();
  }, { rootMargin: '300px 0px' }).observe(stage);
  // ---- the float rests while the stage is off the screen; the first row plays as the stage is first seen
  var played = false, seen = false;
  new IntersectionObserver(function (es) {
    var on = es[es.length - 1].isIntersecting;
    stage.classList.toggle('sh-off', !on);
    if (on) { if (!stopped && video.paused) start(); } else if (seen) video.pause();   // not before it was ever on screen
    seen = on;
  }).observe(stage);
  new IntersectionObserver(function (es, o) {
    if (played || !es[es.length - 1].isIntersecting) return;
    played = true; o.disconnect(); play();
  }, { threshold: 0.2 }).observe(stage);

  // ---- the chat: each exchange pops in as it is scrolled to
  var chat = document.querySelector('.sh-chat');
  if (chat && !still.matches && chat.getBoundingClientRect().top > window.innerHeight) {
    chat.classList.add('sh-wait');
    new IntersectionObserver(function (es, o) {
      if (!es[es.length - 1].isIntersecting) return;
      o.disconnect(); chat.classList.remove('sh-wait'); chat.classList.add('sh-go');
    }, { threshold: 0.35 }).observe(chat);
  }
})();

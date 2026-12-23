/* Home page additions (2026-12-22): "Skip the story" lands at the tour at once, the tour's phones turn under a finger
   or the mouse (the turning of assets/show-set.js, copied, with smaller limits), one phone plays a recording of
   the app when asked, and the wall of recordings under the tour plays the one that is pressed, in its own phone.
   It says no word of its own: every label is in the page. */
(function () {
  'use strict';
  var root = document.documentElement;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hover = window.matchMedia('(hover: hover) and (pointer: fine)');

  // A plain link would glide, running the whole film past in about a second.
  var skip = document.querySelector('.hint-skip'), head = document.getElementById('tour-h');
  if (skip && head) skip.addEventListener('click', function (e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    root.setAttribute('data-arrive', '');   // home.css: no smooth scrolling while this is set
    head.scrollIntoView({ behavior: 'instant', block: 'start' });
    if (location.hash !== '#tour-h') history.pushState(null, '', '#tour-h');
    head.focus({ preventScroll: true });
    setTimeout(function () { root.removeAttribute('data-arrive'); }, 400);
  });

  // ---- turning: ±18 degrees sideways, ±8 up and down
  var clamp = function (v, m) { return Math.max(-m, Math.min(m, v)); };
  [].forEach.call(document.querySelectorAll('.tour-bd, .fw-bd'), function (stage) {
    var tilt = stage.querySelector('.tm-tilt'), from = null, turning = false;
    var wall = stage.classList.contains('fw-bd');   // the wall's phone does not turn at all with motion off
    if (!tilt) return;
    var turn = function (x, y) {
      tilt.style.setProperty('--ry', clamp(x, 18).toFixed(2) + 'deg');
      tilt.style.setProperty('--rx', clamp(y, 8).toFixed(2) + 'deg');
    };
    var rest = function () {
      from = null; turning = false;
      stage.classList.remove('tm-drag', 'tm-near');
      tilt.removeAttribute('style');
    };
    stage.addEventListener('pointerdown', function (e) {
      if (e.button || e.target.closest('button') || (wall && still.matches)) return;
      from = { x: e.clientX, y: e.clientY, id: e.pointerId };
      stage.classList.remove('tm-near');
    });
    stage.addEventListener('pointermove', function (e) {
      if (from && e.pointerId === from.id) {
        var dx = e.clientX - from.x, dy = e.clientY - from.y;
        // Only a mostly sideways drag turns it, so a finger moving up or down scrolls the page as ever.
        if (!turning) {
          if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
          turning = true; stage.classList.add('tm-drag');
          try { stage.setPointerCapture(e.pointerId); } catch (x) { /* gone */ }
        }
        turn(dx * 0.16, -dy * 0.1);
      } else if (e.pointerType === 'mouse' && hover.matches && !still.matches) {
        var b = stage.getBoundingClientRect();
        stage.classList.add('tm-near');
        turn(((e.clientX - b.left) / b.width - 0.5) * 10, (0.5 - (e.clientY - b.top) / b.height) * 6);
      }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { stage.addEventListener(t, function () { if (from) rest(); }); });
    stage.addEventListener('pointerleave', function () { if (!turning) rest(); });
    stage.addEventListener('dragstart', function (e) { e.preventDefault(); });
  });

  // ---- a recording on a phone: the video is made at the press, so nothing is fetched before it. `over` is told when
  // it ends, is paused or cannot play.
  var recording = function (phone, name, label, over) {
    var v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.setAttribute('aria-label', label);
    v.poster = '/assets/show/' + name + '-poster.jpg';
    v.src = '/assets/show/' + name + '.mp4';
    ['ended', 'pause', 'error'].forEach(function (t) { v.addEventListener(t, function () { over(v); }); });
    phone.appendChild(v);
    var p = v.play();
    if (p) p.catch(function () { over(v); });
    return v;
  };
  // A player: the still returns when the recording ends or is paused, and off the screen it stops.
  var player = function (box, phone, play) {
    var video = null;
    var back = function () {
      if (!video) return;
      var v = video; video = null;
      v.pause(); v.remove();
      box.classList.remove('tm-on');
      play.setAttribute('aria-label', 'Play the recording');
    };
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      if (!es[es.length - 1].isIntersecting) back();
    }).observe(box);
    return {
      playing: function () { return !!video; },
      stop: back,
      start: function (name, label) {
        back();
        box.classList.add('tm-on');
        play.setAttribute('aria-label', 'Pause the recording');
        video = recording(phone, name, label, function (v) { if (video === v) back(); });
      }
    };
  };

  // ---- the tour's recording
  var play = document.querySelector('.tour .tm-play');
  if (play) (function () {
    var bd = play.parentNode, one = player(bd, bd.querySelector('.tp'), play);
    play.addEventListener('click', function () {
      if (one.playing()) one.stop(); else one.start('spex-hey', play.getAttribute('data-shows'));
    });
    play.hidden = false;
  })();

  // ---- the wall: each row is a link to the page that carries its recording; here a press plays it in place
  var show = document.querySelector('.fw-show');
  if (!show) return;
  var rows = [].slice.call(document.querySelectorAll('.fw-row')), phone = show.querySelector('.tp'), img = phone.querySelector('img');
  var button = show.querySelector('.fw-play'), one = player(show, phone, button), current = null;
  var says = function (row) { return row.querySelector('b').textContent + '. ' + row.querySelector('span').textContent; };
  var select = function (row) {
    if (current === row) return;
    one.stop();
    if (current) current.removeAttribute('aria-current');
    current = row;
    row.setAttribute('aria-current', 'true');
    var poster = '/assets/show/' + row.getAttribute('data-rec') + '-poster.jpg';
    if (img.getAttribute('src') !== poster) img.setAttribute('src', poster);
    img.alt = says(row);
  };
  var start = function () { one.start(current.getAttribute('data-rec'), says(current)); };
  rows.forEach(function (row) {
    row.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      select(row);
      // On a narrow screen the phone stands above the rows: bring it into view.
      show.scrollIntoView({ behavior: still.matches ? 'instant' : 'smooth', block: 'nearest' });
      start();
    });
  });
  button.addEventListener('click', function () { if (one.playing()) one.stop(); else start(); });
  select(rows[0]);
  button.hidden = false;
})();

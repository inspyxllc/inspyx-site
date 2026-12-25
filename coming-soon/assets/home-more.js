/* Home page additions (2026-12-22): "Skip the story" lands at the tour at once, the tour's phones turn under a finger
   or the mouse (the turning of assets/show-set.js, copied, with smaller limits), and two phones play a recording of
   the app when asked. It says no word of its own: every label is in the page. */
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
  [].forEach.call(document.querySelectorAll('.tour-bd'), function (stage) {
    var tilt = stage.querySelector('.tm-tilt'), from = null, turning = false;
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
      if (e.button || e.target.closest('button')) return;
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

  // ---- the recordings: nothing is fetched before the press, and the still returns when one ends or is paused
  [].forEach.call(document.querySelectorAll('.tm-play'), function (play) {
    var bd = play.parentNode, phone = bd.querySelector('.tp'), video = null, file = '/assets/show/' + play.getAttribute('data-key');
    var back = function () {
      if (!video) return;
      var v = video; video = null;
      v.pause(); v.remove();
      bd.classList.remove('tm-on');
      play.setAttribute('aria-label', 'Play the recording');
    };
    play.addEventListener('click', function () {
      if (video) { back(); return; }
      var v = video = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'none';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.setAttribute('aria-label', play.getAttribute('data-shows'));
      v.poster = file + '-poster.jpg';
      v.src = file + '.mp4';
      ['ended', 'pause', 'error'].forEach(function (t) { v.addEventListener(t, function () { if (video === v) back(); }); });
      phone.appendChild(v);
      bd.classList.add('tm-on');
      play.setAttribute('aria-label', 'Pause the recording');
      var p = v.play();
      if (p) p.catch(function () { if (video === v) back(); });
    });
    play.hidden = false;
    // Off the screen it stops.
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      if (!es[es.length - 1].isIntersecting) back();
    }).observe(bd);
  });
})();

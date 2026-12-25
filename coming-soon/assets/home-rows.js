/* The home page's four videos: each plays silent while at least half of it is in view, pauses when it is not, and
   loops. One at a time may have sound. With motion off, or where the browser will not start one, a press plays it. */
(function () {
  'use strict';
  var small = window.matchMedia('(max-width: 719px)');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var items = Array.prototype.map.call(document.querySelectorAll('[data-row-video] .nr-media'), function (box) {
    var v = box.querySelector('video');
    var it = { box: box, v: v, pp: box.querySelector('.nv-pp'), big: box.querySelector('.nv-big'), hear: box.querySelector('.nv-hear'), seen: false, held: false, asked: still };
    v.muted = true;
    return it;
  });
  if (!items.length) return;
  function file(it, ext) { return '/assets/rows/' + it.v.getAttribute('data-name') + (small.matches ? '-phone' : '-wide') + ext; }
  function posters() { items.forEach(function (it) { it.v.poster = file(it, '.jpg'); if (it.v.getAttribute('src')) { it.v.src = file(it, '.mp4'); if (it.seen) play(it); } }); }
  function load(it) { if (!it.v.getAttribute('src')) { it.v.preload = 'auto'; it.v.src = file(it, '.mp4'); } }
  function paint(it) {
    var on = !it.v.paused;
    it.box.classList.toggle('playing', on);
    it.box.classList.toggle('still', !on && it.asked);
    it.pp.setAttribute('aria-label', on ? 'Pause the video' : 'Play the video');
    if (it.hear) {
      var loud = on && !it.v.muted;
      it.hear.setAttribute('aria-pressed', String(loud));
      it.hear.querySelector('span').textContent = loud ? 'Sound off' : it.hear.getAttribute('data-hear');
    }
  }
  /* play() is asked for at once: Safari loads nothing until it is */
  function play(it) {
    load(it);
    var p = it.v.play();
    if (p && p.catch) p.catch(function (e) { if (e && e.name === 'NotAllowedError') { it.asked = true; paint(it); } });
  }
  function hush(it) { it.v.muted = true; paint(it); }
  items.forEach(function (it) {
    ['play', 'pause', 'volumechange'].forEach(function (n) { it.v.addEventListener(n, function () { paint(it); }); });
    function toggle() {
      if (it.v.paused) { it.held = false; it.asked = false; play(it); }
      else { it.held = true; it.v.pause(); }
    }
    it.pp.addEventListener('click', toggle);
    it.big.addEventListener('click', toggle);
    if (it.hear) it.hear.addEventListener('click', function () {
      if (!it.v.paused && !it.v.muted) { hush(it); return; }
      items.forEach(hush);
      it.held = false; it.asked = false; load(it);
      it.v.muted = false;
      try { it.v.currentTime = 0; } catch (e) {}
      play(it);
    });
  });
  posters();
  if (small.addEventListener) small.addEventListener('change', posters);
  var near = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (!e.isIntersecting) return; items.forEach(function (it) { if (it.box === e.target && !still) load(it); }); });
  }, { rootMargin: '100% 0px' });
  var view = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      items.forEach(function (it) {
        if (it.box !== e.target) return;
        it.seen = e.intersectionRatio >= 0.5;
        if (!it.seen) { it.v.muted = true; if (!it.v.paused) it.v.pause(); paint(it); }
        else if (!it.held && !it.asked) play(it);
      });
    });
  }, { threshold: [0, 0.5] });
  items.forEach(function (it) { near.observe(it.box); view.observe(it.box); paint(it); });
})();

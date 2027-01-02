// The home page's Spex Photo Walk section: a line is said, then the finding it becomes is written, one card after another.
// The page's own markup is the finished state, so without this file, or with less motion asked for, everything shows.
(function () {
  var walk = document.querySelector('.walk');
  if (!walk || !walk.animate || !window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var ROUND = 13000, STEP = 2700, OUT = 12500, HOLD = 11500;
  var all = [], paused = false, seen = false;

  // hidden until `at`, there `len` later, and gone again just before the next round
  function show(el, at, len, from) {
    var gone = Object.assign({ opacity: 0 }, from), here = { opacity: 1 };
    Object.keys(from || {}).forEach(function (k) { here[k] = 'none'; });
    all.push(el.animate([
      Object.assign({ offset: 0 }, gone),
      Object.assign({ offset: at / ROUND, easing: 'cubic-bezier(.2,.8,.3,1)' }, gone),
      Object.assign({ offset: (at + len) / ROUND }, here),
      Object.assign({ offset: OUT / ROUND }, here),
      { offset: 1, opacity: 0, transform: 'none' }
    ], { duration: ROUND, iterations: Infinity }));
  }

  walk.querySelectorAll('.walk-pairs li').forEach(function (li, i) {
    var at = 300 + i * STEP, wave = li.querySelector('.walk-q svg');
    show(li.querySelector('.walk-q'), at, 350, { transform: 'translateY(14px) scale(.92)' });
    wave.style.transformOrigin = '50% 50%';
    var beats = [{ offset: 0, transform: 'none' }, { offset: at / ROUND, transform: 'none' }];
    for (var b = 1; b < 10; b++) beats.push({ offset: (at + b * 130) / ROUND, transform: 'scaleY(' + (b % 2 ? 0.45 : 1.15) + ')' });
    beats.push({ offset: (at + 1300) / ROUND, transform: 'none' }, { offset: 1, transform: 'none' });
    all.push(wave.animate(beats, { duration: ROUND, iterations: Infinity }));
    show(li.querySelector('img'), at + 900, 500, { transform: 'scale(1.08)' });
    li.querySelectorAll('.walk-ft > *').forEach(function (el, n) { show(el, at + 1250 + n * 220, 380, { transform: 'translateY(10px)' }); });
  });

  function set() { all.forEach(function (a) { if (seen && !paused) a.play(); else a.pause(); }); }
  set();
  new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; set(); }, { threshold: 0.15 }).observe(walk);

  var button = walk.querySelector('.walk-pp');
  button.hidden = false;
  button.addEventListener('click', function () {
    paused = !paused;
    all.forEach(function (a) { a.currentTime = paused ? HOLD : 0; }); // stopped, it shows every finding
    walk.classList.toggle('off', paused);
    button.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    set();
  });
})();

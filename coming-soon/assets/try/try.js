/* TRY SPEX & TRY MIA on the home page (2026-11-23; expanded 2026-12-05):
   "Try Spex now" and "Try Mia now" sit beside "Start your plan" in the hero.
   ON is the one switch: false takes both off everywhere, and the page shows nothing new.
   The studio scripts (try-app.js, mia-app.js) load lazily on first click so the home page never waits for them. */
(function () {
  'use strict';
  // On everywhere, inspyx.com included, since he said go public (2026-11-23). To take it off: false.
  var ON = true;
  // The buttons are in the page's own markup, so the first screen is whole at its first paint and the film can
  // measure where its words end. Switched off, they go, and the page shows nothing new at all.
  var spexBtn = document.querySelector('[data-try]'), miaBtn = document.querySelector('[data-try-mia]');
  if (!ON) { [spexBtn, miaBtn].forEach(function (b) { if (b) b.parentNode.removeChild(b); }); return; }
  if (!spexBtn && !miaBtn) return;
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/assets/try/try.css';
  document.head.appendChild(css);

  var loaded = {};
  function loadScript(src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script'); s.src = src; s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { delete loaded[src]; reject(); };
      document.head.appendChild(s);
    });
    return loaded[src];
  }

  function openSpex(opener) {
    loadScript('/assets/try/try-app.js').then(function () {
      if (window.TrySpex) window.TrySpex.open(opener || spexBtn);
    }, function () {});
  }
  function openMia(opener) {
    loadScript('/assets/try/mia-app.js').then(function () {
      if (window.TryMia) window.TryMia.open(opener || miaBtn);
    }, function () {});
  }

  window.InspyxDemos = { openSpex: openSpex, openMia: openMia };
  if (spexBtn) spexBtn.addEventListener('click', function () { openSpex(spexBtn); });
  if (miaBtn) miaBtn.addEventListener('click', function () { openMia(miaBtn); });
})();

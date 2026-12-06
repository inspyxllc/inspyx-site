/* TRY SPEX & TRY MIA on the home page (2026-11-23; expanded 2026-12-05):
   "Try Spex now" and "Try Mia now" sit beside "Start your plan" in the hero.
   ON is the one switch: false takes both off everywhere, and the page shows nothing new.
   The studio scripts (try-app.js, mia-app.js) load lazily on first click so the home page never waits for them. */
(function () {
  'use strict';
  // On everywhere, inspyx.com included, since he said go public (2026-11-23). To take it off: false.
  var ON = true;
  if (!ON) return;
  var anchor = document.querySelector('.hero-in .btn');
  if (!anchor) return;
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/assets/try/try.css';
  document.head.appendChild(css);

  function makeBtn(cls, attr, title, sub) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.setAttribute(attr, '');
    var dot = document.createElement('i'), words = document.createElement('span'), small = document.createElement('small');
    words.textContent = title + ' '; small.textContent = sub;
    words.appendChild(small); b.appendChild(dot); b.appendChild(words);
    return b;
  }

  var spexBtn = makeBtn('try-btn', 'data-try', 'Try Spex now', 'Talk to the app, live');
  var miaBtn = makeBtn('try-btn try-btn-mia', 'data-try-mia', 'Try Mia now', 'Call our AI receptionist');
  anchor.insertAdjacentElement('afterend', spexBtn);
  spexBtn.insertAdjacentElement('afterend', miaBtn);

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
  spexBtn.addEventListener('click', function () { openSpex(spexBtn); });
  miaBtn.addEventListener('click', function () { openMia(miaBtn); });
})();

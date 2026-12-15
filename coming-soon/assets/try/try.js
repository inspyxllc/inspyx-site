/* TRY SPEX & TRY MIA on the home page (2026-11-23; expanded 2026-12-05):
   "Try Spex now" and "Try Mia now" sit beside "Start your plan" in the hero.
   ON is the one switch: false takes both off everywhere, and the page shows nothing new.
   The studio scripts (try-app.js, mia-app.js) load lazily on first click so the home page never waits for them. */
(function () {
  'use strict';
  // On everywhere, inspyx.com included, since he said go public (2026-11-23). To take it off: false.
  var ON = true;
  if (!ON) return;
  var anchor = document.querySelector('.hero-actions [data-watch]') || document.querySelector('.hero-in .btn');
  if (!anchor) return;
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/assets/try/try.css';
  document.head.appendChild(css);

  function makeBtn(cls, attr, title, sub) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.setAttribute(attr, '');
    var dot = document.createElement('i'), words = document.createElement('span'), small = document.createElement('small');
    dot.setAttribute('aria-hidden', 'true');
    if (attr === 'data-try') {
      for (var i = 0; i < 5; i++) dot.appendChild(document.createElement('b'));
    } else {
      dot.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M4 3.8c1-1 3-1.2 3.7-.1L10 8c.5 1-.8 2.2-1.8 3 1.1 2.1 2.8 3.9 5 5 1-.8 2.3-2.5 3.4-1.9l3.6 2c1.5.8 1.2 2.8.1 4C16 24.4 7.6 17.4 5 13.2 3 10.2 1.9 6 4 3.8Z"/><path d="M13.9 7.1a4 4 0 0 1 3 3M14.2 3.2a8 8 0 0 1 6.6 6.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
    }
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

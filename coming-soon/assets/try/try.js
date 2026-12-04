/* TRY SPEX's door on the home page (2026-11-23): the "Try Spex now" button in the hero, beside "Join the waitlist".
   Public since 2026-11-23 (his word: "go public"). ON is the one switch: false takes it off everywhere, and the page
   then shows nothing new at all. The overlay's look and
   code (try.css, try-app.js) load only on the first click, so the home page's story never waits for them. */
(function () {
  'use strict';
  // On everywhere, inspyx.com included, since he said go public (2026-11-23). To take it off: false.
  var ON = true;
  // The button is in the page's own markup, so the first screen is whole at its first paint. Switched off, it goes,
  // and the page shows nothing new at all.
  var b = document.querySelector('[data-try]');
  if (!b) return;
  if (!ON) { b.parentNode.removeChild(b); return; }
  var loading = null;
  function load() {
    if (loading) return loading;
    // The overlay's look and its code come together on the first click; the button's own look is in the page.
    var css = new Promise(function (resolve, reject) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/assets/try/try.css';
      l.onload = function () { resolve(); }; l.onerror = function () { reject(); };
      document.head.appendChild(l);
    });
    var code = new Promise(function (resolve, reject) {
      var s = document.createElement('script'); s.src = '/assets/try/try-app.js'; s.async = true;
      s.onload = function () { resolve(); }; s.onerror = function () { reject(); };
      document.head.appendChild(s);
    });
    loading = Promise.all([css, code]).catch(function () { loading = null; throw new Error('try'); });
    return loading;
  }
  b.addEventListener('click', function () { load().then(function () { window.TrySpex.open(b); }, function () {}); });
})();

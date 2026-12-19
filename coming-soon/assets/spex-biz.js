/* Spex Business on the website: the one switch that shows it (launched 2026-12-15 after Moises approved all words and
   the Privacy/Terms updates). Flipping ON back to false acts as a kill switch: every part marked data-spex-biz-only
   hides and the scripts (book.js's question form, spex-sent.js) do nothing and ask no server.
   This file says no words. */
(function (root) {
  'use strict';
  var ON = true;
  root.SpexBiz = { on: ON };
  if (!ON) return;
  [].slice.call(root.document.querySelectorAll('[data-spex-biz-only]')).forEach(function (el) { el.hidden = false; });
})(window);

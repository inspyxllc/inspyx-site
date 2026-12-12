/* Spex Business on the website: the one switch that shows it (2026-12-12). Until launch every part of it is marked
   data-spex-biz-only and hidden, and the scripts that serve it (book.js's question form, spex-sent.js) do nothing and
   ask no server while this says off. To launch: change ON to true here, and nothing else (the Lead does this in the
   launch PR, after the servers, the app and Moises's words are all live).
   This file says no words. */
(function (root) {
  'use strict';
  var ON = false;
  root.SpexBiz = { on: ON };
  if (!ON) return;
  [].slice.call(root.document.querySelectorAll('[data-spex-biz-only]')).forEach(function (el) { el.hidden = false; });
})(window);

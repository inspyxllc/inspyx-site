/* Live Founding 10 and Early 100 spot-number counters (2026-12-14).
   Reads public counts and exact next open spot numbers from this site's /api/places rewrite (no cross-origin call,
   no sign-in, no account data). Never writes HTML or invents prose: every label template lives in data-tpl-open /
   data-tpl-full on each [data-places] element. If the endpoint is unreachable or returns unexpected data, elements
   stay hidden so the page never shows stale or broken numbers. */
(function () {
  'use strict';
  if (document.documentElement.hasAttribute('data-billing')) return;
  var nodes = [].slice.call(document.querySelectorAll('[data-places]'));
  if (!nodes.length || typeof window.fetch !== 'function') return;

  function nonNegInt(v) {
    return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1000000;
  }
  function posInt(v) {
    return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 1000000;
  }
  function fill(tpl, vals) {
    return String(tpl)
      .replace(/\{next\}/g, function () { return String(vals.next); })
      .replace(/\{total\}/g, function () { return String(vals.total); })
      .replace(/\{left\}/g, function () { return String(vals.left); });
  }
  function readTier(data, kind) {
    if (!data || typeof data !== 'object') return null;
    if (kind !== 'founder' && kind !== 'early') return null;
    var left = data[kind + '_left'];
    var total = data[kind + '_spots'];
    var next = data[kind + '_next'];
    if (!nonNegInt(left) || !posInt(total) || left > total) return null;
    if (left === 0) return { open: false, left: 0, total: total, next: null };
    if (!posInt(next) || next > total) return null;
    return { open: true, left: left, total: total, next: next };
  }

  function apply(data) {
    nodes.forEach(function (el) {
      var kind = el.getAttribute('data-places');
      var info = readTier(data, kind);
      if (!info) return;
      var tpl = el.getAttribute(info.open ? 'data-tpl-open' : 'data-tpl-full');
      if (!tpl) return;
      el.textContent = fill(tpl, info);
      el.classList.toggle('is-open', info.open);
      el.classList.toggle('is-full', !info.open);
      el.hidden = false;
    });
    var groups = [].slice.call(document.querySelectorAll('[data-places-group]'));
    groups.forEach(function (g) {
      g.hidden = !g.querySelector('[data-places]:not([hidden])');
    });
  }

  window.fetch('/api/places', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"action":"places"}',
    cache: 'no-store'
  }).then(function (res) {
    if (!res || !res.ok) return null;
    return res.json().catch(function () { return null; });
  }).then(function (data) {
    if (data) apply(data);
  }).catch(function () {
    /* fail closed: counter pills remain hidden */
  });
})();

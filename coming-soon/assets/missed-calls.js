// Missed calls page worksheet: monthly misses = weekly x 4; money at risk = misses x fee x share. Boxes start empty.
(function () {
  var root = document.querySelector('[data-mc-calc]');
  if (!root) return;
  var week = root.querySelector('#mc-week'), fee = root.querySelector('#mc-fee'), share = root.querySelector('#mc-share');
  var month = root.querySelector('[data-mc-month]'), risk = root.querySelector('[data-mc-risk]');
  function num(el) { var n = parseFloat(String(el.value).replace(/[^0-9.]/g, '')); return isFinite(n) && n >= 0 ? n : null; }
  function draw() {
    var w = num(week), f = num(fee), s = num(share);
    if (s !== null && s > 100) s = 100;
    month.textContent = w === null ? '\u2014' : Math.round(w * 4).toLocaleString('en-US');
    risk.textContent = (w === null || f === null || s === null) ? '\u2014'
      : '$' + Math.round(w * 4 * f * s / 100).toLocaleString('en-US');
  }
  [week, fee, share].forEach(function (el) { el.addEventListener('input', draw); });
  draw();
})();

// Cost page price columns: plan picker and Mia switch. Prices match /pricing (Dec 26, 2026).
(function () {
  var root = document.querySelector('[data-cost-columns]');
  if (!root) return;
  var $ = function (s) { return root.querySelector(s); };
  var tiers = [[54.95, 593], [64.95, 701], [74.95, 809]], MIA = 24.95, SPEC = 109, K = 1.8;
  var picks = [].slice.call(root.querySelectorAll('.cc-pick button'));
  var tier = 0, mia = true;
  function usd(n) { return '$' + n.toFixed(2); }
  function draw() {
    var p = tiers[tier][0], y = tiers[tier][1], ph = Math.round(p * K), sum = mia ? p + MIA : p;
    picks.forEach(function (b, i) { b.setAttribute('aria-pressed', i === tier ? 'true' : 'false'); });
    $('.cc-mia').setAttribute('aria-checked', mia ? 'true' : 'false');
    $('.cc-g').style.setProperty('--h', ph + 'px');
    $('.cc-m').style.setProperty('--y', (ph + 2) + 'px');
    $('.cc-m').style.setProperty('--h', mia ? Math.round(MIA * K) + 'px' : '0px');
    $('.cc-m').classList.toggle('off', !mia);
    $('[data-cc-plan]').textContent = usd(p);
    $('[data-cc-sum]').textContent = usd(sum);
    $('[data-cc-vs]').textContent = usd(SPEC - sum) + ' a month less than Spectora';
    $('[data-cc-fine]').textContent = (tier === 0 ? (mia ? "First 30 days: only Mia's $24.95." : 'First 30 days free.') : 'Paid up front, with a 30-day money-back guarantee.') + (mia ? ' The plan alone is also $' + y + ' a year.' : ' Or $' + y + ' a year.');
  }
  picks.forEach(function (b, i) { b.addEventListener('click', function () { tier = i; draw(); }); });
  $('.cc-mia').addEventListener('click', function () { mia = !mia; draw(); });
  draw();
})();

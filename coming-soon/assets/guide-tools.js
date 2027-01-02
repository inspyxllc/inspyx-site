/* Guide page helpers: a "Print the checklist" button that prints only the checklists,
   and Copy buttons on message scripts. No inline code; the page reads fine without it. */
(function () {
  'use strict';

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.className = 'gt-offscreen';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function makeButton(label) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'gt-btn';
    b.textContent = label;
    return b;
  }

  // Copy buttons: <blockquote data-copy="Copy email"> gets a button that copies its paragraphs.
  Array.prototype.forEach.call(document.querySelectorAll('blockquote[data-copy]'), function (q) {
    var label = q.getAttribute('data-copy');
    var btn = makeButton(label);
    var timer;
    btn.addEventListener('click', function () {
      var parts = Array.prototype.map.call(q.querySelectorAll('p'), function (p) { return p.textContent.trim(); });
      copyText(parts.join('\n\n')).then(function (ok) {
        btn.textContent = ok ? 'Copied' : 'Select the text to copy';
        clearTimeout(timer);
        timer = setTimeout(function () { btn.textContent = label; }, 2000);
      });
    });
    q.appendChild(btn);
  });

  // Print button: placed at [data-print-here], prints only [data-print-area].
  var area = document.querySelector('[data-print-area]');
  var spot = document.querySelector('[data-print-here]');
  if (area && spot && window.print) {
    var p = makeButton(spot.getAttribute('data-print-here'));
    p.addEventListener('click', function () {
      var root = document.documentElement;
      root.classList.add('gt-print-only');
      window.addEventListener('afterprint', function done() {
        root.classList.remove('gt-print-only');
        window.removeEventListener('afterprint', done);
      });
      window.print();
    });
    spot.appendChild(p);
  }
})();

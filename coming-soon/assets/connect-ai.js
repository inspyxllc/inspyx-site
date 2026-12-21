/* Interactive controls for /connect-ai (app setup tabs + one-click copy).
   Zero inline styles; progressive enhancement so the guide remains readable without JS. */
(function () {
  'use strict';

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.className = 'mcp-status';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  // 1. Copy MCP server address
  var copyBox = document.querySelector('[data-copy-box]');
  if (copyBox) {
    var btn = copyBox.querySelector('[data-copy-btn]');
    var textEl = copyBox.querySelector('[data-copy-text]');
    var statusEl = copyBox.querySelector('[data-copy-status]');
    var timer = 0;
    if (btn && textEl) {
      btn.addEventListener('click', function () {
        var idle = btn.getAttribute('data-label-idle') || 'Copy address';
        var done = btn.getAttribute('data-label-done') || 'Copied';
        var value = textEl.textContent.trim();
        copyText(value).then(function (ok) {
          if (!ok) return;
          clearTimeout(timer);
          btn.textContent = done;
          btn.classList.add('is-done');
          if (statusEl) statusEl.textContent = 'Copied ' + value;
          timer = setTimeout(function () {
            btn.textContent = idle;
            btn.classList.remove('is-done');
            if (statusEl) statusEl.textContent = '';
          }, 2200);
        });
      });
    }
  }

  // 2. App setup tabs (Claude / ChatGPT / Gemini)
  var tabList = document.querySelector('[data-ai-tabs]');
  if (tabList) {
    var tabs = [].slice.call(tabList.querySelectorAll('[data-ai-tab]'));
    var panels = [].slice.call(document.querySelectorAll('[data-ai-panel]'));
    var select = function (name, focusTab) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-ai-tab') === name;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (on && focusTab) t.focus();
      });
      panels.forEach(function (p) {
        p.hidden = p.getAttribute('data-ai-panel') !== name;
      });
    };

    tabs.forEach(function (t, idx) {
      t.addEventListener('click', function () {
        select(t.getAttribute('data-ai-tab'), false);
      });
      t.addEventListener('keydown', function (e) {
        var next = -1;
        if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabs.length - 1;
        if (next >= 0) {
          e.preventDefault();
          select(tabs[next].getAttribute('data-ai-tab'), true);
        }
      });
    });

    var hash = (location.hash || '').replace(/^#/, '').toLowerCase();
    var initial = hash === 'chatgpt' || hash === 'panel-chatgpt' ? 'chatgpt'
      : hash === 'gemini' || hash === 'panel-gemini' ? 'gemini'
      : 'claude';
    select(initial, false);
  }

  // 3. Copyable starter prompts
  var promptBtns = document.querySelectorAll('[data-copy-prompt]');
  [].forEach.call(promptBtns, function (btn) {
    var timer = 0;
    btn.addEventListener('click', function () {
      var prompt = btn.getAttribute('data-copy-prompt') || '';
      var act = btn.querySelector('[data-prompt-act]');
      copyText(prompt).then(function (ok) {
        if (!ok) return;
        clearTimeout(timer);
        btn.classList.add('is-done');
        if (act) act.textContent = 'Copied to clipboard';
        timer = setTimeout(function () {
          btn.classList.remove('is-done');
          if (act) act.textContent = 'Copy prompt';
        }, 2000);
      });
    });
  });
})();

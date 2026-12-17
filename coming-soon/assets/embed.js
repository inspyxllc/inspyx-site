/* For an inspector's own website: lets a Gablewalk booking page shown in a frame (iframe[data-gablewalk]) grow to its
   height. Only a message that came from gablewalk.com AND from that very frame is believed: any other page on the
   web can post a message to this one. No dependencies. */
(function () {
  'use strict';
  var ORIGIN = 'https://gablewalk.com';
  var MIN = 400, MAX = 4000;
  window.addEventListener('message', function (event) {
    if (event.origin !== ORIGIN) return;
    var d = event.data;
    if (!d || d.type !== 'gablewalk-height') return;
    var h = Number(d.height);
    if (!isFinite(h)) return;
    var frames = document.querySelectorAll('iframe[data-gablewalk]');
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === event.source) {
        frames[i].style.height = Math.min(MAX, Math.max(MIN, Math.ceil(h))) + 'px';
      }
    }
  });
  // This script may start after a frame has already said its height (the message would be lost), and a frame may
  // load after this script starts: so each frame is asked now, and again whenever it loads.
  function ask(frame) {
    try { frame.contentWindow.postMessage({ type: 'gablewalk-ping' }, ORIGIN); } catch (e) { /* not loaded yet */ }
  }
  var present = document.querySelectorAll('iframe[data-gablewalk]');
  for (var j = 0; j < present.length; j++) {
    present[j].addEventListener('load', (function (f) { return function () { ask(f); }; })(present[j]));
    ask(present[j]);
  }
})();

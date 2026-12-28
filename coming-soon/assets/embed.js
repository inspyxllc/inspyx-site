/* For an inspector's own website: lets a Gablewalk booking page shown in a frame (iframe[data-gablewalk]) grow to its
   height, and brings a spot in it onto the client's screen when the page asks (after booking: "You're booked" is at the
   frame's top while the client is at its bottom, and a page can't scroll the site it is shown in). Only a message that
   came from gablewalk.com AND from that very frame is believed: any other page on the web can post a message to this
   one. No dependencies. */
(function () {
  'use strict';
  var ORIGIN = 'https://gablewalk.com';
  var MIN = 400, MAX = 12000;   // a phone's one-column form with several services runs past 4000
  window.addEventListener('message', function (event) {
    if (event.origin !== ORIGIN) return;
    var d = event.data;
    if (!d || (d.type !== 'gablewalk-height' && d.type !== 'gablewalk-show')) return;
    var n = Number(d.type === 'gablewalk-show' ? d.top : d.height);
    if (!isFinite(n)) return;
    var frames = document.querySelectorAll('iframe[data-gablewalk]');
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === event.source) {
        if (d.type === 'gablewalk-show') { show(frames[i], Math.min(MAX, Math.max(0, n))); continue; }
        frames[i].style.height = Math.min(MAX, Math.max(MIN, Math.ceil(n))) + 'px';
      }
    }
  });
  // Brings the spot [top] pixels down the frame near the top of the screen, clear of a menu bar that stays put. Nothing
  // moves when it is already on the screen.
  var CLEAR = 96;
  function show(frame, top) {
    // The top is asked for when the form has given way to a short answer: the pasted code's least height (900px, for a
    // form still loading) would leave an empty space under it.
    if (top === 0) frame.style.minHeight = '0';
    var y = frame.getBoundingClientRect().top + top;
    if (y >= 0 && y <= window.innerHeight - 160) return;
    var was = frame.style.scrollMarginTop;
    frame.style.scrollMarginTop = (CLEAR - top) + 'px';
    try { frame.scrollIntoView({ block: 'start', behavior: 'instant' }); } catch (e) { frame.scrollIntoView(); }
    frame.style.scrollMarginTop = was;
  }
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

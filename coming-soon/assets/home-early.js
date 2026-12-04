/* Runs in the home page's head, before anything is drawn (moved out of index.html on 2026-11-17 so the page's
   security rule can allow scripts from this site only: script-src 'self', no inline script). This file says no words. */
// Stripe sends inspectors back here from Inspyx's plan pages (the billing
// function's success_url, return_url and cancel_url): ?billing=done, back
// or canceled. The page then shows that message instead of the home page.
(function () {
  var billing = new URLSearchParams(location.search).get("billing");
  if (billing === "done" || billing === "back" || billing === "canceled") {
    document.documentElement.setAttribute("data-billing", billing);
  }
})();
// Opened at a place on the page (/#waitlist, from the pricing page's button):
// stand there at once. Smooth scrolling would first run the whole film past in
// about a second. Once the page has loaded, its own buttons glide as before.
(function () {
  if (location.hash.length > 1) {
    var root = document.documentElement;
    root.setAttribute("data-arrive", "");
    window.addEventListener("load", function () {
      setTimeout(function () { root.removeAttribute("data-arrive"); }, 400);
    });
  }
})();
// The opening (the first seconds at the top of the page: the words arrive, the morning comes up in the film) is for
// a visitor who lands at the top. One who arrives at a place further down sees the page as it stands; so does a
// tool whose clock holds the film still or puts it at a moment (see OPEN in home.js). Said once, here, before the
// first paint, so the words' entrance (index.html) and the film agree.
(function () {
  var c = window.__inspyxClock;
  var tool = !!(c && typeof c.now === "function") && (c.mode === "hold" || !c.opening);
  if (location.hash.length > 1 || tool) document.documentElement.setAttribute("data-no-opening", "");
})();

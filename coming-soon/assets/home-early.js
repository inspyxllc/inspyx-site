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
// A short phone (index.html, html.hero-short: the first screen's three lines are left out under 620 px high) is
// decided from the small viewport's height, the screen's height with the browser's bars shown (the one the page's
// svh lengths use): once here, before the first paint, so the lines never show for a frame, and again only when the
// width changes (a phone turned on its side). The bars folding away as the visitor scrolls change the height alone:
// that must never bring the lines back and move the buttons while the first screen is still partly seen.
(function () {
  var root = document.documentElement, w = -1;
  var decide = function () {
    var vw = root.clientWidth;
    if (vw === w) return;
    w = vw;
    var p = document.createElement("div");
    p.style.cssText = "position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none";
    root.appendChild(p);
    var h = p.getBoundingClientRect().height;
    root.removeChild(p);
    root.classList.toggle("hero-short", h < 620);
  };
  decide();
  window.addEventListener("resize", decide);
})();

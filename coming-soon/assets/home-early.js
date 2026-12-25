/* Runs in the home page's head, before anything is drawn (moved out of index.html on 2026-11-17 so the page's
   security rule can allow scripts from this site only: script-src 'self', no inline script). This file says no words. */
// Reloaded (the refresh button, or Safari's "Reduce Protections"): start at the top, not at the old place (Moises,
// 2026-12-25). A place in the address (/#waitlist) is dropped too, or the reload would jump to it. Only a reload: links
// to a place still open there, and the Back button still returns a visitor to where they were, so the browser's own
// way is given back once the page has loaded. First in this file: the parts below read the address.
(function () {
  try {
    var nav = performance.getEntriesByType("navigation")[0];
    if (!nav || nav.type !== "reload") return;
    history.scrollRestoration = "manual";
    if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
    var back = function () { history.scrollRestoration = "auto"; };
    window.addEventListener("load", function () { setTimeout(back, 400); });
    window.addEventListener("pagehide", back); // left before it had loaded
  } catch (err) { /* an old browser: it keeps its own way */ }
})();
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
// stand there at once: smooth scrolling would first run the whole page past. Once the page has loaded, its own buttons glide as before.
(function () {
  if (location.hash.length > 1) {
    var root = document.documentElement;
    root.setAttribute("data-arrive", "");
    window.addEventListener("load", function () {
      setTimeout(function () { root.removeAttribute("data-arrive"); }, 400);
    });
  }
})();
// The opening (the first screen's words arrive, assets/home.css) is for a visitor who lands at the top. One who
// arrives at a place further down sees the page as it stands. Said once, here, before the first paint.
(function () {
  if (location.hash.length > 1) document.documentElement.setAttribute("data-no-opening", "");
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
// The office In/Out board's opening starts with the staff's tags at OUT and yours at IN, set here, before the first
// paint (assets/home.js plays it). Never with "reduce motion" on. If the page's script does not come, the tags go back
// to the page's own state: the staff in, you out.
(function () {
  var root = document.documentElement;
  if (!window.IntersectionObserver || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.classList.add("board-wait");
  setTimeout(function () { if (!window.__board) root.classList.remove("board-wait"); }, 6000);
})();

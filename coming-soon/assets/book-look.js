/* The look of an inspector's booking page (gablewalk.com/book/<name>): their own website's. The booking function's
   "page" answer brings it (inspyx-mobile, backend/supabase/functions/booking-look): colors, a roundness, the names of
   lettering of ours, and their logo. Every value is checked here again and only ever set as a color, a number or one of
   the names below, so a wrong or hostile answer can at worst leave the page plain. book.css draws with the --lk-* values.
   window.BookLook.wear(main, look, inspector): look null = plain, with their name.
   This file says no words. */
(function () {
  'use strict';
  // The lettering served from assets/fonts/look (book-fonts.css), as inspyx-mobile's booking-look/fonts.ts names it.
  // tools/check_book_look.js compares this list with the files.
  var SANS = 'archivo arimo barlow bebas-neue cabin dm-sans figtree heebo inter josefin-sans jost karla lato libre-franklin manrope montserrat mulish nunito nunito-sans open-sans oswald outfit plus-jakarta-sans poppins pt-sans quicksand raleway roboto roboto-condensed rubik source-sans-3 teko titillium-web work-sans'.split(' ');
  var SERIF = 'bitter cormorant-garamond eb-garamond libre-baskerville lora merriweather playfair-display pt-serif roboto-slab spectral'.split(' ');
  var HEX = /^#[0-9a-f]{6}$/i;
  var LOGO = /^(data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+\/=]+|https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co\/storage\/v1\/object\/public\/email-brand\/[0-9a-f-]{36}\/[0-9a-f]{64}\.(png|jpg))$/;

  function obj(v) { return v && typeof v === 'object' ? v : {}; }
  function lettering(v) {
    var f = obj(v), name = String(f.font || '');
    var own = SANS.indexOf(name) >= 0 || SERIF.indexOf(name) >= 0 ? '"look-' + name + '", ' : '';
    return own + (f.kind === 'serif' ? 'Georgia, "Times New Roman", serif' : 'var(--font)');
  }
  function number(v, lo, hi, plain) { return typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : plain; }

  /* How well the logo shows on [bg]: the share of its drawn pixels that stand out. Null when it can't be told (a logo
     from another address can't be looked into). */
  function light(hex) {
    var part = function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * part(1) + 0.7152 * part(3) + 0.0722 * part(5);
  }
  function two(n) { return (n < 16 ? '0' : '') + n.toString(16); }
  function shows(img, backs) {
    try {
      var c = document.createElement('canvas'), w = c.width = 96, h = c.height = Math.max(8, Math.min(96, Math.round(96 * img.naturalHeight / img.naturalWidth) || 48));
      var g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, w, h);
      var px = g.getImageData(0, 0, w, h).data, all = 0, seen = backs.map(function () { return 0; }), lit = backs.map(light);
      for (var i = 0; i < px.length; i += 4) {
        if (px[i + 3] < 128) continue;
        all++;
        var at = light('#' + two(px[i]) + two(px[i + 1]) + two(px[i + 2]));
        for (var b = 0; b < backs.length; b++) {
          if ((Math.max(at, lit[b]) + 0.05) / (Math.min(at, lit[b]) + 0.05) >= 1.6) seen[b]++;
        }
      }
      return all === 0 ? null : { share: seen.map(function (n) { return n / all; }), solid: all / (w * h) };
    } catch (e) { return null; }
  }
  /* A logo drawn for another bar than the one we read (white letters on white) gets the white or dark bar it shows on. */
  function fitBar(img, set, bg) {
    var backs = [bg, '#ffffff', '#16181d'], got = shows(img, backs);
    if (got === null || got.solid > 0.97) return;
    // Letters and line drawings must show nearly whole; a filled emblem reads well with much of it in the bar's color.
    if (got.share[0] >= (got.solid < 0.5 ? 0.85 : 0.2)) return;
    var best = got.share[1] >= got.share[2] ? 1 : 2;
    if (got.share[best] < got.share[0] + 0.2) return;
    set('top', backs[best]); set('top-ink', best === 1 ? '#16181d' : '#ffffff');
  }

  function wear(main, look, inspector) {
    var l = obj(look), who = obj(inspector), root = document.documentElement;
    var set = function (name, value) { root.style.setProperty('--lk-' + name, value); };
    var pair = function (name, v) {
      var p = obj(v);
      if (!HEX.test(p.bg) || !HEX.test(p.ink)) return false;
      set(name, p.bg); set(name + '-ink', p.ink);
      return true;
    };
    pair('top', l.header); pair('foot', l.footer);
    if (pair('page', l.page) && HEX.test(obj(l.page).heading)) set('head-ink', l.page.heading);
    // Empty ticks and circles drawn for a light page look already filled on a dark one.
    if (HEX.test(obj(l.page).bg)) root.style.colorScheme = light(l.page.bg) < 0.18 ? 'dark' : 'light';
    root.classList.toggle('bk-banded', pair('band', l.band));
    if (pair('btn', l.button)) {
      set('btn-r', number(l.button.radius, 0, 30, 10) + 'px');
      set('btn-caps', l.button.caps === true ? 'uppercase' : 'none');
    }
    if (l.heading) {
      set('head-font', lettering(l.heading));
      set('head-weight', String(number(l.heading.weight, 400, 800, 700)));
      set('head-caps', l.heading.caps === true ? 'uppercase' : 'none');
    }
    if (l.body) set('font', lettering(l.body));

    var home = main.querySelector('[data-home]'), img = main.querySelector('[data-logo]'), name = main.querySelector('[data-name]');
    var logo = obj(l.logo);
    if (typeof l.site === 'string' && /^https?:\/\/[a-z0-9.-]+$/i.test(l.site)) home.href = l.site;
    if (typeof logo.src === 'string' && LOGO.test(logo.src)) {
      // The name stands until the logo has drawn, and stays if it never does.
      img.addEventListener('load', function () { img.hidden = false; name.hidden = true; fitBar(img, set, HEX.test(obj(l.header).bg) ? l.header.bg : '#ffffff'); });
      img.alt = who.company || who.name || '';
      img.src = logo.src;
    }
    var call = main.querySelector('[data-call]'), digits = String(who.phone || '').replace(/[^\d+]/g, '');
    if (digits.length >= 10) { call.href = 'tel:' + digits; call.textContent = who.phone; call.hidden = false; }
    main.querySelector('[data-top]').hidden = false;
    main.querySelector('[data-foot]').hidden = false;
  }
  window.BookLook = { wear: wear, fonts: SANS.concat(SERIF) };
})();

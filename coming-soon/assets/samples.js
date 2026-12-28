/* gablewalk.com/samples/<booking name>: the samples page as an inspector links it from their own website. Their company
   goes over the title, every button opens the sample under their name, and Gablewalk's own header (prices, sign in)
   goes away. All it asks the booking function for is whose address this is, the same call sample.js makes: online
   booking may be off. With no name, or one that isn't known, the page stays as it is written. */
(function () {
  'use strict';
  var ENDPOINT = 'https://btxlrfvqifnrnxffohsz.supabase.co/functions/v1/booking';
  var slug = (location.pathname.match(/^\/samples\/([a-z0-9-]{3,40})\/?$/) || [])[1] || '';
  if (!slug) return;
  fetch(ENDPOINT, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'samples', slug: slug }),
    credentials: 'omit', referrerPolicy: 'no-referrer'
  }).then(function (res) { return res.ok ? res.json() : null; }).then(function (b) {
    var p = b && b.state === 'open' && b.inspector;
    var company = p ? String(p.company || p.name || '').trim().slice(0, 80) : '';
    if (!company) return;
    var line = document.querySelector('.sm-company');
    line.textContent = company;
    line.hidden = false;
    document.querySelector('.gw-head').hidden = true;
    document.querySelector('.sm-made').hidden = false;
    document.querySelectorAll('a.sm-go').forEach(function (a) {
      a.setAttribute('href', a.getAttribute('href').replace(/^\/sample/, '/sample/' + slug));
    });
  }).catch(function () { /* the page stays as it is written */ });
})();

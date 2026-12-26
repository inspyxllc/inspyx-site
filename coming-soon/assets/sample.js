/* The public sample report (gablewalk.com/sample/<booking name>; Moises's yes 2026-12-19, marketing item 4).
   An inspector links it from their own website. It is the client's report page (report.js) on a made-up report kept
   in /sample-public/report.json, with the inspector's company and name put in. Those two are all it takes from the
   inspector: whose address this is, asked of the booking function (online booking may be off), nothing else. An unknown or missing
   name, or an answer that fails, leaves the made-up inspector of the app's own examples, whose signature and PDF it
   then shows (a real inspector's signature is never drawn for them, and the PDF carries the made-up name): the sample
   always opens, never an error page.
   ?r=<form> opens one of the state form samples instead of the home inspection (gablewalk.com/samples links them).
   There the PDF is the form itself, so it stays under an inspector's own name too, and the note says whose name the
   form carries. */
(function () {
  'use strict';
  var ENDPOINT = 'https://btxlrfvqifnrnxffohsz.supabase.co/functions/v1/booking';
  // The same name rule as /book/<name> (book.js).
  var slug = (location.pathname.match(/^\/sample\/([a-z0-9-]{3,40})\/?$/) || [])[1] || '';
  // A form is one of these words, never a path from the address.
  var FORMS = ['florida-4-point', 'florida-wind-mitigation', 'texas'];
  var asked = new URLSearchParams(location.search).get('r');
  var form = FORMS.indexOf(asked) >= 0 ? asked : '';

  function who() {
    var own = { company: 'Rivera Home Inspections', inspector: 'Alex Rivera', madeUp: true };
    if (!slug) return Promise.resolve(own);
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : null;
    return fetch(ENDPOINT, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'samples', slug: slug }),
      signal: ctl ? ctl.signal : undefined, credentials: 'omit', referrerPolicy: 'no-referrer'
    }).then(function (res) { return res.ok ? res.json() : null; })
      .then(function (b) {
        var p = b && b.state === 'open' && b.inspector;
        if (!p) return own;
        var name = String(p.name || '').trim().slice(0, 80), company = String(p.company || '').trim().slice(0, 80);
        // The booking page's own choice: the company, else the person.
        var co = company || name;
        return co ? { company: co, inspector: name || co } : own;
      })
      .catch(function () { return own; })
      .then(function (r) { if (timer) clearTimeout(timer); return r; });
  }

  /* report.js hands each loaded answer here before it draws it. The words go in as text, never as markup: they are
     put into the answer's data, which report.js only ever shows as text. */
  window.INSPYX_REPORT = {
    sample: '/sample-public/' + (form ? form + '/' : ''),
    adapt: function (answer) {
      return who().then(function (w) {
        var text = JSON.stringify(answer)
          .split('{{company}}').join(JSON.stringify(w.company).slice(1, -1))
          .split('{{inspector}}').join(JSON.stringify(w.inspector).slice(1, -1));
        var out = JSON.parse(text), note = document.querySelector('.sample-note');
        if (w.madeUp) { if (note) note.textContent = 'This is a sample report, made in Gablewalk. The people and the address are made up, and some details were added.'; }
        else {
          out.report.signature.image = null;
          if (!form) delete out.pdf;
          else if (note) note.textContent = 'This is a sample report. The people and the address are made up, and some details were added. The form in the PDF carries a made-up inspector\u2019s name.';
        }
        return out;
      });
    }
  };
})();

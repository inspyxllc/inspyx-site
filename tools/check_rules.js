// Does Vercel's own route reader accept coming-soon/vercel.json, and does its headers rule catch the three
// signed-in addresses and nothing else? And (2026-11-17) do the public pages get their own rule, and every address
// the two headers every page sends? A rule Vercel refuses fails the whole build, so run this before any
// publish that changes vercel.json.
// It needs Vercel's reader, which this repo does not carry: bash tools/check_rules.sh installs it once and runs this.
const fs = require('fs');
const path = require('path');
const { getTransformedRoutes } = require('@vercel/routing-utils');

let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const read = (cfg) => getTransformedRoutes(cfg);

const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'coming-soon', 'vercel.json'), 'utf8'));
const out = read(cfg);
ok('Vercel\'s reader accepts vercel.json', !out.error, out.error ? out.error.message : out.routes.length + ' routes');
// The private pages' rules (signed in, the report, the agent page): each says Cache-Control: no-store. The public
// pages' rules (below) never do, so these checks look at the private ones alone.
const ruled = (out.routes || []).filter((r) => r.headers && r.headers['Content-Security-Policy'] && r.headers['Cache-Control'] === 'no-store');
const applies = (p) => ruled.some((r) => new RegExp(r.src).test(p));
const yes = ['/signin', '/account', '/plan', '/today', '/numbers', '/reports', '/prices', '/agreements', '/profile'], no = ['/', '/agreements/x', '/agreement', '/assets/agreements.js', '/profile/x', '/profiles', '/assets/profile.js', '/pricing', '/prices/x', '/price', '/assets/prices.js', '/refunds', '/terms', '/privacy', '/signin/x', '/accounts', '/plans', '/plan/x', '/myplan', '/assets/auth.js', '/assets/plan.js', '/today/x', '/todays', '/assets/today.js', '/numbers/x', '/number', '/assets/numbers.js', '/reports/x', '/report-sent', '/assets/reports.js'];
ok('the rule catches the signed-in addresses', yes.every(applies), yes.filter((p) => !applies(p)).join(' '));
ok('the rule catches no other address', !no.some(applies), no.filter(applies).join(' '));
// Your inspections, live (2026-11-14): its own rule, the signed-in pages' rule plus the live socket to Inspyx's server.
const wss = (p) => ruled.some((r) => new RegExp(r.src).test(p) && /connect-src https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co wss:\/\/btxlrfvqifnrnxffohsz\.supabase\.co;/.test(r.headers['Content-Security-Policy']));
// The calendar and people pages (2026-11-16) read the same live inspections, so they share that rule.
const live = ['/inspections', '/calendar', '/people'];
// /inspections also opens Spex's relay socket (Edit with AI) and reads this site's own files (a template saved from a
// finding is read back): its own rule, the live one plus those two, word for word.
const wssAI = (p) => ruled.some((r) => new RegExp(r.src).test(p) && /connect-src 'self' https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co wss:\/\/btxlrfvqifnrnxffohsz\.supabase\.co wss:\/\/chat---spex-relay-yu5bdad2fa-uc\.a\.run\.app;/.test(r.headers['Content-Security-Policy']));
ok('the inspections, calendar and people pages have the rule, with the live socket', live.every((p) => applies(p) && (wss(p) || (p === '/inspections' && wssAI(p)))), live.filter((p) => !applies(p) || !(wss(p) || (p === '/inspections' && wssAI(p)))).join(' '));
ok('Spex\'s relay socket: /inspections only, of the live pages, under one rule', wssAI('/inspections') && !wssAI('/calendar') && !wssAI('/people') && ruled.filter((r) => new RegExp(r.src).test('/inspections')).length === 1);
ok('no other page may open the live socket', !['/signin', '/account', '/plan', '/reset', '/signup', '/today', '/numbers', '/reports', '/prices', '/agreements', '/profile', '/', '/inspections/x', '/inspection', '/calendar/x', '/people/x', '/calendars', '/peoples'].some(wss));
ok('the live pages\' rule catches nothing else', !['/inspection', '/inspections/x', '/myinspections', '/assets/inspections.js', '/calendar/x', '/mycalendar', '/assets/calendar.js', '/people/x', '/person', '/assets/people.js', '/assets/insp-read.js'].some(applies));
// Your company's pictures (2026-11-16, phase 2c): /profile shows the photo, logo and signature from copies held in
// the page (blob:), so it has a rule of its own: the signed-in pages' rule, plus img-src blob:. No other page may.
const blobs = (p) => ruled.some((r) => new RegExp(r.src).test(p) && /img-src 'self' blob:; connect-src https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co;/.test(r.headers['Content-Security-Policy']));
ok('/profile may show pictures held in the page (img-src blob:), under one rule only', blobs('/profile') && ruled.filter((r) => new RegExp(r.src).test('/profile')).length === 1);
const others = ['/', '/signin', '/account', '/plan', '/reset', '/signup', '/today', '/numbers', '/reports', '/prices', '/agreements', '/inspections', '/calendar', '/people', '/r', '/a', '/agent', '/report', '/profile/x', '/profiles', '/assets/profile.js'];
ok('no other page may show blob: pictures', !ruled.some((r) => /blob:/.test(r.headers['Content-Security-Policy']) && others.some((p) => new RegExp(r.src).test(p))), others.filter((p) => ruled.some((r) => /blob:/.test(r.headers['Content-Security-Policy']) && new RegExp(r.src).test(p))).join(' '));
// The desk (2026-12-24): the inspector's photos come from Inspyx's file store by a signed link, so /desk has a rule of
// its own: the signed-in pages' rule, plus img-src blob: and Inspyx's server.
const DESK_CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: https://btxlrfvqifnrnxffohsz.supabase.co; connect-src https://btxlrfvqifnrnxffohsz.supabase.co; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const desk = ruled.filter((r) => new RegExp(r.src).test('/desk'));
ok('/desk may show pictures held in the page and from Inspyx\'s server, under one rule of its own', desk.length === 1 && desk[0].headers['Content-Security-Policy'] === DESK_CSP && desk[0].headers['Referrer-Policy'] === 'no-referrer' && ['/', '/desks', '/desk/x', '/assets/desk.js', '/assets/desk.css'].every((p) => !new RegExp(desk[0].src).test(p)));
// The client's report page (2026-11-14): a new link is /r#<key> (the browser asks for /r alone), an old one
// /r/<key>. Both must open the report page, under the report page's own rules.
const opensReport = (p) => (out.routes || []).some((r) => r.dest && /^\/report(\?|$)/.test(r.dest) && new RegExp(r.src).test(p));
const reportRules = (p) => ruled.some((r) => new RegExp(r.src).test(p) && /img-src 'self' https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co;/.test(r.headers['Content-Security-Policy']) && /noindex/.test(r.headers['X-Robots-Tag'] || ''));
const key = 'AbCdEfGhIjKlMnOpQrStUv';
ok('a new link\'s address (/r) and an old one (/r/<key>) both open the report page, under its own rules', ['/r', '/r/' + key].every((p) => opensReport(p) && reportRules(p)), ['/r', '/r/' + key].filter((p) => !opensReport(p) || !reportRules(p)).join(' '));
// Movies (2026-11-14): the report page may play them from Inspyx's file store, and from nowhere else: not even
// this site, not blob:, never *.
const movies = (p) => ruled.some((r) => new RegExp(r.src).test(p) && /media-src https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co;/.test(r.headers['Content-Security-Policy']));
ok('the report page may play movies from Inspyx\'s file store, under both of its addresses', ['/r', '/r/' + key, '/report'].every(movies), ['/r', '/r/' + key, '/report'].filter((p) => !movies(p)).join(' '));
ok('the movies\' rule names the file store alone', ruled.filter((r) => /media-src/.test(r.headers['Content-Security-Policy'])).every((r) => /media-src https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co;/.test(r.headers['Content-Security-Policy'])));
ok('no other page may play movies', !['/', '/signin', '/account', '/plan', '/inspections', '/pricing'].some(movies));
ok('the report page\'s route takes no other address', !['/', '/refunds', '/rr', '/report-x', '/r/a/b', '/reports'].some(opensReport), ['/', '/refunds', '/rr', '/report-x', '/r/a/b', '/reports'].filter(opensReport).join(' '));
// An agent's private page (2026-11-15): /a (its key after the "#", so the browser asks for /a alone) opens the
// agent page, under the report page's own strict rules (it draws reports, movies too), and takes no other address.
const opensAgent = (p) => (out.routes || []).some((r) => r.dest && /^\/agent(\?|$)/.test(r.dest) && new RegExp(r.src).test(p));
const signedInRule = (p) => ruled.some((r) => new RegExp(r.src).test(p) && /img-src 'self'; connect-src https:/.test(r.headers['Content-Security-Policy']));
ok('/a opens the agent page, under the report page\'s own rules (noindex, the file store, movies), as does /agent', opensAgent('/a') && ['/a', '/agent'].every((p) => reportRules(p) && movies(p)));
ok('the agent page\'s route takes no other address', !['/', '/about', '/account', '/a/x', '/ab', '/r', '/r/' + key, '/agents', '/reports'].some(opensAgent), ['/', '/about', '/account', '/a/x', '/ab', '/r', '/r/' + key, '/agents', '/reports'].filter(opensAgent).join(' '));
ok('/a never opens the client report route, and no signed-in rule reaches it', !opensReport('/a') && !signedInRule('/a') && !signedInRule('/agent'));
ok('the agent rule reaches no other page (/about, /account, /assets/agent.js)', !['/about', '/account', '/assets/agent.js', '/ab'].some((p) => ruled.some((r) => new RegExp(r.src).test(p) && r.src.includes('agent'))));
// A client's pay page with the inspector's card fee: /pay (the link after the "#") alone may load
// Stripe's card form, under a rule of its own: noindex, never cached, never framed, and asking only Inspyx's server
// and Stripe's.
const payCsp = (p) => ruled.filter((r) => new RegExp(r.src).test(p)).map((r) => r.headers['Content-Security-Policy']).join(' || ');
const stripeRule = (p) => /stripe\.com/.test(payCsp(p));
const payHeaders = (out.routes || []).filter((r) => r.headers && new RegExp(r.src).test('/pay')).reduce((h, r) => Object.assign(h, r.headers), {});
const PAY_CSP = "default-src 'none'; script-src 'self' https://js.stripe.com https://*.js.stripe.com; style-src 'self'; img-src 'self'; " +
  "frame-src https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com; connect-src https://btxlrfvqifnrnxffohsz.supabase.co https://api.stripe.com; " +
  "base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
ok('/pay has its own rule: Stripe\'s card form and Inspyx\'s server only, noindex, never cached, never framed',
  payCsp('/pay') === PAY_CSP && /noindex/.test(payHeaders['X-Robots-Tag'] || '') && payHeaders['Cache-Control'] === 'no-store' &&
  payHeaders['X-Frame-Options'] === 'DENY' && payHeaders['Referrer-Policy'] === 'no-referrer', payCsp('/pay'));
const notPay = ['/', '/pricing', '/plan', '/signin', '/account', '/today', '/a', '/agent', '/r', '/report', '/r/' + key, '/inspections', '/pay/x', '/payment', '/pays', '/mypay', '/assets/pay.js', '/assets/pay.css'];
ok('no other address may load anything from Stripe', !notPay.some(stripeRule), notPay.filter(stripeRule).join(' '));
ok('one rule alone names Stripe, and it is /pay\'s', ruled.filter((r) => /stripe\.com/.test(r.headers['Content-Security-Policy'])).length === 1);
// ---- The public pages (2026-11-17): the headers each address gets, worked out as Vercel does: every rule whose
// address matches adds its headers, in the file's order.
const got = (p) => {
  const h = {};
  (out.routes || []).filter((r) => r.headers && new RegExp(r.src).test(p)).forEach((r) => Object.assign(h, r.headers));
  return h;
};
const SUPA = 'https://btxlrfvqifnrnxffohsz.supabase.co';
// Inspyx's own Spex relay (Cloud Run, in the company's own cloud project, its "chat" tag), 2026-11-23: the home page's Try Spex
// demo asks it for a challenge (https) and talks to Spex over its socket (wss). Ours, named here by its exact host:
// no other run.app address, and no other site, is let through by it.
const RELAY = 'chat---spex-relay-yu5bdad2fa-uc.a.run.app';
// Every address a public page may reach: Inspyx's server, and the home page's relay (both schemes).
const OURS = [SUPA, 'https://' + RELAY, 'wss://' + RELAY];
const HOME_CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self' " + SUPA + ' https://' + RELAY + ' wss://' + RELAY + "; worker-src 'self'; media-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
// No inline script, no eval, no wildcard or bare scheme, and every https: or wss: address one of OURS.
const onlyOurs = (c) => !/'unsafe-eval'|\*|'unsafe-hashes'|'strict-dynamic'|\bhttp:|\bws:|https:(\s|;|$)|wss:(\s|;|$)/.test(c) && !/script-src[^;]*'unsafe-inline'/.test(c) && (c.match(/(https|wss):\/\/[^\s;]+/g) || []).every((u) => OURS.includes(u));
// Vercel's visit counter (Web Analytics, his yes 2026-12-11: "turn on visit counting") reports each view to this
// site itself, so the public pages may send to it (connect-src 'self'), and only to it.
const PAGE_CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const POLICY = ['/about', '/founders', '/connect-ai', '/pricing', '/privacy', '/refunds', '/support', '/terms', '/switch', '/home-inspection-comment-library', '/forwarding'];
// The voice reports page shows Spex working (2026-12-21): its "Try Spex now" is the home page's live demo, so its
// own rule is the public pages' rule plus this site's recordings (media-src) and the Spex relay to connect to.
const VOICE_CSP = PAGE_CSP.replace("connect-src 'self';", "connect-src 'self' https://" + RELAY + ' wss://' + RELAY + "; media-src 'self';");
// Each page whose stage has a demo button (2026-12-22) has the voice page's rule; a stage with none, the recordings alone.
const RELAY_PAGES = ['/voice-inspection-reports', '/ai-receptionist-for-home-inspectors', '/ai-home-inspection-software', '/home-inspection-report-writing-software', '/iphone-home-inspection-app', '/home-inspection-scheduling-software'];
const MEDIA_CSP = PAGE_CSP.replace("connect-src 'self';", "connect-src 'self'; media-src 'self';");
const MEDIA_PAGES = ['/home-inspection-report-templates', '/inspection-software-online-booking-payments'];
const PUBLIC = ['/'].concat(RELAY_PAGES, MEDIA_PAGES, POLICY);
const PRIVATE = ['/signin', '/account', '/plan', '/reset', '/signup', '/today', '/numbers', '/reports', '/inspections', '/calendar', '/people', '/r', '/r/' + key, '/report', '/a', '/agent'];
ok('the home page: scripts from this site only; its own inline styles; it may send only to this site (the visit counter), Inspyx\'s server (the waitlist) and the Spex relay (Try Spex)', got('/')['Content-Security-Policy'] === HOME_CSP, got('/')['Content-Security-Policy']);
ok('the policy pages, About, Founders, Support, Switch and the answer pages: this site\'s own scripts and style sheets only, and they send only to this site (the visit counter)', POLICY.every((p) => got(p)['Content-Security-Policy'] === PAGE_CSP), POLICY.filter((p) => got(p)['Content-Security-Policy'] !== PAGE_CSP).join(' '));
ok('the voice reports page and every other stage with a demo button: that rule, plus their recordings and the Spex relay, and nothing more', RELAY_PAGES.every((p) => got(p)['Content-Security-Policy'] === VOICE_CSP), RELAY_PAGES.filter((p) => got(p)['Content-Security-Policy'] !== VOICE_CSP).join(' '));
ok('a stage with no demo button: that rule, plus its recordings alone', MEDIA_PAGES.every((p) => got(p)['Content-Security-Policy'] === MEDIA_CSP), MEDIA_PAGES.filter((p) => got(p)['Content-Security-Policy'] !== MEDIA_CSP).join(' '));
ok('every public page: nosniff, never in a frame, and the address alone (no path) sent to other sites', PUBLIC.every((p) => { const h = got(p); return h['X-Content-Type-Options'] === 'nosniff' && h['X-Frame-Options'] === 'DENY' && h['Referrer-Policy'] === 'strict-origin-when-cross-origin'; }), PUBLIC.filter((p) => { const h = got(p); return h['X-Content-Type-Options'] !== 'nosniff' || h['X-Frame-Options'] !== 'DENY' || h['Referrer-Policy'] !== 'strict-origin-when-cross-origin'; }).join(' '));
ok('the public pages stay public: no noindex, and no no-store', PUBLIC.every((p) => !got(p)['X-Robots-Tag'] && !got(p)['Cache-Control']));
ok('no public rule allows inline script, eval, or any site but Inspyx\'s own (its server, its Spex relay)', PUBLIC.every((p) => onlyOurs(got(p)['Content-Security-Policy'])), PUBLIC.filter((p) => !onlyOurs(got(p)['Content-Security-Policy'])).join(' '));
// The check itself (2026-11-23): the relay is let through by its exact host only, in either scheme; anything else
// still fails it, wss: addresses included (before, only https: addresses were looked at).
const base = "default-src 'none'; script-src 'self'; connect-src ";
ok('the any-site check passes Inspyx\'s server and the relay, both schemes', onlyOurs(base + OURS.join(' ')));
ok('the any-site check refuses any other site, run.app relay look-alike, bare scheme or plain ws', ['https://evil.example', 'wss://evil.example', 'wss://chat---spex-relay-yu5bdad2fa-uc.a.run.app.evil.example', 'https://chat---spex-relay-other-uc.a.run.app', 'wss://other---spex-relay-yu5bdad2fa-uc.a.run.app', 'wss:', 'ws://' + RELAY, 'http://' + RELAY].every((u) => !onlyOurs(base + SUPA + ' ' + u)));
// Matched at all, not only outdone: which of two rules Vercel lets win for the same header isn't something to
// rest on, so no public rule may even match a private address.
const publicRules = (out.routes || []).filter((r) => r.headers && r.headers['Content-Security-Policy'] && r.headers['Cache-Control'] !== 'no-store');
ok('no public rule matches a private page at all', PRIVATE.every((p) => !publicRules.some((r) => new RegExp(r.src).test(p))), PRIVATE.filter((p) => publicRules.some((r) => new RegExp(r.src).test(p))).join(' '));
ok('the public rules reach no private page: each keeps its own rule, word for word', PRIVATE.every((p) => { const h = got(p), mine = ruled.filter((r) => new RegExp(r.src).test(p)); return mine.length > 0 && h['Content-Security-Policy'] === mine[mine.length - 1].headers['Content-Security-Policy'] && h['Referrer-Policy'] === 'no-referrer'; }), PRIVATE.filter((p) => got(p)['Referrer-Policy'] !== 'no-referrer').join(' '));
ok('the public rules reach no file and no other address (/assets/home.js, /pricing/x, /privacy-old, /aboutx)', !['/assets/home.js', '/assets/page.css', '/pricing/x', '/privacy-old', '/aboutx', '/no-such-page', '/index'].some((p) => got(p)['Content-Security-Policy']));
const EVERY = ['/', '/pricing', '/signin', '/r', '/r/' + key, '/a', '/no-such-page', '/assets/home.js', '/assets/page.css', '/.well-known/apple-app-site-association'];
ok('every address, files and a wrong address too: nosniff and never in a frame', EVERY.every((p) => got(p)['X-Content-Type-Options'] === 'nosniff' && got(p)['X-Frame-Options'] === 'DENY'), EVERY.filter((p) => got(p)['X-Content-Type-Options'] !== 'nosniff' || got(p)['X-Frame-Options'] !== 'DENY').join(' '));
// The rule for every address sends only those two, with the same values every other rule sends: so it doesn't
// matter which of two rules Vercel lets win for the same header. Two addresses may be framed, by this site only: /email-frame, the
// designed email /emails shows inside itself, and /report-demo, the sample report in the home page's devices (SAMEORIGIN, and its own frame-ancestors 'self',
// which browsers follow first).
// A booking page may be shown on an inspector's own website (embed code, 2026-12-17): /book/<name> alone, by any https
// site (frame-ancestors https:, and no X-Frame-Options at all: DENY would win over it in every browser, and ALLOW-FROM is
// dead). Vercel adds the headers of every rule that matches, so "send nothing" cannot be done by a later rule: the rule
// for every address leaves /book/... out of its own source instead.
const BOOKED = '/book/(.*)';
const CATCH = '/((?!book/).*)';
const all = cfg.headers.filter((r) => r.source === CATCH);
const FRAMED = ['/email-frame', '/report-demo'];
const same = cfg.headers.every((r) => r.headers.every((x) => !['X-Content-Type-Options', 'X-Frame-Options'].includes(x.key) || x.value === (x.key === 'X-Frame-Options' ? (FRAMED.includes(r.source) ? 'SAMEORIGIN' : 'DENY') : 'nosniff')));
ok('the rule for every address sends nosniff and DENY alone, and no rule sends them otherwise', all.length === 1 && all[0].headers.map((x) => x.key).join(',') === 'X-Content-Type-Options,X-Frame-Options' && same && !cfg.headers.some((r) => r.source === '/(.*)'));
const framed = cfg.headers.filter((r) => r.headers.some((x) => x.key === 'X-Frame-Options' && x.value !== 'DENY'));
const framedOk = (r) => { const c = r.headers.find((x) => x.key === 'Content-Security-Policy'); return !!c && /frame-ancestors 'self'(;|$)/.test(c.value) && got(r.source)['X-Frame-Options'] === 'SAMEORIGIN'; };
ok('only ' + FRAMED.join(' and ') + ' may be framed by headers of X-Frame-Options, by this site alone', framed.map((r) => r.source).sort().join(' ') === FRAMED.join(' ') && framed.every(framedOk), framed.map((r) => r.source).join(' '));
// Both halves of the booking rule: a booking page may be framed by any https site, and nothing else changed.
const csp = (p) => got(p)['Content-Security-Policy'] || '';
const BOOKS = ['/book/morales', '/book/a-b-c', '/book/'];
ok('a booking page (/book/<name>) may be framed by any https site: frame-ancestors https:, and no X-Frame-Options', BOOKS.every((p) => /frame-ancestors https:(;|$)/.test(csp(p)) && !('X-Frame-Options' in got(p))), BOOKS.map((p) => p + ' ' + got(p)['X-Frame-Options'] + ' ' + csp(p)).join(' | '));
ok('a booking page keeps nosniff, no-referrer, no-store and noindex', BOOKS.every((p) => got(p)['X-Content-Type-Options'] === 'nosniff' && got(p)['Referrer-Policy'] === 'no-referrer' && got(p)['Cache-Control'] === 'no-store' && /noindex/.test(got(p)['X-Robots-Tag'] || '')));
ok('a booking page still runs only this site\'s scripts and styles and reaches only Inspyx\'s server', BOOKS.every((p) => csp(p) === "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: " + SUPA + "/storage/v1/object/public/email-brand/ " + SUPA + "/storage/v1/object/sign/business-media/; connect-src " + SUPA + "; base-uri 'none'; form-action 'none'; frame-ancestors https:"));
// Who comes, by face (assets/face.js): the signing page opens pictures from the signed photos' folder and nowhere else.
ok('the signing page\'s pictures: this site\'s, and the signed photos\' folder alone', (csp('/sign').match(/img-src [^;]*/) || [''])[0] === "img-src 'self' " + SUPA + '/storage/v1/object/sign/business-media/', csp('/sign'));
ok('/book alone (no name: the page behind the rewrite) and every other address keep DENY and frame-ancestors \'none\'', ['/book', '/booking', '/bookings', '/books', '/book-now', '/assets/book.js', '/assets/embed.js', '/signin', '/pay/x', '/', '/pricing', '/no-such-page'].every((p) => got(p)['X-Frame-Options'] === 'DENY' && !/frame-ancestors https:/.test(csp(p))), ['/book', '/booking', '/bookings', '/books', '/book-now', '/assets/book.js', '/assets/embed.js', '/signin', '/pay/x', '/', '/pricing'].filter((p) => got(p)['X-Frame-Options'] !== 'DENY' || /frame-ancestors https:/.test(csp(p))).join(' '));
ok('only the booking rule names a frame-ancestors wider than none or self', cfg.headers.every((r) => (r.headers.find((x) => x.key === 'Content-Security-Policy') || { value: "frame-ancestors 'none'" }).value.match(/frame-ancestors ([^;]+)/)[1].match(/^('none'|'self')$/) || r.source === BOOKED));
// What the rules allow is what the pages hold: no script written into a page (the home page's runs from
// /assets/home-early.js), no style written into a policy page, no on...= handler anywhere.
{
  const dir = path.join(__dirname, '..', 'coming-soon');
  const read2 = (n) => fs.readFileSync(path.join(dir, n + '.html'), 'utf8');
  // Tags in any case (HTML doesn't care: <SCRIPT> runs too; CodeQL js/bad-tag-filter on #58).
  const inlineScript = (h) => (h.match(/<script\b[^>]*>/gi) || []).filter((t) => !/\ssrc=/i.test(t) && !/type="application\/ld\+json"/i.test(t));
  const names = ['index'].concat(PUBLIC.slice(1).map((p) => p.slice(1)), ['404']);
  // Vercel's visit counter: every public page (these, and the wrong-address page) loads its script from this site,
  // once. No other page does: nothing signed in, and never a client's report, an agent's page or a pay page.
  const COUNTER = '<script src="/_vercel/insights/script.js" defer></script>';
  // The sitemap's pages are public too (the bare domain is the home page).
  const listed = (fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8').match(/<loc>[^<]*<\/loc>/g) || []).map((l) => new URL(l.slice(5, -6).trim()).pathname.replace(/^\/|\.html$/g, '') || 'index');
  const pub = Array.from(new Set(names.concat(listed)));
  ok('every public page (' + pub.length + ') loads Vercel\'s visit counter, once, from this site', pub.every((n) => read2(n).split(COUNTER).length === 2), pub.filter((n) => read2(n).split(COUNTER).length !== 2).join(' '));
  const uncounted = fs.readdirSync(dir).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).filter((n) => !pub.includes(n));
  ok('no other page loads it (' + uncounted.length + ' pages)', uncounted.length > 20 && uncounted.every((n) => !read2(n).includes('/_vercel/insights')), uncounted.filter((n) => read2(n).includes('/_vercel/insights')).join(' '));
  ok('no public page has a script written into it, or an on...= handler', names.every((n) => inlineScript(read2(n)).length === 0 && !/\son[a-z]+=/i.test(read2(n))), names.filter((n) => inlineScript(read2(n)).length || /\son[a-z]+=/i.test(read2(n))).join(' '));
  ok('no policy page (nor About, Founders, Support, the wrong-address page) has a style written into it', names.slice(1).every((n) => !/<style\b/i.test(read2(n)) && !/\sstyle=/i.test(read2(n))), names.slice(1).filter((n) => /<style\b/i.test(read2(n)) || /\sstyle=/i.test(read2(n))).join(' '));
  ok('the home page runs its early script from this site, in its head, before its style', ((head) => { const early = head.indexOf('<script src="/assets/home-early.js"></script>'), sheet = head.indexOf('<link rel="stylesheet"'); return early >= 0 && sheet > early; })((/<head>[\s\S]*?<\/head>/.exec(read2('index')) || [''])[0]));
}

// The reader must be able to say no, or its yes means nothing: a pattern that is wrong on purpose.
// Every page that signs in (it loads assets/auth.js) is a private page: a private rule (its CSP, no-store) catches
// it, so a new signed-in page can't go out under the public rule alone.
const signedIn = fs.readdirSync(path.join(__dirname, '..', 'coming-soon')).filter((f) => f.endsWith('.html') &&
  fs.readFileSync(path.join(__dirname, '..', 'coming-soon', f), 'utf8').includes('/assets/auth.js')).map((f) => '/' + f.slice(0, -5));
ok('each of ' + signedIn.length + ' signed-in pages has a private rule (its CSP, no-store)', signedIn.length > 0 && signedIn.every(applies), signedIn.filter((p) => !applies(p)).join(' '));

// Your own AI (2026-12-09, updated 2026-12-14 for dual-host gablewalk.com + inspyx.com): both https://gablewalk.com/mcp
// and https://inspyx.com/mcp pass on to ai-connect with host-aware RFC 9728 protected-resource metadata.
const AI = 'https://btxlrfvqifnrnxffohsz.supabase.co/functions/v1/ai-connect';
const goesTo = (p, host) => ((out.routes || []).find((r) => r.dest && new RegExp(r.src).test(p) && (!r.has || (host && r.has.every((h) => h.type === 'host' && h.value === host)))) || {}).dest || '';
ok('/mcp on gablewalk.com passes host=gablewalk to ai-connect', goesTo('/mcp', 'gablewalk.com') === AI + '?host=gablewalk', goesTo('/mcp', 'gablewalk.com'));
ok('/mcp on inspyx.com is passed on to the ai-connect function', goesTo('/mcp', 'inspyx.com') === AI, goesTo('/mcp', 'inspyx.com'));
ok('its sign-in metadata on gablewalk.com passes host=gablewalk', goesTo('/.well-known/oauth-protected-resource/mcp', 'gablewalk.com') === AI + '/.well-known/oauth-protected-resource?host=gablewalk', goesTo('/.well-known/oauth-protected-resource/mcp', 'gablewalk.com'));
ok('its sign-in metadata on inspyx.com is passed on to the function\'s', goesTo('/.well-known/oauth-protected-resource/mcp', 'inspyx.com') === AI + '/.well-known/oauth-protected-resource', goesTo('/.well-known/oauth-protected-resource/mcp', 'inspyx.com'));
// A photo's view link (get_photo gives it to AI apps that drop images): passed on to the function's photo route.
const landsAt = (p) => { const r = (out.routes || []).find((x) => x.dest && new RegExp(x.src).test(p)); return r ? p.replace(new RegExp(r.src), r.dest) : ''; };
ok('a photo view link is passed on to the function\'s photo route', landsAt('/mcp/photo/abc.def') === AI + '/photo/abc.def', landsAt('/mcp/photo/abc.def'));
const notAi = ['/mcp/photo', '/mcp/photo/a/b', '/', '/mcp/x', '/mcps', '/mymcp', '/assets/mcp.js', '/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp/x', '/.well-known/apple-app-site-association', '/account'];
ok('nothing else is passed on to it', !notAi.some((p) => goesTo(p, 'gablewalk.com').startsWith(AI) || goesTo(p, 'inspyx.com').startsWith(AI)), notAi.filter((p) => goesTo(p, 'gablewalk.com').startsWith(AI) || goesTo(p, 'inspyx.com').startsWith(AI)).join(' '));

// The site's own Vercel address (2026-12-11, the SEO audit): inspyx-coming-soon.vercel.app served every page as
// well, a second copy of the whole site for search engines to find. Every address there now goes for good (308) to
// the same address on gablewalk.com, the home page too: the usual "/:path*" pattern misses "/" in Vercel's own reader,
// so the rule's pattern is "(.*)".
const VAPP = 'inspyx-coming-soon.vercel.app';
const byHost = (out.routes || []).filter((r) => (r.has || []).some((h) => h.type === 'host'));
const movedFor = (host, p) => { const r = byHost.find((x) => x.has.some((h) => h.value === host) && new RegExp(x.src).test(p)); return r && r.status === 308 ? p.replace(new RegExp(r.src), r.headers.Location) : ''; };
const VPATHS = ['/', '/pricing', '/voice-inspection-reports', '/ai-receptionist-for-home-inspectors', '/assets/page.css', '/r/' + key, '/mcp', '/.well-known/apple-app-site-association'];
ok('every address on ' + VAPP + ', the home page too, goes for good (308) to the same one on gablewalk.com', VPATHS.every((p) => movedFor(VAPP, p) === 'https://gablewalk.com' + p), VPATHS.filter((p) => movedFor(VAPP, p) !== 'https://gablewalk.com' + p).join(' '));
const OLD_PUBLIC = ['/', '/pricing', '/switch', '/about', '/support', '/refunds', '/terms', '/privacy', '/founders', '/voice-inspection-reports', '/ai-receptionist-for-home-inspectors', '/ai-home-inspection-software', '/home-inspection-report-writing-software', '/home-inspection-comment-library'];
const SITEMAP_PATHS = [...fs.readFileSync(path.join(__dirname, '..', 'coming-soon', 'sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/gablewalk\.com(\/[^<]*)<\/loc>/g)].map((m) => m[1]);
const OLD_PROTECTED = ['/.well-known/apple-app-site-association', '/signin', '/signup', '/reset', '/signin/link', '/signin-link', '/today', '/inspections', '/account', '/plan', '/oauth/consent', '/mcp', '/mcp/photo/abc.def', '/.well-known/oauth-protected-resource/mcp', '/api/places', '/pay/' + key, '/pay', '/r', '/r/' + key, '/report', '/a', '/agent', '/c', '/client', '/sign', '/join', '/repair', '/book/morales', '/book', '/assets/page.css'];
ok('inspyx.com and www.inspyx.com move public SEO pages (308) to gablewalk.com', ['inspyx.com', 'www.inspyx.com'].every((h) => OLD_PUBLIC.every((p) => movedFor(h, p) === 'https://gablewalk.com' + p)));
ok('inspyx.com and www.inspyx.com move EVERY sitemap.xml page (' + SITEMAP_PATHS.length + ') via 308 to gablewalk.com', SITEMAP_PATHS.length > 0 && ['inspyx.com', 'www.inspyx.com'].every((h) => SITEMAP_PATHS.every((p) => movedFor(h, p) === 'https://gablewalk.com' + p)), SITEMAP_PATHS.filter((p) => movedFor('inspyx.com', p) !== 'https://gablewalk.com' + p).slice(0, 10).join(' '));
ok('inspyx.com never redirects auth/session, wild-link, AASA, MCP, pay, booking, or asset routes', ['inspyx.com', 'www.inspyx.com'].every((h) => OLD_PROTECTED.every((p) => movedFor(h, p) === '')), OLD_PROTECTED.filter((p) => movedFor('inspyx.com', p) !== '').join(' '));
const ALLOWED_HOSTS = new Set([VAPP, 'inspyx.com', 'www.inspyx.com', 'gablewalk.com']);
ok('only the expected hosts carry host rules', byHost.length === 7 && byHost.every((r) => r.has.length === 1 && ALLOWED_HOSTS.has(r.has[0].value)));
// Public spot-number counter rewrite (2026-12-14): same-origin /api/places -> signup function; /signup has one
// private rule allowing Supabase + 'self' so the public pages' strict CSP stays unchanged.
const PLACES_DEST = SUPA + '/functions/v1/signup';
ok('/api/places rewrites to the signup function, and no other /api/ path does', landsAt('/api/places') === PLACES_DEST && !['/api/places/x', '/api/other', '/api'].some((p) => landsAt(p).startsWith(PLACES_DEST)), landsAt('/api/places'));
ok('/signup has one private rule allowing Supabase and this site\'s own /api/places',
  ruled.filter((r) => new RegExp(r.src).test('/signup')).length === 1 &&
  got('/signup')['Content-Security-Policy'] === "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src " + SUPA + " 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  got('/signup')['Content-Security-Policy']);

const bad = read({ headers: [{ source: '/(?!x)', headers: [{ key: 'A', value: 'b' }] }] });
ok('a pattern that is wrong on purpose is refused by the same reader', !!bad.error, bad.error ? bad.error.code : 'it was accepted');

console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
process.exit(failed ? 1 : 0);

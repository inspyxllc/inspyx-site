// A practice copy of the site on this computer: the real pages, with a made-up company and a stand-in for the server.
// Nobody's account is opened or changed, nothing is sent anywhere, and everything is forgotten when it stops. For walking
// through the signed-in pages the way an inspector would (Ro, 2026-12-26: "I want to make sure our people can use it").
//
// usage: node tools/practice.js [port]     then open http://localhost:4180/signin
//        the made-up inspector: jordan@bluefincove.test, password practice-only
//        /practice/website   a made-up website editor, to paste the sample reports link into
//        /practice/reset     starts over
//
// What stands in: signing in, the company's rows (sync, newest wins), the booking address and its public answer (open
// only when the page is on and a service is sold, and whose sample reports they are from the address alone, as
// booking/index.ts does), and empty answers for the rest. It doesn't
// hold the server's own rules for each row; the check_*.js files do that.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const port = parseInt(process.argv[2] || '4180', 10), inner = port + 1;
const HERE = 'http://localhost:' + port;
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const ME = '33333333-3333-4333-8333-333333333333';
const EMAIL = 'jordan@bluefincove.test', PASSWORD = 'practice-only';

let rows, choices, site, tick = 0;
function reset() { rows = new Map(); choices = {}; site = { button: null }; }
reset();

const files = spawn(process.execPath, [path.join(__dirname, 'serve.js'), String(inner)], { stdio: 'inherit' });
process.on('exit', () => files.kill());
['SIGINT', 'SIGTERM'].forEach((s) => process.on(s, () => process.exit(0)));

const user = () => ({ id: ME, email: EMAIL, user_metadata: choices });
const signIn = () => ({ access_token: 'practice-access', refresh_token: 'practice-renew', expires_in: 86400, user: user() });
const standing = (kind) => [...rows.values()].filter((r) => r.kind === kind && r.deleted_at === null && r.data.deletedAt == null).map((r) => r.data);

function sync(body) {
  const applied = [];
  for (const r of body.push || []) {
    const key = r.kind + '/' + r.id, held = rows.get(key), newer = !held || r.updated_at > held.updated_at;
    if (newer) rows.set(key, Object.assign({}, r, { changed_at: new Date(Date.UTC(2026, 11, 26) + (++tick)).toISOString() }));
    applied.push({ kind: r.kind, id: r.id, applied: newer });
  }
  return { rows: [...rows.values()], next: null, more: false, applied, skipped: [] };
}
function booking(body) {
  if (body.action === 'slug') return [200, {}];
  const b = standing('booking_settings')[0], sold = standing('price_services').filter((s) => s.parentId == null);
  const p = standing('inspector_profile')[0] || {};
  if (body.action === 'samples') {
    return b && b.slug === body.slug && p.companyName ? [200, { state: 'open', inspector: { name: p.inspectorName || null, company: p.companyName } }] : [404, { state: 'gone' }];
  }
  if (!b || !b.on || b.slug !== body.slug || !sold.length) return [404, { state: 'gone' }];
  return [200, { state: 'open', inspector: { name: p.inspectorName || null, company: p.companyName || null }, timeZone: b.timeZone,
    services: sold.map((s) => ({ id: s.id, name: s.name, description: s.description || null, feeCents: s.feeCents, minutes: s.minutes, parentId: null, asks: [] })),
    questions: [], length: 180, days: [] }];
}
function answer(p, method, body) {
  if (p === '/auth/v1/token') {
    if (body.refresh_token) return [200, signIn()];
    return body.email === EMAIL && body.password === PASSWORD ? [200, signIn()] : [400, { error: 'invalid_grant' }];
  }
  if (p === '/auth/v1/user') { if (method === 'PUT') Object.assign(choices, body.data || {}); return [200, user()]; }
  if (p.startsWith('/auth/v1/')) return [204, null];
  if (p === '/functions/v1/org') return [200, { org: ME, role: 'owner', can_see_money: true, members: 1 }];
  if (p === '/functions/v1/sync') return [200, sync(body)];
  if (p === '/functions/v1/booking') return booking(body);
  if (p === '/functions/v1/needs') return [200, { needs: [], as_of: new Date().toISOString() }];
  if (p === '/functions/v1/payments') return [200, { state: 'none', payouts: false, card_fee: null }];
  if (p === '/functions/v1/spex-business') return [200, { on: false, address: '', rows: [], items: [], next: null, counters: { today: 0, week: 0 } }];
  return [404, { error: 'not in the practice copy' }];
}

// Every page gets one small script: a note that this is practice, and links to gablewalk.com opened here instead.
const NOTE = `(function () {
  var n = document.createElement('div');
  n.id = 'practice-note';
  n.textContent = 'Practice copy: a made-up company. Nothing here is real.';
  n.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483647;padding:9px 14px;border-radius:999px;background:#1D1D1F;color:#fff;font:600 13px/1.2 -apple-system,Segoe UI,Arial,sans-serif;pointer-events:none';
  if (window.top === window) document.body.appendChild(n);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="https://gablewalk.com/"]');
    if (a) a.href = a.href.replace('https://gablewalk.com', location.origin);
  }, true);
})();`;

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const siteName = () => (standing('inspector_profile')[0] || {}).companyName || 'Your company';
const siteBody = () => `<div class="site"><div class="site-top"><strong>${esc(siteName())}</strong><nav><span>Home</span><span>Services</span><span>About</span><span>Contact</span></nav></div>
<div class="site-hero"><div><h1>Know your home before you buy it.</h1><p>Home inspections across Tampa Bay. Clear reports, delivered fast.</p>
${site.button ? `<a class="site-btn" href="${esc(site.button.link)}">${esc(site.button.text)}</a>` : '<span class="site-gap">Your button will show here</span>'}</div>
<img src="/sample-public/florida-4-point/front.jpg" alt=""></div></div>`;
const SITE_CSS = `*{box-sizing:border-box;margin:0}body{font:17px/1.5 Georgia,serif;color:#17324A;background:#fff}
.site-top{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:22px 5%;border-bottom:1px solid #DCE5EC;font-size:21px}
.site-top nav{display:flex;gap:26px;font:15px Arial,sans-serif;color:#4A6072}
.site-hero{display:grid;grid-template-columns:1fr 1.15fr;gap:5%;align-items:center;padding:52px 5%}
.site-hero h1{font-size:clamp(30px,3.6vw,50px);line-height:1.12;margin-bottom:16px}.site-hero p{margin-bottom:26px;color:#4A6072}
.site-hero img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:6px}
.site-btn{display:inline-block;padding:15px 28px;border-radius:6px;background:#0E6E83;color:#fff;font:600 17px Arial,sans-serif;text-decoration:none}
.site-gap{display:inline-block;padding:14px 22px;border:2px dashed #A9BDCB;border-radius:6px;color:#5F7789;font:15px Arial,sans-serif}
@media(max-width:900px){.site-hero{grid-template-columns:1fr}.site-top nav{display:none}}`;
const EDIT_CSS = `.ed{display:grid;grid-template-columns:330px 1fr;min-height:100vh;background:#ECEFF3}
.ed-side{padding:26px 24px;background:#fff;border-right:1px solid #D9DEE5;font:16px/1.45 Arial,sans-serif;color:#1D1D1F}
.ed-side h2{font-size:22px;margin-bottom:6px}.ed-side p{color:#5A616B;font-size:15px;margin-bottom:22px}
.ed-side label{display:block;font-weight:600;font-size:15px;margin-bottom:18px}
.ed-side input{display:block;width:100%;margin-top:7px;padding:13px;border:1px solid #B9C0CA;border-radius:8px;font:16px Arial,sans-serif}
.ed-side button{width:100%;padding:14px;border:0;border-radius:8px;background:#3B3F98;color:#fff;font:600 16px Arial,sans-serif;cursor:pointer}
.ed-side .ed-live{display:block;margin-top:18px;color:#3B3F98;font-weight:600}
.ed-view{padding:26px}.ed-view .site{background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 10px 30px rgba(20,30,50,.14)}`;
const pageOf = (title, css, body) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head><body>${body}<script src="/practice/note.js"></script></body></html>`;
const editor = () => pageOf('Website editor (practice)', SITE_CSS + EDIT_CSS, `<div class="ed"><form class="ed-side" method="post" action="/practice/website"><h2>Add a button</h2><p>A made-up website editor, standing in for Wix, Squarespace, WordPress or GoDaddy.</p>
<label>Button text<input name="text" value="${esc(site.button ? site.button.text : '')}" autocomplete="off"></label><label>Where it goes (link)<input name="link" value="${esc(site.button ? site.button.link : '')}" autocomplete="off"></label>
<button>${site.button ? 'Update' : 'Add button'}</button>${site.button ? '<a class="ed-live" href="/practice/site">See your website</a>' : ''}</form><div class="ed-view">${siteBody()}</div></div>`);

const read = (req) => new Promise((done) => { const got = []; req.on('data', (c) => got.push(c)); req.on('end', () => done(Buffer.concat(got).toString('utf8'))); });
const swap = (t) => t.split(SERVER).join(HERE);

http.createServer(async (req, res) => {
  const p = req.url.split('?')[0], html = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' };
  // Only this computer's own pages: a site open in another tab can't write here.
  if (req.method !== 'GET' && req.headers.origin && req.headers.origin !== HERE) { res.writeHead(403); res.end(); return; }
  if (/^\/(auth|functions)\/v1\//.test(p)) {
    let body = {};
    try { body = JSON.parse(await read(req) || '{}'); } catch (e) { body = {}; }
    const [status, json] = answer(p, req.method, body);
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(json === null ? '' : JSON.stringify(json));
    return;
  }
  if (p === '/practice/note.js') { res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }); res.end(NOTE); return; }
  if (p === '/practice/reset') { reset(); res.writeHead(200, Object.assign({}, html, { 'Clear-Site-Data': '"storage"' })); res.end(pageOf('Starting over', SITE_CSS, '<p style="padding:40px">Starting over. <a href="/signin">Sign in</a></p>')); return; }
  if (p === '/practice/website' && req.method === 'POST') {
    const f = new URLSearchParams(await read(req)), link = String(f.get('link') || '').trim();
    site.button = /^https:\/\/\S+$/.test(link) ? { text: String(f.get('text') || '').trim() || 'Button', link } : null;
    res.writeHead(303, { Location: '/practice/website' }); res.end(); return;
  }
  if (p === '/practice/website') { res.writeHead(200, html); res.end(editor()); return; }
  if (p === '/practice/site') { res.writeHead(200, html); res.end(pageOf(siteName(), SITE_CSS, siteBody())); return; }
  const ask = http.request({ host: 'localhost', port: inner, path: req.url, method: req.method, headers: { range: req.headers.range || '' } }, (got) => {
    const head = Object.assign({}, got.headers), type = head['content-type'] || '';
    Object.keys(head).forEach((k) => { if (k === 'content-security-policy') head[k] = swap(head[k]).replace(/connect-src /, "connect-src 'self' "); });
    if (!/^(text\/html|text\/javascript)/.test(type)) { res.writeHead(got.statusCode, head); got.pipe(res); return; }
    const parts = [];
    got.on('data', (c) => parts.push(c));
    got.on('end', () => {
      let t = swap(Buffer.concat(parts).toString('utf8'));
      if (type.startsWith('text/html')) t = t.replace('</body>', '<script src="/practice/note.js"></script></body>');
      delete head['content-length']; delete head['transfer-encoding'];
      res.writeHead(got.statusCode, head); res.end(t);
    });
  });
  ask.on('error', () => { res.writeHead(502); res.end(); });
  req.pipe(ask);
}).listen(port, '127.0.0.1', () => console.log('practice copy at ' + HERE + '/signin'));

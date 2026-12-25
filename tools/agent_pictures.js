// Takes the home page's three pictures of the report (coming-soon/assets/agents: open, ranked, repair) from the real
// report page and repair request builder, on the made-up sample report (coming-soon/sample-public). Nothing is sent.
//
// usage: node tools/agent_pictures.js <out folder>        writes open.png, ranked.png and repair.png, 780 by 1200
//        (CHROME=<path to Chrome> when it isn't found; needs Node 22 and nothing installed)
//
// Run it on a Mac: the report's lettering is the device's own, and a Mac has an iPhone's. (Chrome doesn't find the
// headings' New York by its name, so the Mac's own file is lent to the page here; it never goes on the site.)
// Then, for each picture:
//   convert open.png -strip -quality 86 open.webp    and    convert open.png -strip -quality 86 open.jpg
// In these pictures the water heater's rust is the safety hazard and the subpanel is not, so that the first finding
// in the list and the second in the repair request are the same one, with its photo.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const out = path.resolve(process.argv[2] || '.');
const SITE = path.join(__dirname, '..', 'coming-soon');
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/opt/pw-browsers/chromium']
  .find((p) => fs.existsSync(p));

function sample() {
  const words = fs.readFileSync(path.join(SITE, 'sample-public', 'report.json'), 'utf8').replace(/\{\{company\}\}/g, 'Rivera Home Inspections').replace(/\{\{inspector\}\}/g, 'Alex Rivera');
  const answer = JSON.parse(words), r = answer.report;
  delete answer.sample;   // no "Sample report" tag: the home page says what the pictures are
  const swap = { '4.1': 'MD', '5.1': 'SH' };
  r.sections.forEach((s) => {
    s.items.forEach((i) => i.findings.forEach((f) => { if (swap[f.number]) f.category = swap[f.number]; }));
    s.counts = { SH: 0, MD: 0, MN: 0, NT: 0 };
    s.items.forEach((i) => i.findings.forEach((f) => { s.counts[f.category]++; }));
  });
  const group = (code) => r.glance2.groups.find((g) => g.code === code).rows;
  const sh = group('SH'), md = group('MD'), at = (rows, n) => rows.findIndex((x) => x.number === n);
  const panel = sh.splice(at(sh, '4.1'), 1)[0], rust = md.splice(at(md, '5.1'), 1)[0];
  sh.unshift(rust); md.push(panel);
  return answer;
}

const NEW_YORK = '/System/Library/Fonts/NewYork.ttf';
const PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/assets/report.css"><link rel="stylesheet" href="/assets/repair.css">
<style>${fs.existsSync(NEW_YORK) ? '@font-face{font-family:"New York"; src:url(/ny.ttf); font-weight:400 1000}' : ''}</style></head><body><div id="app" aria-busy="true"></div>
<script>window.fetch = function (u, i) { var b = JSON.parse(i.body); return Promise.resolve(new Response(JSON.stringify(b.repair === 'get' ? { state: 'repair', role: 'agent', items: [], note: '' } : { state: 'saved', total_cents: 85000 }), { status: 200, headers: { 'Content-Type': 'application/json' } })); };
window.INSPYX_REPORT = { answer: ${JSON.stringify(sample()).replace(/</g, '\\u003c')} };</script>
<script src="/assets/repair.js"></script><script src="/assets/report.js"></script>
<script>document.dispatchEvent(new CustomEvent('inspyx:report-open', { detail: { key: 'PICTURE', version: 1, report: window.INSPYX_REPORT.answer.report } }));</script></body></html>`;

const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4' };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/') { r.setHeader('Content-Type', 'text/html; charset=utf-8'); return r.end(PAGE); }
  if (p === '/ny.ttf' && fs.existsSync(NEW_YORK)) { r.setHeader('Content-Type', 'font/ttf'); return r.end(fs.readFileSync(NEW_YORK)); }
  const f = path.join(SITE, p);
  if (!f.startsWith(SITE + path.sep) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream');
  r.end(fs.readFileSync(f));
});

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
(async () => {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  // A Chrome of its own, with a profile of its own: nobody's open windows are touched.
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-pictures-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + home, '--no-first-run', '--no-sandbox', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((done, no) => {
    let said = '';
    chrome.stderr.on('data', (d) => { said += d; const m = /ws:\/\/[^:]+:(\d+)\//.exec(said); if (m) done(m[1]); });
    setTimeout(() => no(new Error('Chrome did not start: ' + said.slice(0, 400))), 20000);
  });
  const tab = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl), asked = new Map(); let n = 0;
  await new Promise((done) => { ws.onopen = done; });
  ws.onmessage = (m) => { const a = JSON.parse(m.data); if (asked.has(a.id)) { asked.get(a.id)(a); asked.delete(a.id); } };
  const send = (method, params) => new Promise((done, no) => { asked.set(++n, (a) => (a.error ? no(new Error(method + ': ' + a.error.message)) : done(a.result))); ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
  const run = async (js) => { const a = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); if (a.exceptionDetails) throw new Error(JSON.stringify(a.exceptionDetails.exception.description)); return a.result.value; };
  const shot = async (name, clip) => {
    const a = await send('Page.captureScreenshot', { format: 'png', clip });
    fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(a.data, 'base64'));
    console.log(name, Math.round(clip.width * clip.scale * 2) + ' by ' + Math.round(clip.height * clip.scale * 2));
  };
  const open = async (h) => {
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: h, deviceScaleFactor: 2, mobile: true });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + '/' });
    await wait(1200);
    await run(`Promise.all([...document.images].map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); })).then(() => 1)`);
    await run('document.fonts.ready.then(() => 1)');
    await wait(600);
  };
  fs.mkdirSync(out, { recursive: true });
  await send('Page.enable');

  await open(600);
  await shot('open', { x: 0, y: 0, width: 390, height: 600, scale: 1 });

  await run(`document.getElementById('glance').scrollIntoView(); scrollBy(0, 20); 1`); await wait(500);
  const y = await run('scrollY');
  await shot('ranked', { x: 0, y, width: 390, height: 600, scale: 1 });

  await open(844);
  await run(`(async () => {
    const wait = (ms) => new Promise((d) => setTimeout(d, ms)), q = (s) => document.querySelector(s);
    const add = (t) => [...document.querySelectorAll('[data-finding-card]')].find((c) => c.textContent.includes(t)).querySelector('.rr-add').click();
    add('Roof leak'); add('Rust at'); q('.rr-open').click(); await wait(500);
    q('.rr-item [data-rr-ask="credit"]').click(); await wait(100);
    const a = q('[data-rr-amount]'); a.value = '850.00'; a.dispatchEvent(new Event('input', { bubbles: true })); await wait(900);
    document.activeElement.blur(); document.documentElement.classList.add('by-touch');
    const s = q('.rr-sheet'), first = q('.rr-item'), head = q('.rr-h');
    s.scrollTop += first.getBoundingClientRect().top - head.getBoundingClientRect().bottom - 14; await wait(300);
  })()`);
  const b = await run(`(() => { const r = document.querySelector('.rr-sheet').getBoundingClientRect(); return { x: r.left + 1, y: r.top + scrollY, width: r.width - 2 }; })()`);
  await shot('repair', { x: b.x, y: b.y, width: b.width, height: b.width * 1200 / 780, scale: 390 / b.width });

  ws.close(); chrome.kill(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });

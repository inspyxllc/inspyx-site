// Takes the still pictures of the home page's phone, tablet and laptop (coming-soon/assets/agents: phone, tablet,
// laptop) from the page that plays inside them, /report-demo: the real report page and repair request on the made-up
// sample report. Each is what stands in its device before the page inside it has loaded, and without a script.
//
// usage: node tools/agent_pictures.js <out folder>        writes phone.png, tablet.png and laptop.png
//        (CHROME=<path to Chrome> when it isn't found; needs Node 22 and nothing installed)
//
// Take them again when the report's look changes. Run it on a Mac: the report's lettering is the device's own, and a Mac
// has an iPhone's. (Chrome doesn't find the headings' New York by its name, so the Mac's own file is lent to the page
// here; it never goes on the site.) Then, for each picture:
//   convert phone.png -strip -quality 84 phone.webp
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const out = path.resolve(process.argv[2] || '.');
const SITE = path.join(__dirname, '..', 'coming-soon');
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/opt/pw-browsers/chromium']
  .find((p) => fs.existsSync(p));

const NEW_YORK = '/System/Library/Fonts/NewYork.ttf';
const LENT = fs.existsSync(NEW_YORK) ? '<style>@font-face{font-family:"New York"; src:url(/ny.ttf); font-weight:400 1000}</style></head>' : '</head>';

const TYPES = { '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.json': 'application/json' };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/report-demo') { r.setHeader('Content-Type', 'text/html; charset=utf-8'); return r.end(fs.readFileSync(path.join(SITE, 'report-demo.html'), 'utf8').replace('</head>', LENT)); }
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
  fs.mkdirSync(out, { recursive: true });
  await send('Page.enable');
  // the phone's picture is the report itself, not the email it starts from: "free" leaves that out
  for (const [name, ask, w, h, scale] of [['phone', 'phone&free', 390, 744, 2], ['tablet', 'tablet', 768, 1000, 1.5], ['laptop', 'laptop', 1180, 690, 1.5]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + '/report-demo?d=' + ask });
    await wait(1200);
    await run('REPORT_DEMO.ready.then(() => document.fonts.ready).then(() => 1)');
    await wait(900);
    const a = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(a.data, 'base64'));
    console.log(name, w * scale + ' by ' + h * scale);
  }

  ws.close(); chrome.kill(); server.close();
})().catch((e) => { console.error(e); process.exit(1); });

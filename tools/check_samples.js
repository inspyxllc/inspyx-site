// Checks of the samples page (gablewalk.com/samples) and the four samples behind its buttons, in a real browser under
// vercel.json's own rules.
// usage: node tools/report_serve.js --port 4174 &   node tools/check_samples.js [http://localhost:4174]
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const base = process.argv[2] || 'http://localhost:4174';
const SITE = path.join(__dirname, '..', 'coming-soon');
const FORMS = { 'florida-4-point': '4118 Egret Landing Court', 'florida-wind-mitigation': '4118 Egret Landing Court', texas: '2716 Quarry Heron Lane' };
let bad = 0;
const ok = (what, yes, more) => { if (!yes) bad++; console.log((yes ? 'ok    ' : 'FAIL  ') + what + (yes || more === undefined ? '' : '  ' + more)); };

async function open(browser, at, o = {}) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 1280, height: o.w && o.w < 500 ? 844 : 900 } });
  const page = await ctx.newPage();
  const said = [], asked = [];
  page.on('console', (m) => { if (m.type() === 'error') said.push(m.text()); });
  page.on('pageerror', (e) => said.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400) said.push(r.status() + ' ' + r.url()); });
  await page.route('**/functions/v1/booking', (route) => {
    asked.push(route.request().postData());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const answer = o.inspector ? { state: 'open', inspector: o.inspector } : { state: 'none' };
    return route.fulfill({ status: 200, headers, contentType: 'application/json', body: JSON.stringify(answer) });
  });
  const res = await page.goto(base + at, { waitUntil: 'load' });
  if (!at.startsWith('/samples')) await page.waitForSelector('main.doc', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
  return { ctx, page, res, said, asked };
}
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const hrefs = (page) => page.$$eval('a.sm-go', (l) => l.map((a) => a.getAttribute('href')));
const hasPdf = (page) => page.$$eval('a, button', (l) => l.some((a) => /PDF/.test(a.textContent)));

(async () => {
  const browser = await chromium.launch();

  for (const w of [320, 390, 768, 1280]) {
    const { ctx, page, res, said, asked } = await open(browser, '/samples', { w });
    for (const img of await page.$$('img')) await img.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    ok('/samples at ' + w + ' px: fits, every picture loads, nothing is refused', await fits(page) && await page.$$eval('img', (l) => l.length === 8 && l.every((i) => i.naturalWidth > 0)) && !said.length, said.join(' | '));
    if (w === 1280) {
      ok('/samples: the home inspection, then the three forms', (await hrefs(page)).join(' ') === '/sample /sample?r=florida-4-point /sample?r=florida-wind-mitigation /sample?r=texas');
      ok('/samples: noindex, framed by nobody, and with no name it asks for none', /noindex/.test(res.headers()['x-robots-tag'] || '') && res.headers()['x-frame-options'] === 'DENY' && !asked.length);
      const r = JSON.parse(fs.readFileSync(path.join(SITE, 'sample-public', 'report.json'), 'utf8')).report;
      const found = r.sections.reduce((n, s) => n + s.items.reduce((m, i) => m + i.findings.length, 0), 0);
      const words = await page.textContent('.sm-count');
      const photos = words.match(/(\d+) photos/)[1];
      ok('/samples: the counts are the home sample\'s own', words.startsWith(found + ' findings, ') && words.includes(', ' + r.sections.length + ' parts') && JSON.stringify(r.counts).includes(photos), words + ' ' + JSON.stringify(r.counts));
    }
    await ctx.close();
  }

  for (const [form, address] of Object.entries(FORMS)) {
    for (const w of [390, 1280]) {
      const { ctx, page, said } = await open(browser, '/sample?r=' + form, { w });
      const height = await page.evaluate(() => document.body.scrollHeight);
      for (let y = 0; y < height; y += 700) { await page.evaluate((to) => scrollTo(0, to), y); await page.waitForTimeout(30); }
      await page.waitForTimeout(300);
      ok(form + ' at ' + w + ' px: its own report, fits, every picture loads', (await page.textContent('h1')).trim() === address && await fits(page) && await page.$$eval('main img', (l) => l.length > 5 && l.every((i) => !i.complete || i.naturalWidth > 0)) && !said.length, said.join(' | '));
      ok(form + ' at ' + w + ' px: its PDF is offered', await hasPdf(page));
      await ctx.close();
    }
    const text = fs.readFileSync(path.join(SITE, 'sample-public', form, 'report.json'), 'utf8');
    const answer = JSON.parse(text);
    const named = Object.values(answer.files).concat([answer.pdf]).flatMap((f) => [f.url, f.thumb]).filter(Boolean);
    ok(form + ': every file it names is there, in its own folder', named.every((u) => u.startsWith('/sample-public/' + form + '/') && fs.existsSync(path.join(SITE, u))));
    ok(form + ': no private name or address is left in it', !/localhost|Rivera|[0-9a-f]{64}/.test(text));
  }

  // An inspector's own link: their company, their samples, and none of Gablewalk's own buttons.
  {
    const inspector = { name: 'Dana Morales', company: 'Morales <b>Home</b> Inspections' };
    const s = await open(browser, '/samples/morales', { inspector, w: 390 });
    ok('/samples/<name>: their company, as text, and no Gablewalk header', (await s.page.textContent('.sm-company')) === inspector.company && await s.page.isVisible('.sm-company') && !(await s.page.isVisible('.gw-head')) && await s.page.isVisible('.sm-made') && !s.said.length, s.said.join(' | '));
    ok('/samples/<name>: every button stays on their samples', (await hrefs(s.page)).join(' ') === '/sample/morales /sample/morales?r=florida-4-point /sample/morales?r=florida-wind-mitigation /sample/morales?r=texas', (await hrefs(s.page)).join(' '));
    await s.ctx.close();
    const f = await open(browser, '/sample/morales?r=texas', { inspector });
    ok('a form under their name: no signature drawn for them, the form\'s PDF stays, and the note says whose name it has', (await f.page.textContent('.sample-note')).includes('made-up inspector’s name') && await hasPdf(f.page) && !(await f.page.content()).includes('signature.png'));
    await f.ctx.close();
    const h = await open(browser, '/sample/morales', { inspector });
    ok('the home inspection under their name: no PDF, as before', !(await hasPdf(h.page)));
    await h.ctx.close();
  }
  {
    const { ctx, page } = await open(browser, '/samples/nobody-here');
    ok('/samples/<unknown name>: the page as it is written', await page.isVisible('.gw-head') && !(await page.isVisible('.sm-company')) && (await hrefs(page))[0] === '/sample');
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, '/sample?r=../../x');
    ok('/sample?r=<anything else> opens the home inspection', (await page.textContent('main.doc')).includes('Exterior & Grounds'));
    await ctx.close();
  }
  await browser.close();
  console.log(bad ? bad + ' failed' : 'all good');
  process.exit(bad ? 1 : 0);
})();

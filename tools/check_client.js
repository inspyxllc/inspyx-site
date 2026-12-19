// Self-checks for a client's page: /c (one page per inspection: the job, then sign, pay and the report).
// NOTHING REAL IS ASKED. The client and sign functions are stand-ins this test runs itself, answering as the live ones
// do (backend/supabase/functions/client and sign in the app's repo). The keys are made up; any other request that
// tries to leave the site is stopped and counted as a failure. The browser runs in New York time.
// usage: node tools/serve.js &   then   node tools/check_client.js
//        (in Safari's engine instead of Chrome's: BROWSER=webkit node tools/check_client.js)
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;

const url = process.env.URL || 'http://localhost:4173/';
const HOME = new URL(url).origin;
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const FN = SERVER + '/functions/v1/client';
const SIGN_FN = SERVER + '/functions/v1/sign';
// Made-up keys, built at run time so no literal here looks like a secret.
const PAGE_KEY = 'C'.repeat(11) + 'd'.repeat(11);
const SIGN_KEY = '3f2504e0-4f89-41d3-9a0c-0305e82c3301.' + 'S'.repeat(22);
const PAY = SERVER + '/functions/v1/pay/' + 'P'.repeat(22);
const PDF = SERVER + '/storage/v1/object/sign/reports/x/y/pdf/z.pdf?token=dl&download=Report.pdf';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const TIMEOUT = /localhost/.test(url) ? 8000 : 20000;
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };

// The longest real names the page must hold (the design's own): a company, a street, a client and an inspector.
const COMPANY = 'Sunshine Florida Licensed Home Inspections & Wind Mitigation LLC';
const STREET = '12345 Northwest Little River Boulevard, Unit 1708';
const CLIENT = 'Maria Fernanda de los Ángeles Rodríguez-Villanueva';
const INSPECTOR = 'Christopher Alexander Montgomery-Okonkwo';
const JOB = {
  starts_at: '2026-12-01T14:00:00.000Z', ends_at: '2026-12-01T16:00:00.000Z', time_zone: 'America/New_York',
  address: [STREET, 'North Miami Beach, FL 33169'],
  company: { name: COMPANY, phone: '+1 (305) 555-0100' }, inspector: { name: INSPECTOR, license: 'HI-12345' },
};
const TO_SIGN = { state: 'to_sign', url: 'https://inspyx.com/sign#' + SIGN_KEY, signed_at: null };
const SIGNED = { state: 'signed', signed_at: '2026-11-28T15:00:00.000Z', signer_name: CLIENT };
const DUE = { state: 'due', amount_due_cents: 42500, total_cents: 42500, url: PAY };
const PAID = { state: 'paid', amount_due_cents: 0, total_cents: 42500 };
const report = (state, more) => Object.assign({ state, published_at: state === 'waiting' ? null : '2026-12-01T23:40:00.000Z', waiting_for: [], counts: null }, more || {});
const VIEW = (steps, over) => Object.assign({ state: 'open', job: JOB, client: { name: CLIENT }, steps }, over || {});
const BEFORE = VIEW({ sign: TO_SIGN, pay: DUE, report: report('waiting') });
const READY = VIEW({ sign: SIGNED, pay: PAID, report: report('ready', { counts: { safety: 2, repairs: 11, to_watch: 7 } }) });

async function open(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 1280, height: 900 }, locale: 'en-US', timezoneId: 'America/New_York', userAgent: o.ua || WINDOWS });
  const page = await ctx.newPage();
  // The calendar file the page makes, kept as it is handed to the browser (the page's own rules let nothing read it back).
  await page.addInitScript(() => { const make = URL.createObjectURL; window.__made = []; URL.createObjectURL = (b) => { window.__made.push(b); return make.call(URL, b); }; });
  page.setDefaultTimeout(TIMEOUT);
  const errs = [], away = [], calls = [], signCalls = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
  await page.route((u) => !u.href.startsWith(HOME) && !u.href.startsWith('data:') && !u.href.startsWith('blob:'), async (route) => {
    const req = route.request(), u = req.url();
    const cors = { 'access-control-allow-origin': '*' };
    if ((u === FN || u === SIGN_FN) && req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': 'accept, content-type', 'access-control-allow-methods': 'POST' } });
    const reply = (status, b) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(b) });
    if (u === SIGN_FN) {
      const body = JSON.parse(req.postData() || '{}');
      signCalls.push(body);
      if (body.key !== SIGN_KEY) return reply(404, { state: 'gone' });
      if (body.action === 'view') return reply(200, { state: 'open', title: 'Agreement', text: 'I agree. [Initials]', textSha256: 'ab'.repeat(32), initials: 1, inspector: { name: INSPECTOR, company: COMPANY }, booking: {} });
      return reply(200, { state: 'signed' });
    }
    if (u === PDF) return route.fulfill({ status: 200, contentType: 'application/pdf', body: '%PDF-1.4' });
    if (u !== FN) { away.push(u); return route.abort(); }
    const body = JSON.parse(req.postData() || '{}');
    calls.push({ body, headers: req.headers() });
    const a = o.answer(body, calls.length);
    if (a === 'down') return route.abort('failed');
    return reply(a.status || 200, a.json || a);
  });
  await page.goto(url.replace(/\/$/, '') + (o.path || '/c#' + PAGE_KEY));
  return { page, ctx, errs, away, calls, signCalls };
}
const visible = (page, sel) => page.locator(sel).first().isVisible();
// Safari's engine ends a grid's or a flex box's text with a line break: the words are what count.
const said = async (page, sel) => (await page.locator(sel).first().innerText()).trim();
const settled = (page) => page.waitForFunction(() => !document.querySelector('[data-state="loading"]') || document.querySelector('[data-state="loading"]').hidden);

(async () => {
  const browser = await engine.launch();
  try {
    await group('the key', async () => {
      const t = await open(browser, { answer: () => BEFORE });
      await settled(t.page);
      ok('the key is taken out of the address at once', new URL(t.page.url()).hash === '' && new URL(t.page.url()).pathname === '/c', t.page.url());
      ok('asked once, with the key in the body only', t.calls.length === 1 && JSON.stringify(t.calls[0].body) === JSON.stringify({ key: PAGE_KEY }));
      ok('never with a referrer', !t.calls.some((c) => c.headers.referer));
      ok('nothing else leaves the site', t.away.length === 0, t.away.join(' '));
      ok('no error', t.errs.length === 0, t.errs.join(' | '));
      await t.page.reload();
      await settled(t.page);
      ok('a reload opens it again, from this tab', t.calls.length === 2 && t.calls[1].body.key === PAGE_KEY && await visible(t.page, '.cp-hero'));
      await t.ctx.close();
      const none = await open(browser, { path: '/c', answer: () => BEFORE });
      await none.page.waitForTimeout(300);
      ok('no key: the link isn\'t open, and nothing is asked', await visible(none.page, '[data-state="gone"]') && none.calls.length === 0);
      await none.ctx.close();
    });

    await group('before the visit, nothing done', async () => {
      const t = await open(browser, { answer: () => BEFORE });
      await settled(t.page);
      const p = t.page;
      ok('the company, the day and the time in its zone', (await said(p, '.co-name')) === COMPANY && /Tuesday, December 1/.test(await said(p, '.when')) && /9:00\s*–\s*11:00\sAM Eastern/.test(await said(p, '.when small')), await said(p, '.when'));
      ok('the address on two lines', (await said(p, '.where [data-v="street"]')) === STREET && (await said(p, '.where .loc')) === 'North Miami Beach, FL 33169');
      const dir = await p.locator('[data-directions]').getAttribute('href');
      ok('Directions: the address, to a maps app', /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=12345%20Northwest/.test(dir), dir);
      ok('Add to calendar: an .ics file made here', /^blob:/.test(await p.locator('[data-calendar]').getAttribute('href')));
      const ics = await p.evaluate(async () => window.__made.length ? window.__made[window.__made.length - 1].text() : '');
      ok('the event: when, where, and with whom', /DTSTART:20261201T140000Z/.test(ics) && /DTEND:20261201T160000Z/.test(ics) && /SUMMARY:Home inspection with Sunshine Florida/.test(ics) && /LOCATION:12345 Northwest Little River Boulevard\\, Unit 1708/.test(ics), ics.split('\r\n').slice(5, 10).join(' | '));
      ok('three steps on the rail, the agreement ringed', (await p.locator('.rail .node:visible').count()) === 3 && await p.locator('[data-node="sign"].now').count() === 1);
      ok('sign: Review and sign, on this page', await visible(p, '[data-step="sign"] [data-go="sign"]') && (await p.locator('[data-go="sign"]').getAttribute('href')) === '#sign');
      ok('pay waits for the signing', /\$425\.00, after you sign\./.test(await said(p, '[data-step="pay"] [data-show="after-sign"]')) && !(await visible(p, '[data-pay]')));
      ok('the report waits for the visit, and the steps still owed', await visible(p, '[data-show="waiting-owed"]') && !(await visible(p, '[data-show="waiting-ready"]')) && !(await visible(p, '[data-published]')));
      ok('the inspector, the licence, and Call or text', (await said(p, '.who b')) === INSPECTOR && /Lic\. HI-12345/.test(await said(p, '.who')) && (await p.locator('[data-call]').getAttribute('href')) === 'tel:+13055550100');
      ok('whose page it is', (await said(p, '[data-private]')) === 'Private to you: this link is for ' + CLIENT + '.');
      ok('no counts before the report', !(await visible(p, '[data-counts]')));
      await t.ctx.close();
      const mac = await open(browser, { answer: () => BEFORE, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15' });
      await settled(mac.page);
      ok('on an iPhone, Directions opens Apple Maps', /^https:\/\/maps\.apple\.com\/\?daddr=12345%20Northwest/.test(await mac.page.locator('[data-directions]').getAttribute('href')));
      await mac.ctx.close();
    });

    await group('signed, money due', async () => {
      const t = await open(browser, { answer: () => VIEW({ sign: SIGNED, pay: { ...DUE, amount_due_cents: 10000 }, report: report('locked', { waiting_for: ['pay'] }) }) });
      await settled(t.page);
      const p = t.page;
      ok('the agreement is done, signed on its day by its signer', await p.locator('[data-node="sign"].done').count() === 1 && (await said(p, '[data-step="sign"] .folded')) === 'Signed Nov 28, 2026 by ' + CLIENT);
      ok('pay is ringed, with its link', await p.locator('[data-step="pay"].now').count() === 1 && (await p.locator('[data-pay]').getAttribute('href')) === PAY && (await said(p, '[data-pay]')) === 'Pay $100.00 by card');
      ok('part paid: the total, and what is still due', /Inspection total\s*\$425\.00/.test(await said(p, '.lines')) && /Still due\s*\$100\.00/.test(await said(p, '.lines')));
      ok('the report says it waits for payment only', await visible(p, '[data-show="locked-pay"]') && (await said(p, '[data-node="report"] .sub')) === 'After payment' && await visible(p, '[data-published]'));
      ok('a held report shows no counts', !(await visible(p, '[data-counts]')));
      await t.ctx.close();
    });

    await group('ready', async () => {
      const t = await open(browser, { answer: (b) => b.report ? { state: 'open', pdf: { url: PDF, name: 'Report.pdf' } } : READY });
      await settled(t.page);
      const p = t.page;
      ok('the report is ringed and ready', await p.locator('[data-step="report"].now').count() === 1 && await visible(p, '[data-show="title-ready"]'));
      ok('the counts: Safety, Repairs, To watch', (await said(p, '[data-v="safety"]')) === '2' && (await said(p, '[data-v="repairs"]')) === '11' && (await said(p, '[data-v="to-watch"]')) === '7');
      ok('the cover: the street and the client, unblurred', (await said(p, '.cover b')) === STREET && /Prepared for Maria/.test(await said(p, '.cover em')) && !(await p.locator('[data-rep].locked').count()));
      ok('Open your report goes to the report on this page', (await p.locator('[data-go="report"]').getAttribute('href')) === '#report');
      ok('paid: folded, with nothing more to pay', await p.locator('[data-step="pay"].done').count() === 1 && await visible(p, '[data-show="paid"]'));
      const [dl] = await Promise.all([p.waitForRequest(PDF), p.locator('[data-pdf]').click()]);
      ok('Download the PDF: the report\'s own file, asked by this page\'s key', !!dl && JSON.stringify(t.calls[1].body) === JSON.stringify({ key: PAGE_KEY, report: true }));
      await t.ctx.close();
      const bad = await open(browser, { answer: (b) => b.report ? { state: 'open', pdf: { url: 'https://evil.example/x.pdf' } } : READY });
      await settled(bad.page);
      await bad.page.locator('[data-pdf]').click();
      await bad.page.waitForTimeout(300);
      ok('a PDF from anywhere else is never opened', await visible(bad.page, '[data-pdf-failed]') && bad.away.length === 0);
      await bad.ctx.close();
    });

    await group('what a job doesn\'t use is left out', async () => {
      const t = await open(browser, { answer: () => VIEW({ sign: null, pay: null, report: report('waiting') }) });
      await settled(t.page);
      const p = t.page;
      ok('only the report, as step 1, and all set', (await p.locator('.rail .node:visible').count()) === 1 && (await said(p, '[data-node="report"] .dot')) === '1' && await visible(p, '[data-show="waiting-ready"]'));
      ok('no sign or pay card', !(await visible(p, '[data-step="sign"]')) && !(await visible(p, '[data-step="pay"]')));
      await t.ctx.close();
      const odd = await open(browser, { answer: () => VIEW({ sign: { state: 'to_sign', url: 'https://evil.example/sign#x' }, pay: { ...DUE, url: 'https://evil.example/pay' }, report: report('ready', { counts: { safety: -1, repairs: 'x', to_watch: 2 } }) }, { job: { ...JOB, time_zone: 'Not/AZone', company: { name: '<img src=x onerror=alert(1)>', phone: '' }, inspector: {} } }) });
      await settled(odd.page);
      const q = odd.page;
      ok('a signing link from anywhere else: no sign step', !(await visible(q, '[data-step="sign"]')));
      ok('a pay link from anywhere else: no Pay button', !(await visible(q, '[data-pay]')));
      ok('counts that aren\'t whole numbers are not shown', !(await visible(q, '[data-counts]')));
      ok('words from the job stay text', (await said(q, '.co-name')) === '<img src=x onerror=alert(1)>' && await q.locator('.co-name img').count() === 0);
      ok('an unknown time zone still shows the day', /Tuesday, December 1/.test(await said(q, '.when')));
      ok('no phone: no Call or text', !(await visible(q, '[data-call]')));
      ok('no error', odd.errs.length === 0, odd.errs.join(' | '));
      await odd.ctx.close();
    });

    await group('when it can\'t open', async () => {
      for (const [name, a, shows] of [['gone', { status: 404, json: { state: 'gone' } }, 'gone'], ['slow', { status: 429, json: { state: 'slow' } }, 'slow'], ['down', 'down', 'down'], ['broken', { status: 503, json: { error: 'database' } }, 'down']]) {
        const t = await open(browser, { answer: () => a });
        await t.page.waitForSelector('[data-state="' + shows + '"]:not([hidden])');
        ok(name + ': says so' + (shows === 'gone' ? '' : ', with Try again'), shows === 'gone' ? !(await visible(t.page, '[data-again]')) : await visible(t.page, '[data-again]'));
        await t.ctx.close();
      }
    });

    await group('signing on this page', async () => {
      let signed = false;
      const t = await open(browser, { answer: () => signed ? VIEW({ sign: SIGNED, pay: DUE, report: report('waiting') }) : BEFORE });
      await settled(t.page);
      const p = t.page;
      await p.locator('[data-go="sign"]').click();
      await p.waitForSelector('[data-sg] [data-state="open"]:not([hidden])');
      ok('the sign page\'s own agreement and words, on this page', (await said(p, '[data-sg] [data-state="open"] h1')) === 'Your inspection agreement' && await p.locator('.sg-spot').count() === 1 && new URL(p.url()).pathname === '/c');
      ok('asked with the signing\'s own key', t.signCalls.length === 1 && t.signCalls[0].action === 'view' && t.signCalls[0].key === SIGN_KEY);
      ok('the way back to the page', (await p.locator('[data-back] a').getAttribute('href')) === '/c' && await visible(p, '[data-back]'));
      const pad = async (name) => { await p.locator('[data-pad="' + name + '"]').scrollIntoViewIfNeeded(); const b = await p.locator('[data-pad="' + name + '"]').boundingBox(); await p.mouse.move(b.x + 10, b.y + b.height / 2); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(b.x + 10 + i * 20, b.y + b.height / 2 + (i % 2 ? 6 : -6)); await p.mouse.up(); };
      ok('the signing\'s own words: each spot says Initial here, and the count reads', (await said(p, '.sg-spot')) === 'Initial here' && (await said(p, '[data-v="placed"]')) === '0 initialed of 1', (await said(p, '.sg-spot')) + ' / ' + (await said(p, '[data-v="placed"]')));
      ok('one words template on the page: the signing\'s', await p.locator('template[data-t="words"]').count() === 1);
      await pad('initials');
      await p.locator('.sg-spot').click();
      ok('a tapped spot says Initialed', (await said(p, '.sg-spot')) === 'Initialed' && (await said(p, '[data-v="placed"]')) === '1 initialed of 1');
      await p.fill('#sg-name', CLIENT);
      await pad('signature');
      signed = true;
      await Promise.all([p.waitForURL((u) => u.pathname === '/c' && u.hash === ''), p.locator('[data-sign]').click()]);
      await p.waitForSelector('.cp-hero');
      await settled(p);
      ok('signed: sent with the signing\'s key, then back on the page with payment ringed', t.signCalls.some((c) => c.action === 'sign' && c.key === SIGN_KEY) && await p.locator('[data-step="pay"].now').count() === 1 && new URL(p.url()).hash === '');
      ok('nothing else left the site', t.away.length === 0, t.away.join(' '));
      ok('no error', t.errs.length === 0, t.errs.join(' | '));
      await t.ctx.close();
      const done = await open(browser, { answer: () => READY });
      await settled(done.page);
      await Promise.all([done.page.waitForURL((u) => u.pathname === '/c' && u.hash === ''), done.page.evaluate(() => { location.hash = 'sign'; })]);
      await done.page.waitForSelector('.cp-hero');
      ok('nothing to sign: straight back to the page', new URL(done.page.url()).hash === '' && done.signCalls.length === 0);
      await done.ctx.close();
    });

    await group('the report on this page', async () => {
      const t = await open(browser, { answer: (b) => b.report ? { state: 'plain', about: { address: STREET, locality: 'North Miami Beach, FL' }, pdf: { url: PDF, name: 'Report.pdf' } } : READY });
      await settled(t.page);
      await t.page.locator('[data-go="report"]').click();
      await t.page.waitForFunction((s) => document.getElementById('app') && document.getElementById('app').innerText.includes(s), STREET);
      ok('drawn by the report page, asked by this page\'s key', JSON.stringify(t.calls[t.calls.length - 1].body) === JSON.stringify({ key: PAGE_KEY, report: true }));
      ok('the page itself is gone, and its styles with it', await t.page.locator('[data-cp]').count() === 0 && await t.page.locator('link[href="/assets/page.css"]').count() === 0 && await t.page.locator('link[href="/assets/report.css"]').count() === 1);
      ok('the way back to the page', await visible(t.page, '[data-back]'));
      ok('nothing else left the site', t.away.length === 0, t.away.join(' '));
      ok('no error', t.errs.length === 0, t.errs.join(' | '));
      await t.ctx.close();
    });

    await group('long names at every width', async () => {
      for (const w of [375, 393, 430, 1280]) {
        for (const [name, v] of [['before', BEFORE], ['ready', READY]]) {
          const t = await open(browser, { w, answer: () => v });
          await settled(t.page);
          const wide = await t.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          const cut = await t.page.evaluate(() => [...document.querySelectorAll('.cp *')].filter((e) => e.offsetParent !== null && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'visible' && e.children.length === 0).map((e) => e.className || e.tagName).slice(0, 4));
          ok(w + ' ' + name + ': nothing runs off the page', wide <= 0 && cut.length === 0, 'over ' + wide + 'px ' + cut.join(','));
          if (process.env.SHOTS) await t.page.screenshot({ path: process.env.SHOTS + '/client-' + name + '-' + w + '.png', fullPage: true });
          await t.ctx.close();
        }
      }
    });
  } finally {
    await browser.close();
  }
  console.log(failed ? failed + ' FAILED' : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();

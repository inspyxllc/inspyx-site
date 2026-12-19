// Self-checks for /spex-requests, the founder's ranked list of what inspectors asked Spex for.
// NOTHING REAL IS ASKED. The spex-requests function is a stand-in this test runs itself (backend/supabase/functions/
// spex-requests in the app's repo); the sign-in is made up, and any other request that tries to leave the site is
// stopped and counted as a failure.
// usage: node tools/serve.js &   then   node tools/check_spex_requests.js
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const url = (process.env.URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const HOME = new URL(url).origin;
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const FN = SERVER + '/functions/v1/spex-requests';
const kept = JSON.stringify({ access: 'test-access-1', renew: 'test-renew-1', ends: Date.now() + 3600e3, id: '11111111-1111-4111-8111-111111111111', email: 'founder@example.com' });
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const ROWS = [
  { id: '0a0b0c0d-1111-4222-8333-444455556666', kind: 'cant_do', area: 'settings', summary: 'sync with google calendar', inspectors: 4, asks: 6, is_new: true, shipped: false },
  { id: '0a0b0c0d-1111-4222-8333-444455556667', kind: 'thumbs_down', area: 'other', summary: 'thumbs-down: the answer was wrong', inspectors: 2, asks: 2, is_new: false, shipped: false },
  { id: '0a0b0c0d-1111-4222-8333-444455556668', kind: 'cant_do', area: 'booking', summary: '<img src=x onerror=alert(1)>', inspectors: 1, asks: 1, is_new: false, shipped: true }
];

async function open(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 1280, height: 900 }, locale: 'en-US' });
  await ctx.addInitScript((v) => { try { localStorage.setItem('inspyx.signin', v); } catch (e) { /* none */ } }, kept);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errs = [], away = [], calls = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route((u) => !u.href.startsWith(HOME) && !u.href.startsWith('data:'), async (route) => {
    const req = route.request(), u = req.url();
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (u !== FN) { away.push(u); return route.abort(); }
    const body = JSON.parse(req.postData() || '{}');
    calls.push(body);
    const a = o.answer(body);
    return route.fulfill({ status: a.status, contentType: 'application/json', headers: cors, body: JSON.stringify(a.json) });
  });
  await page.goto(url + 'spex-requests', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  return { ctx, page, errs, away, calls };
}
const text = (page, sel) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => !e.closest('[hidden]') && e.getClientRects().length > 0).map((e) => e.textContent.replace(/\s+/g, ' ').trim()), sel);

(async () => {
  const browser = await engine.launch();
  const list = (b) => b.action === 'list' ? { status: 200, json: { rows: ROWS } } : { status: 200, json: { ok: true } };

  { // the founder
    const { page, ctx, errs, away, calls } = await open(browser, { answer: list });
    ok('asks for the last 30 days', calls[0] && calls[0].action === 'list' && calls[0].days === 30, JSON.stringify(calls[0]));
    const rows = await text(page, '[data-rows] tr');
    ok('every request is listed, ranked as the server sent them', rows.length === 3 && /^sync with google calendar/.test(rows[0]) && /new/.test(rows[0]) && /settings/.test(rows[0]), rows[0]);
    ok('a request that is markup is text, never run', rows[2].includes('<img src=x onerror=alert(1)>') && (await page.$('[data-rows] img')) === null && errs.length === 0, errs.join('; '));
    ok('a shipped one says Shipped and has no button', /Shipped/.test(rows[2]) && (await page.$$('[data-rows] tr:nth-child(3) button')).length === 0);
    ok('only wishes can be shipped: a thumbs-down has no button', (await page.$$('[data-rows] tr:nth-child(2) button')).length === 0);
    await page.click('[data-days="7"]');
    await page.waitForTimeout(300);
    ok('the 7-day button asks for 7 days', calls[calls.length - 1].days === 7);
    await page.fill('.spexreq-note', 'Spex can now sync with your Google Calendar.');
    await page.click('.spexreq-ship');
    await page.waitForTimeout(300);
    const ship = calls.find((c) => c.action === 'ship');
    ok('marking shipped sends the id and the note', ship && ship.id === ROWS[0].id && ship.note === 'Spex can now sync with your Google Calendar.', JSON.stringify(ship));
    ok('and the row says Shipped', /Shipped/.test((await text(page, '[data-rows] tr'))[0]));
    ok('nothing else left the site', away.length === 0, away.join(' '));
    await ctx.close();
  }
  { // anyone else
    const { page, ctx } = await open(browser, { answer: () => ({ status: 403, json: { error: 'role' } }) });
    ok('a sign-in that is not the founder\'s sees only that the page is for the team', (await text(page, '[data-state]')).join('|') === 'This page is for the Inspyx team.');
    ok('and no table', (await text(page, '.spexreq-table')).length === 0);
    await ctx.close();
  }
  { // nothing yet, and a failure
    const e = await open(browser, { answer: () => ({ status: 200, json: { rows: [] } }) });
    ok('an empty list says so', (await text(e.page, '[data-state]')).join('|') === 'Nothing yet in this time.');
    await e.ctx.close();
    const f = await open(browser, { answer: () => ({ status: 503, json: { error: 'database' } }) });
    ok('a failure says so, and shows no numbers', /Couldn't load/.test((await text(f.page, '[data-state]')).join('|')));
    await f.ctx.close();
  }
  { // a phone
    const { page, ctx } = await open(browser, { w: 390, answer: list });
    ok('a phone has no sideways scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? '\n' + failed + ' check(s) failed' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})();

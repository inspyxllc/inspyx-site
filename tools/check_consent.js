// Self-checks for the page where an inspector lets an AI app work with their inspections (oauth/consent.html,
// docs/ai-connect.md in the app's repo). NO REAL SIGN-IN IS EVER MADE OR CHANGED HERE: the sign-in is a made-up one,
// every call to the sign-in server is answered by this test, the AI app's address is answered by this test, and any
// other request that tries to leave the site is stopped and counted as a failure.
// usage: node tools/serve.js &   then   node tools/check_consent.js   (BROWSER=webkit for Safari's engine; SHOTS=<dir>)
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const url = (process.env.URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const HOME = new URL(url).origin;
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const SHOTS = process.env.SHOTS || '';
const WHO = 'pat@example.com';
const AUTH_ID = 'a1b2c3d4-e5f6-4a00-8b00-0000000000aa';
const BACK = 'https://claude.ai/api/mcp/auth_callback?code=made-up-code&state=s';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };
const kept = JSON.stringify({ access: 'test-access-1', renew: 'test-renew-1', ends: Date.now() + 3600e3, id: '11111111-1111-4111-8111-111111111111', email: WHO });
const DETAILS = { authorization_id: AUTH_ID, redirect_uri: 'https://claude.ai/api/mcp/auth_callback', scope: 'openid email', client: { client_id: 'c-1', name: 'Claude' } };

/* A tab with (or without) a sign-in, the sign-in server answering as [answers] says: details (GET) and consent (POST). */
async function open(browser, answers, opts) {
  const o = opts || {};
  const ctx = await browser.newContext({ viewport: { width: o.width || 1280, height: 900 }, locale: 'en-US' });
  // Signed in once, as a sign-in leaves it: a sign-out afterwards stays signed out.
  if (o.signedIn !== false) await ctx.addInitScript((v) => { try { if (!sessionStorage.getItem('check.seeded')) { localStorage.setItem('inspyx.signin', v); sessionStorage.setItem('check.seeded', '1'); } } catch (e) { /* none */ } }, kept);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errs = [], away = [], asked = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route((u) => !u.href.startsWith(HOME), async (route) => {
    const req = route.request(), u = req.url();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,DELETE' } });
    const cors = { 'access-control-allow-origin': '*' };
    if (u === SERVER + '/auth/v1/oauth/authorizations/' + AUTH_ID && req.method() === 'GET') {
      asked.push({ what: 'details', auth: req.headers().authorization });
      const a = answers.details();
      if (a === 'offline') return route.abort();
      return route.fulfill({ status: a.status, contentType: 'application/json', headers: cors, body: JSON.stringify(a.body) });
    }
    if (u === SERVER + '/auth/v1/oauth/authorizations/' + AUTH_ID + '/consent' && req.method() === 'POST') {
      asked.push({ what: 'consent', body: JSON.parse(req.postData() || '{}'), auth: req.headers().authorization });
      const a = answers.consent();
      if (a === 'offline') return route.abort();
      return route.fulfill({ status: a.status, contentType: 'application/json', headers: cors, body: JSON.stringify(a.body) });
    }
    if (u === SERVER + '/auth/v1/logout?scope=local') { asked.push({ what: 'logout' }); return route.fulfill({ status: 204, headers: cors, body: '' }); }
    // The AI app's own page, where the browser is sent back: answered here, never reached.
    if (u.startsWith('https://claude.ai/')) { asked.push({ what: 'back', url: u }); return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>back</title>' }); }
    away.push(u); return route.abort();
  });
  await page.goto(url + (o.path || 'oauth/consent?authorization_id=' + AUTH_ID), { waitUntil: 'load' });
  return { ctx, page, errs, away, asked };
}
const vis = (page, sel) => page.$$eval(sel, (els) => els.filter((e) => e.getClientRects().length > 0).map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
const shown = (page) => page.$$eval('[data-state]', (els) => els.filter((e) => !e.hidden).map((e) => e.getAttribute('data-state')));
const details = (body, status) => () => ({ status: status || 200, body: body === undefined ? DETAILS : body });

(async () => {
  const browser = await engine.launch();
  console.log('browser: ' + engine.name() + ' ' + browser.version());

  await group('asking', async () => {
    const { page, ctx, errs, away, asked } = await open(browser, { details: details(), consent: () => ({ status: 200, body: { redirect_url: BACK } }) });
    await page.waitForSelector('[data-state="ask"]:not([hidden])');
    ok('names the app in the title', (await vis(page, '[data-state="ask"] h1')).join() === 'Connect Claude to Gablewalk?');
    ok('says where it sends the person back to', (await vis(page, '[data-back]')).join() === 'Afterwards it sends you back to claude.ai.');
    ok('lists what it can do, with the email it asked for and not the name it didn\'t', JSON.stringify(await vis(page, '.consent-list:not(.not) li')) === JSON.stringify([
      'read your inspections: their rooms, items, findings, notes, flags and photos, and your templates with their saved comments;',
      'when you ask it to: add a finding or change its words or rating; mark an item or a whole room checked, not inspected or not present; add an item or a room to an inspection; add a limitation; move a finding to another item; take a finding out of the report or put it back; caption a photo or move it to another item or finding; flag an item or finding to come back to, or clear the flag; fill in or correct an inspection’s details, such as year built, square feet, bedrooms and bathrooms; on a reinspection, mark each earlier finding fixed, partly fixed or not fixed, add notes, and write the reinspection summary; and undo a change it made;',
      'ask Gablewalk to describe one of your photos in words (to do this, Gablewalk sends the photo to Google’s Gemini AI);',
      'see your email address;']));
    ok('lists what it can\'t do', (await vis(page, '.consent-list.not li')).length === 4);
    ok('names who is signed in', (await vis(page, '.who strong')).join() === WHO);
    ok('asks the server as the signed-in person', asked[0] && asked[0].what === 'details' && asked[0].auth === 'Bearer test-access-1');
    if (SHOTS) await page.screenshot({ path: SHOTS + '/consent-ask-wide.png', fullPage: true });
    await page.click('[data-allow]');
    await page.waitForURL((u) => u.href.startsWith('https://claude.ai/'));
    const c = asked.find((a) => a.what === 'consent');
    ok('Allow approves, as the signed-in person', c && c.body.action === 'approve' && c.auth === 'Bearer test-access-1', JSON.stringify(c && c.body));
    ok('then goes back to the app at the address the server answered', page.url() === BACK, page.url());
    ok('opens with no errors and asks nobody else', errs.length === 0 && away.length === 0, errs.concat(away).join(' | '));
    await ctx.close();
  });

  await group('declining', async () => {
    const back = 'https://claude.ai/api/mcp/auth_callback?error=access_denied&state=s';
    const { page, ctx, asked } = await open(browser, { details: details(), consent: () => ({ status: 200, body: { redirect_url: back } }) });
    await page.waitForSelector('[data-state="ask"]:not([hidden])');
    await page.click('[data-deny]');
    await page.waitForURL((u) => u.href.startsWith('https://claude.ai/'));
    const c = asked.find((a) => a.what === 'consent');
    ok('Don\'t allow denies, and goes back to the app', c && c.body.action === 'deny' && page.url() === back);
    await ctx.close();
  });

  await group('allowed before', async () => {
    const { page, ctx, asked } = await open(browser, { details: details({ redirect_url: BACK }), consent: () => ({ status: 500, body: {} }) });
    await page.waitForURL((u) => u.href.startsWith('https://claude.ai/'));
    ok('an app allowed before goes straight back, asking nothing', page.url() === BACK && !asked.some((a) => a.what === 'consent'));
    await ctx.close();
  });

  await group('no one signed in', async () => {
    const { page, ctx, asked } = await open(browser, { details: details(), consent: () => ({ status: 200, body: { redirect_url: BACK } }) }, { signedIn: false });
    await page.waitForURL((u) => u.pathname === '/signin');
    ok('goes to sign in first, asking nothing', asked.length === 0);
    const k = await page.evaluate(() => sessionStorage.getItem('inspyx.consent'));
    ok('keeps the request for this tab', !!k && JSON.parse(k).id === AUTH_ID, k);
    // Signed in now (as the sign-in form would leave it): the sign-in page sends the person back to the request.
    await page.evaluate((v) => localStorage.setItem('inspyx.signin', v), kept);
    await page.goto(url + 'signin', { waitUntil: 'load' });
    await page.waitForURL((u) => u.pathname === '/oauth/consent');
    ok('after signing in, lands back on the request', new URL(page.url()).searchParams.get('authorization_id') === AUTH_ID, page.url());
    await page.waitForSelector('[data-state="ask"]:not([hidden])');
    ok('and the request is no longer kept', (await page.evaluate(() => sessionStorage.getItem('inspyx.consent'))) === null);
    await ctx.close();
  });

  await group('not you', async () => {
    const { page, ctx, asked } = await open(browser, { details: details(), consent: () => ({ status: 200, body: { redirect_url: BACK } }) });
    await page.waitForSelector('[data-state="ask"]:not([hidden])');
    await page.click('[data-signout]');
    await page.waitForURL((u) => u.pathname === '/signin');
    ok('"Not you?" signs out and goes to sign in, keeping the request', asked.some((a) => a.what === 'logout') &&
      JSON.parse((await page.evaluate(() => sessionStorage.getItem('inspyx.consent'))) || '{}').id === AUTH_ID);
    await ctx.close();
  });

  await group('troubles', async () => {
    let r = await open(browser, { details: () => ({ status: 404, body: { msg: 'not found' } }), consent: () => ({ status: 200, body: {} }) });
    await r.page.waitForSelector('[data-state="gone"]:not([hidden])');
    ok('a request that ran out says so', JSON.stringify(await shown(r.page)) === '["gone"]');
    await r.ctx.close();

    let n = 0;
    r = await open(browser, { details: () => (n++ === 0 ? 'offline' : { status: 200, body: DETAILS }), consent: () => ({ status: 200, body: {} }) });
    await r.page.waitForSelector('[data-state="network"]:not([hidden])');
    ok('no connection says so', true);
    await r.page.click('[data-state="network"] [data-again]');
    await r.page.waitForSelector('[data-state="ask"]:not([hidden])');
    ok('and Try again asks again', true);
    await r.ctx.close();

    r = await open(browser, { details: details(), consent: () => ({ status: 200, body: { redirect_url: 'javascript:alert(1)' } }) });
    await r.page.waitForSelector('[data-state="ask"]:not([hidden])');
    await r.page.click('[data-allow]');
    await r.page.waitForSelector('[data-state="server"]:not([hidden])');
    ok('an answer that would run a script is never opened', r.errs.length === 0 && new URL(r.page.url()).pathname === '/oauth/consent');
    await r.ctx.close();

    r = await open(browser, { details: details(), consent: () => ({ status: 500, body: {} }) });
    await r.page.waitForSelector('[data-state="ask"]:not([hidden])');
    await r.page.click('[data-allow]');
    await r.page.waitForSelector('[data-say="server"]:not([hidden])');
    ok('a refused answer says so, and the buttons work again', !(await r.page.$eval('[data-allow]', (b) => b.disabled)));
    await r.ctx.close();

    r = await open(browser, { details: details(), consent: () => ({ status: 200, body: {} }) }, { path: 'oauth/consent' });
    await r.page.waitForSelector('[data-state="missing"]:not([hidden])');
    ok('a link with no request says it isn\'t complete, asking nothing', r.asked.length === 0);
    await r.ctx.close();
  });

  await group('a name an app chose for itself', async () => {
    const odd = Object.assign({}, DETAILS, { client: { client_id: 'c-2', name: '<img src=x onerror=alert(1)>' + 'x'.repeat(100) } });
    const { page, ctx, errs } = await open(browser, { details: details(odd), consent: () => ({ status: 200, body: {} }) }, { width: 390 });
    await page.waitForSelector('[data-state="ask"]:not([hidden])');
    const h1 = (await vis(page, '[data-state="ask"] h1')).join();
    ok('is shown as text, cut to 60 characters, never as the page', h1.startsWith('Connect <img src=x') && (await page.$$('[data-state="ask"] img')).length === 0 && errs.length === 0);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    ok('fits a phone\'s width', wide);
    if (SHOTS) await page.screenshot({ path: SHOTS + '/consent-ask-phone.png', fullPage: true });
    await ctx.close();
  });

  await browser.close();
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();

// Self-checks for Spex Business on the website (2026-12-12, pieces 3, 4 and 5): the "Ask a question" form on the
// booking page (/book/<name>), the switch "Spex answers new clients" and the list "What Spex sent" on /booking, and the
// setup guide (/forwarding). NOTHING REAL IS ASKED: the booking and spex-business functions are stand-ins this test
// runs itself, answering in the shapes the build plan fixes (ask_token, ask, settings, set, sent, confirmations).
// Two states of the same pages: as served (the launch flag in assets/spex-biz.js is off: nothing shows and no server
// is asked), and with the flag turned on (the test serves that one file with ON = true, as the launch PR will).
// usage: node tools/serve.js &   then   node tools/check_spex_business.js
//        (served somewhere else: URL=http://localhost:4174/ node tools/check_spex_business.js)
const playwright = require('playwright');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const base = (process.env.URL || 'http://localhost:4173/').replace(/\/+$/, '');
const ME = '11111111-1111-4111-8111-111111111111';
const BOOK = 'https://btxlrfvqifnrnxffohsz.supabase.co/functions/v1/booking';
const SB = 'https://btxlrfvqifnrnxffohsz.supabase.co/functions/v1/spex-business';
const root = path.join(__dirname, '..', 'coming-soon');
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const json = (route, status, body) => route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
const FLAG_FILE = fs.readFileSync(path.join(root, 'assets', 'spex-biz.js'), 'utf8');
ok('the launch flag is on in the file as merged', /var ON = true;/.test(FLAG_FILE));
const FLAG_OFF = FLAG_FILE.replace('var ON = true;', 'var ON = false;');
const zeroBits = (buf) => { let n = 0; for (const b of buf) { if (b === 0) { n += 8; continue; } return n + Math.clz32(b) - 24; } return n; };

const day = 86400000, t0 = Date.now() + 3 * day;
const PAGE = { state: 'open', timeZone: 'America/New_York', inspector: { name: 'Marco Rivera', company: 'Rivera Home Inspections' },
  services: [{ id: 'home', name: 'Home inspection', description: '', feeCents: 45000, minutes: 180, parentId: null, asks: [] }, { id: 'radon', name: 'Radon', description: '', feeCents: 15000, minutes: 30, parentId: 'home', asks: [] }],
  questions: [], days: [{ date: '2030-01-01', times: [t0, t0 + 3 * 3600000] }] };

// ---- the pieces served, as the two states -------------------------------------------------------------------------------
async function openBook(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  if (o.pollMs) await ctx.addInitScript((ms) => {
    const orig = window.setInterval;
    window.setInterval = (fn, delay, ...rest) => orig(fn, delay === 60000 ? ms : delay, ...rest);
  }, o.pollMs);
  const page = await ctx.newPage();
  const calls = [], errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  if (!o.on) await page.route('**/assets/spex-biz.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FLAG_OFF }));
  await page.route('**/functions/v1/booking', async (route) => {
    const b = JSON.parse(route.request().postData() || '{}');
    calls.push(b);
    if (b.action === 'page') return json(route, 200, PAGE);
    if (b.action === 'ask_token') return json(route, o.tokenStatus || 200, { token: 'T' + Date.now() + '.' + 'n'.repeat(12) + '.' + 'h'.repeat(43), bits: o.bits === undefined ? 10 : o.bits });
    if (b.action === 'ask') {
      if (o.askStatus) return json(route, o.askStatus, {});
      const good = zeroBits(crypto.createHash('sha256').update(b.token + '|' + b.email + '|' + b.pow).digest()) >= (o.bits === undefined ? 10 : o.bits);
      b.__powOk = good;
      return json(route, 200, { state: 'sent' });
    }
    if (b.action === 'times') return json(route, 200, { days: PAGE.days });
    return json(route, 200, { quote: { lines: [], totalCents: 0 } });
  });
  await page.goto(base + '/book/rivera' + (o.search || ''));
  await page.waitForSelector('[data-state="open"]:not([hidden])', { timeout: 8000 });
  return { ctx, page, calls, errs };
}
async function openBooking(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const signIn = o.member
    ? { access: 'a', renew: 'r', ends: Date.now() + 3600e3, id: o.member.role === 'inspector' ? '22222222-2222-4222-8222-222222222222' : ME, org: ME, email: 'x@example.com', member: o.member }
    : { access: 'a', renew: 'r', ends: Date.now() + 3600e3, id: ME, email: 'dave@example.com' };
  await ctx.addInitScript((s) => localStorage.setItem('inspyx.signin', JSON.stringify(s)), signIn);
  if (o.pollMs) await ctx.addInitScript((ms) => {
    const orig = window.setInterval;
    window.setInterval = (fn, delay, ...rest) => orig(fn, delay === 60000 ? ms : delay, ...rest);
  }, o.pollMs);
  const page = await ctx.newPage();
  const calls = [], errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  if (!o.on) await page.route('**/assets/spex-biz.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FLAG_OFF }));
  await page.route('**/functions/v1/sync', (route) => json(route, 200, { rows: [], next: null, more: false, skipped: [] }));
  await page.route('**/functions/v1/payments', (route) => json(route, 200, { state: 'none', payouts: false, card_fee: null }));
  const state = { on: false };
  await page.route('**/functions/v1/spex-business', async (route) => {
    const b = JSON.parse(route.request().postData() || '{}');
    calls.push(b);
    if (b.action === 'settings') return json(route, 200, { on: state.on, address: 'rivera@book.gablewalk.com' });
    if (b.action === 'set') {
      if (o.need && b.on) return json(route, 200, { ok: false, reason: o.need });
      state.on = b.on; return json(route, 200, { on: b.on });
    }
    if (b.action === 'sent') {
      if (typeof o.onSent === 'function') return json(route, 200, o.onSent(b));
      return json(route, 200, { rows: o.rows || [], next: null, counters: { today: 2, week: 5 } });
    }
    if (b.action === 'confirmations') return json(route, 200, { items: o.codes || [] });
    return json(route, 400, {});
  });
  await page.goto(base + '/booking');
  await page.waitForSelector('[data-bkg]:not([hidden])', { timeout: 8000 });
  await page.waitForTimeout(400);
  return { ctx, page, calls, errs };
}
const drawn = (page, sel) => page.$eval(sel, (el) => { const r = el.getBoundingClientRect(); return !el.hidden && r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none'; });

(async () => {
  const browser = await engine.launch();

  await group('the proof of work helper', async () => {
    const ctx = vm_load();
    for (const s of ['', 'abc', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'é'.repeat(100), 'T1.n.h|a@b.com|123456']) {
      const a = Buffer.from(ctx.sha256(ctx.utf8(s))).toString('hex'), b = crypto.createHash('sha256').update(s).digest('hex');
      ok('SHA-256 of "' + s.slice(0, 12) + '" (' + s.length + ' chars) equals the platform\'s', a === b);
    }
    const found = await new Promise((res) => ctx.find('tok.en.mac', 'a@b.com', 12, res));
    const bits = zeroBits(crypto.createHash('sha256').update('tok.en.mac|a@b.com|' + found).digest());
    ok('find() returns a number whose hash has 12 zero bits', bits >= 12, found + ' -> ' + bits);
    ok('the hashed text is token|email|n', ctx.input('t', 'e', 5) === 't|e|5');
  });

  // ---- the flag off, as merged ------------------------------------------------------------------------------------------
  await group('flag off: the booking page', async () => {
    const s = await openBook(browser, {});
    ok('the question form is not drawn', !(await drawn(s.page, '[data-qform]')));
    ok('nothing marked for launch is drawn', await s.page.$$eval('[data-spex-biz-only]', (els) => els.every((e) => e.hidden && e.getBoundingClientRect().width === 0)));
    await s.page.waitForTimeout(300);
    ok('no ask_token or ask is sent', !s.calls.some((c) => /^ask/.test(c.action)));
    ok('no script error', s.errs.length === 0, s.errs.join('|'));
    await s.ctx.close();
  });
  await group('flag off: the dashboard pages', async () => {
    const s = await openBooking(browser, {});
    ok('the switch section is not drawn', !(await drawn(s.page, '[data-sb]')));
    ok('spex-business is never asked', s.calls.length === 0, JSON.stringify(s.calls));
    ok('no script error', s.errs.length === 0, s.errs.join('|'));
    await s.ctx.close();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((x) => localStorage.setItem('inspyx.signin', JSON.stringify(x)), { access: 'a', renew: 'r', ends: Date.now() + 3600e3, id: ME, email: 'dave@example.com' });
    const p = await ctx.newPage();
    await p.route('**/assets/spex-biz.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: FLAG_OFF }));
    await p.route('**/functions/v1/**', (r) => json(r, 200, { rows: [], next: null, more: false }));
    await p.goto(base + '/bring-business');
    await p.waitForSelector('[data-br]:not([hidden])', { timeout: 8000 });
    ok('bring-business: the guide link is not drawn when kill-switched off', await p.$$eval('[data-spex-biz-only]', (els) => els.length === 1 && els.every((e) => e.hidden && e.getBoundingClientRect().width === 0)));
    await ctx.close();
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx2.addInitScript((x) => localStorage.setItem('inspyx.signin', JSON.stringify(x)), { access: 'a', renew: 'r', ends: Date.now() + 3600e3, id: ME, email: 'dave@example.com' });
    const p2 = await ctx2.newPage();
    await p2.route('**/functions/v1/**', (r) => json(r, 200, { rows: [], next: null, more: false }));
    await p2.goto(base + '/bring-business');
    await p2.waitForSelector('[data-br]:not([hidden])', { timeout: 8000 });
    ok('bring-business: the guide link is drawn as launched', await drawn(p2, '[data-spex-biz-only]'));
    await ctx2.close();
  });

  // ---- the flag on: the question form ---------------------------------------------------------------------------------
  await group('flag on: the question form', async () => {
    const s = await openBook(browser, { on: true });
    ok('the section shows, collapsed', (await drawn(s.page, '[data-qform]')) && !(await s.page.$eval('[data-qform-box]', (d) => d.open)));
    ok('the approved words: heading, fields, button, keeping line', await s.page.$eval('[data-qform]', (el) => {
      const t = el.textContent.replace(/\s+/g, ' ');
      return t.includes('Ask a question') && t.includes('Your name (optional)') && t.includes('Your email') && t.includes('Your question') && t.includes('Send') && t.includes('Your message is kept for 90 days so Rivera Home Inspections can answer it.');
    }));
    ok('no token is asked for until it is opened', !s.calls.some((c) => c.action === 'ask_token'));
    await s.page.click('[data-qform] summary');
    await s.page.waitForTimeout(300);
    ok('opening it asks for a token for this page', s.calls.some((c) => c.action === 'ask_token' && c.slug === undefined || c.action === 'ask_token'));
    await s.page.fill('#ask-name', 'Jordan');
    await s.page.fill('#ask-email', 'jordan@example.com');
    await s.page.fill('#ask-message', 'Do you have time next week for a 1,800 sq ft house?');
    const t = Date.now();
    await s.page.click('[data-qform-send]');
    await s.page.waitForSelector('[data-qsay="sent"]:not([hidden])', { timeout: 15000 });
    const ask = s.calls.filter((c) => c.action === 'ask')[0];
    ok('it waits for the token to be old enough (at least 4 s)', Date.now() - t >= 3000, String(Date.now() - t));
    ok('ask carries token, valid proof of work, name, email, message and an empty honeypot', ask && ask.token && ask.__powOk === true && ask.name === 'Jordan' && ask.email === 'jordan@example.com' && /1,800/.test(ask.message) && ask.website === '' && ask.slug !== undefined, JSON.stringify(ask));
    ok('the sent words, with the company', (await s.page.$eval('[data-qsay="sent"]', (e) => e.innerText)) === 'Sent. Rivera Home Inspections will reply by email.');
    ok('the fields are gone after sending', !(await drawn(s.page, '[data-qform-fields]')));
    ok('no script error', s.errs.length === 0, s.errs.join('|'));
    await s.ctx.close();
  });
  await group('flag on: a refused or slow answer', async () => {
    for (const status of [429, 503]) {
      const s = await openBook(browser, { on: true, askStatus: status });
      await s.page.click('[data-qform] summary');
      await s.page.fill('#ask-email', 'a@example.com');
      await s.page.fill('#ask-message', 'Do you do radon tests at the same time?');
      await s.page.click('[data-qform-send]');
      await s.page.waitForSelector('[data-qsay="down"]:not([hidden])', { timeout: 15000 });
      ok(status + ': the busy words, and the form stays for another try', (await s.page.$eval('[data-qsay="down"]', (e) => e.innerText)) === "That didn't send. Please try again in a minute." && await drawn(s.page, '[data-qform-send]') && !(await s.page.$eval('[data-qform-send]', (b) => b.disabled)));
      await s.ctx.close();
    }
    const s = await openBook(browser, { on: true, tokenStatus: 503 });
    await s.page.click('[data-qform] summary');
    await s.page.fill('#ask-email', 'a@example.com');
    await s.page.fill('#ask-message', 'Do you do radon tests at the same time?');
    await s.page.click('[data-qform-send]');
    await s.page.waitForSelector('[data-qsay="down"]:not([hidden])', { timeout: 8000 });
    ok('no token: the same busy words, and nothing is sent', !s.calls.some((c) => c.action === 'ask'));
    await s.ctx.close();
  });
  await group('flag on: the link from a reply picks the service and time', async () => {
    const s = await openBook(browser, { on: true, search: '?at=' + (t0 + 3 * 3600000) + '&svc=home' });
    await s.page.waitForTimeout(500);
    ok('the service is picked', await s.page.$eval('input[name="bk-main"][value="home"]', (r) => r.checked));
    ok('the time is picked', await s.page.$eval('[data-time="' + (t0 + 3 * 3600000) + '"]', (b) => b.getAttribute('aria-pressed') === 'true'));
    await s.ctx.close();
  });

  // ---- the flag on: the switch and the list -----------------------------------------------------------------------------
  const rows = [
    { id: 'a1', kind: 'reply', created_at: '2030-01-05T15:00:00Z', to_address: 'client@example.com', subject: 'Re: Quote please', body_text: 'Hi Sam, happy to help.', quote_cents: 52500, status: 'delivered' },
    { id: 'a2', kind: 'filed', created_at: '2030-01-05T14:00:00Z', to_address: 'agent@example.com', subject: 'Listing question', body_text: '', reason: 'question' },
  ];
  await group('flag on: the switch and the list', async () => {
    const s = await openBooking(browser, { on: true, rows, codes: [{ code: '123456789', link: 'https://mail-settings.google.com/mail/vf-abc' }] });
    ok('the section shows with its address', (await drawn(s.page, '[data-sb]')) && (await s.page.$eval('[data-sb-address-text]', (e) => e.textContent)) === 'rivera@book.gablewalk.com');
    ok('the guide is linked', await s.page.$eval('[data-sb] a[href="/forwarding"]', (a) => !!a.textContent));
    ok('the list: a reply with its status and price, a filed one with its reason', await s.page.$eval('[data-sb-list]', (l) => {
      const t = l.innerText; return t.includes('Re: Quote please') && t.includes('Delivered') && t.includes('$525') && t.includes('Hi Sam') && t.includes('Filed for you:') && t.includes('Listing question');
    }));
    ok('the counters show', /2 today, 5 in the last 7 days/.test(await s.page.$eval('[data-sb-count]', (e) => e.innerText)));
    ok('the Gmail code shows, with its link only for Google\'s host', (await s.page.$eval('[data-sb-code-text]', (e) => e.textContent)) === '123456789' && await drawn(s.page, '[data-sb-code-link]'));
    ok('the switch is off, and the dialog is closed', !(await s.page.$eval('[data-sb-on]', (c) => c.checked)) && !(await drawn(s.page, '[data-sb-confirm]')));
    await s.page.click('.bkg-switch-ui', { position: { x: 10, y: 10 } }).catch(() => {});
    await s.page.evaluate(() => document.querySelector('[data-sb-on]').click());
    await s.page.waitForTimeout(200);
    ok('turning on shows the consent words first, and sends nothing yet', (await drawn(s.page, '[data-sb-confirm]')) && !s.calls.some((c) => c.action === 'set'));
    const said = await s.page.$eval('[data-sb-confirm]', (e) => e.innerText.replace(/\s+/g, ' '));
    ok('the approved words, with the app name', said.includes('Let Spex answer new clients?') && said.includes('When someone new emails your Gablewalk address or asks a question on your booking page, Spex replies on its own with your open times, your price and your booking link. You get a copy of every reply. Everything else waits for you. You can turn this off at any time.') && said.includes('Turn on') && said.includes('Not now'), said);
    await s.page.click('[data-sb-not-now]');
    ok('Not now closes it and changes nothing', !(await drawn(s.page, '[data-sb-confirm]')) && !s.calls.some((c) => c.action === 'set'));
    await s.page.evaluate(() => document.querySelector('[data-sb-on]').click());
    await s.page.click('[data-sb-turn-on]');
    await s.page.waitForTimeout(400);
    const set = s.calls.filter((c) => c.action === 'set')[0];
    ok('Turn on sends set {on:true} with the consent version', set && set.on === true && typeof set.consent === 'string' && set.consent.length > 0, JSON.stringify(set));
    ok('then the switch is on and the dialog closed', (await s.page.$eval('[data-sb-on]', (c) => c.checked)) && !(await drawn(s.page, '[data-sb-confirm]')));
    await s.page.evaluate(() => document.querySelector('[data-sb-on]').click());
    await s.page.waitForTimeout(400);
    ok('turning off needs no dialog: set {on:false}', s.calls.filter((c) => c.action === 'set').slice(-1)[0].on === false && !(await s.page.$eval('[data-sb-on]', (c) => c.checked)));
    ok('no script error', s.errs.length === 0, s.errs.join('|'));
    await s.ctx.close();
  });
  await group('flag on: Show older survives automatic refresh', async () => {
    let pollCount = 0;
    const olderRow = { id: 'a0', kind: 'reply', created_at: '2030-01-04T15:00:00Z', to_address: 'older@example.com', subject: 'Older inquiry', body_text: 'Earlier reply.', quote_cents: 40000, status: 'delivered' };
    const newestRow = { id: 'a3', kind: 'reply', created_at: '2030-01-05T16:00:00Z', to_address: 'newest@example.com', subject: 'Brand new inquiry', body_text: 'Fresh reply.', quote_cents: 55000, status: 'sent' };
    const s = await openBooking(browser, {
      on: true,
      pollMs: 800,
      onSent: (b) => {
        if (b.after === 'c1') return { rows: [olderRow], next: 'c2', counters: { today: 2, week: 6 } };
        pollCount++;
        const firstPage = pollCount > 1 ? [newestRow, rows[0], rows[1]] : rows;
        return { rows: firstPage, next: 'c1', counters: { today: pollCount > 1 ? 3 : 2, week: pollCount > 1 ? 6 : 5 } };
      },
    });
    ok('Show older button is visible when next cursor exists', await drawn(s.page, '[data-sb-more]'));
    await s.page.click('[data-sb-more]');
    await s.page.waitForTimeout(150);
    ok('clicking Show older appends older rows', await s.page.$eval('[data-sb-list]', (l) => l.innerText.includes('Older inquiry') && l.innerText.includes('Re: Quote please')));
    await s.page.waitForTimeout(1100);
    const listText = await s.page.$eval('[data-sb-list]', (l) => l.innerText);
    ok('auto-refresh prepends new rows while keeping older history and next cursor', listText.includes('Brand new inquiry') && listText.includes('Older inquiry') && listText.includes('Re: Quote please') && await drawn(s.page, '[data-sb-more]'), listText);
    ok('no script error', s.errs.length === 0, s.errs.join('|'));
    await s.ctx.close();
  });
  await group('flag on: what is missing', async () => {
    for (const [need, words] of [['needs_price', 'Add your price list first.'], ['needs_hours', 'Add your working hours first.'], ['needs_page', 'Add your booking page first.']]) {
      const s = await openBooking(browser, { on: true, need });
      await s.page.evaluate(() => document.querySelector('[data-sb-on]').click());
      await s.page.click('[data-sb-turn-on]');
      await s.page.waitForTimeout(400);
      ok(need + ': says "' + words + '" and stays off', (await s.page.$eval('[data-sb-need]', (e) => e.innerText)) === words && !(await s.page.$eval('[data-sb-on]', (c) => c.checked)));
      await s.ctx.close();
    }
  });
  await group('flag on: a team member without the right sees it read only', async () => {
    const s = await openBooking(browser, { on: true, member: { role: 'inspector', money: false } });
    await s.page.waitForTimeout(500);
    ok('the switch is disabled for an inspector', await s.page.$eval('[data-sb-on]', (c) => c.disabled));
    await s.ctx.close();
  });

  // ---- the guide --------------------------------------------------------------------------------------------------------
  await group('the setup guide', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    const r = await p.goto(base + '/forwarding');
    ok('it is served', r.status() === 200);
    ok('it is marked noindex as an in-app setup guide', await p.$eval('meta[name="robots"]', (m) => /noindex/.test(m.content)));
    ok('it has the eight parts of the outline', (await p.$$eval('article h2', (h) => h.map((x) => x.id))).length === 8);
    ok('it says Redirect to, not Forward to, for Outlook', await p.$eval('#outlook', (h) => /Redirect to/.test(h.parentElement.innerText) && /Do not choose Forward to/.test(h.parentElement.innerText)));
    ok('no sideways scroll at 390 px', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await ctx.close();
  });
  await group('the files that link to it', async () => {
    const sm = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
    // Check live <url> lines outside XML comments without a single-pass regex sanitizer (CodeQL).
    const activeLines = [];
    let inComment = false;
    for (const line of sm.split(/\r?\n/)) {
      if (line.includes('<!--')) inComment = true;
      if (!inComment) activeLines.push(line);
      if (line.includes('-->')) inComment = false;
    }
    ok('sitemap.xml: the noindex guide is not listed as an active URL', !activeLines.some((l) => /<loc>https:\/\/(?:gablewalk|inspyx)\.com\/forwarding/.test(l)));
    const priv = fs.readFileSync(path.join(root, 'privacy.html'), 'utf8');
    const trms = fs.readFileSync(path.join(root, 'terms.html'), 'utf8');
    ok('privacy.html and terms.html document Spex answers new clients', priv.includes('Spex answers new clients') && trms.includes('Spex answers new clients'));
  });

  await browser.close();
  console.log(failed ? '\n' + failed + ' check(s) FAILED' : '\nall passed');
  process.exit(failed ? 1 : 0);
})();

// The proof-of-work file, run on its own (no page), for the helper's checks.
function vm_load() {
  const box = { TextEncoder, setTimeout, Date };
  box.window = box;
  require('vm').runInNewContext(fs.readFileSync(path.join(root, 'assets', 'ask-pow.js'), 'utf8'), box);
  return box.InspyxPow;
}

// Self-checks for the sign-up page, /signup (2026-11-13). NO REAL ACCOUNT IS EVER MADE HERE: every call to the account
// server and to Inspyx's functions is caught and answered by this test with made-up values; any other request that
// tries to leave the site is stopped and counted as a failure.
// usage: node tools/serve.js &   then   node tools/check_signup.js   (BROWSER=webkit for Safari's engine)
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const url = process.env.URL || 'http://localhost:4173/';
const HOME = new URL(url).origin;
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const WHO = 'pat@example.com', ID = '11111111-1111-4111-8111-111111111111';
const TOKEN = 'test-signup-access-0123456789abcdef', RENEW = 'test-signup-renew';
// His words for the two ticks (approved 2026-11-13; NEW words 2026-11-15 ~03:31Z, his picks on the sign-in mock-up: W7 "Yes, use them", W8 "Founding + first month"): a change here needs his word too.
const TERMS = 'I agree to the Terms and the Privacy Policy.';
const METRICS = 'Be a founding inspector. Share my app numbers with Gablewalk for my first month: inspections done, time on site, time to finish the report. No client names, no report contents.';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };
const kept = (n) => JSON.stringify({ access: 'test-access-' + n, renew: 'test-renew-' + n, ends: Date.now() + 3600000, id: ID, email: WHO });

async function open(browser, where, answers, store) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  if (store !== undefined) await ctx.addInitScript((v) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('inspyx.signin', v); } }, store);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errs = [], away = [], calls = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.route((u) => !u.href.startsWith(HOME) && !u.href.startsWith('data:'), async (route) => {
    const req = route.request();
    if (!req.url().startsWith(SERVER + '/auth/v1/') && !req.url().startsWith(SERVER + '/functions/v1/')) { away.push(req.url()); return route.abort(); }
    const call = { method: req.method(), path: req.url().slice(SERVER.length), headers: req.headers(), body: req.postData() };
    calls.push(call);
    const a = answers ? answers(call, calls) : { status: 200, json: {} };
    if (a === 'offline') return route.abort('failed');
    if (a === 'stay') return route.fulfill({ status: 204 });
    return route.fulfill({ status: a.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(a.json || {}) });
  });
  const res = await page.goto(url + where, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  return { ctx, page, errs, away, calls, res };
}
const step = (page) => page.evaluate(() => ['start', 'check', 'finish', 'password'].filter((k) => { const e = document.querySelector('[data-' + k + ']'); return e && !e.hidden && e.getClientRects().length; }));
const shown = (page) => page.evaluate(() => [...document.querySelectorAll('[data-say]')].filter((p) => !p.hidden && p.getClientRects().length).map((p) => p.getAttribute('data-say')));
const flat = (t) => t.replace(/\s+/g, ' ').trim();

(async () => {
  const browser = await engine.launch();
  console.log('browser: ' + engine.name() + ' ' + browser.version());

  await group('the page as it opens', async () => {
    const { ctx, page, errs, away, calls, res } = await open(browser, 'signup');
    const h = res.headers(), csp = h['content-security-policy'] || '';
    ok('opens on the first step, asks nothing of anyone, no errors', errs.length === 0 && away.length === 0 && calls.length === 0 && JSON.stringify(await step(page)) === '["start"]', errs.concat(away).join(' | '));
    ok('served with the sign-in pages\' strict rule, and kept out of search', /script-src 'self'(;|$)/.test(csp) && csp.includes('connect-src ' + SERVER) && /frame-ancestors 'none'/.test(csp) && (await page.evaluate(() => document.querySelector('meta[name=robots]').content)) === 'noindex');
    const r = await page.evaluate(() => { const f = document.querySelector('[data-create]'); const t = [...f.querySelectorAll('.tick')]; return { terms: t[0] && t[0].textContent, metrics: t[1] && t[1].textContent, termsReq: f.querySelector('[name=terms]').required, metricsReq: f.querySelector('[name=metrics]').required, links: [...t[0].querySelectorAll('a')].map((a) => a.getAttribute('href')).join(','), sw: document.documentElement.scrollWidth, tickH: t.map((x) => Math.round(x.getBoundingClientRect().height)), pw: f.querySelector('[name=password]').autocomplete, inline: document.querySelectorAll('[style], style, script:not([src])').length }; });
    ok('the two ticks say his approved words, word for word', flat(r.terms) === TERMS && flat(r.metrics) === METRICS, JSON.stringify([flat(r.terms), flat(r.metrics)]));
    ok('the Terms tick is required and links to the Terms and the Privacy Policy; the metrics tick is not required', r.termsReq && !r.metricsReq && r.links === '/terms,/privacy');
    const more = await page.evaluate(() => { const a = [...document.querySelectorAll('[data-create] .help.more a')]; const t = document.querySelectorAll('[data-create] .tick')[1]; return { n: a.length, href: a[0] && a[0].getAttribute('href'), text: a[0] && a[0].textContent, inTick: !!(a[0] && a[0].closest('.tick')), after: !!(a[0] && t && (t.compareDocumentPosition(a[0]) & Node.DOCUMENT_POSITION_FOLLOWING)), h: a[0] ? Math.round(a[0].getBoundingClientRect().height) : 0 }; });
    ok('under the founders tick, outside it, "Learn more about founders\' benefits" goes to /founders, big enough to tap', more.n === 1 && more.href === '/founders' && more.text === 'Learn more about founders’ benefits' && !more.inTick && more.after && more.h >= 44, JSON.stringify(more));
    ok('nothing scrolls sideways; each tick is big enough to tap; a new password box; nothing written inline', r.sw <= 390 && r.tickH.every((x) => x >= 44) && r.pw === 'new-password' && r.inline === 0, JSON.stringify(r.tickH));
    await ctx.close();
  });

  await group('making an account with an email', async () => {
    const { ctx, page, calls } = await open(browser, 'signup', () => ({ status: 200, json: { id: ID, email: WHO } }));
    await page.fill('#signup-email', WHO); await page.fill('#signup-password', 'made-up-pass-1');
    await page.click('[data-create] button');
    await page.waitForTimeout(200);
    ok('without the Terms tick, nothing is sent', calls.length === 0);
    await page.check('[data-create] [name=terms]'); await page.check('[data-create] [name=metrics]');
    await page.click('[data-create] button');
    await page.waitForTimeout(400);
    const c = calls[0] || {};
    const back = new URL(SERVER + (c.path || '/')).searchParams.get('redirect_to');
    ok('one call: the account server\'s sign-up, with the email and password, its link coming back to this page', calls.length === 1 && c.method === 'POST' && (c.path || '').startsWith('/auth/v1/signup?') && back === HOME + '/signup' && JSON.parse(c.body).email === WHO && !c.headers.authorization, JSON.stringify(c).slice(0, 160));
    ok('it says to check the email, empties the password, and keeps no sign-in', JSON.stringify(await step(page)) === '["check"]' && (await page.inputValue('#signup-password')) === '' && (await page.evaluate(() => localStorage.getItem('inspyx.signin'))) === null);
    const t = await page.evaluate(() => localStorage.getItem('inspyx.signup.ticks'));
    ok('the ticks are remembered on this device, with nothing secret in them', t && JSON.parse(t).metrics === true && !t.includes('made-up-pass'), t);
    await ctx.close();
  });

  for (const [ans, kind] of [[{ status: 422, json: { error_code: 'signup_disabled', msg: 'Signups not allowed for this instance' } }, 'closed'], [{ status: 403, json: { msg: 'signup_closed' } }, 'closed'], [{ status: 422, json: { error_code: 'weak_password' } }, 'weak'], [{ status: 429, json: {} }, 'busy'], ['offline', 'network']]) {
    await group('a sign-up that is refused (' + kind + ')', async () => {
      const { ctx, page } = await open(browser, 'signup', () => ans);
      await page.fill('#signup-email', WHO); await page.fill('#signup-password', 'made-up-pass-1'); await page.check('[data-create] [name=terms]');
      await page.click('[data-create] button');
      await page.waitForTimeout(400);
      ok('says "' + kind + '" and stays on the first step', JSON.stringify(await shown(page)) === JSON.stringify([kind]) && JSON.stringify(await step(page)) === '["start"]');
      await ctx.close();
    });
  }

  await group('back from the confirmation email', async () => {
    let recorded = false;
    const answers = (c) => {
      if (c.path === '/auth/v1/user') return { status: 200, json: { id: ID, email: WHO } };
      if (c.path === '/functions/v1/signup') { const b = JSON.parse(c.body); if (b.action === 'record') { recorded = true; return { status: 200, json: { new: true, founder: true, founder_number: 1, metrics: true } }; } return { status: 200, json: { recorded, has_password: true, founder: recorded, founder_number: recorded ? 1 : null, metrics: recorded } }; }
      return { status: 500, json: {} };
    };
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
    await ctx.addInitScript((w) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('inspyx.signup.ticks', JSON.stringify({ email: w, terms: true, metrics: true })); } }, WHO);
    const o = await open(browser, 'signup#access_token=' + TOKEN + '&expires_in=3600&refresh_token=' + RENEW + '&token_type=bearer&type=signup', answers);
    await o.ctx.close();
    const page = await ctx.newPage(); const calls = [];
    await page.route((u) => !u.href.startsWith(HOME), async (route) => { const req = route.request(); const c = { method: req.method(), path: req.url().slice(SERVER.length), headers: req.headers(), body: req.postData() }; calls.push(c); const a = answers(c); return route.fulfill({ status: a.status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(a.json) }); });
    await page.goto(url + 'signup#access_token=' + TOKEN + '&expires_in=3600&refresh_token=' + RENEW + '&token_type=bearer&type=signup', { waitUntil: 'load' });
    await page.waitForTimeout(600);
    const where = await page.evaluate(() => location.href);
    ok('the link\'s sign-in is taken out of the address at once', !where.includes(TOKEN) && !where.includes('#'), where);
    ok('it asks who the sign-in belongs to, keeps it, and shows the finish step with the remembered ticks', calls[0] && calls[0].path === '/auth/v1/user' && calls[0].headers.authorization === 'Bearer ' + TOKEN && JSON.stringify(await step(page)) === '["finish"]' && await page.isChecked('[data-finish] [name=terms]') && await page.isChecked('[data-finish] [name=metrics]') && (await page.textContent('[data-email]')) === WHO);
    await page.click('[data-finish] button');
    await page.waitForURL('**/plan*', { timeout: 5000 }).catch(() => {});
    const rec = calls.find((c) => c.path === '/functions/v1/signup' && JSON.parse(c.body).action === 'record');
    ok('Finish records the Terms tick (this wording) and the metrics tick, as the signed-in account', !!rec && JSON.parse(rec.body).terms === true && JSON.parse(rec.body).terms_version === '2026-12-05' && JSON.parse(rec.body).metrics === true && rec.headers.authorization === 'Bearer ' + TOKEN, rec && rec.body);
    ok('then, with a password already, it goes to the plan page and forgets the remembered ticks', (await page.evaluate(() => location.pathname)) === '/plan' && (await page.evaluate(() => localStorage.getItem('inspyx.signup.ticks'))) === null);
    await ctx.close();
  });

  await group('a signed-in account without a password (Google)', async () => {
    const { ctx, page, calls } = await open(browser, 'signup', (c) => {
      if (c.path === '/functions/v1/signup') return { status: 200, json: { recorded: true, has_password: false, founder: false, founder_number: null, metrics: false } };
      if (c.path === '/auth/v1/user' && c.method === 'PUT') return { status: 200, json: { id: ID } };
      return { status: 500, json: {} };
    }, kept(1));
    ok('shows the password step', JSON.stringify(await step(page)) === '["password"]');
    await page.fill('#signup-new', 'new-pass-12345');
    await page.click('[data-password] button');
    await page.waitForURL('**/plan*', { timeout: 5000 }).catch(() => {});
    const put = calls.find((c) => c.method === 'PUT');
    ok('sets the password with its own sign-in, then goes to the plan page', !!put && put.path === '/auth/v1/user' && JSON.parse(put.body).password === 'new-pass-12345' && put.headers.authorization === 'Bearer test-access-1' && (await page.evaluate(() => location.pathname)) === '/plan');
    await ctx.close();
  });

  await group('Google', async () => {
    const { ctx, page, calls } = await open(browser, 'signup', () => 'stay');
    await page.click('[data-google]');
    await page.waitForTimeout(300);
    ok('without the Terms tick, Google is not opened', calls.length === 0);
    await page.check('[data-create] [name=terms]');
    await page.click('[data-google]');
    await page.waitForTimeout(500);
    const c = calls[0] || {};
    const back = new URL(SERVER + (c.path || '/')).searchParams.get('redirect_to');
    ok('with it, the account server is asked to open Google and come back to this page', (c.path || '').startsWith('/auth/v1/authorize?provider=google') && back === HOME + '/signup', c.path);
    await ctx.close();
  });

  await group('live tier, price and 2-step summary on /signup', async () => {
    const { ctx, page } = await open(browser, 'signup?want=both');
    const summaryText = () => page.evaluate(() => [...document.querySelectorAll('[data-create] [data-sum]')].filter((p) => !p.hidden).map((p) => p.textContent.replace(/\s+/g, ' ').trim()));
    const s1 = await summaryText();
    ok('want=both unticked summary names Early ($64.95/mo), Regular ($74.95/mo), Mia ($24.95/mo), Founding ($54.95/mo), and 2 steps', s1.length === 1 && s1[0].includes('$64.95/mo') && s1[0].includes('$74.95/mo') && s1[0].includes('$24.95/mo') && s1[0].includes('$54.95/mo') && s1[0].includes('2 quick Stripe steps'), JSON.stringify(s1));
    await page.check('[data-create] [name=metrics]');
    const s2 = await summaryText();
    ok('ticking Founding updates summary live to Founding (30 days free, $54.95/mo while spots remain) + Mia ($24.95/mo)', s2.length === 1 && s2[0].includes('Founding inspector') && s2[0].includes('30 days free') && s2[0].includes('while the first 10 spots remain') && s2[0].includes('$24.95/mo'), JSON.stringify(s2));
    await page.check('[data-create] [name=want][value=mia]');
    const s3 = await summaryText();
    const founderHidden = await page.evaluate(() => [...document.querySelectorAll('[data-create] [data-founder-only]')].every((el) => el.hidden));
    const leaked = await page.evaluate(() => ({ ss: sessionStorage.getItem('inspyx.plan.want'), ls: localStorage.getItem('inspyx.plan.want'), api: window.InspyxAuth.planWant() }));
    ok('switching to Mia-only hides the Founding checkbox and shows Mia-only summary ($24.95/mo)', founderHidden && s3.length === 1 && s3[0].includes('Mia receptionist only') && s3[0].includes('$24.95/mo') && !(await page.isChecked('[data-create] [name=metrics]')), JSON.stringify({ founderHidden, s3 }));
    ok('S-NEW-4: clicking Mia-only while signed out stores no browser-wide planWant that could leak to another account on sign-in', leaked.ss === null && leaked.ls === null && leaked.api === null, JSON.stringify(leaked));
    await ctx.close();
  });

  await group('S-NEW-4: legacy anonymous sessionStorage want is evicted on sign-in', async () => {
    const { ctx, page } = await open(browser, 'signup?want=mia', (c) => {
      if (c.path.startsWith('/auth/v1/token')) return { status: 200, json: { access_token: 'tok-existing', refresh_token: 'ref-existing', expires_in: 3600, user: { id: '33333333-3333-4333-8333-333333333333', email: 'existing@example.com' } } };
      if (c.path === '/functions/v1/team') return { status: 200, json: { org: '33333333-3333-4333-8333-333333333333', role: 'owner', can_see_money: true } };
      return { status: 200, json: {} };
    });
    await page.evaluate(() => { sessionStorage.setItem('inspyx.plan.want', JSON.stringify({ id: null, want: 'mia' })); });
    const afterSignIn = await page.evaluate(async () => {
      await window.InspyxAuth.signIn('existing@example.com', 'valid-pass-1');
      return { want: window.InspyxAuth.planWant(), landing: window.InspyxAuth.landing(), ss: sessionStorage.getItem('inspyx.plan.want') };
    });
    ok('signing in as an existing account ignores and evicts any anonymous sessionStorage planWant', afterSignIn.want === null && afterSignIn.landing === '/today' && afterSignIn.ss === null, JSON.stringify(afterSignIn));
    await ctx.close();
  });

  await group('optional 3-step attribution on finish step', async () => {
    let recorded = false;
    const { ctx, page, calls, errs, away } = await open(browser, 'signup', (c) => {
      if (c.path === '/auth/v1/user' && c.method === 'PUT') return { status: 200, json: { id: ID, email: WHO } };
      if (c.path === '/functions/v1/signup') {
        const b = JSON.parse(c.body);
        if (b.action === 'record') { recorded = true; return { status: 200, json: { new: true, founder: false, founder_number: null, metrics: false } }; }
        return { status: 200, json: { recorded, has_password: true, founder: false, founder_number: null, metrics: false } };
      }
      return { status: 500, json: {} };
    }, kept(2));
    ok('finish step shows optional discovery dropdown with AI and Other subfields hidden initially',
      JSON.stringify(await step(page)) === '["finish"]' &&
      (await page.isVisible('#signup-heard')) &&
      !(await page.isVisible('[data-heard-ai-wrap]')) &&
      !(await page.isVisible('[data-heard-other-wrap]')));
    await page.selectOption('#signup-heard', 'ai');
    const layout = await page.evaluate(() => ({
      aiVis: !document.querySelector('[data-heard-ai-wrap]').hidden,
      otherVis: !document.querySelector('[data-heard-other-wrap]').hidden,
      sw: document.documentElement.scrollWidth,
      selH: Math.round(document.querySelector('#signup-heard').getBoundingClientRect().height),
      aiH: Math.round(document.querySelector('#signup-heard-ai').getBoundingClientRect().height),
      promptH: Math.round(document.querySelector('#signup-heard-prompt').getBoundingClientRect().height),
      inline: document.querySelectorAll('[style], style, script:not([src])').length,
    }));
    ok('choosing AI assistant reveals AI + prompt fields cleanly with >=44px tap targets, no sideways scroll, no inline styles',
      layout.aiVis && !layout.otherVis && layout.sw <= 390 && layout.selH >= 44 && layout.aiH >= 44 && layout.promptH >= 44 && layout.inline === 0,
      JSON.stringify(layout));
    await page.selectOption('#signup-heard-ai', 'chatgpt');
    await page.fill('#signup-heard-prompt', 'voice home inspection app for iPhone');
    await page.check('[data-finish] [name=terms]');
    await page.click('[data-finish] button');
    await page.waitForURL('**/plan*', { timeout: 5000 }).catch(() => {});
    const put = calls.find((c) => c.path === '/auth/v1/user' && c.method === 'PUT');
    const data = put ? (JSON.parse(put.body).data || {}) : {};
    ok('Finish saves web_heard_about, web_heard_ai, and web_heard_prompt to user_metadata with own sign-in, no third-party calls, and navigates to /plan',
      errs.length === 0 && away.length === 0 && !!put && put.headers.authorization === 'Bearer test-access-2' &&
      data.web_heard_about === 'ai' && data.web_heard_ai === 'chatgpt' && data.web_heard_prompt === 'voice home inspection app for iPhone' &&
      (await page.evaluate(() => location.pathname)) === '/plan',
      JSON.stringify({ data, away, errs }));
    await ctx.close();
  });

  await group('optional attribution failure never blocks signup', async () => {
    let recorded = false;
    const { ctx, page, calls } = await open(browser, 'signup', (c) => {
      if (c.path === '/auth/v1/user' && c.method === 'PUT') return { status: 500, json: { error: 'boom' } };
      if (c.path === '/functions/v1/signup') {
        const b = JSON.parse(c.body);
        if (b.action === 'record') { recorded = true; return { status: 200, json: { new: true, founder: false, founder_number: null, metrics: false } }; }
        return { status: 200, json: { recorded, has_password: true, founder: false, founder_number: null, metrics: false } };
      }
      return { status: 500, json: {} };
    }, kept(3));
    await page.selectOption('#signup-heard', 'google');
    await page.check('[data-finish] [name=terms]');
    await page.click('[data-finish] button');
    await page.waitForURL('**/plan*', { timeout: 5000 }).catch(() => {});
    const put = calls.find((c) => c.path === '/auth/v1/user' && c.method === 'PUT');
    ok('even when PUT /auth/v1/user fails, signup still completes cleanly to /plan', !!put && (await page.evaluate(() => location.pathname)) === '/plan');
    await ctx.close();
  });

  await group('a link that no longer works', async () => {
    const { ctx, page, calls } = await open(browser, 'signup#error=access_denied&error_code=otp_expired');
    ok('the address is cleaned, it says so, and the first step shows', !(await page.evaluate(() => location.hash)) && JSON.stringify(await shown(page)) === '["expired"]' && JSON.stringify(await step(page)) === '["start"]' && calls.length === 0);
    await ctx.close();
  });

  await browser.close();
  console.log(failed ? failed + ' FAILED' : 'all sign-up checks passed');
  process.exit(failed ? 1 : 0);
})();

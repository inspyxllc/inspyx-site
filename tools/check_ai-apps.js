// Self-checks for the Account page's "AI apps" (assets/ai-apps.js): the apps an inspector has let work with their
// inspections (oauth/consent.html), each with Disconnect. NO REAL SIGN-IN IS EVER MADE OR CHANGED HERE: the sign-in
// is a made-up one, every call to the sign-in server is answered by this test, and any other request that tries to
// leave the site is stopped and counted as a failure.
// usage: node tools/serve.js &   then   node tools/check_ai-apps.js   (BROWSER=webkit for Safari's engine; SHOTS=<dir>)
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const url = (process.env.URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const HOME = new URL(url).origin;
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const GRANTS = SERVER + '/auth/v1/user/oauth/grants';
const CHANGES = SERVER + '/functions/v1/ai-connect/changes';
const CONNECTOR = 'https://gablewalk.com/mcp';
const SHOTS = process.env.SHOTS || '';
const WHO = 'pat@example.com';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };
const kept = JSON.stringify({ access: 'test-access-1', renew: 'test-renew-1', ends: Date.now() + 3600e3, id: '11111111-1111-4111-8111-111111111111', email: WHO });

const CLAUDE = { client: { client_id: 'client-claude-1', client_name: 'Claude' }, scopes: ['openid', 'email'], granted_at: '2026-12-01T15:00:00Z' };
const CHATGPT = { client: { client_id: 'client-chatgpt-1', client_name: 'ChatGPT' }, scopes: ['openid'], granted_at: '2026-12-03T15:00:00Z' };
const GEMINI = { client: { client_id: 'client-gemini-1', client_name: 'Google' }, scopes: ['openid'], granted_at: '2026-12-10T15:00:00Z' };
const SLY = { client: { client_id: 'client-sly-1', client_name: '<img src=x onerror="window.__ran=1">Sly' }, granted_at: 'not a date' };
const CH_ADD = { inspection_id: 'insp-1', inspection: '123 Oak St', address: '123 Oak St, Tampa', change_id: '1765000000000:i:f1', when: '2026-12-10T14:00:00Z', app: 'Claude', kind: 'added_finding', part: 'finding', name: 'Loose faucet', can_undo: true, undo_status: 'can_undo' };
const CH_EDIT = { inspection_id: 'insp-1', inspection: '123 Oak St', address: '123 Oak St, Tampa', change_id: '1765000001000:i:f2', when: '2026-12-10T14:05:00Z', app: 'Gemini', kind: 'edited_finding', part: 'finding', name: 'Double tap', can_undo: false, undo_status: 'published' };
const CH_SLY = { inspection_id: 'insp-1', inspection: '<b>Oak</b>', address: '123 Oak', change_id: '1765000002000:i:f3', when: 'not-a-date', app: 'Claude', kind: 'added_finding', part: 'finding', name: '<img src=x onerror="window.__ran=1">$&Trap', can_undo: true, undo_status: 'can_undo' };
const CH_DETAIL = { inspection_id: 'insp-1', inspection: '123 Oak St', address: '123 Oak St, Tampa', change_id: '1765000003000:f:fa1', when: '2026-12-10T14:10:00Z', app: 'ChatGPT', kind: 'changed_detail', part: 'detail', name: 'Year built', can_undo: true, undo_status: 'can_undo' };
const CH_REINSP = { inspection_id: 'insp-1', inspection: '123 Oak St', address: '123 Oak St, Tampa', change_id: '1765000004000:q:f1', when: '2026-12-10T14:15:00Z', app: 'Claude', kind: 'recorded_reinspection', part: 'recheck', name: 'Leak under sink', can_undo: true, undo_status: 'can_undo' };
const CH_MOVE = { inspection_id: 'insp-1', inspection: '123 Oak St', address: '123 Oak St, Tampa', change_id: '1765000005000:p:p1', when: '2026-12-10T14:20:00Z', app: 'Gemini', kind: 'moved_photo', part: 'photo', name: 'Rusty pipe', can_undo: true, undo_status: 'can_undo' };
const CH_MOVE_BARE = { inspection_id: 'insp-1', inspection: '123 Oak St', address: '123 Oak St, Tampa', change_id: '1765000006000:p:p2', when: '2026-12-10T14:25:00Z', app: 'Gemini', kind: 'moved_photo', part: 'photo', can_undo: true, undo_status: 'can_undo' };
const CH_REINSP_SUMMARY = { inspection_id: 'insp-1', inspection: '123 Oak St', address: '123 Oak St, Tampa', change_id: '1765000007000:r:insp-1', when: '2026-12-10T14:30:00Z', app: 'Claude', kind: 'recorded_reinspection', part: 'reinspection', can_undo: true, undo_status: 'can_undo' };
const CH_OTHER = { inspection_id: 'insp-1', inspection: '123 Oak St', address: '123 Oak St, Tampa', change_id: '1765000008000:n:insp-1', when: '2026-12-10T14:35:00Z', app: 'Claude', kind: 'other', part: 'inspection', can_undo: false, undo_status: 'not_undoable' };

// state.apps: what the list answers (an array, or a number for a status, or 'offline'); state.off: Disconnect's answer;
// state.after: what the list answers once Disconnect has gone through (by default, the list without that app).
// state.changes: recent AI changes list (default: []); state.undo: answer for action=undo (default: 200).
async function open(browser, state, w) {
  const ctx = await browser.newContext({ viewport: { width: w || 1280, height: 900 }, locale: 'en-US', timezoneId: 'America/New_York' });
  await ctx.addInitScript((v) => { try { localStorage.setItem('inspyx.signin', v); } catch (e) { /* none */ } }, kept);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errs = [], away = [], gets = [], offs = [], changeCalls = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const cors = { 'access-control-allow-origin': '*' };
  await page.route((u) => !u.href.startsWith(HOME), async (route) => {
    const req = route.request(), u = req.url(), m = req.method();
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PUT,DELETE' } });
    if (u === GRANTS && m === 'GET') {
      gets.push(req.headers().authorization || '');
      const a = state.apps;
      if (a === 'offline') return route.abort();
      if (typeof a === 'number') return route.fulfill({ status: a, contentType: 'application/json', headers: cors, body: '{}' });
      return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(a) });
    }
    if (u.startsWith(GRANTS + '?') && m === 'DELETE') {
      offs.push(new URL(u).searchParams.get('client_id'));
      const a = state.off;
      if (a === 'offline') return route.abort();
      if (a === 204) state.apps = state.after !== undefined ? state.after : state.apps.filter((g) => g.client.client_id !== new URL(u).searchParams.get('client_id'));
      return route.fulfill({ status: a, headers: cors, body: '' });
    }
    if (u === CHANGES && m === 'POST') {
      const body = JSON.parse(req.postData() || '{}');
      changeCalls.push(body);
      if (body.action === 'list') {
        const c = state.changes !== undefined ? state.changes : [];
        if (c === 'offline') return route.abort();
        if (typeof c === 'number') return route.fulfill({ status: c, contentType: 'application/json', headers: cors, body: '{}' });
        return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ changes: c }) });
      }
      if (body.action === 'undo') {
        const a = state.undo !== undefined ? state.undo : { status: 200, body: { undone: true, withdrawn: true, changed: true } };
        if (a === 'offline') return route.abort();
        if (a.status === 200 && Array.isArray(state.changes)) {
          state.changes = state.changes.map((x) => x.change_id === body.change_id ? Object.assign({}, x, { can_undo: false, undo_status: 'undone' }) : x);
        }
        return route.fulfill({ status: a.status, contentType: 'application/json', headers: cors, body: JSON.stringify(a.body || {}) });
      }
    }
    away.push(m + ' ' + u); return route.abort();
  });
  await page.goto(url + 'account', { waitUntil: 'load' });
  await page.waitForSelector('[data-account]:not([hidden])');
  return { ctx, page, errs, away, gets, offs, changeCalls };
}
const vis = (page, sel) => page.$$eval(sel, (els) => els.filter((e) => e.getClientRects().length > 0).map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
const shown = (page) => page.$eval('[data-ai]', (e) => !e.hidden && e.getClientRects().length > 0);
const settle = (page, gets, n) => page.waitForFunction(() => true).then(async () => { for (let i = 0; i < 40 && gets.length < n; i++) await page.waitForTimeout(50); await page.waitForTimeout(100); });

(async () => {
  const browser = await engine.launch();
  console.log('browser: ' + engine.name() + ' ' + browser.version());

  await group('the list can\'t be read', async () => {
    for (const [why, apps] of [['AI apps not turned on yet (404)', 404], ['the server fails (500)', 500], ['no connection', 'offline'], ['an answer of the wrong shape', { nope: true }]]) {
      const { page, ctx, errs, gets } = await open(browser, { apps });
      await settle(page, gets, 1);
      ok(why + ': the section stays hidden, with no errors', gets.length === 1 && !(await shown(page)) && errs.length === 0, errs.join(' | '));
      await ctx.close();
    }
  });

  await group('two apps connected', async () => {
    const state = { apps: [CLAUDE, CHATGPT], off: 204 };
    const { page, ctx, errs, away, gets, offs } = await open(browser, state);
    await page.waitForSelector('[data-ai]:not([hidden])');
    ok('asks the sign-in server as the person', gets.length === 1 && gets[0] === 'Bearer test-access-1', gets.join());
    ok('lists each app by name', JSON.stringify(await vis(page, '[data-ai-list] [data-v="name"]')) === JSON.stringify(['Claude', 'ChatGPT']));
    ok('says when each was connected', JSON.stringify(await vis(page, '[data-ai-list] [data-v="since"]')) === JSON.stringify(['Connected Dec 1, 2026', 'Connected Dec 3, 2026']));
    ok('each has its own Disconnect', (await vis(page, '[data-ai-list] [data-ai-off]')).join() === 'Disconnect,Disconnect');
    ok('the "none connected" line is hidden', (await vis(page, '[data-ai-none]')).length === 0);
    if (SHOTS) await page.screenshot({ path: SHOTS + '/ai-apps-two.png', fullPage: true });
    await page.click('[data-ai-list] li:first-child [data-ai-off]');
    await page.waitForFunction(() => document.querySelectorAll('[data-ai-list] li').length === 1);
    ok('Disconnect: asks to end that app alone, by its id', JSON.stringify(offs) === JSON.stringify(['client-claude-1']), offs.join());
    ok('Disconnect: reads the list again, and the app is gone', gets.length === 2 && JSON.stringify(await vis(page, '[data-ai-list] [data-v="name"]')) === JSON.stringify(['ChatGPT']));
    await page.click('[data-ai-list] li:first-child [data-ai-off]');
    await page.waitForFunction(() => !document.querySelector('[data-ai-none]').hidden);
    ok('the last one gone: says none are connected, with the address to connect one', (await vis(page, '[data-ai-none]')).join().includes(CONNECTOR) && (await vis(page, '[data-ai-list] li')).length === 0);
    ok('no errors, and asks nobody else', errs.length === 0 && away.length === 0, errs.concat(away).join(' | '));
    await ctx.close();
  });

  await group('Gemini registers its client as "Google"', async () => {
    const { page, ctx, errs } = await open(browser, { apps: [GEMINI, CLAUDE, CHATGPT] });
    await page.waitForSelector('[data-ai]:not([hidden])');
    ok('shows Gemini, not Google, and leaves other names alone', JSON.stringify(await vis(page, '[data-ai-list] [data-v="name"]')) === JSON.stringify(['Gemini', 'Claude', 'ChatGPT']) && errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('Disconnect doesn\'t go through', async () => {
    for (const [why, off] of [['the server refuses (500)', 500], ['no connection', 'offline']]) {
      const state = { apps: [CLAUDE], off };
      const { page, ctx, errs } = await open(browser, state);
      await page.waitForSelector('[data-ai]:not([hidden])');
      await page.click('[data-ai-off]');
      const said = await page.waitForFunction(() => !document.querySelector('[data-aisay="off-failed"]').hidden).then(() => true, () => false);
      ok(why + ': says so, keeps the app listed, and Disconnect can be pressed again', said && (await vis(page, '[data-ai-list] [data-v="name"]')).join() === 'Claude' && await page.$eval('[data-ai-off]', (b) => !b.disabled && b.textContent === 'Disconnect') && errs.length === 0, errs.join(' | '));
      await ctx.close();
    }
  });

  await group('Disconnect goes through, but the list can\'t be read again', async () => {
    for (const [why, after] of [['the server fails (500)', 500], ['no connection', 'offline']]) {
      const state = { apps: [CLAUDE, CHATGPT], off: 204, after };
      const { page, ctx, errs, offs } = await open(browser, state);
      await page.waitForSelector('[data-ai]:not([hidden])');
      await page.click('[data-ai-list] li:first-child [data-ai-off]');
      const gone = await page.waitForFunction(() => document.querySelectorAll('[data-ai-list] li').length === 1).then(() => true, () => false);
      ok(why + ': the app is taken off the list, and the other stays with its Disconnect ready', gone && JSON.stringify(offs) === '["client-claude-1"]' && (await vis(page, '[data-ai-list] [data-v="name"]')).join() === 'ChatGPT' && await page.$eval('[data-ai-off]', (b) => !b.disabled && b.textContent === 'Disconnect') && errs.length === 0, errs.join(' | '));
      await page.click('[data-ai-list] li:first-child [data-ai-off]');
      const none = await page.waitForFunction(() => !document.querySelector('[data-ai-none]').hidden).then(() => true, () => false);
      ok(why + ': the last one taken off: says none are connected', none && (await vis(page, '[data-ai-list] li')).length === 0);
      await ctx.close();
    }
  });

  await group('an app\'s name is only ever text', async () => {
    const { page, ctx, errs } = await open(browser, { apps: [SLY] });
    await page.waitForSelector('[data-ai]:not([hidden])');
    ok('shown as written, never run', (await vis(page, '[data-ai-list] [data-v="name"]')).join() === '<img src=x onerror="window.__ran=1">Sly' && await page.evaluate(() => !document.querySelector('[data-ai-list] img') && !window.__ran));
    ok('a date that can\'t be read: no date line', (await vis(page, '[data-ai-list] [data-v="since"]')).length === 0 && errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('none connected', async () => {
    const { page, ctx, errs } = await open(browser, { apps: [] });
    await page.waitForSelector('[data-ai]:not([hidden])');
    ok('says none are connected, with the address to connect one', (await vis(page, '[data-ai-none]')).join().includes(CONNECTOR) && errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('on a phone', async () => {
    for (const apps of [[CLAUDE, CHATGPT], []]) {
      const { page, ctx, errs } = await open(browser, { apps }, 390);
      await page.waitForSelector('[data-ai]:not([hidden])');
      ok((apps.length ? 'two apps' : 'none') + ': nothing runs off the side, and every Disconnect is big enough to tap', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll('[data-ai-off]')].filter((b) => b.getClientRects().length).every((b) => b.getBoundingClientRect().height >= 44)) && errs.length === 0, errs.join(' | '));
      if (SHOTS) await page.screenshot({ path: SHOTS + '/ai-apps-phone-' + (apps.length ? 'two' : 'none') + '.png', fullPage: true });
      await ctx.close();
    }
  });

  await group('recent AI changes with Undo', async () => {
    const state = { apps: [CLAUDE], changes: [CH_ADD, CH_EDIT] };
    const { page, ctx, errs, away, changeCalls } = await open(browser, state);
    await page.waitForSelector('[data-ai-changes]:not([hidden])');
    ok('shows each recent AI change with what, where and app', JSON.stringify(await vis(page, '[data-ai-changes-list] [data-v="what"]')) === JSON.stringify(['Added finding “Loose faucet”', 'Changed finding “Double tap”']));
    ok('Undo beside undoable change; status tag beside published change', (await vis(page, '[data-ai-changes-list] [data-ai-undo]')).join() === 'Undo' && (await vis(page, '[data-ai-changes-list] [data-v="state"]')).join() === 'Report published');
    await page.click('[data-ai-changes-list] [data-ai-undo]');
    await page.waitForFunction(() => document.querySelectorAll('[data-ai-changes-list] [data-ai-undo]:not([hidden])').length === 0);
    const undoReq = changeCalls.find((c) => c.action === 'undo');
    ok('Undo sends inspection_id and change_id, then marks the row Undone', undoReq && undoReq.inspection_id === 'insp-1' && undoReq.change_id === CH_ADD.change_id && (await vis(page, '[data-ai-changes-list] [data-v="state"]'))[0] === 'Undone' && errs.length === 0 && away.length === 0, errs.concat(away).join(' | '));
    await ctx.close();
  });

  await group('recent AI changes: words for each kind', async () => {
    const state = { apps: [CLAUDE], changes: [CH_ADD, CH_EDIT, CH_DETAIL, CH_REINSP, CH_REINSP_SUMMARY, CH_MOVE, CH_MOVE_BARE, CH_OTHER] };
    const { page, ctx, errs } = await open(browser, state);
    await page.waitForSelector('[data-ai-changes]:not([hidden])');
    const got = await vis(page, '[data-ai-changes-list] [data-v="what"]');
    const want = ['Added finding “Loose faucet”', 'Changed finding “Double tap”', 'Changed a detail: Year built', 'Recorded a reinspection result: Leak under sink', 'Recorded a reinspection result', 'Moved photo “Rusty pipe”', 'Moved a photo', 'Updated an inspection'];
    ok('the three new kinds have their own words, named and unnamed; existing kinds and other are as before', JSON.stringify(got) === JSON.stringify(want) && errs.length === 0, got.join(' | '));
    await ctx.close();
  });

  await group('recent AI changes: conflicts, errors, office staff, XSS, and phone size', async () => {
    // Stale conflict (409 stale)
    {
      const state = { apps: [CLAUDE], changes: [CH_ADD], undo: { status: 409, body: { error: 'stale' } } };
      const { page, ctx, errs } = await open(browser, state);
      await page.waitForSelector('[data-ai-changes-list] [data-ai-undo]');
      await page.click('[data-ai-changes-list] [data-ai-undo]');
      const said = await page.waitForFunction(() => !document.querySelector('[data-aichangesay="undo-stale"]').hidden).then(() => true, () => false);
      ok('409 stale: says it was changed since and swaps button to status tag', said && (await vis(page, '[data-ai-changes-list] [data-v="state"]')).join() === 'Changed since' && errs.length === 0);
      await ctx.close();
    }
    // Published conflict (409 published)
    {
      const state = { apps: [CLAUDE], changes: [CH_ADD], undo: { status: 409, body: { error: 'published' } } };
      const { page, ctx, errs } = await open(browser, state);
      await page.waitForSelector('[data-ai-changes-list] [data-ai-undo]');
      await page.click('[data-ai-changes-list] [data-ai-undo]');
      const said = await page.waitForFunction(() => !document.querySelector('[data-aichangesay="undo-published"]').hidden).then(() => true, () => false);
      ok('409 published: says report was published', said && (await vis(page, '[data-ai-changes-list] [data-v="state"]')).join() === 'Report published' && errs.length === 0);
      await ctx.close();
    }
    // Undo failure keeps button ready
    {
      const state = { apps: [CLAUDE], changes: [CH_ADD], undo: { status: 500, body: {} } };
      const { page, ctx, errs } = await open(browser, state);
      await page.waitForSelector('[data-ai-changes-list] [data-ai-undo]');
      await page.click('[data-ai-changes-list] [data-ai-undo]');
      const said = await page.waitForFunction(() => !document.querySelector('[data-aichangesay="undo-failed"]').hidden).then(() => true, () => false);
      ok('500 undo failure: says so and keeps Undo clickable', said && await page.$eval('[data-ai-changes-list] [data-ai-undo]', (b) => !b.disabled && b.textContent === 'Undo') && errs.length === 0);
      await ctx.close();
    }
    // Office staff (403): recent AI changes stays hidden cleanly
    {
      const state = { apps: [], changes: 403 };
      const { page, ctx, errs } = await open(browser, state);
      await page.waitForSelector('[data-ai]:not([hidden])');
      await page.waitForTimeout(150);
      ok('office staff (403): recent AI changes block stays hidden with no errors', await page.$eval('[data-ai-changes]', (e) => e.hidden) && errs.length === 0);
      await ctx.close();
    }
    // XSS + $& pattern safety + phone layout + 44px tap target
    {
      const state = { apps: [], changes: [CH_SLY] };
      const { page, ctx, errs } = await open(browser, state, 390);
      await page.waitForSelector('[data-ai-changes-list] [data-ai-undo]');
      const what = (await vis(page, '[data-ai-changes-list] [data-v="what"]')).join();
      const safe = what.includes('<img src=x onerror="window.__ran=1">$&Trap') && await page.evaluate(() => !document.querySelector('[data-ai-changes-list] img') && !window.__ran);
      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll('[data-ai-undo]')].filter((b) => b.getClientRects().length).every((b) => b.getBoundingClientRect().height >= 44));
      ok('text-only rendering (no XSS, preserves $&) and fits 390px phone with >=44px Undo tap target', safe && fits && errs.length === 0, what);
      await ctx.close();
    }
  });

  await group('the script says no words', async () => {
    const code = require('fs').readFileSync(require('path').join(__dirname, '..', 'coming-soon', 'assets', 'ai-apps.js'), 'utf8');
    const bare = code.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"])\/\/.*$/gm, '$1');
    const literals = bare.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g) || [];
    const sentences = literals.map((l) => l.slice(1, -1)).filter((t) => /^[A-Za-z]/.test(t) && t.split(' ').filter((w) => /^[A-Za-z’']+[.,!?:;]?$/.test(w)).length >= 3);
    ok('every sentence is in the page', sentences.length === 0, sentences.join(' | '));
  });

  await browser.close();
  console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})();

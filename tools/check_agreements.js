// Self-checks for Agreements (/agreements, 2026-11-16, Inspyx 4; business setup phase 2, piece F).
// NOTHING REAL IS ASKED OR CHANGED HERE. The sync function is a stand-in this test runs itself: rows newest-wins by
// updated_at, and an agreement row the server's rules would refuse (legal_rules.ts: a name and words trimmed as Dart
// trims, never empty, a name of at most 120 characters, words of at most 100,000 bytes) is kept out as "legal:" and
// the code. The sign-in in the browser is a made-up one that exists nowhere; any other request that tries to leave
// the site is stopped and counted as a failure. The browser runs in New York time.
// usage: node tools/serve.js &   then   node tools/check_agreements.js
//        (in Safari's engine instead of Chrome's: BROWSER=webkit node tools/check_agreements.js)
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;

const url = process.env.URL || 'http://localhost:4173/';
const HOME = new URL(url).origin;
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const SYNC = '/functions/v1/sync';
const ME = '11111111-1111-4111-8111-111111111111';
const HOUR = 3600000, PHONE = 390, WIDE = 1280;
const kept = () => JSON.stringify({ access: 'test-access-1', renew: 'test-renew-1', ends: Date.now() + HOUR, id: ME, email: 'pat@example.com' });
const SHOTS = process.env.SHOTS || '';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };

const T = new Date('2026-11-16T12:00:00-05:00').getTime();
const SPACE = new Set([0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x20, 0x85, 0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007, 0x2008, 0x2009, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff]);
const trimmed = (s) => s.length > 0 && !SPACE.has(s.charCodeAt(0)) && !SPACE.has(s.charCodeAt(s.length - 1));
/* The server's rules for one row (legal_rules.ts), as far as this page can break them. */
function legalProblem(r) {
  const d = r.data;
  if (r.kind === 'legal_default') return d.id === 'signs' && d.deletedAt == null && (d.agreementId === null || /^[A-Za-z0-9_.:-]{1,64}$/.test(d.agreementId)) ? null : 'default';
  if (d.deletedAt != null) return null;
  // legal_rules.ts's DOCUMENT_KINDS (with inspyx-mobile #842): an inspection's agreement, and a reinspection's.
  if (d.kind !== 'agreement' && d.kind !== 'reinspection') return 'kind';
  if (typeof d.title !== 'string' || !trimmed(d.title) || Array.from(d.title).length > 120) return 'title';
  if (typeof d.body !== 'string' || !trimmed(d.body) || new TextEncoder().encode(d.body).length > 100000) return 'body';
  return null;
}
function server() {
  const held = new Map(); let tick = 0;
  const changedAt = () => new Date(Date.UTC(2026, 10, 16, 12) + (++tick)).toISOString();
  const put = (r) => held.set(r.kind + '/' + r.id, Object.assign({}, r, { changed_at: changedAt() }));
  const o = { held, put, refuse: null };
  o.push = (rows) => {
    const skipped = [], applied = [];
    for (const r of rows) {
      const why = (o.refuse && o.refuse(r)) || legalProblem(r);
      if (why) { skipped.push({ kind: r.kind, id: r.id, reason: 'legal:' + why }); continue; }
      const h = held.get(r.kind + '/' + r.id);
      if (h && !(r.updated_at > h.updated_at)) { applied.push({ kind: r.kind, id: r.id, applied: false }); continue; }
      put(r); applied.push({ kind: r.kind, id: r.id, applied: true });
    }
    return { skipped, applied };
  };
  o.row = (kind, data) => ({ kind, id: data.id, updated_at: data.updatedAt, deleted_at: data.deletedAt, data });
  o.value = (kind, id) => (held.get(kind + '/' + id) || {}).data;
  o.agreement = (id, title, body, at, extra) => put(o.row('legal_documents', Object.assign({ id, ownerAccountId: ME, kind: 'agreement', title, body, createdAt: at, updatedAt: at, deletedAt: null }, extra || {})));
  o.signs = (agreementId, at) => put(o.row('legal_default', { id: 'signs', ownerAccountId: ME, agreementId, updatedAt: at, deletedAt: null }));
  return o;
}

function seed(s) {
  s.agreement('agr-std', 'Standard agreement', 'The client hires the inspector.', T);
  s.agreement('agr-condo', 'Condo agreement', 'The client hires the inspector for a condo.', T + 1);
  s.agreement('agr-annual', 'annual check-up', 'Once a year.', T + 2);
  s.agreement('agr-gone', 'Old agreement', 'No more.', T, { deletedAt: T + 5, updatedAt: T + 5 });
  s.put(s.row('legal_documents', { id: 'agr-theirs', ownerAccountId: '99999999-9999-4999-8999-999999999999', kind: 'agreement', title: 'Someone else', body: 'Not yours.', createdAt: T, updatedAt: T, deletedAt: null }));
  s.signs('agr-std', T + 3);
}

async function open(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w || WIDE, height: 900 }, locale: 'en-US', timezoneId: 'America/New_York' });
  const store = o.store === undefined ? kept() : o.store;
  await ctx.addInitScript((v) => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (v === null) localStorage.removeItem('inspyx.signin'); else localStorage.setItem('inspyx.signin', v); } } catch (e) { /* none */ } }, store);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const s = o.server, errs = [], away = [], calls = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
  await page.route((u) => !u.href.startsWith(HOME) && !u.href.startsWith('data:'), async (route) => {
    const req = route.request(), u = req.url();
    if (!u.startsWith(SERVER + SYNC)) { away.push(u); return route.abort(); }
    const body = JSON.parse(req.postData() || '{}');
    calls.push({ headers: req.headers(), body });
    if (o.down && o.down()) return route.abort('failed');
    const { skipped, applied } = s.push(body.push || []);
    // The push landed, but its answer never reaches the page (the network drops after it).
    if (o.lose && o.lose()) return route.abort('failed');
    const after = body.after ? body.after.at : '';
    const rows = [...s.held.values()].filter((r) => r.changed_at > after).sort((a, b) => (a.changed_at < b.changed_at ? -1 : 1));
    const page_ = rows.slice(0, body.limit || 200);
    const last = page_[page_.length - 1];
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({
      applied, skipped, rows: page_, next: last ? { at: last.changed_at, kind: last.kind, id: last.id } : body.after || null, more: rows.length > page_.length }) });
  });
  const res = await page.goto(url + 'agreements', { waitUntil: 'load' });
  await page.waitForTimeout(400);
  return { ctx, page, errs, away, calls, res };
}

// What a person sees: innerText leaves out hidden parts (a dialog's other titles, a button's second press) and keeps
// the break between side-by-side parts (an add-on's name and its fee), which textContent would glue together.
const vis = (page, sel) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => !e.hidden && e.getClientRects().length > 0).map((e) => e.innerText.replace(/\s+/g, ' ').trim()), sel);
const until = async (fn, ms) => { const end = Date.now() + (ms || 4000); for (;;) { if (await fn()) return true; if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 50)); } };
const pushed = (calls) => calls.flatMap((c) => c.body.push || []);
const card = (page, name) => page.locator('.agr-card', { has: page.locator('[data-v="name"]', { hasText: name }) }).first();

(async () => {
  const browser = await engine.launch();
  console.log('browser: ' + engine.name() + ' ' + browser.version());
  const names = (page) => vis(page, '[data-list] [data-v="name"]');
  const lines = (page) => vis(page, '[data-list] [data-v="line"]');
  const F = '[data-form]';

  await group('signed out', async () => {
    const s = server(); seed(s);
    const { page, ctx, calls } = await open(browser, { server: s, store: null });
    ok('signed out: the page sends the visitor to sign in and asks nothing of the server', await until(async () => new URL(page.url()).pathname === '/signin') && calls.length === 0);
    await ctx.close();
  });

  await group('the list', async () => {
    const s = server(); seed(s);
    const { page, ctx, errs, away, calls, res } = await open(browser, { server: s });
    ok('opens with no errors, asks only the sync function, as the signed-in inspector, sending nothing', errs.length === 0 && away.length === 0 && calls.length >= 1 && calls.every((c) => c.headers.authorization === 'Bearer test-access-1' && (c.body.push || []).length === 0), errs.concat(away).join(' | '));
    const csp = res.headers()['content-security-policy'] || '';
    ok('served with the signed-in pages\' rule (no live socket)', /connect-src https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co;/.test(csp) && !/wss:/.test(csp) && res.headers()['cache-control'] === 'no-store', csp.slice(0, 120));
    ok('in the phone\'s order: the one clients sign first, then by name (capitals aside); deleted ones and another account\'s never', JSON.stringify(await names(page)) === JSON.stringify(['Standard agreement', 'annual check-up', 'Condo agreement']), JSON.stringify(await names(page)));
    ok('the first says clients sign it, and each when it was edited', JSON.stringify(await lines(page)) === JSON.stringify(['Clients sign this one · Edited Nov 16, 2026', 'Edited Nov 16, 2026', 'Edited Nov 16, 2026']), JSON.stringify(await lines(page)));
    ok('the live line says the page is in step with the phone', (await vis(page, '[data-live]')).join() === 'In step with your phone: a change on either shows on the other within a few minutes.');
    ok('nothing runs off the side of the screen', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await ctx.close();
  });

  await group('the one clients sign is gone', async () => {
    const s = server(); seed(s);
    s.agreement('agr-std', 'Standard agreement', 'The client hires the inspector.', T, { updatedAt: T + 9, deletedAt: T + 9 });
    const { page, ctx } = await open(browser, { server: s });
    ok('the first left by name takes its place, as on the phone', JSON.stringify(await names(page)) === JSON.stringify(['annual check-up', 'Condo agreement']) && (await lines(page))[0].startsWith('Clients sign this one'), JSON.stringify(await names(page)));
    await ctx.close();
  });

  await group('nothing yet', async () => {
    const { page, ctx } = await open(browser, { server: server() });
    ok('with no agreements, it says what to do, and offers the starter and to add one', (await vis(page, '[data-empty] p')).join() === 'No agreements yet. Start from Gablewalk’s draft starter agreement and have your attorney review it, or write your own.' && (await vis(page, '[data-starter-open]')).join() === 'Start from the draft starter agreement' && (await vis(page, '[data-add="agreement"]')).join() === 'Add an agreement');
    await ctx.close();
  });

  // The reinspection agreement's starter: Moises's words (2026-11-27, the seven terms; term 6 his "A, reuse
  // sections": the starter's own "If something seems missed" and "The whole agreement"). Word for word.
  const REINSPECTION_STARTER = "Reinspection agreement\n\nThis agreement is between [Your company] (\"we\", \"us\") and [Client name] (\"you\") for a reinspection at [Property address] on [Inspection date].\n\n1. What a reinspection is. We return to look again at the items below, which were reported in our inspection of [Original inspection date]. A reinspection is not a new home inspection. We look only at the listed items, as they can be seen and reached on the day.\n\n2. Items to look at. We look at these items:\n\n[Items to recheck]\n\nWe report on each one: whether it looks repaired, looks not repaired, or could not be checked, and why. An item added later is looked at only if we both agree to it before the visit.\n\n3. What we don't do. We don't take things apart, test hidden parts, or judge how well a repair was done beyond what can be seen. We can't confirm that work was done by a licensed contractor or with permits. Ask the seller for receipts, permits and warranties.\n\n4. The report is a snapshot. It says what we saw on the day of the reinspection. It is not a warranty or a guarantee that the item won't fail later.\n\n5. Fee. The reinspection fee is [Fee], due before we send the report.\n\n6. If something seems missed, and the whole agreement. You agree to tell us in writing and to let us look again before any repair is made, except in an emergency. This is the whole agreement between you and us. If a part of it can't be enforced, the rest still applies.\n\n7. Who may rely on it. The report is for you. Others, such as your agent or lender, may read it, but we owe them nothing under it.\n\nBy signing, you confirm you have read this agreement and agree to it.\n\n[Client name] · signed [Today's date]\n[Your name], [Your company], license [License number]";
  await group('a reinspection agreement', async () => {
    const s = server();
    const { page, ctx, calls } = await open(browser, { server: s });
    ok('its own place: what it is, the draft to start from, and its own Add', (await vis(page, '[data-group="reinspections"] h2')).join() === 'Reinspection agreements' &&
      (await vis(page, '[data-starter-open-re]')).join() === 'Start from the draft reinspection agreement' && (await vis(page, '[data-add="reinspection"]')).join() === 'Add a reinspection agreement');
    await page.click('[data-starter-open-re]');
    const typed = await page.inputValue(F + ' textarea[name="words"]');
    ok('the starter is Moises\'s words, word for word', typed === REINSPECTION_STARTER, typed.slice(0, 80));
    ok('and no placeholder is left in it', !/placeholder|\bTBD\b|TODO|XXX|term 6:/i.test(typed));
    const paper = () => page.evaluate(() => document.querySelector('[data-paper]').innerText);
    ok('the preview fills its own blanks: the original inspection\'s date and the items, one per line',
      await until(async () => { const t = await paper(); return t.includes('Monday, November 23, 2026') && /- Water heater\s*\n\s*- Roof covering/.test(t); }),
      (await paper()).slice(0, 160));
    ok('named and titled as a reinspection agreement', (await page.inputValue(F + ' input[name="name"]')) === 'Reinspection agreement' && (await vis(page, F + ' h2')).join() === 'New reinspection agreement');
    await page.click(F + ' [data-tab="write"]');
    ok('its own blanks are offered too: the original inspection\'s date and the items to recheck',
      (await vis(page, F + ' [data-blank]')).slice(-2).join('|') === 'Original inspection date|Items to recheck');
    await page.click(F + ' button[type="submit"]');
    await until(async () => (await vis(page, '[data-say]')).join() === 'Saved.');
    const sent = pushed(calls);
    const doc = sent.find((r) => r.kind === 'legal_documents');
    ok('saved as a reinspection agreement, and never the one clients sign for an inspection',
      !!doc && doc.data.kind === 'reinspection' && doc.data.body === REINSPECTION_STARTER && !sent.some((r) => r.kind === 'legal_default'));
    ok('listed under Reinspection agreements; the inspection agreements still have none',
      (await vis(page, '[data-list-re] [data-v="name"]')).join() === 'Reinspection agreement' && (await vis(page, '[data-list] [data-v="name"]')).length === 0);
    await page.click('[data-list-re] [data-edit]');
    ok('opened again, it is a reinspection agreement, with no choosing for clients to sign',
      (await vis(page, F + ' h2')).join() === 'Reinspection agreement' && !(await page.locator(F + ' [data-only="choose"]').isVisible()) && !(await page.locator(F + ' [data-only="signs"]').isVisible()));
    await ctx.close();
  });

  await group('reinspection agreements: their order, and the row an edit sends', async () => {
    const s = server(); seed(s);
    // A row from elsewhere with when it was used (the phone keeps that to itself; a row like this is only a test's).
    s.agreement('re-z', 'Zeta recheck', 'Z.', T - 2000, { kind: 'reinspection', lastUsedAt: T });
    s.agreement('re-a', 'Alpha recheck', 'A.', T - 1000, { kind: 'reinspection' });
    const { page, ctx, calls } = await open(browser, { server: s });
    await until(async () => (await vis(page, '[data-list-re] [data-v="name"]')).length === 2);
    ok('listed by name: when each was used is not the web\'s to know',
      (await vis(page, '[data-list-re] [data-v="name"]')).join() === 'Alpha recheck,Zeta recheck');
    await page.click('[data-list-re] [data-edit] >> nth=1');
    await page.fill(F + ' input[name="name"]', 'Zeta recheck, edited');
    const before = calls.length;
    await page.click(F + ' button[type="submit"]');
    await until(async () => pushed(calls.slice(before)).length > 0);
    const row = pushed(calls.slice(before)).find((r) => r.kind === 'legal_documents');
    ok('an edit sends exactly the fields the server keeps for an agreement, still a reinspection one',
      !!row && Object.keys(row.data).sort().join() === 'body,createdAt,deletedAt,id,kind,ownerAccountId,title,updatedAt' &&
      row.data.kind === 'reinspection' && row.data.title === 'Zeta recheck, edited', row ? Object.keys(row.data).join() : 'none sent');
    await ctx.close();
  });

  await group('a new agreement', async () => {
    const s = server(); seed(s);
    const { page, ctx, calls } = await open(browser, { server: s });
    await page.click('[data-add="agreement"]');
    ok('the form opens empty, as New agreement, with no delete and no choosing', (await vis(page, F + ' h2')).join() === 'New agreement' && !(await page.locator(F + ' [data-delete]').isVisible()) && !(await page.locator(F + ' [data-only="choose"]').isVisible()));
    ok('it says what clients read, offers the blanks the phone fills as buttons, and to have an attorney read it', (await vis(page, F + ' .agr-help')).length === 3 && (await vis(page, F + ' [data-blank]')).join('|') === 'Client name|Property address|Inspection date|Fee|Your name|Your company|License number|Today\'s date|Buyer\'s agent|Listing agent' && (await vis(page, F + ' .agr-help'))[2].includes('attorney'));
    const before = calls.length;
    const problem = async () => (await vis(page, F + ' [data-problem]')).join();
    await page.click(F + ' button[type="submit"]');
    ok('no name: it says so, and sends nothing', await problem() === 'It needs a name.' && pushed(calls.slice(before)).length === 0);
    await page.fill(F + ' input[name="name"]', 'N'.repeat(121));
    await page.click(F + ' button[type="submit"]');
    ok('a name of 121 letters: too long', await problem() === 'A name can be at most 120 characters.');
    await page.fill(F + ' input[name="name"]', '\u{1F3E0}'.repeat(121));
    await page.click(F + ' button[type="submit"]');
    ok('121 emoji are 121 characters, not 242: too long', await problem() === 'A name can be at most 120 characters.');
    await page.fill(F + ' input[name="name"]', '\u{1F3E0}'.repeat(120));
    await page.click(F + ' button[type="submit"]');
    ok('120 emoji fit; then no words: it says so', await problem() === 'It needs its words.');
    await page.fill(F + ' textarea[name="words"]', 'é'.repeat(50001));
    await page.click(F + ' button[type="submit"]');
    ok('50,001 two-byte letters are 100,002 bytes: too long, counted as the server counts', await problem() === 'This agreement is too long to save. An agreement can be up to about 15,000 words.');
    ok('nothing sent for any of those', pushed(calls.slice(before)).length === 0);
    await page.fill(F + ' input[name="name"]', '  Pool agreement\u0085 ');
    await page.fill(F + ' textarea[name="words"]', '\n  The client hires the inspector for the pool.\n\n');
    await page.click(F + ' button[type="submit"]');
    ok('saved: the dialog closes and it says so', await until(async () => (await vis(page, '[data-say]')).join() === 'Saved.') && !(await page.locator('[data-dialog]').isVisible()));
    const sent = pushed(calls.slice(before));
    const row = sent.find((r) => r.kind === 'legal_documents');
    ok('the row as the phone writes one: trimmed as Dart trims (U+0085 too), its own new id, made and changed now, not deleted', !!row && row.data.title === 'Pool agreement' && row.data.body === 'The client hires the inspector for the pool.' && row.data.kind === 'agreement' && row.data.ownerAccountId === ME && /^[0-9a-f-]{36}$/.test(row.id) && row.data.createdAt === row.data.updatedAt && row.updated_at === row.data.updatedAt && row.data.deletedAt === null && row.deleted_at === null, JSON.stringify(row && row.data).slice(0, 200));
    ok('with agreements already there, the one clients sign stays as it was', sent.length === 1);
    ok('it shows in its place by name', JSON.stringify(await names(page)) === JSON.stringify(['Standard agreement', 'annual check-up', 'Condo agreement', 'Pool agreement']), JSON.stringify(await names(page)));
    await ctx.close();
  });

  await group('the first agreement', async () => {
    const s = server();
    const { page, ctx, calls } = await open(browser, { server: s });
    await page.click('[data-add="agreement"]');
    await page.fill(F + ' input[name="name"]', 'My agreement');
    await page.fill(F + ' textarea[name="words"]', 'The words.');
    await page.click(F + ' button[type="submit"]');
    await until(async () => (await vis(page, '[data-say]')).join() === 'Saved.');
    const sent = pushed(calls);
    const doc = sent.find((r) => r.kind === 'legal_documents'), signs = sent.find((r) => r.kind === 'legal_default');
    ok('becomes the one clients sign, in the same request, as on the phone', !!doc && !!signs && signs.id === 'signs' && signs.data.agreementId === doc.id && signs.data.deletedAt === null && calls.filter((c) => (c.body.push || []).length > 0).length === 1);
    ok('and says so', (await lines(page))[0].startsWith('Clients sign this one'));
    await ctx.close();
  });

  await group('changing one', async () => {
    const s = server(); seed(s);
    const ahead = Date.now() + 3 * HOUR;
    s.agreement('agr-condo', 'Condo agreement', 'The client hires the inspector for a condo.', T + 1, { updatedAt: ahead });
    const { page, ctx, calls } = await open(browser, { server: s });
    await card(page, 'Condo agreement').locator('[data-edit]').click();
    ok('the form opens with its name and words, as Agreement, offering to make it the one clients sign', (await vis(page, F + ' h2')).join() === 'Agreement' && await page.inputValue(F + ' input[name="name"]') === 'Condo agreement' && await page.locator(F + ' [data-only="choose"]').isVisible() && !(await page.locator(F + ' [data-only="signs"]').isVisible()));
    await page.fill(F + ' textarea[name="words"]', 'New words for the condo.');
    const before = calls.length;
    await page.click(F + ' button[type="submit"]');
    await until(async () => (await vis(page, '[data-say]')).join() === 'Saved.');
    const sent = pushed(calls.slice(before));
    ok('sends the whole row: same id and when made, a change time just past a phone clock running ahead', sent.length === 1 && sent[0].id === 'agr-condo' && sent[0].data.createdAt === T + 1 && sent[0].data.updatedAt === ahead + 1 && s.value('legal_documents', 'agr-condo').body === 'New words for the condo.', JSON.stringify(sent.map((r) => r.data.updatedAt)));
    await card(page, 'Condo agreement').locator('[data-edit]').click();
    await page.check(F + ' input[name="signs"]');
    const mid = calls.length;
    await page.click(F + ' button[type="submit"]');
    await until(async () => (await vis(page, '[data-say]')).join() === 'Saved.' && !(await page.locator('[data-dialog]').isVisible()));
    const chose = pushed(calls.slice(mid)).find((r) => r.kind === 'legal_default');
    ok('ticked, it becomes the one clients sign: the default row names it, changed after the last', !!chose && chose.data.agreementId === 'agr-condo' && chose.data.updatedAt > T + 3 && s.value('legal_default', 'signs').agreementId === 'agr-condo');
    ok('and moves to the top, saying so', (await names(page))[0] === 'Condo agreement' && (await lines(page))[0].startsWith('Clients sign this one'));
    await card(page, 'Condo agreement').locator('[data-edit]').click();
    ok('the one clients sign says so in its form, with nothing to tick', (await vis(page, F + ' [data-only="signs"]')).join() === 'Clients sign this one.' && !(await page.locator(F + ' [data-only="choose"]').isVisible()));
    await ctx.close();
  });

  await group('deleting one', async () => {
    const s = server(); seed(s);
    const { page, ctx, calls } = await open(browser, { server: s });
    await card(page, 'Standard agreement').locator('[data-edit]').click();
    const before = calls.length;
    await page.click(F + ' [data-delete]');
    ok('the first press only asks again: Yes, delete', (await vis(page, F + ' [data-delete]')).join() === 'Yes, delete' && pushed(calls.slice(before)).length === 0);
    await page.click(F + ' [data-delete]');
    ok('the second deletes: it says so', await until(async () => (await vis(page, '[data-say]')).join() === 'Deleted.'));
    const sent = pushed(calls.slice(before));
    ok('sent as a mark, its words kept, changed when deleted', sent.length === 1 && sent[0].id === 'agr-std' && sent[0].data.deletedAt !== null && sent[0].deleted_at === sent[0].data.deletedAt && sent[0].data.updatedAt === sent[0].data.deletedAt && sent[0].data.body === 'The client hires the inspector.');
    ok('the one clients sign stays named as it was (the phone falls back, and Undo there brings it back)', !sent.some((r) => r.kind === 'legal_default') && s.value('legal_default', 'signs').agreementId === 'agr-std');
    ok('the first left takes its place on the page', JSON.stringify(await names(page)) === JSON.stringify(['annual check-up', 'Condo agreement']) && (await lines(page))[0].startsWith('Clients sign this one'));
    await ctx.close();
  });

  await group('the phone, other accounts and the server\'s word', async () => {
    const s = server(); seed(s);
    const { page, ctx } = await open(browser, { server: s });
    s.agreement('agr-phone', 'Made on the phone', 'Words from the phone.', T + 50);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    ok('a phone change shows on coming back into view', await until(async () => (await names(page)).includes('Made on the phone')));
    s.refuse = (r) => (r.kind === 'legal_documents' ? 'title' : null);
    await card(page, 'Condo agreement').locator('[data-edit]').click();
    await page.fill(F + ' input[name="name"]', 'Condo agreement 2');
    await page.click(F + ' button[type="submit"]');
    ok('a change the server keeps out: the dialog stays, and says Inspyx couldn\'t keep it', await until(async () => (await vis(page, '[data-say]')).join() === 'Gablewalk couldn’t keep that change. Check it and try again.') && await page.locator('[data-dialog]').isVisible());
    ok('and the list still shows what the server holds', (await names(page)).includes('Condo agreement') && !(await names(page)).includes('Condo agreement 2'));
    await ctx.close();
  });

  await group('a Save that landed though the page heard nothing', async () => {
    const s = server(); seed(s);
    let lose = false;
    const { page, ctx, calls } = await open(browser, { server: s, lose: () => lose });
    const radon = () => [...s.held.values()].filter((r) => r.kind === 'legal_documents' && r.data.deletedAt === null && r.data.title.startsWith('Radon'));
    await page.click('[data-add="agreement"]');
    await page.fill(F + ' input[name="name"]', 'Radon agreement');
    await page.fill(F + ' textarea[name="words"]', 'The client hires the inspector for radon.');
    const before = calls.length;
    lose = true;
    await page.click(F + ' button[type="submit"]');
    ok('the first Save lands, but its answer is lost: the page says it couldn\'t be saved, and the dialog stays', await until(async () => (await vis(page, '[data-say]')).join() === 'That couldn’t be saved. Check your connection and try again.') && await page.locator('[data-dialog]').isVisible() && radon().length === 1);
    lose = false;
    await page.fill(F + ' input[name="name"]', 'Radon agreement 2');
    await page.click(F + ' button[type="submit"]');
    ok('Save again: saved, and the dialog closes', await until(async () => (await vis(page, '[data-say]')).join() === 'Saved.') && !(await page.locator('[data-dialog]').isVisible()));
    const sent = pushed(calls.slice(before)).filter((r) => r.kind === 'legal_documents');
    const held = radon();
    ok('still one agreement: the retry changed the row the first Save made (one id, made at the first try, changed later)', held.length === 1 && sent.length === 2 && sent[0].id === sent[1].id && held[0].id === sent[0].id && held[0].data.title === 'Radon agreement 2' && held[0].data.createdAt === sent[0].data.createdAt && held[0].data.updatedAt > held[0].data.createdAt, JSON.stringify(held.map((r) => [r.id, r.data.title, r.data.createdAt, r.data.updatedAt])));
    ok('and the list shows it once', (await names(page)).filter((n) => n.startsWith('Radon')).join() === 'Radon agreement 2', JSON.stringify(await names(page)));
    await page.click('[data-add="agreement"]');
    await page.fill(F + ' input[name="name"]', 'Mold agreement');
    await page.fill(F + ' textarea[name="words"]', 'The client hires the inspector for mold.');
    await page.click(F + ' button[type="submit"]');
    // Read what went up only once the list shows it: read at the click, the push may not have left yet (the
    // check was flaky, ~1 run in 3, 2026-11-23).
    const shown = await until(async () => (await names(page)).includes('Mold agreement'));
    const mold = pushed(calls).filter((r) => r.kind === 'legal_documents' && r.data.title === 'Mold agreement');
    ok('a new agreement opened after it gets an id of its own', shown && mold.length === 1 && mold[0].id !== sent[0].id, JSON.stringify(mold.map((r) => r.id)));
    await ctx.close();
  });

  await group('the server holds a newer copy', async () => {
    const s = server(); seed(s);
    const { page, ctx } = await open(browser, { server: s });
    await card(page, 'Condo agreement').locator('[data-edit]').click();
    // The phone changed it a moment ago, on a clock ahead of this computer's: the server's copy is newer.
    s.agreement('agr-condo', 'Condo agreement (phone)', 'Words from the phone.', T + 1, { updatedAt: Date.now() + 3600000 });
    await page.fill(F + ' input[name="name"]', 'Condo agreement 3');
    await page.click(F + ' button[type="submit"]');
    ok('a change the server didn\'t apply is not "Saved.": it says Inspyx couldn\'t keep it, and the dialog stays', await until(async () => (await vis(page, '[data-say]')).join() === 'Gablewalk couldn’t keep that change. Check it and try again.') && await page.locator('[data-dialog]').isVisible());
    ok('and the list shows the server\'s copy', await until(async () => (await names(page)).includes('Condo agreement (phone)')) && !(await names(page)).includes('Condo agreement 3'), JSON.stringify(await names(page)));
    const phoneAt = s.value('legal_documents', 'agr-condo').updatedAt;
    await page.click(F + ' button[type="submit"]');
    ok('Save again in the same dialog: kept, dated after the newer copy (what is on screen wins)', await until(async () => (await vis(page, '[data-say]')).join() === 'Saved.') && s.value('legal_documents', 'agr-condo').title === 'Condo agreement 3' && s.value('legal_documents', 'agr-condo').updatedAt > phoneAt);
    // Deleting likewise: a newer copy from the phone first refuses it; deleting again goes through.
    s.agreement('agr-annual', 'annual check-up (phone)', 'Once a year, from the phone.', T + 2, { updatedAt: Date.now() + 7200000 });
    await card(page, 'annual check-up').locator('[data-edit]').click();
    await page.click(F + ' [data-delete]');
    await page.click(F + ' [data-delete]');
    ok('a delete the server didn\'t apply: it says Inspyx couldn\'t keep it', await until(async () => (await vis(page, '[data-say]')).join() === 'Gablewalk couldn’t keep that change. Check it and try again.') && s.value('legal_documents', 'agr-annual').deletedAt === null);
    await page.click(F + ' [data-delete]');
    ok('delete again: deleted, after the newer copy', await until(async () => (await vis(page, '[data-say]')).join() === 'Deleted.') && s.value('legal_documents', 'agr-annual').deletedAt !== null);
    await ctx.close();
  });

  await group('can\'t be reached', async () => {
    const s = server(); seed(s);
    let down = false;
    const { page, ctx } = await open(browser, { server: s, down: () => down });
    down = true;
    await card(page, 'Condo agreement').locator('[data-edit]').click();
    await page.fill(F + ' input[name="name"]', '');
    await page.click(F + ' button[type="submit"]');
    await page.fill(F + ' input[name="name"]', 'Condo agreement B');
    await page.click(F + ' button[type="submit"]');
    ok('a save that can\'t go: the dialog stays, and says so', await until(async () => (await vis(page, '[data-say]')).join() === 'That couldn’t be saved. Check your connection and try again.') && await page.locator('[data-dialog]').isVisible());
    ok('and the earlier try\'s problem is gone: only what is true now shows', (await vis(page, F + ' [data-problem]')).length === 0, JSON.stringify(await vis(page, F + ' [data-problem]')));
    await ctx.close();
    const first = await open(browser, { server: s, down: () => true });
    ok('nothing loaded: it says the agreements couldn\'t be read, and keeps trying', (await vis(first.page, '[data-state]')).join().startsWith('Your agreements couldn’t be read.') && (await vis(first.page, '[data-live]')).join() === 'Can\'t reach Gablewalk right now. Trying again.');
    await first.ctx.close();
  });

  await group('on a phone', async () => {
    const s = server(); seed(s);
    const { page, ctx } = await open(browser, { server: s, w: PHONE });
    ok('the list fits', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.click('[data-add="agreement"]');
    const box = await page.locator('[data-dialog]').boundingBox();
    ok('the dialog fits the screen, centred with a margin each side and above', !!box && box.x >= 8 && Math.abs(box.x - (PHONE - box.x - box.width)) <= 1 && box.y >= 8, JSON.stringify(box));
    ok('the words box leaves the buttons in reach: the dialog scrolls when it must', await page.evaluate(() => { const d = document.querySelector('[data-dialog]'); return getComputedStyle(d).overflowY === 'auto' && d.querySelector('textarea').getBoundingClientRect().height <= innerHeight * 0.4; }));
    await page.fill(F + ' input[name="name"]', 'From a phone');
    await page.fill(F + ' textarea[name="words"]', 'Words typed on a phone.');
    await page.click(F + ' button[type="submit"]');
    ok('and an agreement saves from a phone-sized screen', await until(async () => (await vis(page, '[data-say]')).join() === 'Saved.'));
    await ctx.close();
    const wide = await open(browser, { server: s });
    await wide.page.click('[data-add="agreement"]');
    const b = await wide.page.locator('[data-dialog]').boundingBox();
    ok('on a desk too: the dialog is centred, never in a corner', !!b && b.x > 100 && Math.abs(b.x - (WIDE - b.x - b.width)) <= 1 && b.y >= 8, JSON.stringify(b));
    await wide.ctx.close();
  });

  await group('the starter, the blanks and the preview (job 7, W14)', async () => {
    const s = server();
    s.put(s.row('inspector_profile', { id: 'profile', ownerAccountId: ME, inspectorName: 'Pat Rivera', licenseNumber: '', companyName: 'Rivera Inspections', updatedAt: T, deletedAt: null }));
    const { page, ctx, calls } = await open(browser, { server: s });
    if (SHOTS) await page.screenshot({ path: SHOTS + '/52-agreements-empty.png' });
    await page.click('[data-starter-open]');
    ok('the starter opens in a new agreement, named, shown as the client reads it', (await page.inputValue(F + ' input[name="name"]')) === 'Home inspection agreement' && (await page.inputValue(F + ' textarea[name="words"]')).startsWith('Home Inspection Agreement') && await page.isVisible(F + ' [data-paper]'));
    const fills = await page.$$eval(F + ' [data-paper] mark', (ms) => ms.map((m) => m.getAttribute('data-fill') + ':' + m.textContent));
    ok('his own blanks from his profile, the client\'s as a sample, and a missing one marked', fills.includes('yours:Rivera Inspections') && fills.includes('yours:Pat Rivera') && fills.includes('missing:your license number') && fills.includes('sample:Jordan Smith') && fills.includes('sample:$425.00') && fills.includes('sample:12 Palm Way, Tampa, FL 33609'), JSON.stringify(fills));
    if (SHOTS) await page.screenshot({ path: SHOTS + '/53-agreements-preview.png' });
    ok('no blank is left as brackets, and it ends with the client\'s signature line', !(await page.textContent(F + ' [data-paper]')).includes('[') && (await vis(page, F + ' .agr-sign')).join() === 'Signed by Jordan Smith');
    await page.click(F + ' [data-tab="write"]');
    await page.fill(F + ' textarea[name="words"]', 'Fee: . Thanks.');
    await page.$eval(F + ' textarea[name="words"]', (t) => t.setSelectionRange(5, 5));
    await page.click(F + ' [data-blank="[Fee]"]');
    if (SHOTS) { await page.click(F + ' [data-tab="write"]'); await page.screenshot({ path: SHOTS + '/54-agreements-blanks.png' }); }
    ok('a blank tapped goes where he is typing', (await page.inputValue(F + ' textarea[name="words"]')) === 'Fee: [Fee]. Thanks.');
    await page.click(F + ' [data-tab="preview"]');
    ok('the preview follows what he wrote', (await page.textContent(F + ' [data-paper] p')) === 'Fee: $425.00. Thanks.');
    // The tabs are a tab list a screen reader can follow (the rehearsal, round 2): each names its panel, the chosen one
    // is the one Tab reaches, and the arrow keys move between them.
    const wiring = await page.$$eval(F + ' [role="tab"]', (ts) => ts.map((t) => { const p = document.getElementById(t.getAttribute('aria-controls'));
      return [t.getAttribute('aria-selected'), t.tabIndex, !!p && p.getAttribute('role') === 'tabpanel' && p.getAttribute('aria-labelledby') === t.id, !!p && !p.hidden]; }));
    ok('the tabs: each names its panel; the chosen one shows and is the one Tab reaches', JSON.stringify(wiring) === JSON.stringify([['false', -1, true, false], ['true', 0, true, true]]), JSON.stringify(wiring));
    await page.focus(F + ' [data-tab="preview"]');
    await page.keyboard.press('ArrowLeft');
    const moved = await page.evaluate(() => [document.activeElement.getAttribute('data-tab'), document.activeElement.getAttribute('aria-selected')]);
    ok('ArrowLeft moves to Write, and chooses it', JSON.stringify(moved) === '["write","true"]' && await page.isVisible(F + ' textarea[name="words"]'), JSON.stringify(moved));
    await page.keyboard.press('ArrowRight');
    ok('ArrowRight back to the preview', await page.evaluate(() => document.activeElement.getAttribute('data-tab')) === 'preview' && await page.isVisible(F + ' [data-paper]'));
    page.once('dialog', (d) => d.accept());
    await page.click(F + ' [data-starter]');
    ok('the starter over words he typed: asked first, then put in', (await page.inputValue(F + ' textarea[name="words"]')).startsWith('Home Inspection Agreement'));
    const before = calls.length;
    await page.click(F + ' button[type="submit"]');
    ok('saved as his own agreement, the first: clients sign it', await until(async () => (await names(page)).includes('Home inspection agreement')));
    const sent = pushed(calls.slice(before));
    const doc = sent.find((r) => r.kind === 'legal_documents');
    ok('the row is the starter\'s words, blanks and all, and it is the one clients sign', !!doc && doc.data.body.includes('[Client name]') && doc.data.body.endsWith('If a part of it can\'t be enforced, the rest still applies.') && !doc.data.body.includes('[Today\'s date]') && sent.some((r) => r.kind === 'legal_default' && r.data.agreementId === doc.id));
    ok('the profile was only read: nothing of it sent', !sent.some((r) => r.kind === 'inspector_profile'));
    await ctx.close();
  });

  await group('another app\'s blanks, pasted in (switch, 2026-11-27)', async () => {
    const s = server(); seed(s);
    const { page, ctx, calls, errs } = await open(browser, { server: s });
    const W = F + ' textarea[name="words"]';
    // A paste as the browser makes one: the copied words ride on the event, and only the page can put them in.
    const paste = (text) => page.$eval(W, (t, v) => {
      const dt = new DataTransfer(); dt.setData('text/plain', v);
      t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    }, text);
    await page.click('[data-add="agreement"]');
    await page.fill(F + ' input[name="name"]', 'From ISN');
    await page.fill(W, 'Intro. ');
    await page.$eval(W, (t) => t.setSelectionRange(7, 7));
    ok('nothing about blanks before anything is brought in', (await vis(page, F + ' [data-brought]')).length === 0 && (await vis(page, F + ' [data-unknown]')).length === 0);
    await paste('%clientdisplayname% hires us for %inspectionaddress%. Initial %clientinitial1% and %clientinitial2%. Agent %agentname%. Signed: %clientsignature%');
    const words = await page.inputValue(W);
    ok('the paste goes in with its blanks written Inspyx\'s way, where he was typing; initial spots are boxes, the signature spot is out, its "Signed:" too',
      words === 'Intro. [Client name] hires us for [Property address]. Initial [Initials] and [Initials]. Agent {{agentname}}. ', JSON.stringify(words));
    ok('the dialog says what was done, the signature spot apart',
      (await vis(page, F + ' [data-brought]')).join() === "4 blanks filled in automatically · 1 we didn't recognize: {{agentname}}. The client's signature spot was taken out: they sign at the end, as always.",
      (await vis(page, F + ' [data-brought]')).join());
    ok('one line about it: the line under the words steps aside while the one above names it', (await vis(page, F + ' [data-unknown]')).length === 0);
    if (SHOTS) await page.screenshot({ path: SHOTS + '/56-agreements-brought-write.png' });
    await page.click(F + ' [data-tab="preview"]');
    const marks = await page.$$eval(F + ' [data-paper] mark', (ms) => ms.map((m) => m.getAttribute('data-fill') + ':' + m.textContent));
    ok('in the preview it is marked as one Inspyx can\'t fill; the others are filled', marks.includes('unknown:{{agentname}}') && marks.includes('sample:Jordan Smith'), JSON.stringify(marks));
    ok('each spot to initial is a box in the preview', (await page.$$eval(F + ' [data-paper] mark.agr-initials', (ms) => ms.map((m) => m.textContent))).join() === 'Initials,Initials');
    if (SHOTS) await page.screenshot({ path: SHOTS + '/57-agreements-brought-preview.png' });
    await page.click(F + ' [data-tab="write"]');
    await page.fill(W, (await page.inputValue(W)).replace('{{agentname}}', 'Sam'));
    const was0 = await page.inputValue(W);
    ok('once he puts his own words in its place, the line names it no more',
      (await vis(page, F + ' [data-brought]')).join() === "4 blanks filled in automatically. The client's signature spot was taken out: they sign at the end, as always." && (await vis(page, F + ' [data-unknown]')).length === 0,
      (await vis(page, F + ' [data-brought]')).join());
    await page.fill(W, 'Agents: [Buyer\'s agent] and [Listing agent]. {{ ESCROW_OFFICER }}');
    await page.click(F + ' [data-tab="preview"]');
    const agents = await page.$$eval(F + ' [data-paper] mark', (ms) => ms.map((m) => m.getAttribute('data-fill') + ':' + m.textContent));
    ok('the agents fill in the preview (a sample one each)', agents.includes('sample:Alicia Gomez') && agents.includes('sample:Robert Chen'), JSON.stringify(agents));
    // The preview shows what the client signs: every blank the phone and the signing page fill, however it is written.
    await page.click(F + ' [data-tab="write"]');
    await page.fill(W, '🏠 {{CLIENT_FIRST_NAME}}, {{ client_phone }}; {{LISTING_AGENT_EMAIL}} / {{BUYERS_AGENT_LAST_NAME}}; {{FEES}} {{ NOPE }} [my note]');
    await page.click(F + ' [data-tab="preview"]');
    const named = await page.$$eval(F + ' [data-paper] mark', (ms) => ms.map((m) => m.getAttribute('data-fill') + ':' + m.textContent));
    ok('known {{names}} fill as the phone fills them; one Inspyx can\'t fill is marked; his own [words] stay',
      JSON.stringify(named) === JSON.stringify(['sample:Jordan', 'sample:(813) 555-0142', 'sample:robert.chen@example.com', 'sample:Gomez', 'sample:Home inspection: $425.00', 'unknown:{{ NOPE }}'])
      && (await page.textContent(F + ' [data-paper] p')).includes('[my note]'), JSON.stringify(named));
    await page.click(F + ' [data-tab="write"]');
    await page.fill(W, was0);
    // Words already written Inspyx's way: the browser's own paste, untouched (nothing put in by the page).
    await page.$eval(W, (t) => t.setSelectionRange(t.value.length, t.value.length));
    const was = await page.inputValue(W);
    await paste(' [Fee] {{INSPECTION_COMPANY}}');
    ok('words already written Inspyx\'s way are left to the browser\'s own paste', (await page.inputValue(W)) === was);
    const before = calls.length;
    await page.click(F + ' button[type="submit"]');
    ok('saved with the blanks as written in', await until(async () => pushed(calls.slice(before)).some((r) => r.kind === 'legal_documents' && r.data.body.includes('[Initials] and [Initials]') && !r.data.body.includes('%'))));
    await page.click('[data-add="agreement"]');
    ok('a new agreement starts with nothing said about blanks', (await vis(page, F + ' [data-brought]')).length === 0);
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('the how-to', async () => {
    const s = server(); seed(s);
    const { page, ctx } = await open(browser, { server: s });
    ok('a how-to at the top, three steps', (await vis(page, '.agr-how-step')).join(' | ') === 'Start from our draft starter agreement, or write your own | Tap a blank where the words change with each inspection | Preview what your client reads and signs');
    ok('it moves', await page.evaluate(() => document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest('.agr-how')).length >= 8));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    ok('with motion turned down, it stands still on the result', await page.evaluate(() => getComputedStyle(document.querySelector('.agr-how-c')).opacity === '1' && getComputedStyle(document.querySelector('.agr-how-finger')).display === 'none'));
    if (SHOTS) await page.screenshot({ path: SHOTS + '/55-agreements-howto.png' });
    await ctx.close();
  });

  await group('inspector read-only, owner positive control (#160)', async () => {
    const asMember = (role) => JSON.stringify({
      access: 'test-access-1', renew: 'test-renew-1', ends: Date.now() + HOUR,
      id: role === 'inspector' ? '22222222-2222-4222-8222-222222222222' : ME,
      org: ME, email: role + '@example.com',
      member: { role, money: true, members: 2, at: Date.now() },
    });
    const s = server(); seed(s);
    const insp = await open(browser, { server: s, store: asMember('inspector') });
    const listState = await insp.page.evaluate(() => ({
      notice: !document.querySelector('[data-role-ro]').hidden ? document.querySelector('[data-role-ro]').textContent.trim() : '',
      adds: [...document.querySelectorAll('[data-add], [data-starter-open], [data-starter-open-re]')].filter((b) => !b.hidden && b.getClientRects().length > 0).length,
      labels: [...document.querySelectorAll('[data-list] [data-edit]')].map((b) => b.innerText.trim()),
    }));
    await card(insp.page, 'Standard agreement').locator('[data-edit]').click();
    const dlg = await insp.page.evaluate(() => ({
      open: document.querySelector('[data-dialog]').open,
      previewShown: !document.querySelector('[data-pane="preview"]').hidden,
      nameDisabled: document.querySelector('[data-form] input[name="name"]').disabled,
      wordsDisabled: document.querySelector('[data-form] textarea[name="words"]').disabled,
      saveHidden: document.querySelector('[data-form] button[type="submit"]').hidden,
      delHidden: document.querySelector('[data-form] [data-delete]').hidden,
      blanksHidden: document.querySelector('[data-form] [data-blanks]').hidden,
    }));
    await insp.page.evaluate(() => document.querySelector('[data-form]').dispatchEvent(new Event('submit', { cancelable: true })));
    await insp.page.waitForTimeout(200);
    ok('inspector: sees notice, no Add/Save/Delete, View opens read-only preview with disabled fields and zero pushes',
      listState.notice === 'Only the owner or office can change company settings.' && listState.adds === 0 && listState.labels.every((l) => l === 'View') &&
      dlg.open && dlg.previewShown && dlg.nameDisabled && dlg.wordsDisabled && dlg.saveHidden && dlg.delHidden && dlg.blanksHidden &&
      pushed(insp.calls).length === 0 && insp.errs.length === 0,
      JSON.stringify([listState, dlg, insp.errs]));
    await insp.ctx.close();

    const own = await open(browser, { server: s, store: asMember('owner') });
    ok('owner positive control: no notice and Add button visible', !(await own.page.isVisible('[data-role-ro]')) && await own.page.isVisible('[data-add="agreement"]'));
    await card(own.page, 'Condo agreement').locator('[data-edit]').click();
    await own.page.fill(F + ' input[name="name"]', 'Condo agreement v2');
    await own.page.click(F + ' button[type="submit"]');
    ok('owner positive control: edit saves and pushes', await until(async () => pushed(own.calls).some((r) => r.kind === 'legal_documents' && r.id === 'agr-condo' && r.data.title === 'Condo agreement v2')) && own.errs.length === 0, own.errs.join(' | '));
    await own.ctx.close();
  });

  await group('the page says no words', async () => {
    const fs = require('fs'), pathm = require('path');
    const code = fs.readFileSync(pathm.join(__dirname, '..', 'coming-soon', 'assets', 'agreements.js'), 'utf8');
    // Each string literal on its own (never two read as one); one holding three or more plain words is a sentence.
    const bare = code.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"])\/\/.*$/gm, '$1');
    const literals = bare.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) || [];
    const sentences = literals.map((l) => l.slice(1, -1)).filter((t) => /^[A-Za-z]/.test(t) && t.split(' ').filter((w) => /^[A-Za-z’']+[.,!?:;]?$/.test(w)).length >= 3);
    ok('the script says no words: every sentence is in the page', sentences.length === 0, sentences.slice(0, 3).join(' | '));
    ok('and that check sees a sentence of any length, numbers and all', ["x('Nothing was saved here.')", "v('A name can be at most 120 characters.')", 'w(`It needs a name.`)'].every((t) => (t.match(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g) || []).some((l) => l.slice(1, -1).split(' ').filter((w) => /^[A-Za-z’']+[.,!?:;]?$/.test(w)).length >= 3)));
  });

  await browser.close();
  console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})();

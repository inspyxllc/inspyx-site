// Self-checks for teams on the dashboard (2026-11-29): what each role and money setting reaches (assets/role.js),
// and the Team page (team.html, assets/team.js) in Moises's approved words. NO REAL SIGN-IN IS EVER MADE OR CHANGED
// HERE: the sign-in is a made-up one, every call to the server is answered by this test, and any other request that
// tries to leave the site is stopped and counted as a failure.
// usage: node tools/serve.js &   then   node tools/check_team.js   (BROWSER=webkit for Safari's engine; SHOTS=<dir>)
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const url = (process.env.URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const HOME = new URL(url).origin;
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const SHOTS = process.env.SHOTS || '';
const ME = '11111111-1111-4111-8111-111111111111';
const JORDAN = '22222222-2222-4222-8222-222222222222';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };

const signin = (member, org, at) => JSON.stringify(Object.assign(
  { access: 'test-access-1', renew: 'test-renew-1', ends: Date.now() + 3600e3, id: ME, email: 'pat@example.com' },
  org ? { org } : {},
  member ? { member: Object.assign({ at: at === undefined ? Date.now() : at }, member) } : {}));

const TEAM = {
  company: { name: 'Rivera Inspections', time_zone: 'America/Chicago', state: 'TX' },
  members: [
    { account_id: ME, email: 'pat@example.com', role: 'owner', can_see_money: true },
    { account_id: JORDAN, email: 'jordan@example.com', role: 'inspector', can_see_money: false },
  ],
  invites: [{ id: '33333333-3333-4333-8333-333333333333', email: 'sam@example.com', role: 'office', can_see_money: true,
    created_at: '2026-11-29T12:00:00Z', expires_at: '2026-12-06T12:00:00Z' }],
};

async function open(browser, kept, path, answers) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US', timezoneId: 'America/Chicago' });
  await ctx.addInitScript((v) => { try { localStorage.setItem('inspyx.signin', v); } catch (e) { /* none */ } }, kept);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errs = [], away = [], asks = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route((u) => !u.href.startsWith(HOME), async (route) => {
    const req = route.request(), u = req.url();
    const cors = { 'access-control-allow-origin': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST' } });
    const fn = u.startsWith(SERVER + '/functions/v1/') ? u.slice((SERVER + '/functions/v1/').length) : null;
    if (fn && answers && answers[fn]) {
      const body = JSON.parse(req.postData() || '{}');
      asks.push({ fn, body });
      const [status, json] = await answers[fn](body);
      return route.fulfill({ status, contentType: 'application/json', headers: cors, body: JSON.stringify(json) });
    }
    if (u === SERVER + '/auth/v1/user') return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ id: ME, email: 'pat@example.com' }) });
    // Everything else the dashboard's pages ask for is answered empty: this check is about what they show.
    if (u.startsWith(SERVER + '/functions/v1/') || u.startsWith(SERVER + '/rest/v1/')) return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: '{}' });
    away.push(u); return route.abort();
  });
  await page.goto(url + path, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  return { ctx, page, errs, away, asks };
}
const shownLinks = (page, href) => page.$$eval('a[href="' + href + '"]', (as) => as.filter((a) => a.getClientRects().length > 0).length);
const at = (page) => new URL(page.url()).pathname.replace(/\.html$/, '');

(async () => {
  const browser = await engine.launch();
  console.log('browser: ' + engine.name() + ' ' + browser.version());

  await group('solo stays exactly as simple', async () => {
    // A sign-in kept before teams, and a one-person company's owner: every link, no Team in the menu.
    for (const [label, kept] of [['kept before teams', signin(null, null)], ['one-person company', signin({ role: 'owner', money: true, members: 1 }, ME)]]) {
      const { page, ctx, errs, away, asks } = await open(browser, kept, 'today');
      ok(label + ': Prices, Payments and Inspections are in the menu', (await shownLinks(page, '/prices')) > 0 && (await shownLinks(page, '/payments')) > 0 && (await shownLinks(page, '/inspections')) > 0);
      ok(label + ': no Team in the menu', (await page.$$('nav.dash a[href="/team"]')).length === 0);
      ok(label + ': asks the server nothing for it, with no errors', asks.length === 0 && errs.length === 0 && away.length === 0, errs.concat(away).join(' | '));
      await ctx.close();
    }
  });

  await group('the owner of a company with a team', async () => {
    const { page, ctx } = await open(browser, signin({ role: 'owner', money: true, members: 3 }, ME), 'today');
    const team = await page.$$eval('nav.dash ul.dash-items a', (as) => as.map((a) => a.getAttribute('href')));
    ok('Team is in the menu, just before Account', team.indexOf('/team') >= 0 && team.indexOf('/team') === team.indexOf('/account') - 1, team.join(' '));
    ok('the Team link says Team', (await page.$eval('nav.dash ul.dash-items a[href="/team"] .dash-l', (e) => e.textContent)) === 'Team');
    await ctx.close();
  });

  await group('every page the role guard keeps from someone loads the guard', async () => {
    const fs = require('fs');
    const role = fs.readFileSync('coming-soon/assets/role.js', 'utf8');
    const paths = [...role.matchAll(/var NOT_[A-Z_]+ = \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'\/([a-z-]+)'/g)].map((x) => x[1]));
    const missing = paths.filter((p) => !/<script src="\/assets\/role\.js"/.test(fs.readFileSync('coming-soon/' + p + '.html', 'utf8')));
    ok('each of ' + paths.length + ' guarded pages loads role.js', paths.length > 0 && missing.length === 0, missing.join(' '));
  });

  await group('an inspector who doesn\'t see money', async () => {
    const kept = signin({ role: 'inspector', money: false, members: 3 }, '44444444-4444-4444-8444-444444444444');
    const { page, ctx } = await open(browser, kept, 'today');
    ok('no Prices, Payments, Your numbers or plan anywhere on the page', (await shownLinks(page, '/prices')) === 0 && (await shownLinks(page, '/payments')) === 0 && (await shownLinks(page, '/numbers')) === 0 && (await shownLinks(page, '/plan')) === 0);
    ok('Inspections stays', (await shownLinks(page, '/inspections')) > 0);
    ok('no Team', (await page.$$('nav.dash a[href="/team"]')).length === 0);
    await ctx.close();
    for (const p of ['prices', 'payments', 'numbers', 'plan', 'team']) {
      const o = await open(browser, kept, p);
      await o.page.waitForURL(/\/today$/, { timeout: 4000 }).catch(() => {});
      ok('/' + p + ' sends them to What needs you', at(o.page) === '/today', at(o.page));
      await o.ctx.close();
    }
  });

  await group('office staff', async () => {
    const kept = signin({ role: 'office', money: true, members: 3 }, '44444444-4444-4444-8444-444444444444');
    const { page, ctx } = await open(browser, kept, 'today');
    ok('no Inspections, New or Reports', (await shownLinks(page, '/inspections')) === 0 && (await shownLinks(page, '/reports')) === 0);
    ok('Prices and Booking stay (they see money, and handle bookings)', (await shownLinks(page, '/prices')) > 0 && (await shownLinks(page, '/booking')) > 0);
    await ctx.close();
    const o = await open(browser, kept, 'inspections');
    await o.page.waitForURL(/\/today$/, { timeout: 4000 }).catch(() => {});
    ok('/inspections sends them to What needs you', at(o.page) === '/today', at(o.page));
    await o.ctx.close();
  });

  await group('read again when old', async () => {
    // Kept as the owner alone, twenty minutes ago; the server now says the company has three people.
    const old = signin({ role: 'owner', money: true, members: 1 }, ME, Date.now() - 20 * 60e3);
    const { page, ctx, asks } = await open(browser, old, 'today', { org: () => [200, { org: ME, role: 'owner', can_see_money: true, members: 3 }] });
    await page.waitForSelector('nav.dash a[href="/team"]', { timeout: 4000 }).catch(() => {});
    ok('asks the org function once, and shows Team', asks.filter((a) => a.fn === 'org').length === 1 && (await page.$$('nav.dash a[href="/team"]')).length > 0, String(asks.length));
    const kept = JSON.parse(await page.evaluate(() => localStorage.getItem('inspyx.signin')));
    ok('keeps what it read with the sign-in, and the sign-in itself unchanged', kept.member.members === 3 && kept.access === 'test-access-1' && kept.org === ME);
    await ctx.close();
    const fresh = await open(browser, signin({ role: 'owner', money: true, members: 1 }, ME), 'today', { org: () => [200, {}] });
    ok('a membership read minutes ago is not asked for again', fresh.asks.length === 0);
    await fresh.ctx.close();
  });

  await group('the Team page', async () => {
    let list = JSON.parse(JSON.stringify(TEAM));
    const team = (b) => {
      if (b.action === 'list') return [200, list];
      if (b.action === 'set') return [200, { state: 'done' }];
      if (b.action === 'remove') return [200, { state: 'removed' }];
      if (b.action === 'cancel') return [200, { cancelled: true }];
      if (b.action === 'invite') return [200, { state: 'invited', id: 'x', url: 'https://inspyx.com/join#k', email: 'sent' }];
      return [400, { error: 'action' }];
    };
    const { page, ctx, asks, errs, away } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', { team });
    await page.waitForSelector('[data-team-page]:not([hidden])');
    const rows = await page.$$eval('[data-members] .team-row', (rs) => rs.map((r) => r.querySelector('[data-email]').textContent + ' ' + r.querySelector('[data-role-word]').textContent));
    ok('each person with their role, in the approved words', JSON.stringify(rows) === JSON.stringify(['pat@example.com Owner', 'jordan@example.com Inspector']), rows.join(' | '));
    ok('their changes, in the approved words', JSON.stringify(await page.$$eval('[data-members] .team-row:nth-child(2) .team-acts', (as) => as.map((a) => a.innerText.replace(/\s+/g, ' ').trim()))).includes('Can see money') &&
      (await page.isVisible('[data-members] .team-row:nth-child(2) [data-remove]')) && (await page.$eval('[data-members] .team-row:nth-child(2) [data-remove]', (b) => b.textContent)) === 'Remove');
    ok('the owner\'s own row has no changes', (await page.$$('[data-members] .team-row:first-child [data-changes]')).length === 0);
    ok('Can see money, off for Jordan', (await page.$eval('[data-members] .team-row:nth-child(2) [data-money]', (e) => e.checked)) === false);
    const inv = await page.$eval('[data-invites] .team-row', (r) => [r.querySelector('[data-email]').textContent, r.querySelector('.team-role').textContent.replace(/\s+/g, ' ').trim(),
      r.querySelector('[data-resend]').textContent, r.querySelector('[data-cancel]').textContent]);
    ok('the open invitation: "Office · Invited · expires Dec 6", with Resend and Cancel invite', JSON.stringify(inv) === JSON.stringify(['sam@example.com', 'Office · Invited · expires Dec 6', 'Resend', 'Cancel invite']), inv.join(' | '));

    await page.click('[data-members] .team-row:nth-child(2) [data-money]');
    await page.waitForTimeout(200);
    ok('money on: one change, for Jordan', JSON.stringify(asks.filter((a) => a.body.action === 'set').map((a) => a.body)) === JSON.stringify([{ action: 'set', account_id: JORDAN, can_see_money: true }]));
    await page.selectOption('[data-members] .team-row:nth-child(2) [data-role-pick]', 'office');
    await page.waitForTimeout(200);
    ok('Change role: Office', asks.filter((a) => a.body.action === 'set').pop().body.role === 'office');

    asks.length = 0;
    await page.click('[data-members] .team-row:nth-child(2) [data-remove]');
    const q = await page.$eval('[data-remove-q]', (e) => e.textContent);
    const body = await page.$eval('[data-remove-body]', (e) => e.textContent);
    ok('Remove asks first, in the approved words', q === 'Remove jordan@example.com from Rivera Inspections?' &&
      body === 'jordan@example.com won’t be able to sign in to your company’s work any more. Their inspections, reports and photos stay with Rivera Inspections, and you can give their upcoming jobs to someone else.', q + ' / ' + body);
    await page.click('[data-remove-sheet] button[value="no"]');
    await page.waitForTimeout(150);
    ok('Cancel removes no one', asks.filter((a) => a.body.action === 'remove').length === 0);
    await page.click('[data-members] .team-row:nth-child(2) [data-remove]');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    ok('Escape removes no one either', asks.filter((a) => a.body.action === 'remove').length === 0);
    await page.click('[data-members] .team-row:nth-child(2) [data-remove]');
    await page.click('[data-remove-yes]');
    await page.waitForTimeout(200);
    ok('Remove jordan@example.com removes them', JSON.stringify(asks.filter((a) => a.body.action === 'remove').map((a) => a.body)) === JSON.stringify([{ action: 'remove', account_id: JORDAN }]));

    asks.length = 0;
    await page.click('[data-invites] [data-resend]');
    await page.waitForTimeout(200);
    ok('Resend sends the same invitation again and cancels nothing',
      JSON.stringify(asks.filter((a) => a.body.action !== 'list').map((a) => a.body)) === JSON.stringify([{ action: 'invite', email: 'sam@example.com', role: 'office', can_see_money: true }]));
    await page.click('[data-invites] [data-cancel]');
    await page.waitForTimeout(200);
    ok('Cancel invite cancels it', asks.filter((a) => a.body.action === 'cancel').length === 1);

    asks.length = 0;
    await page.click('[data-invite-form] button[type="submit"]');
    ok('an invitation needs an address', (await page.isVisible('[data-isay="email"]')) && asks.filter((a) => a.body.action === 'invite').length === 0);
    await page.fill('[data-invite-form] input[name="email"]', 'lee@example.com');
    await page.check('[data-invite-form] input[value="office"]');
    await page.check('[data-invite-form] input[name="money"]');
    await page.click('[data-invite-form] button[type="submit"]');
    await page.waitForTimeout(250);
    ok('Send invitation: as office, seeing money; the page says it was sent',
      JSON.stringify(asks.filter((a) => a.body.action === 'invite').map((a) => a.body)) === JSON.stringify([{ action: 'invite', email: 'lee@example.com', role: 'office', can_see_money: true }]) &&
      (await page.isVisible('[data-say="sent"]')));
    ok('opens and works with no errors and asks nobody else', errs.length === 0 && away.length === 0, errs.concat(away).join(' | '));
    if (SHOTS) await page.screenshot({ path: SHOTS + '/60-team-wide.png', fullPage: true });
    await ctx.close();
  });

  // ---- inspector seats (billing's seat_quote and seat_add) ----
  const quote = (interval, today) => ({ charge_cents: today, credit_cents: 0, today_cents: today, interval, proration_date: 1797271380,
    from: '2026-12-14T18:03:00Z', to: interval === 'year' ? '2027-07-01T15:00:00Z' : '2027-01-01T16:00:00Z' });
  const status = (plan, seats) => ({ has_plan: true, plan_interval: plan, plan_amount: plan === 'year' ? 59300 : 5495,
    offer: { monthly_cents: 5495, yearly_cents: 59300, trial_days: 0 }, seats: seats || [] });
  /** The team function, answering "seat" to the first inspector invitation, then "invited"; billing, as given. */
  function seatWorld(plan, adds) {
    let invites = 0;
    return {
      team: (b) => b.action === 'list' ? [200, TEAM] : b.action === 'invite'
        ? (b.role === 'inspector' && invites++ === 0 ? [409, { state: 'seat' }] : [200, { state: 'invited', id: 'x', url: 'https://inspyx.com/join#k', email: 'sent' }])
        : [200, { state: 'done' }],
      billing: (b) => b.action === 'status' ? [200, status(plan)]
        : b.action === 'seat_quote' ? [200, quote(b.interval, b.interval === 'year' ? 40711 : 3172)]
        : adds.length > 1 ? adds.shift() : adds[0],
    };
  }
  const inviteInspector = async (page, email) => {
    await page.fill('[data-invite-form] input[name="email"]', email);
    await page.check('[data-invite-form] input[value="inspector"]');
    await page.click('[data-invite-form] button[type="submit"]');
    await page.waitForSelector('[data-seat-sheet][open]', { timeout: 4000 });
    await page.waitForSelector('[data-seat-add]:not([disabled])', { timeout: 4000 });
  };
  const text = (page, sel) => page.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim());
  const seen = (page, sel) => page.$$eval(sel, (es) => es.filter((e) => !e.closest('[hidden]') && e.getClientRects().length > 0).map((e) => e.textContent.replace(/\s+/g, ' ').trim()));

  await group('adding an inspector seat, monthly plan', async () => {
    const world = seatWorld('month', [[200, { added: true, interval: 'month', today_cents: 3172 }]]);
    const { page, ctx, errs, away, asks } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
    await page.waitForSelector('[data-members] .team-row');
    await inviteInspector(page, 'lee@example.com');
    ok('the approved words, with today\'s amount from billing',
      (await text(page, '[data-seat-title]')) === 'Add an inspector seat' &&
      (await text(page, '[data-seat-who]')) === 'lee@example.com will be your third inspector.' &&
      JSON.stringify(await seen(page, '[data-seat-one] li')) === JSON.stringify([
        'Inspector seat: $54.95 a month', 'For the rest of this month (Dec 14 to Jan 1): $31.72 today', 'Then $54.95 a month, on your usual billing date.']) &&
      JSON.stringify(await seen(page, '[data-seat-one] p')) === JSON.stringify([
        'Office staff are always free.',
        'If you cancel the invite or it expires after 7 days, this seat stays open until your next billing date for someone else and won’t renew if unused.',
      ]) &&
      (await text(page, '[data-seat-add]')) === 'Add the seat and invite lee@example.com',
      JSON.stringify(await seen(page, '[data-seat-sheet] li, [data-seat-sheet] h2, [data-seat-sheet] p')));
    ok('nothing is added before the press', asks.filter((a) => a.body.action === 'seat_add').length === 0);
    await page.click('[data-seat-add]');
    await page.waitForSelector('[data-say="sent"]:not([hidden])', { timeout: 4000 });
    ok('Add charges exactly the amount shown, then the invitation goes',
      JSON.stringify(asks.filter((a) => a.body.action === 'seat_add').map((a) => { const { confirm, ...rest } = a.body; return rest; })) ===
        JSON.stringify([{ action: 'seat_add', interval: 'month', expect_cents: 3172, proration_date: 1797271380 }]) &&
      asks.filter((a) => a.body.action === 'seat_add').every((a) => /^[A-Za-z0-9_-]{16,64}$/.test(a.body.confirm)) &&
      asks.filter((a) => a.body.action === 'invite').length === 2 && !(await page.isVisible('[data-seat-sheet]')));
    ok('no errors, nobody else asked', errs.length === 0 && away.length === 0, errs.concat(away).join(' | '));
    if (SHOTS) await page.screenshot({ path: SHOTS + '/61-team-seat-monthly.png' });
    await ctx.close();
  });

  await group('adding an inspector seat, yearly plan: monthly or yearly', async () => {
    const world = seatWorld('year', [[200, { added: true, interval: 'year', today_cents: 40711 }]]);
    const { page, ctx, errs, asks } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
    await page.waitForSelector('[data-members] .team-row');
    await inviteInspector(page, 'lee@example.com');
    ok('the choice, each with today\'s amount, in the approved words',
      (await text(page, '[data-seat-title]')) === 'How do you want to pay for lee@example.com’s seat?' &&
      (await text(page, '[data-seat-monthly]')) === 'Monthly: $54.95 a month. Stop any time.' &&
      (await text(page, '[data-seat-yearly]')) === 'Yearly: $593 a year (10% off).' &&
      (await text(page, '[data-seat-today-both]')) === 'Today: $31.72 for the rest of this month (monthly), or $407.11 for the rest of your plan’s year (yearly).');
    if (SHOTS) await page.screenshot({ path: SHOTS + '/62-team-seat-yearly.png' });
    await page.check('[data-seat-sheet] input[value="year"]');
    await page.click('[data-seat-add]');
    await page.waitForTimeout(300);
    ok('the one picked is the one charged', JSON.stringify(asks.filter((a) => a.body.action === 'seat_add').map((a) => [a.body.interval, a.body.expect_cents])) === '[["year",40711]]');
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('inspectors on the team with no seat: said, with the priced sheet for them', async () => {
    const adds = [];
    const world = {
      team: (b) => b.action === 'list' ? [200, TEAM] : [200, { state: 'done' }],
      billing: (b) => b.action === 'status' ? [200, Object.assign(status('month'), { seats_needed: 2 })]
        : b.action === 'seat_quote' ? [200, quote('month', 3172)]
        : (adds.push(b), [200, { added: true, interval: 'month', today_cents: 3172 }]),
    };
    const { page, ctx, errs, asks } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
    await page.waitForSelector('[data-seats-needed]:not([hidden])', { timeout: 4000 });
    ok('said, in plain words', (await text(page, '[data-seats-needed-line]')) === '2 inspectors on your team need a seat.');
    await page.click('[data-seats-needed-add]');
    await page.waitForSelector('[data-seat-add]:not([disabled])', { timeout: 4000 });
    ok('the sheet, for someone already on the team, with today\'s amount before anything is charged',
      (await text(page, '[data-seat-who]')) === 'For an inspector already on your team who has no seat.' &&
      (await text(page, '[data-seat-add]')) === 'Add the seat' && adds.length === 0 &&
      JSON.stringify(await seen(page, '[data-seat-sheet] li')).includes('$31.72 today'));
    await page.click('[data-seat-add]');
    await page.waitForTimeout(300);
    ok('bought as any seat, with no invitation', adds.length === 1 && adds[0].expect_cents === 3172 && !asks.some((a) => a.body.action === 'invite'));
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('yearly plan, one amount not worked out: the other chosen, its amount shown, and it is what is charged', async () => {
    const adds = [];
    const world = {
      team: (b) => b.action === 'list' ? [200, TEAM] : b.action === 'invite'
        ? (b.role === 'inspector' && !adds.length ? [409, { state: 'seat' }] : [200, { state: 'invited', id: 'x', url: 'https://inspyx.com/join#k', email: 'sent' }])
        : [200, { state: 'done' }],
      billing: (b) => b.action === 'status' ? [200, status('year')]
        : b.action === 'seat_quote' ? (b.interval === 'year' ? [502, { error: 'stripe' }] : [200, quote('month', 3172)])
        : (adds.push(b), [200, { added: true, interval: 'month', today_cents: 3172 }]),
    };
    const { page, ctx, errs } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
    await page.waitForSelector('[data-members] .team-row');
    await inviteInspector(page, 'lee@example.com');
    ok('today\'s amount for the one offered', (await text(page, '[data-seat-today-both]')) === 'For the rest of this month (Dec 14 to Jan 1): $31.72 today' &&
      await page.isChecked('[data-seat-sheet] input[value="month"]'));
    await page.click('[data-seat-add]');
    await page.waitForTimeout(300);
    ok('the monthly seat charged, at its amount', adds.length === 1 && adds[0].interval === 'month' && adds[0].expect_cents === 3172);
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('while a seat is being bought, Esc and Cancel leave the sheet open; its answer still sends the invitation', async () => {
    let release;
    const held = new Promise((r) => { release = r; });
    let invites = 0;
    const world = {
      team: (b) => b.action === 'list' ? [200, TEAM] : b.action === 'invite'
        ? (invites++ === 0 ? [409, { state: 'seat' }] : [200, { state: 'invited', id: 'x', url: 'https://inspyx.com/join#k', email: 'sent' }])
        : [200, { state: 'done' }],
      billing: async (b) => b.action === 'status' ? [200, status('month')]
        : b.action === 'seat_quote' ? [200, quote('month', 3172)]
        : (await held, [200, { added: true, interval: 'month', today_cents: 3172 }]),
    };
    const { page, ctx, errs } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
    await page.waitForSelector('[data-members] .team-row');
    await inviteInspector(page, 'lee@example.com');
    await page.click('[data-seat-add]');
    await page.waitForTimeout(150);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    ok('Esc leaves it open, and Cancel can\'t be pressed', await page.isVisible('[data-seat-sheet][open]') && await page.isDisabled('[data-seat-cancel]'));
    release();
    await page.waitForSelector('[data-say="sent"]:not([hidden])', { timeout: 4000 }).catch(() => {});
    ok('the seat bought, the invitation sent', invites === 2 && !(await page.isVisible('[data-seat-sheet][open]')));
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('yearly plan, the other amount not worked out: yearly chosen, its amount shown; none worked out: nothing to add', async () => {
    for (const [label, fails] of [['monthly not worked out', ['month']], ['neither worked out', ['month', 'year']]]) {
      const world = {
        team: (b) => b.action === 'list' ? [200, TEAM] : b.action === 'invite' ? [409, { state: 'seat' }] : [200, { state: 'done' }],
        billing: (b) => b.action === 'status' ? [200, status('year')]
          : b.action === 'seat_quote' ? (fails.includes(b.interval) ? [500, { error: 'stripe' }] : [200, quote(b.interval, 40711)])
          : [200, { added: true }],
      };
      const { page, ctx, errs, asks } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
      await page.waitForSelector('[data-members] .team-row');
      await page.fill('[data-invite-form] input[name="email"]', 'lee@example.com');
      await page.check('[data-invite-form] input[value="inspector"]');
      await page.click('[data-invite-form] button[type="submit"]');
      await page.waitForSelector('[data-seat-sheet][open] [data-seat-loading][hidden]', { state: 'attached', timeout: 4000 });
      await page.waitForTimeout(150);
      if (fails.length === 1) {
        ok(label + ': today\'s yearly amount shown on its own, yearly chosen, and Add can be pressed',
          (await text(page, '[data-seat-today-both]')) === 'For the rest of your plan’s year (Dec 14 to Jul 1): $407.11 today' &&
          await page.isChecked('[data-seat-sheet] input[value="year"]') && !(await page.isVisible('[data-seat-sheet] input[value="month"]')) &&
          !(await page.isDisabled('[data-seat-add]')), await text(page, '[data-seat-today-both]'));
      } else {
        ok(label + ': no amount, so Add can\'t be pressed, and the sheet says it didn\'t go through',
          await page.isDisabled('[data-seat-add]') && (await seen(page, '[data-seat-say]')).join() === 'That didn’t go through. Nothing was charged. Try again.');
      }
      ok(label + ': nothing charged, no errors', !asks.some((a) => a.body.action === 'seat_add') && errs.length === 0, errs.join(' | '));
      await ctx.close();
    }
  });

  await group('yearly plan, while a seat is being bought: monthly/yearly can\'t be changed, and Add can\'t buy a second seat', async () => {
    let release;
    const held = new Promise((r) => { release = r; });
    const adds = [];
    let invites = 0;
    const world = {
      team: (b) => b.action === 'list' ? [200, TEAM] : b.action === 'invite'
        ? (invites++ === 0 ? [409, { state: 'seat' }] : [200, { state: 'invited', id: 'x', url: 'https://inspyx.com/join#k', email: 'sent' }])
        : [200, { state: 'done' }],
      billing: async (b) => b.action === 'status' ? [200, status('year')]
        : b.action === 'seat_quote' ? [200, quote(b.interval, b.interval === 'year' ? 40711 : 3172)]
        : (adds.push(b), await held, [200, { added: true, interval: b.interval, today_cents: b.expect_cents }]),
    };
    const { page, ctx, errs } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
    await page.waitForSelector('[data-members] .team-row');
    await inviteInspector(page, 'lee@example.com');
    await page.click('[data-seat-add]');
    await page.waitForTimeout(150);
    ok('while it is bought, Add and both choices can\'t be pressed',
      await page.isDisabled('[data-seat-add]') && await page.isDisabled('[data-seat-sheet] input[value="month"]') && await page.isDisabled('[data-seat-sheet] input[value="year"]'));
    // The choice changed anyway (as a script or a quick second tap could): Add stays off, and a press buys nothing more.
    await page.evaluate(() => { const r = document.querySelector('[data-seat-sheet] input[value="year"]'); r.checked = true; r.dispatchEvent(new Event('change')); document.querySelector('[data-seat-add]').click(); });
    await page.waitForTimeout(200);
    ok('a changed choice mid-purchase leaves Add off, and buys no second seat', await page.isDisabled('[data-seat-add]') && adds.length === 1, JSON.stringify(adds.map((a) => a.interval)));
    release();
    await page.waitForSelector('[data-say="sent"]:not([hidden])', { timeout: 4000 }).catch(() => {});
    ok('one seat bought (the one pressed), the invitation sent', adds.length === 1 && adds[0].interval === 'month' && adds[0].expect_cents === 3172 && invites === 2 && !(await page.isVisible('[data-seat-sheet][open]')));
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('yearly plan, a seat asked for before billing\'s status lands: the sheet waits for it, then offers monthly or yearly', async () => {
    for (const [label, first] of [['status slow', 'slow'], ['status failed the first time', 'failed']]) {
      let release;
      const held = new Promise((r) => { release = r; });
      let statusAsks = 0;
      const world = {
        team: (b) => b.action === 'list' ? [200, TEAM] : b.action === 'invite' ? [409, { state: 'seat' }] : [200, { state: 'done' }],
        billing: async (b) => {
          if (b.action === 'status') {
            statusAsks++;
            if (statusAsks === 1 && first === 'slow') await held;
            if (statusAsks === 1 && first === 'failed') return [503, { error: 'stripe' }];
            return [200, status('year')];
          }
          return b.action === 'seat_quote' ? [200, quote(b.interval, b.interval === 'year' ? 40711 : 3172)] : [200, { added: true }];
        },
      };
      const { page, ctx, errs, asks } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
      await page.waitForSelector('[data-members] .team-row');
      await page.fill('[data-invite-form] input[name="email"]', 'lee@example.com');
      await page.check('[data-invite-form] input[value="inspector"]');
      await page.click('[data-invite-form] button[type="submit"]');
      await page.waitForSelector('[data-seat-sheet][open]', { timeout: 4000 });
      if (first === 'slow') {
        await page.waitForTimeout(200);
        ok(label + ': before the status lands, the sheet is working it out, and Add can\'t be pressed',
          await page.isVisible('[data-seat-loading]') && await page.isDisabled('[data-seat-add]') && !asks.some((a) => a.body.action === 'seat_quote'), JSON.stringify([await page.isVisible('[data-seat-loading]'), await page.isDisabled('[data-seat-add]'), asks.map((a) => a.body.action)]));
        release();
      }
      await page.waitForSelector('[data-seat-add]:not([disabled])', { timeout: 4000 }).catch(() => {});
      ok(label + ': then the yearly plan\'s choice, both amounts and both prices, as on any yearly plan',
        (await text(page, '[data-seat-title]')) === 'How do you want to pay for lee@example.com’s seat?' &&
        (await text(page, '[data-seat-monthly]')) === 'Monthly: $54.95 a month. Stop any time.' &&
        (await text(page, '[data-seat-yearly]')) === 'Yearly: $593 a year (10% off).' &&
        (await text(page, '[data-seat-today-both]')) === 'Today: $31.72 for the rest of this month (monthly), or $407.11 for the rest of your plan’s year (yearly).' &&
        JSON.stringify(asks.filter((a) => a.body.action === 'seat_quote').map((a) => a.body.interval).sort()) === '["month","year"]',
        JSON.stringify(await seen(page, '[data-seat-sheet] h2, [data-seat-sheet] p, [data-seat-sheet] span')));
      ok(label + ': no errors', errs.length === 0, errs.join(' | '));
      await ctx.close();
    }
  });

  await group('a changed amount, a refused card, Cancel', async () => {
    const world = seatWorld('month', [[409, Object.assign({ error: 'changed' }, quote('month', 2900))], [402, { error: 'card' }]]);
    const { page, ctx, asks } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
    await page.waitForSelector('[data-members] .team-row');
    await inviteInspector(page, 'lee@example.com');
    await page.click('[data-seat-add]');
    await page.waitForTimeout(300);
    ok('a changed amount: the new one shown, said, nothing invited',
      (await seen(page, '[data-seat-one] li'))[1] === 'For the rest of this month (Dec 14 to Jan 1): $29 today' &&
      (await seen(page, '[data-seat-say]')).join() === 'The amount changed since it was shown. Check it, then add the seat.' &&
      asks.filter((a) => a.body.action === 'invite').length === 1);
    await page.click('[data-seat-add]');
    await page.waitForTimeout(300);
    ok('the new amount is the one confirmed; a refused card is said, and nothing invited',
      asks.filter((a) => a.body.action === 'seat_add').pop().body.expect_cents === 2900 &&
      (await seen(page, '[data-seat-say]')).join().startsWith('Your card couldn’t be charged') &&
      asks.filter((a) => a.body.action === 'invite').length === 1);
    await page.click('[data-seat-cancel]');
    await page.waitForTimeout(150);
    ok('Cancel closes it, inviting no one', !(await page.isVisible('[data-seat-sheet]')) && asks.filter((a) => a.body.action === 'invite').length === 1);
    await ctx.close();
  });

  await group('the team stays locked while a seat is being added for an invitation', async () => {
    const world = {
      team: (b) => b.action === 'list' ? [200, TEAM] : b.action === 'invite' ? [409, { state: 'seat' }] : [200, { state: 'done' }],
      billing: (b) => b.action === 'status' ? [200, status('month')] : b.action === 'seat_quote' ? [200, quote('month', 3172)] : [200, { added: true }],
    };
    const { page, ctx, errs } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
    await page.waitForSelector('[data-members] .team-row');
    await page.fill('[data-invite-form] input[name="email"]', 'lee@example.com');
    await page.check('[data-invite-form] input[value="inspector"]');
    await page.click('[data-invite-form] button[type="submit"]');
    await page.waitForSelector('[data-seat-sheet][open]', { timeout: 4000 });
    await page.waitForTimeout(200);
    ok('while the seat sheet is open, the invitation form can\'t send another', await page.isDisabled('[data-invite-form] button[type="submit"]'));
    await page.click('[data-seat-cancel]');
    await page.waitForFunction(() => !document.querySelector('[data-seat-sheet]').open, null, { timeout: 4000 });
    await page.waitForTimeout(100);
    ok('closed without a seat, the form can be used again', !(await page.isDisabled('[data-invite-form] button[type="submit"]')));
    ok('no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('an older seat count landing after a newer one is let go', async () => {
    let statusAsks = 0, release;
    const held = new Promise((r) => { release = r; });
    const world = {
      team: (b) => b.action === 'list' ? [200, TEAM] : [200, { state: 'done' }],
      billing: async (b) => {
        if (b.action !== 'status') return [200, { added: true }];
        if (++statusAsks === 1) { await held; return [200, Object.assign(status('month'), { seats_needed: 2 })]; }
        return [200, status('month')];
      },
    };
    const { page, ctx, errs } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
    await page.waitForSelector('[data-members] .team-row');
    await page.selectOption('[data-members] .team-row:nth-child(2) [data-role-pick]', 'office');
    await page.waitForFunction(() => true, null, { timeout: 100 });
    for (let i = 0; i < 40 && statusAsks < 2; i++) await page.waitForTimeout(50);
    await page.waitForTimeout(200);
    release();
    await page.waitForTimeout(400);
    ok('the first count (2 seats needed) lands last and changes nothing: the newer one (none) stands', statusAsks >= 2 && !(await page.isVisible('[data-seats-needed]')), 'asks ' + statusAsks);
    ok('no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('a seat sheet closed while its amount was on its way, then opened again: the late amount is let go', async () => {
    let quoteAsks = 0, release;
    const held = new Promise((r) => { release = r; });
    const world = {
      team: (b) => b.action === 'list' ? [200, TEAM] : [200, { state: 'done' }],
      billing: async (b) => {
        if (b.action === 'status') return [200, Object.assign(status('month'), { seats_needed: 1 })];
        if (b.action === 'seat_quote') { if (++quoteAsks === 1) { await held; return [200, quote('month', 9999)]; } return [200, quote('month', 3172)]; }
        return [200, { added: true }];
      },
    };
    const { page, ctx, errs } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
    await page.waitForSelector('[data-seats-needed]:not([hidden])', { timeout: 4000 });
    await page.click('[data-seats-needed-add]');
    await page.waitForSelector('[data-seat-sheet][open]', { timeout: 4000 });
    await page.click('[data-seat-cancel]');
    await page.waitForFunction(() => !document.querySelector('[data-seat-sheet]').open, null, { timeout: 4000 });
    await page.click('[data-seats-needed-add]');
    await page.waitForSelector('[data-seat-add]:not([disabled])', { timeout: 4000 });
    release();
    await page.waitForTimeout(400);
    const lines = JSON.stringify(await seen(page, '[data-seat-sheet] li'));
    ok('the sheet keeps its own amount ($31.72), never the earlier opening\'s ($99.99), and Add still buys it',
      lines.includes('$31.72 today') && !lines.includes('$99.99') && !(await page.isDisabled('[data-seat-add]')), lines);
    ok('no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  });

  await group('the seats line', async () => {
    const world = {
      team: () => [200, TEAM],
      billing: () => [200, status('year', [{ interval: 'month', state: 'held', holder: JORDAN }, { interval: 'year', state: 'free', holder: null }])],
    };
    const { page, ctx } = await open(browser, signin({ role: 'owner', money: true, members: 3 }, ME), 'team', world);
    await page.waitForSelector('[data-seats]:not([hidden])', { timeout: 4000 }).catch(() => {});
    ok('who holds a seat and how it is paid, in the approved words',
      (await text(page, '[data-seats]')) === '2 inspector seats: you (yearly), jordan@example.com (monthly, $54.95). Office staff free. 1 more seat is paid for and open.',
      await text(page, '[data-seats]'));
    await ctx.close();
    const solo = await open(browser, signin({ role: 'owner', money: true, members: 3 }, ME), 'team', { team: () => [200, TEAM], billing: () => [200, status('month')] });
    await solo.page.waitForSelector('[data-members] .team-row');
    ok('no line before a second inspector holds a seat', !(await solo.page.isVisible('[data-seats]')));
    await solo.ctx.close();
    const openOnly = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', {
      team: () => [200, TEAM],
      billing: () => [200, status('month', [{ interval: 'month', state: 'free', holder: null, paid_through: '2026-12-19T12:00:00Z' }])],
    });
    await openOnly.page.waitForSelector('[data-seats]:not([hidden])', { timeout: 4000 }).catch(() => {});
    ok('S-02: an open seat shows even with 0 active extra inspectors, explaining non-renewal',
      (await text(openOnly.page, '[data-seats]')) === '1 inspector seat: you (monthly). Office staff free. 1 more seat is paid for and open.' &&
      (await text(openOnly.page, '[data-seats-note]')) === 'That open seat stays available through Dec 19 and won’t renew if unused.',
      (await text(openOnly.page, '[data-seats]')) + ' | ' + (await text(openOnly.page, '[data-seats-note]')));
    await openOnly.ctx.close();
  });

  await group('the seat sheet on a phone, with a long address', async () => {
    const long = 'christopher.montgomery-whitfield@riverainspectionservices.example.com';
    for (const plan of ['month', 'year']) {
      const world = seatWorld(plan, [[200, { added: true }]]);
      const { page, ctx } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', world);
      await page.setViewportSize({ width: 375, height: 740 });
      await page.waitForSelector('[data-members] .team-row');
      await inviteInspector(page, long);
      const fits = await page.evaluate(() => {
        const d = document.querySelector('[data-seat-sheet]');
        return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth;
      });
      ok(plan + ': nothing runs off the side', fits);
      const add = await page.$eval('[data-seat-add]', (b) => { b.scrollIntoView(); const r = b.getBoundingClientRect(); return r.height >= 44 && r.right <= window.innerWidth; });
      ok(plan + ': Add is a finger-sized button on screen', add);
      if (SHOTS) await page.screenshot({ path: SHOTS + '/63-team-seat-phone-' + plan + '.png' });
      await ctx.close();
    }
  });

  await group('the Team page on a phone, with a long address', async () => {
    const long = 'christopher.montgomery-whitfield@riverainspectionservices.example.com';
    const list = JSON.parse(JSON.stringify(TEAM));
    list.members[1].email = long;
    const { page, ctx } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', { team: (b) => b.action === 'list' ? [200, list] : [200, {}] });
    for (const w of [375, 393, 430]) {
      await page.setViewportSize({ width: w, height: 812 });
      await page.waitForSelector('[data-team-page]:not([hidden])');
      const wide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      ok(w + ' pt: nothing runs off the side', !wide);
    }
    if (SHOTS) await page.screenshot({ path: SHOTS + '/61-team-phone.png', fullPage: true });
    await ctx.close();
  });

  await group('a page that couldn\'t load the team says so', async () => {
    const { page, ctx } = await open(browser, signin({ role: 'owner', money: true, members: 2 }, ME), 'team', { team: () => [503, { error: 'database' }] });
    await page.waitForSelector('[data-say="failed"]:not([hidden])', { timeout: 4000 }).catch(() => {});
    ok('says it couldn\'t, with a way to try again', await page.isVisible('[data-say="failed"] [data-retry]'));
    await ctx.close();
  });

  await group('joining from the invitation', async () => {
    const KEYV = 'AbCdEfGhIjKlMnOpQrStUv';
    const open1 = { state: 'open', company: 'Rivera Inspections', role: 'inspector', email: 'jordan@example.com' };
    // Signed out: the invitation read with no sign-in, the key kept for this tab, the ways in offered.
    const ctxOut = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
    const p1 = await ctxOut.newPage();
    const sent = [];
    await p1.route((u) => !u.href.startsWith(HOME), (route) => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
      if (req.url() === SERVER + '/functions/v1/team') { sent.push({ body: JSON.parse(req.postData() || '{}'), auth: req.headers().authorization || null }); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(open1) }); }
      return route.abort();
    });
    await p1.goto(url + 'join#' + KEYV, { waitUntil: 'load' });
    await p1.waitForSelector('[data-step="open"]:not([hidden])');
    ok('Join Rivera Inspections, in the approved words', (await p1.$eval('[data-step="open"] h1', (e) => e.textContent)) === 'Join Rivera Inspections' &&
      (await p1.$eval('[data-step="open"] .lede', (e) => e.textContent.replace(/\s+/g, ' ').trim())) === 'You were invited as an inspector. Sign in, or create your Gablewalk account with this email address, to join.');
    ok('the invitation is read with no sign-in', sent.length === 1 && sent[0].auth === null && sent[0].body.action === 'invitation' && sent[0].body.key === KEYV);
    ok('signed out: Sign in and Create your account, no Join', (await p1.isVisible('[data-signin]')) && (await p1.isVisible('[data-signup]')) && !(await p1.isVisible('[data-accept]')));
    ok('the key is kept for this tab, for after the sign-in', (await p1.evaluate(() => JSON.parse(sessionStorage.getItem('inspyx.join') || 'null'))).key === KEYV && (await p1.evaluate(() => window.InspyxAuth.landing())) === '/join#' + KEYV);
    // A tab left open over a day: its kept key has run out too, and a sign-in there goes to What needs you.
    const tabKept = await p1.evaluate(() => sessionStorage.getItem('inspyx.join'));
    await p1.evaluate(() => { const k = JSON.parse(sessionStorage.getItem('inspyx.join')); k.at -= 25 * 60 * 60 * 1000; sessionStorage.setItem('inspyx.join', JSON.stringify(k)); localStorage.setItem('inspyx.join', JSON.stringify(k)); });
    ok('a tab left open over a day no longer sends a sign-in to the invitation', (await p1.evaluate(() => window.InspyxAuth.landing())) === '/today');
    await p1.evaluate((v) => { sessionStorage.setItem('inspyx.join', v); localStorage.setItem('inspyx.join', v); }, tabKept);
    // An email sign-up's link opens a new tab, with nothing kept for it: the invitation is found there too, for a day.
    const p2 = await ctxOut.newPage();
    await p2.route((u) => !u.href.startsWith(HOME), (route) => route.abort());
    await p2.goto(url + 'signin', { waitUntil: 'load' });
    ok('a new tab in the same browser (an email sign-up\'s link) goes back to the invitation',
      (await p2.evaluate(() => sessionStorage.getItem('inspyx.join'))) === null && (await p2.evaluate(() => window.InspyxAuth.landing())) === '/join#' + KEYV);
    await p2.evaluate(() => { const k = JSON.parse(localStorage.getItem('inspyx.join')); k.at -= 25 * 60 * 60 * 1000; localStorage.setItem('inspyx.join', JSON.stringify(k)); });
    ok('…but not one kept over a day', (await p2.evaluate(() => window.InspyxAuth.landing())) === '/today');
    await p2.close();
    // Signed in from here (the sign-in page, kept key): straight back to joining.
    await p1.evaluate((v) => localStorage.setItem('inspyx.signin', v), signin({ role: 'owner', money: true, members: 1 }, ME));
    await p1.goto(url + 'signin', { waitUntil: 'load' });
    await p1.waitForURL(/\/join#/, { timeout: 4000 }).catch(() => {});
    ok('a sign-in made while joining comes back to the invitation', new URL(p1.url()).hash === '#' + KEYV, p1.url());
    await ctxOut.close();

    // Signed in: Join, and each answer the server can give.
    for (const [state, status, see] of [['joined', 200, 'joined'], ['other_email', 409, 'other_email'], ['has_data', 409, 'has_data'], ['in_company', 409, 'in_company'], ['already', 409, 'already'], ['gone', 404, 'gone']]) {
      const o = await open(browser, signin({ role: 'owner', money: true, members: 1 }, ME), 'join#' + KEYV, {
        team: (b) => b.action === 'invitation' ? [200, open1] : b.action === 'accept' ? [status, state === 'joined' ? { state, org: '44444444-4444-4444-8444-444444444444', role: 'inspector' } : { state }] : [400, {}],
        org: () => [200, { org: '44444444-4444-4444-8444-444444444444', role: 'inspector', can_see_money: false, members: 3 }],
      });
      await o.page.waitForSelector('[data-accept]:not([hidden])', { timeout: 4000 }).catch(() => {});
      await o.page.click('[data-accept]');
      await o.page.waitForTimeout(400);
      if (see === 'joined') {
        ok('Join: "You\u2019re in.", in the approved words', (await o.page.isVisible('[data-step="joined"]')) &&
          (await o.page.$eval('[data-step="joined"] .lede', (e) => e.textContent.replace(/\s+/g, ' ').trim())) === 'Open the Gablewalk app and sign in with this email: Rivera Inspections\u2019s work will be there.');
        const kept = JSON.parse(await o.page.evaluate(() => localStorage.getItem('inspyx.signin')));
        ok('once joined, the sign-in knows its new company and role, and the key is let go', kept.org === '44444444-4444-4444-8444-444444444444' && kept.member.role === 'inspector' && kept.member.money === false &&
          (await o.page.evaluate(() => sessionStorage.getItem('inspyx.join'))) === null);
      } else {
        ok(state + ': says so', await o.page.isVisible('.say [data-say="' + see + '"]'));
      }
      ok(state + ': no errors, and asks nobody else', o.errs.length === 0 && o.away.length === 0, o.errs.concat(o.away).join(' | '));
      await o.ctx.close();
    }

    // Joined, but the company couldn't be read just then: the sign-in still knows the company and role (from the
    // accept's answer), without money, and out of date so the next page reads it again.
    {
      const o = await open(browser, signin({ role: 'owner', money: true, members: 1 }, ME), 'join#' + KEYV, {
        team: (b) => b.action === 'invitation' ? [200, open1] : b.action === 'accept' ? [200, { state: 'joined', org: '44444444-4444-4444-8444-444444444444', role: 'inspector' }] : [400, {}],
        org: () => [503, { error: 'database' }],
      });
      await o.page.waitForSelector('[data-accept]:not([hidden])', { timeout: 4000 }).catch(() => {});
      await o.page.click('[data-accept]');
      await o.page.waitForTimeout(400);
      const kept = JSON.parse(await o.page.evaluate(() => localStorage.getItem('inspyx.signin')));
      ok('joined while the company couldn\'t be read: the sign-in keeps the new company and role, no money, to be read again',
        kept.org === '44444444-4444-4444-8444-444444444444' && kept.member && kept.member.role === 'inspector' && kept.member.money === false && kept.member.at === 0,
        JSON.stringify({ org: kept.org, member: kept.member }));
      await o.ctx.close();
    }

    // A link that isn't a whole invitation, and one that has ended.
    const bad = await open(browser, signin(null, null), 'join#short', { team: () => [200, open1] });
    ok('a broken link says so and asks nothing', (await bad.page.isVisible('[data-say="bad"]')) && bad.asks.length === 0);
    await bad.ctx.close();
    const ended = await open(browser, signin(null, null), 'join#' + KEYV, { team: () => [404, { state: 'gone' }] });
    await ended.page.waitForSelector('[data-say="gone"]:not([hidden])', { timeout: 4000 }).catch(() => {});
    ok('an ended invitation says so', await ended.page.isVisible('[data-say="gone"]'));
    await ended.ctx.close();
  });

  await browser.close();
  console.log(failed ? failed + ' FAILED' : 'all passed');
  process.exit(failed ? 1 : 0);
})();

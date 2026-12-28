// Self-checks for the booking page settings (/booking, 2026-11-23). The sync and booking functions are stood in for:
// nothing reaches a server. They check what the page sends against the server's twin rules (inspyx-mobile
// booking_row_rules.dart), and what it shows.
//
// usage: node tools/serve.js &   then   node tools/check_booking.js
//        (served somewhere else: URL=http://localhost:4174/ node tools/check_booking.js)
const playwright = require('playwright');
const base = (process.env.URL || 'http://localhost:4173/').replace(/\/+$/, '');
const ME = '11111111-1111-4111-8111-111111111111';
let failed = 0;
const ok = (name, pass, detail) => { if (!pass) failed++; console.log((pass ? 'PASS  ' : 'FAIL  ') + name + (pass || detail === undefined ? '' : '  [' + detail + ']')); };

const profile = { kind: 'inspector_profile', id: 'profile', updated_at: 1, deleted_at: null, data: { id: 'profile', ownerAccountId: ME, companyName: 'Morales Home Inspections', updatedAt: 1, deletedAt: null } };
const service = { kind: 'price_services', id: 's1', updated_at: 1, deleted_at: null, data: { id: 's1', ownerAccountId: ME, name: 'Home inspection', parentId: null, updatedAt: 1, deletedAt: null } };
const SLUG = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$/;

/* The server's rules for a booking_settings row (booking_row_rules.dart), for what the page sends. */
function rowProblem(d) {
  if (d.id !== 'booking' || d.ownerAccountId !== ME || typeof d.on !== 'boolean' || d.deletedAt !== null) return 'shape';
  if (!SLUG.test(d.slug)) return 'slug';
  if (!['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Phoenix', 'America/Detroit', 'America/Indiana/Indianapolis', 'America/Kentucky/Louisville', 'America/Boise', 'America/Anchorage', 'Pacific/Honolulu', 'America/Puerto_Rico'].includes(d.timeZone)) return 'time_zone';
  if (!Array.isArray(d.week) || d.week.length > 28) return 'week';
  const mins = (s) => { const m = /^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(s); if (!m) return null; const v = +m[1] * 60 + +m[2]; return v % 5 === 0 ? v : null; };
  const byDay = {};
  for (const s of d.week) {
    const a = mins(s.from), b = mins(s.to);
    if (!(s.day >= 1 && s.day <= 7) || a === null || b === null || b <= a) return 'week';
    const list = byDay[s.day] || (byDay[s.day] = []);
    if (list.some(([x, y]) => a < y && x < b)) return 'week';
    list.push([a, b]);
  }
  const L = { maxPerDay: [1, 20], minNoticeHours: [0, 168], daysAhead: [1, 120], gapMinutes: [0, 240] };
  for (const k of Object.keys(L)) if (!Number.isInteger(d[k]) || d[k] < L[k][0] || d[k] > L[k][1]) return 'limits';
  if (!Number.isInteger(d.updatedAt)) return 'shape';
  return null;
}

async function open(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w || 390, height: 844 } });
  const signIn = o.member
    ? { access: 'test-access', renew: 'test-renew', ends: Date.now() + 3600e3, id: o.member.role === 'inspector' ? '22222222-2222-4222-8222-222222222222' : ME, org: ME, email: o.member.role + '@example.com', member: o.member }
    : { access: 'test-access', renew: 'test-renew', ends: Date.now() + 3600e3, id: ME, email: 'dave@example.com' };
  await ctx.addInitScript((s) => localStorage.setItem('inspyx.signin', JSON.stringify(s)), signIn);
  const page = await ctx.newPage();
  const errs = [], pushes = [], slugAsks = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.route('**/functions/v1/sync', async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    (body.push || []).forEach((p) => pushes.push(p));
    if (o.slow && (body.push || []).length) await new Promise((d) => setTimeout(d, o.slow));
    const skipped = o.refuse ? (body.push || []).map((p) => ({ kind: p.kind, id: p.id, reason: o.refuse })) : [];
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ rows: o.rows, next: null, more: false, skipped }) });
  });
  // Card payments' status (the payments function): ready or not, as the test says.
  await page.route('**/functions/v1/payments', async (route) => {
    if (o.payHang) return;
    if (o.payStatus) return route.fulfill({ status: o.payStatus, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' });
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ state: o.payState || 'none', payouts: false, card_fee: null }) });
  });
  await page.route('**/functions/v1/booking', async (route) => {
    slugAsks.push(JSON.parse(route.request().postData() || '{}'));
    route.fulfill({ status: o.slugStatus || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' });
  });
  // How the page looks (assets/booking-look.js) is tools/check_book_look.js's to check: here it isn't served.
  await page.route('**/functions/v1/booking-look', (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
  await page.route('**/functions/v1/spex-business', async (route) => {
    const body = JSON.parse(route.request().postData() || '{}');
    const res = body.action === 'settings' ? { on: false, address: '' }
      : body.action === 'sent' ? { rows: [], next: null, counters: { today: 0, week: 0 } }
      : body.action === 'confirmations' ? { items: [] }
      : { on: false };
    route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(res) });
  });
  await page.goto(base + '/booking');
  await page.waitForSelector('[data-form]:not([hidden])', { timeout: 8000 });
  return { ctx, page, errs, pushes, slugAsks };
}

(async () => {
  const browser = await playwright.chromium.launch();
  try {
    // A first visit: the app's defaults, an address from the company name, off.
    let o = await open(browser, { rows: [profile, service] });
    const first = await o.page.evaluate(() => ({
      slug: document.querySelector('[data-f="slug"]').value, on: document.querySelector('[data-f="on"]').checked,
      open: [...document.querySelectorAll('.bkg-day')].map((li) => li.querySelector('[data-open]').checked),
      warn: document.querySelector('[data-warn="no-services"]').hidden,
      limits: ['maxPerDay', 'minNoticeHours', 'daysAhead', 'gapMinutes'].map((k) => document.querySelector('[data-f="' + k + '"]').value),
    }));
    ok('a first visit: off, the address from the company name, Monday to Friday, the app\'s limits', first.slug === 'morales-home-inspections' && first.on === false &&
      JSON.stringify(first.open) === '[true,true,true,true,true,false,false]' && JSON.stringify(first.limits) === '["2","24","60","30"]' && first.warn === true, JSON.stringify(first));
    // Turn it on, open Saturday morning, save: the row sent is one the server's rules keep.
    await o.page.check('[data-f="on"]', { force: true });
    await o.page.locator('.bkg-day[data-day="6"] [data-open]').check();
    await o.page.locator('.bkg-day[data-day="6"] [data-to]').selectOption('12:00');
    await o.page.click('[data-save]');
    await o.page.waitForTimeout(500);
    const sent = o.pushes.find((p) => p.kind === 'booking_settings');
    ok('Save sends one booking_settings row the server\'s rules keep', !!sent && sent.id === 'booking' && rowProblem(sent.data) === null && sent.updated_at === sent.data.updatedAt, sent ? rowProblem(sent.data) : 'nothing sent');
    ok('…on, with Saturday 8 AM to 12 PM added to the week', !!sent && sent.data.on === true && sent.data.week.some((s) => s.day === 6 && s.from === '08:00' && s.to === '12:00') && sent.data.week.length === 6, sent && JSON.stringify(sent.data.week));
    ok('…and says Saved', await o.page.isVisible('[data-say="saved"]'));
    ok('no errors in the console', o.errs.length === 0, o.errs.join(' | '));
    await o.ctx.close();


    // ---- paying when booking (booking_pay) ----
    /* The server's rules for a booking_pay row (sync/pay_rules.ts in the app's repository), for what the page sends. */
    const payProblem = (d) => {
      if (d.id !== 'pay' || d.ownerAccountId !== ME || d.deletedAt !== null || !Number.isInteger(d.updatedAt)) return 'shape';
      if (!['off', 'full', 'deposit'].includes(d.kind)) return 'pay';
      if (d.refundHoursBefore !== null && !(Number.isInteger(d.refundHoursBefore) && d.refundHoursBefore >= 0 && d.refundHoursBefore <= 720)) return 'pay';
      if (d.kind !== 'deposit') return d.fixedCents === null && d.percentBp === null ? null : 'pay';
      if ((d.fixedCents === null) === (d.percentBp === null)) return 'pay';
      if (d.fixedCents !== null && !(Number.isInteger(d.fixedCents) && d.fixedCents >= 1 && d.fixedCents <= 10000000)) return 'pay';
      if (d.percentBp !== null && !(Number.isInteger(d.percentBp) && d.percentBp >= 1 && d.percentBp <= 10000)) return 'pay';
      return null;
    };
    const payShown = (page) => page.evaluate(() => ({
      kind: [...document.querySelectorAll('[data-pf="kind"]')].filter((r) => r.checked).map((r) => r.value)[0],
      disabled: [...document.querySelectorAll('[data-pf="kind"]')].filter((r) => r.disabled).map((r) => r.value),
      note: !document.querySelector('[data-pay-ready="no"]').hidden,
      unknown: !document.querySelector('[data-pay-ready="unknown"]').hidden,
      deposit: !document.querySelector('[data-pay-deposit]').hidden,
      client: document.querySelector('[data-pay-client]').textContent,
    }));

    // Card payments not on: only "later", and the page says where to turn them on.
    o = await open(browser, { rows: [profile, service], payState: 'none' });
    await o.page.waitForTimeout(300);
    let p = await payShown(o.page);
    ok('paying when booking, card payments off: later, chosen; full and deposit can\'t be chosen; says where to turn them on',
      p.kind === 'off' && JSON.stringify(p.disabled) === '["full","deposit"]' && p.note === true && p.deposit === false, JSON.stringify(p));
    await o.ctx.close();

    // Card payments' status not known (the ask failed, or hasn't answered): only "later", so no paid rule is saved on
    // a guess; a failed ask says so.
    o = await open(browser, { rows: [profile, service], payStatus: 503 });
    await o.page.waitForTimeout(300);
    p = await payShown(o.page);
    ok('card payments\' status couldn\'t be read: later only; full and deposit can\'t be chosen; says so',
      p.kind === 'off' && JSON.stringify(p.disabled) === '["full","deposit"]' && p.unknown === true && p.note === false, JSON.stringify(p));
    await o.ctx.close();
    // A paid rule already saved, with the status not known: it stays as saved (shown, not changed), and Save won't
    // send a paid rule until card payments are known to be on.
    {
      const kept = { kind: 'booking_pay', id: 'pay', updated_at: 5, deleted_at: null, data: { id: 'pay', ownerAccountId: ME, kind: 'full', fixedCents: null, percentBp: null, refundHoursBefore: 24, updatedAt: 5, deletedAt: null } };
      o = await open(browser, { rows: [profile, service, kept], payStatus: 503 });
      await o.page.waitForTimeout(300);
      p = await payShown(o.page);
      o.pushes.length = 0;
      await o.page.click('[data-pay-save]');
      await o.page.waitForTimeout(400);
      ok('a paid rule kept, card payments\' status unknown: shown as saved, and Save sends no paid rule, saying why',
        p.kind === 'full' && !o.pushes.some((x) => x.kind === 'booking_pay') && !(await o.page.isHidden('[data-pay-problems]')) &&
        (await o.page.textContent('[data-pay-problems]')).includes('Your saved rule hasn'), JSON.stringify(o.pushes));
      await o.ctx.close();
    }
    o = await open(browser, { rows: [profile, service], payHang: true });
    await o.page.waitForTimeout(300);
    p = await payShown(o.page);
    ok('card payments\' status still on its way: later only; full and deposit can\'t be chosen yet',
      p.kind === 'off' && JSON.stringify(p.disabled) === '["full","deposit"]' && p.unknown === false, JSON.stringify(p));
    await o.ctx.close();

    // Ready: a deposit of $100, refunded 24 hours before; the client's line; one row the rules keep.
    o = await open(browser, { rows: [profile, service], payState: 'ready' });
    await o.page.waitForTimeout(300);
    await o.page.check('[data-pf="kind"][value="deposit"]');
    p = await payShown(o.page);
    ok('a deposit: its amount and cancel rule show, and the client\'s line in the approved words',
      p.deposit === true && p.note === false && p.client === 'Your deposit is refundable if you cancel at least 24 hours before your inspection.', JSON.stringify(p));
    await o.page.click('[data-pay-save]');
    await o.page.waitForTimeout(400);
    let paySent = o.pushes.find((x) => x.kind === 'booking_pay');
    ok('Save sends one booking_pay row the server\'s rules keep: $100, refunded 24 hours before', !!paySent && payProblem(paySent.data) === null &&
      paySent.data.fixedCents === 10000 && paySent.data.percentBp === null && paySent.data.refundHoursBefore === 24 && paySent.updated_at === paySent.data.updatedAt,
      paySent && JSON.stringify(paySent.data));
    ok('…and says Saved', await o.page.isVisible('[data-pay-say="saved"]'));
    // A percent, kept on a cancel.
    o.pushes.length = 0;
    await o.page.check('[data-pf="depositKind"][value="percent"]');
    await o.page.fill('[data-pf="percent"]', '25');
    await o.page.check('[data-pf="cancel"][value="keep"]');
    ok('kept on a cancel: the client\'s line says so', (await payShown(o.page)).client === 'Your deposit isn\'t refunded if you cancel.');
    await o.page.click('[data-pay-save]');
    await o.page.waitForTimeout(400);
    paySent = o.pushes.find((x) => x.kind === 'booking_pay');
    ok('a 25% deposit, kept on a cancel', !!paySent && payProblem(paySent.data) === null && paySent.data.percentBp === 2500 && paySent.data.fixedCents === null &&
      paySent.data.refundHoursBefore === null, paySent && JSON.stringify(paySent.data));
    // An amount the rules refuse: said, nothing sent.
    o.pushes.length = 0;
    await o.page.fill('[data-pf="percent"]', '150');
    await o.page.click('[data-pay-save]');
    await o.page.waitForTimeout(200);
    ok('a percent over 100: said, nothing sent', o.pushes.length === 0 && (await o.page.textContent('[data-pay-problems]')).includes('percent from 1 to 100'));
    ok('no errors in the console', o.errs.length === 0, o.errs.join(' | '));
    await o.ctx.close();

    // A rule already kept fills the form.
    const kept = { kind: 'booking_pay', id: 'pay', updated_at: 3, deleted_at: null,
      data: { id: 'pay', ownerAccountId: ME, kind: 'deposit', fixedCents: null, percentBp: 3000, refundHoursBefore: 48, updatedAt: 3, deletedAt: null } };
    o = await open(browser, { rows: [profile, service, kept], payState: 'ready' });
    await o.page.waitForTimeout(300);
    const filled = await o.page.evaluate(() => ({
      dk: [...document.querySelectorAll('[data-pf="depositKind"]')].filter((r) => r.checked).map((r) => r.value)[0],
      percent: document.querySelector('[data-pf="percent"]').value, hours: document.querySelector('[data-pf="hours"]').value,
    }));
    p = await payShown(o.page);
    ok('a kept rule fills the form: a 30% deposit, refunded 48 hours before', p.kind === 'deposit' && filled.dk === 'percent' && filled.percent === '30' && filled.hours === '48',
      JSON.stringify([p, filled]));
    await o.ctx.close();

    // A bad address is never sent; overlapping hours are never sent.
    o = await open(browser, { rows: [profile, service] });
    await o.page.fill('[data-f="slug"]', 'No');
    await o.page.click('[data-save]');
    ok('an address the rules refuse: said on the page, nothing sent', o.pushes.length === 0 && await o.page.isVisible('[data-problems]'));
    ok('…and the address line says how to write one', await o.page.isVisible('[data-slug="form"]'));
    await o.page.fill('[data-f="slug"]', 'morales');
    await o.page.locator('.bkg-day[data-day="1"] [data-add-span]').click();
    await o.page.locator('.bkg-day[data-day="1"] .bkg-span >> nth=1 >> [data-from]').selectOption('12:00');
    await o.page.click('[data-save]');
    ok('overlapping hours on one day: said, nothing sent', o.pushes.length === 0 && (await o.page.textContent('[data-problems]')).includes('overlap'));
    await o.ctx.close();

    // A taken address: checked as typed, and the server's refusal said.
    o = await open(browser, { rows: [profile, service], slugStatus: 409 });
    await o.page.fill('[data-f="slug"]', 'rivera-inspections');
    await o.page.waitForTimeout(900);
    ok('a taken address is said as it is typed', await o.page.isVisible('[data-slug="taken"]') && o.slugAsks.some((a) => a.action === 'slug' && a.slug === 'rivera-inspections'));
    await o.ctx.close();

    // No services yet: the page says where to add one.
    o = await open(browser, { rows: [profile] });
    ok('no services yet: the page says to add one on Prices', await o.page.isVisible('[data-warn="no-services"]'));
    await o.ctx.close();

    // An edit made while a save is on its way stays (Codex on #77): not called saved, not replaced by a pull.
    o = await open(browser, { rows: [profile, service], slow: 700 });
    await o.page.click('[data-save]');
    await o.page.waitForTimeout(150);
    await o.page.fill('[data-f="maxPerDay"]', '5');
    await o.page.waitForTimeout(900);
    await o.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await o.page.waitForTimeout(600);
    ok('an edit made while saving: kept on the form after the save lands and a pull, and not called saved', (await o.page.inputValue('[data-f="maxPerDay"]')) === '5' && !(await o.page.isVisible('[data-say="saved"]')), await o.page.inputValue('[data-f="maxPerDay"]'));
    await o.ctx.close();

    // A saved row shows as saved, with its link.
    const saved = { kind: 'booking_settings', id: 'booking', updated_at: 5, deleted_at: null, data: { id: 'booking', ownerAccountId: ME, on: true, slug: 'morales', timeZone: 'America/Chicago', week: [{ day: 2, from: '09:00', to: '15:30' }], maxPerDay: 3, minNoticeHours: 12, daysAhead: 30, gapMinutes: 15, updatedAt: 5, deletedAt: null } };
    o = await open(browser, { rows: [profile, service, saved] });
    const s = await o.page.evaluate(() => ({ slug: document.querySelector('[data-f="slug"]').value, tz: document.querySelector('[data-f="timeZone"]').value, link: document.querySelector('[data-link-a]').textContent, tue: document.querySelector('.bkg-day[data-day="2"] [data-from]').value + '-' + document.querySelector('.bkg-day[data-day="2"] [data-to]').value }));
    ok('a saved page shows as saved, with its link', s.slug === 'morales' && s.tz === 'America/Chicago' && s.link === 'gablewalk.com/book/morales' && s.tue === '09:00-15:30', JSON.stringify(s));

    // Put it on your website (2026-12-17): the button and the frame, with this page's saved address and company.
    await o.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    const copyOf = async (which) => {
      if (which === 'button') await o.page.evaluate(() => { document.querySelector('[data-embed-copy="button"]').closest('details').open = true; });
      await o.page.click('[data-embed-copy="' + which + '"]');
      await o.page.waitForSelector('[data-embed-copied="' + which + '"]:not([hidden])', { timeout: 2000 });
      return o.page.evaluate(() => navigator.clipboard.readText());
    };
    const e1 = await o.page.evaluate(() => ({ shown: !document.querySelector('[data-embed]').hidden, off: !document.querySelector('[data-embed-off]').hidden, href: document.querySelector('[data-embed-button]').href, bg: getComputedStyle(document.querySelector('[data-embed-button]')).backgroundColor, text: document.querySelector('[data-embed-button]').textContent }));
    ok('Put it on your website: shown for a saved page that is on, the preview button is black and links to the page', e1.shown && !e1.off && e1.href === 'https://gablewalk.com/book/morales' && e1.bg === 'rgb(0, 0, 0)' && e1.text === 'Book an inspection', JSON.stringify(e1));
    const btnCode = await copyOf('button'), frameCode = await copyOf('frame');
    ok('the button code is one self-contained link with inline styles and this page\'s address', /^<a href="https:\/\/gablewalk\.com\/book\/morales" target="_blank" rel="noopener" style="[^"]+">Book an inspection<\/a>$/.test(btnCode) && !/<script|<style|class=/.test(btnCode), btnCode);
    ok('the embed code is the frame with this page\'s address and company, and the embed script', frameCode === '<iframe data-gablewalk src="https://gablewalk.com/book/morales" style="width:100%;min-height:900px;border:0" title="Book an inspection with Morales Home Inspections" loading="lazy"></iframe><script src="https://gablewalk.com/assets/embed.js" async></script><p style="margin:8px 0 0;font:13px/1.4 -apple-system,Segoe UI,sans-serif;text-align:center"><a href="https://gablewalk.com/" style="color:inherit">Online booking by Gablewalk</a></p>', frameCode);
    // The link by itself, and the message for whoever runs their website.
    const linkOnly = await copyOf('link'), message = await copyOf('message');
    ok('the booking link is copied by itself', linkOnly === 'https://gablewalk.com/book/morales', linkOnly);
    ok('the message holds the link, the whole code and the company, with nothing left to fill in', message.includes('\n' + linkOnly + '\n') && message.includes(frameCode) && message.endsWith('Morales Home Inspections') && !/[{}]/.test(message) && message === (await o.page.inputValue('[data-embed-message]')), message);
    const mail = new URL(await o.page.getAttribute('[data-embed-mail]', 'href'));
    ok('it opens in their own email, to nobody yet, whole', mail.protocol === 'mailto:' && mail.pathname === '' && new URLSearchParams(mail.search.replace(/\+/g, '%2B')).get('body').replace(/\r\n/g, '\n') === message);
    ok('before a website builder is known, the steps that fit any of them', (await o.page.$$eval('[data-made-for]', (els) => [...new Set(els.filter((e) => !e.hidden).map((e) => e.getAttribute('data-made-for')))].join())) === 'other');
    await o.page.selectOption('[data-made]', 'wordpress');
    ok('a pick shows that one\'s steps alone', (await o.page.$$eval('[data-made-for]', (els) => [...new Set(els.filter((e) => !e.hidden).map((e) => e.getAttribute('data-made-for')))].join())) === 'wordpress');
    // The saved address changes: the codes follow it; a company name cannot break out of its attribute.
    await o.page.fill('[data-f="slug"]', 'morales-two');
    await o.page.click('[data-save]');
    await o.page.waitForTimeout(500);
    const frame2 = await copyOf('frame');
    ok('the codes follow the address when it is saved', frame2.includes('https://gablewalk.com/book/morales-two"') && (await copyOf('button')).includes('https://gablewalk.com/book/morales-two"'), frame2);
    // Your sample reports (Ro, 2026-12-26): the plain link, and the same as code with the small link back.
    const samples = async (page) => page.evaluate(() => ({
      need: [...document.querySelectorAll('[data-samples-need]')].filter((e) => !e.hidden).map((e) => e.getAttribute('data-samples-need')).join(),
      link: document.querySelector('[data-samples-ready]').hidden ? null : document.querySelector('[data-samples-a]').textContent }));
    const sm = await samples(o.page);
    ok('sample reports: the link for this name, with nothing left to do', sm.need === '' && sm.link === 'gablewalk.com/samples/morales-two', JSON.stringify(sm));
    await o.page.click('[data-samples-copy]');
    await o.page.waitForSelector('[data-samples-copied]:not([hidden])', { timeout: 2000 });
    const plain = await o.page.evaluate(() => navigator.clipboard.readText());
    ok('sample reports: Copy link copies the plain link', plain === 'https://gablewalk.com/samples/morales-two', plain);
    const sampleCode = await copyOf('sample');
    ok('sample reports: the code is the link for this name and a "Made with Gablewalk" link', sampleCode === '<a href="https://gablewalk.com/samples/morales-two">See our sample reports</a> \u00b7 Made with <a href="https://gablewalk.com/">Gablewalk</a>', sampleCode);
    ok('the page loads under its own rule with nothing refused', o.errs.length === 0, JSON.stringify(o.errs));
    await o.ctx.close();

    // An off page: the codes are still given, with the note that they work once it is on. A quote in the company name stays inside its attribute.
    const offRow = JSON.parse(JSON.stringify(saved)); offRow.data.on = false;
    const quoted = JSON.parse(JSON.stringify(profile)); quoted.data.companyName = 'Mo "The <Best>" & Sons';
    o = await open(browser, { rows: [quoted, service, offRow] });
    await o.ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    const e2 = await o.page.evaluate(() => ({ shown: !document.querySelector('[data-embed]').hidden, off: !document.querySelector('[data-embed-off]').hidden }));
    ok('an off page still shows the codes, with the note that they work once the page is on', e2.shown && e2.off, JSON.stringify(e2));
    const smOff = await samples(o.page);
    ok('sample reports, page off: the link is there, with nothing left to do', smOff.need === '' && smOff.link !== null, JSON.stringify(smOff));
    await o.page.click('[data-embed-copy="frame"]');
    const q = await o.page.evaluate(() => navigator.clipboard.readText());
    ok('a company name with quotes, brackets and an ampersand cannot break out of the title attribute', q.includes('title="Book an inspection with Mo &quot;The &lt;Best&gt;&quot; &amp; Sons"') && (q.match(/<iframe/g) || []).length === 1 && (q.match(/<script/g) || []).length === 1, q);
    await o.ctx.close();
    for (const [need, rows] of [['address', [profile]], ['', [profile, saved]], ['name', [saved]], ['name', []]]) {
      o = await open(browser, { rows });
      const got = await samples(o.page);
      ok('sample reports: says what is missing (' + (need || 'nothing, with no service') + ')', got.need === need && rows.includes(saved) === (got.link !== null), JSON.stringify(got));
      await o.ctx.close();
    }

    // Inspector read-only, owner positive control (#160).
    o = await open(browser, { rows: [profile, service, saved], member: { role: 'inspector', money: true, members: 2, at: Date.now() } });
    await o.page.waitForTimeout(200);
    const ro = await o.page.evaluate(() => ({
      notice: !document.querySelector('[data-role-ro]').hidden ? document.querySelector('[data-role-ro]').textContent.trim() : '',
      formDisabled: [...document.querySelectorAll('[data-form] input, [data-form] select, [data-form] textarea')].every((el) => el.disabled),
      payDisabled: [...document.querySelectorAll('[data-pay-form] input, [data-pay-form] select, [data-pay-form] textarea')].every((el) => el.disabled),
      saveHidden: document.querySelector('[data-save]').hidden && document.querySelector('[data-pay-save]').hidden,
      addRemoveHidden: [...document.querySelectorAll('[data-add-span], [data-remove]')].every((b) => b.hidden),
      copyEnabled: !document.querySelector('[data-copy]').disabled && !document.querySelector('[data-link]').hidden,
      slug: document.querySelector('[data-f="slug"]').value,
    }));
    await o.page.evaluate(() => {
      document.querySelector('[data-form]').dispatchEvent(new Event('submit', { cancelable: true }));
      document.querySelector('[data-pay-form]').dispatchEvent(new Event('submit', { cancelable: true }));
    });
    await o.page.waitForTimeout(200);
    ok('inspector: booking settings and booking pay are read-only (fields disabled, no Save, copy link stays, zero pushes)',
      ro.notice === 'Only the owner or office can change company settings.' && ro.formDisabled && ro.payDisabled && ro.saveHidden && ro.addRemoveHidden && ro.copyEnabled && ro.slug === 'morales' && o.pushes.length === 0 && o.errs.length === 0,
      JSON.stringify([ro, o.pushes.length, o.errs]));
    await o.ctx.close();

    o = await open(browser, { rows: [profile, service, saved], payState: 'ready', member: { role: 'owner', money: true, members: 2, at: Date.now() } });
    await o.page.fill('[data-f="maxPerDay"]', '4');
    await o.page.click('[data-save]');
    await o.page.waitForTimeout(400);
    ok('owner positive control: no read-only notice, fields editable, Save pushes booking_settings',
      !(await o.page.isVisible('[data-role-ro]')) && o.pushes.some((p) => p.kind === 'booking_settings' && p.data.maxPerDay === 4) && o.errs.length === 0,
      JSON.stringify([o.pushes.length, o.errs]));
    await o.ctx.close();
  } finally {
    await browser.close();
  }
  console.log(failed === 0 ? 'all checks passed' : failed + ' CHECK(S) FAILED');
  process.exit(failed === 0 ? 0 : 1);
})();

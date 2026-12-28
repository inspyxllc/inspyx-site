// Self-checks for the automatic emails page (/emails, 2026-11-23). The sync and automation-preview functions are
// stood in for: nothing reaches a server. Checked against the server's twin rules (inspyx-mobile automation_rules.dart).
//
// usage: node tools/serve.js &   then   node tools/check_emails.js   (URL=http://localhost:4174/ for another port)
const playwright = require('playwright');
const base = (process.env.URL || 'http://localhost:4173/').replace(/\/+$/, '');
const ME = '11111111-1111-4111-8111-111111111111';
let failed = 0;
const ok = (name, pass, detail) => { if (!pass) failed++; console.log((pass ? 'PASS  ' : 'FAIL  ') + name + (pass || detail === undefined ? '' : '  [' + detail + ']')); };
const WHEN = { booking_confirmed: ['now'], booking_rescheduled: ['now'], sign_and_pay: ['3d', '2d', '1d'], day_before: ['1d', '2d', 'same_day'], review_request: ['right_after', '1d', '3d'] };
const ROLES = ['client', 'buyer_agent', 'listing_agent'];
function rowProblem(d) {
  if (d.id !== 'automation' || d.ownerAccountId !== ME || !Number.isInteger(d.updatedAt) || d.deletedAt !== null) return 'shape';
  if (d.design !== 'bold_1') return 'design';
  if (d.brandColor !== null && !/^#[0-9a-fA-F]{6}$/.test(d.brandColor)) return 'color';
  for (const [id, m] of Object.entries(d.messages || {})) {
    if (!WHEN[id]) return 'unknown_message';
    if (typeof m.on !== 'boolean' || !WHEN[id].includes(m.when)) return 'when ' + id;
    if (!Array.isArray(m.to) || m.to.some((r) => !ROLES.includes(r)) || new Set(m.to).size !== m.to.length) return 'to ' + id;
  }
  return null;
}
// An old email as the server reads it: its words with our blanks, one thing to decide, and its look.
const LOOK = { v: 1, page: '#ffffff', card: '#ffffff', text: '#222222', heading: '#222222', link: '#7a3b12', font: 'georgia', size: 15, width: 600, radius: 0, top: null, logo: null,
  button: { bg: '#7a3b12', ink: '#ffffff', radius: 4, align: 'left', full: false }, sign: ['**Dave Rivera**', 'Rivera Inspections'], foot: null };
const ASK = '\ue020', A0 = '\ue100';
const OLD = { kind: 'booking_confirmed', sure: true, subject: 'All set for {{date}}', body: 'Hey {{client_first_name}},\n\n**You are on** for {{date}} at {{time}}, {{address}}.\n\n' + ASK + A0 + '\n\n- Leave the gate unlocked\n- Bring [our list](https://rivera.example/list)\n\n[Sign here]({{link}})\n\nCheers,',
  watch: [], asks: [{ id: 0, say: 'code', hit: '4471', text: 'Lockbox code: 4471.', pick: 'drop', keep: 'Lockbox code: 4471.', blank: '' }], swaps: [{ from: 'Dana', to: '{{client_first_name}}' }], left: [{ what: 'Kristen Vollmer', why: 'agent' }],
  look: LOOK, reviewUrl: '', template: false, logoMissing: false };
async function open(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const signIn = o.member
    ? { access: 'a', renew: 'r', ends: Date.now() + 3600e3, id: o.member.role === 'inspector' ? '22222222-2222-4222-8222-222222222222' : ME, org: ME, email: o.member.role + '@example.com', member: o.member }
    : { access: 'a', renew: 'r', ends: Date.now() + 3600e3, id: ME, email: 'dave@example.com' };
  // Every frame runs this; the email's sandboxed frame has no storage (and must not), so it is skipped there.
  await ctx.addInitScript((s) => { try { localStorage.setItem('inspyx.signin', JSON.stringify(s)); } catch (e) { /* the sandboxed frame */ } }, signIn);
  const page = await ctx.newPage();
  const errs = [], pushes = [], previews = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.route('**/functions/v1/sync', async (r) => { const b = JSON.parse(r.request().postData() || '{}'); (b.push || []).forEach((x) => pushes.push(x)); if (o.slow && (b.push || []).length) await new Promise((d) => setTimeout(d, o.slow)); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ rows: o.rows || [], next: null, more: false }) }); });
  await page.route('**/functions/v1/automation-preview', (r) => { previews.push(JSON.parse(r.request().postData() || '{}')); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ subject: 'Subject <b>x</b>', html: o.html === undefined ? '<p>x</p>' : o.html, text: 'Line one\n\nLine two' }) }); });
  // The inspector's own emails: what is kept (its look), and the reading of one.
  const asked = [];
  let look = o.look || null, inbox = o.inbox || [];
  await page.route('**/functions/v1/email-bring', async (r) => {
    const b = JSON.parse(r.request().postData() || '{}'); asked.push(b);
    if (o.slowBring && b.action !== 'get') await new Promise((d) => setTimeout(d, o.slowBring));
    if (o.failAs && b.as) return r.fulfill({ status: 503, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' });
    const send = (status, body) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (b.action === 'read') { if (o.unread) return send(400, { error: o.unread }); return send(200, { email: Object.assign({}, OLD, o.email || {}, b.as ? { kind: b.as, sure: true } : {}) }); }
    if (b.action === 'look') { look = b.look; return send(200, { look }); }
    if (b.action === 'drop') { inbox = inbox.filter((m) => m.id !== b.id); return send(200, { result: 'dropped' }); }
    send(200, { look, address: 'rivera+emails@book.gablewalk.com', inbox, turned: o.turned, standard: { booking_confirmed: { subject: 'You\'re booked: {{date}} at {{time}}', body: 'Hi {{client_first_name}},\n\nStandard words for {{address}}.' } } });
  });
  // Inspyx's stored logo (the only pictures the frame may show), and any other address, counted.
  const away = [];
  await page.route('https://btxlrfvqifnrnxffohsz.supabase.co/storage/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') }));
  await page.route('https://evil.example/**', (r) => { away.push(r.request().url()); r.abort(); });
  await page.goto(base + '/emails');
  await page.waitForSelector('[data-list]:not([hidden])', { timeout: 8000 });
  return { ctx, page, errs, pushes, previews, away, asked };
}
(async () => {
  const browser = await playwright.chromium.launch();
  try {
    let o = await open(browser, {});
    const first = await o.page.evaluate(() => [...document.querySelectorAll('[data-msg]')].map((li) => [li.dataset.msg, li.querySelector('[data-on]').checked, li.querySelector('[data-when]').value, [...li.querySelectorAll('[data-who] input')].filter((i) => i.checked).map((i) => i.value).join('+')]));
    ok('no row yet: the five messages, as the app\'s defaults', JSON.stringify(first) === JSON.stringify([['booking_confirmed', true, 'now', 'client+buyer_agent'], ['booking_rescheduled', true, 'now', 'client+buyer_agent'], ['sign_and_pay', true, '2d', 'client'], ['day_before', true, '1d', 'client+buyer_agent+listing_agent'], ['review_request', true, 'right_after', 'client']]), JSON.stringify(first));
    await o.page.locator('[data-msg="day_before"] [data-on]').uncheck({ force: true });
    await o.page.waitForTimeout(300);
    await o.page.locator('[data-msg="sign_and_pay"] [data-when]').selectOption('3d');
    await o.page.waitForTimeout(300);
    await o.page.locator('[data-msg="review_request"] [data-who] input[value="buyer_agent"]').check();
    await o.page.waitForTimeout(300);
    const last = o.pushes[o.pushes.length - 1];
    ok('three changes in a row: each sent whole, and the last holds all three (none lost before the echo)', o.pushes.length === 3 && last.data.messages.day_before.on === false && last.data.messages.sign_and_pay.when === '3d' && JSON.stringify(last.data.messages.review_request.to) === '["client","buyer_agent"]', JSON.stringify(last && last.data.messages));
    ok('every row sent is one the server\'s rules keep', o.pushes.every((p) => p.kind === 'automation_settings' && p.id === 'automation' && rowProblem(p.data) === null), o.pushes.map((p) => rowProblem(p.data)).join(','));
    for (const [url, good] of [['https://g.page/r/abc/review', true], ['https://search.google.com/local/writereview?placeid=x', true], ['http://g.page/r/abc', false], ['https://evil.example/g.page', false], ['https://notgoogle.com/x', false], ['https://g.page/r/a b', false]]) {
      const before = o.pushes.length;
      await o.page.fill('[data-review-url]', url);
      await o.page.click('[data-review-save]');
      await o.page.waitForTimeout(300);
      const sent = o.pushes.length > before;
      ok('the review link ' + url + (good ? ' is kept' : ' is refused, said, and never sent'), good ? sent && o.pushes[o.pushes.length - 1].data.googleReviewUrl === url : !sent && await o.page.isVisible('[data-review-bad]'));
    }
    await o.page.click('[data-msg="booking_confirmed"] summary');
    await o.page.waitForTimeout(500);
    const pv = await o.page.evaluate(() => ({ s: document.querySelector('[data-msg="booking_confirmed"] [data-mail-subject]').textContent, html: document.querySelector('[data-msg="booking_confirmed"] [data-mail-subject]').innerHTML }));
    ok('the preview asks for the client\'s email and shows its words as text, never as markup', o.previews.some((p) => p.messageId === 'booking_confirmed' && p.role === 'client') && pv.s === 'Subject <b>x</b>' && pv.html.includes('&lt;b&gt;'), JSON.stringify(pv));
    ok('no errors in the console', o.errs.length === 0, o.errs.join(' | '));
    await o.ctx.close();
    // Two quick changes while the first save is still on its way (Codex on #77): both kept, in order.
    o = await open(browser, { slow: 600 });
    await o.page.locator('[data-msg="day_before"] [data-on]').uncheck({ force: true });
    await o.page.locator('[data-msg="sign_and_pay"] [data-when]').selectOption('1d');
    await o.page.waitForTimeout(1800);
    const both = o.pushes[o.pushes.length - 1];
    ok('two quick changes on a slow server: sent one after the other, the second holding the first', o.pushes.length === 2 && both.data.messages.day_before.on === false && both.data.messages.sign_and_pay.when === '1d' && both.updated_at > o.pushes[0].updated_at, JSON.stringify(o.pushes.map((p) => [p.data.messages.day_before.on, p.data.messages.sign_and_pay.when])));
    ok('…and the page shows both', await o.page.evaluate(() => !document.querySelector('[data-msg="day_before"] [data-on]').checked && document.querySelector('[data-msg="sign_and_pay"] [data-when]').value === '1d'));
    await o.ctx.close();
    // A link typed, not yet saved, then another change: the typed link stays (Codex on #77).
    o = await open(browser, {});
    await o.page.fill('[data-review-url]', 'https://g.page/r/draft/review');
    await o.page.locator('[data-msg="day_before"] [data-on]').uncheck({ force: true });
    await o.page.waitForTimeout(500);
    await o.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await o.page.waitForTimeout(500);
    ok('a link typed and not saved survives another change and a pull', (await o.page.inputValue('[data-review-url]')) === 'https://g.page/r/draft/review', await o.page.inputValue('[data-review-url]'));
    await o.ctx.close();
    // Wording written on the phone is kept as it is.
    const row = { kind: 'automation_settings', id: 'automation', updated_at: 5, deleted_at: null, data: { id: 'automation', ownerAccountId: ME, design: 'bold_1', brandColor: '#0F766E', googleReviewUrl: null, messages: { sign_and_pay: { on: true, when: '1d', to: ['client'], subject: 'My subject', body: 'My words' } }, updatedAt: 5, deletedAt: null } };
    o = await open(browser, { rows: [row] });
    await o.page.locator('[data-msg="booking_confirmed"] [data-on]').uncheck({ force: true });
    await o.page.waitForTimeout(300);
    const kept = o.pushes[0] && o.pushes[0].data;
    ok('a change keeps the phone\'s own wording, color and settings', !!kept && kept.messages.sign_and_pay.subject === 'My subject' && kept.messages.sign_and_pay.body === 'My words' && kept.messages.sign_and_pay.when === '1d' && kept.brandColor === '#0F766E' && kept.updatedAt > 5 && rowProblem(kept) === null, JSON.stringify(kept));
    await o.ctx.close();
    // The designed email (the rehearsal, round 2): the html the email function sends, in a sandboxed frame of its
    // own: its styles and Inspyx's stored logo show; nothing in it runs, loads from elsewhere, or opens.
    const MAIL = '<!doctype html><html><head><style>.hi{color:rgb(1,2,3)}</style><script>window.parent.hit=1<\/script></head>' +
      '<body style="margin:0;background:rgb(240,240,240)"><table role="presentation" width="100%"><tr><td>' +
      '<img data-logo src="https://btxlrfvqifnrnxffohsz.supabase.co/storage/v1/object/public/logos/a.png" width="56" height="56" alt="Rivera">' +
      '<script>document.body.setAttribute(\'data-ran\',\'1\')<\/script><p class="hi" data-hi>Hello Casey,</p><p data-own style="color:rgb(4,5,6)">Your inspection is booked.</p>' +
      '<img data-evil src="https://evil.example/x.png" onerror="document.body.setAttribute(\'data-hit\',\'1\')">' +
      '<a data-link href="https://inspyx.com/sign#preview" style="background:rgb(15,118,110);color:#fff">Sign and pay</a></td></tr></table></body></html>';
    o = await open(browser, { html: MAIL });
    await o.page.click('[data-msg="booking_confirmed"] summary');
    const frame = o.page.frameLocator('[data-msg="booking_confirmed"] [data-mail-designed] iframe');
    const shown = await frame.locator('[data-hi]').textContent({ timeout: 5000 }).catch(() => null);
    ok('the designed email shows, in a frame sandboxed to scripts only', shown === 'Hello Casey,' &&
      (await o.page.getAttribute('[data-msg="booking_confirmed"] [data-mail-designed] iframe', 'sandbox')) === 'allow-scripts', String(shown));
    const look = await frame.locator('body').evaluate((b) => ({
      hi: getComputedStyle(b.querySelector('[data-hi]')).color, own: getComputedStyle(b.querySelector('[data-own]')).color, bg: getComputedStyle(b).backgroundColor,
      logo: b.querySelector('[data-logo]').naturalWidth, evil: b.querySelector('[data-evil]').naturalWidth, hit: b.getAttribute('data-hit'),
      scripts: document.querySelectorAll('script:not([src])').length })).catch((e) => ({ e: String(e) }));
    ok('its own styles show (its style block and inline styles), and the stored logo', look.hi === 'rgb(1, 2, 3)' && look.own === 'rgb(4, 5, 6)' && look.bg === 'rgb(240, 240, 240)' && look.logo === 1, JSON.stringify(look));
    await o.page.waitForTimeout(300);
    ok('nothing in it runs or loads from elsewhere: no script kept, no handler run, no other address asked', look.scripts === 0 && look.hit === null && o.away.length === 0 &&
      (await o.page.evaluate(() => window.hit)) === undefined, JSON.stringify([look, o.away]));
    await frame.locator('[data-link]').click();
    await o.page.waitForTimeout(300);
    ok('a link in it opens nothing', (await frame.locator('[data-hi]').count()) === 1 && o.page.context().pages().length === 1);
    const fit = await o.page.$eval('[data-msg="booking_confirmed"] [data-mail-designed] iframe', (f) => parseInt(f.style.height, 10));
    ok('the frame fits the email (its height told)', fit >= 120 && fit < 420, String(fit));
    ok('the notes: the designed one, not the plain one; the plain words hidden', await o.page.isVisible('[data-msg="booking_confirmed"] [data-mail-note="designed"]') &&
      !(await o.page.isVisible('[data-msg="booking_confirmed"] [data-mail-note="plain"]')) && !(await o.page.isVisible('[data-msg="booking_confirmed"] [data-mail-text]')));
    if (process.env.SHOTS) await o.page.locator('[data-msg="booking_confirmed"]').screenshot({ path: process.env.SHOTS + '/emails-designed.png' });
    await o.ctx.close();
    // Its rules: the frame page may be framed by Inspyx only, show inline styles and the stored logo, run only its file;
    // /emails may frame its own pages and nothing else.
    const fr = await fetch(base + '/email-frame'), em = await fetch(base + '/emails');
    ok('the frame page\'s own rule', fr.headers.get('content-security-policy') === "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src https://btxlrfvqifnrnxffohsz.supabase.co data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self'" &&
      fr.headers.get('x-frame-options') === 'SAMEORIGIN', fr.headers.get('content-security-policy'));
    ok('/emails may frame only its own pages, and is framed by none', / frame-src 'self';/.test(em.headers.get('content-security-policy')) && /frame-ancestors 'none'/.test(em.headers.get('content-security-policy')) && em.headers.get('x-frame-options') === 'DENY', em.headers.get('content-security-policy'));
    // Booking confirmed with no agreement to sign: the preview asks for the email the sender makes then (toSign false);
    // with a live agreement, as before. Other messages never say.
    const legal = (idv, kind, deletedAt) => ({ kind: 'legal_documents', id: idv, updated_at: 2, deleted_at: deletedAt, data: { id: idv, ownerAccountId: ME, kind, title: 'T', body: 'B', createdAt: 1, updatedAt: 2, deletedAt } });
    for (const [label, rows, want] of [['no agreement', [], false], ['only a deleted agreement and a privacy notice', [legal('a1', 'agreement', 3), legal('p1', 'privacy', null)], false],
      ['a live agreement', [legal('a2', 'agreement', null)], undefined], ['someone else\'s agreement only', [Object.assign(legal('a3', 'agreement', null), { data: Object.assign(legal('a3', 'agreement', null).data, { ownerAccountId: 'other' }) })], false]]) {
      o = await open(browser, { rows });
      await o.page.click('[data-msg="booking_confirmed"] summary');
      await o.page.click('[data-msg="day_before"] summary');
      await o.page.waitForTimeout(400);
      const bc = o.previews.filter((p) => p.messageId === 'booking_confirmed').pop(), db = o.previews.filter((p) => p.messageId === 'day_before').pop();
      ok('the Booking confirmed preview, ' + label + ': ' + (want === false ? 'with nothing to sign' : 'as before'), !!bc && bc.toSign === want && !!db && !('toSign' in db), JSON.stringify([bc, db]));
      await o.ctx.close();
    }
    // No designed email (the function made none): the plain words, as before.
    o = await open(browser, { html: '' });
    await o.page.click('[data-msg="booking_confirmed"] summary');
    await o.page.waitForSelector('[data-msg="booking_confirmed"] [data-mail-text]:not([hidden])', { timeout: 5000 }).catch(() => null);
    ok('no designed email: the plain words and their note, no frame', (await o.page.textContent('[data-msg="booking_confirmed"] [data-mail-text]')) === 'Line one\n\nLine two' &&
      await o.page.isVisible('[data-msg="booking_confirmed"] [data-mail-note="plain"]') && (await o.page.locator('[data-msg="booking_confirmed"] iframe').count()) === 0 && o.errs.length === 0, o.errs.join(' | '));
    await o.ctx.close();

    // Inspector read-only, owner positive control (#160).
    o = await open(browser, { member: { role: 'inspector', money: true, members: 2, at: Date.now() } });
    const ro = await o.page.evaluate(() => ({
      notice: !document.querySelector('[data-role-ro]').hidden ? document.querySelector('[data-role-ro]').textContent.trim() : '',
      inputsDisabled: [...document.querySelectorAll('[data-eml] input, [data-eml] select')].every((el) => el.disabled),
      saveHidden: document.querySelector('[data-review-save]').hidden,
    }));
    await o.page.evaluate(() => {
      document.querySelector('[data-msg="day_before"] [data-on]').dispatchEvent(new Event('change', { bubbles: true }));
      document.querySelector('[data-review-save]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await o.page.waitForTimeout(250);
    await o.page.click('[data-msg="booking_confirmed"] summary');
    await o.page.waitForTimeout(300);
    ok('inspector: emails read-only (fields disabled, no Save, preview works, zero pushes)',
      ro.notice === 'Only the owner or office can change company settings.' && ro.inputsDisabled && ro.saveHidden && o.pushes.length === 0 && o.previews.length >= 1 && o.errs.length === 0,
      JSON.stringify([ro, o.pushes.length, o.previews.length, o.errs]));
    await o.ctx.close();

    o = await open(browser, { member: { role: 'owner', money: true, members: 2, at: Date.now() } });
    await o.page.locator('[data-msg="day_before"] [data-on]').uncheck({ force: true });
    await o.page.waitForTimeout(300);
    ok('owner positive control: no read-only notice, fields editable, change pushes automation_settings',
      !(await o.page.isVisible('[data-role-ro]')) && o.pushes.some((p) => p.kind === 'automation_settings' && p.data.messages.day_before.on === false) && o.errs.length === 0,
      JSON.stringify([o.pushes.length, o.errs]));
    await o.ctx.close();

    // ---- their own emails (2026-12-27) ----
    const paste = (p, html, text) => p.evaluate(([h, t]) => { const d = new DataTransfer(); d.setData('text/html', h); d.setData('text/plain', t); document.querySelector('[data-paste]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, [html, text]);
    o = await open(browser, { rows: [{ kind: 'automation_settings', id: 'automation', updated_at: 5, deleted_at: null, data: { id: 'automation', ownerAccountId: ME, design: 'bold_1', brandColor: null, googleReviewUrl: null, messages: { booking_confirmed: { on: true, when: 'now', to: ['client'], subject: null, body: null } }, updatedAt: 5, deletedAt: null } }] });
    await o.page.waitForSelector('[data-bring]:not([hidden])', { timeout: 5000 });
    ok('their own emails: the address to forward to is theirs', (await o.page.textContent('[data-address]')) === 'rivera+emails@book.gablewalk.com');
    ok('nothing was turned away: nothing is said of it', !(await o.page.isVisible('[data-turned="other"]')) && !(await o.page.isVisible('[data-turned="unproved"]')));
    await paste(o.page, '<p>Hey Dana</p>', 'Hey Dana');
    await o.page.waitForSelector('[data-step="review"]:not([hidden])', { timeout: 5000 });
    const read = o.asked.find((a) => a.action === 'read');
    ok('a pasted email is sent to be read as it was copied', !!read && /Hey Dana/.test(read.html || ''), JSON.stringify(read));
    await o.page.waitForTimeout(600);
    const pre = o.previews.filter((p) => p.look).pop();
    ok('it is previewed in its own words and look, before anything is saved', !!pre && pre.look.font === 'georgia' && o.pushes.length === 0 && !o.asked.some((a) => a.action === 'look'), JSON.stringify(pre || null));
    ok('one thing to decide is asked, once', (await o.page.locator('[data-asks-list] > li').count()) === 1);
    if (process.env.SHOTS) await o.page.locator('[data-bring]').screenshot({ path: process.env.SHOTS + '/emails-bring.png' });
    await o.page.click('[data-use]');
    await o.page.waitForSelector('[data-step="done"]:not([hidden])', { timeout: 5000 });
    const mine = o.pushes[o.pushes.length - 1].data.messages.booking_confirmed, want = 'Hey {{client_first_name}},\n\n**You are on** for {{date}} at {{time}}, {{address}}.\n\n- Leave the gate unlocked\n- Bring [our list](https://rivera.example/list)\n\n[Sign here]({{link}})\n\nCheers,';
    ok('used: the words are saved with every mark and blank as they were, the lockbox line gone', mine.body === want && mine.subject === 'All set for {{date}}' && mine.to.join() === 'client' && mine.on === true, JSON.stringify(mine));
    ok('…and so is the look, its signature with it', o.asked.some((a) => a.action === 'look' && a.look && a.look.sign[0] === '**Dave Rivera**'));
    ok('nothing of the page\'s own marks is in what was saved', !/[\ue000-\uf8ff]/.test(JSON.stringify(o.pushes)));
    await o.page.waitForSelector('[data-look]:not([hidden])', { timeout: 5000 });
    await o.page.click('[data-look-off]');
    await o.page.waitForTimeout(400);
    ok('the look can be taken off', o.asked[o.asked.length - 1].action === 'look' && o.asked[o.asked.length - 1].look === null && await o.page.isVisible('[data-look-back]'), JSON.stringify(o.asked[o.asked.length - 1]));
    await o.page.click('[data-look-back]');
    await o.page.waitForTimeout(400);
    ok('…and put back', o.asked.filter((a) => a.action === 'look').pop().look.font === 'georgia');
    ok('their own emails: no errors in the console', o.errs.length === 0, o.errs.join(' | '));
    await o.ctx.close();
    // The words of a message, emptied and typed in again: one line stays one line, whatever is bold or blank in it (Codex on #388).
    o = await open(browser, { slow: 700 });
    await o.page.waitForSelector('[data-bring]:not([hidden])', { timeout: 5000 });
    const card = o.page.locator('[data-msg="booking_confirmed"]');
    await card.locator('[data-edit] summary').click();
    const setBody = (html) => card.locator('[data-words] .emb-box').evaluate((b, h) => { b.innerHTML = h; b.dispatchEvent(new Event('input', { bubbles: true })); }, html);
    await setBody('Hello <b>client</b>, see <span data-blank="address">Address</span> soon.<br>Second line<br><br>After a gap<div>In its own line</div><div><br></div><div>Last</div>');
    await card.locator('[data-words-save]').click();
    await o.page.waitForTimeout(150);
    // …and typing on while the save is on its way: the newer words stay, and the next save takes them.
    await setBody('Typed while it saved');
    await o.page.waitForTimeout(1200);
    const sent = o.pushes.map((p) => p.data.messages.booking_confirmed.body);
    ok('words lying loose in the box are one line, broken only where the inspector broke it', sent[0] === 'Hello **client**, see {{address}} soon.\nSecond line\n\nAfter a gap\nIn its own line\n\nLast', JSON.stringify(sent));
    ok('words typed while a save is on its way are still there after it', (await card.locator('[data-words] .emb-box').textContent()) === 'Typed while it saved' && sent.length === 1, JSON.stringify(sent));
    await card.locator('[data-words-save]').click();
    await o.page.waitForTimeout(1200);
    ok('…and the next save takes them', o.pushes[o.pushes.length - 1].data.messages.booking_confirmed.body === 'Typed while it saved' && o.pushes.length === 2 && o.errs.length === 0, JSON.stringify([o.pushes.length, o.errs]));
    await o.ctx.close();
    // Another use picked on a slow connection: nothing can be saved under the old one meanwhile, and words already changed stay.
    o = await open(browser, { slowBring: 700 });
    await o.page.waitForSelector('[data-bring]:not([hidden])', { timeout: 5000 });
    await paste(o.page, '<p>Hey Dana</p>', 'Hey Dana');
    await o.page.waitForSelector('[data-step="review"]:not([hidden])', { timeout: 5000 });
    await o.page.locator('[data-step="review"] [data-words] .emb-box').evaluate((b) => { b.firstElementChild.textContent = 'My own first line'; b.dispatchEvent(new Event('input', { bubbles: true })); });
    await o.page.selectOption('[data-step="review"] [data-kind]', 'day_before');
    await o.page.click('[data-use]', { timeout: 300 }).catch(() => null);
    const during = o.pushes.length;
    await o.page.waitForTimeout(900);
    await o.page.click('[data-use]');
    await o.page.waitForSelector('[data-step="done"]:not([hidden])', { timeout: 5000 });
    const picked = o.pushes[o.pushes.length - 1].data.messages;
    ok('another use picked: nothing is saved under the old one while it is asked', during === 0 && o.pushes.length === 1 && picked.booking_confirmed.body === null, JSON.stringify([during, o.pushes.length, picked.booking_confirmed]));
    ok('…and the words already changed go to the new one', /^My own first line/.test(picked.day_before.body || ''), JSON.stringify(picked.day_before));
    // The signature, typed on while it saves.
    const sig = o.page.locator('[data-look] [data-sign] .emb-box'), typed = (t) => sig.evaluate((b, w) => { b.innerHTML = '<div>' + w + '</div>'; b.dispatchEvent(new Event('input', { bubbles: true })); }, t);
    await o.page.locator('[data-look-edit] summary').click();
    await typed('Dave, one'); await o.page.click('[data-sign-save]'); await o.page.waitForTimeout(150); await typed('Dave, two');
    await o.page.waitForTimeout(1000);
    ok('a signature typed on while it saves stays', (await sig.textContent()) === 'Dave, two' && o.asked.filter((a) => a.action === 'look').pop().look.sign[0] === 'Dave, one' && o.errs.length === 0, JSON.stringify([await sig.textContent(), o.errs]));
    // The signature saved and the look taken off at once: one after the other, and what came last holds.
    await o.page.evaluate(() => { document.querySelector('[data-sign-save]').click(); document.querySelector('[data-look-off]').click(); });
    await o.page.waitForTimeout(1800);
    ok('one change of the look at a time', o.asked.filter((a) => a.action === 'look').pop().look.sign[0] === 'Dave, two' && await o.page.isEnabled('[data-look-off]'));
    await o.page.click('[data-look-off]'); await o.page.waitForTimeout(1000);
    ok('…and taken off after it, it is off and can be put back', o.asked.filter((a) => a.action === 'look').pop().look === null && await o.page.isVisible('[data-look-back]'));
    await o.ctx.close();
    // Only the signature changed, then another use picked: it stays, and so does the choice about the look.
    o = await open(browser, {});
    await o.page.waitForSelector('[data-bring]:not([hidden])', { timeout: 5000 });
    await paste(o.page, '<p>Hey Dana</p>', 'Hey Dana');
    await o.page.waitForSelector('[data-step="review"]:not([hidden])', { timeout: 5000 });
    await o.page.locator('[data-step="review"] [data-sign] .emb-box').evaluate((b) => { b.innerHTML = '<div>Dave, mine</div>'; b.dispatchEvent(new Event('input', { bubbles: true })); });
    await o.page.selectOption('[data-step="review"] [data-kind]', 'day_before');
    await o.page.waitForTimeout(400);
    ok('a signature changed in the review stays when another use is picked', (await o.page.textContent('[data-step="review"] [data-sign] .emb-box')) === 'Dave, mine' && /^Hey/.test(await o.page.textContent('[data-step="review"] [data-words] .emb-box')));
    await o.ctx.close();
    // Read as "sign and pay" with a pay link of its own, changed, then picked for an email that has one link only.
    o = await open(browser, { email: { kind: 'sign_and_pay', body: 'Please [sign]({{link}}).\n\nYou can [pay online]({{pay_link}}) too.', asks: [] } });
    await o.page.waitForSelector('[data-bring]:not([hidden])', { timeout: 5000 });
    await paste(o.page, '<p>Hey Dana</p>', 'Hey Dana');
    await o.page.waitForSelector('[data-step="review"]:not([hidden])', { timeout: 5000 });
    await o.page.locator('[data-step="review"] [data-words] .emb-box').evaluate((b) => { b.insertAdjacentHTML('beforeend', '<div>See you soon</div>'); b.dispatchEvent(new Event('input', { bubbles: true })); });
    await o.page.selectOption('[data-step="review"] [data-kind]', 'day_before');
    await o.page.waitForTimeout(400);
    await o.page.click('[data-use]');
    await o.page.waitForSelector('[data-step="done"]:not([hidden])', { timeout: 5000 });
    const onelink = o.pushes[o.pushes.length - 1].data.messages.day_before.body || '';
    ok('a pay link of its own becomes the one link of an email that has no other', /\[pay online\]\(\{\{link\}\}\)/.test(onelink) && /See you soon/.test(onelink) && !/pay_link/.test(onelink), onelink);
    await o.ctx.close();
    o = await open(browser, { failAs: true });
    await o.page.waitForSelector('[data-bring]:not([hidden])', { timeout: 5000 });
    await paste(o.page, '<p>Hey Dana</p>', 'Hey Dana');
    await o.page.waitForSelector('[data-step="review"]:not([hidden])', { timeout: 5000 });
    await o.page.selectOption('[data-step="review"] [data-kind]', 'day_before');
    await o.page.waitForTimeout(400);
    ok('another use that could not be asked: said, and the email is still there under the first', await o.page.isVisible('[data-step="review"]') && await o.page.isVisible('[data-use-bad]') && (await o.page.inputValue('[data-step="review"] [data-kind]')) === 'booking_confirmed');
    await o.ctx.close();
    // Nothing to read: said, and the page is where it was.
    o = await open(browser, { unread: 'empty' });
    await o.page.waitForSelector('[data-bring]:not([hidden])', { timeout: 5000 });
    await paste(o.page, '<img src="x">', ' ');
    await o.page.waitForSelector('[data-bring-bad="empty"]:not([hidden])', { timeout: 5000 }).catch(() => null);
    ok('an email of no words: said, and nothing saved', await o.page.isVisible('[data-bring-bad="empty"]') && await o.page.isVisible('[data-step="start"]') && o.pushes.length === 0);
    await o.ctx.close();
    // A forwarded email that wasn't let in: said, with where to send it from. Only ever as text.
    o = await open(browser, { turned: { why: 'other', from: 'dave.home<i>@mail.example', own: ['dave@example.com', 'office@rivera.example'] } });
    await o.page.waitForSelector('[data-turned="other"]:not([hidden])', { timeout: 5000 }).catch(() => null);
    const away = (await o.page.innerText('[data-turned="other"]')).trim();
    ok('an email from another address: said, with whose it was and which are let in', away === 'An email from dave.home<i>@mail.example was turned away. Only your own address is let in. Forward it from dave@example.com or office@rivera.example, or paste it instead.' && !(await o.page.isVisible('[data-turned="unproved"]')), away);
    if (process.env.SHOTS) await o.page.locator('[data-bring]').screenshot({ path: process.env.SHOTS + '/emails-turned.png' });
    await o.ctx.close();
    o = await open(browser, { turned: { why: 'unproved', from: 'dave@example.com', own: ['dave@example.com'] } });
    await o.page.waitForSelector('[data-turned="unproved"]:not([hidden])', { timeout: 5000 }).catch(() => null);
    ok('one that says it is theirs and can\'t be proved: said, and to paste it', await o.page.isVisible('[data-turned="unproved"]') && !(await o.page.isVisible('[data-turned="other"]')));
    await o.ctx.close();
    // Only the owner or the office brings emails in.
    o = await open(browser, { member: { role: 'inspector', money: true, members: 2, at: Date.now() }, look: LOOK });
    await o.page.waitForTimeout(500);
    ok('inspector: nothing to bring in or change', !(await o.page.isVisible('[data-bring]')) && !(await o.page.isVisible('[data-look-off]')) && !(await o.page.isVisible('[data-edit]')), JSON.stringify([await o.page.isVisible('[data-bring]'), await o.page.isVisible('[data-look-off]')]));
    await o.ctx.close();
  } finally { await browser.close(); }
  console.log(failed === 0 ? 'all checks passed' : failed + ' CHECK(S) FAILED');
  process.exit(failed === 0 ? 0 : 1);
})();

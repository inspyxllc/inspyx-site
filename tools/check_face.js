// Self-checks for who comes, by face and name (assets/face.js), on the three pages a client opens: /c, /sign and a
// booking page's "You're booked". NOTHING REAL IS ASKED: every answer and photo is a stand-in made here, under the
// pages' own rules about what may load (tools/serve.js sends vercel.json's).
// usage: node tools/serve.js &   then   node tools/check_face.js      (Safari's engine: BROWSER=webkit)
// SHOTS=<folder> also saves a picture of each page; FACE=<jpg> is the photo used.
const fs = require('fs');
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const url = (process.env.URL || 'http://localhost:4173').replace(/\/$/, '');
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const PHOTO = SERVER + '/storage/v1/object/sign/business-media/o/headshot/f.jpg?token=made-up';
const ELSEWHERE = 'https://evil.example/storage/v1/object/sign/business-media/o/headshot/f.jpg';
const WRONG_FOLDER = SERVER + '/storage/v1/object/public/reports/f.jpg';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const face = process.env.FACE ? fs.readFileSync(process.env.FACE) : PNG;
const CO = 'Rivera Home Inspections', NAME = 'Daniel Reyes';
const T0 = Date.UTC(2026, 11, 2, 14);
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (!cond && extra !== undefined ? '  [' + extra + ']' : '')); };

const PAGES = {
  client: {
    path: '/c#' + 'C'.repeat(11) + 'd'.repeat(11), name: '.who b',
    answer: (who) => ({ state: 'open', client: { name: 'Maria Lopez' },
      job: { starts_at: '2026-12-02T14:00:00.000Z', ends_at: '2026-12-02T17:00:00.000Z', time_zone: 'America/New_York', address: ['1428 Maple Grove Ln', 'Miramar, FL 33025'],
        company: { name: CO, phone: '+1 (305) 555-0100' }, inspector: { license: '', ...who } },
      steps: { sign: { state: 'signed', signed_at: '2026-11-28T15:00:00.000Z', signer_name: 'Maria Lopez' }, pay: { state: 'paid', amount_due_cents: 0, total_cents: 45000 },
        report: { state: 'waiting', published_at: null, waiting_for: [], counts: null } } }),
  },
  sign: {
    path: '/sign#3f2504e0-4f89-41d3-9a0c-0305e82c3301.' + 'S'.repeat(22), name: '[data-face-name]',
    answer: (who) => ({ state: 'open', title: 'Agreement', text: 'INSPECTION AGREEMENT\nI agree to the scope. [Initials]', textSha256: 'ab'.repeat(32), initials: 1,
      inspector: { company: CO, name: who.name || null, photo: who.photo || null },
      booking: { startsAt: T0, endsAt: T0 + 10800000, timeZone: 'America/New_York', address: '1428 Maple Grove Ln, Miramar, FL 33025', services: ['Home inspection'], totalCents: 45000 } }),
  },
  booked: {
    path: '/book/rivera?paid=cs_test_1', name: '[data-face-name]',
    answer: (who, body) => body.action === 'page'
      ? { state: 'open', timeZone: 'America/New_York', inspector: { name: 'Marco Rivera', company: CO }, questions: [], length: 180,
          services: [{ id: 'home', name: 'Full home inspection', description: '', feeCents: 45000, minutes: 180, parentId: null, asks: [] }], days: [{ date: '2026-12-02', times: [T0] }] }
      : { state: 'booked', startsAt: T0, endsAt: T0 + 10800000, paidCents: 0, totalCents: 45000, ...(who.name ? { inspector: who } : {}) },
  },
};

async function open(browser, kind, who, o = {}) {
  const page = await (await browser.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: 2, locale: 'en-US', timezoneId: 'America/New_York' })).newPage();
  page.setDefaultTimeout(8000);
  const asked = [], errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await page.route((u) => !u.href.startsWith(url) && !/^(data|blob):/.test(u.href), async (route) => {
    const u = route.request().url();
    if (u.startsWith(SERVER + '/functions/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'accept, content-type' },
        body: JSON.stringify(PAGES[kind].answer(who, JSON.parse(route.request().postData() || '{}'))) });
    }
    asked.push(u);
    return o.broken ? route.fulfill({ status: 400, body: '{}' }) : route.fulfill({ status: 200, contentType: 'image/jpeg', body: face });
  });
  await page.goto(url + PAGES[kind].path);
  await page.waitForSelector(kind === 'booked' ? '[data-state="booked"]:not([hidden])' : kind === 'sign' ? '[data-state="open"]:not([hidden])' : '.who b');
  await page.waitForTimeout(300);
  const box = page.locator('[data-face]');
  return { page, asked, errs, photo: await box.locator('img').count(), said: (await box.textContent()).trim(), row: await page.locator('[data-who]').isVisible(), name: (await page.locator(PAGES[kind].name).first().textContent()).trim() };
}

(async () => {
  const browser = await engine.launch();
  for (const kind of Object.keys(PAGES)) {
    const run = async (label, who, o, want) => {
      let t;
      try { t = await open(browser, kind, who, o); } catch (e) { return ok(kind + ', ' + label, false, String(e.message).split('\n')[0]); }
      const got = { photo: t.photo, said: t.said, row: t.row, asked: t.asked.length, errs: t.errs.length };
      ok(kind + ', ' + label, Object.keys(want).every((k) => k === 'name' ? t.name === want.name : got[k] === want[k]) && t.errs.length === 0, JSON.stringify({ ...got, name: t.name, e: t.errs }));
      if (process.env.SHOTS && o.shot) await t.page.screenshot({ path: process.env.SHOTS + '/web-' + kind + '-' + o.shot + '.png' });
      await t.page.context().close();
    };
    await run('a photo: the face, in place of the initials', { name: NAME, photo: PHOTO }, { shot: 'after' }, { photo: 1, said: '', row: true, asked: 1, name: NAME });
    await run('no photo: their initials, and nothing asked for', { name: NAME, photo: '' }, { shot: 'initials' }, { photo: 0, said: 'DR', row: true, asked: 0, name: NAME });
    await run('a photo that will not open: their initials, never a broken picture', { name: NAME, photo: PHOTO }, { broken: true }, { photo: 0, said: 'DR', row: true, asked: 1 });
    await run('a photo from another site: never asked for', { name: NAME, photo: ELSEWHERE }, {}, { photo: 0, said: 'DR', asked: 0 });
    await run('a picture from another folder: never asked for', { name: NAME, photo: WRONG_FOLDER }, {}, { photo: 0, said: 'DR', asked: 0 });
    await run('a name that is markup stays words', { name: '<img src=x onerror=alert(1)> Reyes', photo: '' }, {}, { photo: 0, row: true, name: '<img src=x onerror=alert(1)> Reyes' });
    // Nobody settled on yet: the client page names the company, as it always did; the other two say nothing of a person.
    await run('nobody settled on yet: no person is named', { name: '', photo: PHOTO }, { shot: 'before' }, kind === 'client' ? { photo: 0, name: CO, asked: 0 } : { photo: 0, row: false, asked: 0 });
  }
  await browser.close();
  console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nALL CHECKS PASSED');
  process.exit(failed ? 1 : 0);
})();

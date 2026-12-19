// Regression checks for Web Portal Sweep W-01..W-09 (2026-12-06):
// Office staff dashboard/calendar/people/booking/new/profile, invite signup context,
// public booking 409 visibility, unconverted bookings on /inspections, live lock badges on /reports,
// and owner-only setup checklist.
// usage: node tools/serve.js &  then  node tools/check_web_portal_fixes.js
const playwright = require('playwright');

const HOME = (process.env.URL || 'http://localhost:4173').replace(/\/$/, '');
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const ORG = '998106ef-0520-4505-b3d0-a4c5019bc521';
const OFFICE = '49e14a71-07d8-4514-9655-5d2d4753f2b8';
const INVITE_KEY = 'AbCdEfGhIjKlMnOpQrStUv';

let failed = 0;
const ok = (name, cond, extra) => {
  if (!cond) failed++;
  console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : ''));
};

function makeSignin(role, money, id = role === 'owner' ? ORG : OFFICE) {
  return JSON.stringify({
    access: 'tok-test',
    renew: 'ren-test',
    ends: Date.now() + 3600_000,
    id,
    org: ORG,
    email: role === 'owner' ? 'owner@example.com' : 'office@example.com',
    member: { role, money, members: 2, at: Date.now() },
  });
}

async function openMocked(browser, { signin, routes, pathUrl }) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const calls = [];
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e)));
  await page.addInitScript((s) => {
    if (s) localStorage.setItem('inspyx.signin', s);
    else localStorage.removeItem('inspyx.signin');
  }, signin || null);
  await page.route('**/*', async (route) => {
    const u = route.request().url();
    if (u.startsWith(HOME)) return route.continue();
    if (u.startsWith(SERVER + '/functions/v1/')) {
      const fn = u.slice((SERVER + '/functions/v1/').length).split('?')[0];
      let body = null;
      try { body = route.request().postDataJSON(); } catch (_) {}
      calls.push({ fn, body });
      const handler = routes[fn];
      if (!handler) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'unmocked:' + fn }) });
      const [status, json] = handler(body || {});
      return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(json) });
    }
    if (u.startsWith(SERVER + '/auth/v1/user')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: OFFICE, user_metadata: {} }) });
    }
    return route.abort();
  });
  await page.goto(HOME + pathUrl, { waitUntil: 'networkidle' });
  await page.waitForTimeout(350);
  return { ctx, page, calls, errors };
}

(async () => {
  const browser = await playwright.chromium.launch();
  try {
    const DEC9 = Date.UTC(2026, 11, 9, 14, 0);
    const BOOKING_ROW = {
      kind: 'bookings', id: '3fee5bc4-1287-432f-845a-42960b8d7022', updated_at: 100, deleted_at: null,
      data: {
        id: '3fee5bc4-1287-432f-845a-42960b8d7022', ownerAccountId: ORG, status: 'booked',
        startsAt: DEC9, endsAt: DEC9 + 3 * 3600_000,
        property: { street: '742 Evergreen Terrace', city: 'Hialeah', state: 'FL', zip: '33012' },
        client: { name: 'Web Booking Client', email: 'webclient@example.com', phone: '(305) 555-0199' },
        lines: [{ kind: 'service', name: 'Home inspection', cents: 42500 }],
        totalCents: 42500, notes: 'Gate code 1234',
      },
    };
    const PROFILE_ROW = {
      kind: 'inspector_profile', id: 'profile', updated_at: 100, deleted_at: null,
      data: {
        id: 'profile', ownerAccountId: ORG, inspectorName: '', licenseNumber: '',
        companyName: 'Sfl Inspections', companyPhone: '(888) 772-2919', companyEmail: 'office@example.com',
        updatedAt: 100,
      },
    };
    const CONTACT_ROW = {
      kind: 'inspector_contacts', id: 'c-1', updated_at: 100, deleted_at: null,
      data: {
        id: 'c-1', ownerAccountId: ORG, role: 'buyer_agent', name: 'Maria Agent',
        email: 'maria@realty.test', phone: '(305) 555-0188', company: 'Palm Realty',
        lastUsedAt: 100, createdAt: 100, updatedAt: 100, deletedAt: null,
      },
    };
    const SERVICE_ROW = {
      kind: 'price_services', id: 'svc-1', updated_at: 100, deleted_at: null,
      data: { id: 'svc-1', ownerAccountId: ORG, parentId: null, name: 'Full Home Inspection', feeCents: 0, minutes: 180, position: 0, createdAt: 1, updatedAt: 100, deletedAt: null },
    };
    const SETTINGS_ROW = {
      kind: 'booking_settings', id: 'booking', updated_at: 100, deleted_at: null,
      data: { id: 'booking', ownerAccountId: ORG, on: true, slug: 'sfl-inspections', timeZone: 'America/New_York', maxPerDay: 2, minNoticeHours: 24, daysAhead: 60, gapMinutes: 30, week: [{ day: 1, from: '08:00', to: '17:00' }], updatedAt: 100, deletedAt: null },
    };

    {
      const r = await openMocked(browser, {
        signin: makeSignin('office', false),
        pathUrl: '/today',
        routes: { needs: () => [200, { needs: [{ kind: 'bounced', ref: 'e-1', at: new Date().toISOString(), to_name: 'Sam Client', to_address: 'sam@bad.test', place: '999 Sweep Test Way', why: 'bounced' }] }] },
      });
      const text = await r.page.locator('main').innerText();
      ok('W-01/W-09 Office /today loads cleanly without setup checklist or $', r.errors.length === 0 && text.includes('Sam Client') && !(await r.page.locator('[data-setup]').isVisible()) && !(await r.page.locator('[data-setup-small]').isVisible()) && !text.includes('$') && !r.calls.some((c) => c.fn === 'payments'));
      await r.ctx.close();
    }

    {
      const r = await openMocked(browser, {
        signin: makeSignin('office', false),
        pathUrl: '/calendar#2026-12',
        routes: { sync: () => [200, { rows: [BOOKING_ROW], next: 'p1', more: false }] },
      });
      const text = await r.page.locator('main').innerText();
      ok('W-01 Office /calendar uses sync bookings only and shows New inspection', r.errors.length === 0 && !r.calls.some((c) => c.fn === 'inspection-sync') && text.includes('742 Evergreen Terrace') && (await r.page.locator('a[href="/new"]').first().isVisible()));
      await r.ctx.close();
    }

    {
      const r = await openMocked(browser, {
        signin: makeSignin('office', false),
        pathUrl: '/people',
        routes: { sync: () => [200, { rows: [CONTACT_ROW, BOOKING_ROW], next: 'p1', more: false }] },
      });
      const text = await r.page.locator('main').innerText();
      ok('W-01 Office /people shows contacts and booking clients without inspection-sync', r.errors.length === 0 && !r.calls.some((c) => c.fn === 'inspection-sync') && text.includes('Maria Agent') && text.includes('Web Booking Client'));
      await r.ctx.close();
    }

    {
      const r = await openMocked(browser, {
        signin: makeSignin('office', false),
        pathUrl: '/booking',
        routes: { sync: () => [200, { rows: [SETTINGS_ROW, PROFILE_ROW, SERVICE_ROW], next: 'p1', more: false }] },
      });
      const text = await r.page.locator('main').innerText();
      ok('W-01/W-08 Office /booking (money OFF) hides pay-timing and skips payments', r.errors.length === 0 && !(await r.page.locator('[data-pay-form]').isVisible()) && !r.calls.some((c) => c.fn === 'payments') && !text.includes('$'));
      await r.ctx.close();
    }

    {
      const r = await openMocked(browser, {
        signin: makeSignin('office', false),
        pathUrl: '/new',
        routes: {
          sync: () => [200, { rows: [SETTINGS_ROW, SERVICE_ROW], next: 'p1', more: false }],
          booking: () => [200, { state: 'check', quote: null, length: 180, warnings: [] }],
        },
      });
      await r.page.waitForTimeout(550);
      const text = await r.page.locator('main').innerText();
      ok('W-01 Office /new handles quote:null with 0 errors and 0 $', r.errors.length === 0 && text.includes('Full Home Inspection') && text.includes('About 3 h') && !text.includes('$'));
      await r.ctx.close();
    }

    {
      const r = await openMocked(browser, {
        signin: null,
        pathUrl: '/join#' + INVITE_KEY,
        routes: { team: () => [200, { state: 'open', company: 'Sfl Inspections', role: 'office', email: 'newstaff@example.com' }] },
      });
      await r.page.locator('a[href="/signup"]').click();
      await r.page.waitForURL(/\/signup$/);
      await r.page.waitForTimeout(350);
      const text = await r.page.locator('main').innerText();
      ok('W-03 /join -> /signup shows invite banner, prefills email, hides paid plan', r.errors.length === 0 && text.includes('Sfl Inspections') && text.includes('office staff') && (await r.page.locator('#signup-email').inputValue()) === 'newstaff@example.com' && !(await r.page.locator('[data-create] .want-group').isVisible()) && !text.includes('$54.95'));
      await r.ctx.close();
    }

    {
      const r = await openMocked(browser, {
        signin: null,
        pathUrl: '/book/sfl-inspections',
        routes: {
          booking: (b) => {
            if (b.action === 'page') return [200, { state: 'open', timeZone: 'America/New_York', inspector: { name: 'Pat Rivera', company: 'Rivera Inspections' }, services: [{ id: 'home', name: 'Home inspection', description: '', feeCents: 42500, minutes: 180, parentId: null, asks: [] }], questions: [], days: [{ date: '2026-12-10', times: [DEC9 + 86400_000] }] }];
            if (b.action === 'quote') return [200, { quote: { lines: [{ kind: 'service', name: 'Home inspection', cents: 42500 }], totalCents: 42500 } }];
            if (b.action === 'times') return [200, { days: [{ date: '2026-12-10', times: [DEC9 + 86400_000] }] }];
            if (b.action === 'save') return [200, { draftKey: 'draft-1' }];
            if (b.action === 'book') return [409, { error: 'taken', days: [{ date: '2026-12-10', times: [] }] }];
            return [400, {}];
          },
        },
      });
      await r.page.locator('[data-days] button').first().click();
      await r.page.locator('[data-services] input').first().click();
      await r.page.fill('#bk-name', 'Test Client');
      await r.page.fill('#bk-email', 'client@test.com');
      await r.page.fill('#bk-street', '123 Main St');
      await r.page.fill('#bk-city', 'Hialeah');
      await r.page.fill('#bk-state', 'FL');
      await r.page.fill('#bk-zip', '33012');
      await r.page.waitForTimeout(250);
      await r.page.locator('[data-book]').click();
      await r.page.waitForTimeout(300);
      ok('W-04 /book surfaces 409 taken both at Step 1 and beside Book button', r.errors.length === 0 && (await r.page.locator('[data-say="taken"]').isVisible()) && (await r.page.locator('[data-book-say="taken"]').isVisible()));
      await r.ctx.close();
    }

    {
      const r = await openMocked(browser, {
        signin: makeSignin('owner', true),
        pathUrl: '/inspections',
        routes: {
          'inspection-sync': () => [200, { fields: [{ inspection: 'insp-1', entity: 'inspection', id: 'insp-1', field: 'title', value: '999 Sweep Test Way', at: 10, device: 'p' }], next: 1, more: false, now: Date.now() }],
          sync: () => [200, { rows: [BOOKING_ROW], next: 'p1', more: false }],
          'reports-sent': () => [200, { reports: [] }],
        },
      });
      await r.page.waitForTimeout(300);
      await r.page.locator('[data-list="items"] a.insp-booked').first().click();
      await r.page.waitForTimeout(200);
      const detail = await r.page.locator('[data-booking-detail]').innerText();
      ok('W-05 /inspections lists unconverted web bookings and opens detail card', r.errors.length === 0 && (await r.page.locator('[data-booking-detail]').isVisible()) && detail.includes('Web Booking Client') && detail.includes('Gate code 1234'));
      await r.ctx.close();
    }

    {
      const r = await openMocked(browser, {
        signin: makeSignin('owner', true),
        pathUrl: '/reports',
        routes: {
          'reports-sent': () => [200, { reports: [
            { inspection_id: 'i-open', address: '999 Sweep Test Way', locality: 'Hialeah, FL', published_at: new Date().toISOString(), locked: false, waiting_for: [], links: [], emails: [] },
            { inspection_id: 'i-both', address: '100 Both St', locality: 'Miami, FL', published_at: new Date().toISOString(), locked: true, waiting_for: ['sign', 'pay'], links: [], emails: [] },
            { inspection_id: 'i-sign', address: '200 Sign Ave', locality: 'Miami, FL', published_at: new Date().toISOString(), locked: true, waiting_for: ['sign'], links: [], emails: [] },
            { inspection_id: 'i-pay', address: '300 Pay Blvd', locality: 'Miami, FL', published_at: new Date().toISOString(), locked: true, waiting_for: ['pay'], links: [], emails: [] },
          ] }],
        },
      });
      const cards = await r.page.locator('.report').allInnerTexts();
      ok('W-06 /reports shows live lock status accurately', r.errors.length === 0 && !cards[0].includes('Locked') && cards[1].includes('Locked until signed and paid') && cards[2].includes('Locked until signed') && !cards[2].includes('and paid') && cards[3].includes('Locked until paid'));
      await r.ctx.close();
    }

    {
      const r = await openMocked(browser, {
        signin: makeSignin('office', false),
        pathUrl: '/profile',
        routes: { sync: () => [200, { rows: [PROFILE_ROW], next: 'p1', more: false }] },
      });
      ok('W-07 Office /profile hides inspector-only fields and shows company fields', r.errors.length === 0 && !(await r.page.locator('input[name="inspectorName"]').isVisible()) && !(await r.page.locator('input[name="licenseNumber"]').isVisible()) && !(await r.page.locator('[data-pic="signature"]').isVisible()) && !(await r.page.locator('[data-need-line]').isVisible()) && (await r.page.locator('input[name="companyName"]').inputValue()) === 'Sfl Inspections');
      await r.ctx.close();
    }
  } finally {
    await browser.close();
  }
  console.log(failed === 0 ? '\nall web portal regression checks passed' : '\n' + failed + ' FAILED');
  process.exit(failed ? 1 : 0);
})();

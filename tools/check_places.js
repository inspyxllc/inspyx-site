// Self-checks for the live Founding 10 & Early 100 spot-number counters and Your own AI (BYOAI) pricing visibility
// across /, /pricing, /founders, and /signup (2026-12-14).
// usage: node tools/serve.js &   then   node tools/check_places.js
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const url = process.env.URL || 'http://localhost:4173/';
const HOME = new URL(url).origin;

let failed = 0;
const ok = (name, cond, extra) => {
  if (!cond) failed++;
  console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : ''));
};

async function open(browser, where, opts) {
  const o = opts || {};
  const ctx = await browser.newContext({ viewport: { width: o.w || 390, height: 844 }, isMobile: (o.w || 390) < 700, hasTouch: (o.w || 390) < 700 });
  if (o.invite) {
    await ctx.addInitScript(() => {
      sessionStorage.setItem('inspyx.join', JSON.stringify({ key: 'AbCdEfGhIjKlMnOpQrStUv', at: Date.now() }));
    });
  }
  const page = await ctx.newPage();
  const errs = [], away = [], calls = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.route((u) => !u.href.startsWith(HOME) && !u.href.startsWith('data:'), (route) => {
    const reqUrl = route.request().url();
    if (o.invite && reqUrl.includes('/functions/v1/team')) {
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ state: 'open', company: 'Apex Inspections', role: 'inspector', email: 'new@apex.test' }) });
    }
    away.push(reqUrl);
    return route.abort();
  });
  await page.route(HOME + '/api/places', async (route) => {
    const req = route.request();
    calls.push({ method: req.method(), body: req.postData() });
    if (o.places === 'offline') return route.abort('failed');
    if (o.places === 'http500') return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"store"}' });
    const body = o.places || { founder_left: 10, founder_spots: 10, founder_next: 1, early_left: 100, early_spots: 100, early_next: 1 };
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto(url + where, { waitUntil: 'load' });
  await page.waitForTimeout(350);
  const state = await page.evaluate(() => {
    const pills = [...document.querySelectorAll('[data-places]')].map((el) => ({
      kind: el.getAttribute('data-places'),
      text: el.textContent.trim(),
      hidden: el.hidden,
      visible: el.getClientRects().length > 0,
      open: el.classList.contains('is-open'),
      full: el.classList.contains('is-full'),
    }));
    const groups = [...document.querySelectorAll('[data-places-group]')].map((g) => ({
      hidden: g.hidden,
      visible: g.getClientRects().length > 0,
    }));
    return { pills, groups, sw: document.documentElement.scrollWidth };
  });
  await ctx.close();
  return { errs, away, calls, state };
}

(async () => {
  const browser = await engine.launch();
  console.log('browser: ' + engine.name() + ' ' + browser.version());

  // 1. Default open state (Spot #1 of 10, Spot #1 of 100) across all 4 pages, phone + wide
  for (const [where, expectCount] of [['', 2], ['pricing', 3], ['founders', 1], ['signup', 4]]) {
    for (const w of [390, 1280]) {
      const r = await open(browser, where, { w });
      const label = '/' + where + ' @ ' + w;
      const posted = r.calls.length === 1 && r.calls[0].method === 'POST' && r.calls[0].body === '{"action":"places"}';
      const allOpen = r.state.pills.length === expectCount && r.state.pills.every((p) => !p.hidden && p.open && !p.full && (where === '' ? /^(10 of 10|100 of 100) spots left$/.test(p.text) : /Spot #1 of (10|100)/.test(p.text)));
      if (where === '') ok(label + ': home pills read exactly "10 of 10 spots left" / "100 of 100 spots left", early group visible', r.state.pills.map((p) => p.text).join(' | ') === '10 of 10 spots left | 100 of 100 spots left' && r.state.groups.length === 1 && r.state.groups[0].visible && !r.state.groups[0].hidden, JSON.stringify({ pills: r.state.pills.map((p) => p.text), groups: r.state.groups }));
      ok(label + ': fetches same-origin /api/places once, renders exact Spot #1 pills, no errors, no sideways scroll',
        posted && allOpen && r.errs.length === 0 && r.away.length === 0 && r.state.sw <= w,
        JSON.stringify({ calls: r.calls, pills: r.state.pills.map((p) => p.text), errs: r.errs, away: r.away, sw: r.state.sw }));
    }
  }

  // 2. Mid-run with a freed lower spot (#2 of 10 with 7 left, #13 of 100 with 88 left)
  {
    const mid = { founder_left: 7, founder_spots: 10, founder_next: 2, early_left: 88, early_spots: 100, early_next: 13 };
    const p = await open(browser, 'pricing', { places: mid });
    const texts = p.state.pills.map((x) => x.kind + ':' + x.text);
    ok('/pricing mid-run: shows exact next spot numbers (#2 of 10, 7 left; #13 of 100, 88 left)',
      texts.join(' | ') === 'founder:Spot #2 of 10 available now · 7 left | founder:Spot #2 of 10 available now · 7 left | early:Spot #13 of 100 available now · 88 left',
      texts.join(' | '));
    const h = await open(browser, '', { places: mid });
    const hTexts = h.state.pills.map((x) => x.text);
    ok('/ mid-run: shows founder (7 of 10 spots left) and early (88 of 100 spots left) pills',
      hTexts[0] === '7 of 10 spots left' && hTexts[1] === '88 of 100 spots left',
      JSON.stringify(hTexts));
  }

  // 3. Founding full, Early open
  {
    const fFull = { founder_left: 0, founder_spots: 10, founder_next: null, early_left: 42, early_spots: 100, early_next: 59 };
    const p = await open(browser, 'pricing', { places: fFull });
    const fPills = p.state.pills.filter((x) => x.kind === 'founder');
    const ePills = p.state.pills.filter((x) => x.kind === 'early');
    ok('/pricing founding full + early open: Founding pills show full, Early pill stays open at Spot #59',
      fPills.every((x) => x.full && !x.open && x.text === 'All 10 founding spots are taken') &&
      ePills.every((x) => x.open && !x.full && x.text === 'Spot #59 of 100 available now · 42 left'),
      JSON.stringify(p.state.pills));
  }

  // 4. Both full
  {
    const bothFull = { founder_left: 0, founder_spots: 10, founder_next: null, early_left: 0, early_spots: 100, early_next: null };
    const h = await open(browser, '', { places: bothFull });
    ok('/ both full: both pills switch to full text and muted state',
      h.state.pills.every((x) => x.full && !x.open && !x.hidden) &&
      h.state.pills[0].text === 'All 10 spots taken' &&
      h.state.pills[1].text === 'All 100 spots taken',
      JSON.stringify(h.state.pills));
  }

  // 5. Fail closed on offline, HTTP 500, and malformed data (e.g. left > 0 with null next)
  for (const [label, payload] of [['offline', 'offline'], ['http500', 'http500'], ['malformed', { founder_left: 5, founder_spots: 10, founder_next: null, early_left: -1, early_spots: 100, early_next: 1 }]]) {
    const r = await open(browser, 'pricing', { places: payload });
    ok('/pricing ' + label + ': fails closed with all pills hidden and no pageerror',
      r.state.pills.every((x) => x.hidden && !x.visible && x.text === '') && r.errs.filter((e) => e.startsWith('pageerror:')).length === 0,
      JSON.stringify({ pills: r.state.pills, errs: r.errs }));
  }

  // 6. Company invitee on /signup never sees paid spot counters even when /api/places succeeds
  {
    const r = await open(browser, 'signup', { invite: true });
    ok('/signup company invitee: paid counter pills remain visually hidden inside data-paid-only fieldset',
      r.state.pills.every((x) => !x.visible) && r.errs.length === 0 && r.away.length === 0,
      JSON.stringify({ visible: r.state.pills.map((x) => x.visible), errs: r.errs, away: r.away }));
  }

  // 7. BYOAI ($19.99/mo, $215/yr, /signup?want=ownai) visibly present on home page and /pricing hero + #own-ai
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load' });
    const home = await page.evaluate(() => {
      const w = document.getElementById('waitlist');
      const btn = w && w.querySelector('a[href="/signup?want=ownai"]');
      return { text: w ? w.textContent : '', btnText: btn ? btn.textContent.trim() : '' };
    });
    ok('/ home page #waitlist: shows BYOAI ($19.99/mo, $215/yr) and links directly to /signup?want=ownai',
      home.text.includes('$19.99/mo') && home.text.includes('$215/yr') && home.btnText === 'Your own AI ($19.99/mo)',
      JSON.stringify({ btnText: home.btnText }));
    await page.goto(url + 'pricing', { waitUntil: 'load' });
    const pricing = await page.evaluate(() => {
      const alt = document.querySelector('.hero-alt');
      const altLink = alt && alt.querySelector('a[href="#own-ai"]');
      const band = document.getElementById('own-ai');
      const bandBtn = band && band.querySelector('a[href="/signup?want=ownai"]');
      return {
        altText: alt ? alt.textContent.replace(/\s+/g, ' ').trim() : '',
        altLink: !!altLink,
        bandText: band ? band.textContent : '',
        bandBtn: bandBtn ? bandBtn.textContent.trim() : '',
      };
    });
    ok('/pricing: surfaces BYOAI ($19.99/mo) in hero linking to #own-ai, plus full #own-ai card ($19.99/mo, $215/yr)',
      pricing.altLink && pricing.altText.includes('$19.99 a month') && pricing.bandText.includes('$19.99') && pricing.bandText.includes('$215') && pricing.bandBtn === 'Start Your own AI plan',
      JSON.stringify({ altText: pricing.altText, bandBtn: pricing.bandBtn }));
    await ctx.close();
  }

  await browser.close();
  console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall places & BYOAI checks passed');
  process.exit(failed ? 1 : 0);
})();

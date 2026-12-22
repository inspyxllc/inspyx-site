// Self-checks for /connect-ai (Bring your own AI instructional guide) and its "Learn more" entry points
// across the public site and signed-in portal.
// usage: node tools/serve.js &   then   NODE_PATH=~/inspyx-lanes/tools/pw/node_modules node tools/check_connect_ai.js
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const url = (process.env.URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const HOME = new URL(url).origin;

let failed = 0;
const ok = (name, cond, extra) => {
  if (!cond) failed++;
  console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : ''));
};

async function open(browser, where, opts) {
  const o = opts || {};
  const ctx = await browser.newContext({
    viewport: { width: o.w || 390, height: o.h || 844 },
    isMobile: (o.w || 390) < 700,
    hasTouch: (o.w || 390) < 700,
  });
  const page = await ctx.newPage();
  const errs = [], away = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.route((u) => !u.href.startsWith(HOME) && !u.href.startsWith('data:'), (route) => {
    away.push(route.request().url());
    return route.abort();
  });
  const res = await page.goto(url + where, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  return { ctx, page, res, errs, away };
}

(async () => {
  const browser = await engine.launch();
  console.log('browser: ' + engine.name() + ' ' + browser.version());

  // 1. /connect-ai loads cleanly, zero errors, zero inline styles, responsive at 320/390/1280
  // The page's one inline data block (search markup, not script or style): exactly these, in this order.
  const LD = [['Organization', 'WebSite', 'TechArticle', 'SoftwareApplication', 'FAQPage', 'BreadcrumbList']];
  for (const w of [320, 390, 1280]) {
    const { ctx, page, res, errs, away } = await open(browser, 'connect-ai', { w });
    const r = await page.evaluate(() => {
      const small = [];
      for (const e of document.querySelectorAll('main a, main button')) {
        const b = e.getBoundingClientRect();
        if (b.width === 0 && b.height === 0) continue;
        if (b.height < 43.5 && !e.closest('p, li')) small.push(e.textContent.trim().slice(0, 24) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
      }
      return {
        h1: document.querySelector('h1') && document.querySelector('h1').textContent.trim(),
        mcp: document.querySelector('[data-copy-text]') && document.querySelector('[data-copy-text]').textContent.trim(),
        inline: document.querySelectorAll('[style], style, script:not([src]):not([type="application/ld+json"])').length,
        ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => (JSON.parse(s.textContent)['@graph'] || []).map((n) => n['@type'])),
        sw: document.documentElement.scrollWidth,
        iw: window.innerWidth,
        small,
      };
    });
    ok('/connect-ai @ ' + w + ': loads 200, zero errors/inline styles, the one markup block, no sideways scroll, buttons >= 44px',
      res.status() === 200 && errs.length === 0 && away.length === 0 && r.inline === 0 && JSON.stringify(r.ld) === JSON.stringify(LD) && r.sw <= w && r.small.length === 0 && r.mcp === 'https://gablewalk.com/mcp',
      JSON.stringify({ status: res.status(), errs, away, inline: r.inline, ld: r.ld, sw: r.sw, w, small: r.small }));
    await ctx.close();
  }

  // 2. Interactive app tabs (Claude / ChatGPT / Gemini) + keyboard navigation + hash deep-link
  {
    const { ctx, page } = await open(browser, 'connect-ai', { w: 1280 });
    const activePanel = () => page.evaluate(() => {
      const shown = [...document.querySelectorAll('[data-ai-panel]')].filter((p) => !p.hidden);
      return shown.map((p) => p.getAttribute('data-ai-panel')).join(',');
    });
    ok('default tab is Claude', (await activePanel()) === 'claude', await activePanel());
    await page.click('[data-ai-tab="chatgpt"]');
    ok('clicking ChatGPT switches to ChatGPT panel', (await activePanel()) === 'chatgpt', await activePanel());
    await page.focus('[data-ai-tab="chatgpt"]');
    await page.keyboard.press('ArrowRight');
    ok('ArrowRight switches to Gemini panel', (await activePanel()) === 'gemini', await activePanel());
    await ctx.close();

    const deep = await open(browser, 'connect-ai#gemini', { w: 390 });
    const deepPanel = await deep.page.evaluate(() => [...document.querySelectorAll('[data-ai-panel]')].filter((p) => !p.hidden).map((p) => p.getAttribute('data-ai-panel')).join(','));
    ok('/connect-ai#gemini opens directly on Gemini tab', deepPanel === 'gemini', deepPanel);
    await deep.ctx.close();
  }

  // 3. Verify "Learn more" links to /connect-ai exist on every BYO AI surface across public pages
  for (const [label, where, sel] of [
    ['Home #waitlist', '', '#waitlist a[href="/connect-ai"]'],
    ['Pricing hero + #own-ai', 'pricing', '#own-ai a[href="/connect-ai"]'],
    ['Signup page', 'signup', 'a[href="/connect-ai"]'],
    ['AI software answer page', 'ai-home-inspection-software', '#your-own-ai ~ p a[href="/connect-ai"]'],
    ['Support page', 'support', 'a[href="/connect-ai"]'],
  ]) {
    const { ctx, page, errs } = await open(browser, where, { w: 390 });
    const count = await page.locator(sel).count();
    ok(label + ' links to /connect-ai', count >= 1 && errs.length === 0, 'count=' + count + (errs.length ? ' errs=' + errs.join(';') : ''));
    await ctx.close();
  }

  await browser.close();
  console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})();

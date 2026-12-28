// A reload of the home page starts at the top; a link to a place, and the Back button, still work (2026-12-25).
// Run by tools/check_home.js; alone:  node tools/serve.js &  then  node tools/check_reload.js  (BROWSER=webkit too)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const at = (page) => page.evaluate(() => Math.round(scrollY));
const go = (page, y) => page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);

module.exports = async function (browser, url, ok) {
  await Promise.all([[1440, 900], [390, 844]].map(async ([w, h]) => {
    const name = 'reload ' + w + 'x' + h + ': ';
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url, { waitUntil: 'load' });
    await go(page, 3000); await sleep(500);
    const before = await at(page);
    await page.reload({ waitUntil: 'load' }); await sleep(900);
    ok(name + 'from far down, it starts at the top', before > 2500 && await at(page) === 0, before + ' then ' + await at(page));

    await go(page, 2500); await sleep(500);
    await page.goto(new URL('/pricing', url).href, { waitUntil: 'load' });
    await page.goBack({ waitUntil: 'load' }); await sleep(900);
    ok(name + 'the Back button still returns to the old place', Math.abs(await at(page) - 2500) < 60, String(await at(page)));

    /* the lowest place on the page that has a name and can be seen */
    const id = await page.evaluate(() => [...document.querySelectorAll('main [id], section[id], footer[id]')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().top + scrollY > 1500).map((e) => e.id).pop());
    const two = await ctx.newPage();
    await two.goto(url + '#' + id, { waitUntil: 'load' }); await sleep(900);
    const there = await at(two);
    ok(name + 'a link to a place opens there', !!id && there > 1000, id + ' ' + there);
    await two.reload({ waitUntil: 'load' }); await sleep(900);
    ok(name + 'and a reload there starts at the top', await at(two) === 0 && !(await two.evaluate(() => location.hash)), String(await at(two)));

    /* slow pictures: a visitor who scrolls while the reloaded page is still loading is never moved */
    await two.route(/\.(webp|png|jpg)/, async (r) => { await sleep(1500); r.continue().catch(() => {}); });
    await go(two, 3000); await sleep(400);
    await two.reload({ waitUntil: 'domcontentloaded' });
    await go(two, 700); await sleep(3500);
    ok(name + 'a scroll made while it loads is left alone', Math.abs(await at(two) - 700) < 60, String(await at(two)));
    /* reloaded, then left before it had loaded: Back still returns to the old place. Not in Safari's engine, which keeps
       the setting of before pagehide and opens at the top: accepted (2026-12-25), since giving it back sooner could pull
       a visitor down again while the page loads. */
    if (browser.browserType().name() !== 'webkit') {
      await two.reload({ waitUntil: 'domcontentloaded' });
      await go(two, 700); await sleep(300);
      await two.goto(new URL('/pricing', url).href, { waitUntil: 'domcontentloaded' });
      await two.unroute(/\.(webp|png|jpg)/);
      await two.goBack({ waitUntil: 'load' }); await sleep(900);
      ok(name + 'left before it had loaded, Back still returns there', Math.abs(await at(two) - 700) < 60, String(await at(two)));
    }
    ok(name + 'no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }));
};

if (require.main === module) {
  const playwright = require('playwright');
  let failed = 0;
  const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra && !cond ? '  [' + extra + ']' : '')); };
  (async () => {
    const browser = await playwright[process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'].launch();
    await module.exports(browser, process.env.URL || 'http://localhost:4173/', ok);
    await browser.close();
    console.log(failed ? failed + ' FAILED' : 'all passed');
    process.exit(failed ? 1 : 0);
  })().catch((e) => { console.error(e); process.exit(1); });
}

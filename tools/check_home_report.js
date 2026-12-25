// Self-checks for the home page's report on a phone, a tablet and a laptop (2026-12-25): the three play in turn, a
// visitor can take one over, and none of it leaks out: no step in the browser's history, no focus taken, nothing sent.
// usage: node tools/serve.js &   then   node tools/check_home_report.js      (URL=http://localhost:4174/ for another address)
const playwright = require('playwright');
const url = process.env.URL || 'http://localhost:4173/';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const WIDE = { viewport: { width: 1440, height: 900 } }, PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

(async () => {
  const b = await playwright.chromium.launch();
  const open = async (o) => {
    const { before, ...how } = o, c = await b.newContext(how);
    if (before) await before(c);
    const p = await c.newPage();
    p.bad = []; p.asked = []; p.posts = [];
    p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) p.bad.push(m.text()); });
    p.on('pageerror', (e) => p.bad.push(e.message));
    p.on('request', (q) => { p.asked.push(q.url()); if (q.method() === 'POST' && q.frame() !== p.mainFrame()) p.posts.push(q.url()); });
    await p.goto(url, { waitUntil: 'load' });
    await p.waitForTimeout(300);
    return p;
  };
  const go = (p) => p.evaluate(() => { const u = document.querySelector('.ag-stage'); scrollTo({ top: u.getBoundingClientRect().top + scrollY - 110, behavior: 'instant' }); });
  const on = (p) => p.evaluate(() => document.querySelector('.ag-show').getAttribute('data-on'));
  const until = async (p, f, arg, ms) => { try { await p.waitForFunction(f, arg, { timeout: ms || 6000 }); return true; } catch (e) { return false; } };
  const isOn = (k) => document.querySelector('.ag-show').getAttribute('data-on') === k;
  const frameOf = (p, k) => p.frames().find((f) => f.url().endsWith('/report-demo?d=' + k));

  const jobs = [
    async () => {   // plays through by itself, while the visitor's focus is somewhere else on the page
      const p = await open(WIDE);
      ok('nothing of it is asked for before the visitor scrolls', !p.asked.some((u) => /report-demo|sample-public/.test(u)));
      const steps = await p.evaluate(() => history.length);
      await go(p);
      await p.evaluate(() => { document.querySelector('.ag-go a').focus({ preventScroll: true }); window.lost = 0; document.querySelector('.ag-go a').addEventListener('blur', () => { window.lost++; }); });
      ok('the phone comes first', await on(p) === 'phone');
      ok('then the tablet', await until(p, isOn, 'tablet', 25000));
      ok('the tablet opens the first safety hazard', await (async () => { const f = frameOf(p, 'tablet'); try { await f.waitForSelector('.sheet-finding[open]', { timeout: 9000 }); return /5\.1/.test(await f.textContent('.sheet-finding[open]')); } catch (e) { return false; } })());
      ok('then the laptop', await until(p, isOn, 'laptop', 25000));
      ok('the laptop ends on the repair request\'s link, with the 850 dollar credit', await (async () => { const f = frameOf(p, 'laptop'); try { await f.waitForSelector('.rr-done', { timeout: 25000 }); return /\$850\.00/.test(await f.textContent('[data-rr-total]')); } catch (e) { return false; } })());
      ok('then the phone again', await until(p, isOn, 'phone', 9000));
      const r = await p.evaluate(() => ({ n: history.length, on: document.activeElement.className, y: Math.round(document.querySelector('.ag-stage').getBoundingClientRect().top), lost: window.lost }));
      ok('the browser\'s history has no new step', r.n === steps, r.n + '/' + steps);
      ok('the visitor\'s focus and place never moved', r.on.includes('btn') && r.y === 110, JSON.stringify(r));
      ok('no request was sent from inside a device', p.posts.length === 0, p.posts.join(' '));
      ok('no errors', p.bad.length === 0, p.bad.join(' | '));
    },
    async () => {   // a visitor's own hands, on a wide screen
      const p = await open(WIDE); await go(p); await p.waitForTimeout(1500);
      await p.click('.ag-pp'); await p.waitForTimeout(200);
      const f1 = frameOf(p, 'phone'), at = () => f1.evaluate(() => scrollY + ':' + !!document.querySelector('.demo-mail.is-gone'));
      const a1 = await at(); await p.waitForTimeout(2500);
      ok('Pause stops it', a1 === await at() && await p.getAttribute('.ag-pp', 'aria-label') === 'Play');
      await p.locator('.ag-cap .ag-pick').nth(1).click(); await p.waitForTimeout(1500);
      ok('a point under the stage brings its device forward, and it plays', await on(p) === 'tablet' && await p.getAttribute('.ag-pp', 'aria-label') === 'Pause');
      await p.click('.ag-try');
      ok('"Try it yourself" hands it over', await until(p, () => !!document.querySelector('.ag-tablet.is-mine iframe:not([inert])')));
      const f = frameOf(p, 'tablet');
      await f.click('.chip[data-filter="all"]'); await f.click('.row[data-finding="C3.1"]'); await p.waitForTimeout(600);
      ok('a finding opens under the visitor\'s own click', /Roof leak/.test(await f.textContent('.sheet-finding[open]')));
      await f.click('.sheet-finding[open] .ibtn[aria-label="Close"]'); await p.waitForTimeout(900);
      ok('and closes', !(await f.$('.sheet-finding[open]')));
      await p.waitForTimeout(5000);
      ok('it stays the visitor\'s: nothing moves on by itself', await on(p) === 'tablet');
      await p.mouse.move(720, 400); const y0 = await f.evaluate(() => scrollY); await p.mouse.wheel(0, 300);
      ok('the wheel scrolls the report', await f.waitForFunction((y) => scrollY > y, y0, { timeout: 6000 }).then(() => true, () => false));
      await p.click('.ag-pp'); await p.waitForTimeout(600);
      ok('Play takes it back', await p.evaluate(() => !document.querySelector('.is-mine') && document.querySelector('.ag-tablet iframe').hasAttribute('inert')));
      const at2 = await p.evaluate(() => { const b = document.querySelector('.ag-laptop').getBoundingClientRect(); return [b.right - 90, b.top + b.height / 2]; });
      await p.mouse.click(at2[0], at2[1]);
      ok('a click on a device behind brings it forward', await until(p, isOn, 'laptop'), await on(p));
      ok('no errors', p.bad.length === 0, p.bad.join(' | '));
    },
    async () => {   // a phone
      const p = await open(PHONE); await go(p); await p.waitForTimeout(1200);
      const seen = () => p.evaluate(() => [...document.querySelectorAll('.ag-t')].map((e) => getComputedStyle(e).visibility === 'visible').join());
      ok('on a phone one point stands at a time', await seen() === 'true,false,false', await seen());
      await p.locator('.ag-pick').nth(2).tap();
      ok('the small picture of a laptop brings the laptop and its point', await until(p, () => document.querySelector('.ag-show').getAttribute('data-on') === 'laptop' && [...document.querySelectorAll('.ag-t')].map((e) => getComputedStyle(e).visibility === 'visible').join() === 'false,false,true'), await on(p) + ' ' + await seen());
      const steps = await p.evaluate(() => history.length);
      await p.tap('.ag-try');
      const full = p.frameLocator('.ag-full iframe');
      await full.locator('.rr-add').first().waitFor({ timeout: 8000 });
      const box = await p.locator('.ag-full iframe').boundingBox();
      ok('"Try it yourself" opens the report at full size', box.width === 390 && box.height > 700, JSON.stringify(box));
      await full.locator('.rr-add').first().tap(); await full.locator('.rr-open').first().tap(); await p.waitForTimeout(500);
      ok('the repair request opens in it', await full.locator('.rr-sheet[open]').count() === 1);
      await p.locator('.ag-bar button').tap(); await p.waitForTimeout(300);
      ok('Close closes it, and the page is where it was', await p.evaluate(() => !document.querySelector('.ag-full') && Math.round(document.querySelector('.ag-stage').getBoundingClientRect().top) === 110));
      ok('no request was sent and no errors', p.posts.length === 0 && p.bad.length === 0, p.posts.concat(p.bad).join(' | '));
      ok('the history has no new step', await p.evaluate(() => history.length) === steps);
    },
    async () => {   // less motion, and no script
      const p = await open(Object.assign({ reducedMotion: 'reduce' }, WIDE)); await go(p); await p.waitForTimeout(2500);
      ok('with less motion asked for nothing plays or loads until asked', !p.asked.some((u) => /report-demo/.test(u)) && await p.getAttribute('.ag-pp', 'aria-label') === 'Play');
      await p.click('.ag-try');
      ok('and it can still be tried', await until(p, () => !!document.querySelector('.ag-phone.is-mine')));
      const q = await open(Object.assign({ javaScriptEnabled: false }, PHONE));
      const r = await q.locator('.ag-show').evaluate((e) => ({ pics: e.querySelectorAll('img').length, words: [...e.querySelectorAll('.ag-t')].filter((x) => getComputedStyle(x).visibility === 'visible').length, act: getComputedStyle(e.querySelector('.ag-act')).display }));
      ok('without the script: three pictures, all three points, no dead buttons', r.pics === 3 && r.words === 3 && r.act === 'none', JSON.stringify(r));
    },
    async () => {   // the report comes late, or not at all
      const slow = await open(Object.assign({ before: (c) => c.route('**/sample-public/report.json', async (r) => { await new Promise((d) => setTimeout(d, 17000)); await r.continue(); }) }, WIDE));
      await go(slow);
      ok('a report that takes 17 seconds still plays', await until(slow, () => !!document.querySelector('.ag-phone.is-ready'), null, 25000));
      const p = await open(Object.assign({ before: (c) => c.route('**/sample-public/report.json', (r) => r.abort()) }, WIDE));
      await go(p); await p.waitForTimeout(1500);
      ok('a report that cannot be had leaves the still picture and the button', await p.evaluate(() => !document.querySelector('.is-ready') && getComputedStyle(document.querySelector('.ag-try')).display !== 'none'));
      await p.click('.ag-try');
      ok('and "Try it yourself" goes to the sample report\'s own page', await p.waitForURL('**/sample', { timeout: 8000 }).then(() => true, () => false), p.url());
    },
    async () => {   // every width
      const p = await open(WIDE); await go(p); await p.waitForTimeout(500);
      for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [960, 700], [844, 390], [768, 1024], [430, 932], [375, 667], [320, 568]]) {
        await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(300);
        await p.evaluate(() => Promise.all([...document.querySelectorAll('.ag-dev')].flatMap((e) => e.getAnimations()).map((a) => a.finished.catch(() => {}))));
        const r = await p.evaluate(() => {
          const s = document.querySelector('.ag-stage').getBoundingClientRect(), t = document.querySelector('.ag-act').getBoundingClientRect();
          const d = document.querySelector('.ag-' + document.querySelector('.ag-show').getAttribute('data-on') + ' .ag-lid').getBoundingClientRect();
          return { sw: document.documentElement.scrollWidth, in: d.left >= s.left && d.right <= s.right && d.top >= s.top + 8 && d.bottom <= t.top + 1, s: Math.round(s.width) + 'x' + Math.round(s.height) };
        });
        ok(w + ' x ' + h + ': the device in front is whole, clear of the buttons, and nothing scrolls sideways', r.sw === w && r.in, JSON.stringify(r));
      }
    }
  ];
  await Promise.all(jobs.map((j) => j().catch((e) => ok('ran to its end', false, String(e.message).slice(0, 300)))));
  await b.close();
  console.log(failed ? failed + ' FAILED' : 'all passed');
  process.exit(failed ? 1 : 0);
})();

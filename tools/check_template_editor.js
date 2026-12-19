// Self-checks for "Edit your templates": /template (2026-11-26, the web template editor, piece A).
// NOTHING REAL IS ASKED OR CHANGED HERE. The business sync function and the private store are stand-ins this test runs
// itself, with the live rules (the newest row wins; a file is named by its content and never written over). The
// sign-in in the browser is a made-up one that exists nowhere; any other request that tries to leave the site is
// stopped and counted as a failure.
// usage: node tools/serve.js <port> &   then   URL=http://localhost:<port>/ node tools/check_template_editor.js
//        (Safari's engine: BROWSER=webkit ...; SHOTS=<folder> for pictures, Chromium only)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const playwright = require('playwright');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;
const TS = require('../coming-soon/assets/template-save.js');
const TE = require('../coming-soon/assets/template-edit.js');

const url = process.env.URL || 'http://localhost:4173/';
const HOME = new URL(url).origin;
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const ME = '11111111-1111-4111-8111-111111111111';
const HOUR = 3600000, PHONE = 390, WIDE = 1280;
const kept = () => JSON.stringify({ access: 'test-access-1', renew: 'test-renew-1', ends: Date.now() + HOUR, id: ME, email: 'pat@example.com' });
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };
const until = async (fn, ms) => { const end = Date.now() + (ms || 6000); for (;;) { try { if (await fn()) return true; } catch (e) { /* not yet */ } if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 60)); } };
const sha = (t) => crypto.createHash('sha256').update(Buffer.from(t, 'utf8')).digest('hex');
const digest = (t) => Promise.resolve(sha(t));

const COPY = JSON.parse(fs.readFileSync(path.join(__dirname, '../coming-soon/assets/template-copies/inspyx.walkthrough.json'), 'utf8'));
const MINE = 'inspector.my-walkthrough';
const V1 = TS.makeCopy(COPY, MINE, 'My Walkthrough');
const O1 = TE.outline(V1);
const STOP = O1.stops[0], ITEM = STOP.items[0];
const DEF = ITEM.lines.find((l) => l.kind === 'deficiency');

const rowOf = (id, name, text, at, source, base) => {
  const data = { id, ownerAccountId: ME, name, version: JSON.parse(text).templates[0].versions[0].version, source: source || 'copied',
    sha256: sha(text), byteLength: Buffer.byteLength(text), createdAt: at, updatedAt: at, deletedAt: null };
  if (base) data.base = base;
  return { kind: 'inspection_templates', id, updated_at: at, deleted_at: null, data };
};
const dflt = (templateId, at) => ({ kind: 'template_default', id: 'default', updated_at: at, deleted_at: null,
  data: { id: 'default', ownerAccountId: ME, templateId, updatedAt: at, deletedAt: null } });
const fileName = (row) => ME + '/' + row.id + '/' + row.data.sha256 + '.json';

/* The sync function: the newest row wins; each answer holds what changed after the point. */
function bizServer(rows0) {
  const held = new Map(), pushed = []; let seq = 0, down = false;
  for (const r of rows0 || []) held.set(r.kind + '/' + r.id, { row: r, seq: ++seq });
  const answer = (b) => {
    if (down) return null;
    const applied = [];
    for (const r of b.push || []) {
      pushed.push(r);
      const k = r.kind + '/' + r.id, h = held.get(k);
      if (h && h.row.updated_at >= r.updated_at) { applied.push({ kind: r.kind, id: r.id, applied: false }); continue; }
      held.set(k, { row: r, seq: ++seq }); applied.push({ kind: r.kind, id: r.id, applied: true });
    }
    const after = typeof b.after === 'number' ? b.after : 0;
    const rows = [...held.values()].filter((h) => h.seq > after).sort((x, y) => x.seq - y.seq).map((h) => h.row);
    return { rows, next: seq, more: false, skipped: [], applied };
  };
  return { answer, pushed, held, gate: null, put(r) { held.set(r.kind + '/' + r.id, { row: r, seq: ++seq }); }, set down(v) { down = v; } };
}

async function open(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w || WIDE, height: o.h || 900 }, locale: 'en-US', acceptDownloads: true });
  await ctx.addInitScript((v) => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('inspyx.signin', v); } } catch (e) { /* none */ } }, kept());
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errs = [], away = [], fileCalls = [], files = o.files;
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
  page.on('dialog', (d) => d.dismiss());
  await page.route((u) => !u.href.startsWith(HOME) && !u.href.startsWith('data:'), async (route) => {
    const req = route.request(), u = req.url(), cors = { 'access-control-allow-origin': '*' };
    if (u.startsWith(SERVER + '/functions/v1/sync')) {
      const b0 = JSON.parse(req.postData() || '{}');
      if (o.biz.gate && (b0.push || []).length) await o.biz.gate;
      if (o.biz.pullGate && !(b0.push || []).length) await o.biz.pullGate;
      const a = o.biz.answer(b0);
      return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(a) });
    }
    if (u.startsWith(SERVER + '/storage/v1/object/')) {
      const tail = u.slice((SERVER + '/storage/v1/object/').length);
      if (req.method() === 'POST' && tail.indexOf('business-templates/') === 0) {
        const name = tail.slice('business-templates/'.length), body = req.postDataBuffer();
        fileCalls.push({ method: 'POST', name, bytes: body });
        if (files.has(name)) return route.fulfill({ status: 400, contentType: 'application/json', headers: cors, body: JSON.stringify({ statusCode: '409' }) });
        files.set(name, body);
        return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ Key: name }) });
      }
      if (req.method() === 'GET' && tail.indexOf('authenticated/business-templates/') === 0) {
        const name = tail.slice('authenticated/business-templates/'.length);
        if (o.fileGate && o.fileGate[name]) await o.fileGate[name];
        fileCalls.push({ method: 'GET', name });
        if (!files.has(name)) return route.fulfill({ status: 400, contentType: 'application/json', headers: cors, body: JSON.stringify({ statusCode: '404' }) });
        return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: files.get(name) });
      }
    }
    away.push(u); return route.abort();
  });
  await page.goto(url + 'template' + (o.hash || ''), { waitUntil: 'domcontentloaded' });
  return { ctx, page, errs, away, fileCalls };
}
const posts = (o) => o.fileCalls.filter((c) => c.method === 'POST');
const tplPushes = (b) => b.pushed.filter((r) => r.kind === 'inspection_templates');
// A part whose place on screen has settled (an opened stop sizes its boxes of words a moment later).
const settled = async (loc) => { let was = null; for (let n = 0; n < 40; n++) { const b = await loc.boundingBox(); if (was && b && b.x === was.x && b.y === was.y) return; was = b; await new Promise((r) => setTimeout(r, 50)); } };
const openStop = async (d) => { if (!(await d.evaluate((x) => x.open))) await d.locator('summary').click(); };
const said = async (page) => (await page.locator('[data-say]').textContent()).trim();

(async () => {
  const browser = await engine.launch();
  const SHOTS = process.env.SHOTS;

  for (const [label, w] of [['wide', WIDE], ['phone', PHONE]]) {
    await group('open, find, change and save, ' + label, async () => {
      const r1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
      const biz = bizServer([r1, dflt(MINE, 1000)]), files = new Map([[fileName(r1), Buffer.from(V1)]]);
      const o = await open(browser, { w, biz, files });
      const { page } = o;
      await page.waitForSelector('[data-mine] .te-card');
      ok(label + ': the page says what it is for in one line, with its how-to in three steps, each with a tip by the finger',
        (await page.locator('.te-lede').isVisible()) && (await page.locator('.te-how-step').count()) === 3 && (await page.locator('.te-how-tip').count()) === 3);
      const mineCards = await page.locator('[data-mine] .te-card').allTextContents(), oursCards = await page.locator('[data-ours] .te-card').allTextContents();
      ok(label + ': his own copy is listed with its version and as the one new inspections use; Inspyx’s beside it',
        mineCards.length === 1 && /My Walkthrough/.test(mineCards[0]) && /Version 1/.test(mineCards[0]) && /Used for new inspections/.test(mineCards[0]) &&
        oursCards.length === 1 && /Walkthrough/.test(oursCards[0]) && /From Gablewalk/.test(oursCards[0]) && !/Used/.test(oursCards[0]), JSON.stringify([mineCards, oursCards]));

      // Inspyx's: read only, with its copy button.
      await page.locator('[data-open="ours"]').click();
      await until(async () => await page.locator('[data-ro]').isVisible());
      ok(label + ': Inspyx’s opens read only: every field locked, “Make your own copy” offered, nothing written',
        (await page.locator('[data-edit] [data-k]:not([disabled])').count()) === 0 && await page.locator('[data-copy]').isVisible() && posts(o).length === 0 && biz.pushed.length === 0);
      const oursName = await page.locator('[data-name]').inputValue(), oursVer = (await page.locator('[data-ver]').textContent()).trim();
      ok(label + ': Inspyx’s shows its own name and version, never the copy’s stand-ins', oursName === COPY.sourceName &&
        oursVer.indexOf(String(COPY.sourceVersion)) >= 0 && !/zz/i.test(oursName), JSON.stringify([oursName, oursVer]));
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'te-ours-' + label + '.png'), fullPage: false });

      // His: every stop, find.
      await page.locator('[data-open="' + MINE + '"]').click();
      await until(async () => !(await page.locator('[data-ro]').isVisible()) && (await page.locator('[data-name]').inputValue()) === 'My Walkthrough');
      if (w === PHONE) ok(label + ': opening one takes him down to it', await until(async () => (await page.locator('[data-edit]').boundingBox()).y < 200));
      ok(label + ': his opens: every stop of the walk, each with its items; its name editable; “Used for new inspections” shown',
        (await page.locator('.te-stop').count()) === O1.stops.length && await page.locator('[data-used]').isVisible() && !(await page.locator('[data-use]').isVisible()),
        String(await page.locator('.te-stop').count()));
      await page.fill('[data-find]', 'drainage');
      const found = (await page.locator('[data-found]').textContent()).trim();
      const shownItems = await page.locator('.te-item:visible').count();
      ok(label + ': Find narrows to the items whose words match, says how many, and opens their stops', /^\d+ match(es)?$/.test(found) && shownItems >= 1 &&
        shownItems === parseInt(found, 10) && shownItems < O1.stops.reduce((n, s) => n + s.items.length, 0), found + ' / ' + shownItems);
      await page.fill('[data-find]', '');

      // Change: the template's name, a stop, an item, a finding (words, category, what to do).
      const stopBox = page.locator('.te-stop').first();
      await openStop(stopBox);
      await page.fill('[data-name]', 'Oak Street Walkthrough');
      await stopBox.locator('[data-k*="\\"op\\":\\"stop\\""]').fill('Outside, all around');
      const item = stopBox.locator('[data-item="' + ITEM.ref + '"]');
      await item.locator('[data-k*="\\"op\\":\\"item\\""]').fill('Grading and drainage');
      const line = (f) => item.locator('[data-k*="\\"kind\\":\\"deficiency\\",\\"position\\":' + DEF.position + ',\\"f\\":\\"' + f + '\\""]');
      await line('text').fill('Soil slopes toward the house on the [side] side.');
      await line('rating').selectOption('safety');
      await line('recommendation').fill('Have a grading contractor correct the slope.');
      ok(label + ': every box of words shows all its words (none cut off)', await item.evaluate((it) =>
        [].every.call(it.querySelectorAll('textarea'), (t) => t.scrollHeight <= t.clientHeight + 2)));
      ok(label + ': each change is marked, and the bar counts them', (await page.locator('[data-count]').textContent()).trim() === '6 changes' &&
        (await page.locator('.is-changed').count()) === 6, (await page.locator('[data-count]').textContent()).trim());
      if (SHOTS) {
        await item.scrollIntoViewIfNeeded();
        await page.screenshot({ path: path.join(SHOTS, 'te-edit-' + label + '.png'), fullPage: false });
        await page.screenshot({ path: path.join(SHOTS, 'te-top-' + label + '.png'), fullPage: false, clip: { x: 0, y: 0, width: w, height: 900 } });
      }
      let open1; biz.gate = new Promise((r) => { open1 = r; });
      await page.locator('[data-save]').click();
      await until(async () => (await page.locator('[data-edit] [data-k]:not([disabled])').count()) === 0);
      ok(label + ': while it saves, nothing in the editor can be changed (what he types then would be lost)',
        (await page.locator('[data-edit] [data-k]').count()) > 0 && (await page.locator('[data-edit] [data-k]:not([disabled])').count()) === 0 && await page.locator('[data-find]').isDisabled() &&
        (await page.locator('[data-edit] .te-mini:not([disabled]), [data-edit] [data-item-to]:not([disabled])').count()) === 0);
      open1(); biz.gate = null;
      await until(async () => /^Saved/.test(await said(page)));
      ok(label + ': saved, every field can be changed again', (await page.locator('[data-edit] [data-k][disabled]').count()) === 0);
      const want = TE.apply(V1, [{ op: 'template', name: 'Oak Street Walkthrough' }, { op: 'stop', ref: STOP.ref, name: 'Outside, all around' },
        { op: 'item', ref: ITEM.ref, label: 'Grading and drainage' }, { op: 'line', item: ITEM.ref, kind: 'deficiency', position: DEF.position,
          text: 'Soil slopes toward the house on the [side] side.', rating: 'safety', recommendation: 'Have a grading contractor correct the slope.' }]);
      const pushed = tplPushes(biz), up = posts(o);
      ok(label + ': Save writes the file the phone’s rules make (version 2), then its row: his name, its base the version it was made from',
        up.length === 1 && up[0].bytes.toString('utf8') === want.text && pushed.length === 1 && pushed[0].data.version === '2' &&
        pushed[0].data.name === 'Oak Street Walkthrough' && pushed[0].data.source === 'copied' && pushed[0].data.sha256 === sha(want.text) &&
        pushed[0].data.base === await TS.contentKey(V1, digest) && biz.pushed.filter((r) => r.kind === 'template_default').length === 0,
        JSON.stringify(pushed.map((r) => [r.data.version, r.data.name])));
      ok(label + ': it says so, the bar goes, and the list shows the new version and name', await said(page) === 'Saved as version 2. New inspections start from it.' &&
        !(await page.locator('[data-bar]').isVisible()) && /Oak Street Walkthrough/.test(await page.locator('[data-mine] .te-card').first().textContent()) &&
        /Version 2/.test(await page.locator('[data-mine] .te-card').first().textContent()));
      if (SHOTS) { await page.locator('[data-say]').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SHOTS, 'te-saved-' + label + '.png'), fullPage: false }); }
      ok(label + ': no errors, nothing else leaves the site' + (w === PHONE ? ', nothing off the side' : ''), o.errs.length === 0 && o.away.length === 0 &&
        (w !== PHONE || await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)), JSON.stringify([o.errs, o.away]));
      await o.ctx.close();
    });
  }

  await group('changed on the phone meanwhile; the feed down; an emptied name', async () => {
    const r1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
    const biz = bizServer([r1, dflt(MINE, 1000)]), files = new Map([[fileName(r1), Buffer.from(V1)]]);
    const o = await open(browser, { w: WIDE, biz, files });
    const { page } = o;
    await page.waitForSelector('[data-open="' + MINE + '"]');
    await page.locator('[data-open="' + MINE + '"]').click();
    await until(async () => (await page.locator('.te-stop').count()) > 0);
    const stopBox = page.locator('.te-stop').first();
    await openStop(stopBox);
    await stopBox.locator('[data-k*="\\"op\\":\\"stop\\""]').fill('Outside, all around');
    // The phone saves version 2 meanwhile (another item renamed).
    const other = O1.stops[1].items[0];
    const v2 = TE.apply(V1, [{ op: 'item', ref: other.ref, label: 'Changed on the phone' }]);
    const r2 = rowOf(MINE, 'My Walkthrough', v2.text, 2000, 'copied', await TS.contentKey(V1, digest));
    files.set(fileName(r2), Buffer.from(v2.text)); biz.put(r2);
    await page.locator('[data-save]').click();
    await until(async () => /^Saved/.test(await said(page)));
    const last = tplPushes(biz).pop(), text = last ? files.get(fileName(last)).toString('utf8') : '';
    const out = text ? TE.outline(text) : null;
    ok('changed on the phone meanwhile: his change goes on top of the phone’s, as version 3, both kept, its base the phone’s',
      !!out && out.version === '3' && out.stops[0].name === 'Outside, all around' && out.stops[1].items[0].label === 'Changed on the phone' &&
      last.data.base === await TS.contentKey(v2.text, digest), out ? out.version : 'none');

    ok('after a save, the stop he had open is still open', await stopBox.evaluate((x) => x.open));
    // The feed down: nothing written.
    await stopBox.locator('[data-k*="\\"op\\":\\"stop\\""]').fill('Outside');
    const before = [posts(o).length, biz.pushed.length];
    biz.down = true;
    await page.locator('[data-save]').click();
    ok('the feed down at Save: it says it didn’t go through, and writes nothing', await until(async () => await said(page) === 'That didn’t go through. Try again.') &&
      posts(o).length === before[0] && biz.pushed.length === before[1]);
    biz.down = false;

    // An emptied name: said, nothing written.
    await stopBox.locator('[data-k*="\\"op\\":\\"stop\\""]').fill('   ');
    await page.locator('[data-save]').click();
    ok('an emptied name: it says every part needs one, and writes nothing', await until(async () => await said(page) === 'Every stop, item and comment needs a name.') &&
      posts(o).length === before[0] && biz.pushed.length === before[1]);
    await page.locator('[data-discard]').click();
    ok('Discard puts every field back', !(await page.locator('[data-bar]').isVisible()) && (await page.locator('.is-changed').count()) === 0);
    await o.ctx.close();
  });

  for (const [what, picked, makesDefault] of [['new inspections start from ours: his copy becomes the one they start from', 'inspyx.walkthrough', true],
    ['a default he picked himself is kept', 'inspector.converted-one', false], ['no default at all: his copy becomes it', null, true]]) {
    await group('make your own copy: ' + what, async () => {
      const conv = rowOf('inspector.converted-one', 'Converted one', V1.split(MINE).join('inspector.converted-one').split('"My Walkthrough"').join('"Converted one"'), 800, 'converted');
      const biz = bizServer(picked ? [dflt(picked, 900)].concat(picked === 'inspector.converted-one' ? [conv] : []) : []), files = new Map();
      const o = await open(browser, { w: WIDE, biz, files });
      const { page } = o;
      await page.waitForSelector('[data-open="ours"]');
      if (picked !== 'inspector.converted-one') ok('no own template yet: it says so, and how to get one', await page.locator('[data-mine-none]').isVisible());
      await page.locator('[data-open="ours"]').click();
      await until(async () => await page.locator('[data-copy]').isVisible());
      await page.locator('[data-copy]').click();
      await until(async () => /^Your own copy is made/.test(await said(page)));
      const p = tplPushes(biz), d = biz.pushed.filter((r) => r.kind === 'template_default');
      ok('make your own copy (' + what + '): the phone’s copy, as version 1, then it opens to change', p.length === 1 && p[0].id === MINE && p[0].data.version === '1' &&
        posts(o)[0].bytes.toString('utf8') === V1 && !p[0].data.base && !(await page.locator('[data-ro]').isVisible()) &&
        (await page.locator('[data-edit] [data-k]:not([disabled])').count()) > 0 &&
        (makesDefault ? d.length === 1 && d[0].data.templateId === MINE && await said(page) ===
          'Your own copy is made, and new inspections now start from it. Change anything; Save makes its next version.'
          : d.length === 0 && await said(page) === 'Your own copy is made. Change anything; Save makes its next version.'),
        JSON.stringify([p.map((x) => x.id), d.map((x) => x.data.templateId), await said(page)]));
      if (!makesDefault) {
        await page.fill('[data-name]', 'My Walkthrough, changing');
        await page.locator('[data-use]').click();
        await until(async () => /^New inspections now start from/.test(await said(page)));
        const d2 = biz.pushed.filter((r) => r.kind === 'template_default');
        ok('“Use for new inspections” makes it the one they start from, and says so', d2.length === 1 && d2[0].data.templateId === MINE && d2[0].updated_at > 900 &&
          await said(page) === 'New inspections now start from “My Walkthrough”, instead of “Converted one”.' && await page.locator('[data-used]').isVisible(), await said(page));
        ok('and a change not saved yet stays, still counted', (await page.locator('[data-name]').inputValue()) === 'My Walkthrough, changing' &&
          (await page.locator('[data-count]').textContent()).trim() === '1 change' && await page.locator('[data-bar]').isVisible());
      }
      ok('no errors, nothing else leaves the site', o.errs.length === 0 && o.away.length === 0, JSON.stringify([o.errs, o.away]));
      await o.ctx.close();
    });
  }

  await group('answers that come back late', async () => {
    const r1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
    const SECOND = 'inspector.second-one', V1b = TS.makeCopy(COPY, SECOND, 'Second one'), r3 = rowOf(SECOND, 'Second one', V1b, 1100);
    const biz = bizServer([r1, r3, dflt(MINE, 1000)]), files = new Map([[fileName(r1), Buffer.from(V1)], [fileName(r3), Buffer.from(V1b)]]), fileGate = {};
    const o = await open(browser, { w: WIDE, biz, files, fileGate });
    const { page } = o;
    await page.waitForSelector('[data-open="' + MINE + '"]');
    await page.locator('[data-open="' + MINE + '"]').click();
    await until(async () => (await page.locator('.te-stop').count()) > 0);
    // The phone saves version 2; the page hears of it, and its file is slow to come.
    const v2 = TE.apply(V1, [{ op: 'item', ref: O1.stops[1].items[0].ref, label: 'Changed on the phone' }]);
    const r2 = rowOf(MINE, 'My Walkthrough', v2.text, 2000, 'copied', await TS.contentKey(V1, digest));
    files.set(fileName(r2), Buffer.from(v2.text)); biz.put(r2);
    let release; fileGate[fileName(r2)] = new Promise((r) => { release = r; });
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await until(async () => o.fileCalls.some((c) => c.method === 'GET' && c.name === fileName(r2)));
    await page.fill('[data-name]', 'Typed while it loaded');
    release();
    await page.waitForTimeout(400);
    ok('a reload from the phone that arrives after he started typing doesn’t wipe it: his change stays, still counted',
      (await page.locator('[data-name]').inputValue()) === 'Typed while it loaded' && (await page.locator('[data-count]').textContent()).trim() === '1 change');
    await page.locator('[data-discard]').click();
    // Opened one, then another before the first came: the last one asked for stays.
    let release2; fileGate[fileName(r2)] = new Promise((r) => { release2 = r; });
    await page.locator('[data-open="' + MINE + '"]').click();
    await until(async () => o.fileCalls.filter((c) => c.method === 'GET' && c.name === fileName(r2)).length >= 2);
    await page.locator('[data-open="ours"]').click();
    await until(async () => await page.locator('[data-ro]').isVisible());
    release2();
    await page.waitForTimeout(400);
    ok('opened one, then Inspyx’s before the first came: Inspyx’s stays open', await page.locator('[data-ro]').isVisible() &&
      (await page.locator('[data-edit] [data-k]:not([disabled])').count()) === 0);
    // Another of his asked for while his first is open, slow to come; he changes the open one meanwhile: it stays.
    await page.locator('[data-open="' + MINE + '"]').click();
    await until(async () => !(await page.locator('[data-ro]').isVisible()) && (await page.locator('[data-name]').inputValue()) === 'My Walkthrough');
    let release3; fileGate[fileName(r3)] = new Promise((r) => { release3 = r; });
    await page.locator('[data-open="' + SECOND + '"]').click();
    await until(async () => o.fileCalls.some((c) => c.method === 'GET' && c.name === fileName(r3)));
    await page.fill('[data-name]', 'Changed while the other loaded');
    release3();
    await page.waitForTimeout(500);
    ok('another template asked for, slow to come, while he changes the open one: his stays, with his change',
      (await page.locator('[data-name]').inputValue()) === 'Changed while the other loaded' && (await page.locator('[data-count]').textContent()).trim() === '1 change');
    // Changes on his first, then the other asked for (he says leave them), then Save before it came: the save is his
    // first's, and the other doesn't open over it.
    page.removeAllListeners('dialog'); page.on('dialog', (d) => d.accept());
    let release4; fileGate[fileName(r3)] = new Promise((r) => { release4 = r; });
    let opened = 0; const before4 = tplPushes(biz).length;
    await page.locator('[data-open="' + SECOND + '"]').click();
    await until(async () => (opened = o.fileCalls.filter((c) => c.method === 'GET' && c.name === fileName(r3)).length) >= 2);
    let releasePull; biz.pullGate = new Promise((r) => { releasePull = r; });
    await page.locator('[data-save]').click();
    // The other arrives while the save still waits for its pull.
    release4();
    await page.waitForTimeout(400);
    biz.pullGate = null; releasePull();
    await until(async () => /^Saved|didn’t go through/.test(await said(page)), 8000);
    await page.waitForTimeout(400);
    const p4 = tplPushes(biz).slice(before4);
    ok('Save tapped while another template was still coming: it saves the one open (its name, not onto the other), and the other doesn’t open over it',
      p4.length === 1 && p4[0].id === MINE && p4[0].data.name === 'Changed while the other loaded' && (await page.locator('[data-name]').inputValue()) === 'Changed while the other loaded' &&
      !tplPushes(biz).some((r) => r.id === SECOND), JSON.stringify(p4.map((r) => [r.id, r.data.name])));
    page.removeAllListeners('dialog'); page.on('dialog', (d) => d.dismiss());
    // The other asked for, slow to come; meanwhile the phone changes the open one and the page hears of it: the
    // background reload waits, and the one he asked for opens.
    let release5; fileGate[fileName(r3)] = new Promise((r) => { release5 = r; });
    const nGets = o.fileCalls.filter((c) => c.method === 'GET' && c.name === fileName(r3)).length;
    await page.locator('[data-open="' + SECOND + '"]').click();
    await until(async () => o.fileCalls.filter((c) => c.method === 'GET' && c.name === fileName(r3)).length > nGets);
    const cur = [...biz.held.values()].map((h) => h.row).filter((r) => r.id === MINE).sort((a, b) => b.updated_at - a.updated_at)[0];
    const curText = files.get(fileName(cur)).toString('utf8');
    const v9 = TE.apply(curText, [{ op: 'item', ref: O1.stops[2].items[0].ref, label: 'Phone again' }]);
    const r9 = rowOf(MINE, cur.data.name, v9.text, cur.updated_at + 5000, 'copied', await TS.contentKey(curText, digest));
    files.set(fileName(r9), Buffer.from(v9.text)); biz.put(r9);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForTimeout(400);
    release5();
    ok('a background reload while a template he chose is on its way: his choice opens', await until(async () => (await page.locator('[data-name]').inputValue()) === 'Second one'),
      await page.locator('[data-name]').inputValue());
    ok('no errors, nothing else leaves the site', o.errs.length === 0 && o.away.length === 0, JSON.stringify([o.errs, o.away]));
    await o.ctx.close();
  });

  for (const [label, w] of [['wide', WIDE], ['phone', PHONE]]) {
    await group('fields and export, ' + label, async () => {
      const r1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
      const biz = bizServer([r1, dflt(MINE, 1000)]), files = new Map([[fileName(r1), Buffer.from(V1)]]);
      const o = await open(browser, { w, biz, files });
      const { page } = o;
      await page.waitForSelector('[data-open="' + MINE + '"]');
      await page.locator('[data-open="' + MINE + '"]').click();
      await until(async () => (await page.locator('.te-stop').count()) > 0);
      await openStop(page.locator('.te-stop').first());
      const line = (item, pos) => page.locator('.te-line[data-line="' + MINE + '.' + item + '|information|' + pos + '"]');
      // A number field with units, made Text: its choices box stays away.
      await line('grounds.retaining', 5).locator('[data-answer]').selectOption('text');
      ok(label + ': a field’s answer offers the phone’s kinds, by their names', JSON.stringify(await line('grounds.retaining', 5).locator('[data-answer] option').allTextContents()) ===
        JSON.stringify(['Pick one', 'Pick any', 'Yes / No', 'Text', 'Number', 'Date']));
      ok(label + ': Text takes no choices: no choices box', !(await line('grounds.retaining', 5).locator('.te-f-options').isVisible()));
      // Pick one's choices, edited (spaces, a blank line).
      const veg = line('grounds.vegetation', 4);
      ok(label + ': a Pick one field shows its choices, one a line', await veg.locator('.te-f-options').isVisible() &&
        (await veg.locator('.te-f-options textarea').inputValue()) === 'None close\nWithin 10 feet\nOver the roof');
      await veg.locator('.te-f-options textarea').fill('  None close \n\nWithin 10 feet\nOver the roof\nTouching the walls ');
      // An imported kind (Checkbox) stays offered on the field that has it.
      ok(label + ': a field that came with Checkbox keeps it offered', (await line('grounds.walkways', 4).locator('[data-answer]').inputValue()) === 'checkbox');
      // A new field: Pick one, with its choices box.
      const grading = page.locator('.te-item[data-item="' + MINE + '.grounds.grading"]');
      await grading.locator('[data-add-line][data-kind="information"]').click();
      const nf = grading.locator('[data-group="information"] .te-line').last();
      ok(label + ': a new field starts as Pick one, with its choices box', (await nf.locator('[data-answer]').inputValue()) === 'choice' && await nf.locator('.te-f-options').isVisible());
      await nf.locator('input').first().fill('Gate type');
      await nf.locator('.te-f-options textarea').fill('Self-closing\nManual');
      if (SHOTS) { await veg.scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SHOTS, 'te-c-' + label + '.png') }); }
      // Export now: the saved version, and it says the changes aren't in it.
      const [dl1] = await Promise.all([page.waitForEvent('download'), page.locator('[data-export]').click()]);
      const got1 = fs.readFileSync(await dl1.path(), 'utf8');
      ok(label + ': Export with changes not saved: the saved version, named as the phone names it, and it says so', dl1.suggestedFilename() === 'My Walkthrough.inspyx' && got1 === V1 &&
        /Your changes aren’t in it until you save\.$/.test(await said(page)), dl1.suggestedFilename());
      await page.locator('[data-save]').click();
      await until(async () => /^Saved/.test(await said(page)), 8000);
      const text = posts(o)[0].bytes.toString('utf8'), v = JSON.parse(text).templates[0].versions[0];
      const L = (item, pos) => v.sections.flatMap((x) => x.items).find((i) => i.ref === MINE + '.' + item).saved_lines.find((l) => l.kind === 'information' && l.position === pos);
      const gate = v.sections.flatMap((x) => x.items).find((i) => i.ref === MINE + '.grounds.grading').saved_lines.find((l) => l.name === 'Gate type');
      ok(label + ': saved as the phone keeps fields: Text without its units, choices trimmed and the blank dropped, the new field Pick one with its choices',
        L('grounds.retaining', 5).answer_type === 'text' && !L('grounds.retaining', 5).units && !L('grounds.retaining', 5).default_unit &&
        JSON.stringify(L('grounds.vegetation', 4).options) === JSON.stringify(['None close', 'Within 10 feet', 'Over the roof', 'Touching the walls']) &&
        !!gate && gate.answer_type === 'choice' && JSON.stringify(gate.options) === JSON.stringify(['Self-closing', 'Manual']), JSON.stringify([L('grounds.retaining', 5), gate]));
      const [dl2] = await Promise.all([page.waitForEvent('download'), page.locator('[data-export]').click()]);
      ok(label + ': Export after saving: the new version’s very bytes', fs.readFileSync(await dl2.path(), 'utf8') === text && /^Exported as “My Walkthrough\.inspyx”/.test(await said(page)));
      ok(label + ': no errors, nothing else leaves the site' + (w === PHONE ? ', nothing off the side' : ''), o.errs.length === 0 && o.away.length === 0 &&
        (w !== PHONE || await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)), JSON.stringify([o.errs, o.away]));
      await o.ctx.close();
    });
  }

  await group('opened from its address (/template#<id>, the link after an import)', async () => {
    const r1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
    const biz = bizServer([r1, dflt(MINE, 1000)]), files = new Map([[fileName(r1), Buffer.from(V1)]]);
    const o = await open(browser, { w: WIDE, biz, files, hash: '#' + MINE });
    ok('/template#<his id> opens that template', await until(async () => (await o.page.locator('[data-name]').inputValue()) === 'My Walkthrough' &&
      !(await o.page.locator('[data-ro]').isVisible())));
    await o.ctx.close();
    const o2 = await open(browser, { w: WIDE, biz: bizServer([r1]), files, hash: '#inspector.nowhere' });
    await o2.page.waitForSelector('[data-open="' + MINE + '"]');
    await o2.page.waitForTimeout(300);
    ok('an address naming no template of his opens nothing, and says nothing wrong', await o2.page.locator('[data-edit]').isHidden() && o2.errs.length === 0);
    await o2.ctx.close();
  });

  for (const [label, w] of [['wide', WIDE], ['phone', PHONE]]) {
    await group('find and replace, ' + label, async () => {
      const r1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
      const biz = bizServer([r1, dflt(MINE, 1000)]), files = new Map([[fileName(r1), Buffer.from(V1)]]);
      const o = await open(browser, { w, biz, files });
      const { page } = o;
      await page.waitForSelector('[data-open="' + MINE + '"]');
      await page.locator('[data-open="' + MINE + '"]').click();
      await until(async () => (await page.locator('.te-stop').count()) > 0);
      const Q = 'the house', BY = 'the home ($&)';
      // What Replace all must do, worked out here from the template itself: every box of words it shows.
      const low = Q.toLowerCase(), re = new RegExp(Q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), rep = (t) => t.replace(re, () => BY);
      const edits = []; let n = 0;
      const hit = (t) => typeof t === 'string' && t.toLowerCase().indexOf(low) >= 0;
      if (hit(O1.name)) { n++; edits.push({ op: 'template', name: rep(O1.name) }); }
      for (const st of O1.stops) {
        if (hit(st.name)) { n++; edits.push({ op: 'stop', ref: st.ref, name: rep(st.name) }); }
        for (const it of st.items) {
          if (hit(it.label)) { n++; edits.push({ op: 'item', ref: it.ref, label: rep(it.label) }); }
          for (const l of it.lines) {
            const e = { op: 'line', item: it.ref, kind: l.kind, position: l.position }; let any = false;
            if (hit(l.name)) { n++; e.name = rep(l.name); any = true; }
            if (l.kind !== 'information' && hit(l.text)) { n++; e.text = rep(l.text); any = true; }
            if (l.kind === 'deficiency' && hit(l.recommendation)) { n++; e.recommendation = rep(l.recommendation); any = true; }
            if (l.kind === 'information' && hit(l.options.join('\n'))) { n++; e.options = rep(l.options.join('\n')).split('\n'); any = true; }
            if (any) edits.push(e);
          }
        }
      }
      await page.fill('[data-find]', Q);
      ok(label + ': Find offers Replace, counting every box of words that holds it, in the whole template', await page.locator('[data-replace-box]').isVisible() &&
        (await page.locator('[data-replace-go]').textContent()).trim() === 'Replace all (' + n + ')', (await page.locator('[data-replace-go]').textContent()) + ' vs ' + n);
      await page.fill('[data-replace]', BY);
      // He folds a stop that has matches away: Replace all still covers the whole template.
      await page.locator('.te-stop[open] > summary').first().click();
      ok(label + ': a folded stop’s matches still count', (await page.locator('[data-replace-go]').textContent()).trim() === 'Replace all (' + n + ')');
      await page.locator('[data-replace-go]').click();
      ok(label + ': it replaces them all, says how many, marks them as changes', (await said(page)) === 'Replaced ' + n + '. Review them, then Save.' &&
        (await page.locator('[data-count]').textContent()).trim() === n + ' changes');
      await page.locator('[data-save]').click();
      await until(async () => /^Saved/.test(await said(page)), 8000);
      const want = TE.apply(V1, edits);
      ok(label + ': saved: exactly those changes, by the phone’s rules (a $ in the words stays a $)', posts(o).length === 1 && posts(o)[0].bytes.toString('utf8') === want.text &&
        want.text.indexOf('the home ($&)') >= 0, String(n));
      ok(label + ': no errors, nothing else leaves the site' + (w === PHONE ? ', nothing off the side' : ''), o.errs.length === 0 && o.away.length === 0 &&
        (w !== PHONE || await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)), JSON.stringify([o.errs, o.away]));
      await o.ctx.close();
    });
  }

  for (const [label, w, docked] of [['1280', WIDE, false], ['1500, docked', 1500, true], ['phone', PHONE, false]]) {
    await group('the item as the report prints it, ' + label, async () => {
      const r1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
      const biz = bizServer([r1, dflt(MINE, 1000)]), files = new Map([[fileName(r1), Buffer.from(V1)]]);
      const o = await open(browser, { w, biz, files });
      const { page } = o;
      await page.waitForSelector('[data-open="' + MINE + '"]');
      await page.locator('[data-open="' + MINE + '"]').click();
      await until(async () => (await page.locator('.te-stop').count()) > 0);
      await openStop(page.locator('.te-stop').first());
      const item = page.locator('.te-item[data-item="' + ITEM.ref + '"]'), pv = page.locator('[data-preview]');
      if (docked) {
        ok(label + ': beside the editor, waiting for an item', await pv.isVisible() && await page.locator('[data-preview-empty]').isVisible() && !(await page.locator('[data-preview-close]').isVisible()));
        await item.locator('.te-item-head input').click();
      } else {
        ok(label + ': not shown until asked', !(await pv.isVisible()));
        await item.locator('[data-see]').click();
      }
      const defs = ITEM.lines.filter((l) => l.kind === 'deficiency'), infos = ITEM.lines.filter((l) => l.kind === 'information');
      ok(label + ': it shows the item as the report prints it: its section, "Stop, Item", its fields, a card per finding with its category',
        await pv.isVisible() && (await page.locator('.te-pv-item').textContent()) === STOP.name + ', ' + ITEM.label &&
        (await page.locator('.te-pv-card').count()) === defs.length && (await page.locator('.te-pv-kv').count()) === infos.length &&
        (await page.locator('.te-pv-card .te-pv-pill').first().textContent()) === O1.ratings.find((r) => r.id === defs[0].rating).label);
      const box = item.locator('.te-line[data-line="' + ITEM.ref + '|deficiency|' + defs[0].position + '"] textarea').first();
      await box.fill('Water stands by the [side] wall.');
      ok(label + ': it follows his typing, and marks the blanks Spex fills', (await page.locator('.te-pv-card').first().locator('.te-pv-prose').first().textContent()) === 'Water stands by the [side] wall.' &&
        (await page.locator('.te-pv-card').first().locator('mark').textContent()) === '[side]');
      // A finding deleted: its card goes from the preview at once.
      const cards = await page.locator('.te-pv-card').count();
      await item.locator('.te-line[data-line="' + ITEM.ref + '|deficiency|' + defs[0].position + '"] [data-del-line]').click();
      ok(label + ': a finding deleted leaves the preview at once', (await page.locator('.te-pv-card').count()) === cards - 1);
      // A category renamed by Replace all: its pill says so at once.
      const pill = O1.ratings.find((r) => r.id === defs[1].rating).label;
      await page.fill('[data-find]', pill); await page.fill('[data-replace]', 'Fix soon');
      await page.locator('[data-replace-go]').click();
      ok(label + ': a category renamed by Replace all: the lists and the preview say the new name', (await page.locator('.te-pv-card .te-pv-pill').first().textContent()) === 'Fix soon' &&
        (await item.locator('select[data-k*="rating"] option[value="' + defs[1].rating + '"]').first().textContent()) === 'Fix soon', await page.locator('.te-pv-card .te-pv-pill').first().textContent());
      ok(label + ': nothing off the side', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'te-d-preview-' + label.replace(/[^a-z0-9]+/g, '-') + '.png') });
      if (w === WIDE) ok(label + ': beside the editor in the list’s place, never over it', await page.locator('.te-list').isHidden() &&
        await page.evaluate(() => document.querySelector('[data-preview]').getBoundingClientRect().left >= document.querySelector('[data-edit]').getBoundingClientRect().right - 1));
      if (!docked) { await page.locator('[data-preview-close]').click(); ok(label + ': Close puts it away' + (w === WIDE ? ', and the list comes back' : ''), !(await pv.isVisible()) && (w !== WIDE || await page.locator('.te-list').isVisible())); }
      ok(label + ': no errors, nothing else leaves the site', o.errs.length === 0 && o.away.length === 0, JSON.stringify([o.errs, o.away]));
      await o.ctx.close();
    });
  }

  // His design bar (the lead, 2026-11-26): measured at 375, 393 and 430 wide, and in large text, with real long names.
  const LONG = 'Smith & Daughters Home Inspection — Full Residential Walkthrough with Pool, Spa and Outbuildings';
  const longText = TE.apply(V1, [{ op: 'template', name: LONG }, { op: 'stop', ref: STOP.ref, name: 'Mechanical closet, water heater, air handler and condensate drain' },
    { op: 'item', ref: ITEM.ref, label: 'Grading, drainage, downspout extensions and splash blocks along the foundation' }]).text;
  for (const w of [375, 393, 430]) for (const big of [false, true]) {
    await group('measured at ' + w + (big ? ', large text' : ''), async () => {
      const r = rowOf(MINE, LONG, longText, 1000);
      const biz = bizServer([r, dflt(MINE, 1000)]), files = new Map([[fileName(r), Buffer.from(longText)]]);
      const o = await open(browser, { w, h: 812, biz, files });
      const { page } = o;
      // Large text: the page drawn a third bigger, as a phone's larger text setting does.
      if (big) await page.evaluate(() => { document.documentElement.style.zoom = '1.35'; });
      await page.waitForSelector('[data-open="' + MINE + '"]');
      await page.locator('[data-open="' + MINE + '"]').click();
      await until(async () => (await page.locator('.te-stop').count()) > 0);
      const first = page.locator('.te-stop').first();
      await openStop(first);
      await first.locator('[data-k*="\\"op\\":\\"stop\\""]').fill('Mechanical closet, water heater, air handler and condensate drain, renamed');
      const at = w + (big ? ' large' : '');
      const fit = await page.evaluate(() => {
        const cut = [].filter.call(document.querySelectorAll('.te-card b, .te-stop > summary b, .te-lede, .te-how-step, .te-say, .te-how-tip, .te-acts, .te-bar'), (e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.className + ':' + e.scrollWidth + '>' + e.clientWidth);
        const wide = [].filter.call(document.querySelectorAll('main *'), (e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && e.offsetParent)
          .slice(0, 4).map((e) => e.tagName + '.' + e.className + ':' + Math.round(e.getBoundingClientRect().right));
        return { ok: document.documentElement.scrollWidth <= document.documentElement.clientWidth && !cut.length && !wide.length, cut, wide };
      });
      ok(at + ': nothing off the side; no long name cut off (cards, stop titles, tips, the bar)', fit.ok, JSON.stringify([fit.cut, fit.wide]));
      // The last field of the open stop, focused: above the bar, never under it.
      const last = first.locator('[data-k]').last();
      await last.focus();
      await page.keyboard.press('End');
      await page.waitForTimeout(300);
      const clear = await page.evaluate(() => {
        const bar = document.querySelector('[data-bar]').getBoundingClientRect(), f = document.activeElement.getBoundingClientRect();
        return { ok: f.bottom <= bar.top + 1, f: Math.round(f.bottom), bar: Math.round(bar.top) };
      });
      ok(at + ': a focused field is never under the changes bar', clear.ok, JSON.stringify(clear));
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(200);
      const end = await page.evaluate(() => {
        const bar = document.querySelector('[data-bar]').getBoundingClientRect();
        const fields = [].filter.call(document.querySelectorAll('.te-stop[open] [data-k]'), (x) => x.offsetParent);
        const f = fields[fields.length - 1].getBoundingClientRect();
        return { ok: f.bottom <= bar.top + 1, f: Math.round(f.bottom), bar: Math.round(bar.top) };
      });
      ok(at + ': scrolled to the end, the last field sits above the bar', end.ok, JSON.stringify(end));
      if (SHOTS && w === 393) await page.screenshot({ path: path.join(SHOTS, 'te-measure-' + w + (big ? '-large' : '') + '.png') });
      ok(at + ': no errors', o.errs.length === 0 && o.away.length === 0, JSON.stringify([o.errs, o.away]));
      await o.ctx.close();
    });
  }

  for (const [label, w] of [['wide', WIDE], ['phone', PHONE]]) {
    await group('add, move and delete; a report section; a category, ' + label, async () => {
      const r1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
      const biz = bizServer([r1, dflt(MINE, 1000)]), files = new Map([[fileName(r1), Buffer.from(V1)]]);
      const o = await open(browser, { w, biz, files });
      const { page } = o;
      await page.waitForSelector('[data-open="' + MINE + '"]');
      await page.locator('[data-open="' + MINE + '"]').click();
      await until(async () => (await page.locator('.te-stop').count()) === O1.stops.length);
      const S0 = O1.stops[0], S1 = O1.stops[1];
      const stop = (ref) => page.locator('.te-stop[data-stop="' + ref + '"]');
      await openStop(stop(S0.ref));
      // A new item, under the last one: it takes that one's report section.
      await stop(S0.ref).locator('[data-add-item]').click();
      const fresh = stop(S0.ref).locator('.te-item').last();
      await fresh.locator('[data-k*="\\"op\\":\\"item\\""]').fill('Swale');
      ok(label + ': a new item comes under the last, its report section that one’s', (await fresh.locator('[data-sys]').inputValue()) === S0.items[S0.items.length - 1].system);
      await fresh.locator('[data-add-line][data-kind="deficiency"]').click();
      const nl = fresh.locator('.te-line').last();
      await nl.locator('[data-k*="\\"f\\":\\"name\\""]').fill('Standing water');
      await nl.locator('[data-k*="\\"f\\":\\"text\\""]').fill('Water stands in the swale after rain.');
      await nl.locator('select[data-k*="\\"f\\":\\"rating\\""]').selectOption('maintenance');
      await fresh.locator('[data-item-up]').click();
      // In a stop whose items print under another section, a new item takes that one (then it's deleted again).
      const SX = O1.stops.find((x) => x.items.length && x.items[x.items.length - 1].system !== O1.systems[0].id && x !== S0 && x !== S1);
      await openStop(stop(SX.ref));
      await stop(SX.ref).locator('[data-add-item]').click();
      const sx = stop(SX.ref).locator('.te-item').last();
      ok(label + ': a new item in another stop takes that stop’s section (' + SX.items[SX.items.length - 1].system + ')', (await sx.locator('[data-sys]').inputValue()) === SX.items[SX.items.length - 1].system);
      await sx.locator('[data-del-item]').click();
      // An item of the next stop, moved here; a kept comment deleted; a kept item deleted.
      const moved = S1.items[0];
      await openStop(stop(S1.ref));
      await page.locator('.te-item[data-item="' + moved.ref + '"] [data-item-to]').selectOption(S0.ref);
      const item0 = page.locator('.te-item[data-item="' + ITEM.ref + '"]');
      const lim = ITEM.lines.find((l) => l.kind === 'limitation');
      await item0.locator('.te-line[data-line="' + ITEM.ref + '|limitation|' + lim.position + '"] [data-del-line]').click();
      await page.locator('.te-item[data-item="' + S0.items[1].ref + '"] [data-del-item]').click();
      await item0.locator('[data-sys]').selectOption('structure');
      // A new stop with an item; the first stop moved down; a category renamed.
      await page.locator('[data-add-stop]').click();
      const ns = page.locator('.te-stop').last();
      await ns.locator('.te-stop-head [data-k]').fill('Pool & spa');
      await ns.locator('[data-add-item]').click();
      await ns.locator('.te-item').last().locator('[data-k*="\\"op\\":\\"item\\""]').fill('Pool barrier');
      await stop(S0.ref).locator('[data-stop-down]').click();
      await page.locator('[data-cats] [data-k*="\\"id\\":\\"maintenance\\""]').fill('Upkeep');
      ok(label + ': a renamed category reads so at once in every finding’s list', (await item0.locator('select[data-k*="rating"] option[value="maintenance"]').allTextContents()).every((t) => t === 'Upkeep'));
      ok(label + ': the stop’s title follows its name as typed, and items are counted', (await ns.locator('summary b').textContent()) === 'Pool & spa' && /1 item/.test(await ns.locator('summary em').textContent()));
      if (SHOTS) { await fresh.scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SHOTS, 'te-b-' + label + '.png') }); await page.locator('[data-cats]').screenshot({ path: path.join(SHOTS, 'te-b-cats-' + label + '.png') }); }
      await page.locator('[data-save]').click();
      await until(async () => /^Saved/.test(await said(page)), 8000);
      const up = posts(o), pushed = tplPushes(biz);
      const text = up.length ? up[0].bytes.toString('utf8') : '', out = text ? TE.outline(text) : null;
      const st = (ref) => out.stops.find((x) => x.ref === ref);
      const s0 = out && st(S0.ref), refsOf = (x) => x.items.map((i) => i.ref);
      ok(label + ': saved as version 2 with everything in it: the new item (its own ref, in place, with its finding), the moved item (its old ref), the deleted ones gone',
        !!out && out.version === '2' && pushed.length === 1 && pushed[0].data.version === '2' &&
        JSON.stringify(refsOf(s0)) === JSON.stringify([S0.items[0].ref].concat(S0.items.slice(2, -1).map((i) => i.ref), [S0.ref + '.swale', S0.items[S0.items.length - 1].ref, moved.ref])) &&
        s0.items.find((i) => i.ref === S0.ref + '.swale').lines.some((l) => l.kind === 'deficiency' && l.name === 'Standing water' && l.rating === 'maintenance' && l.text === 'Water stands in the swale after rain.') &&
        !refsOf(st(S1.ref)).includes(moved.ref), out ? JSON.stringify(refsOf(s0).map((r) => r.slice(MINE.length + 1))) : 'none');
      const i0 = out && s0.items.find((i) => i.ref === ITEM.ref);
      ok(label + ': the deleted comment is gone, the others keep their positions; the item prints under its new section',
        !!i0 && !i0.lines.some((l) => l.kind === 'limitation' && l.position === lim.position) && i0.system === 'structure' &&
        JSON.stringify(i0.lines.map((l) => l.position)) === JSON.stringify(ITEM.lines.filter((l) => l !== lim).map((l) => l.position)));
      ok(label + ': the new stop has its ref and its item, last; the first stop moved down one; the category renamed',
        !!out && out.stops[0].ref === S1.ref && out.stops[1].ref === S0.ref && out.stops[out.stops.length - 1].ref === MINE + '.pool-spa' &&
        JSON.stringify(refsOf(out.stops[out.stops.length - 1])) === JSON.stringify([MINE + '.pool-spa.pool-barrier']) &&
        out.ratings.find((r) => r.id === 'maintenance').label === 'Upkeep', out ? out.stops.slice(0, 2).map((x) => x.ref).join(',') : '');
      ok(label + ': no errors, nothing else leaves the site' + (w === PHONE ? ', nothing off the side' : ''), o.errs.length === 0 && o.away.length === 0 &&
        (w !== PHONE || await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)), JSON.stringify([o.errs, o.away]));
      await o.ctx.close();
    });
  }

  await group('drag to move; Discard; no stop left', async () => {
    const r1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
    const biz = bizServer([r1, dflt(MINE, 1000)]), files = new Map([[fileName(r1), Buffer.from(V1)]]);
    // Tall enough that a dragged item and the one it is dropped on are both on screen (a test's drag doesn't scroll).
    const o = await open(browser, { w: WIDE, h: 2400, biz, files });
    const { page } = o;
    await page.waitForSelector('[data-open="' + MINE + '"]');
    await page.locator('[data-open="' + MINE + '"]').click();
    await until(async () => (await page.locator('.te-stop').count()) === O1.stops.length);
    const S0 = O1.stops[0];
    const stopRefs = async () => page.locator('.te-stop').evaluateAll((ds) => ds.map((d) => d.getAttribute('data-stop')));
    // Dragged by the handles: the drag's own events, as a browser sends them (a headless browser starts a real drag
    // only now and then, so a real one can't be checked).
    const dragEvents = (src, dst) => page.evaluate(([a, b]) => {
      const dt = new DataTransfer(), g = document.querySelector(a), t = document.querySelector(b);
      const fire = (el, type) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
      fire(g, 'dragstart'); fire(t, 'dragenter'); fire(t, 'dragover'); fire(t, 'drop'); fire(g, 'dragend');
    }, [src, dst]);
    await openStop(page.locator('.te-stop').first());
    const itemRefs = async () => page.locator('.te-stop').first().locator('.te-item').evaluateAll((xs) => xs.map((x) => x.getAttribute('data-item')));
    ok('only the handles are draggable, never a box of words', await page.locator('.te-item[draggable="true"], .te-stop[draggable="true"], [data-k][draggable="true"]').count() === 0 &&
      await page.locator('.te-grip[draggable="true"]').count() > 0);
    await dragEvents('.te-item[data-item="' + S0.items[1].ref + '"] .te-grip', '.te-item[data-item="' + S0.items[0].ref + '"] .te-item-head input');
    ok('drag an item onto another (over its words): it goes before it', JSON.stringify((await itemRefs()).slice(0, 3)) === JSON.stringify([S0.items[1].ref, S0.items[0].ref, S0.items[2].ref]), JSON.stringify((await itemRefs()).slice(0, 3)));
    await dragEvents('.te-item[data-item="' + S0.items[0].ref + '"] .te-grip', '.te-stop[data-stop="' + O1.stops[2].ref + '"] > summary');
    ok('drag an item onto another stop: it goes last there', (await page.locator('.te-stop[data-stop="' + O1.stops[2].ref + '"] .te-item').last().getAttribute('data-item')) === S0.items[0].ref);
    await page.locator('.te-stop').first().locator('summary').click();
    await dragEvents('.te-stop:nth-child(4) > summary', '.te-stop:nth-child(1) > summary');
    ok('drag a stop onto another: it takes its place', (await stopRefs())[0] === O1.stops[3].ref, (await stopRefs()).slice(0, 4).join(','));
    await openStop(page.locator('.te-stop').first());
    await page.locator('.te-stop').first().locator('[data-del-stop]').click();
    await page.locator('[data-discard]').click();
    ok('Discard puts every stop and item back, in order', JSON.stringify(await stopRefs()) === JSON.stringify(O1.stops.map((x) => x.ref)) && !(await page.locator('[data-bar]').isVisible()));
    for (let n = O1.stops.length; n > 0; n--) { await openStop(page.locator('.te-stop').first()); await page.locator('.te-stop').first().locator('[data-del-stop]').click(); }
    await page.locator('[data-save]').click();
    ok('every stop deleted: it says a template needs one, and writes nothing', await until(async () => await said(page) === 'A template needs at least one stop.') &&
      posts(o).length === 0 && biz.pushed.length === 0);
    await o.ctx.close();
  });

  /* ---- deleting one of his templates (2026-11-26): the phone's Remove, on the web ---- */
  const startDel = async (rows, extra) => {
    const files = new Map([[fileName(rows[0]), Buffer.from(V1)]]);
    const biz = bizServer(rows), o = await open(browser, Object.assign({ biz, files }, extra || {}));
    await o.page.locator('[data-open="' + MINE + '"]').click();
    await until(async () => await o.page.locator('[data-edit]').isVisible() && (await o.page.locator('[data-name]').inputValue()) === 'My Walkthrough');
    return { o, biz, files, page: o.page };
  };
  const pushedOf = (biz, kind) => biz.pushed.filter((r) => r.kind === kind);

  await group('delete one of his own: asked first; Keep it changes nothing; Delete sends the phone\'s removal; Undo brings it back', async () => {
    const R1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
    const { o, biz, files, page } = await startDel([R1]);
    ok('his own template has Delete', await page.locator('[data-delete]').isVisible());
    await page.locator('[data-delete]').click();
    const q = await page.locator('[data-del-q]').textContent();
    ok('asked first: it names the template and says inspections made with it keep it; not his default, so no note', await page.locator('[data-del-ask]').isVisible() &&
      /Delete “My Walkthrough”\?/.test(q) && /Inspections already made with it keep it/.test(q) && await page.locator('[data-del-default]').isHidden(), q);
    await page.locator('[data-del-no]').click();
    ok('Keep it: the question goes, nothing sent', await page.locator('[data-del-ask]').isHidden() && biz.pushed.length === 0);
    await page.locator('[data-delete]').click();
    await page.locator('[data-del-yes]').click();
    await until(async () => await page.locator('[data-gone]').isVisible());
    const rm = pushedOf(biz, 'inspection_templates').pop(), base = await TS.contentKey(V1, digest);
    ok('the removal is the phone\'s: deleted_at and data.deletedAt the same time, after the row\'s; only the removal\'s columns; base = the content key of the file it read',
      rm && rm.id === MINE && rm.deleted_at !== null && rm.data.deletedAt === rm.deleted_at && rm.updated_at === rm.deleted_at && rm.updated_at > R1.updated_at &&
      JSON.stringify(Object.keys(rm.data).sort()) === JSON.stringify(['base', 'createdAt', 'deletedAt', 'id', 'ownerAccountId', 'updatedAt']) &&
      rm.data.base === base && rm.data.ownerAccountId === ME, JSON.stringify(rm));
    ok('not his default: the one new inspections start from is left alone', pushedOf(biz, 'template_default').length === 0);
    ok('gone from his list and the editor; said, with Undo; its file stays', (await page.locator('[data-open="' + MINE + '"]').count()) === 0 && await page.locator('[data-edit]').isHidden() &&
      /^Deleted “My Walkthrough”\.$/.test(await page.locator('[data-gone-t]').textContent()) && await page.locator('[data-gone-undo]').isVisible() &&
      files.has(fileName(R1)) && !o.fileCalls.some((c) => c.method !== 'GET' && c.method !== 'POST'));
    await page.locator('[data-gone-undo]').click();
    await until(async () => (await page.locator('[data-open="' + MINE + '"]').count()) === 1 && await page.locator('[data-edit]').isVisible());
    const back = pushedOf(biz, 'inspection_templates').pop();
    ok('Undo: the same file back, live, after the removal; it opens again', back.deleted_at === null && back.data.deletedAt === null && back.updated_at > rm.updated_at &&
      back.data.sha256 === R1.data.sha256 && back.data.version === R1.data.version && back.data.name === R1.data.name && back.data.byteLength === R1.data.byteLength &&
      back.data.source === R1.data.source && back.data.base === base && /is back on your list/.test(await page.locator('[data-gone-t]').textContent()) &&
      (await page.locator('[data-name]').inputValue()) === 'My Walkthrough', JSON.stringify(back));
    ok('no errors; nothing asked of anyone else', !o.errs.length && !o.away.length, o.errs.concat(o.away).join(' | ').slice(0, 200));
    await o.ctx.close();
  });

  await group('his default: said before; after, new inspections start from Walkthrough, as on the phone; Undo doesn\'t make it the default again', async () => {
    const R1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
    const { o, biz, page } = await startDel([R1, dflt(MINE, 1100)]);
    await page.locator('[data-delete]').click();
    const note = await page.locator('[data-del-default]').textContent();
    ok('the question says new inspections start from it, and from Walkthrough once it\'s deleted', await page.locator('[data-del-default]').isVisible() && /start from “Walkthrough”/.test(note), note);
    await page.locator('[data-del-yes]').click();
    await until(async () => await page.locator('[data-gone]').isVisible());
    const d = pushedOf(biz, 'template_default').pop(), rm = pushedOf(biz, 'inspection_templates').pop();
    ok('the default is none chosen, sent with the removal, at the same time', d && d.data.templateId === null && d.deleted_at === null && d.data.deletedAt === null && d.updated_at === rm.updated_at && d.updated_at > 1100, JSON.stringify(d));
    ok('said; Walkthrough is now the one used', /New inspections now start from “Walkthrough”/.test(await page.locator('[data-gone-t]').textContent()) &&
      /Used for new inspections/.test(await page.locator('[data-open="ours"]').textContent()));
    const n = pushedOf(biz, 'template_default').length;
    await page.locator('[data-gone-undo]').click();
    await until(async () => (await page.locator('[data-open="' + MINE + '"]').count()) === 1);
    ok('Undo: back, but not the default (the phone\'s Undo neither), and it says how to make it so', pushedOf(biz, 'template_default').length === n &&
      /still start from “Walkthrough”/.test(await page.locator('[data-gone-t]').textContent()));
    await o.ctx.close();
  });

  await group('Inspyx\'s own: never a Delete', async () => {
    const R1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
    const { o, page } = await startDel([R1]);
    await page.locator('[data-open="ours"]').click();
    await until(async () => await page.locator('[data-ro]').isVisible());
    ok('no Delete on Inspyx\'s template', await page.locator('[data-delete]').isHidden());
    await o.ctx.close();
  });

  await group('changed elsewhere meanwhile: deleted already; a newer version there (its base is that one); Undo after another device brought it back', async () => {
    {
      const R1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
      const { o, biz, page } = await startDel([R1]);
      biz.put(TS.removalRow(R1, ME, 2000, 'x'));
      const n = biz.pushed.length;
      await page.locator('[data-delete]').click(); await page.locator('[data-del-yes]').click();
      await until(async () => await page.locator('[data-gone]').isVisible());
      ok('deleted on another device: said, nothing sent, no Undo', biz.pushed.length === n && /already deleted on another device/.test(await page.locator('[data-gone-t]').textContent()) &&
        await page.locator('[data-gone-undo]').isHidden());
      await o.ctx.close();
    }
    {
      const R1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
      const { o, biz, files, page } = await startDel([R1]);
      const V2 = TS.makeCopy(COPY, MINE, 'My Walkthrough, edited on the phone'), R2 = rowOf(MINE, 'My Walkthrough, edited on the phone', V2, 1500);
      files.set(fileName(R2), Buffer.from(V2)); biz.put(R2);
      await page.locator('[data-delete]').click(); await page.locator('[data-del-yes]').click();
      await until(async () => await page.locator('[data-gone]').isVisible());
      const rm = pushedOf(biz, 'inspection_templates').pop();
      ok('a newer version there: the removal\'s base is its content key, after its time', rm.data.base === await TS.contentKey(V2, digest) && rm.updated_at > 1500, JSON.stringify(rm.data));
      await o.ctx.close();
    }
    {
      const R1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
      const { o, biz, page } = await startDel([R1]);
      await page.locator('[data-delete]').click(); await page.locator('[data-del-yes]').click();
      await until(async () => await page.locator('[data-gone]').isVisible());
      biz.put(Object.assign(rowOf(MINE, 'My Walkthrough', V1, 9e12)));
      const n = biz.pushed.length;
      await page.locator('[data-gone-undo]').click();
      await until(async () => /another device/.test(await page.locator('[data-gone-t]').textContent()));
      ok('Undo after another device brought it back: that stands, nothing sent', biz.pushed.length === n);
      await o.ctx.close();
    }
  });

  await group('Undo while another template is open with changes not saved: it comes back in the list; those changes stay (Codex on #114)', async () => {
    const SECOND = 'inspector.second', V9 = TS.makeCopy(COPY, SECOND, 'Second one');
    const R1 = rowOf(MINE, 'My Walkthrough', V1, 1000), R9 = rowOf(SECOND, 'Second one', V9, 1000);
    const { o, files, page } = await startDel([R1, R9]);
    files.set(fileName(R9), Buffer.from(V9));
    await page.locator('[data-delete]').click(); await page.locator('[data-del-yes]').click();
    await until(async () => await page.locator('[data-gone]').isVisible());
    await page.locator('[data-open="' + SECOND + '"]').click();
    await until(async () => (await page.locator('[data-name]').inputValue()) === 'Second one');
    await page.locator('[data-name]').fill('Second one, renamed');
    await page.locator('[data-gone-undo]').click();
    await until(async () => (await page.locator('[data-open="' + MINE + '"]').count()) === 1);
    await new Promise((r) => setTimeout(r, 400));
    ok('back in the list; the other template stays open with his change', (await page.locator('[data-name]').inputValue()) === 'Second one, renamed' &&
      /is back on your list/.test(await page.locator('[data-gone-t]').textContent()), (await page.locator('[data-name]').inputValue()) + ' / ' + (await page.locator('[data-gone-t]').textContent()));
    await o.ctx.close();
  });

  await group('deleted with the report preview open at a middle width: the list, and its Undo, show again (Codex on #114)', async () => {
    const R1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
    const { o, page } = await startDel([R1], { w: 1200 });
    await until(async () => (await page.locator('.te-stop').count()) > 0);
    await openStop(page.locator('.te-stop').first());
    await page.locator('.te-item[data-item="' + ITEM.ref + '"] [data-see]').click();
    await until(async () => await page.locator('[data-preview]').isVisible());
    ok('the preview takes the list\'s place (as it should, before)', await page.locator('.te-list').isHidden());
    await page.locator('[data-delete]').click(); await page.locator('[data-del-yes]').click();
    await until(async () => await page.locator('[data-gone]').isVisible(), 4000);
    ok('after: the preview gone, the list and Undo shown', await page.locator('[data-preview]').isHidden() && await page.locator('.te-list').isVisible() &&
      await page.locator('[data-gone-undo]').isVisible());
    await o.ctx.close();
  });

  await group('Undo after another device brought it back, edited it and deleted it again: that device\'s removal stands (Codex on #114)', async () => {
    const R1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
    const { o, biz, page } = await startDel([R1]);
    await page.locator('[data-delete]').click(); await page.locator('[data-del-yes]').click();
    await until(async () => await page.locator('[data-gone]').isVisible());
    const mine = pushedOf(biz, 'inspection_templates').pop();
    biz.put(TS.removalRow(R1, ME, mine.updated_at + 5000, 'another-edit'));
    const n = biz.pushed.length;
    await page.locator('[data-gone-undo]').click();
    await until(async () => /another device/.test(await page.locator('[data-gone-t]').textContent()));
    ok('nothing sent; said', biz.pushed.length === n);
    await o.ctx.close();
  });

  await group('the feed down: nothing sent, said, the template still open', async () => {
    const R1 = rowOf(MINE, 'My Walkthrough', V1, 1000);
    const { o, biz, page } = await startDel([R1]);
    biz.down = true;
    await page.locator('[data-delete]').click(); await page.locator('[data-del-yes]').click();
    await until(async () => (await page.locator('[data-say]').getAttribute('data-said')) === 'p-failed');
    ok('said; nothing sent; still open', biz.pushed.length === 0 && await page.locator('[data-edit]').isVisible() && await page.locator('[data-gone]').isHidden());
    await o.ctx.close();
  });

  for (const [w, big] of [[375, false], [393, false], [430, false], [375, true]]) {
    await group('delete measured at ' + w + (big ? ', large text' : ''), async () => {
      const R1 = rowOf(MINE, 'A template with a much longer name than most', V1, 1000);
      const files = new Map([[fileName(R1), Buffer.from(V1)]]);
      const biz = bizServer([R1, dflt(MINE, 1100)]), o = await open(browser, { biz, files, w });
      const page = o.page;
      if (big) await page.evaluate(() => { document.body.style.zoom = '1.3'; });
      await page.locator('[data-open="' + MINE + '"]').click();
      await until(async () => await page.locator('[data-edit]').isVisible());
      await page.locator('[data-delete]').click();
      const fit = async (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { page: document.documentElement.scrollWidth, vw: innerWidth, right: r.right }; }, sel);
      const a = await fit('[data-del-ask]'), b0 = await fit('[data-delete]');
      ok('the question and Delete fit', a.page <= a.vw && a.right <= a.vw + 0.5 && b0.right <= b0.vw + 0.5, JSON.stringify([a, b0]));
      if (SHOTS) await page.locator('[data-del-ask]').screenshot({ path: path.join(SHOTS, 'tpl-del-ask-' + w + (big ? '-large' : '') + '.png') });
      await page.locator('[data-del-yes]').click();
      await until(async () => await page.locator('[data-gone]').isVisible());
      const g = await fit('[data-gone]');
      ok('the "Deleted", with Undo, fits', g.page <= g.vw && g.right <= g.vw + 0.5, JSON.stringify(g));
      if (SHOTS) await page.locator('[data-gone]').screenshot({ path: path.join(SHOTS, 'tpl-del-gone-' + w + (big ? '-large' : '') + '.png') });
      await o.ctx.close();
    });
  }

  await browser.close();
  console.log(failed ? failed + ' FAILED' : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();

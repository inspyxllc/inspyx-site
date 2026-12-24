// Self-checks for the desk: /desk (2026-12-24), against the contract docs/desk.md in the app's repo.
// NOTHING REAL IS ASKED OR CHANGED HERE. The desk function and its file store are stand-ins this test runs itself.
// The sign-in in the browser is a made-up one that exists nowhere; any other request that tries to leave the site is
// stopped and counted as a failure. The photos are made here, with EXIF written into them by this test.
// usage: node tools/serve.js &   then   node tools/check_desk.js
//        (pictures of the three views: SHOTS=<dir>; Safari's engine: BROWSER=webkit)
const playwright = require('playwright');
const crypto = require('crypto');
const engine = process.env.BROWSER === 'webkit' ? playwright.webkit : playwright.chromium;

const url = (process.env.URL || 'http://localhost:4173/').replace(/\/?$/, '/');
const TIMEOUT = /localhost/.test(url) ? 8000 : 20000;
const HOME = new URL(url).origin;
const SERVER = 'https://btxlrfvqifnrnxffohsz.supabase.co';
const DESK = SERVER + '/functions/v1/desk';
const SHOTS = process.env.SHOTS || '';
const WIDE = 1360, PHONE = 380;
const kept = JSON.stringify({ access: 'test-access-1', renew: 'test-renew-1', ends: Date.now() + 3600e3, id: '11111111-1111-4111-8111-111111111111', email: 'pat@example.com' });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, PUT, OPTIONS' };
const MARKUP = '<img src=x onerror="window.__ran=1"><b>bold</b>';
let failed = 0, total = 0;
const ok = (name, cond, extra) => { total++; if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (cond || !extra ? '' : '  [' + extra + ']')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };
const until = async (fn, ms) => { const end = Date.now() + (ms || TIMEOUT); for (;;) { if (await fn()) return true; if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 50)); } };

/* An EXIF block: when (with offset) and where. Big or little endian. */
function exifBlock(o) {
  const le = o.little !== false;
  const b = Buffer.alloc(400);
  const u16 = (v, at) => (le ? b.writeUInt16LE(v, at) : b.writeUInt16BE(v, at));
  const u32 = (v, at) => (le ? b.writeUInt32LE(v, at) : b.writeUInt32BE(v, at));
  b.write(le ? 'II' : 'MM', 0); u16(42, 2); u32(8, 4);
  const entry = (at, tag, type, count, value) => { u16(tag, at); u16(type, at + 2); u32(count, at + 4); u32(value, at + 8); };
  // IFD0 at 8: two pointers.
  u16(2, 8); entry(10, 0x8769, 4, 1, 40); entry(22, 0x8825, 4, 1, 80);
  // Exif IFD at 40.
  u16(o.offset ? 2 : 1, 40); entry(42, 0x9003, 2, 20, 200); b.write(o.when + '\0', 200);
  if (o.offset) { entry(54, 0x9011, 2, 7, 230); b.write(o.offset + '\0', 230); }
  // GPS IFD at 80.
  u16(4, 80);
  const ref = (at, tag, letter) => { u16(tag, at); u16(2, at + 2); u32(2, at + 4); b.write(letter + '\0', at + 8); };
  ref(82, 1, o.latRef); entry(94, 2, 5, 3, 250); ref(106, 3, o.lonRef); entry(118, 4, 5, 3, 280);
  const dms = (at, deg) => { const d = Math.floor(deg), m = Math.floor((deg - d) * 60), s = Math.round(((deg - d) * 60 - m) * 60 * 1000); [[d, 1], [m, 1], [s, 1000]].forEach((r, i) => { u32(r[0], at + i * 8); u32(r[1], at + i * 8 + 4); }); };
  dms(250, o.lat); dms(280, o.lon);
  const head = Buffer.alloc(10);
  head.writeUInt16BE(0xFFE1, 0); head.writeUInt16BE(b.length + 8, 2); head.write('Exif\0\0', 4, 'latin1');
  return Buffer.concat([head, b]);
}
const withExif = (jpeg, block) => Buffer.concat([jpeg.subarray(0, 2), block, jpeg.subarray(2)]);

/* A JPEG drawn in the browser; noisy ones are hard to compress. */
async function jpeg(browser, w, h, noisy, shade) {
  const page = await browser.newPage();
  const data = await page.evaluate(([w, h, noisy, shade]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    if (noisy) {
      const d = g.createImageData(w, h);
      for (let i = 0; i < d.data.length; i += 65536) crypto.getRandomValues(d.data.subarray(i, Math.min(i + 65536, d.data.length)));
      for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
      g.putImageData(d, 0, 0);
    } else {
      g.fillStyle = shade || '#8E8A82'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#EFEDE6'; g.fillRect(w * .3, h * .15, w * .4, h * .75);
      g.strokeStyle = '#C62828'; g.lineWidth = w / 60; g.beginPath(); g.arc(w * .66, h * .35, w * .14, 0, 7); g.stroke();
    }
    return c.toDataURL('image/jpeg', .97).split(',')[1];
  }, [w, h, noisy, shade]);
  await page.close();
  return Buffer.from(data, 'base64');
}

const REQUEST = 'I completed two inspections today. Sort everything by property and prepare both reports.';
/* The desk function, standing in: it keeps what the page sends and answers as docs/desk.md says. */
function server(o) {
  const s = { calls: [], puts: [], stored: {}, jobs: {}, fail: o.fail || null, putFails: o.putFails || {}, missing: o.missing || 0, approveError: null, picture: o.picture, recent: o.recent || [] };
  const view = (j) => JSON.parse(JSON.stringify(j));
  const make = (body) => {
    let n = 0;
    const files = body.files.map((f) => ({ id: 'f' + String(++n).padStart(3, '0'), kind: f.kind, name: f.name, taken_at: f.taken_at || null, inspection_id: null, item_id: null, aside: null }));
    return { id: 'job-1', request: body.request, state: 'uploading', summary: null, fail: null, doing: '', counts: { files: files.length, placed: 0, aside: 0 }, inspections: [], questions: [], findings: [], files };
  };
  /* The work, done at once: two properties, three drafts, one question about the last photo. */
  const work = (j) => {
    const photos = j.files.filter((f) => f.kind === 'photo'), note = j.files.find((f) => f.kind === 'note') || j.files[0];
    const [a, b, c, d] = photos;
    [a, c].forEach((f) => { f.inspection_id = 'i-alder'; f.item_id = 'wh'; });
    b.inspection_id = 'i-bay'; b.item_id = 'deck';
    note.inspection_id = 'i-alder';
    j.state = 'asking'; j.doing = 'Drafting the findings';
    j.inspections = [
      { id: 'i-alder', title: '418 Alder Court', address: '418 Alder Court', photos: 2, filed: 0, places: [{ item_id: 'wh', name: 'Garage, water heater', files: [a.id, c.id] }] },
      { id: 'i-bay', title: '2207 Bayview Drive', address: '2207 Bayview Drive', photos: 1, filed: 0, places: [{ item_id: 'deck', name: 'Exterior, rear deck', files: [b.id] }] }
    ];
    j.counts = { files: j.files.length, placed: j.files.length - 1, aside: 0 };
    const draft = (id, house, place, files, title, rating, extra) => Object.assign({ id, inspection_id: house, place, files, quotes: [], title, rating, details: 'Details for ' + title, implication: 'Why it matters.', recommendation: 'Have it repaired.', trade: 'Plumber', location: place, check_note: 'The note and the photo agree.', look_closely: false, state: 'draft' }, extra || {});
    j.findings = [
      draft('a1', 'i-alder', 'Garage, water heater', [a.id, c.id], 'Relief valve has no discharge pipe', 'safety_hazard', { quotes: [{ file: note.id, words: 'no pipe on TPR' }] }),
      draft('a2', 'i-alder', 'Interior, hallway', [a.id], 'Stain on the hallway ceiling ' + MARKUP, null, { look_closely: true, check_note: MARKUP }),
      draft('b1', 'i-bay', 'Exterior, rear deck', [b.id], 'Deck attached with nails only', 'safety_hazard')
    ];
    j.questions = [{ id: 'q1', text: 'Which house is this photo from?', why: 'It was taken between the two visits. ' + MARKUP, options: [{ id: 'alder', label: '418 Alder Court' }, { id: 'bay', label: '2207 Bayview Drive' }, { id: 'none', label: 'Leave it out' }], files: [d.id], answer: null }];
  };
  s.work = work;
  s.answer = (body) => {
    if (s.fail && (!s.fail.action || s.fail.action === body.action)) return { status: s.fail.status, json: { error: s.fail.error } };
    const j = s.jobs[body.job];
    if (body.action === 'open') return { status: 200, json: { inspections: [{ id: 'i-alder', title: '418 Alder Court', address: '418 Alder Court', date: '2026-12-24' }, { id: 'i-x', title: MARKUP, address: '', date: '2026-12-23' }], jobs: s.recent } };
    if (body.action === 'start') { s.jobs['job-1'] = make(body); return { status: 200, json: { job: 'job-1', uploads: s.jobs['job-1'].files.filter((f) => f.kind !== 'note').map((f) => ({ file: f.id, url: SERVER + '/storage/v1/object/upload/sign/desk/' + f.id + '?token=t' })) } }; }
    if (!j) return { status: 404, json: { error: 'not_found' } };
    const f = (j.findings || []).find((x) => x.id === body.finding);
    if (body.action === 'uploaded') {
      const need = j.files.filter((x) => x.kind !== 'note' && !s.stored[x.id]).map((x) => x.id);
      if (s.missing > 0) { s.missing--; need.push(j.files.find((x) => x.kind === 'photo').id); }
      if (!need.length) work(j);
      return { status: 200, json: { state: j.state, missing: need } };
    }
    if (body.action === 'photo') return { status: 200, json: { url: SERVER + '/storage/v1/object/sign/desk/' + body.file + '?token=t' } };
    if (body.action === 'answer') {
      const q = j.questions.find((x) => x.id === body.question);
      q.answer = body.option;
      const last = j.files.filter((x) => x.kind === 'photo')[3];
      if (body.option === 'none') { last.aside = 'You said to leave it out ' + MARKUP; j.counts.aside = 1; } else {
        const house = j.inspections.find((h) => h.id === 'i-' + body.option);
        last.inspection_id = house.id; house.photos++; house.places.push({ item_id: 'attic', name: 'Attic', files: [last.id] }); j.counts.placed++;
      }
      j.state = 'ready'; j.summary = 'Two inspections sorted, 3 findings drafted.'; j.doing = '';
    }
    if (body.action === 'edit') { if (f.state !== 'draft') return { status: 409, json: { error: 'changed' } }; ['title', 'rating', 'details', 'implication', 'recommendation', 'trade', 'location'].forEach((k) => { if (k in body) f[k] = body[k]; }); }
    if (body.action === 'approve') {
      if (s.approveError) return { status: 409, json: { error: s.approveError } };
      if (!f.rating) return { status: 409, json: { error: 'rating' } };
      f.state = 'approved';
    }
    if (body.action === 'leave_out') f.state = 'left_out';
    if (body.action === 'undo') f.state = 'draft';
    if (body.action === 'file_photos') { const h = j.inspections.find((x) => x.id === body.inspection); h.filed = h.photos; }
    if (body.action === 'stop') j.state = 'stopped';
    return { status: 200, json: view(j) };
  };
  return s;
}

async function open(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w || WIDE, height: 900 }, locale: 'en-US', timezoneId: 'America/New_York' });
  await ctx.addInitScript((v) => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); if (v === null) localStorage.removeItem('inspyx.signin'); else localStorage.setItem('inspyx.signin', v); } } catch (e) { /* none */ }
    window.__refused = []; document.addEventListener('securitypolicyviolation', (e) => window.__refused.push(e.violatedDirective + ' ' + e.blockedURI)); }, o.store === undefined ? kept : o.store);
  const page = await ctx.newPage();
  page.setDefaultTimeout(TIMEOUT);
  const s = o.server, errs = [], away = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
  await page.route((u) => !u.href.startsWith(HOME) && !u.href.startsWith('data:') && !u.href.startsWith('blob:'), async (route) => {
    const req = route.request(), u = req.url();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (u.startsWith(SERVER + '/storage/v1/object/upload/sign/desk/')) {
      const id = u.split('/desk/')[1].split('?')[0];
      const body = req.postDataBuffer();
      s.puts.push({ id, type: req.headers()['content-type'], body });
      if (s.putFails[id] > 0) { s.putFails[id]--; return route.fulfill({ status: 500, headers: CORS, body: '' }); }
      s.stored[id] = body;
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '{}' });
    }
    if (u.startsWith(SERVER + '/storage/v1/object/sign/desk/')) return route.fulfill({ status: 200, contentType: 'image/jpeg', headers: CORS, body: s.picture });
    if (u !== DESK) { away.push(u); return route.abort(); }
    const body = JSON.parse(req.postData() || '{}');
    s.calls.push({ headers: req.headers(), body });
    const a = s.answer(body);
    return route.fulfill({ status: a.status, contentType: 'application/json', headers: CORS, body: JSON.stringify(a.json) });
  });
  const res = await page.goto(url + 'desk' + (o.hash || ''), { waitUntil: 'load' });
  await page.waitForTimeout(300);
  return { ctx, page, errs, away, res };
}

const shown = (page, sel) => page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => !e.closest('[hidden]') && e.getClientRects().length > 0).map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' | '), sel);
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const small = (page) => page.evaluate(() => [...document.querySelectorAll('button, a[href], summary, input[type=text], textarea, .recent-insp label')].filter((e) => !e.closest('[hidden]') && e.getClientRects().length > 0)
  .filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.tagName + ' ' + e.textContent.trim().slice(0, 30)));
const made = (s, action) => s.calls.filter((c) => c.body.action === action).map((c) => c.body);
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: SHOTS + '/' + name + '.png', fullPage: true }); } };

(async () => {
  const browser = await engine.launch();
  console.log('browser: ' + engine.name() + ' ' + browser.version());
  if (SHOTS) require('fs').mkdirSync(SHOTS, { recursive: true });

  const plain = await jpeg(browser, 1200, 990, false);
  const big = await jpeg(browser, 3200, 2400, true);
  const first = withExif(big, exifBlock({ when: '2026:12:24 09:48:00', offset: '-05:00', lat: 25.9420, latRef: 'N', lon: 80.2456, lonRef: 'W' }));
  const second = withExif(plain, exifBlock({ little: false, when: '2026:12:24 13:22:30', lat: 33.5, latRef: 'S', lon: 70.25, lonRef: 'E' }));
  const file = (name, buffer, mimeType) => ({ name, mimeType: mimeType || 'image/jpeg', buffer });
  const FILES = [
    file('IMG_0412.jpg', first), file('IMG_0533.jpg', second), file('IMG_0420.jpg', await jpeg(browser, 800, 600, false, '#5D656A')),
    file('IMG_0450.jpg', await jpeg(browser, 640, 480, false, '#6F4D2B')),
    file('IMG_0600.heic', Buffer.from('not a picture this browser can open'), 'image/heic'),
    file('walk.m4a', Buffer.from('a voice recording'), 'audio/mp4'),
    file('notes.txt', Buffer.from('WH no pipe on TPR'), 'text/plain'),
    file('contract.pdf', Buffer.from('%PDF'), 'application/pdf')
  ];

  await group('signed out', async () => {
    const s = server({ picture: plain });
    const { page, ctx } = await open(browser, { server: s, store: null });
    ok('signed out: sent to sign in, and nothing asked of the desk', await until(async () => new URL(page.url()).pathname === '/signin') && s.calls.length === 0, page.url());
    await ctx.close();
  });

  for (const [label, w] of [['wide', WIDE], ['phone', PHONE]]) {
    await group('two properties, ' + label, async () => {
      const s = server({ picture: plain, putFails: { f002: 1 } });
      const { page, ctx, errs, away, res } = await open(browser, { server: s, w });
      const h = res.headers();
      ok(label + ': served signed-in and private: its own rule, never cached, noindex in the page',
        /img-src 'self' blob: https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co;/.test(h['content-security-policy'] || '') && /script-src 'self';/.test(h['content-security-policy']) && h['cache-control'] === 'no-store' && h['referrer-policy'] === 'no-referrer' &&
        await page.getAttribute('meta[name="robots"]', 'content') === 'noindex');
      ok(label + ': asks "open" as the signed-in inspector', s.calls[0].headers.authorization === 'Bearer test-access-1' && s.calls[0].body.action === 'open');
      ok(label + ': the question, and the recent inspections, with markup in a title shown as words', (await shown(page, '.tell-ask h1')) === 'What needs to get done?' && (await shown(page, '[data-insp-list]')).includes(MARKUP) && (await page.$$('[data-insp-list] img')).length === 0);
      await page.click('[data-start]');
      ok(label + ': no words, no job: it says to write what you want', (await shown(page, '[data-say]')) === 'Write what you want done first.' && made(s, 'start').length === 0);
      await page.fill('[data-ask]', REQUEST);
      await page.setInputFiles('[data-files]', FILES);
      await until(async () => (await shown(page, '[data-reading]')) === '' && (await page.$$('[data-added] details')).length === 3, 30000);
      ok(label + ': counts what was added', (await shown(page, '[data-added] summary')) === 'Photos4 | Voice recordings1 | Notes1', await shown(page, '[data-added] summary'));
      const cant = await shown(page, '[data-cant-list] li');
      ok(label + ': the photo this browser can\'t open is named, with what to do; so is the file of no use', /IMG_0600\.heicThis browser can't open this photo\. Export it as a JPEG/.test(cant) && /contract\.pdfThis kind of file can't be used here\./.test(cant), cant);
      await page.click('[data-added] details[data-kind="note"] summary');
      await page.click('[data-added] button[aria-label="Remove notes.txt"]');
      ok(label + ': a file can be removed', (await shown(page, '[data-added] summary')) === 'Photos4 | Voice recordings1');
      await page.setInputFiles('[data-files]', [FILES[6], FILES[0]]);
      await until(async () => (await page.$$('[data-added] details')).length === 3);
      ok(label + ': added again it counts again; a file already there is counted once', (await shown(page, '[data-again-count]')) === '1 already added, counted once.' && (await shown(page, '[data-added] summary')) === 'Photos4 | Voice recordings1 | Notes1');
      ok(label + ': nothing runs off the side, and every control is 44 tall (first view)', await sideways(page) && (await small(page)).length === 0, JSON.stringify(await small(page)));
      if (label === 'wide') await shot(page, '1-give-the-job-1360');
      await page.click('[data-insp-list] input[value="i-alder"]');
      await page.click('[data-start]');
      ok(label + ': sent, and on to the work, at #job', await until(async () => (await shown(page, '[data-work-title]')) !== '', 20000) && new URL(page.url()).hash === '#job-1', page.url());
      const start = made(s, 'start')[0];
      ok(label + ': start carries the request, the chosen inspection and each file', start.request === REQUEST && JSON.stringify(start.inspections) === '["i-alder"]' && start.files.length === 6 && JSON.stringify(Object.keys(start.files.find((f) => f.kind === 'note')).sort()) === '["kind","name","text"]');
      const [p1, p2, p3] = start.files.filter((f) => f.kind === 'photo');
      ok(label + ': EXIF time with its offset, and GPS north and west', p1.taken_at === Date.UTC(2026, 11, 24, 14, 48, 0) && Math.abs(p1.lat - 25.942) < 1e-4 && Math.abs(p1.lon + 80.2456) < 1e-4, JSON.stringify(p1));
      ok(label + ': EXIF with no offset is this computer\'s time; GPS south and east; the other byte order', p2.taken_at === Date.UTC(2026, 11, 24, 18, 22, 30) && Math.abs(p2.lat + 33.5) < 1e-4 && Math.abs(p2.lon - 70.25) < 1e-4, JSON.stringify(p2));
      ok(label + ': no EXIF: no time and no place, never the file\'s date', p3.taken_at === null && p3.lat === null && p3.lon === null);
      const sent = start.files.filter((f) => f.kind !== 'note');
      ok(label + ': every file arrives, under the limit, with the size and SHA-256 that were promised', sent.every((f, i) => { const id = 'f00' + (i + 1), b = s.stored[id]; return b && b.length === f.bytes && (f.kind !== 'photo' || (b.length < 1000000 && f.mime === 'image/jpeg' && b[0] === 0xFF && b[1] === 0xD8)) && crypto.createHash('sha256').update(b).digest('hex') === f.sha256; }),
        sent.map((f) => f.name + ':' + f.bytes).join(' '));
      ok(label + ': a large photo is made smaller', first.length > 1000000 && s.stored.f001.length < 1000000, first.length + ' to ' + s.stored.f001.length);
      const side = await page.evaluate(async (b64) => { const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' })); return Math.max(bmp.width, bmp.height); }, s.stored.f001.toString('base64'));
      ok(label + ': its longest side is 2048 at most', side <= 2048 && side > 1000, String(side));
      ok(label + ': an upload that fails is tried again', s.puts.filter((p) => p.id === 'f002').length === 2 && s.puts.find((p) => p.id === 'f001').type === 'image/jpeg' && made(s, 'uploaded').length === 1);

      ok(label + ': the work: title, steps and both properties', (await shown(page, '[data-work-title]')) === 'A question for you' && /5 placed, 0 left out, of 6/.test(await shown(page, '[data-step="sort"]')) && /418 Alder Court/.test(await shown(page, '[data-houses]')) && /2207 Bayview Drive/.test(await shown(page, '[data-houses]')), await shown(page, '[data-step="sort"]'));
      ok(label + ': the question, its choices and its photo; markup stays words', (await shown(page, '[data-questions] h2')) === 'Which house is this photo from?' && (await shown(page, '[data-questions] .options button')) === '418 Alder Court | 2207 Bayview Drive | Leave it out' && (await shown(page, '[data-questions]')).includes(MARKUP) &&
        await until(async () => page.evaluate(() => { const i = document.querySelector('[data-questions] img'); return !!i && i.complete && i.naturalWidth > 0; })) && (await page.$$('[data-questions] b')).length === 0);
      await page.focus('[data-questions] .options button');
      const before = made(s, 'job').length;
      ok(label + ': looks again every 5 seconds, and the focus stays on the choice', await until(async () => made(s, 'job').length > before, 9000) && await page.evaluate(() => document.activeElement.textContent === '418 Alder Court'));
      ok(label + ': nothing runs off the side, every control 44 (the work)', await sideways(page) && (await small(page)).length === 0, JSON.stringify(await small(page)));
      if (label === 'wide') await shot(page, '2-the-work-1360');
      await page.keyboard.press('Enter');
      ok(label + ': answered by keyboard: the answer goes, the question leaves, the work is done', await until(async () => (await shown(page, '[data-work-title]')) === 'Done. Your turn.') && JSON.stringify(made(s, 'answer')[0]) === '{"job":"job-1","action":"answer","question":"q1","option":"alder"}' && (await page.$$('[data-questions] section')).length === 0 && /Two inspections sorted/.test(await shown(page, '[data-summary]')));

      await page.click('[data-review]');
      ok(label + ': the review opens on the first property', (await shown(page, '[data-house-name]')) === '418 Alder Court' && (await shown(page, '[data-tabs] button')) === '418 Alder Court, 2 left | 2207 Bayview Drive, 1 left' && (await shown(page, '[data-house-line]')) === '2 findings are waiting for you. Only what you approve goes in the report.');
      ok(label + ': where it came from, with the quoted words', /“no pipe on TPR” from notes\.txt/.test(await shown(page, '[data-from]')) && /Photo IMG_0412\.jpg/.test(await shown(page, '[data-from]')));
      ok(label + ': the photo, its time, and next and previous', await until(async () => page.evaluate(() => document.querySelector('[data-photo]').naturalWidth > 0)) && /Photo IMG_0412\.jpg, Dec 24, 9:48 AM/.test(await shown(page, '[data-caption]')) && (await shown(page, '[data-shot-count]')) === '1 of 2');
      await page.click('[data-next]');
      ok(label + ': next photo', /IMG_0420/.test(await shown(page, '[data-caption]')) && (await shown(page, '[data-shot-count]')) === '2 of 2');
      if (label === 'wide') await shot(page, '3-review-1360'); else await shot(page, '4-review-380');
      ok(label + ': nothing runs off the side, every control 44 (the review)', await sideways(page) && (await small(page)).length === 0, JSON.stringify(await small(page)));

      // Edit, then approve.
      await page.fill('[data-f="details"]', 'The valve has no discharge pipe.');
      await page.click('[data-approve]');
      ok(label + ': approve saves the edit first, then approves', await until(async () => made(s, 'approve').length === 1) && JSON.stringify(s.calls.filter((c) => /edit|approve/.test(c.body.action)).map((c) => [c.body.action, c.body.details])) === '[["edit","The valve has no discharge pipe."],["approve",null]]' && s.jobs['job-1'].findings[0].details === 'The valve has no discharge pipe.');
      ok(label + ': and moves to the next one waiting', await until(async () => /Stain on the hallway/.test(await page.inputValue('[data-f="title"]'))));
      ok(label + ': no rating: no Approve button, and it says to choose one', (await shown(page, '[data-approve]')) === '' && (await shown(page, '[data-need-rating]')) === 'Choose a rating above to approve this one.' && /Look closely/.test(await shown(page, '[data-list]')));
      ok(label + ': markup in a title, a note or a list is never drawn as markup', (await page.inputValue('[data-f="title"]')).includes(MARKUP) && (await shown(page, '[data-check]')) === MARKUP && (await page.$$('[data-article] b, [data-list] b, [data-list] img')).length === 0 && !(await page.evaluate(() => window.__ran)));
      await page.click('[data-rating="maintenance"]');
      ok(label + ': a rating is saved, pressed, and Approve shows', await until(async () => made(s, 'edit').some((e) => e.rating === 'maintenance')) && await page.getAttribute('[data-rating="maintenance"]', 'aria-pressed') === 'true' && (await shown(page, '[data-approve]')) === 'Approve');
      s.approveError = 'changed';
      await page.click('[data-approve]');
      ok(label + ': refused as changed: said in words', await until(async () => /This changed since you opened it/.test(await shown(page, '[data-say]'))));
      s.approveError = 'published';
      await page.click('[data-approve]');
      ok(label + ': refused as published: said in words', await until(async () => /already published/.test(await shown(page, '[data-say]'))));
      s.approveError = 'rating';
      await page.click('[data-approve]');
      ok(label + ': refused for its rating: said in words', await until(async () => (await shown(page, '[data-say]')) === 'Choose a rating first, then approve.'));
      s.approveError = null;
      await page.click('[data-leave]');
      ok(label + ': leave out', await until(async () => (await shown(page, '[data-house-line]')) === 'You have decided every finding here. Finish the report and send it from your phone.') && s.jobs['job-1'].findings[1].state === 'left_out' && /Left out/.test(await shown(page, '[data-list]')));
      await page.click('[data-list] button:nth-child(2)');
      ok(label + ': a left out finding shows Undo and takes no edits', (await shown(page, '[data-undo]')) === 'Undo' && await page.isDisabled('[data-f="details"]'));
      await page.click('[data-undo]');
      ok(label + ': undo puts it back', await until(async () => s.jobs['job-1'].findings[1].state === 'draft' && (await shown(page, '[data-leave]')) === 'Leave out'));
      await page.click('[data-leave]');
      await until(async () => s.jobs['job-1'].findings[1].state === 'left_out');

      ok(label + ': the other photos by place, the answered one too', (await shown(page, '[data-places] h3')) === 'Attic', await shown(page, '[data-places] h3'));
      await page.click('[data-file]');
      ok(label + ': one button files them', await until(async () => (await shown(page, '[data-filed]')) === 'Filed under their places.') && made(s, 'file_photos')[0].inspection === 'i-alder' && (await shown(page, '[data-file]')) === '');
      await page.click('[data-tabs] button:nth-child(2)');
      ok(label + ': the second property has its own finding', (await page.inputValue('[data-f="title"]')) === 'Deck attached with nails only' && (await shown(page, '[data-all-done]')) === '');
      await page.click('[data-approve]');
      ok(label + ': all decided: the report is finished and sent from the phone', await until(async () => /open the inspection on your phone and send it from there/.test(await shown(page, '[data-all-done]'))));
      await page.reload();
      ok(label + ': opened again from #job, it comes back', await until(async () => (await shown(page, '[data-work-title]')) === 'Done. Your turn.'));
      await page.click('[data-home]');
      ok(label + ': Start something new: back to an empty first view', await until(async () => (await shown(page, '.tell-ask h1')) !== '') && await page.inputValue('[data-ask]') === '');
      const refused = await page.evaluate(() => window.__refused);
      ok(label + ': no errors, nothing else asked, nothing the page\'s rule refuses', errs.length === 0 && away.length === 0 && refused.length === 0, errs.concat(away, refused).join(' | '));
      await ctx.close();
    });
  }

  await group('a file that did not arrive', async () => {
    const s = server({ picture: plain, missing: 1, putFails: { f001: 3 } });
    const { page, ctx } = await open(browser, { server: s });
    await page.fill('[data-ask]', REQUEST);
    await page.setInputFiles('[data-files]', FILES.slice(0, 4));
    await until(async () => (await shown(page, '[data-added] summary')) === 'Photos4');
    await page.click('[data-start]');
    ok('three failed tries: the file is named, with Send them again', await until(async () => (await shown(page, '[data-missing-list]')) === 'IMG_0412.jpg', 15000) && s.puts.filter((p) => p.id === 'f001').length === 3);
    await page.click('[data-resend]');
    ok('Send them again: only that one goes, and the work starts', await until(async () => (await shown(page, '[data-work-title]')) === 'A question for you') && s.puts.filter((p) => p.id === 'f001').length === 4 && s.puts.length === 7);
    await ctx.close();
  });

  await group('a dropped folder', async () => {
    const s = server({ picture: plain });
    const { page, ctx } = await open(browser, { server: s });
    await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(['open grnd L of sink'], 'kitchen.md'));
      dt.items.add(new File(['x'], '.DS_Store'));
      document.querySelector('[data-drop]').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    ok('dropped files are added; the computer\'s own files are passed over', await until(async () => (await shown(page, '[data-added] summary')) === 'Notes1') && (await shown(page, '[data-cant]')) === '');
    ok('Choose a folder takes a whole folder', await page.getAttribute('[data-folder]', 'webkitdirectory') !== null);
    await ctx.close();
  });

  for (const [error, words] of [['role', 'This page is for inspectors. An office sign-in can\'t use it.'], ['off', 'The desk isn\'t switched on for your account.']]) {
    await group('denied ' + error, async () => {
      const s = server({ picture: plain, fail: { status: 403, error } });
      const { page, ctx } = await open(browser, { server: s });
      ok('denied (' + error + '): one plain line, and no form', await until(async () => (await shown(page, '[data-state]')) === words) && (await shown(page, '[data-view]')) === '' && (await shown(page, '[data-again]')) === '');
      await ctx.close();
    });
  }

  await group('failed, then retry', async () => {
    const s = server({ picture: plain, fail: { status: 503, error: 'database' } });
    const { page, ctx } = await open(browser, { server: s });
    ok('the server down: says so, with Try again', await until(async () => /Couldn't reach Gablewalk/.test(await shown(page, '[data-state]'))) && (await shown(page, '[data-again]')) === 'Try again');
    s.fail = null;
    await page.click('[data-again]');
    ok('Try again: the desk opens', await until(async () => (await page.$$('[data-insp-list] li')).length === 2) && (await shown(page, '[data-state]')) === '');
    s.fail = { action: 'start', status: 500, error: 'database' };
    await page.fill('[data-ask]', REQUEST);
    await page.setInputFiles('[data-files]', [FILES[6]]);
    await until(async () => (await shown(page, '[data-added] summary')) === 'Notes1');
    await page.click('[data-start]');
    ok('a start that fails keeps the words and the files', await until(async () => /Couldn't send that/.test(await shown(page, '[data-say]'))) && await page.inputValue('[data-ask]') === REQUEST && (await shown(page, '[data-added] summary')) === 'Notes1' && !(await page.isDisabled('[data-start]')));
    await ctx.close();
  });

  await group('a job by its address', async () => {
    const s = server({ picture: plain, recent: [{ id: 'job-7', request: MARKUP, state: 'failed', created_at: '2026-12-23T15:00:00Z', findings_left: 0 }] });
    s.jobs['job-7'] = { id: 'job-7', request: 'Old one', state: 'failed', summary: null, fail: 'allowance', doing: '', counts: { files: 0, placed: 0, aside: 0 }, inspections: [], questions: [], findings: [], files: [] };
    const { page, ctx } = await open(browser, { server: s });
    ok('recent work is listed, its words as words', (await shown(page, '[data-job-list]')).includes(MARKUP) && /Stopped short/.test(await shown(page, '[data-job-list]')) && (await page.$$('[data-job-list] img')).length === 0);
    await page.click('[data-job-list] a');
    ok('a failed job says why', await until(async () => /This month's allowance/.test(await shown(page, '[data-fail]'))) && new URL(page.url()).hash === '#job-7');
    await page.evaluate(() => { location.hash = 'nothing-here'; });
    ok('another\'s or a gone job: says it isn\'t here', await until(async () => (await shown(page, '[data-state]')) === 'That job isn\'t here.'));
    s.jobs['job-8'] = Object.assign({}, s.jobs['job-7'], { id: 'job-8', state: 'working', fail: null, doing: 'Looking at photos' });
    await page.evaluate(() => { location.hash = 'job-8'; });
    ok('a working job says what it is doing', await until(async () => /Looking at photos/.test(await shown(page, '[data-doing]'))));
    await page.click('[data-stop]');
    await page.click('[data-stop-yes]');
    ok('Stop asks first, then stops', await until(async () => (await shown(page, '[data-work-title]')) === 'You stopped this job') && made(s, 'stop').length === 1);
    await ctx.close();
  });

  await browser.close();
  console.log('\n' + (total - failed) + ' of ' + total + ' checks passed');
  console.log(failed ? failed + ' CHECK(S) FAILED' : 'all checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

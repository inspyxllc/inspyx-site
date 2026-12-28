// Self-checks for every page in tools/show_pages.json (2026-12-22): its stage (the 3D phone), chips and buttons, at 320,
// 375 and 1280 px; and that the stage's script never writes text back as markup.
// NOTHING REAL IS ASKED HERE (as in tools/check_voice-inspection-reports.js): the relay is a stand-in this test plays
// itself, a tone stands in for the microphone, every other address is stopped and counted, and no number is dialled.
// usage: node tools/serve.js &   then   node tools/check_show.js     (URL=... for another port)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { spawnSync } = require('child_process');
const { chromium } = require('playwright');

const url = process.env.URL || 'http://localhost:4173/';
const HOME = new URL(url).origin;
const ROOT = path.join(__dirname, '..');
const DEFS = JSON.parse(fs.readFileSync(path.join(__dirname, 'show_pages.json'), 'utf8'));
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };

const RELAY = 'chat---spex-relay-yu5bdad2fa-uc.a.run.app';
const salt = 'a'.repeat(24) + '?expires=9999999999';
const CHALLENGE = { algorithm: 'SHA-256', challenge: crypto.createHash('sha256').update(salt + '5').digest('hex'), maxnumber: 1000000, salt, signature: 'b'.repeat(64) };
const PCM = Buffer.alloc(4800 * 2).toString('base64');

const py = (input) => spawnSync('python3', ['-I', path.join(__dirname, 'build_show.py'), '--render'], { input: JSON.stringify(input), encoding: 'utf8' });
const HEADERS = JSON.parse(fs.readFileSync(path.join(ROOT, 'coming-soon', 'vercel.json'), 'utf8')).headers;
const cspOf = (slug) => HEADERS.filter((h) => new RegExp('^' + h.source + '$').test('/' + slug)).flatMap((h) => h.headers).filter((h) => h.key === 'Content-Security-Policy').map((h) => h.value).join(' + ');

async function open(browser, slug, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h || 812 }, reducedMotion: o.still ? 'reduce' : 'no-preference', javaScriptEnabled: !o.noScript, permissions: ['microphone'] });
  await ctx.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => {
      const a = new AudioContext(), osc = a.createOscillator(), gain = a.createGain(), dest = a.createMediaStreamDestination();
      gain.gain.value = 0.05; osc.connect(gain).connect(dest); osc.start();
      window.__micAsked = (window.__micAsked || 0) + 1;
      return Promise.resolve(dest.stream);
    };
    window.__refused = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__refused.push(e.violatedDirective + ' ' + (e.blockedURI || '(in the page)')));
  });
  const page = await ctx.newPage();
  page.errors = []; page.outside = []; page.media = []; page.relay = { hellos: [], audio: 0, challenges: 0 };
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('request', (r) => { if (/\.mp4$/.test(r.url())) page.media.push(new URL(r.url()).pathname); });
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.origin === HOME) return route.continue();
    if (u.origin === 'https://' + RELAY && u.pathname === '/demo-challenge') {
      page.relay.challenges++;
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': HOME }, body: JSON.stringify(CHALLENGE) });
    }
    page.outside.push(route.request().url());
    return route.abort();
  });
  await page.routeWebSocket('wss://' + RELAY + '/', (ws) => {   // never connected to the real one
    const end = () => setTimeout(() => { try { ws.send(JSON.stringify({ relay: { status: 'ended', reason: 'time-limit' } })); } catch (e) { /* closed */ } }, 900);
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw));
      if (m.realtime_input) { if (++page.relay.audio === 1) end(); return; }
      if (!m.hello) return;
      page.relay.hellos.push(m.hello);
      const solved = m.hello.pow && m.hello.pow.number === 5 && m.hello.pow.challenge === CHALLENGE.challenge;
      ws.send(JSON.stringify({ relay: solved ? { status: 'admitted', mode: m.hello.mode || 'demo', seconds: 180 } : { status: 'denied', reason: 'demo-check' } }));
      if (!solved) return;
      ws.send(JSON.stringify({ serverContent: { outputTranscription: { text: 'Hello.' }, modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: PCM } }] } } }));
      ws.send(JSON.stringify({ serverContent: { turnComplete: true } }));
      if (m.hello.mode !== 'demo') end();
    });
  });
  const res = await page.goto(HOME + '/' + slug, { waitUntil: 'load' });
  return { ctx, page, res };
}

const intoView = (page) => page.evaluate(() => { document.querySelector('.sh').scrollIntoView({ block: 'start', behavior: 'instant' }); scrollBy({ top: -72, behavior: 'instant' }); });
const tilt = (page) => page.evaluate(() => getComputedStyle(document.querySelector('.sh-tilt')).transform);
const styled = (page) => page.evaluate(() => document.querySelectorAll('.sh[style], .sh [style]').length);
const flat = (t) => t.replace(/\s+/g, ' ').trim();
// What is seen on the cards, and on the phone.
const shown = (page) => page.evaluate(() => {
  const f = (t) => t.replace(/\s+/g, ' ').trim();
  const st = document.querySelector('.sh-stage').getBoundingClientRect();
  const seen = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && getComputedStyle(e).visibility === 'visible' && b.left >= st.left - 1 && b.right <= st.right + 1 && b.bottom <= st.bottom + 1 && e.scrollWidth <= e.clientWidth + 1; };
  const v = document.querySelector('.sh-face video'), b = document.querySelector('.sc-talk');
  // A call's cards hold every exchange in one cell, one seen; a recording's cards are its own, the others unseen.
  return { cards: [...document.querySelectorAll('.sh-glass')].filter((c) => getComputedStyle(c).visibility === 'visible').map((c) => {
    const one = [...c.querySelectorAll('.sh-v, .sh-quote')].filter((e) => getComputedStyle(e).visibility === 'visible');
    const fits = (e) => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1;
    return { n: one.length, seen: one.length > 0 && one.every(seen) && fits(c), px: parseFloat(getComputedStyle(one[0] || c).fontSize), text: f(one.map((e) => (e.querySelector('p') ? [...e.querySelectorAll('p')].map((p) => p.textContent).join(' ') : e.textContent)).join(' ')), label: (c.querySelector('.sh-label') || {}).textContent || '' };
  }),
    talk: b ? [...b.children].map((e) => f(e.textContent)) : null, label: v ? v.getAttribute('aria-label') : null, src: v ? v.querySelector('source').getAttribute('src') : null, poster: v ? v.getAttribute('poster') : null };
});
// The labels each recording's cards must carry, written here too so that a slip in the definitions is caught.
const SPEECH = { 'mia-call': ['Caller asks', 'Mia answers'], 'spex-hey': ['You say', 'Spex says'], 'spex-photo': ['You ask', 'Spex says'], 'spex-polish': ['You wrote', 'Spex’s version'], 'spex-go': ['You say', 'Spex says'], 'template-bring': ['Spex says'],
  'report-send': [], 'photo-mark': [], 'booking-hours': [], 'service-price': [], 'agreement-sign': [] };
// Every card and pill that is seen keeps clear of the phone, where the recording shows what happens.
const covered = (page) => page.evaluate(() => {
  const a = document.querySelector('.sh-face').getBoundingClientRect();
  return [...document.querySelectorAll('.sh-glass, .sh-pill')].filter((e) => getComputedStyle(e).visibility === 'visible').map((e) => e.getBoundingClientRect())
    .filter((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1).length;
});
const moving = (page) => page.evaluate(async () => {
  const v = document.querySelector('.sh-face video');
  if (v) { const t = v.currentTime; await new Promise((r) => setTimeout(r, 900)); return !v.paused && v.currentTime !== t; }
  const clock = () => document.querySelector('.sc-time').textContent, t = clock();
  await new Promise((r) => setTimeout(r, 1300));
  return clock() !== t;
});

async function drag(page, at) {
  await page.mouse.move(1, 1); await page.waitForTimeout(1100);
  await page.evaluate(() => document.querySelector('.sh-stage').scrollIntoView({ block: 'center', behavior: 'instant' }));
  const b = await page.locator('.sh-stage').boundingBox();
  const p = { x: b.x + b.width / 2 - 40, y: Math.max(120, b.y + 80) };
  const rest = await tilt(page);
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 130, p.y + 4, { steps: 8 }); await page.waitForTimeout(400);
  const turned = await tilt(page);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.mouse.up(); await page.mouse.move(1, 1); await page.waitForTimeout(1300);
  const back = await tilt(page);
  ok(at + 'a sideways drag turns the stage, and letting go brings it back', turned !== rest && /matrix3d/.test(turned) && back === rest && wide <= 0, [rest.slice(0, 30), turned.slice(0, 40), back.slice(0, 30)].join(' / '));
}

async function stageChecks(browser, slug, d, w) {
  const call = d.kind === 'call', items = call ? d.exchanges : d.recordings;
  const labels = items.map((x) => (call ? x.ask : x.title));
  // What the cards should hold: for a recording, one card for each label, its lines in curly quotes.
  const want = (n) => (call ? [['Caller asks', items[n].ask], ['Mia answers', items[n].answer]] : SPEECH[items[n].key].map((label) => [label, items[n].lines.filter((l) => l.label.replace(/'/g, '’') === label).map((l) => '“' + l.text + '”').join(' ')]));
  const chipped = items.length > 1;   // one recording has no chips
  const is = (s, n) => s.cards.length === want(n).length && s.cards.every((c, i) => c.seen && c.label === want(n)[i][0] && c.text === want(n)[i][1] && (call ? c.n === 1 : c.px >= 14)) &&
    (call ? s.talk[0] === items[n].ask && s.talk[1] === items[n].answer : s.label === 'Screen recording of the Gablewalk app: ' + items[n].shows && s.src === '/assets/show/' + items[n].key + '.mp4' && s.poster === '/assets/show/' + items[n].key + '-poster.jpg');
  for (const still of [false, true]) {
    const at = slug + ' at ' + w + (still ? ', motion turned off: ' : ': ');
    const { ctx, page, res } = await open(browser, slug, { w, h: w >= 900 ? 800 : 812, still });
    ok(at + 'the page loads, and there is one stage', res.status() === 200 && (await page.locator('.sh-stage').count()) === 1 && (await page.locator('.sh').count()) === 1);
    ok(at + 'no element carries a style attribute', (await page.locator('main [style]').count()) === 0);
    const firstFile = call ? '' : '/assets/show/' + items[0].key + '.mp4';
    if (!call) ok(at + 'no other recording is fetched as the page opens', page.media.every((m) => m === firstFile), page.media.join(' '));
    await intoView(page);
    await page.waitForTimeout(2300);
    const chips = await page.evaluate(() => [...document.querySelectorAll('.sh-chip')].map((c) => ({ tag: c.tagName, text: c.textContent, on: c.getAttribute('aria-pressed'), h: c.getBoundingClientRect().height })));
    if (chipped) ok(at + 'the chips: real buttons, 44 px or more, their exact words, the first pressed', chips.length === labels.length && chips.every((c, i) => c.tag === 'BUTTON' && c.h >= 44 && c.text === labels[i] && c.on === String(i === 0)), JSON.stringify(chips));
    else if (DEFS[slug].pill === false) ok(at + 'one recording: no chip row, and no title', chips.length === 0 && (await page.locator('.sh-chips').count()) === 0);
    else ok(at + 'one recording: no chip row, and its title in a pill on the stage', chips.length === 0 && (await page.locator('.sh-chips').count()) === 0 && flat(await page.locator('.sh-stage .sh-pill').textContent()) === labels[0]);
    if (!call) ok(at + 'no caption card, no title outside its chip or pill, and no card at all where no recording speaks', (await page.locator('.sh-caption, .sh-line').count()) === 0 && (await page.locator('.sh-pill').count()) === (chipped || DEFS[slug].pill === false ? 0 : 1) && (items.some((r) => SPEECH[r.key].length) || (await page.locator('.sh-cards, .sh-glass').count()) === 0));
    if (!call) ok(at + 'no card lies over the recording', (await covered(page)) === 0, String(await covered(page)));
    ok(at + 'the first one is on the phone and the cards', is(await shown(page), 0), JSON.stringify(await shown(page)));
    if (still) {
      const q = await page.evaluate(() => ({ anim: document.getAnimations().filter((a) => a.playState === 'running').length, name: document.querySelector('.sh-pp').getAttribute('aria-label'), pp: getComputedStyle(document.querySelector('.sh-pp')).opacity }));
      ok(at + 'nothing plays or moves by itself, and the play button shows', !(await moving(page)) && q.anim === 0 && /^Play the /.test(q.name) && q.pp === '1' && (call || page.media.length === 0), JSON.stringify([q, page.media]));
      if (call) ok(at + 'the whole exchange is on the phone', await page.evaluate(() => [...document.querySelectorAll('.sc-b')].every((e) => getComputedStyle(e).opacity === '1')));
      await page.mouse.move(w / 2, 300); await page.waitForTimeout(200);
      ok(at + 'the mouse passing over does not tilt it', (await page.evaluate(() => !document.querySelector('.sh-tilt').getAttribute('style'))));
    } else {
      ok(at + 'it plays once the stage is seen', await moving(page));
      if (!call) ok(at + 'only the first recording was fetched', page.media.every((m) => m === firstFile) && page.media.length > 0, page.media.join(' '));
    }
    const tall = await page.evaluate(() => document.querySelector('.sh').offsetHeight);
    for (let n = 1; chipped && n <= items.length; n++) {
      const i = n % items.length;
      if (n === 1) await page.locator('.sh-chip').nth(i).click();
      else { await page.locator('.sh-chip').nth(i).focus(); await page.keyboard.press('Enter'); }
      await page.waitForTimeout(2200);
      const s = await shown(page);
      const pressed = await page.evaluate(() => [...document.querySelectorAll('.sh-chip')].map((c) => c.getAttribute('aria-pressed')));
      if (!call) ok(at + 'chip ' + (i + 1) + ': no card lies over the recording', (await covered(page)) === 0, String(await covered(page)));
      ok(at + 'chip ' + (i + 1) + ' changes what is shown and is the one pressed; nothing below moves', is(s, i) && pressed.every((v, k) => v === String(k === i)) && (await page.evaluate(() => document.querySelector('.sh').offsetHeight)) === tall, JSON.stringify([s, pressed]));
    }
    // The pause button, by keyboard; and a tap on the phone's screen.
    const name = () => page.locator('.sh-pp').getAttribute('aria-label');
    const before = await name();
    await page.locator('.sh-pp').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
    const one = await name();
    const ring = await page.locator('.sh-pp').evaluate((e) => getComputedStyle(e).outlineStyle !== 'none' && e.offsetWidth >= 44);
    await page.keyboard.press('Enter'); await page.waitForTimeout(250);
    ok(at + 'play and pause by keyboard, with a focus ring', one !== before && (await name()) === before && ring, [before, one].join(' / '));
    await page.evaluate(() => document.querySelector('.sh-face').scrollIntoView({ block: 'start', behavior: 'instant' }));
    await page.evaluate(() => scrollBy({ top: -90, behavior: 'instant' }));
    const box = await page.locator('.sh-face').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + 60); await page.waitForTimeout(250);
    ok(at + 'a tap on the screen pauses or plays it', (await name()) !== before);
    await drag(page, at);
    ok(at + 'at rest no element carries a style attribute', (await styled(page)) === 0, await page.evaluate(() => [...document.querySelectorAll('.sh[style], .sh [style]')].map((e) => e.className + ' ' + e.getAttribute('style')).join(' | ')));
    const size = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth - document.documentElement.clientWidth, block: document.querySelector('.sh').offsetHeight }));
    ok(at + 'nothing scrolls sideways', size.sw <= 0, String(size.sw));
    if (!still) console.log('      ' + at + 'the stage with its chips and buttons is ' + size.block + ' px tall');
    if (w === 375) ok(at + 'the whole block is 760 px tall or less', size.block <= 760, String(size.block));
    if (d.tel) ok(at + 'tap-to-call: the exact link and words (not pressed)', (await page.locator('.sh-acts a[href="tel:+18887722919"]').count()) === 1 && flat(await page.locator('.sh-tel').textContent()) === 'Call (888) 772-2919');
    const refused = await page.evaluate(() => window.__refused);
    ok(at + 'no console or CSP errors, and nothing left the site', page.errors.length === 0 && refused.length === 0 && page.outside.length === 0, page.errors.concat(refused, page.outside).join(' | '));
    await ctx.close();
  }
}

// The recordings' files, the header rule, and (at 375 px) 14 s of the first one across its loop.
async function recordingChecks(browser, slug, d) {
  const at = slug + ': ';
  const { ctx, page, res } = await open(browser, slug, { w: 375 });
  const files = await page.evaluate(async (keys) => Promise.all(keys.map(async (k) => {
    const v = await fetch('/assets/show/' + k + '.mp4'), p = await fetch('/assets/show/' + k + '-poster.jpg');
    return [k, v.status, v.headers.get('content-type'), p.status, p.headers.get('content-type')];
  })), d.recordings.map((r) => r.key));
  ok(at + 'each recording is served as video/mp4, with its poster', files.every((f) => f[1] === 200 && f[2] === 'video/mp4' && f[3] === 200 && f[4] === 'image/jpeg'), JSON.stringify(files));
  await intoView(page);
  const run = await page.evaluate(() => new Promise((done) => {
    const v = document.querySelector('.sh-face video');
    const watch = () => {
      // A recording longer than the watch is started near its end, so that the watch holds its loop.
      if (v.duration > 13) v.currentTime = v.duration - 6;
      setTimeout(() => {
        const from = performance.now();
        let was = v.currentTime, moved = from, still = 0, wraps = 0;
        const each = setInterval(() => {
          const now = performance.now(), t = v.currentTime;
          if (t !== was) { if (t < was - 1) wraps++; was = t; moved = now; } else still = Math.max(still, now - moved);
          if (now - from >= 14000) { clearInterval(each); done({ seconds: v.duration, still: Math.round(still), wraps }); }
        }, 50);
      }, 700);
    };
    if (!v.paused && v.duration) watch(); else v.addEventListener('playing', watch, { once: true });
  }));
  console.log('      ' + at + 'loop: ' + run.seconds + ' s recording, longest stop ' + run.still + ' ms, ' + run.wraps + ' wrap(s) in 14 s');
  ok(at + 'the first recording never stops for more than 400 ms in 14 s of play, and goes round to the start', run.still <= 400 && run.wraps >= 1, JSON.stringify(run));
  if (!d.try) ok(at + 'no demo button: the rule reaches no other site, and no demo code is linked', !/https?:|wss:|unsafe/.test(res.headers()['content-security-policy']) && (await page.locator('[data-try], [data-try-mia], script[src*="/try/"]').count()) === 0, res.headers()['content-security-policy']);
  ok(at + 'the page is served with a rule', !!res.headers()['content-security-policy'] && res.headers()['content-security-policy'] === cspOf(slug));
  await ctx.close();
}

async function demoChecks(browser, slug, d, w) {
  const at = slug + ' at ' + w + ', the demo: ';
  const mia = d.try === 'mia', sel = mia ? '[data-try-mia]' : '[data-try]';
  const { ctx, page, res } = await open(browser, slug, { w });
  const csp = res.headers()['content-security-policy'] || '';
  ok(at + 'the rule reaches the relay and no other site, with nothing inline', csp.includes("connect-src 'self' https://" + RELAY + ' wss://' + RELAY + ';') && !/unsafe/.test(csp) && (csp.match(/(https?|wss?):\/\/[^\s;]+/g) || []).every((x) => x.endsWith(RELAY)), csp);
  const b = await page.locator(sel).evaluate((e) => ({ h: e.getBoundingClientRect().height, l: e.getBoundingClientRect().left, r: e.getBoundingClientRect().right, text: e.textContent.replace(/\s+/g, ' ').trim(), cls: e.className }));
  ok(at + 'the home page\'s button, its classes and words, whole', b.h >= 44 && b.l >= 0 && b.r <= w && b.text === (mia ? 'Try Mia now Call our AI receptionist' : 'Try Spex now Talk to the app, live') && b.cls === (mia ? 'try-btn try-btn-mia' : 'try-btn'), JSON.stringify(b));
  ok(at + 'its code waits for the click', !(await page.evaluate(() => !!window.TrySpex || !!window.TryMia)) && page.relay.challenges === 0);
  await page.locator(sel).scrollIntoViewIfNeeded();
  await page.locator(sel).click({ force: true });
  await page.waitForSelector(mia ? '[data-mia-veil]' : '.ty-try-veil');
  await page.waitForTimeout(900);
  ok(at + 'a click opens it, and the microphone is not asked for', !(await page.evaluate(() => window.__micAsked)));
  await page.keyboard.press('Escape');
  ok(at + 'Esc closes it', (await page.locator('.ty-try-veil').count()) === 0);
  await page.locator(sel).click({ force: true });
  await page.click(mia ? '[data-mia-start]' : '[data-ty-talk]');
  await page.waitForSelector(mia ? '[data-mia-done].ty-show' : '[data-ty-done].ty-show', { timeout: 20000 });
  ok(at + 'with the stand-in relay a visit by voice runs to its end', page.relay.hellos.length === 1 && page.relay.audio > 0, page.relay.hellos.length + ' hello, ' + page.relay.audio + ' audio');
  const refused = await page.evaluate(() => window.__refused);
  ok(at + 'no console or CSP errors, and nothing but the stand-in left the site', page.errors.length === 0 && refused.length === 0 && page.outside.length === 0, page.errors.concat(refused, page.outside).join(' | '));
  await ctx.close();
}

(async () => {
  const script = fs.readFileSync(path.join(ROOT, 'coming-soon', 'assets', 'show-set.js'), 'utf8');
  ok('the stage\'s script never writes markup from text (innerHTML, insertAdjacentHTML, outerHTML, document.write)', !/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(script));
  const browser = await chromium.launch();
  for (const [slug, d] of Object.entries(DEFS)) {
    const html = fs.readFileSync(path.join(ROOT, 'coming-soon', slug + '.html'), 'utf8');
    if (d.kind === 'recordings') ok(slug + ': each recording\'s cards carry the labels expected of it', d.recordings.every((r) => JSON.stringify([...new Set((r.lines || []).map((l) => l.label.replace(/'/g, '’')))]) === JSON.stringify(SPEECH[r.key])), JSON.stringify(d.recordings.map((r) => (r.lines || []).map((l) => l.label))));
    ok(slug + ': the file holds its definition\'s block, once, with no style attribute', html.split('<!-- show:stage -->').length === 2 && html.includes(py(d).stdout.trim()) && !/<[^>]+\sstyle=/.test(py(d).stdout));
    // The online booking page opens with how the booking page is made (section.bs), so its recordings stand further down, before the payments.
    if (slug === 'inspection-software-online-booking-payments') ok(slug + ': the three steps stand after the lead, and the stage before the payments', /<p class="lead">(?:(?!<\/p>).)*<\/p>\s*<section class="bs"/s.test(html) && /<!-- \/show:stage -->\s*<h2>Payments: what to check/.test(html));
    else ok(slug + ': the stage stands after the lead or the answer, before the next words', /(<p class="lead">(?:(?!<\/p>).)*<\/p>|<p class="updated">(?:(?!<\/p>).)*<\/p>\s*<\/section>)\s*<!-- show:stage -->/s.test(html));
    if (d.kind === 'call') {
      const article = html.slice(html.indexOf('<article>'), html.indexOf('</article>'));
      ok(slug + ': every line on the stage is the page\'s own', d.exchanges.every((x) => article.includes(x.ask) && article.includes(x.answer)) && (!d.note || article.includes(d.note)));
    }
    for (const w of [320, 375, 1280]) await stageChecks(browser, slug, d, w);
    if (d.kind === 'recordings') await recordingChecks(browser, slug, d);
    if (d.try) for (const w of [320, 375, 1280]) await demoChecks(browser, slug, d, w);
    const bare = await open(browser, slug, { w: 375, noScript: true });
    const s = await shown(bare.page);
    ok(slug + ': with script off the first one is there, with no dead chips', s.cards.every((c) => c.seen) && (await bare.page.evaluate(() => [...document.querySelectorAll('.sh-chips')].every((e) => e.getBoundingClientRect().height === 0))));
    await bare.ctx.close();
  }
  await browser.close();
  console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

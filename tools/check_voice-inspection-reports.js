// Self-checks for /voice-inspection-reports, the page that shows Spex working (2026-12-21): the 3D stage (the phone
// playing a recording of the app, and three cards), its chips, the chat bubbles, and "Try Spex now" opening the live demo. At 320, 390 and 1280 px.
// NOTHING REAL IS ASKED HERE (as in tools/check_try.js): the Spex relay is a stand-in this test plays itself, a
// tone made by the page stands in for the microphone, and every other address is stopped and counted.
// usage: node tools/serve.js &   then   node tools/check_voice-inspection-reports.js     (URL=... for another port)
const crypto = require('crypto');
const { chromium } = require('playwright');

const url = process.env.URL || 'http://localhost:4173/';
const HOME = new URL(url).origin;
const PAGE = HOME + '/voice-inspection-reports';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };

// The relay stand-in: a real challenge whose number is 5; a demo session that checks the page solved it, then says
// a few words and a moment of silence in Spex's voice.
const RELAY = 'chat---spex-relay-yu5bdad2fa-uc.a.run.app';
const salt = 'a'.repeat(24) + '?expires=9999999999';
const CHALLENGE = { algorithm: 'SHA-256', challenge: crypto.createHash('sha256').update(salt + '5').digest('hex'), maxnumber: 1000000, salt, signature: 'b'.repeat(64) };
const PCM = Buffer.alloc(4800 * 2).toString('base64');   // 0.2 s of silence at 24 kHz

async function open(browser, o) {
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, reducedMotion: o.still ? 'reduce' : 'no-preference', javaScriptEnabled: !o.noScript, permissions: ['microphone'] });
  await ctx.addInitScript(() => {
    window.__micAsked = 0;
    navigator.mediaDevices.getUserMedia = () => {
      const a = new AudioContext(), osc = a.createOscillator(), gain = a.createGain(), dest = a.createMediaStreamDestination();
      gain.gain.value = 0.05; osc.connect(gain).connect(dest); osc.start();
      window.__micAsked++;
      return Promise.resolve(dest.stream);
    };
  });
  await ctx.addInitScript(() => {
    window.__refused = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__refused.push(e.violatedDirective + ' ' + (e.blockedURI || '(in the page)')));
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.outside = [];
  page.relay = { hellos: [], audio: 0, challenges: 0 };
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  // Nothing may leave the site: any other address is stopped and counted.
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
      if (m.realtime_input) { if (++page.relay.audio === 1) end(); return; }   // it ends once the microphone is heard
      if (!m.hello) return;
      page.relay.hellos.push(m.hello);
      const solved = m.hello.pow && m.hello.pow.number === 5 && m.hello.pow.challenge === CHALLENGE.challenge;
      ws.send(JSON.stringify({ relay: solved ? { status: 'admitted', mode: m.hello.mode || 'demo', seconds: 180 } : { status: 'denied', reason: 'demo-check' } }));
      if (!solved) return;
      ws.send(JSON.stringify({ serverContent: { outputTranscription: { text: 'Camera open.' }, modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: PCM } }] } } }));
      ws.send(JSON.stringify({ serverContent: { turnComplete: true } }));
      if (m.hello.mode !== 'demo') end();   // Mia's visit
    });
  });
  const res = await page.goto(PAGE, { waitUntil: 'load' });
  return { ctx, page, res };
}

// What the three cards show: each label and its words, and whether they are drawn whole (opaque, inside the stage).
const cards = (page) => page.evaluate(() => [...document.querySelectorAll('.sh-pos')].map((c) => {
  const st = document.querySelector('.sh-stage').getBoundingClientRect();
  const seen = (e) => { const b = e.getBoundingClientRect(); let o = 1; for (let n = e; n; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return b.width > 0 && b.height > 0 && o > 0.99 && b.left >= st.left - 1 && b.right <= st.right + 1 && b.top >= st.top - 1 && b.bottom <= st.bottom + 1 && getComputedStyle(e).visibility === 'visible'; };
  const l = c.querySelector('.sh-label'), t = c.querySelector('.sh-words');
  return { label: l.textContent, text: t.textContent, seen: seen(l) && seen(t) && t.scrollWidth <= t.clientWidth + 1, px: parseFloat(getComputedStyle(t).fontSize) };
}));
const rowsOf = (page) => page.evaluate(() => {
  const labels = [...document.querySelectorAll('#sample-findings ~ .table-wrap th')].map((th) => th.textContent);
  return [...document.querySelectorAll('#sample-findings ~ .table-wrap tbody tr')].map((tr) => [...tr.querySelectorAll('td')].map((td, i) => ({ label: labels[i], text: td.textContent }))).filter((r) => r.length === 3);
});
const shows = (s, row) => s.length === 3 && s.every((x, i) => x.seen && x.label === row[i].label && x.text === row[i].text);
const tilt = (page) => page.evaluate(() => getComputedStyle(document.querySelector('.sh-tilt')).transform);
const centre = (page) => page.evaluate(() => { const s = document.querySelector('.sh-stage'); s.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = s.getBoundingClientRect(); return { x: b.left + b.width / 2, y: Math.max(120, b.top + 60) }; });

// A mouse drag sideways turns the stage; letting go brings it back.
async function drag(page, at) {
  await page.mouse.move(1, 1); await page.waitForTimeout(1100);
  const p = await centre(page);
  const rest = await tilt(page);
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 140, p.y + 4, { steps: 8 }); await page.waitForTimeout(400);
  const turned = await tilt(page);
  await page.mouse.up(); await page.mouse.move(1, 1); await page.waitForTimeout(1300);
  const back = await tilt(page);
  ok(at + 'a sideways drag turns the stage in 3D, and letting go brings it back', turned !== rest && /matrix3d/.test(turned) && back === rest, [rest.slice(0, 30), turned.slice(0, 40), back.slice(0, 30)].join(' / '));
}
// Chips 2 and 3 put their row's words on the cards.
async function chips(page, at, rows, still) {
  const n = await page.locator('.sh-chip').count();
  const sizes = await page.evaluate(() => [...document.querySelectorAll('.sh-chip')].map((c) => ({ h: c.getBoundingClientRect().height, text: c.textContent, on: c.getAttribute('aria-pressed') })));
  ok(at + 'a chip for each row of the table, its "You say" line, at least 44 px high', n === rows.length && sizes.every((c, i) => c.h >= 44 && c.text === rows[i][0].text && c.on === String(i === 0)), JSON.stringify(sizes));
  const film = () => page.evaluate(() => { const v = document.querySelector('.sh-face video'), key = [...document.querySelectorAll('#sample-findings ~ .table-wrap tbody tr')].map((tr) => tr.dataset.key); return { key, src: v.currentSrc, poster: v.poster, label: v.getAttribute('aria-label'), paused: v.paused, ready: v.readyState }; });
  for (const i of [1, 2]) {
    const before = await page.evaluate(() => document.querySelector('.sh').offsetHeight);
    if (i === 1) await page.locator('.sh-chip').nth(i).click();
    else { await page.locator('.sh-chip').nth(i).focus(); await page.keyboard.press('Enter'); }   // and by keyboard
    await page.waitForTimeout(2600);
    const s = await cards(page);
    const pressed = await page.evaluate(() => [...document.querySelectorAll('.sh-chip')].map((c) => c.getAttribute('aria-pressed') === 'true'));
    ok(at + 'chip ' + (i + 1) + ' puts its row\'s words on the cards, and nothing below moves', shows(s, rows[i]) && pressed.every((v, k) => v === (k === i)) && (await page.evaluate(() => document.querySelector('.sh').offsetHeight)) === before, JSON.stringify(s.map((x) => x.text)));
    const f = await film();
    ok(at + 'chip ' + (i + 1) + ' puts its row\'s own recording on the phone, ' + (still ? 'on its poster' : 'playing'), new Set(f.key).size === rows.length && f.src.endsWith('/assets/show/' + f.key[i] + '.mp4') && f.poster.endsWith('/assets/show/' + f.key[i] + '-poster.jpg') && f.label.includes(rows[i][0].text) && f.paused === !!still && (still || f.ready >= 2), JSON.stringify(f));
  }
}

// The recording on the phone: the file, how the element is set, that it plays, and that a tap or the button pauses it.
const playing = (page) => page.evaluate(async () => { const v = document.querySelector('.sh-face video'), t = v.currentTime; await new Promise((r) => setTimeout(r, 900)); return !v.paused && v.currentTime !== t; });
const paused = (page) => page.evaluate(() => document.querySelector('.sh-face video').paused);
async function recording(page, at, w) {
  const v = await page.evaluate(async () => {
    const v = document.querySelector('.sh-face video'), src = v.querySelectorAll('source');
    const r = await fetch(src[0].src), p = await fetch(v.poster);
    return { sources: src.length, type: src[0].type, status: r.status, served: r.headers.get('content-type'), poster: p.status, muted: v.muted && v.hasAttribute('muted'), loop: v.loop, inline: v.playsInline, auto: v.hasAttribute('autoplay'),
      preload: v.getAttribute('preload'), size: v.getAttribute('width') + 'x' + v.getAttribute('height'), label: v.getAttribute('aria-label'), phone: document.querySelector('.sh-phone').offsetWidth, tilted: /matrix3d/.test(getComputedStyle(document.querySelector('.sh-phone')).transform) };
  });
  ok(at + 'the phone holds the app\'s recording: one mp4 source answering 200 as video, muted, looping, inline, with its poster, fetched only by the script', v.sources === 1 && v.type === 'video/mp4' && v.status === 200 && v.served === 'video/mp4' && v.poster === 200 && v.muted && v.loop && v.inline && v.preload === 'none' && !v.auto && v.size === '540x1170' && /^Screen recording of the Gablewalk app/.test(v.label), JSON.stringify(v));
  ok(at + 'the phone is tilted in 3D and at least 260 px wide', v.tilted && v.phone >= 260, String(v.phone));
  await page.evaluate(() => document.querySelector('.sh-face').scrollIntoView({ block: 'center', behavior: 'instant' }));
  ok(at + 'it plays as the page opens', await playing(page));
  // 14 s of play, over the loop: the longest the position stood still, and how often it went back to the start.
  const run = await page.evaluate(() => new Promise((done) => {
    const v = document.querySelector('.sh-face video'), from = performance.now();
    let was = v.currentTime, moved = from, still = 0, wraps = 0;
    const each = setInterval(() => {
      const now = performance.now(), t = v.currentTime;
      if (t !== was) { if (t < was - 1) wraps++; was = t; moved = now; } else still = Math.max(still, now - moved);
      if (now - from >= 14000) { clearInterval(each); done({ still: Math.round(still), wraps }); }
    }, 50);
  }));
  console.log('      ' + at + 'loop: longest stop ' + run.still + ' ms, ' + run.wraps + ' wrap(s) in 14 s');
  ok(at + 'it never stops for more than 400 ms in 14 s of play, and goes round to the start', run.still <= 400 && run.wraps >= 1, JSON.stringify(run));
  const b = await page.locator('.sh-pp').evaluate((e) => ({ w: e.offsetWidth, h: e.offsetHeight, name: e.getAttribute('aria-label') }));
  await page.locator('.sh-pp').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  const one = { paused: await paused(page), name: await page.locator('.sh-pp').getAttribute('aria-label') };
  await page.locator('.sh-pp').click({ force: true }); await page.waitForTimeout(200);   // the stage never rests
  ok(at + 'its button (44 px or more) pauses and plays it, by keyboard and by pointer', b.w >= 44 && b.h >= 44 && b.name === 'Pause the recording' && one.paused && one.name === 'Play the recording' && !(await paused(page)), JSON.stringify([b, one]));
  // A tap on the screen itself, clear of the cards: near its top.
  const spot = () => page.evaluate(() => { const e = document.querySelector('.sh-face video'); e.scrollIntoView({ block: 'start', behavior: 'instant' }); scrollBy({ top: -90, behavior: 'instant' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + 60 }; });
  let p = await spot(); await page.mouse.click(p.x, p.y); await page.waitForTimeout(200);
  const tapped = await paused(page);
  p = await spot(); await page.mouse.click(p.x, p.y); await page.waitForTimeout(200);
  const again = await paused(page);
  p = await spot(); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 90, p.y, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(200);
  ok(at + 'a tap on the screen pauses and plays it; a drag turns the stage and does not', tapped && !again && !(await paused(page)), JSON.stringify([tapped, again]));
  await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })); await page.waitForTimeout(400);
  const off = await paused(page);
  await page.evaluate(() => document.querySelector('.sh-face').scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(400);
  ok(at + 'it rests while the stage is off the screen', off && !(await paused(page)));
}

(async () => {
  const browser = await chromium.launch();

  for (const [w, h] of [[320, 640], [390, 844], [1280, 800]]) {
    const at = 'at ' + w + ': ';
    const { ctx, page, res } = await open(browser, { w, h });
    ok(at + 'the page loads', res.status() === 200, String(res.status()));
    ok(at + 'nothing is styled from the markup or the script as the page opens', await page.evaluate(() => !document.querySelector('main [style]')));
    await page.locator('.sh-stage').scrollIntoViewIfNeeded();
    await page.waitForTimeout(3200);
    const rows = await rowsOf(page);
    const s = await cards(page);
    ok(at + 'the three labels and the first sample row\'s three texts are visible, word for word', shows(s, rows[0]) && s.every((x) => x.px >= 15), JSON.stringify(s));
    ok(at + 'the stage comes after the byline and before the first heading', await page.evaluate(() => {
      const before = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return before(document.querySelector('.updated'), document.querySelector('.sh')) && before(document.querySelector('.sh'), document.querySelector('main h2'));
    }));
    await recording(page, at, w);
    await drag(page, at);
    await chips(page, at, rows);
    await page.locator('.sh-chat').scrollIntoViewIfNeeded();
    await page.waitForTimeout(2800);
    const chat = await page.evaluate(() => [...document.querySelectorAll('.sh-chat li')].map((li) => {
      const you = li.querySelector('.sh-you'), spex = li.querySelector('.sh-spex'), a = you.getBoundingClientRect(), b = spex.getBoundingClientRect(), box = li.getBoundingClientRect();
      return /^You: /.test(you.textContent) && /^Spex: /.test(spex.textContent) && getComputedStyle(you).opacity === '1' && getComputedStyle(spex).opacity === '1' && b.top >= a.bottom && a.left >= box.left - 1 && a.right <= box.right + 1 && b.left >= box.left - 1 && b.right <= box.right + 1;
    }));
    ok(at + 'the three exchanges are chat bubbles, You and Spex apart, all come in, none clipped', chat.length === 3 && chat.every(Boolean), JSON.stringify(chat));
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(at + 'nothing scrolls sideways', sideways <= 0, String(sideways));
    const refused = await page.evaluate(() => window.__refused);
    ok(at + 'no console or CSP errors', page.errors.length === 0 && refused.length === 0, page.errors.concat(refused).join(' | '));
    ok(at + 'nothing left the site', page.outside.length === 0, page.outside.join(' '));
    await ctx.close();

    const still = await open(browser, { w, h, still: true });
    await still.page.locator('.sh-stage').scrollIntoViewIfNeeded();
    const now = await cards(still.page);
    const moving = await still.page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    ok(at + 'motion turned off: all three cards are there at once, and nothing moves by itself', now.length === 3 && now.every((x) => x.seen) && moving === 0, JSON.stringify({ seen: now.map((x) => x.seen), moving }));
    await still.page.waitForTimeout(700);
    const q = await still.page.evaluate(() => { const v = document.querySelector('.sh-face video'); return { paused: v.paused, at: v.currentTime, poster: v.poster, name: document.querySelector('.sh-pp').getAttribute('aria-label'), shown: getComputedStyle(document.querySelector('.sh-pp')).opacity }; });
    ok(at + 'motion turned off: the recording waits on its poster, with the play button showing', q.paused && q.at === 0 && /voice-duct-poster\.jpg$/.test(q.poster) && q.name === 'Play the recording' && q.shown === '1', JSON.stringify(q));
    await drag(still.page, at + 'motion turned off: ');
    await chips(still.page, at + 'motion turned off: ', await rowsOf(still.page), true);
    await still.ctx.close();

    const bare = await open(browser, { w, h, noScript: true });
    await bare.page.locator('.sh-stage').scrollIntoViewIfNeeded();
    await bare.page.waitForTimeout(600);
    const plain = await cards(bare.page);
    const b = await bare.page.evaluate(() => ({ chips: document.querySelector('.sh-chips').getBoundingClientRect().height, floating: document.getAnimations().some((a) => a.animationName === 'sh-float'), dim: [...document.querySelectorAll('.sh-chat span')].some((e) => getComputedStyle(e).opacity !== '1') }));
    ok(at + 'with script off: the first row is there, the stage floats, no empty chips, the chat in full', shows(plain, (await rowsOf(bare.page))[0]) && b.chips === 0 && b.floating && !b.dim, JSON.stringify(b));
    await bare.ctx.close();
  }

  // ---- a finger: up and down scrolls the page as ever, sideways turns the stage
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await ctx.route('**/*', (route) => (new URL(route.request().url()).origin === HOME ? route.continue() : route.abort()));
    const page = await ctx.newPage();
    await page.goto(PAGE, { waitUntil: 'load' });
    const cdp = await ctx.newCDPSession(page);
    const p = await centre(page);
    await page.waitForTimeout(600);
    const y0 = await page.evaluate(() => scrollY);
    await cdp.send('Input.synthesizeScrollGesture', { x: p.x, y: 500, yDistance: -300, gestureSourceType: 'touch', speed: 800 });
    await page.waitForTimeout(800);
    const y1 = await page.evaluate(() => scrollY);
    ok('a finger moving up over the stage scrolls the page', y1 - y0 > 150, y0 + ' to ' + y1);
    const q = await centre(page);
    await page.waitForTimeout(600);
    const rest = await tilt(page), y2 = await page.evaluate(() => scrollY);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q.x - 80, y: q.y + 100 }] });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: q.x - 80 + i * 18, y: q.y + 100 }] });
    await page.waitForTimeout(200);
    const turned = await tilt(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(1300);
    ok('a finger moving sideways turns the stage, the page stays, and letting go brings it back', turned !== rest && (await tilt(page)) === rest && (await page.evaluate(() => scrollY)) === y2, turned.slice(0, 40));
    await ctx.close();
  }

  // ---- "Try Spex now": the homepage's live demo, on this page under its own rule
  for (const [w, h] of [[320, 640], [390, 844], [1280, 800]]) {
    const at = 'at ' + w + ': ';
    const { ctx, page, res } = await open(browser, { w, h });
    ok(at + 'the page\'s rule lets it reach the Spex relay (both ways) and no other site',
      (res.headers()['content-security-policy'] || '').includes("connect-src 'self' https://" + RELAY + ' wss://' + RELAY + ';') && (res.headers()['content-security-policy'].match(/(https?|wss?):\/\/[^\s;]+/g) || []).every((x) => x.endsWith(RELAY)), res.headers()['content-security-policy']);
    const b = await page.locator('[data-try]').evaluate((e) => ({ h: e.getBoundingClientRect().height, l: e.getBoundingClientRect().left, r: e.getBoundingClientRect().right, text: e.textContent.replace(/\s+/g, ' ').trim(), under: e.getBoundingClientRect().top >= document.querySelector('.sh-stage').getBoundingClientRect().bottom }));
    ok(at + '"Try Spex now" is under the stage, whole, and at least 44 px high', b.h >= 44 && b.l >= 0 && b.r <= w && b.under && b.text === 'Try Spex now Talk to the app, live', JSON.stringify(b));
    ok(at + 'the demo\'s code waits for the click', !(await page.evaluate(() => !!window.TrySpex)) && page.relay.challenges === 0);
    await page.locator('[data-try]').scrollIntoViewIfNeeded();
    await page.locator('[data-try]').click({ force: true });   // its ring never rests
    await page.waitForSelector('.ty-try-veil');
    await page.waitForTimeout(900);
    ok(at + 'a click opens the demo, and the microphone is not asked for', await page.locator('.ty-iph').isVisible() && (await page.evaluate(() => window.__micAsked)) === 0);
    await page.keyboard.press('Escape');
    ok(at + 'Esc closes it', (await page.locator('.ty-try-veil').count()) === 0);
    // A whole visit by voice, so that everything the demo needs is loaded and run under this page's rule.
    await page.locator('[data-try]').click({ force: true });
    await page.waitForSelector('[data-ty-talk]');
    await page.click('[data-ty-talk]');
    await page.waitForSelector('[data-ty-done].ty-show', { timeout: 20000 });
    ok(at + 'with the stand-in relay a visit by voice runs to its end', page.relay.hellos.length === 1 && page.relay.audio > 0, page.relay.hellos.length + ' hello, ' + page.relay.audio + ' audio');
    // The overlay's "Mia" switch is the same demo's other half.
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.InspyxDemos.openMia(document.querySelector('[data-try]')));
    await page.waitForSelector('[data-mia-veil]');
    await page.click('[data-mia-start]');
    await page.waitForSelector('[data-mia-done].ty-show', { timeout: 20000 });
    ok(at + 'and so does the Mia visit its switch leads to', page.relay.hellos.length === 2);
    const refused = await page.evaluate(() => window.__refused);
    ok(at + 'the demo: no console or CSP errors', page.errors.length === 0 && refused.length === 0, page.errors.concat(refused).join(' | '));
    ok(at + 'the demo: nothing but the stand-in left the site', page.outside.length === 0, page.outside.join(' '));
    await ctx.close();
  }

  await browser.close();
  console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

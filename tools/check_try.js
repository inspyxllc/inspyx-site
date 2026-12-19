// Self-checks for TRY SPEX (the home page's "Try Spex now", 2026-11-23, Inspyx Spex & Converter).
// NOTHING REAL IS ASKED HERE. The Spex relay is a stand-in this test plays itself: /demo-challenge answers a real
// challenge whose number is 5, and the demo session (WebSocket routing) checks the page solved it, then plays a
// scripted visit: what the visitor said, Spex's tool calls, a little of Spex's voice, and its end. A quiet tone
// stands in for the visitor's microphone. Any other request that tries to leave the site is stopped and counted.
// The page's switch is off in the repo (try.js ON = false); the test serves it switched on.
// usage: node tools/serve.js &   then   node tools/check_try.js     (Chrome; the microphone is a tone the test makes)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { chromium } = require('playwright');

const url = process.env.URL || 'http://localhost:4173/';
const HOME = new URL(url).origin;
const RELAY = 'chat---spex-relay-yu5bdad2fa-uc.a.run.app';
const SITE = path.join(__dirname, '..', 'coming-soon');
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const group = async (label, fn) => { try { await fn(); } catch (e) { ok(label + ': these checks could not run', false, String((e && e.message) || e).split('\n')[0]); } };
const salt = 'a'.repeat(24) + '?expires=9999999999';
const CHALLENGE = { algorithm: 'SHA-256', challenge: crypto.createHash('sha256').update(salt + '5').digest('hex'), maxnumber: 1000000, salt, signature: 'b'.repeat(64) };
const PCM = Buffer.alloc(4800 * 2).toString('base64');   // 0.2 s of silence at 24 kHz

/* The relay stand-in. `plan` is what it does after admitting: a list of steps, each a message to send, or
   {wait: 'tool_response'} to wait for the page's answer to the last tool call. */
function relay(opts) {
  const o = Object.assign({ deny: null, plan: [], seconds: 180, lateDenyFirst: false }, opts || {});
  const r = { hellos: [], audio: 0, responses: [], challenges: 0, o };
  return r;
}

async function open(browser, r, opts) {
  const o = Object.assign({ width: 1440, height: 900, on: true, mic: true }, opts || {});
  const ctx = await browser.newContext({ viewport: { width: o.width, height: o.height }, isMobile: !!o.phone, hasTouch: !!o.phone, permissions: o.mic ? ['microphone'] : [] });
  // The visitor's microphone: a quiet tone from the page's own audio (headless Chrome has no capture device).
  if (o.mic) await ctx.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => {
      const a = new AudioContext(), osc = a.createOscillator(), gain = a.createGain(), dest = a.createMediaStreamDestination();
      gain.gain.value = 0.05; osc.connect(gain).connect(dest); osc.start();
      window.__micAsked = (window.__micAsked || 0) + 1; window.__stream = dest.stream;
      return Promise.resolve(dest.stream);
    };
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.outside = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) page.errors.push(m.text()); });
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.origin === HOME) {
      if (o.on && u.pathname === '/assets/try/try.js') {
        // As on inspyx.com itself (public since 2026-11-23): its own hostname, the file as it ships.
        return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(SITE, 'assets/try/try.js'), 'utf8').replace('location.hostname', "'inspyx.com'") });
      }
      if (!o.on && u.pathname === '/assets/try/try.js') {
        // The one switch thrown: off, on inspyx.com.
        return route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(path.join(SITE, 'assets/try/try.js'), 'utf8').replace('var ON = true;', 'var ON = false;') });
      }
      return route.continue();
    }
    if (u.origin === 'https://' + RELAY && u.pathname === '/demo-challenge') {
      r.challenges++;
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': HOME }, body: JSON.stringify(CHALLENGE) });
    }
    page.outside.push(route.request().url());
    return route.abort();
  });
  await page.routeWebSocket('wss://' + RELAY + '/', (ws) => {
    let waiting = null, steps = r.o.plan.slice();
    const next = async () => {
      while (steps.length) {
        const s = steps.shift();
        if (s.wait) { await new Promise((res) => { waiting = res; }); continue; }
        if (s.sleep) { await new Promise((res) => setTimeout(res, s.sleep)); continue; }
        ws.send(JSON.stringify(s));
      }
    };
    ws.onMessage((raw) => {
      const m = JSON.parse(String(raw));
      if (m.hello) {
        r.hellos.push(m.hello);
        const p = m.hello.pow || {};
        const solved = p.number === 5 && p.salt === salt && p.challenge === CHALLENGE.challenge;
        if (r.o.deny || !solved) { ws.send(JSON.stringify({ relay: { status: 'denied', reason: r.o.deny || 'demo-check' } })); return; }
        if (r.o.lateDenyFirst && r.hellos.length === 1) { setTimeout(() => { try { ws.send(JSON.stringify({ relay: { status: 'denied', reason: 'demo-busy' } })); } catch (e) { /* closed */ } }, 1500); return; }
        ws.send(JSON.stringify({ relay: { status: 'admitted', mode: m.hello.mode || 'demo', seconds: r.o.seconds } }));
        next();
      } else if (m.realtime_input) {
        r.audio++;
      } else if (m.tool_response) {
        r.responses.push(m.tool_response);
        if (waiting) { const w = waiting; waiting = null; w(); }
      }
    });
  });
  await page.goto(url);
  return { ctx, page };
}

const said = (text) => ({ serverContent: { inputTranscription: { text } } });
const spexSays = (text) => ({ serverContent: { outputTranscription: { text }, modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: PCM } }] } } });
const call = (id, name, args) => ({ toolCall: { functionCalls: [{ id, name, args }] } });
const turnDone = { serverContent: { turnComplete: true } };

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

  await group('switched off', async () => {
    const r = relay(); const { ctx, page } = await open(browser, r, { on: false });
    await page.waitForTimeout(800);
    ok('with its switch off, the home page shows nothing new', (await page.locator('[data-try]').count()) === 0 && r.challenges === 0);
    ok('the switch ships on (public since 2026-11-23)', /\n  var ON = true;\n/.test(fs.readFileSync(path.join(SITE, 'assets/try/try.js'), 'utf8')));
    await ctx.close();
  });

  await group('the button and the overlay', async () => {
    const r = relay(); const { ctx, page } = await open(browser, r);
    await page.waitForSelector('[data-try]');
    ok('"Try Spex now" sits in the hero, in the film\'s row of two, beside "Start your plan"', await page.evaluate(() => {
      const b = document.querySelector('[data-try]'), row = b.parentElement;
      return row.matches('.hero-in > .cta') && row.children.length === 2 && row.children[0].getAttribute('href') === '/pricing' && row.children[1] === b;
    }));
    ok('the overlay\'s code waits for the click', !(await page.evaluate(() => !!window.TrySpex || !!window.TryMia)));
    await page.mouse.wheel(0, 900); await page.waitForTimeout(400);
    const y = await page.evaluate(() => window.scrollY);
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    ok('it opens front and centre: the phone, the dimmed page, the side panel', await page.locator('.ty-iph').isVisible() && await page.locator('.ty-try-side').isVisible());
    ok('the mic is not asked for on open', !(await page.evaluate(() => window.__micAsked)));
    await page.waitForTimeout(500);
    ok('the bot check started while the visitor looks around', r.challenges === 1);
    ok('the first-time hint says what to try', (await page.locator('[data-ty-hint]').innerText()).toLowerCase().includes('go to the water heater'));
    ok('photo credits are on the page', (await page.locator('.ty-try-credits').innerText()).includes('CC BY-SA'));
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-ty-place]')].map((r) => ({ ring: !!r.querySelector('svg.ty-ring'), text: r.innerText })));
    ok('each walk row is the app\'s: its ring, "n of m done", no letter tile', rows.length === 6 && rows.every((r) => r.ring && / of \d+ done/.test(r.text) && !/^[A-Z]\n/.test(r.text)), JSON.stringify(rows.map((r) => r.text.split('\n').join(' / '))));
    const clear = await page.evaluate(() => {
      const body = document.querySelector('[data-ty-scr="walk"] .ty-body'); body.scrollTop = body.scrollHeight;
      const last = [...document.querySelectorAll('[data-ty-place]')].pop().getBoundingClientRect();
      const hint = document.querySelector('[data-ty-hint]').getBoundingClientRect();
      return last.bottom <= hint.top;
    });
    ok('nothing hides under the hint or the Talk button: the last row scrolls clear', clear);
    ok('the side panel\'s example is the burner\'s rust, as the photo shows', (await page.locator('.ty-try-side').innerText()).toLowerCase().includes('rust flakes in the burner'));
    ok('the side panel offers "pull up the photo"', (await page.locator('.ty-try-side').innerText()).toLowerCase().includes('pull up the photo'));
    // Tap around.
    await page.click('[data-ty-place="water heater"]');
    ok('tapping a place opens it', (await page.locator('[data-ty-scr="item"] .ty-bar b').innerText()) === 'Water heater');
    await page.click('[data-ty-rate="inspected"]');
    ok('tapping a condition sets it', await page.locator('[data-ty-rate="inspected"].ty-on').count() === 1);
    await page.click('.ty-photos .ty-add');
    ok('the camera opens on the place', await page.locator('[data-ty-scr="camera"]').isVisible());
    await page.click('.ty-cam .ty-shut button'); await page.waitForTimeout(700);
    ok('the shutter takes the photo, back on the item', await page.locator('[data-ty-scr="item"] [data-ty-taken]').count() === 1);
    await page.click('[data-ty-scr="item"] .ty-bar .ty-back'); await page.click('[data-ty-scr="walk"] .ty-bar .ty-more');
    ok('the report opens from the walk', await page.locator('[data-ty-scr="report"]').isVisible());
    // Close with Esc: back where it was.
    await page.keyboard.press('Escape');
    ok('Esc closes it, and the page is where it was', (await page.locator('.ty-try-veil').count()) === 0 && (await page.evaluate(() => window.scrollY)) === y && (await page.evaluate(() => document.documentElement.style.overflow)) === '');
    ok('the home page\'s story is untouched', (await page.locator('[data-scene]').count()) >= 5);
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    await page.mouse.click(30, 450);
    ok('a click outside the phone closes it', (await page.locator('.ty-try-veil').count()) === 0);
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.click('.ty-try-x');
    ok('the X closes it', (await page.locator('.ty-try-veil').count()) === 0);
    ok('nothing left the site and no error showed', page.outside.length === 0 && page.errors.length === 0, page.outside.concat(page.errors).join(' | '));
    await ctx.close();
  });

  await group('the demo matches the app (the drift check)', async () => {
    // inspyx-mobile test/fixtures/try_spex_contract.json, built from the app by its try_spex_contract_test.dart.
    const contract = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'try_spex_contract.json'), 'utf8'));
    const css = fs.readFileSync(path.join(SITE, 'assets/try/try.css'), 'utf8');
    const token = (name) => ((css.match(new RegExp('--a-' + name + ':(#[0-9A-Fa-f]{6})')) || [])[1] || '').toUpperCase();
    const map = { page: 'page', card: 'card', ink: 'ink', inkSoft: 'soft', inkFaint: 'faint', hairline: 'hair', fill: 'fill', blue: 'blue', blueTint: 'blueT',
      done: 'done', doneTint: 'doneT', needsYou: 'needs', needsYouTint: 'needsT', wrong: 'wrong', wrongTint: 'wrongT' };
    const off = Object.keys(map).filter((k) => token(map[k]) !== contract.colors[k]);
    ok('Look A\'s colours are the app\'s', off.length === 0, off.map((k) => k + ' ' + token(map[k]) + ' vs ' + contract.colors[k]).join(', '));
    const js = fs.readFileSync(path.join(SITE, 'assets/try/try-app.js'), 'utf8');
    ok('the room ring\'s colours are the app\'s (done, blue)', js.includes("fill: '" + contract.colors.done + "'") && js.includes("stroke: '" + contract.colors.blue + "'"));
    const r = relay(); const { ctx, page } = await open(browser, r);
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    const kitchen = await page.locator('[data-ty-place="kitchen"] small').innerText();
    await page.evaluate(() => { TrySpex._run('open_place', { stop: 'Kitchen' }); TrySpex._run('record_finding', { title: 'a', report_text: 'b', said: 'a' }); TrySpex._run('open_place', { stop: 'Garage', item: 'Water heater' }); TrySpex._run('record_finding', { title: 'a', report_text: 'b', said: 'a' }); TrySpex._run('record_finding', { title: 'c', report_text: 'd', said: 'c' }); });
    const marks = await page.locator('[data-ty-rate]').allInnerTexts();
    await page.click('[data-ty-scr="item"] .ty-bar .ty-back');
    const kitchen1 = await page.locator('[data-ty-place="kitchen"] small').innerText();
    const heater2 = await page.locator('[data-ty-place="water heater"] small').innerText();
    ok('the item\'s marks are the app\'s', JSON.stringify(marks) === JSON.stringify(contract.item_marks), marks.join(' / '));
    ok('the walk row\'s words are the app\'s', [kitchen, kitchen1, heater2].join('|') === contract.room_progress.join('|'), [kitchen, kitchen1, heater2].join(' | '));
    await ctx.close();
  });

  await group('a visit by voice', async () => {
    const injected = '<img src=x onerror="window.__pwned=1">Rust flakes in the burner';
    const r = relay({ plan: [
      said('Go to the water heater'), call('c1', 'open_place', { stop: 'Garage', item: 'Water heater' }), { wait: 'tool_response' },
      spexSays('Here\u2019s the water heater, in the garage.'), turnDone,
      said('Pull up the photo'), call('c2', 'show_photo', {}), { wait: 'tool_response' },
      call('c3', 'show_photo', { step: 'next' }), { wait: 'tool_response' },
      call('c4', 'show_photo', { close: true }), { wait: 'tool_response' },
      said('Take a photo'), call('c5', 'open_camera', {}), { wait: 'tool_response' },
      call('c6', 'camera', { take: true }), { wait: 'tool_response' }, { sleep: 700 },
      said('Rust flakes in the burner'), call('c7', 'record_finding', { title: injected, report_text: 'Rust flakes and scale in the burner compartment. Have a plumber service the water heater.', said: 'Rust flakes in the burner' }), { wait: 'tool_response' },
      call('c8', 'update_finding', { finding_id: 'F1', severity: 'recommendation' }), { wait: 'tool_response' },
      call('c9', 'open_place', { stop: 'the moon' }), { wait: 'tool_response' },
      call('c10', 'add_room', { name: 'Sunroom' }), { wait: 'tool_response' },
      call('c11', 'show_photo', { number: 2 }), { wait: 'tool_response' },
      call('c12', 'mark_photo', { shape: 'arrow', box_2d: [460, 260, 740, 740], color: 'red', label: 'Rust' }), { wait: 'tool_response' },
      call('c13', 'keep_marked_photo', {}), { wait: 'tool_response' },
      call('c14', 'show_photo', { close: true }), { wait: 'tool_response' },
      call('c15', 'open_camera', { zoom: 2, light: true }), { wait: 'tool_response' },
      call('c16', 'open_camera', { mode: 'video' }), { wait: 'tool_response' },
      said('Rate it'), call('c17', 'mark_item', { status: 'inspected' }), { wait: 'tool_response' },
      turnDone, said('Rate this item satisfactory'), call('c18', 'mark_item', { status: 'inspected' }), { wait: 'tool_response' },
      turnDone, call('c19', 'mark_item', { status: 'not_present', item: 'attic' }), { wait: 'tool_response' },
      { sleep: 300 }, { relay: { status: 'ended', reason: 'time-limit' } },
    ] });
    const { ctx, page } = await open(browser, r);
    await page.waitForSelector('[data-try]');
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    await page.click('[data-ty-talk]');
    await page.waitForSelector('[data-ty-done].ty-show', { timeout: 20000 });
    ok('the page solved the relay\'s challenge and said who it is', r.hellos.length === 1 && r.hellos[0].mode === 'demo' && r.hellos[0].client === 'inspyx-web-demo' && r.hellos[0].pow.number === 5);
    ok('the microphone went up as audio', r.audio > 0, String(r.audio));
    const res = r.responses.map((t) => t.function_responses[0]);
    const rs = (i) => res[i].response;
    ok('Spex took it to the water heater by the app\'s stop and item names', rs(0).on_screen === 'Garage \u203a Water heater' && rs(0).photos.length === 1);
    ok('"pull up the photo" opens the item\'s photo on the viewer, never the camera', rs(1).ok === true && rs(1).showing === 1 && res[1].name === 'show_photo');
    ok('next past its last photo is an honest answer, and close closes it', rs(2).ok === false && /last photo/.test(rs(2).say) && rs(3).ok === true);
    ok('the camera opens, and camera take takes the photo', rs(4).camera === 'up' && rs(5).taken === true);
    ok('the finding is filed in its item, and Spex is told to ask how serious', rs(6).finding_id === 'F1' && rs(6).filed_in === 'Garage \u203a Water heater' && rs(6).missing[0] === 'severity');
    ok('its severity is set as the inspector says', rs(7).ok === true && rs(7).severity === 'recommendation');
    ok('a place the demo doesn\'t have is refused, not shown', rs(8).ok === false);
    ok('an app tool the demo doesn\'t have gets "in the full app", never another tool', rs(9).ok === false && /In the full app/.test(rs(9).say));
    ok('the photo taken is the item\'s second, mark_photo marks it, keep_marked_photo saves it, and close closes it', rs(10).showing === 2 && rs(10).photos.length === 2 && rs(11).ok === true && rs(11).mark_id === 'M1' && rs(12).saved === true && rs(13).ok === true);
    ok('camera supports live zoom and light in the demo, while video mode still gets "in the full app"', rs(14).camera === 'up' && rs(14).zoom === 2 && rs(14).light === true && rs(15).ok === false && /In the full app/.test(rs(15).say));
    ok('in a voice visit, "rate it" marks nothing; "rate this item satisfactory" marks it, said back (the app\'s gate)', rs(16).ok === false && rs(17).ok === true && /Marked Water heater Inspected/.test(rs(17).say), JSON.stringify([rs(16), rs(17)]));
    ok('a mark call after the turn ended, with no new words, marks nothing (Codex on #73)', rs(18).ok === false, JSON.stringify(rs(18)));
    const item = await page.locator('[data-ty-scr="item"]').innerText();
    ok('the model\'s words are text, never markup', item.includes('<img src=x') && item.includes('Repair') && !(await page.evaluate(() => window.__pwned)) && (await page.locator('[data-ty-finds] img').count()) === 0);
    const marksOn = await page.evaluate(() => TrySpex._marksOn());
    if (!marksOn) {
      const off = await page.evaluate(() => { const before = document.body.innerText; const r = TrySpex._run('mark_item', { status: 'inspected', item: 'attic' }); return [r.ok, /In the full app/.test(r.say), document.body.innerText === before]; });
      ok('with voice marks off, mark_item says "in the full app" and changes nothing', JSON.stringify(off) === JSON.stringify([false, true, true]), JSON.stringify(off));
    } else {
    const marked = await page.evaluate(() => [TrySpex._run('mark_item', { status: 'inspected' }), TrySpex._run('mark_item', { status: 'inspected' }), TrySpex._run('mark_item', { status: 'not_present', item: 'attic' }), TrySpex._run('mark_item', { status: 'great' })]);
    ok('"rate this item satisfactory" marks it Inspected, the app\'s word, said back; said again it stays set', marked[0].mark === 'Inspected' && /Marked Water heater Inspected/.test(marked[0].say) && marked[1].already === true);
    ok('an item named in the house is marked too, and a status the app lacks is refused', marked[2].item === 'Attic' && marked[2].mark === 'Not present' && !!marked[3].error);
    }
    const table = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'spex_mark_cases.json'), 'utf8')).cases;
    const wrong = await page.evaluate((cases) => cases.filter((c) => TrySpex._markWordSaid(c.heard) !== c.said).map((c) => c.heard), table);
    ok('the app\'s mark table (' + table.length + ' phrasings, mark said yes/no) gives the same answers here', table.length >= 40 && wrong.length === 0, wrong.slice(0, 3).join(' | '));
    if (marksOn) {
    const shown = await page.evaluate(() => { TrySpex._run('open_place', { stop: 'Kitchen' }); document.querySelector('[data-ty-scr="item"] .ty-bar .ty-back').click(); const r = TrySpex._run('mark_item', { status: 'not_present', item: 'kitchen' }); return [r.mark, document.querySelector('[data-ty-scr]').getAttribute('data-ty-scr'), (document.querySelector('[data-ty-rate].ty-on') || {}).textContent]; });
    ok('marked from the walk, the item opens with its mark on', JSON.stringify(shown) === JSON.stringify(['Not present', 'item', 'Not present']), JSON.stringify(shown));
    }
    ok('set_item_info updates details live on screen', await page.evaluate(() => { const r = TrySpex._run('set_item_info', { field: 'Countertops', value: 'Granite' }); return r.ok === true && document.querySelector('[data-ty-details]').innerText.includes('Granite'); }));
    ok('a plain photo with its everyday settings opens the camera', await page.evaluate(() => TrySpex._run('open_camera', { zoom: 1, flash: 'auto', size: 'standard', mode: 'photo' }).camera === 'up'));
    ok('the end is "That\u2019s Spex." with Start your plan', (await page.locator('[data-ty-done]').innerText()).includes('Start your plan'));
    ok('at the end the mic is off', await page.evaluate(() => window.__stream.getTracks().every((t) => t.readyState === 'ended')));
    ok('nothing left the site and no error showed', page.outside.length === 0 && page.errors.length === 0, page.outside.concat(page.errors).join(' | '));
    await ctx.close();
  });

  await group('remove_finding asks first, honors No, confirms on Yes (including barge-in), and supports Undo', async () => {
    const r = relay({ plan: [
      said('Go to the water heater'),
      call('rf1', 'open_place', { stop: 'Garage', item: 'Water heater' }), { wait: 'tool_response' },
      call('rf2', 'record_finding', { title: 'Rust flakes in burner', report_text: 'Rust in burner.', severity: 'recommendation', said: 'Rust flakes in burner' }), { wait: 'tool_response' },
      call('rf3', 'record_finding', { title: 'Loose flue pipe', report_text: 'Flue pipe is loose.', severity: 'maintenance', said: 'Loose flue pipe' }), { wait: 'tool_response' },
      spexSays('Filed both findings.'), turnDone,
      // Turn 1: user asks to scratch F2 -> first call asks, same-turn confirmed=true is still blocked.
      said('Scratch that loose flue pipe finding'),
      call('rf4', 'remove_finding', { finding_id: 'F2' }), { wait: 'tool_response' },
      call('rf5', 'remove_finding', { finding_id: 'F2', confirmed: true }), { wait: 'tool_response' },
      spexSays('Remove Loose flue pipe?'), turnDone,
      // Turn 2: user says No -> cancelled, finding stays intact.
      said("Wait, actually no, don't remove it, keep it"),
      call('rf6', 'remove_finding', { finding_id: 'F2', confirmed: true }), { wait: 'tool_response' },
      spexSays('Got it, keeping Loose flue pipe.'), turnDone,
      // Turn 2b: "I'd rather not remove it" (standalone "not") -> must cancel without deleting!
      said('Scratch that loose flue pipe finding'),
      call('rf6a', 'remove_finding', { finding_id: 'F2' }), { wait: 'tool_response' },
      spexSays('Remove Loose flue pipe?'), turnDone,
      said("I'd rather not remove it"),
      call('rf6b', 'remove_finding', { finding_id: 'F2', confirmed: true }), { wait: 'tool_response' },
      spexSays('Keeping it.'), turnDone,
      // Turn 2c: "Yes, don\u2019t remove it" (typographic curly apostrophe!) -> must cancel without deleting!
      said('Scratch that loose flue pipe finding'),
      call('rf6c', 'remove_finding', { finding_id: 'F2' }), { wait: 'tool_response' },
      spexSays('Remove Loose flue pipe?'), turnDone,
      said('Yes, don\u2019t remove it'),
      call('rf6d', 'remove_finding', { finding_id: 'F2', confirmed: true }), { wait: 'tool_response' },
      spexSays('Keeping it.'), turnDone,
      // Turn 3: user changes mind and asks again -> even with confirmed=true on turn 3, must ask fresh!
      said('Okay actually scratch that loose flue pipe finding'),
      call('rf7', 'remove_finding', { finding_id: 'F2', confirmed: true }), { wait: 'tool_response' },
      // Spex starts asking, and user barges in BEFORE turnDone!
      spexSays('Remove Loose flue pipe?'),
      said('Yes, remove it'), { serverContent: { interrupted: true } },
      call('rf8', 'remove_finding', { finding_id: 'F2', confirmed: true }), { wait: 'tool_response' },
      spexSays('Removed Loose flue pipe.'), turnDone,
      { sleep: 60000 },
    ] });
    const { ctx, page } = await open(browser, r);
    await page.waitForSelector('[data-try]');
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    await page.click('[data-ty-talk]');
    await page.waitForFunction(() => document.querySelectorAll('.ty-toast button').length === 1, { timeout: 15000 });
    const res = r.responses.map((t) => t.function_responses[0]);
    const rs = (i) => res[i].response;
    ok('first remove_finding call asks without removing', rs(3).ok === false && rs(3).ask === 'Remove Loose flue pipe?', JSON.stringify(rs(3)));
    ok('same-turn confirmed=true is blocked until the user replies', rs(4).ok === false && rs(4).ask === 'Remove Loose flue pipe?', JSON.stringify(rs(4)));
    ok('"No, don\'t remove it" cancels cleanly without deleting', rs(5).ok === false && rs(5).cancelled === true, JSON.stringify(rs(5)));
    ok('"I\'d rather not remove it" cancels cleanly without deleting', rs(6).ok === false && rs(6).ask === 'Remove Loose flue pipe?' && rs(7).ok === false && rs(7).cancelled === true, JSON.stringify([rs(6), rs(7)]));
    ok('"Yes, don\u2019t remove it" (curly apostrophe) cancels cleanly without deleting', rs(8).ok === false && rs(8).ask === 'Remove Loose flue pipe?' && rs(9).ok === false && rs(9).cancelled === true, JSON.stringify([rs(8), rs(9)]));
    ok('a later removal request after cancellation must ask fresh', rs(10).ok === false && rs(10).ask === 'Remove Loose flue pipe?', JSON.stringify(rs(10)));
    ok('barge-in "Yes, remove it" confirms and removes the finding', rs(11).ok === true && rs(11).removed === 'F2', JSON.stringify(rs(11)));
    const afterRemove = await page.locator('[data-ty-finds]').innerText();
    ok('after confirmation, F2 is gone from the screen and F1 remains', afterRemove.includes('Rust flakes in burner') && !afterRemove.includes('Loose flue pipe'));
    await page.click('.ty-toast button');
    const afterUndo = await page.locator('[data-ty-finds]').innerText();
    ok('tapping Undo restores the removed finding cleanly', afterUndo.includes('Loose flue pipe') && afterUndo.includes('Rust flakes in burner'));
    // Stop live voice and verify offline/non-voice 2-step remove_finding gate too.
    await page.click('[data-ty-live]');
    const offSteps = await page.evaluate(() => [
      TrySpex._run('remove_finding', { finding_id: 'F2', confirmed: true }),
      TrySpex._run('list_findings', {}),
      TrySpex._run('remove_finding', { finding_id: 'F2', confirmed: true }),
      TrySpex._run('list_findings', {}),
    ]);
    ok('outside live voice, remove_finding still requires two calls (ask then confirm)',
      offSteps[0].ok === false && offSteps[0].ask === 'Remove Loose flue pipe?' && offSteps[1].count === 2
      && offSteps[2].ok === true && offSteps[2].removed === 'F2' && offSteps[3].count === 1,
      JSON.stringify(offSteps));
    ok('no console/page errors during remove_finding confirmation flow', page.outside.length === 0 && page.errors.length === 0, page.outside.concat(page.errors).join(' | '));
    await ctx.close();
  });

  await group('a goodbye ends only its own session', async () => {
    const r = relay({ plan: [{ sleep: 60000 }] });
    const { ctx, page } = await open(browser, r);
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    await page.click('[data-ty-talk]');
    await page.waitForSelector('[data-ty-spex].ty-on', { timeout: 15000 });
    await page.evaluate(() => TrySpex._run('end_conversation', {}));
    await page.click('[data-ty-live]');              // stopped by hand, then started again at once
    await page.click('[data-ty-talk]');
    await page.waitForSelector('[data-ty-spex].ty-on', { timeout: 15000 });
    await page.waitForTimeout(2000);                // the first goodbye's timer has run
    ok('the new session is still on after the old goodbye\'s timer', await page.locator('[data-ty-spex].ty-on').count() === 1);
    await ctx.close();
  });

  await group('stopping by keyboard', async () => {
    const r = relay({ plan: [{ sleep: 60000 }] });
    const { ctx, page } = await open(browser, r);
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    await page.click('[data-ty-talk]');
    await page.waitForSelector('[data-ty-spex].ty-on', { timeout: 15000 });
    await page.focus('[data-ty-live]');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    ok('Enter on "Tap to stop" stops Spex and the mic', !(await page.locator('[data-ty-spex].ty-on').count()) && await page.evaluate(() => window.__stream.getTracks().every((t) => t.readyState === 'ended')));
    await ctx.close();
  });

  await group('stop and start again quickly', async () => {
    const r = relay({ lateDenyFirst: true, plan: [{ sleep: 60000 }] });
    const { ctx, page } = await open(browser, r);
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    await page.click('[data-ty-talk]');
    await page.waitForFunction(() => document.querySelector('[data-ty-spex]').className.includes('ty-wait'));
    await page.waitForTimeout(400);
    await page.click('[data-ty-talk]');            // stop, before the first session is answered
    await page.click('[data-ty-talk]');            // and start again
    await page.waitForSelector('[data-ty-spex].ty-on', { timeout: 15000 });
    await page.waitForTimeout(2000);               // the first session's late "denied" arrives now
    ok('a stopped session\'s late answer never touches the new one', await page.locator('[data-ty-spex].ty-on').count() === 1 && !(await page.locator('[data-ty-busy].ty-show').count()) && r.hellos.length === 2);
    await ctx.close();
  });

  await group('the demo is busy', async () => {
    const r = relay({ deny: 'demo-cap' });
    const { ctx, page } = await open(browser, r);
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    await page.click('[data-ty-talk]');
    await page.waitForSelector('[data-ty-busy].ty-show', { timeout: 15000 });
    ok('the day\'s cap reached: the friendly "Spex is busy right now"', (await page.locator('[data-ty-busy]').innerText()).includes('Spex is busy right now'));
    ok('and the phone can still be tapped', await page.locator('[data-ty-place="roof"]').count() === 1);
    await ctx.close();
  });

  await group('no microphone', async () => {
    const r = relay();
    const { ctx, page } = await open(browser, r, { mic: false });
    await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    await page.click('[data-ty-talk]'); await page.waitForTimeout(500);
    ok('the mic refused: it says so, nothing is sent, and the phone still taps', (await page.locator('[data-ty-hint]').innerText()).includes('microphone is off') && r.hellos.length === 0);
    await ctx.close();
  });

  await group('a short desktop window', async () => {
    const r = relay(); const { ctx, page } = await open(browser, r, { width: 1280, height: 600 });
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil'); await page.waitForTimeout(700);
    const b = await page.evaluate(() => { const r = document.querySelector('[data-ty-talk]').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; });
    ok('"Talk to Spex" is in view on a short window (the phone is scaled to fit)', b[0] >= 0 && b[1] <= b[2], b.join(','));
    await ctx.close();
  });

  await group('closing while the browser asks for the mic', async () => {
    const r = relay(); const { ctx, page } = await open(browser, r, { mic: false });
    await page.evaluate(() => {
      // The visitor allows the mic only after closing the demo.
      navigator.mediaDevices.getUserMedia = () => new Promise((res) => {
        window.__grant = () => { const a = new AudioContext(), d = a.createMediaStreamDestination(); a.createOscillator().connect(d); window.__late = d.stream; res(d.stream); };
      });
    });
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    await page.click('[data-ty-talk]');
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.__grant());
    await page.waitForTimeout(400);
    ok('the mic allowed after closing goes off at once', await page.evaluate(() => window.__late.getTracks().every((t) => t.readyState === 'ended')) && r.hellos.length === 0 && page.errors.length === 0, page.errors.join(' | '));
    await ctx.close();
  });

  await group('on a phone', async () => {
    const r = relay(); const { ctx, page } = await open(browser, r, { width: 390, height: 844, phone: true });
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('.ty-try-veil');
    await page.waitForTimeout(700);   // the phone's rise (0.5 s) is over
    const fit = await page.evaluate(() => { const r = document.querySelector('.ty-iph').getBoundingClientRect(); return [Math.round(r.width), document.documentElement.scrollWidth]; });
    ok('no phone in a phone: the demo fills the screen', fit[0] === 390 && fit[1] <= 390, fit.join(','));
    ok('with a clear close button', await page.locator('.ty-try-x').isVisible());
    await ctx.close();
  });

  await group('Try Mia live receptionist & automation desk', async () => {
    const injected = '<img src=x onerror="window.__miaPwned=1">Alex Rivera';
    const r = relay({ plan: [
      spexSays('Thanks for calling Saltmeadow Home Inspections, this is Mia!'), turnDone,
      said('I need a home inspection on a 2400 sq ft house at 418 Bayshore Blvd'),
      call('m1', 'lookup_property', { address: '418 Bayshore Blvd', city: 'Tampa', zip: '33606', square_feet: 2400, year_built: 1998, foundation: 'slab' }), { wait: 'tool_response' },
      call('m2', 'calculate_quote', { service: 'home_inspection', add_ons: ['four_point', 'wind_mitigation'], square_feet: 2400, year_built: 1998, foundation: 'slab' }), { wait: 'tool_response' },
      call('m3', 'check_availability', { preferred_day: 'tomorrow' }), { wait: 'tool_response' },
      call('m4', 'book_inspection', { slot_id: 'slot_1_0', day_label: 'Tomorrow', time_label: '9:00 AM', address: '418 Bayshore Blvd, Tampa', client_name: injected, client_email: 'alex@example.com', service: 'Standard Home Inspection', add_ons: ['4-Point Insurance', 'Wind Mitigation'], total_dollars: 625 }), { wait: 'tool_response' },
      call('m5', 'take_message', { caller_name: 'Alex Rivera', topic: 'Gate code', urgency: 'normal', summary: 'Gate code is 4482' }), { wait: 'tool_response' },
      { sleep: 300 }, { relay: { status: 'ended', reason: 'time-limit' } },
    ] });
    const { ctx, page } = await open(browser, r);
    // (the first screen holds the film's row of two buttons: Mia is reached from the Spex studio's switch)
    await page.waitForSelector('[data-try]');
    await page.evaluate(() => document.querySelector('[data-try]').click());
    await page.waitForSelector('[data-ty-sw="mia"]');
    await page.click('[data-ty-sw="mia"]');
    await page.waitForSelector('[data-mia-veil]');
    await page.click('[data-mia-start]');
    await page.waitForSelector('[data-mia-done].ty-show', { timeout: 20000 });
    ok('Try Mia sends mode=mia_demo with solved proof-of-work', r.hellos.length === 1 && r.hellos[0].mode === 'mia_demo' && r.hellos[0].client === 'inspyx-web-mia-demo' && r.hellos[0].pow.number === 5);
    const deskText = await page.locator('[data-mia-desk]').innerText();
    ok('Mia desk shows property, quote ($625), calendar booking, full automation cascade, and gate code message',
      deskText.includes('418 Bayshore Blvd') && deskText.includes('$625') && deskText.includes('Pre-Inspection Agreement') && deskText.includes('Stripe Payment Link') && deskText.includes('Confirmation SMS') && deskText.includes('4482'),
      deskText.slice(0, 180));
    ok('Mia desk renders model values as text, never HTML', deskText.includes('<img src=x') && !(await page.evaluate(() => window.__miaPwned)));
    await page.click('[data-mia-preview="agreement"]');
    ok('Agreement preview opens cleanly inside the automation desk', (await page.locator('[data-mia-preview-box="agreement"]').innerText()).includes('Standard Pre-Inspection Agreement'));
    await page.click('[data-mia-preview="pay"]');
    ok('Stripe payment link preview opens cleanly inside the automation desk', (await page.locator('[data-mia-preview-box="pay"]').innerText()).includes('$625.00'));
    ok('Mia end card links to Get Mia ($24.95/mo)', (await page.locator('[data-mia-done]').innerText()).includes('Get Mia ($24.95/mo)'));
    ok('nothing left the site and no error showed in Mia demo', page.outside.length === 0 && page.errors.length === 0, page.outside.concat(page.errors).join(' | '));
    await ctx.close();
  });

  await browser.close();
  console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASS');
  process.exit(failed ? 1 : 0);
})();

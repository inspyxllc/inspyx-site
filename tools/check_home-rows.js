// Self-checks for the home page's seven videos (2026-12-24; the two app recordings under "Inside the app" 2026-12-25): their words, when their files are asked for, playing and
// pausing, the sound, the buttons, refused autoplay, "reduce motion", a file that fails, and no script at all.
// usage: node tools/serve.js &   then   node tools/check_home-rows.js
//        (the page served somewhere else: URL=http://localhost:4174/ node tools/check_home-rows.js)
//        (in Safari's engine instead of Chrome's: BROWSER=webkit node tools/check_home-rows.js)
const playwright = require('playwright');
const webkit = process.env.BROWSER === 'webkit';
const url = process.env.URL || 'http://localhost:4173/';
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };

// the words of the rows: Mia, the Booker, Spex and the report as inspyx.com had them beside the film ("In the film" now reads "In the video"),
// the Report Writer (2026-12-25) after the Booker, and the two app recordings last
const WORDS = [
 [
  "Available now",
  "Mia, your voice receptionist",
  "Keep your calendar filled without answering the phone.",
  "Mia picks up every call, answers the usual questions and books the job on your calendar while you stay on the roof.",
  "In the video, your phone rings while you are on the roof, and Mia answers it.",
  "The caller: How much for a 2,000-square-foot house?",
  "Mia: A house that size is $425.",
  "The caller: Can you come tomorrow morning?",
  "Mia: Yes. You're booked for 9:00 AM.",
  "Booked on your calendar: tomorrow at 9:00 AM."
 ],
 [
  "Available now",
  "Spex Office, your office",
  "Grow your inspection business and leave the office to us.",
  "A new client's request comes in by email or through your booking page. The Booker writes back with your open times, your price and your booking link.",
  "In the video, two requests come in and the Booker books them both.",
  "Already on your calendar: tomorrow at 9:00 AM, booked by Mia on the phone.",
  "An email from Dana, an agent: Can you inspect 412 Palm Ave on Friday afternoon?",
  "The Booker replies: Friday at 2:00 PM is open. The inspection is $425.",
  "Booked on your calendar: Friday at 2:00 PM.",
  "The form on your website, filled out by Marcus: I need a pre-listing inspection early next week.",
  "The Booker replies: Monday at 10:00 AM is open. The inspection is $375.",
  "Booked on your calendar: Monday at 10:00 AM."
 ],
 [
  "Available now",
  "Spex Office, the Report Writer",
  "Drop in your photos and walk away.",
  "Back at your computer, hand over the whole day at once. The Report Writer sorts it by house and by room and drafts the findings. Nothing goes in a report until you approve it.",
  "In the video, 36 photos and a page of notes from two inspections go in as one pile.",
  "You type: I did two inspections today. Sort everything by house and draft both reports.",
  "Spex sorts the photos by house, 26 and 10, and then by room.",
  "It asks about a date it can't read for sure: Is the handwritten date on the UV lamp label on the air handler 9/22/17?",
  "The problems are written up, and you approve them one by one.",
  "A real run on two sample houses. It took 3 minutes and 20 seconds, and the video is sped up."
 ],
 [
  "Working today",
  "Spex, your inspection companion",
  "Let your voice do the paperwork.",
  "Say what you see. Spex takes the photo, marks it and files the finding in the right room while you keep moving.",
  "In the video, you talk and Spex answers.",
  "You: Hey Spex, open the camera.",
  "Spex: Camera open.",
  "You: Put the flash on, put the light on, and zoom in 4×.",
  "Spex: Flash on, light on, 4×.",
  "You: Okay, now take it.",
  "Spex: Got it.",
  "You: Draw a circle around the pipe.",
  "You: Change it to white.",
  "You: Add a caption: water stain at the vent pipe.",
  "Filed under Attic. Photo taken at 4×."
 ],
 [
  "The finished report",
  "More inspections on your calendar, not more nights at your laptop.",
  "Every finding Spex files goes straight into the report, so there is far less left to write when you get home."
 ],
 [
  "Say it once. Spex does the rest.",
  "Real footage from the app: Spex files the finding, zooms in, takes the photo and marks it, all by voice.",
  "In the video, you tell Spex there is a smoke detector with no batteries in it.",
  "Spex files it in Bedroom 2 as a missing smoke alarm battery, asks how serious it is and marks it as maintenance.",
  "The camera zooms to 10x with the light and flash on, and takes the photo.",
  "An arrow and the words Missing Battery appear on the photo, then turn yellow, and the finished finding shows the marked photo."
 ],
 [
  "One tap. The house facts fill in.",
  "Year built, size, beds, baths, even the roof, from the public record and aerial data.",
  "In the video, one tap on Get house facts fills in a condo built in 2004: 1,519 square feet, 3 bedrooms and 3 bathrooms.",
  "The facts are added to the inspection details, and the screen scrolls through the roof and solar numbers from Google."
 ]
];
const NAMES = ['mia', 'business', 'sort', 'attic', 'report', 'alarm', 'facts'];
// an upright phone takes the upright files; the page's <source>, its stylesheet and its script use this one rule
const upright = (wh) => wh[0] < 720 && wh[1] >= wh[0];
const SIZES = [[1440, 900], [1024, 768], [768, 1024], [390, 844], [375, 667]];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = (page) => page.evaluate(() => [...document.querySelectorAll('[data-row-video] video')].map((v) => ({ paused: v.paused, muted: v.muted, volume: v.volume, t: v.currentTime, src: v.getAttribute('src') || '' })));
// puts row i's picture in the middle of the screen (or, with `below`, that many screens under its bottom edge)
const goto = (page, i, below) => page.evaluate(([i, below]) => {
  const r = document.querySelectorAll('[data-row-video] .nr-media')[i].getBoundingClientRect();
  const y = below == null ? scrollY + r.top - (innerHeight - r.height) / 2 : scrollY + r.top - innerHeight * (1 + below);
  scrollTo({ top: y, behavior: 'instant' });
}, [i, below == null ? null : below]);
// waits until the video's time has moved on by a fifth of a second
async function moves(page, i) {
  const from = (await state(page))[i].t;
  for (let k = 0; k < 40; k++) { await sleep(100); const s = (await state(page))[i]; if (!s.paused && s.t !== from && Math.abs(s.t - from) > 0.2) return true; }
  return false;
}
const until = async (f, ms) => { for (let k = 0; k < (ms || 4000) / 100; k++) { if (await f()) return true; await sleep(100); } return false; };

async function open(browser, size, opts) {
  const o = opts || {};
  const ctx = await browser.newContext(Object.assign({ viewport: { width: size[0], height: size[1] }, reducedMotion: o.still ? 'reduce' : 'no-preference' }, o.noscript ? { javaScriptEnabled: false } : {}));
  if (o.init) await ctx.addInitScript(o.init);
  const page = await ctx.newPage();
  const errs = [], asked = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('request', (r) => { const m = /\/assets\/rows\/([a-z]+-[a-z]+)\.mp4/.exec(r.url()); if (m) asked.push(m[1]); });
  page.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  page.on('requestfailed', (r) => { if (!/\.mp4/.test(r.url())) errs.push('failed ' + r.url()); });
  if (o.route) await page.route(o.route[0], o.route[1]);
  await page.goto(url, { waitUntil: 'load' });
  if (!o.noscript) await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
  await sleep(600);
  return { ctx, page, errs, asked };
}

async function words(page) {
  return page.evaluate(() => [...document.querySelectorAll('[data-row-video] .nr-words')].map((w) => [...w.querySelectorAll('span, p, h2, h3')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean)));
}

// words beside or above their picture, rows one after another, buttons apart, nothing wider than the screen
const layout = (page) => page.evaluate(() => {
  const box = (e) => e.getBoundingClientRect();
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const bad = [];
  const rows = [...document.querySelectorAll('[data-row-video]')];
  rows.forEach((r, i) => {
    const w = box(r.querySelector('.nr-words')), m = box(r.querySelector('.nr-media'));
    if (hit(w, m)) bad.push('words over picture ' + i);
    if (i && box(rows[i - 1]).bottom > box(r).top + 1) bad.push('row over row ' + i);
    const bs = [...r.querySelectorAll('.nv-pp, .nv-hear')].map(box);
    if (bs.length > 1 && hit(bs[0], bs[1])) bad.push('button over button ' + i);
    if (matchMedia('(max-width: 719px) and (orientation: portrait)').matches) { const v = box(r.querySelector('video')); bs.forEach((b) => { if (hit(b, v)) bad.push('button over the video ' + i); }); }
  });
  const hero = [...document.querySelectorAll('.story-n .hero-in > *, .story-n .cta > *')].filter((e) => e.offsetParent && box(e).height > 0);
  hero.forEach((a, i) => hero.slice(i + 1).forEach((b) => { if (!a.contains(b) && !b.contains(a) && hit(box(a), box(b))) bad.push('first screen: ' + a.className + ' over ' + b.className); }));
  return { bad, wide: document.documentElement.scrollWidth - innerWidth };
});

async function size(browser, wh) {
  const at = wh.join('x'), small = upright(wh), kind = small ? 'phone' : 'wide';
  const { ctx, page, errs, asked } = await open(browser, wh);
  const say = (n, c, x) => ok(at + ': ' + n, c, x);
  say('no video file is asked for on load', asked.length === 0, asked.join(' '));
  const hero = await page.evaluate(() => [...document.querySelectorAll('.bd-rail, .bd-badge:first-of-type img, img[fetchpriority]')].map((i) => ({ done: i.complete && i.naturalWidth > 0, lazy: i.loading === 'lazy', first: i.getAttribute('fetchpriority'), src: i.currentSrc })));
  const tallBoard = wh[0] <= 640 || (wh[0] > wh[1] && wh[1] < 520);
  say('the board\'s rail and first badge are in the page itself, asked for first and there once it has loaded', hero.length >= 2 && hero.every((i) => i.done && !i.lazy && i.first === 'high') && hero.some((i) => i.src.includes(tallBoard ? 'rail-tall-s.' : 'rail-wide.')), JSON.stringify(hero));
  const w = await words(page);
  say('the rows say exactly the approved words', JSON.stringify(w) === JSON.stringify(WORDS), JSON.stringify(w) === JSON.stringify(WORDS) ? '' : JSON.stringify(w).slice(0, 300));
  const l = await layout(page);
  say('no sideways scroll and nothing overlaps', l.wide <= 0 && l.bad.length === 0, l.wide + ' ' + l.bad.join(', '));
  const buttons = await page.evaluate(() => [...document.querySelectorAll('[data-row-video] button')].filter((b) => getComputedStyle(b).display !== 'none').map((b) => { const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, name: b.getAttribute('aria-label') || b.textContent.trim() }; }));
  say('every button is at least 44 px and has a name', buttons.length >= 6 && buttons.every((b) => b.w >= 44 && b.h >= 44 && b.name), JSON.stringify(buttons.filter((b) => b.w < 44 || b.h < 44 || !b.name)));

  // the last row's file waits until it is about a screen away
  await page.evaluate(() => scrollTo({ top: 2, behavior: 'instant' }));
  await sleep(500);
  say('a row far down has not been asked for', !asked.includes('report-' + kind), asked.join(' '));
  await goto(page, 4, 0.6);
  say('it is asked for before it comes on screen', await until(() => asked.includes('report-' + kind), 4000) && (await state(page))[4].paused, asked.join(' '));

  // the two app recordings are shorter and close together: on a tall narrow window both can be in view, and both run
  for (let i = 0; i < NAMES.length; i++) {
    await goto(page, i);
    const went = await moves(page, i);
    const s = await state(page);
    say(NAMES[i] + ' plays by itself in view, silent, and it alone', went && s[i].muted && s.every((v, k) => k === i || v.paused || (i >= 5 && k >= 5)), JSON.stringify(s.map((v) => [v.paused, v.muted, +v.t.toFixed(1)])));
    say(NAMES[i] + ' uses the ' + kind + ' file', s[i].src.includes('/' + NAMES[i] + '-' + kind + '.mp4?v=') && !asked.some((a) => !a.endsWith(kind)), s[i].src);
    say(NAMES[i] + ' shows its video once it runs', await page.evaluate((i) => { const b = document.querySelectorAll('[data-row-video] .nr-media')[i]; return b.classList.contains('started') && getComputedStyle(b.querySelector('video')).opacity === '1'; }, i));
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    say(NAMES[i] + ' stops out of view', await until(async () => (await state(page))[i].paused));
  }

  const hear = (i) => page.locator('[data-row-video]').nth(i).locator('.nv-hear');
  const label = async (i) => [await hear(i).getAttribute('aria-pressed'), (await hear(i).textContent()).trim()].join(' ');
  for (const [i, name] of [[0, 'Hear Mia'], [3, 'Hear Spex']]) {
    await goto(page, i);
    await until(async () => (await state(page))[i].t > 1.6, 6000);
    await hear(i).click();
    await sleep(200);
    const s = (await state(page))[i];
    say(name + ': from the start, with sound', !s.muted && s.volume > 0 && s.t < 1.4 && await moves(page, i), JSON.stringify(s));
    say(name + ': the label and the pressed state change', await label(i) === 'true Sound off', await label(i));
    say(name + ': one sound at a time', (await state(page)).filter((v) => !v.muted && !v.paused).length === 1);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    say(name + ': silent once out of view', await until(async () => { const v = (await state(page))[i]; return v.muted && v.paused; }) && await label(i) === 'false ' + name, await label(i));
  }
  // the second sound turns the first one off while both rows are about
  await goto(page, 0); await sleep(300); await hear(0).click(); await sleep(200);
  await hear(3).evaluate((b) => b.click()); await sleep(200);
  const two = await state(page);
  say('starting one sound stops the other', two[0].muted && await label(0) === 'false Hear Mia', JSON.stringify(two.map((v) => v.muted)));

  await goto(page, 1);
  await moves(page, 1);
  const pp = page.locator('[data-row-video]').nth(1).locator('.nv-pp');
  await pp.click();
  say('the pause button stops the video and says Play', await until(async () => (await state(page))[1].paused && await pp.getAttribute('aria-label') === 'Play the video'));
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await sleep(300); await goto(page, 1); await sleep(700);
  say('a paused video stays paused', (await state(page))[1].paused);
  // the keyboard: Safari tabs to buttons with Option held
  await pp.focus();
  await page.keyboard.press(webkit ? 'Alt+Shift+Tab' : 'Shift+Tab');
  await page.keyboard.press(webkit ? 'Alt+Tab' : 'Tab');
  const ring = await page.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e); return { on: e.classList.contains('nv-pp'), outline: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2 }; });
  say('the keyboard reaches the button and its focus shows', ring.on && ring.outline, JSON.stringify(ring));
  await page.keyboard.press('Enter');
  say('Enter plays it', await moves(page, 1));
  const hidden = (h) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  await hidden(true);
  say('a hidden tab pauses it', await until(async () => (await state(page))[1].paused));
  await hidden(false);
  say('and it runs again when the tab is back', await moves(page, 1));
  say('no console errors and no failed files', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

// the box of row i's picture against the video and the still in it, and the window
const fit = (page, i) => page.evaluate((i) => {
  const m = document.querySelectorAll('[data-row-video] .nr-media')[i], b = m.getBoundingClientRect(), v = m.querySelector('video').getBoundingClientRect(), s = m.querySelector('.nv-still img').getBoundingClientRect();
  const fills = (r) => Math.abs(r.top - b.top) < 1.5 && Math.abs(r.bottom - b.bottom) < 1.5 && Math.abs(r.width - b.width) < 1.5;
  return { w: Math.round(b.width), h: Math.round(b.height), ih: innerHeight, mid: Math.round(b.left + b.width / 2 - document.documentElement.clientWidth / 2), still: fills(s), video: fills(v), sw: document.documentElement.scrollWidth - innerWidth };
}, i);

// a phone held sideways: the whole video inside the window, and it plays
async function sideways(browser, wh) {
  const at = wh.join('x');
  const { ctx, page, errs, asked } = await open(browser, wh);
  for (let i = 0; i < NAMES.length; i++) {
    await goto(page, i);
    const went = await moves(page, i), f = await fit(page, i), s = (await state(page))[i];
    ok(at + ': ' + NAMES[i] + ' fits the window, centred, with the wide file, and plays', went && f.h <= f.ih * 0.8 + 1 && Math.abs(f.w / f.h - (NAMES[i] === 'sort' ? 16 / 9 : i < 5 ? 4 / 3 : 16 / 10)) < 0.02 && Math.abs(f.mid) <= 1 && f.still && f.video && f.sw <= 0 && s.src.includes(NAMES[i] + '-wide.mp4'), JSON.stringify(f) + ' ' + s.src);
    ok(at + ': ' + NAMES[i] + ' still shows its wide picture', await page.evaluate((i) => document.querySelectorAll('.nv-still img')[i].currentSrc.includes('-wide.jpg'), i));
  }
  ok(at + ': no upright file asked for, no errors', asked.every((a) => a.endsWith('wide')) && errs.length === 0, asked.join(' ') + ' ' + errs.join(' | '));
  await ctx.close();
}

// the phone turned over while a video plays, and while its sound is on
async function turned(browser) {
  const { ctx, page, errs } = await open(browser, [390, 844]);
  const src = async (i) => (await state(page))[i].src;
  const turn = async (w, h, i) => { await page.setViewportSize({ width: w, height: h }); await sleep(400); await goto(page, i); await sleep(400); };
  await goto(page, 1); await moves(page, 1);
  await turn(844, 390, 1);
  ok('turned while playing: the wide file, and it goes on playing, silent', await until(async () => (await src(1)).includes('business-wide')) && await moves(page, 1) && (await state(page))[1].muted, await src(1));
  await turn(390, 844, 1);
  ok('turned back: the upright file, playing', await until(async () => (await src(1)).includes('business-phone')) && await moves(page, 1), await src(1));
  await goto(page, 0); await moves(page, 0);
  await page.locator('[data-row-video]').first().locator('.nv-hear').click(); await sleep(1500);
  await turn(667, 375, 0);
  const went = await moves(page, 0), s = (await state(page))[0];
  const label = await page.locator('.nv-hear').first().evaluate((b) => b.getAttribute('aria-pressed') + ' ' + b.textContent.trim());
  ok('turned with the sound on: the wide file plays on, one sound at most, and the button says what is heard', went && s.src.includes('mia-wide') && (await state(page)).filter((v) => !v.paused && !v.muted).length <= 1 && label === (s.muted ? 'false Hear Mia' : 'true Sound off'), JSON.stringify(s) + ' ' + label);
  ok('turning: no errors', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

// the page's ground: the wall's colour on the first screen, white over the rows and sections, black from the closing section on
async function grounds(browser, wh) {
  const { ctx, page } = await open(browser, wh);
  const at = async (y) => { await page.evaluate((y) => scrollTo({ top: y === 'end' ? document.documentElement.scrollHeight : y === 'mid' ? document.querySelectorAll('.nr')[1].getBoundingClientRect().top + scrollY : 0, behavior: 'instant' }), y); await sleep(250); return page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).backgroundColor].join('/')); };
  const got = [await at(0), await at('mid'), await at('end'), await at(0)];
  const two = (c) => 'rgb(' + c + ')/rgb(' + c + ')';
  ok(wh.join('x') + ': the ground is the wall\'s colour at the top, white in the middle, black at the footer, and the wall\'s again', got.join(' ') === [two('247, 248, 248'), two('255, 255, 255'), two('0, 0, 0'), two('247, 248, 248')].join(' '), got.join(' '));
  await ctx.close();
}

async function others(browser, wh) {
  const at = wh.join('x');
  const say = (n, c, x) => ok(at + ': ' + n, c, x);
  const stills = (page) => page.evaluate(() => [...document.querySelectorAll('.nv-still img')].every((i) => i.complete && i.naturalWidth > 0));
  const bigs = (page) => page.evaluate(() => [...document.querySelectorAll('.nv-big')].filter((b) => getComputedStyle(b).display !== 'none').length);
  const through = async (page) => { for (let i = 0; i < NAMES.length; i++) { await goto(page, i); await sleep(350); } };
  const tap = async (page) => { await goto(page, 0); await sleep(200); await page.locator('.nv-big').first().click(); return moves(page, 0); };
  {
    const { ctx, page, errs, asked } = await open(browser, wh, { still: true });
    await through(page);
    say('reduce motion: nothing is asked for, a still picture and a large play button in every row', asked.length === 0 && await until(() => stills(page)) && await bigs(page) === NAMES.length, asked.join(' ') + ' ' + await bigs(page));
    say('reduce motion: one tap plays', await tap(page));
    await goto(page, 1); await sleep(300);
    const big = page.locator('.nv-big').nth(1);
    await big.focus(); await page.keyboard.press('Enter');
    say('the large button gone, its focus is on the small pause button', await until(() => page.evaluate(() => document.activeElement === document.querySelectorAll('.nv-pp')[1])) && await moves(page, 1), await page.evaluate(() => document.activeElement.className));
    say('reduce motion: no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  {
    // as an iPhone in Low Power Mode: play() is refused until a finger asks
    const { ctx, page } = await open(browser, wh, { init: () => {
      const real = HTMLMediaElement.prototype.play; let touched = false;
      addEventListener('click', () => { touched = true; }, true);
      HTMLMediaElement.prototype.play = function () { return touched ? real.call(this) : Promise.reject(new DOMException('no', 'NotAllowedError')); };
    } });
    await through(page);
    say('refused autoplay: a still picture and a large play button', await until(async () => await bigs(page) === NAMES.length) && await stills(page), String(await bigs(page)));
    say('refused autoplay: one tap plays', await tap(page));
    await ctx.close();
  }
  {
    const { ctx, page } = await open(browser, wh, { route: ['**/assets/rows/*.mp4*', (r) => r.fulfill({ status: 404, body: 'no' })] });
    await through(page);
    const gone = () => page.evaluate(() => [...document.querySelectorAll('.nr-media')].every((b) => b.classList.contains('failed') && !b.classList.contains('started') && [...b.querySelectorAll('button')].every((x) => getComputedStyle(x).display === 'none')));
    say('a file that fails: the still picture stays and no button is left', await until(gone) && await stills(page));
    const boxes = [];
    for (let i = 0; i < NAMES.length; i++) boxes.push(await fit(page, i));
    say('a file that fails: each still fills its box, with no empty strip', boxes.every((f) => f.still && f.h > 100), JSON.stringify(boxes));
    await ctx.close();
  }
  {
    const { ctx, page, errs, asked } = await open(browser, wh, { noscript: true });
    await page.locator('.nr-media').last().scrollIntoViewIfNeeded();
    const boxes = [];
    for (let i = 0; i < NAMES.length; i++) boxes.push(await fit(page, i));
    say('no script: each still fills its box, with no empty strip', boxes.every((f) => f.still && f.h > 100), JSON.stringify(boxes));
    say('every video is muted and inline in the page itself', await page.evaluate(() => [...document.querySelectorAll('[data-row-video] video')].every((v) => v.hasAttribute('muted') && v.hasAttribute('playsinline'))));
    const w = await words(page);
    const seen = await page.evaluate(() => [...document.querySelectorAll('[data-row-video] h2, [data-row-video] h3, [data-row-video] .say')].every((e) => e.offsetParent && e.getBoundingClientRect().height > 0));
    say('no script: the words and the still pictures are all there, and no button', JSON.stringify(w) === JSON.stringify(WORDS) && seen && await until(() => stills(page)) && await bigs(page) === 0 && await page.evaluate(() => [...document.querySelectorAll('.nr-media button')].every((b) => getComputedStyle(b).display === 'none')) && asked.length === 0);
    say('no script: no errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
}

(async () => {
  // Google's Chrome where it is installed: the plain Chromium build cannot play these files
  const browser = webkit ? await playwright.webkit.launch() : await playwright.chromium.launch({ channel: 'chrome' }).catch(() => playwright.chromium.launch());
  console.log('browser: ' + (webkit ? 'webkit' : 'chromium') + ' ' + browser.version());
  for (let k = 0; k < SIZES.length; k += 2) await Promise.all(SIZES.slice(k, k + 2).map((s) => size(browser, s)));
  await Promise.all([[1440, 900], [390, 844]].map((s) => others(browser, s)));
  await Promise.all([[667, 375], [844, 390]].map((s) => sideways(browser, s)));
  await turned(browser);
  for (const s of [[390, 844], [1440, 900]]) await grounds(browser, s);
  {
    const { ctx, page } = await open(browser, [320, 640]);
    const l = await layout(page);
    ok('320x640: no sideways scroll and nothing overlaps', l.wide <= 0 && l.bad.length === 0, l.wide + ' ' + l.bad.join(', '));
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? failed + ' FAILED' : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

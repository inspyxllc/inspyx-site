// Takes pictures of the page's own 3D report scene at rest, for the film's small copy of it (see REPORT_3D in
// coming-soon/assets/home.js). A 2D canvas cannot tilt a picture in perspective the way the page tilts the phone, so
// the film draws photographs of the real scene instead of a drawing that resembles it.
//
// usage: node tools/shot-pictures.js [--url=http://localhost:4402/] [--out=coming-soon/assets] [--q=0.7] [--webkit]
// (--webkit takes them in WebKit instead, to compare: the film's own are Chromium's)
//
// It opens the page in Chromium at 393 x 852, three device pixels to one, with "reduce motion" on: the scene then stands
// at its resting pose (its progress 1, no pointer over it, the cards' drift at its zero instant), exactly as the page's
// stylesheet puts it. It hides everything that is not the object itself (the glow, the floor, the white sheet behind)
// and photographs on a transparent ground: the phone whole (edge, body, bar, screen, island, gloss) and each of the
// three cards with its own shadow. Each picture is trimmed to its last pixel that is not clear and saved as webp with
// its transparency: report-3d-phone.webp, report-3d-clip.webp, report-3d-sign.webp, report-3d-pdf.webp. Last it prints
// the table the film reads: each picture's box, and the outline of the phone's screen, in the page's px at 393 wide,
// measured from the middle of the stage's top edge, and where each card is laid out (see `lay` below). Paste it over REPORT_3D in home.js.
const path = require('path');
const fs = require('fs');
const playwright = require('playwright');

const flags = process.argv.slice(2);
const opt = (k, d) => { const f = flags.find((a) => a.startsWith('--' + k + '=')); return f ? f.slice(k.length + 3) : d; };
const url = opt('url', 'http://localhost:4402/');
const outDir = path.resolve(__dirname, '..', opt('out', 'coming-soon/assets'));
const q = parseFloat(opt('q', '0.7'));
const D = 3;

// The places are read at 393 wide. The pictures are taken at 520 wide (below the width at which the stage is drawn
// larger): at 393 the page cuts the clip card's shadow at the screen's edge, and the picture must hold the whole card.
// The cards stand a px or two further out there; their look does not change.
async function open(browser, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 852 }, deviceScaleFactor: D, reducedMotion: 'reduce', isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'load' });
  // the scene's pictures load lazily: bring it to the screen, and wait for them
  await page.evaluate(async () => {
    const s = document.querySelector('[data-shot] .shot-stage');
    window.scrollTo(0, s.getBoundingClientRect().top + window.pageYOffset - 150);
    await new Promise((k) => setTimeout(k, 300));
    const imgs = Array.from(document.querySelectorAll('[data-shot] img'));
    imgs.forEach((i) => { i.loading = 'eager'; });
    await Promise.all(imgs.map((i) => (i.complete && i.naturalWidth ? 1 : new Promise((k) => { i.onload = k; i.onerror = k; }))));
    await Promise.all(imgs.map((i) => i.decode().catch(() => 0)));
  });
  return { ctx, page };
}
const BOX = ([cls, sel]) => {
  const sh = document.querySelector('[data-shot]');
  sh.classList.remove('ph-on', 'clip-on', 'sign-on', 'pdf-on'); if (cls) sh.classList.add(cls);
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const e of [document.querySelector('[data-shot] ' + sel), ...document.querySelectorAll('[data-shot] ' + sel + ' *')]) {
    const q = e.getBoundingClientRect(); if (!q.width && !q.height) continue;
    l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
  }
  return { l, t, r, b };
};

(async () => {
  const browser = await (flags.includes('--webkit') ? playwright.webkit : playwright.chromium).launch();
  const { ctx, page } = await open(browser, 393);
  const wide = await open(browser, 520);
  // nothing but the object: every other thing hidden in place (the layout stays), every ground clear
  await wide.page.addStyleTag({ content: [
    'html,body,.sheet,.sheet-in,.shot,.shot-stage{background:transparent !important}',
    'body *{visibility:hidden !important}',
    '.ph-on .ph, .ph-on .ph *{visibility:visible !important}',
    '.clip-on .fl-clip, .clip-on .fl-clip *{visibility:visible !important}',
    '.sign-on .fl-sign, .sign-on .fl-sign *{visibility:visible !important}',
    '.pdf-on .fl-pdf, .pdf-on .fl-pdf *{visibility:visible !important}',
  ].join('\n') });
  // the screen's outline: points laid on the screen's rounded edge, read back where the perspective puts them
  const geo = await page.evaluate(() => {
    const st = document.querySelector('[data-shot] .shot-stage').getBoundingClientRect(), ox = st.left + st.width / 2, oy = st.top;
    const scr = document.querySelector('[data-shot] .ph-in'), w = scr.offsetWidth, h = scr.offsetHeight, r = 31, pts = [];
    const corner = (cx, cy, a0) => { for (let k = 0; k <= 4; k++) { const a = a0 + k * Math.PI / 8; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
    corner(r, r, Math.PI); corner(w - r, r, 1.5 * Math.PI); corner(w - r, h - r, 0); corner(r, h - r, 0.5 * Math.PI);
    const out = pts.map(([x, y]) => {
      const m = document.createElement('i');
      m.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;width:0;height:0;display:block';
      scr.appendChild(m);
      const b = m.getBoundingClientRect();
      m.remove();
      return [Math.round((b.left - ox) * 100) / 100, Math.round((b.top - oy) * 100) / 100];
    });
    // each card's place in the layout (its middle from the stage's middle, before any transform), and how far its
    // picture moves on the screen for a px it moves in the layout (the stage's perspective magnifies a nearer card):
    // the film moves a card by the difference where the page lays it out elsewhere at another width
    const lay = {}, mag = {}, sw = document.querySelector('[data-shot] .shot-stage').offsetWidth;
    for (const k of ['clip', 'sign', 'pdf']) {
      const e = document.querySelector('[data-shot] .fl-' + k), l0 = e.offsetLeft, b0 = e.getBoundingClientRect().left;
      lay[k] = Math.round((l0 + e.offsetWidth / 2 - sw / 2) * 1000) / 1000;
      e.style.left = (l0 + 20) + 'px';
      mag[k] = Math.round((e.getBoundingClientRect().left - b0) / 20 * 10000) / 10000;
      e.style.left = '';
    }
    return { ox, oy, screen: out, size: [w, h], lay, mag };
  });
  const parts = [['phone', 'ph-on', '.ph'], ['clip', 'clip-on', '.fl-clip'], ['sign', 'sign-on', '.fl-sign'], ['pdf', 'pdf-on', '.fl-pdf']];
  const table = { at: 393, screen: geo.screen, lay: geo.lay, mag: geo.mag };
  const blank = await ctx.newPage();
  let bytes = 0;
  for (const [name, cls, sel] of parts) {
    const at = await page.evaluate(BOX, ['', sel]);
    const box = await wide.page.evaluate(BOX, [cls, sel]);
    // room for the shadows, which no box reports; the picture is trimmed to what is there afterwards
    const clip = { x: Math.floor(box.l - 50), y: Math.floor(box.t - 40), width: 0, height: 0 };
    clip.width = Math.ceil(box.r + 50) - clip.x; clip.height = Math.ceil(box.b + 110) - clip.y;
    const png = await wide.page.screenshot({ clip, omitBackground: true });
    const res = await blank.evaluate(async ([b64, q]) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const a = g.getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (a[(y * c.width + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
      o.getContext('2d').drawImage(c, -x0, -y0);
      const touches = x0 === 0 || y0 === 0 || x1 === c.width - 1 || y1 === c.height - 1;
      return { x0, y0, w: o.width, h: o.height, touches, webp: o.toDataURL('image/webp', q).split(',')[1] };
    }, [png.toString('base64'), q]);
    if (res.touches) throw new Error(name + ': its shadow reaches the edge of the room left for it');
    const buf = Buffer.from(res.webp, 'base64');
    fs.writeFileSync(path.join(outDir, 'report-3d-' + name + '.webp'), buf);
    bytes += buf.length;
    const r2 = (v) => Math.round(v * 1000) / 1000;
    // (and the element's own box, by which a check finds the real scene's place in an engine that paints it otherwise)
    (table.rect || (table.rect = {}))[name] = [r2(at.l - geo.ox), r2(at.t - geo.oy)];
    table[name] = [r2(at.l + (clip.x + res.x0 / D - box.l) - geo.ox), r2(at.t + (clip.y + res.y0 / D - box.t) - geo.oy), r2(res.w / D), r2(res.h / D)];
    console.error(name + ': ' + res.w + ' x ' + res.h + ' px, ' + buf.length + ' bytes');
  }
  console.error('together: ' + bytes + ' bytes');
  console.log('var REPORT_3D = ' + JSON.stringify(table) + ';');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

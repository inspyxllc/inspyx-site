// Draws the small pictures the site needs from the Gablewalk Keystone mark and film:
//   coming-soon/favicon.ico and assets/favicon-192.png (the icon beside our name in Google), assets/favicon-32.png,
//   apple-touch-icon.png and share.png (the picture a pasted link shows).
// usage: NODE_PATH=/Users/moisesavila/inspyx-lanes/tools/pw/node_modules node tools/make-images.js
//        (then turn share.png into share.jpg at quality 88; see coming-soon/README.md)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const assets = path.join(__dirname, '..', 'coming-soon', 'assets');

// Gablewalk Keystone G mark (Moises, 2026-12-14: white background + black logo #0B0D10).
// High-precision 100x100 master (circle center 50,50, radius 43, diameter 86).
const KEYSTONE_100 =
  'M92.15 41.5A43 43 0 1 0 92.97 51.5L57.6 51.5A1.6 1.6 0 0 0 56 53.1L56 60.9'
  + 'A1.6 1.6 0 0 0 57.6 62.5L67.9 62.5A1.6 1.6 0 0 1 69.5 64.1L69.5 72.4'
  + 'A1.6 1.6 0 0 1 67.9 74L32.1 74A1.6 1.6 0 0 1 30.5 72.4L30.5 42.16'
  + 'A1.6 1.6 0 0 1 30.97 41.03L48.87 23.13A1.6 1.6 0 0 1 51.13 23.13L69.03 41.03'
  + 'A1.6 1.6 0 0 0 70.16 41.5L92.15 41.5Z';

// Renders an opaque white tile (#FFFFFF) with the crisp black (#0B0D10) Keystone G centered.
// ratio = diameter of circle relative to tile width (0.66 matches iOS AppIcon; 0.80 stays bold at 32px).
const icon = (size, ratio) => {
  const scale = (size * ratio) / 86;
  const offset = (size - 100 * scale) / 2;
  return `<!doctype html><html><body style="margin:0;background:#FFFFFF">
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="display:block">
<rect width="${size}" height="${size}" fill="#FFFFFF"/>
<g transform="translate(${offset.toFixed(4)} ${offset.toFixed(4)}) scale(${scale.toFixed(6)})">
<path d="${KEYSTONE_100}" fill="#0B0D10"/>
</g></svg></body></html>`;
};

// An .ico file: a 6-byte header, 16 bytes about each picture, then the PNG pictures themselves.
const ico = (pictures) => {
  const head = Buffer.alloc(6 + 16 * pictures.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pictures.length, 4);
  let at = head.length;
  pictures.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    head.writeUInt8(size, entry);
    head.writeUInt8(size, entry + 1);
    head.writeUInt16LE(1, entry + 4);
    head.writeUInt16LE(32, entry + 6);
    head.writeUInt32LE(png.length, entry + 8);
    head.writeUInt32LE(at, entry + 12);
    at += png.length;
  });
  return Buffer.concat([head, ...pictures.map((p) => p.png)]);
};

(async () => {
  const browser = await chromium.launch();
  const tabs = [];
  for (const size of [16, 32, 48]) {
    const ctx = await browser.newContext({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.setContent(icon(size, 0.80));
    tabs.push({ size, png: await page.screenshot({ omitBackground: false }) });
    await ctx.close();
  }
  fs.writeFileSync(path.join(assets, '..', 'favicon.ico'), ico(tabs));
  console.log('wrote favicon.ico');
  for (const [name, size, ratio] of [['favicon-192.png', 192, 0.80], ['favicon-32.png', 32, 0.80], ['apple-touch-icon.png', 180, 0.66]]) {
    const ctx = await browser.newContext({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.setContent(icon(size, ratio));
    await page.screenshot({ path: path.join(assets, name), omitBackground: false });
    await ctx.close();
    console.log('wrote ' + name);
  }
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  // one fixed moment for the film's own clock, so the picture is the same every time
  await ctx.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (fn) => raf(() => fn(5000)); });
  const page = await ctx.newPage();
  await page.goto('file://' + path.join(__dirname, 'share-image.html'));
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(assets, 'share.png') });
  console.log('wrote share.png');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });

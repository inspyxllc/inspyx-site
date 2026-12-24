// Builds the home page's live scenes from tools/scenes/ into one script and one stylesheet, named by their content, and
// points index.html and vercel.json at them. The scene files and the shell there are copies of the lab's, byte for
// byte; what the page needs different is page.js, page.css and the few edits to shell.js below.
// usage: node tools/build_scenes.js [labdir]     (with a lab folder: copy its files here first, then build)
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..'), SRC = path.join(__dirname, 'scenes'), OUT = path.join(ROOT, 'coming-soon', 'assets');
const SCENES = ['mia', 'business', 'attic', 'report'];                       // one name for each scene-<name>.js / .css in the page
const FILES = ['edit.js', 'shell.js', 'shell.css'].concat(...SCENES.map((n) => ['scene-' + n + '.js', 'scene-' + n + '.css']));

// pictures a scene asks for by a built name; sent as WebP (the lab's are JPEG, three times the size)
const WEBP = { attic: ['attic-feed', 'attic-feed-dim', 'attic-feed-lit2'] };
// other files a scene asks for by a built name
const NAMED = { report: ['report-leak.mp4', 'report-leak.webm'] };

const lab = process.argv[2];
if (lab) {
  for (const f of FILES) fs.copyFileSync(path.join(lab, f), path.join(SRC, f));
  for (const n of SCENES) {
    const js = fs.readFileSync(path.join(SRC, 'scene-' + n + '.js'), 'utf8');
    const css = fs.readFileSync(path.join(SRC, 'scene-' + n + '.css'), 'utf8');
    for (const a of new Set([...(js + css).matchAll(/assets\/([\w.-]+\.\w+)/g)].map((m) => m[1]))) {
      if (!/^report-evening/.test(a) && fs.existsSync(path.join(lab, 'assets', a))) fs.copyFileSync(path.join(lab, 'assets', a), path.join(SRC, 'assets', a));
    }
    for (const a of WEBP[n] || []) fs.copyFileSync(path.join(lab, 'assets', a + '.jpg'), path.join(SRC, 'assets', a + '.jpg'));
    for (const a of NAMED[n] || []) fs.copyFileSync(path.join(lab, 'assets', a), path.join(SRC, 'assets', a));
  }
}

// The shell's page option. Each edit says how often its text stands in the lab's shell.js; if the lab has changed one of
// these lines, the build stops and names it. With no host argument the shell is exactly the lab's.
const EDITS = [
  [1, 'function scene(def) {\n    chrome(def.card);',
    'function scene(def, host) {\n    if (!host && window.Shell.page) { window.Shell.page.defs[def.name] = def; return; }\n    var box = host ? host.root : document, top = host ? host.root : document.documentElement, lastOut = 0;\n    if (!host) chrome(def.card);'],
  [1, "var stage = $('[data-stage]'), scenery = $('[data-scenery]'), glow = $('.glow'), hero = $('[data-hero]');",
    "var stage = $('[data-stage]', box), scenery = $('[data-scenery]', box), glow = $('.glow', box), hero = $('[data-hero]', box);"],
  [1, 'var director = Ed.director(),', 'var director = host ? host.director : Ed.director(),'],
  [1, 'var W = window.innerWidth, H = window.innerHeight, root = document.documentElement;\n      var phone = W < 960 || H < 520;',
    'var G = host && host.geometry(), W = G ? G.W : window.innerWidth, H = G ? G.H : window.innerHeight, root = top;\n      var phone = G ? G.phone : W < 960 || H < 520;\n      var T0 = G && G.top || 140, X0 = G && G.left || 438;'],
  [1, 'var cover = Math.max(W / pic.w, H / pic.h), sw = pic.w * cover, sh = pic.h * cover, ox = (W - sw) / 2, oy = (H - sh) / 2;',
    'var cover = Math.max(W / pic.w, H / pic.h), sw = G ? G.pic.w : pic.w * cover, sh = G ? G.pic.h : pic.h * cover, ox = G ? G.pic.x : (W - sw) / 2, oy = G ? G.pic.y : (H - sh) / 2;'],
  [2, 'H - 140 - 46', 'H - T0 - 46'],
  [1, 'cy = 140 + dh / 2;', 'cy = T0 + dh / 2;'],
  [1, 'y0: 138,', 'y0: T0 - 2,'],
  [1, 'W - 438 - 16', 'W - X0 - 16'],
  [1, '(438 + W - 16) / 2', '(X0 + W - 16) / 2'],
  [1, 'x0: 438,', 'x0: X0,'],
  [1, 'var quad = pic.quad.map(', 'var quad = G && G.quad ? G.quad : pic.quad.map('],
  [1, "document.documentElement.classList.toggle('zoomed'", "top.classList.toggle('zoomed'"],
  [1, 'pose = P;\n    }', 'pose = P; lastOut = out;\n    }'],
  [1, "device.ownerDocument.documentElement.classList.toggle('playing'", "top.classList.toggle('playing'"],
  [1, "document.documentElement.classList.remove('playing');", "top.classList.remove('playing');"],
  [1, 'var took = goLive();', "var took = goLive();\n      if (host) top.classList.add('touched');"],
  [1, "$('[data-replay]').addEventListener('click', replay);", "$('[data-replay]', box).addEventListener('click', replay);"],
  [1, 'var api = {\n      L: L,', 'var api = {\n      root: box, L: L,'],
  /* (a pointer moving before this scene has been laid out must not leave it a lean that is not a number) */
  [1, 'function lean(x, y) { ', 'function lean(x, y) { if (!isFinite(x + y)) return; '],
  [1, 'def.build(api);\n    layout();',
    'def.build(api);\n    if (host) return host.control({\n      api: api, L: L, layout: layout, place: place, film: film, liveSeg: liveSeg, replay: replay,\n      state: function () { return { pose: pose, out: lastOut }; }, setFrom: function (v) { from = v; }\n    });\n    layout();']
];

// The same for a scene file that reaches for the lab page itself: in the home page it lives in its own layer.
const SCENE_EDITS = {
  report: [
    [1, "var hero = document.querySelector('.hero'); hero.style.transform = '';", "var hero = api.root.querySelector('.hero'); hero.style.transform = '';"],
    [1, "document.querySelector('[data-replay]').addEventListener('click', reset, true);", "a.root.querySelector('[data-replay]').addEventListener('click', reset, true);"],
    /* the clip is asked for when the scene first shows, not with the page */
    [1, 'still(); loadClip();', 'still(); vid.load = loadClip;'],
    [1, 'function player(started, playing, at) {', 'function player(started, playing, at) {\n    if (vid.load) { var load = vid.load; vid.load = null; load(); }'],
    [1, 'preload="auto"', 'preload="metadata"'],
    /* the page's rule: nothing in the device takes the wheel or the finger until it has been pressed */
    [1, "if (mode === 'live') return;\n        a.device.click(); el.area.scrollTop", "return;\n        a.device.click(); el.area.scrollTop"],
    [1, 'if (lastY == null) return;', 'return;']
  ],
  attic: [
    [1, "heroEl = document.querySelector('[data-hero]');", "heroEl = a.root.querySelector('[data-hero]');"],
    [1, 'document.body.appendChild(cardBox);', 'api.root.appendChild(cardBox);'],
    /* (the page already carries these words as text, beside the film) */
    [1, "document.body.appendChild(api.h('<div class=\"sr-talk\">'", "void (api.h('<div class=\"sr-talk\">'"],
    [1, 'var cardLeft = 434,', 'var cardLeft = L.safe.x0 - 4,'],
    [1, 'var top = 138, bottom', 'var top = L.safe.y0, bottom'],
    /* the lit attic behind is the film's own picture (page.js), not a second one */
    [1, "lit = { wide: { img: load('attic-wide-lit') }, phone: { img: load('attic-phone-lit') } };", 'lit = { wide: {}, phone: {} };'],
    [1, 'function sceneLight(a) {', 'function sceneLight(a) {\n    if (api.light) return api.light(a);'],
    [1, "var LEAD = 0.06, LAG = 1.0;", "var LEAD = 0.06, LAG = 1.0;\n  window.__gwAtticLines = LINES.filter(function (l) { return l.who !== 'filed'; }).map(function (l) { return { start: l.at + LAG }; });"]
  ]
};

function edit(file, text, edits) {
  for (const [n, was, now] of edits) {
    const got = text.split(was).length - 1;
    if (got !== n) throw new Error(file + ' has changed: expected ' + n + ' of "' + was.split('\n')[0] + '", found ' + got + '. Update tools/build_scenes.js.');
    text = text.split(was).join(now);
  }
  return text;
}
function sceneJs(n) {
  let t = edit('scene-' + n + '.js', read('scene-' + n + '.js'), SCENE_EDITS[n] || []);
  if (WEBP[n]) {
    t = edit('scene-' + n + '.js', t, [[1, "i.src = 'assets/' + name + '.jpg';", "i.src = 'assets/' + name + '.webp';"]]);
    for (const a of WEBP[n]) t = t.split('assets/' + a + '.jpg').join('assets/' + a + '.webp');
  }
  return pictures(t);
}

function shell(text) {
  for (const [n, was, now] of EDITS) {
    const got = text.split(was).length - 1;
    if (got !== n) throw new Error('shell.js has changed: expected ' + n + ' of "' + was.split('\n')[0] + '", found ' + got + '. Update EDITS in tools/build_scenes.js.');
    text = text.split(was).join(now);
  }
  return text;
}

// Every selector goes under the layer's class; the classes the shell puts on <html> go on the layer itself. The lab's
// own header and page card are not used (the page's real ones are), so their rules are left out.
function scoped(css, at = '.lv') {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  if (/@/.test(css)) throw new Error('an at-rule in a scene stylesheet: teach tools/build_scenes.js about it');
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => {
    const list = sel.split(/,(?![^(]*\))/).map((s) => s.trim()).filter((s) => !/^(html|body)$/.test(s) && !/\.(bar|bar-r|logo|card|tag|kicker)(?![\w-])/.test(s)).map((s) => {
      if (/^html/.test(s)) return s.replace(/^html/, at);
      if (/^\.(phone|short|slim|playing|zoomed)(?![\w-])/.test(s)) return at + s;
      return at + ' ' + s;
    });
    return list.length ? list.join(',') + '{' + body + '}' : '';
  }).join('\n');
}

const esbuild = process.env.ESBUILD || path.join(require('os').homedir(), '.npm/_npx/beb367dfa21eb3f5/node_modules/.bin/esbuild');
const min = (text, loader) => cp.execFileSync(esbuild, ['--minify', '--loader=' + loader, '--log-level=warning'], { input: text, maxBuffer: 64 << 20 });
const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');
const pictures = (t) => t.replace(/(["'(])assets\//g, '$1/assets/scenes/');

const js = [read('edit.js'), shell(read('shell.js')), read('page.js')].concat(SCENES.map(sceneJs)).join('\n;\n');
const css = [scoped(read('shell.css'))].concat(SCENES.map((n) => scoped(pictures(read('scene-' + n + '.css')), '.lv:where(.s-' + n + ')'))).concat(read('page.css')).join('\n');

const names = {};
for (const [ext, text] of [['js', min(js, 'js')], ['css', min(css, 'css')]]) {
  names[ext] = 'scenes.min.' + crypto.createHash('sha256').update(text).digest('hex').slice(0, 8) + '.' + ext;
  for (const f of fs.readdirSync(OUT)) if (new RegExp('^scenes\\.min\\.[0-9a-f]+\\.' + ext + '$').test(f) && f !== names[ext]) fs.unlinkSync(path.join(OUT, f));
  fs.writeFileSync(path.join(OUT, names[ext]), text);
  console.log(names[ext] + '  ' + text.length + ' bytes');
}
// The pictures and videos the page asks for: every file the scenes name, except a scene's own backdrop (picture.src:
// the film's own frames are the page's backdrops). A named file that is not there stops the build.
const ship = new Set();
for (const n of SCENES) {
  const t = read('scene-' + n + '.js') + read('scene-' + n + '.css');
  const backdrops = new Set([...t.matchAll(/\bsrc:\s*['"]assets\/([\w.-]+)/g)].map((m) => m[1]));
  for (const m of t.matchAll(/assets\/([\w.-]+\.\w+)/g)) if (!backdrops.has(m[1]) && !(WEBP[n] || []).includes(m[1].replace(/\.jpg$/, ''))) ship.add(m[1]);
}
fs.mkdirSync(path.join(OUT, 'scenes'), { recursive: true });
for (const n of SCENES) for (const a of NAMED[n] || []) ship.add(a);
// (the lab's own backdrops for the report: the page shows the film's evening there)
for (const a of ['report-evening-wide.jpg', 'report-evening-phone.jpg']) ship.delete(a);
for (const f of ship) fs.copyFileSync(path.join(SRC, 'assets', f), path.join(OUT, 'scenes', f));
for (const n of SCENES) for (const a of WEBP[n] || []) {
  cp.execFileSync('cwebp', ['-quiet', '-q', '82', '-m', '6', path.join(SRC, 'assets', a + '.jpg'), '-o', path.join(OUT, 'scenes', a + '.webp')]);
  ship.add(a + '.webp');
}
for (const f of fs.readdirSync(path.join(OUT, 'scenes'))) if (!ship.has(f)) fs.unlinkSync(path.join(OUT, 'scenes', f));
console.log('scenes/: ' + [...ship].join(' '));

const point = (file) => {
  const p = path.join(ROOT, 'coming-soon', file), was = fs.readFileSync(p, 'utf8');
  const now = was.replace(/scenes\.min\.[0-9a-f]+\.(js|css)/g, (m, ext) => names[ext]);
  if (!/scenes\.min\./.test(now)) throw new Error(file + ' names no scenes.min file');
  if (now !== was) fs.writeFileSync(p, now);
};
point('index.html');
point('vercel.json');

// Builds the film's two voice packs from the recordings of its spoken lines.
// usage: node tools/voice_build.js <folder of the recordings> [--kbps=N]
//   the folder holds lines.final.json (one entry per line: words, role, voice, maker, sha256, speech, word_times,
//   listen, loudness_50hz, stand_in) and <line>.wav (24 kHz, one channel, 16 bit) for each line.
// Writes coming-soon/assets/voice/call.js and talk.js (each scene's lines end to end in ONE strip of sound, GAP s of
// silence before, between and after them, encoded as MP3 and carried as text inside a script file, because the
// page's security header lets the page run its own scripts but not fetch its own files), and tools/voice_manifest.json
// (what each line is and where it came from) and tools/voice_licences.md (the same, as a table for maintainers).
// It refuses: a line whose words are not letter for letter the words of that line on the page (read from index.html
// as the film reads them: each [data-who] of the scene's block, the text of its <q>), a line of the page that has no
// recording, a recording that has no line, and a recording whose checksum is not the one its entry names.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'coming-soon', 'assets', 'voice');
const SCENES = { call: 'data-call', talk: 'data-talk' };
const GAP = 0.25;
// the onset the player finds again in the decoded sound: the first 2 ms whose loudest sample passes this
const ONSET = 0.05;

const die = (m) => { console.error('voice_build: ' + m); process.exit(1); };
const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
if (!dir) die('usage: node tools/voice_build.js <folder of the recordings> [--kbps=N]');
// The voices chosen as the film's own: a line spoken in one of them is no stand-in, whatever its recording's entry
// says (Mia's voice was chosen as it is; her recordings were made while it was still a candidate).
const CHOSEN = ['Sulafat'];
// both scenes at 40 kbit/s: the lowest rate at which every line of the call keeps its loudness within 3 dB of its
// recording in each twentieth of its length (at 32 the hissing sounds of Mia's two lines lost up to 4.9 dB)
const KBPS = { call: 40, talk: 40 }, kbpsArg = args.find((a) => a.startsWith('--kbps='));
if (kbpsArg) for (const k in KBPS) KBPS[k] = +kbpsArg.slice(7);

// the page's words, as the film reads them
const html = fs.readFileSync(path.join(ROOT, 'coming-soon', 'index.html'), 'utf8');
const ent = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1));
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', times: '×' }[e.toLowerCase()] || m;
});
const pageLines = (attr) => {
  const at = html.search(new RegExp('<div[^>]*\\s' + attr + '[\\s>]'));
  if (at < 0) die('index.html has no [' + attr + ']');
  const end = html.indexOf('</div>', at);
  const block = html.slice(at, end), out = [];
  const re = /<p[^>]*data-who="([^"]*)"[^>]*>([\s\S]*?)<\/p>/g;
  let m;
  while ((m = re.exec(block))) {
    const q = m[2].match(/<q>([\s\S]*?)<\/q>/);
    out.push({ who: m[1], text: ent((q ? q[1] : m[2]).replace(/<[^>]*>/g, '')).trim() });
  }
  return out;
};

const J = JSON.parse(fs.readFileSync(path.join(dir, 'lines.final.json'), 'utf8'));
const wavs = fs.readdirSync(dir).filter((f) => /\.wav$/.test(f)).map((f) => f.slice(0, -4));
const want = [];
for (const sc of Object.keys(SCENES)) pageLines(SCENES[sc]).forEach((l, i) => want.push({ id: sc + i, scene: sc, i, page: l.text }));
for (const w of want) {
  if (!J[w.id]) die(w.id + ': the page says "' + w.page + '" and there is no recording of it');
  if (J[w.id].words !== w.page) die(w.id + ': the recording says "' + J[w.id].words + '", the page "' + w.page + '"');
  if (!wavs.includes(w.id)) die(w.id + ': no ' + w.id + '.wav');
}
for (const k of new Set(Object.keys(J).concat(wavs))) if (!want.find((w) => w.id === k)) die(k + ': a recording with no line on the page');

// a mono 16-bit WAV's samples, -1 to 1
const readWav = (f) => {
  const b = fs.readFileSync(f);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') die(f + ': not a WAV');
  let p = 12, fmt = null, data = null;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), n = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), rate: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') data = b.subarray(p + 8, p + 8 + n);
    p += 8 + n + (n & 1);
  }
  if (!fmt || !data || fmt.ch !== 1 || fmt.bits !== 16) die(f + ': wanted one channel of 16 bit');
  const s = new Float32Array(data.length >> 1);
  for (let i = 0; i < s.length; i++) s[i] = data.readInt16LE(i * 2) / 32768;
  return { rate: fmt.rate, s };
};
const writeWav = (f, s, rate) => {
  const b = Buffer.alloc(44 + s.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + s.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(s.length * 2, 40);
  for (let i = 0; i < s.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s[i] * 32768))), 44 + i * 2);
  fs.writeFileSync(f, b);
};
const onset = (s, rate) => {
  const w = Math.round(rate * 0.002);
  for (let i = 0; i + w <= s.length; i += w) { let m = 0; for (let j = i; j < i + w; j++) m = Math.max(m, Math.abs(s[j])); if (m >= ONSET) return i / rate; }
  return null;
};
const r3 = (v) => Math.round(v * 1000) / 1000;
// the maker as the files name it: the model and its service, never the cloud project it ran in (these files are
// kept with the code, and a project's name says more than a maintainer needs)
const maker = (m) => String(m || '').replace(/\((Vertex AI), [^)]*\)/, "($1, the company's own cloud project)");

fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'voice-build-'));
const manifest = { built_with: 'tools/voice_build.js', gap_s: GAP, kbps: KBPS, lines: {} };
const sizes = {};
for (const sc of Object.keys(SCENES)) {
  const lines = want.filter((w) => w.scene === sc);
  let rate = null, parts = [], t = GAP;
  const pack = { scene: sc, rate: 0, first: 0, lines: {} };
  for (const w of lines) {
    const L = J[w.id], file = path.join(dir, w.id + '.wav');
    const sum = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    if (L.sha256 && L.sha256 !== sum) die(w.id + ': its checksum is not the one lines.final.json names');
    const wv = readWav(file);
    if (rate == null) rate = wv.rate; else if (rate !== wv.rate) die(w.id + ': another sample rate');
    if (L.word_times.length !== w.page.split(/\s+/).filter(Boolean).length) die(w.id + ': ' + L.word_times.length + ' word times for its words');
    const len = wv.s.length / rate, end = L.speech[L.speech.length - 1][1];
    // the loudness fifty times a second, in ten steps (a bar needs no more), as one digit each
    const loud = L.loudness_50hz.map((v) => String(Math.max(0, Math.min(9, Math.round(v * 9))))).join('');
    pack.lines[w.id] = {
      i: w.i, who: L.role, at: r3(t), len: r3(len), end: r3(end),
      words: L.word_times.map((x) => [r3(x.s), r3(x.e)]), speech: L.speech.map((x) => [r3(x[0]), r3(x[1])]),
      loud, listen: !!L.listen
    };
    manifest.lines[w.id] = { words: L.words, role: L.role, voice: L.voice, maker: maker(L.maker), take: L.take, made: L.made, sha256: sum, stand_in: !!L.stand_in && !CHOSEN.includes(L.voice), listen: !!L.listen };
    parts.push({ at: t, s: wv.s });
    t += len + GAP;
  }
  const strip = new Float32Array(Math.round(t * rate));
  for (const p of parts) strip.set(p.s, Math.round(p.at * rate));
  const wav = path.join(tmp, sc + '.wav'), mp3 = path.join(tmp, sc + '.mp3'), back = path.join(tmp, sc + '.back.wav');
  writeWav(wav, strip, rate);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', String(rate), '-c:a', 'libmp3lame', '-b:a', KBPS[sc] + 'k', mp3], { stdio: ['ignore', 'inherit', 'inherit'] });
  // where the first sound stands in the strip as a faithful decoder gives it back (ffmpeg takes the encoder's own
  // delay off by the file's header); the player finds it again in what its browser decodes and shifts by the difference
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp3, '-ac', '1', '-ar', String(rate), '-c:a', 'pcm_s16le', back], { stdio: ['ignore', 'inherit', 'inherit'] });
  const dec = readWav(back);
  pack.rate = rate;
  pack.first = r3(onset(dec.s, rate));
  pack.firstSource = r3(onset(strip, rate));
  pack.seconds = r3(t);
  const b64 = fs.readFileSync(mp3).toString('base64');
  const js = '/* The film\'s voices for one scene, made by tools/voice_build.js from the recordings: do not edit by hand. */\n' +
    '(window.__inspyxVoice = window.__inspyxVoice || {})[' + JSON.stringify(sc) + '] = ' + JSON.stringify(Object.assign(pack, { mp3: b64 })) + ';\n';
  fs.writeFileSync(path.join(OUT, sc + '.js'), js);
  sizes[sc] = { mp3: fs.statSync(mp3).size, js: Buffer.byteLength(js), gzip: require('zlib').gzipSync(js, { level: 9 }).length, brotli: require('zlib').brotliCompressSync(js).length };
}
fs.writeFileSync(path.join(ROOT, 'tools', 'voice_manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
// where each recording came from, for maintainers: beside the code, never in the served folder
const row = (id) => { const m = manifest.lines[id]; return '| ' + [id, m.role, m.voice, m.maker, m.take, m.made, m.stand_in ? 'yes' : 'no'].join(' | ') + ' |'; };
fs.writeFileSync(path.join(ROOT, 'tools', 'voice_licences.md'), [
  '# The film\'s recorded voices: where each recording came from', '',
  'For maintainers; nothing here is shown on the page or served with it. Written by `tools/voice_build.js` from',
  '`tools/voice_manifest.json` when it builds the packs (`coming-soon/assets/voice/call.js`, `talk.js`) from the recordings.', '',
  'Every line was made with a text-to-speech model run in the company\'s own cloud project, from the page\'s own',
  'words, letter for letter; no person\'s voice was recorded. "Stand-in" marks a voice kept only until the chosen',
  'one is made: the release guard (`node tools/check_voice.js voiceRelease`) fails while any line is one.', '',
  '| Line | Speaker | Voice | Made with | Take | Made (UTC) | Stand-in |', '|---|---|---|---|---|---|---|'
].concat(Object.keys(manifest.lines).map(row), ['',
  'Each recording\'s SHA-256 checksum is in the manifest (`sha256`); the packs were built from exactly those',
  'files. When a recording changes, rebuild the packs: this table follows.', '']).join('\n'));
fs.rmSync(tmp, { recursive: true, force: true });
const stand = Object.keys(manifest.lines).filter((k) => manifest.lines[k].stand_in);
console.log(JSON.stringify({ sizes, stand_in: stand }));

// Self-check for the answer pages (SEO/AEO): they are the builder's output, byte for byte, and the builder lets
// through only internal links of the exact form <a href="/path">text</a>.
// usage: node tools/check_answer_pages.js     (needs python3; no server and no browser)
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const py = (args, cwd) => spawnSync('python3', ['-I', path.join(__dirname, 'build_answer_pages.py'), ...args], { cwd, encoding: 'utf8' });

const t = py(['--selftest'], root);
ok('the builder lets through only <a href="/path">text</a> and escapes every other tag, quote and link form', t.status === 0 && /selftest ok/.test(t.stdout), (t.stdout + t.stderr).trim().split('\n').pop());

// Build into a scratch copy and compare with the files in coming-soon/ (a page edited by hand, or a data change not built, fails).
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'answers-'));
fs.mkdirSync(path.join(tmp, 'coming-soon'));
fs.copyFileSync(path.join(root, 'coming-soon', 'switch.html'), path.join(tmp, 'coming-soon', 'switch.html'));
const b = py([tmp], root);
const slugs = (b.stdout.match(/^wrote (\S+)/gm) || []).map((l) => l.slice(6));
ok('the builder wrote the four answer pages', b.status === 0 && slugs.length === 4, slugs.join(' '));
const same = slugs.filter((s) => fs.readFileSync(path.join(tmp, 'coming-soon', s + '.html'), 'utf8') === fs.readFileSync(path.join(root, 'coming-soon', s + '.html'), 'utf8'));
ok('every answer page in coming-soon/ is exactly what the builder makes', same.length === slugs.length && slugs.length > 0, slugs.filter((s) => !same.includes(s)).join(' '));
const sitemap = fs.readFileSync(path.join(root, 'coming-soon', 'sitemap.xml'), 'utf8');
ok('the sitemap lists every answer page', slugs.every((s) => sitemap.includes('<loc>https://gablewalk.com/' + s + '</loc>')));
const ldjson = slugs.map((s) => { const h = fs.readFileSync(path.join(root, 'coming-soon', s + '.html'), 'utf8'); return JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); });
ok('each page\'s FAQPage markup is plain text (no tag in any answer)', ldjson.every((j) => j.mainEntity.every((q) => !/[<>]/.test(q.acceptedAnswer.text))));
console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
process.exit(failed ? 1 : 0);

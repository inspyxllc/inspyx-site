// Self-check for the free comment library (/home-inspection-comment-library): the page is the builder's output byte for
// byte, every comment in tools/comment_library.json is on it verbatim and in order, the page's own words are exact, and
// nothing else is visible beyond the shared header and footer, the system and item headings, the counts, the "Jump to"
// label and the rating labels.
// usage: node tools/check_comment_library.js     (needs python3; no server and no browser)
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
let failed = 0;
const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')); };
const unescape = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|#39);/gi, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e.toLowerCase()] || (e[1] === 'x' ? String.fromCodePoint(parseInt(e.slice(2), 16)) : String.fromCodePoint(parseInt(e.slice(1), 10))));

const SLUG = 'home-inspection-comment-library';
const SYSTEMS = ['Exterior & Grounds', 'Roof & Gutters', 'Foundation & Structure', 'Heating System', 'Air Conditioning', 'Plumbing & Water Heater', 'Electrical System', 'Fireplace & Chimney', 'Attic & Ventilation', 'Interior', 'Kitchen Appliances', 'Garage & Carport'];
const RATE = { safety: 'Safety Hazard', recommendation: 'Recommendation', maintenance: 'Maintenance', information: 'Information', limitation: 'Limitation' };
const TITLE = 'Home Inspection Comments: 446 Free Examples | Gablewalk';
const DESC = '446 free home inspection report comments, grouped by house system and rated from safety hazards to limitations. Copy any line into your own reports.';
const H1 = 'Home inspection report comments, free to use';
const INTRO = '446 report comments, grouped by house system. Copy any line into your own reports and change it to fit what you actually find. Each one carries a rating: Safety Hazard, Recommendation, Maintenance, Information, or Limitation (something that could not be inspected).';
const NOTE = "These are example comments from one inspector's report template. They are not advice for your home. Each inspector uses their own judgment, and state rules decide what goes in a report.";
const CLOSE = ['Want comments like these to land in your report while you walk the house? ', 'See how that works', '.',
  'Use this library inside Gablewalk',
  'Spex files findings like these as you talk through the house, so the report is mostly written by the time you leave. Pricing is spelled out in full: the first 10 founding inspectors pay $54.95/mo (30 days free), the next 100 inspectors pay $64.95/mo, and everyone after that pays $74.95/mo. Mia, the AI receptionist, is $24.95/mo. Faster reports, or three months free.',
  'Start your plan'];
// The markup's blocks, and every @type in it, in the page's order.
const BLOCKS = ['Organization', 'WebSite', 'WebPage'];
const TYPES = ['Organization', 'PostalAddress', 'Person', 'WebSite', 'WebPage', 'Person'];

const data = JSON.parse(fs.readFileSync(path.join(root, 'tools', 'comment_library.json'), 'utf8'));
ok('the data holds 446 comments', data.length === 446, String(data.length));
ok('the pool comment points to the exterior and grounds comments, not to "Lot & Drainage"', data.some((x) => x.comment.endsWith('covered under the exterior and grounds comments.')) && !data.some((x) => /Lot & Drainage/.test(x.comment)));
ok('every comment has one of the five ratings and one of the twelve systems', data.every((x) => RATE[x.rating] && SYSTEMS.includes(x.system)));

// The page is exactly what the builder makes from the data.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'library-'));
fs.mkdirSync(path.join(tmp, 'coming-soon')); fs.mkdirSync(path.join(tmp, 'tools'));
fs.copyFileSync(path.join(root, 'coming-soon', 'switch.html'), path.join(tmp, 'coming-soon', 'switch.html'));
fs.copyFileSync(path.join(root, 'tools', 'comment_library.json'), path.join(tmp, 'tools', 'comment_library.json'));
const b = spawnSync('python3', ['-I', path.join(__dirname, 'build_comment_library.py'), tmp], { cwd: root, encoding: 'utf8' });
const file = path.join(root, 'coming-soon', SLUG + '.html');
const html = fs.readFileSync(file, 'utf8');
ok('the page in coming-soon/ is exactly what the builder makes', b.status === 0 && fs.readFileSync(path.join(tmp, 'coming-soon', SLUG + '.html'), 'utf8') === html, (b.stderr || '').trim().split('\n').pop());

// The head.
const one = (re) => { const m = html.match(re); return m ? unescape(m[1]) : null; };
ok('the title is exact', one(/<title>([^<]*)<\/title>/) === TITLE);
ok('the description is exact', one(/<meta name="description" content="([^"]*)">/) === DESC && one(/<meta property="og:description" content="([^"]*)">/) === DESC);
ok('the canonical and og:url are the page\'s address', one(/<link rel="canonical" href="([^"]*)">/) === 'https://gablewalk.com/' + SLUG && one(/<meta property="og:url" content="([^"]*)">/) === 'https://gablewalk.com/' + SLUG);
const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script\s*>/i)[1]);
const graph = ld['@graph'] || [];
const page = graph.find((n) => n['@type'] === 'WebPage') || {};
const types = [...JSON.stringify(ld).matchAll(/"@type":"([^"]+)"/g)].map((m) => m[1]);
ok('the markup is one graph of Organization, WebSite and WebPage, the WebPage with name, description, url and author, and no FAQPage', JSON.stringify(graph.map((n) => n['@type'])) === JSON.stringify(BLOCKS) && JSON.stringify(types) === JSON.stringify(TYPES) && page.name === TITLE && page.description === DESC && page.url === 'https://gablewalk.com/' + SLUG && JSON.stringify(page.author) === JSON.stringify({ '@type': 'Person', name: 'Moises Avila' }) && (html.match(/application\/ld\+json/g) || []).length === 1);
ok('the only scripts are the visit counter and the markup', JSON.stringify([...html.matchAll(/<script\b([^>]*)>/gi)].map((m) => m[1].trim())) === JSON.stringify(['src="/_vercel/insights/script.js" defer', 'type="application/ld+json"']));
ok('the page carries no id, source or kind of a comment', !/\be-\d{3}\b|walkthrough-v|source_ref/.test(html));

// The visible words of <main>, in order, as text nodes.
const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
const tokens = main.replace(/<[^>]+>/g, '\u0001').split('\u0001').map(unescape).filter((s) => s.trim() !== '');
const want = [H1, INTRO, NOTE, 'Jump to', ...SYSTEMS];
const byS = new Map(SYSTEMS.map((s) => [s, new Map()]));
for (const x of data) { const m = byS.get(x.system); if (!m.has(x.item)) m.set(x.item, []); m.get(x.item).push(x); }
const order = [];
for (const s of SYSTEMS) {
  want.push(s + ' (' + data.filter((x) => x.system === s).length + ')');
  for (const [item, cs] of byS.get(s)) { want.push(item); for (const c of cs) { want.push(RATE[c.rating]); want.push(' ' + c.comment); order.push(c.comment); } }
}
want.push(...CLOSE);
const at = tokens.findIndex((v, i) => v !== want[i]);
ok('the visible words are the page\'s own words, the headings, the counts and the rating labels, and nothing else', tokens.length === want.length && at < 0, at < 0 ? tokens.length + ' text pieces' : 'piece ' + at + ': "' + String(tokens[at]).slice(0, 80) + '" vs "' + String(want[at]).slice(0, 80) + '"');

// Counts, order, and links.
const lis = [...main.matchAll(/<li>(?:<img class="seen" [^>]*>)?<span class="rate rate-(\w+)">([^<]*)<\/span> ([\s\S]*?)<\/li>/g)];
ok('exactly 446 comments appear', lis.length === 446, String(lis.length));
ok('every comment appears verbatim (unescaped) and in order, with its rating label', lis.length === 446 && lis.every((m, i) => unescape(m[3]) === order[i]) && lis.every((m) => Object.values(RATE).includes(m[2])));
const h2 = [...main.matchAll(/<h2 id="([^"]+)">([^<]*)<\/h2>/g)].map((m) => [m[1], unescape(m[2])]);
// The pictures: each a file of ours, sized, described, loaded late, and none of them twice.
const pics = [...main.matchAll(/<img ([^>]*)>/g)].map((m) => m[1]);
const seenAt = pics.map((a) => (a.match(/^class="seen" src="\/assets\/seen\/([a-z-]+\.webp)" width="720" height="480" alt="[^"]{20,}" loading="lazy"$/) || [])[1]);
ok('the eight pictures are there, each described, sized and in coming-soon/assets/seen/', pics.length === 8 && new Set(seenAt).size === 8 && seenAt.every((f) => f && fs.existsSync(path.join(root, 'coming-soon', 'assets', 'seen', f))), String(pics.length));
const jump = [...main.matchAll(/<li><a href="#([^"]+)">([^<]*)<\/a><\/li>/g)].map((m) => [m[1], unescape(m[2])]);
ok('the Jump to list links each system\'s heading by its name, in order', h2.length === 12 && jump.length === 12 && h2.every((h, i) => jump[i][0] === h[0] && h[1].startsWith(jump[i][1] + ' (') && jump[i][1] === SYSTEMS[i]) && new Set(h2.map((h) => h[0])).size === 12);
const links = [...main.matchAll(/<a href="([^"]*)"/g)].map((m) => m[1]).filter((h) => !h.startsWith('#'));
ok('the only link besides the jump list is the closing one', JSON.stringify(links) === JSON.stringify(['/home-inspection-report-writing-software']));
console.log(failed ? '\n' + failed + ' CHECK(S) FAILED' : '\nall checks passed');
process.exit(failed ? 1 : 0);

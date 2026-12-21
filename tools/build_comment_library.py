# usage: python3 tools/build_comment_library.py .   (from the repo root; rewrites coming-soon/home-inspection-comment-library.html)
# Builds the free home inspection comment library from tools/comment_library.json (system, item, rating, comment, in the
# order of the source list). The page's own words are the constants below, approved by Moises before publishing.
import json, html, sys
ROOT = sys.argv[1]
SLUG = 'home-inspection-comment-library'
TITLE = 'Home Inspection Report Comments: 446 Free Examples — Gablewalk'
DESC = '446 free home inspection report comments, grouped by house system and rated from safety hazards to limitations. Copy any line into your own reports.'
H1 = 'Home inspection report comments, free to use'
INTRO = '446 report comments, grouped by house system. Copy any line into your own reports and change it to fit what you actually find. Each one carries a rating: Safety Hazard, Recommendation, Maintenance, Information, or Limitation (something that could not be inspected).'
NOTE = "These are example comments from one inspector's report template. They are not advice for your home. Each inspector uses their own judgment, and state rules decide what goes in a report."
JUMP = 'Jump to'
CLOSE_TEXT = 'Want comments like these to land in your report while you walk the house? '
CLOSE_LINK = ('/home-inspection-report-writing-software', 'See how that works')
SYSTEMS = ['Exterior & Grounds', 'Roof & Gutters', 'Foundation & Structure', 'Heating System', 'Air Conditioning', 'Plumbing & Water Heater',
           'Electrical System', 'Fireplace & Chimney', 'Attic & Ventilation', 'Interior', 'Kitchen Appliances', 'Garage & Carport']
RATINGS = {'safety': 'Safety Hazard', 'recommendation': 'Recommendation', 'maintenance': 'Maintenance', 'information': 'Information', 'limitation': 'Limitation'}
def slug(s): return s.lower().replace(' & ', '-and-').replace(' ', '-')
def grouped(data):   # [(system, [(item, [(rating label, comment)])])], items and comments in file order
    out = []
    for s in SYSTEMS:
        items = {}
        for x in data:
            if x['system'] == s: items.setdefault(x['item'], []).append((RATINGS[x['rating']], x['comment']))
        out.append((s, list(items.items())))
    return out
if __name__ == '__main__':
    data = json.load(open(ROOT + '/tools/comment_library.json'))
    assert len(data) == 446 and all(x['system'] in SYSTEMS for x in data), 'unexpected data'
    LOGO = open(ROOT + '/coming-soon/switch.html').read()
    header = LOGO[LOGO.index('<header class="bar">'):LOGO.index('</header>') + len('</header>')]
    footer = LOGO[LOGO.index('<footer'):LOGO.index('</footer>') + len('</footer>')]
    e = lambda s: html.escape(s, quote=True)
    t = lambda s: html.escape(s, quote=False)
    url = 'https://gablewalk.com/' + SLUG
    ld = {'@context': 'https://schema.org', '@type': 'WebPage', 'name': TITLE, 'description': DESC, 'url': url}
    G = grouped(data)
    jump = '\n'.join('<li><a href="#%s">%s</a></li>' % (slug(s), t(s)) for s, _ in G)
    secs = []
    for s, items in G:
        n = sum(len(c) for _, c in items)
        parts = ['<h2 id="%s">%s (%d)</h2>' % (slug(s), t(s), n)]
        for item, cs in items:
            parts.append('<h3>%s</h3>' % t(item))
            parts.append('<ul>\n' + '\n'.join('<li><span class="rate rate-%s">%s</span> %s</li>' % (r.split()[0].lower(), r, t(c)) for r, c in cs) + '\n</ul>')
        secs.append('\n'.join(parts))
    page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{t(TITLE)}</title>
<meta name="description" content="{e(DESC)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Gablewalk">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(TITLE)}">
<meta property="og:description" content="{e(DESC)}">
<meta property="og:image" content="https://gablewalk.com/assets/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/page.css">
<link rel="stylesheet" href="/assets/footer.css">
<script src="/_vercel/insights/script.js" defer></script>
<script type="application/ld+json">
{json.dumps(ld, ensure_ascii=False, indent=2)}
</script>
</head>
<body>
{header}

<main class="doc">
<section class="title">
<h1>{t(H1)}</h1>
<p class="answer">{t(INTRO)}</p>
</section>

<article>
<p class="note" role="note">{t(NOTE)}</p>
<nav class="jump" aria-label="{e(JUMP)}">
<p class="jump-label">{t(JUMP)}</p>
<ul>
{jump}
</ul>
</nav>

{chr(10).join(chr(10) + x for x in secs).lstrip(chr(10))}

<p class="close">{t(CLOSE_TEXT)}<a href="{e(CLOSE_LINK[0])}">{t(CLOSE_LINK[1])}</a>.</p>
</article>
</main>

{footer}
</body>
</html>
'''
    open(f"{ROOT}/coming-soon/{SLUG}.html", 'w').write(page)
    print('wrote', SLUG, len(page), 'bytes')

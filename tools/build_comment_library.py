# usage: python3 tools/build_comment_library.py .   (from the repo root; rewrites coming-soon/home-inspection-comment-library.html)
# Builds the free home inspection comment library from tools/comment_library.json (system, item, rating, comment, in the
# order of the source list). The page's own words are the constants below, approved by Moises before publishing.
import json, html, sys
ROOT = sys.argv[1]
SLUG = 'home-inspection-comment-library'
TITLE = 'Home Inspection Comments: 446 Free Examples | Gablewalk'
DESC = '446 free home inspection report comments, grouped by house system and rated from safety hazards to limitations. Copy any line into your own reports.'
H1 = 'Home inspection report comments, free to use'
INTRO = '446 report comments, grouped by house system. Copy any line into your own reports and change it to fit what you actually find. Each one carries a rating: Safety Hazard, Recommendation, Maintenance, Information, or Limitation (something that could not be inspected).'
NOTE = "These are example comments from one inspector's report template. They are not advice for your home. Each inspector uses their own judgment, and state rules decide what goes in a report."
JUMP = 'Jump to'
CLOSE_TEXT = 'Want comments like these to land in your report while you walk the house? '
CLOSE_LINK = ('/home-inspection-report-writing-software', 'See how that works')
# Added to the live page by hand on 2026-12-21 (#319, #320), copied here so a rerun keeps them.
IMAGE_TAGS = '<meta property="og:image" content="https://gablewalk.com/assets/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="An office In/Out board: Mia, the Booker and the Report Writer are in, and you are out. Beside it: Run a fully staffed inspection business without hiring anyone.">\n<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="Home Inspection Comments: 446 Free Examples | Gablewalk"><meta name="twitter:description" content="446 free home inspection report comments, grouped by house system and rated from safety hazards to limitations. Copy any line into your own reports."><meta name="twitter:image" content="https://gablewalk.com/assets/share.jpg">\n'
LD = '<script type="application/ld+json">{"@context": "https://schema.org", "@graph": [{"@type": "Organization", "@id": "https://gablewalk.com/#org", "name": "Gablewalk", "alternateName": "Inspyx", "legalName": "INSPYX LLC", "url": "https://gablewalk.com/", "logo": "https://gablewalk.com/assets/apple-touch-icon.png", "email": "support@gablewalk.com", "telephone": "+1-888-772-2919", "address": {"@type": "PostalAddress", "addressLocality": "Miami Gardens", "addressRegion": "FL", "postalCode": "33015", "addressCountry": "US"}, "founder": {"@type": "Person", "name": "Moises Avila", "jobTitle": "Founder"}, "sameAs": ["https://apps.apple.com/app/id6834978525", "https://www.instagram.com/gablewalk/", "https://www.youtube.com/@gablewalk", "https://www.facebook.com/profile.php?id=61596652405827", "https://www.linkedin.com/company/gablewalk/", "https://x.com/gablewalkapp", "https://www.threads.com/@gablewalk", "https://www.crunchbase.com/organization/gablewalk", "https://www.g2.com/products/gablewalk/reviews", "https://www.capterra.com/p/10318843/Gablewalk/"]}, {"@type": "WebSite", "@id": "https://gablewalk.com/#site", "url": "https://gablewalk.com/", "name": "Gablewalk", "publisher": {"@id": "https://gablewalk.com/#org"}}, {"@type": "WebPage", "@id": "https://gablewalk.com/home-inspection-comment-library#webpage", "url": "https://gablewalk.com/home-inspection-comment-library", "name": "Home Inspection Comments: 446 Free Examples | Gablewalk", "description": "446 free home inspection report comments, grouped by house system and rated from safety hazards to limitations. Copy any line into your own reports.", "isPartOf": {"@id": "https://gablewalk.com/#site"}, "publisher": {"@id": "https://gablewalk.com/#org"}, "author": {"@type": "Person", "name": "Moises Avila"}, "dateModified": "2026-12-21"}]}</script>\n'
AFTER = '<h2>Use this library inside Gablewalk</h2>\n<p>Spex files findings like these as you talk through the house, so the report is mostly written by the time you leave. Pricing is spelled out in full: the first 10 founding inspectors pay $54.95/mo (30 days free), the next 100 inspectors pay $64.95/mo, and everyone after that pays $74.95/mo. Mia, the AI receptionist, is $24.95/mo. Faster reports, or three months free.</p>\n<p><a class="btn" href="/pricing">Start your plan</a></p>\n'
SYSTEMS = ['Exterior & Grounds', 'Roof & Gutters', 'Foundation & Structure', 'Heating System', 'Air Conditioning', 'Plumbing & Water Heater',
           'Electrical System', 'Fireplace & Chimney', 'Attic & Ventilation', 'Interior', 'Kitchen Appliances', 'Garage & Carport']
RATINGS = {'safety': 'Safety Hazard', 'recommendation': 'Recommendation', 'maintenance': 'Maintenance', 'information': 'Information', 'limitation': 'Limitation'}
# A picture over the comments an inspector needs most often (2026-12-25), so the fault is known by sight: how the comment
# begins -> its file in coming-soon/assets/seen/ and what it shows, for a screen reader. Drawn for Gablewalk (no photographer to credit).
SEEN = {
    'The entry steps are not all the same height': ('steps-uneven', 'Entry steps seen from the side; the second one is much taller than the others.'),
    'The shingles show heavy granule loss and curling': ('shingles-curling', 'A roof slope with curling shingles, dark bare patches, and loose granules in the gutter.'),
    'A duct is disconnected or crushed': ('duct-off-boot', 'An attic: the round duct has come off its boot, and air blows out between them.'),
    'The relief valve\'s discharge pipe ends where': ('relief-pipe-short', 'A water heater: the copper pipe from its relief valve stops well above the floor, and drops fall from it.'),
    'The kitchen sink drains slowly': ('sink-slow', 'A kitchen sink still full of cloudy water.'),
    'A GFCI device did not trip when tested': ('gfci-outlet', 'A GFCI outlet with its Test and Reset buttons on a tiled kitchen wall.'),
    'A ceiling stain was damp at the inspection': ('ceiling-stain', 'A brown stain on a ceiling, with drops of water on it.'),
    'The dishwasher leaked at the door or base': ('dishwasher-leak', 'A dishwasher with water under its door and a puddle on the floor.'),
}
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
    header = LOGO[LOGO.index('<header class="gw-head">'):LOGO.index('</header>') + len('</header>')]
    footer = LOGO[LOGO.index('<footer'):LOGO.index('</footer>') + len('</footer>')]
    e = lambda s: html.escape(s, quote=True)
    t = lambda s: html.escape(s, quote=False)
    url = 'https://gablewalk.com/' + SLUG
    G = grouped(data)
    jump = '\n'.join('<li><a href="#%s">%s</a></li>' % (slug(s), t(s)) for s, _ in G)
    left = dict(SEEN)
    def li(r, c):
        k = next((k for k in left if c.startswith(k)), None)
        pic = '<img class="seen" src="/assets/seen/%s.webp" width="720" height="480" alt="%s" loading="lazy">' % (left[k][0], e(left[k][1])) if k else ''
        if k: del left[k]
        return '<li>%s<span class="rate rate-%s">%s</span> %s</li>' % (pic, r.split()[0].lower(), r, t(c))
    secs = []
    for s, items in G:
        n = sum(len(c) for _, c in items)
        parts = ['<h2 id="%s">%s (%d)</h2>' % (slug(s), t(s), n)]
        for item, cs in items:
            parts.append('<h3>%s</h3>' % t(item))
            parts.append('<ul>\n' + '\n'.join(li(r, c) for r, c in cs) + '\n</ul>')
        secs.append('\n'.join(parts))
    assert not left, 'no comment begins so: %s' % list(left)
    page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="apple-itunes-app" content="app-id=6834978525">
<title>{t(TITLE)}</title>
<meta name="description" content="{e(DESC)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Gablewalk">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(TITLE)}">
<meta property="og:description" content="{e(DESC)}">
{IMAGE_TAGS}<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/page.css">
<link rel="stylesheet" href="/assets/marketing.css">
<link rel="stylesheet" href="/assets/footer.css">
<script src="/_vercel/insights/script.js" defer></script>
{LD}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
{header}

<main id="main" class="doc">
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
{AFTER}</article>
</main>

{footer}
</body>
</html>
'''
    open(f"{ROOT}/coming-soon/{SLUG}.html", 'w').write(page)
    print('wrote', SLUG, len(page), 'bytes')

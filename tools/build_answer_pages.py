# usage: python3 tools/build_answer_pages.py .   (from the repo root; rewrites coming-soon/<slug>.html for both pages)
# Builds coming-soon/<slug>.html for the SEO/AEO answer pages from one data block, so the visible words and the
# FAQPage markup are always the same words. Words approved by Moises 2026-12-11: "Yes, publish both"; the shorter
# descriptions and the author line, the same evening: "Yes, publish all of it and turn on visit counting".
import json, html, re, sys
ROOT = sys.argv[1]
APP = 'https://apps.apple.com/app/id6834978525'
# Who wrote the page, shown under its answer and given in its markup (Google's guide on AI search puts first-hand
# expertise first). Update the date, here and in DATE, when a page's words change.
BYLINE = 'Written by Moises Avila, licensed Florida home inspector and founder of Inspyx. Updated December 11, 2026.'
DATE = '2026-12-11'
LOGO = open(ROOT + '/coming-soon/switch.html').read()
header = LOGO[LOGO.index('<header class="bar">'):LOGO.index('</header>') + len('</header>')]
footer = LOGO[LOGO.index('<footer>'):LOGO.index('</footer>') + len('</footer>')]

PAGES = [
 dict(slug='voice-inspection-reports',
  title='Writing a home inspection report by voice — Inspyx',
  desc='Yes. With Inspyx, you say what you see during the inspection, and Spex takes the photo, files the finding in the right room and writes it into your report.',
  q='Can you write a home inspection report by voice?',
  a='Yes. With Inspyx, an iPhone app for home inspectors, you say what you see as you walk the house, and its voice companion, Spex, takes the photo, marks it and files the finding in the right room. Every finding goes straight into the report, so there is far less left to write when you get home.',
  sections=[
   ('how-it-works', 'How does it work during the inspection?', ['You don’t type your way through the house. You say what you see, and Spex takes the photo, marks it and files the finding in the right room while you keep moving. Spex turns what you say into clear report wording, so by the time you leave, the report is mostly written.']),
   ('what-you-say', 'What do you say to Spex?', ['You talk to Spex the way you’d talk to a helper. For example:',
       ['You: “Spex, open the camera.” Spex: “Camera open.”', 'You: “Spex, put the flash on, put the light on, and zoom in 4×.” Spex: “Flash on, light on, 4×.”', 'You: “Take it.” Spex: “Got it.”'],
       'The photo is filed under Attic, taken at 4×.']),
   ('whole-report', 'Does Spex write the whole report?', ['Spex turns what you say into clear report wording, and files each finding as you go. You read it and edit it, and you make every call.']),
   ('your-client', 'What does your client get?', ['Your client opens the report as a web page, with the PDF one tap away. A dripping leak plays as video, a flickering light in slow motion.']),
   ('how-much-faster', 'How much faster are reports?', ['We don’t promise a set number of minutes. Our promise is: faster reports, or three months free. We measure how long your reports take today, then time them again once you start. If they don’t take less time, you choose: three months free, or walk away. It covers inspection businesses Inspyx sets up.']),
   ('cost', 'What does it cost?', ['The first 10 founding inspectors pay $54.95 a month, with 30 days free. The next 100 pay $64.95 a month, and everyone after pays $74.95 a month. Extra inspector seats cost your company’s rate, and office staff are free.']),
  ],
  buttons=[('btn', '/pricing', 'Start your plan'), ('btn quiet', APP, 'Download on the App Store')],
  close='Questions? Write to <a href="mailto:support@inspyx.com">support@inspyx.com</a> or call <a href="tel:+18887722919">(888) 772-2919</a>.'),
 dict(slug='ai-receptionist-for-home-inspectors',
  title='AI phone receptionist for home inspectors — Inspyx',
  desc='Yes. Mia, the AI receptionist from Inspyx, answers your calls in your business’s name and books inspections on your calendar, for $24.95 a month.',
  q='Is there an AI receptionist for home inspectors?',
  a='Yes. Mia, the AI phone receptionist from Inspyx, picks up every call in your business’s name, answers pricing and availability questions, takes messages and books jobs on your calendar while you inspect. She costs $24.95 a month with 100 minutes included, and you can get her with an Inspyx plan or on her own.',
  sections=[
   ('why', 'Why would a home inspector need one?', ['Your phone rings while you’re on a roof or in a crawlspace. Mia answers it, so the call doesn’t go to voicemail, and the job lands on your calendar without you stopping work.']),
   ('a-call', 'What does a call with Mia sound like?', [
       ['The caller: “How much for a 2,000-square-foot house?” Mia: “A house that size is $425.”', 'The caller: “Can you come tomorrow morning?” Mia: “Yes. You’re booked for 9:00 AM.”'],
       'The job is on your calendar: tomorrow at 9:00 AM. (The house and price are an example.)']),
   ('setup', 'How do you set Mia up?', ['When you start Mia, you get a dedicated Mia phone number. You can ask for a local US area code. We email you as soon as your line is ready. Then forward your business calls to that number, or manage Mia in the Inspyx app.']),
   ('cost', 'What does Mia cost?', ['$24.95 a month, with 100 minutes included every month, then $0.15 a minute. She’s paid from day one, and you can cancel any time, separately from your Inspyx plan.']),
   ('without-the-app', 'Do you need the Inspyx app to use Mia?', ['No. You can get Mia on her own, or add her to an Inspyx plan.']),
   ('email', 'What about requests that come in by email?', ['Spex Business, coming soon, reads requests that arrive by email or through your website form, books the job on your calendar and writes back with a time and your price.']),
  ],
  buttons=[('btn', '/pricing#mia', 'Get Mia ($24.95/mo)'), ('btn quiet', '/pricing#mia', 'Start plan + Mia')],
  close='Want to hear her first? Call <a href="tel:+18887722919">(888) 772-2919</a>. Mia answers our line.'),
]

def text_of(parts):
    out = []
    for p in parts:
        out.append(' '.join(p) if isinstance(p, list) else p)
    return ' '.join(out)

def body_of(parts):
    out = []
    for p in parts:
        if isinstance(p, list): out.append('<ul>\n' + '\n'.join('<li>' + html.escape(x, quote=False) + '</li>' for x in p) + '\n</ul>')
        else: out.append('<p>' + html.escape(p, quote=False) + '</p>')
    return '\n'.join(out)

for P in PAGES:
    url = 'https://inspyx.com/' + P['slug']
    faq = {'@context': 'https://schema.org', '@type': 'FAQPage',
           'author': {'@type': 'Person', 'name': 'Moises Avila', 'description': 'Licensed Florida home inspector and founder of Inspyx'},
           'datePublished': '2026-12-11', 'dateModified': DATE, 'mainEntity':
           [{'@type': 'Question', 'name': P['q'], 'acceptedAnswer': {'@type': 'Answer', 'text': P['a']}}] +
           [{'@type': 'Question', 'name': h, 'acceptedAnswer': {'@type': 'Answer', 'text': text_of(parts)}} for _, h, parts in P['sections']]}
    e = lambda s: html.escape(s, quote=True)
    toc = '\n'.join(('<a href="#%s" aria-current="true">%s</a>' if i == 0 else '<a href="#%s">%s</a>') % (i_d, html.escape(h)) for i, (i_d, h, _) in enumerate(P['sections']))
    secs = '\n\n'.join('<h2 id="%s">%s</h2>\n%s' % (i_d, html.escape(h), body_of(parts)) for i_d, h, parts in P['sections'])
    btns = ' '.join('<a class="%s" href="%s">%s</a>' % (c, e(href), html.escape(t)) for c, href, t in P['buttons'])
    page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{html.escape(P['title'])}</title>
<meta name="description" content="{e(P['desc'])}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Inspyx">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(P['title'])}">
<meta property="og:description" content="{e(P['desc'])}">
<meta property="og:image" content="https://inspyx.com/assets/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/page.css">
<script src="/assets/page.js" defer></script>
<script src="/_vercel/insights/script.js" defer></script>
<!-- An answer page for search and AI answers (SEO/AEO, 2026-12-11). Its words are Moises's approved ones
     ("Yes, publish both", 2026-12-11; the shorter description and the author line: "Yes, publish all of it and
     turn on visit counting", the same evening); the questions below repeat the page's own words, word for word. -->
<script type="application/ld+json">
{json.dumps(faq, ensure_ascii=False, indent=2)}
</script>
</head>
<body>
{header}

<main class="doc">
<section class="title">
<h1>{html.escape(P['q'])}</h1>
<p class="answer">{html.escape(P['a'], quote=False)}</p>
<p class="updated">{html.escape(BYLINE, quote=False)}</p>
</section>

<div class="cols">
<nav class="toc" aria-label="On this page">
{toc}
</nav>
<article>
{secs}

<p class="acts">{btns}</p>
<p>{P['close']}</p>
</article>
</div>
</main>

{footer}
</body>
</html>
'''
    open(f"{ROOT}/coming-soon/{P['slug']}.html", 'w').write(page)
    print('wrote', P['slug'], len(page), 'bytes')

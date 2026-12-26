# usage: python3 tools/build_answer_pages.py .   (from the repo root; rewrites coming-soon/<slug>.html for every page)
#        python3 tools/build_answer_pages.py --selftest   (checks the link rule below)
# Builds coming-soon/<slug>.html for the SEO/AEO answer pages from one data block, so the visible words and the
# Rerun safety (2026-12-20 audit): template synced to the live pages (OG/Twitter image tags, skip link, compact
# JSON-LD, TOC label/tail-paragraph/byline-date/FAQ-order overrides below; @graph added 2026-12-20 to match the
# other pages, voice cost FAQ now carries the visible Mia sentence) so a rerun is byte-identical to the
# committed pages. Verify before trusting a rerun: run in a scratch copy and diff all four pages; any diff is
# either an intended words change (update the data block + dates) or new drift to sync here first.
# FAQPage markup are always the same words. Words approved by Moises 2026-12-11: "Yes, publish both"; the shorter
# descriptions and the author line, the same evening: "Yes, publish all of it and turn on visit counting".
import json, html, re, sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))   # also under python3 -I
from stack_tables import stack   # tables as cards on a phone
import build_show   # the stage of a page named in tools/show_pages.json
# The only link a page's words may carry: <a href="/some-path">plain text</a>, an address on this site (starts with a
# single "/", no quote, space, angle bracket or backslash in it) and text without any markup. Every other "<" or "&"
# stays escaped text, so a stray tag can never reach a page.
LINK = re.compile(r'<a href="(/(?!/)[^"\'\s<>\\]*)">([^<>&"]+)</a>')
def inline(s):
    out, i = [], 0
    for m in LINK.finditer(s):
        out.append(html.escape(s[i:m.start()], quote=False))
        out.append('<a href="%s">%s</a>' % (html.escape(m.group(1), quote=True), html.escape(m.group(2), quote=False)))
        i = m.end()
    out.append(html.escape(s[i:], quote=False))
    return ''.join(out)
def plain(s):   # the same words without the links, for the FAQPage markup
    return LINK.sub(lambda m: m.group(2), s)
if sys.argv[1] == '--selftest':
    good = 'See <a href="/pricing">the pricing page</a> and <a href="/a-b/c#d">more</a>.'
    assert inline(good) == good and plain(good) == 'See the pricing page and more.'
    for bad in ['<a href="javascript:alert(1)">x</a>', '<a href="//evil.example/">x</a>', '<a href="https://evil.example/">x</a>',
                '<a href="/x" onclick="y">x</a>', '<a href="/x"">x</a>', '<a href="/x\'">x</a>', '<a href="/x"><b>x</b></a>',
                '<a href="/ x">x</a>', '<script>x</script>', '<b>x</b>', 'a & b']:
        out = inline(bad)
        assert '<' not in out, (bad, out)
    assert inline('a & b <b>') == 'a &amp; b &lt;b&gt;'
    print('selftest ok'); sys.exit(0)
ROOT = sys.argv[1]
SHOWS = build_show.load()
APP = 'https://apps.apple.com/app/id6834978525'
# Who wrote the page, shown under its answer and given in its markup (Google's guide on AI search puts first-hand
# expertise first). Update the date, here and in DATE, when a page's words change.
BYLINE = 'Written by Moises Avila, licensed Florida home inspector and founder of Gablewalk. Updated %s.'
DATE = '2026-12-11'   # the default; a page may carry its own date='YYYY-MM-DD' (pages 3 and 4: 2026-12-12)
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
def said(d): y, m, dd = d.split('-'); return '%s %d, %s' % (MONTHS[int(m) - 1], int(dd), y)
LOGO = open(ROOT + '/coming-soon/switch.html').read()
header = LOGO[LOGO.index('<header class="gw-head">'):LOGO.index('</header>') + len('</header>')]
footer = LOGO[LOGO.index('<footer'):LOGO.index('</footer>') + len('</footer>')]

PAGES = [
 dict(slug='voice-inspection-reports', date='2026-12-25', published='2026-12-11',
  ascii_ld=True,  # live voice JSON-LD escapes non-ASCII; the other three pages carry literal UTF-8
  faq_order=['how-it-works', 'what-you-say', 'what-it-sounds-like', 'whole-report', 'review', 'your-client', 'sample-findings', 'how-much-faster', 'judge', 'cost'],
  # Optional fields, set by this page alone (2026-12-21): the 3D stage built from that section's table, that
  # section's "You: … Spex: …" list as chat bubbles, and the style sheet and script both use. No new words.
  scene='sample-findings', chat='what-you-say', styles=['/assets/show.css'],
  # "Try Spex now" under the stage, the homepage button's words: assets/try/try.js opens the same live demo for any
  # [data-try]. This page has its own rule in vercel.json for it (the relay).
  try_btn=('Try Spex now', 'Talk to the app, live'), scripts=['/assets/show.js', '/assets/try/try.js'],
  tail='That is the idea behind voice-to-report home inspection software: the walk is the writing.',
  title='Easier Inspections: Your Report Done by Voice, On Site | Gablewalk',
  desc='Talk through the house and Spex, Gablewalk’s voice companion, takes the photo, files each finding in the right room and writes it into your report.',
  q='Can you write a home inspection report by voice?',
  a='Yes. With Gablewalk, an iPhone app for home inspectors, you say what you see as you walk the house, and Spex takes the photo, marks it and files the finding in the right room. Every finding goes straight into the report, so there is far less left to write when you get home. Gablewalk lets you run a fully staffed inspection business without hiring anyone: Mia answers your phone, Spex Office runs your office and Spex writes your reports.',
  sections=[
   ('how-it-works', 'How does it work during the inspection?', ['You don’t type your way through the house. You say what you see, and Spex takes the photo, marks it and files the finding in the right room while you keep moving. Spex turns what you say into clear report wording, so by the time you leave, the report is mostly written.']),
   ('what-you-say', 'What do you say to Spex?', ['You talk to Spex the way you’d talk to a helper. For example:',
       ['You: “Spex, open the camera.” Spex: “Camera open.”', 'You: “Spex, put the flash on, put the light on, and zoom in 4×.” Spex: “Flash on, light on, 4×.”', 'You: “Take it.” Spex: “Got it.”'],
       'The photo is filed under Attic, taken at 4×.']),
   ('what-it-sounds-like', 'What does talking through a house sound like?', ['You do not need a script, and you do not need to sound like a report. You describe the house the way you would explain it to the buyer standing beside you: where you are, what you found, and why it matters.', ('raw', '<ul>\n<li><strong>Name the place.</strong> Say which room or system you are looking at before you describe the finding.</li>\n<li><strong>Describe the condition plainly, in your own words.</strong></li>\n<li><strong>Say why it matters.</strong> Add the consequence or the next step you would tell the client in person.</li>\n<li><strong>Keep moving.</strong> The point is to capture the finding once, at the moment you understand it best.</li>\n</ul>', 'Name the place. Say which room or system you are looking at before you describe the finding. Describe the condition plainly, in your own words. Say why it matters. Add the consequence or the next step you would tell the client in person. Keep moving. The point is to capture the finding once, at the moment you understand it best.')]),
   ('whole-report', 'Does Spex write the whole report?', ['Spex turns what you say into clear report wording, and files each finding as you go. You read it and edit it, and you make every call.']),
   ('review', 'Is reviewing the report still your job?', ['Voice to report changes when the writing happens; it does not change who is responsible for the report. You are the licensed inspector, and the report goes out under your name. Before you send it, read it the way you would read any report you sign.', ['Check that every finding you described is present, and in the right place.', 'Check names, addresses, and any detail a client will rely on.', 'Make sure the wording says what you meant, at the severity you meant.', 'Confirm the report is complete before it leaves, not after a client asks.']]),
   ('sample-findings', 'What does a spoken finding become in the report?', ['Here is the part inspectors ask about most: you say it plainly, Spex asks for anything missing one question at a time, and the report language comes back for your yes before it counts. Sample wording:', ('raw', '<div class="table-wrap"><table><thead><tr><th>You say</th><th>Spex asks</th><th>Report language you approve</th></tr></thead><tbody>\n<tr data-key="voice-duct" data-shows="Screen recording of the Gablewalk app: the inspector says “Attic, duct pulled off the boot, air blowing into the attic.”, Spex asks the severity and writes the finding, the inspector confirms it, and the client reads it under its picture."><td><img class="sh-seen" src="/assets/seen/duct-off-boot.webp" width="720" height="480" alt="An attic: the round duct has come off its boot, and air blows out between them." loading="lazy">“Attic, duct pulled off the boot, air blowing into the attic.”</td><td>“What severity?”</td><td>“A supply duct is disconnected at the boot in the attic, discharging conditioned air into the attic space. Recommend repair by an HVAC contractor.”</td></tr>\n<tr data-key="voice-tpr" data-shows="Screen recording of the Gablewalk app: the inspector says “Water heater, TPR discharge pipe ends short, no drain pan.”, Spex asks the severity and writes the finding, the inspector confirms it, and the client reads it under its picture."><td><img class="sh-seen" src="/assets/seen/relief-pipe-short.webp" width="720" height="480" alt="A water heater: the copper pipe from its relief valve stops well above the floor, and drops fall from it." loading="lazy">“Water heater, TPR discharge pipe ends short, no drain pan.”</td><td>“What severity?”</td><td>“The temperature-and-pressure relief discharge pipe terminates short of a safe discharge point, and no drain pan is installed under the water heater. Recommend correction by a licensed plumber.”</td></tr>\n<tr data-key="voice-gfci" data-shows="Screen recording of the Gablewalk app: the inspector says “Kitchen counter outlet, GFCI didn’t trip on the tester.”, Spex asks which counter and writes the finding, the inspector confirms it, and the client reads it under its picture."><td><img class="sh-seen" src="/assets/seen/gfci-outlet.webp" width="720" height="480" alt="A GFCI outlet with its Test and Reset buttons on a tiled kitchen wall." loading="lazy">“Kitchen counter outlet, GFCI didn’t trip on the tester.”</td><td>“Which counter — sink side or island?”</td><td>“The GFCI receptacle at the kitchen sink counter did not trip when tested. Recommend evaluation and repair by a licensed electrician.”</td></tr>\n<tr data-key="voice-shingles" data-shows="Screen recording of the Gablewalk app: the inspector says “Back slope, shingles curling, granules in the gutter.”, Spex asks the severity and writes the finding, the inspector confirms it, and the client reads it under its picture."><td><img class="sh-seen" src="/assets/seen/shingles-curling.webp" width="720" height="480" alt="A roof slope with curling shingles, dark bare patches, and loose granules in the gutter." loading="lazy">“Back slope, shingles curling, granules in the gutter.”</td><td>“What severity?”</td><td>“Asphalt shingles on the rear slope show curling and granule loss, consistent with advanced wear. Recommend evaluation by a licensed roofing contractor.”</td></tr>\n</tbody></table></div>', ''), 'Notice what Spex does not do: it does not pick the severity, invent a cause, or soften your call. Severity is always asked, never guessed, the wording is read back, and nothing lands in the report without your yes. The samples above are illustrations of that handoff, not a comment library you are locked into — your wording wins whenever you edit it.'], 'Here is the part inspectors ask about most: you say it plainly, Spex asks for anything missing one question at a time, and the report language comes back for your yes before it counts. Sample wording: “Attic, duct pulled off the boot, air blowing into the attic.” “What severity?” “A supply duct is disconnected at the boot in the attic, discharging conditioned air into the attic space. Recommend repair by an HVAC contractor.”'),
   ('your-client', 'What do your client and their agent get?', ['They open the report as a web page, with the most serious findings first and the PDF one tap away. A dripping leak plays as video, a flickering light in slow motion. They can turn the findings into a repair request right there.']),
   ('how-much-faster', 'How much faster are reports?', ['We don’t promise a set number of minutes. Our promise is: faster reports, or three months free. We measure how long your reports take today, then time them again once you start. If they don’t take less time, you choose: three months free, or walk away. It covers inspection businesses Gablewalk sets up.']),
   ('judge', 'How should you judge it fairly?', ['Judge voice-to-report software on a real inspection, not a demonstration. Note when you start the walk, when the report is ready to send, and how much work is still waiting for you at home. Then compare that with your current routine on a similar house. Your own timing, on your own jobs, is the evidence that should decide it.']),
   ('cost', 'What does it cost?', ['The first 10 founding inspectors pay $54.95 a month, with 30 days free. The next 100 pay $64.95 a month, and everyone after pays $74.95 a month. Extra inspector seats cost your company’s rate, and office staff are free. Mia, the AI receptionist who answers your phone, quotes your price and books the job, is $24.95 a month, always a separate add-on.']),
  ],
  buttons=[('btn', '/pricing', 'Start your plan'), ('btn quiet', APP, 'Download on the App Store')],
  close='Questions? Write to <a href="mailto:support@gablewalk.com">support@gablewalk.com</a> or call <a href="tel:+18887722919">(888) 772-2919</a>.'),
 dict(slug='ai-receptionist-for-home-inspectors', date='2026-12-21',
  tail='Mia also sits inside home inspection software with an AI receptionist, so the call, the booking, and the report live in one system.',
  title='AI phone receptionist for home inspectors — Gablewalk',
  desc='Mia, Gablewalk’s AI receptionist, answers your calls in your business’s name and books inspections on your calendar while you work. $24.95 a month.',
  q='Is there an AI receptionist for home inspectors?',
  a='Yes. Mia, the AI phone receptionist from Gablewalk, picks up every call in your business’s name, answers pricing and availability questions, takes messages and books jobs on your calendar while you inspect. She costs $24.95 a month with 100 minutes included, and you can get her with a Gablewalk plan or on her own. Gablewalk lets you run a fully staffed inspection business without hiring anyone: Mia answers your phone, Spex Office runs your office and Spex writes your reports.',
  sections=[
   ('why', 'Why would a home inspector need one?', ['Your phone rings while you’re on a roof or in a crawlspace. Mia answers it, so the call doesn’t go to voicemail, and the job lands on your calendar without you stopping work.']),
   ('mid-inspection', 'What happens when the phone rings mid-inspection?', ['Picture the usual moment: you are in an attic or a crawlspace, gloves on, flashlight in hand, and a new client calls. Without help, you have three bad options. Climb down and take the call while your current client waits. Let it ring and hope they leave a message. Or call back hours later, after they have already booked someone who answered.', 'With Mia answering, none of that happens. She picks up, quotes your price, and books the job on your calendar. You finish the inspection you are on, and the next job is already scheduled when you come down the ladder. The caller got a real answer on the first call, which is exactly what a firm with office staff would have given them.']),
   ('all-three', 'Answered, quoted, booked: why do all three matter?', [('raw', '<ul>\n<li><strong>Answered.</strong> A live answer keeps the caller from moving on to the next inspector on the list.</li>\n<li><strong>Quoted.</strong> Price is usually the first question. A caller who hears your price can say yes on the spot; a caller told to wait for a callback keeps shopping.</li>\n<li><strong>Booked.</strong> A job on the calendar is work secured. A message in your inbox is still phone tag waiting to happen.</li>\n</ul>', 'Answered. A live answer keeps the caller from moving on to the next inspector on the list. Quoted. Price is usually the first question. A caller who hears your price can say yes on the spot; a caller told to wait for a callback keeps shopping. Booked. A job on the calendar is work secured. A message in your inbox is still phone tag waiting to happen.')]),
   ('quick-test', 'How can you test your current setup?', [['When you miss a call during an inspection, how long before that caller hears your price?', 'How many of your bookings start as voicemails you have to return?', 'Could a caller book a job with you right now, without you touching your phone?']]),
   ('a-call', 'What does a call with Mia sound like?', [
       ['The caller: “How much for a 2,000-square-foot house?” Mia: “A house that size is $425.”', 'The caller: “Can you come tomorrow morning?” Mia: “Yes. You’re booked for 9:00 AM.”'],
       'The job is on your calendar: tomorrow at 9:00 AM. (The house and price are an example.)']),
   ('setup', 'How do you set Mia up?', ['When you start Mia, you get a dedicated Mia phone number. You can ask for a local US area code. We email you as soon as your line is ready. Then forward your business calls to that number, or manage Mia in the Gablewalk app.']),
   ('caller-needs-you', 'What if a caller needs me personally?', ['Mia covers the calls you cannot take: she answers, quotes your price, and books the job. Your relationships with agents and past clients are still yours to handle personally.']),
   ('not-do', 'What does Mia not do?', ['Mia does not inspect houses, decide what goes in a report, or replace your relationships with agents and past clients.']),
   ('cost', 'What does Mia cost?', ['$24.95 a month, with 100 minutes included every month, then $0.15 a minute. She’s paid from day one, and you can cancel any time, separately from your Gablewalk plan.',
       'If you add her to a plan, pricing is spelled out in full: the first 10 founding inspectors pay $54.95/mo (30 days free), the next 100 inspectors pay $64.95/mo, and everyone after that pays $74.95/mo. Mia, the AI receptionist, is $24.95/mo on top of that — or on her own, with no plan required.'],
   '$24.95 a month, with 100 minutes included every month, then $0.15 a minute. She’s paid from day one, and you can cancel any time, separately from your Gablewalk plan.'),
   ('without-the-app', 'Do you need the Gablewalk app to use Mia?', ['No. You can get Mia on her own, or add her to a Gablewalk plan.']),
   ('email', 'What about requests that come in by email?', ['Spex Office reads new clients\' requests that arrive by email or through the form on your booking page and writes back with your open times, your price and your booking link. Your client books with one tap.']),
  ],
  buttons=[('btn', '/pricing#mia', 'Get Mia ($24.95/mo)'), ('btn quiet', '/pricing#mia', 'Start plan + Mia')],
  close='Want to hear her first? Call <a href="tel:+18887722919">(888) 772-2919</a>. Mia answers our line.'),
 dict(slug='ai-home-inspection-software',
  date='2026-12-20', published='2026-12-12', byline='2026-12-12',
  title='Home inspection software with AI built in — Gablewalk',
  desc='Gablewalk is home inspection software with AI built in: Spex writes your reports from your voice and Mia answers your phone, with no staff to hire.',
  q='Is there home inspection software with AI built in?',
  a='Yes. Gablewalk lets you run a fully staffed inspection business without hiring anyone. Mia answers your phone, Spex Office runs your office and Spex writes your reports: you walk the house and say what you see, and Spex takes the photo, files the finding in the right room and builds your report as you go. You read it, edit it and make every call.',
  body_count=5,
  sections=[
   ('on-the-job', 'What does the AI do during the inspection?', ['You don’t type your way through the house. You say what you see, and Spex takes the photo, marks it and files the finding in the right room while you keep moving.', ['You: “Spex, put the flash on, put the light on, and zoom in 4×.” Spex: “Flash on, light on, 4×.”', 'You: “Take it.” Spex: “Got it.”'], 'The photo is filed under Attic, taken at 4×. See more on <a href="/voice-inspection-reports">writing a home inspection report by voice</a>.']),
   ('your-judgment', 'Who makes the calls?', ['You do. Spex turns what you say into clear report wording, and files each finding as you go. You read it and edit it, and you make every call.']),
   ('the-office', 'Is there AI for the office side too?', ['Yes. Mia is a voice receptionist. She answers your phone, answers the usual questions and books the job on your calendar. She costs $24.95 a month, with 100 minutes included every month, then $0.15 a minute. Spex Office reads new clients\' requests that arrive by email or through the form on your booking page and writes back with your open times, your price and your booking link. More on Mia: <a href="/ai-receptionist-for-home-inspectors">an AI receptionist for home inspectors</a>.']),
   ('your-own-ai', 'Can you use your own AI app?', ['Yes. The Your own AI plan is the Gablewalk app, reports, booking and web dashboard, without Spex. You connect your own AI app to your Gablewalk account, and it reads your inspections and helps you write findings, on the AI plan you already pay for. It is $19.99 a month, or $215 a year. <a href="/connect-ai">Learn more about connecting your own AI</a>.'], 'Yes. The Your own AI plan is the Gablewalk app, reports, booking and web dashboard, without Spex. You connect your own AI app to your Gablewalk account, and it reads your inspections and helps you write findings, on the AI plan you already pay for. It is $19.99 a month, or $215 a year.'),
   ('cost', 'What does it cost?', ['The first 10 founding inspectors pay $54.95 a month, with 30 days free. The next 100 pay $64.95 a month, and everyone after pays $74.95 a month. Yearly plans cost $593, $701 and $809. See every plan on the <a href="/pricing">pricing page</a>.']),
   ('faq-iphone', 'Is Gablewalk an iPhone app?', ['Yes. Gablewalk is the iPhone app that lets you run a fully staffed inspection business without hiring anyone. It is on the App Store.']),
   ('faq-whole-report', 'Does Spex write the whole report?', ['Spex turns what you say into clear report wording, and files each finding as you go. You read it and edit it, and you make every call.']),
   ('faq-switch', 'Can you bring your clients and past inspections from your current app?', ['Export first: templates, comments, client list and past reports, and keep those exports somewhere you control. We will not claim an import feature here that you cannot verify: email support@gablewalk.com with the software you use today and ask exactly what can be brought over, in what format, and what you would rebuild by hand, before you plan a switch around it.']),
   ('faq-trial', 'Is there a free trial?', ['Founding inspectors start with 30 days free, once per inspector. Other plans are paid up front and backed by a 30-day money-back guarantee.']),
   ('faq-new', 'Is it for new inspectors?', ['Yes. I built Gablewalk, first for myself: an app you talk to while you walk the house. It is also the tool I would hand any new inspector who feels nervous about starting.']),
   ('faq-who', 'Who makes Gablewalk?', ['Gablewalk is made in Miami Gardens, Florida. It was founded in 2026 by Moises Avila, a licensed Florida home inspector.']),
  ],
  buttons=[('btn', '/pricing', 'Start your plan'), ('btn quiet', APP, 'Download on the App Store')],
  close='Questions? Write to <a href="mailto:support@gablewalk.com">support@gablewalk.com</a> or call <a href="tel:+18887722919">(888) 772-2919</a>.'),
 dict(slug='home-inspection-report-writing-software',
  date='2026-12-25', published='2026-12-12',
  title='Write home inspection reports faster — Gablewalk',
  desc='Write the report as you go. With Gablewalk, you say what you see and Spex files each finding in the right room, so the report is mostly written when you leave.',
  q='How can a home inspector write reports faster?',
  a='Write the report as you go, not after. With Gablewalk, you say what you see, and Spex takes the photo and files the finding in the right room, so by the time you leave, the report is mostly written. Gablewalk lets you run a fully staffed inspection business without hiring anyone: Mia answers your phone, Spex Office runs your office and Spex writes your reports.',
  body_count=7,
  sections=[
   ('where-time-goes', 'Where does report time actually go?', [('raw', '<ul>\n<li><strong>Re-remembering.</strong> Hours after the inspection, you reconstruct what you saw room by room.</li>\n<li><strong>Re-typing.</strong> Notes, photos, and findings get turned into report language by hand.</li>\n<li><strong>Re-starting.</strong> The report only begins when you get home, so the evening is spoken for before you sit down.</li>\n</ul>', 'Re-remembering. Hours after the inspection, you reconstruct what you saw room by room. Re-typing. Notes, photos, and findings get turned into report language by hand. Re-starting. The report only begins when you get home, so the evening is spoken for before you sit down.')]),
   ('as-you-go', 'How does the report get written as you go?', ['Every finding Spex files goes straight into the report, so there is far less left to write when you get home. Spex turns what you say into clear report wording. You read it and edit it, and you make every call. The steps are on <a href="/voice-inspection-reports">writing a home inspection report by voice</a>.']),
   ('habits', 'Which five habits keep report time down?', [('raw', '<ul>\n<li><strong>Say the finding where you find it.</strong> A defect described standing in front of it needs no remembering later.</li>\n<li><strong>Name the room and the system out loud.</strong> "Kitchen sink trap is leaking" beats a photo you have to place from memory at night.</li>\n<li><strong>Describe severity in plain words.</strong> Say whether it is a safety issue, a repair, or maintenance while it is in front of you.</li>\n<li><strong>Do not save findings for the truck.</strong> Every finding carried in your head is one you will pay for twice.</li>\n<li><strong>Let the walk be the writing.</strong> If the report only starts when you get home, the evening is already spoken for.</li>\n</ul>', 'Say the finding where you find it. A defect described standing in front of it needs no remembering later. Name the room and the system out loud. "Kitchen sink trap is leaking" beats a photo you have to place from memory at night. Describe severity in plain words. Say whether it is a safety issue, a repair, or maintenance while it is in front of you. Do not save findings for the truck. Every finding carried in your head is one you will pay for twice. Let the walk be the writing. If the report only starts when you get home, the evening is already spoken for.')]),
   ('what-client-gets', 'Why will agents love your reports?', ['Agents send work to the inspectors who make their job easier. Your report opens with one tap, with no app and no password. The most serious findings come first, so an agent can walk a buyer through them quickly. A dripping leak plays as video, a flickering light in slow motion, and the PDF is one tap away.', 'When it’s time to negotiate, the buyer or their agent picks the findings, asks for a repair, a replacement or a credit, and shares the request with a link. Each agent also gets a private page with every report you’ve emailed them. <a href="/sample">See a sample report</a>.']),
   ('promise', 'Is there a promise about time?', ['Yes: faster reports, or three months free. We measure how long your reports take today, then time them again once you start. The clock starts when an inspection ends and stops when the finished report is ready to send. If your reports don’t take less time, you choose: three months free, or walk away. It is not a promise of a certain number of minutes or a certain percentage, and it covers inspection businesses Gablewalk sets up.']),
   ('switching', 'What if you already use other software?', ['Export everything from your current software first — templates, comments, client list and past reports — and keep those exports somewhere you control. We will not claim an import feature here that you cannot verify: email support@gablewalk.com with the software you use today and ask exactly what can be brought over, in what format, and what you would rebuild by hand. The details are on <a href="/switch">switching to Gablewalk</a>.']),
   ('cost', 'What does it cost?', ['The first 10 founding inspectors pay $54.95 a month, with 30 days free. The next 100 pay $64.95 a month, and everyone after pays $74.95 a month. Your templates, agreements, clients and agents are kept in one place. See the <a href="/pricing">pricing page</a> for what your plan includes.']),
   ('faq-whole-report', 'Does Spex write the whole report?', ['Spex turns what you say into clear report wording, and files each finding as you go. You read it and edit it, and you make every call.']),
   ('faq-phone', 'Can you send the report from your phone?', ['Yes. Your plan includes reports you send to your clients from your phone.']),
   ('faq-templates', 'Where are your templates kept?', ['Your templates, agreements, clients and agents are kept in one place, in your plan.']),
   ('faq-trial', 'Is there a free trial?', ['Founding inspectors start with 30 days free, once per inspector. Other plans are paid up front and backed by a 30-day money-back guarantee.']),
   ('faq-cancel', 'Can you cancel, and what happens to your data?', ['You can cancel any time at gablewalk.com/plan, and your plan stays on until the end of the period you paid for. Your inspections stay on your iPhone and on our servers while your account is open, and you can export them any time from More, Export.']),
   ('faq-help', 'What help do you get?', ['Help by email and phone. Write to support@gablewalk.com or call (888) 772-2919.']),
  ],
  buttons=[('btn', '/pricing', 'Start your plan'), ('btn quiet', APP, 'Download on the App Store')],
  close='Questions? Write to <a href="mailto:support@gablewalk.com">support@gablewalk.com</a> or call <a href="tel:+18887722919">(888) 772-2919</a>.'),
]

def text_of(parts):
    out = []
    for p in parts:
        if isinstance(p, tuple) and p and p[0] == 'raw': out.append(p[2])   # ('raw', html, plain words for FAQ markup)
        elif isinstance(p, list): out.append(' '.join(plain(x) for x in p))
        else: out.append(plain(p))
    return ' '.join(out)

def body_of(parts):
    out = []
    for p in parts:
        if isinstance(p, tuple) and p and p[0] == 'raw': out.append(p[1])
        elif isinstance(p, list): out.append('<ul>\n' + '\n'.join('<li>' + inline(x) + '</li>' for x in p) + '\n</ul>')
        else: out.append('<p>' + inline(p) + '</p>')
    return '\n'.join(out)

# The stage: a phone and three glass cards in 3D (assets/show.css; assets/show.js moves them and adds a chip for each
# row of the table). The HTML carries the FIRST row of the section's sample table alone, its cells word for word, each
# under the table's own header. The cells are already HTML, so they go in as they stand.
def cards_of(part):
    table = next(p[1] for p in part if isinstance(p, tuple) and p[0] == 'raw')
    heads = re.findall(r'<th>(.*?)</th>', table)
    cells = [re.sub(r'<img [^>]*>', '', c) for c in re.findall(r'<td>(.*?)</td>', table)[:3]]   # the words, without the picture
    assert len(heads) == 3 and len(cells) == 3, 'the stage needs a three-column table'
    wave = '<span class="sh-wave" aria-hidden="true">' + '<i></i>' * 9 + '</span>'
    before = [wave, '<span class="sh-orb" aria-hidden="true"></span>', '']
    return '\n'.join('\n'.join([
        '<div class="sh-pos sh-%s">' % k,
        '<div class="sh-glass">',
        '<p class="sh-label">%s</p>' % heads[i],
        '<div class="sh-row">%s<div class="sh-text"><p class="sh-words" aria-live="polite">%s</p></div></div>' % (before[i], cells[i]),
        '</div>',
        '</div>']) for i, k in enumerate(['say', 'ask', 'report']))

# The whole block above the article: the stage, the chips' place and, where a page asks for it, "Try Spex now".
def show_of(P):
    part = next(sec[2] for sec in P['sections'] if sec[0] == P['scene'])
    lines = [
        '<div class="sh">',
        '<div class="sh-stage">',
        '<div class="sh-tilt">',
        '<div class="sh-float">',
        '<div class="sh-phone">',
        '<span class="sh-edge" aria-hidden="true"></span><span class="sh-edge sh-mid" aria-hidden="true"></span>',
        # A screen recording of the app; assets/show.js pauses it, plays it and adds its button.
        # the first row's recording; its script changes it with the row (assets/show.js)
        '<div class="sh-face"><video width="540" height="1170" poster="/assets/show/voice-duct-poster.jpg" muted loop playsinline preload="none" aria-label="Screen recording of the Gablewalk app: the inspector says “Attic, duct pulled off the boot, air blowing into the attic.”, Spex asks the severity and writes the finding, the inspector confirms it, and the client reads it under its picture."><source src="/assets/show/voice-duct.mp4" type="video/mp4"></video></div>',
        '</div>',
        cards_of(part),
        '</div>',
        '</div>',
        '</div>',
        '<div class="sh-chips" role="group" aria-labelledby="sample-findings"></div>']
    if P.get('try_btn'):
        lines.append('<p class="sh-try"><button type="button" class="sh-btn" data-try><i aria-hidden="true"></i><span>%s <small>%s</small></span></button></p>'
                     % tuple(html.escape(w) for w in P['try_btn']))
    return '\n'.join(lines + ['</div>']) + '\n\n'

# A list of "You: … Spex: …" lines as a chat: the two parts of each line in their own bubbles, the same words.
def chat_of(body):
    def bubbles(m):
        return re.sub(r'<li>(You: .*?) (Spex: .*?)</li>', r'<li><span class="sh-you">\1</span> <span class="sh-spex">\2</span></li>', m.group(0))
    out, n = re.subn(r'<ul>(\n<li>You: .*?</li>)+\n</ul>', lambda m: bubbles(m).replace('<ul>', '<ul class="sh-chat">', 1), body)
    assert n == 1, 'the chat needs one list of You and Spex lines'
    return out

# Words added to the live pages by hand on 2026-12-21 (#319, #320), copied here so a rerun keeps them.
# EXTRA: raw HTML set before a section; PRE_ACTS: before the buttons; FAQ_EXTRA: (position, question, answer) in the FAQ markup.
MODIFIED = {'voice-inspection-reports': '2026-12-25', 'home-inspection-report-writing-software': '2026-12-25'}   # the WebPage markup's dateModified, else 2026-12-21
EXTRA = {'home-inspection-report-writing-software': {'where-time-goes': '<h2 id="drop-in-photos">Already took the photos? Drop them in and walk away</h2>\n<p>Back at your computer, hand over the whole day at once. The Report Writer, part of Spex Office, sorts it by house and by room and drafts the findings. Nothing goes in a report until you approve it.</p>\n<video class="rw-sort" width="1600" height="1000" poster="/assets/rows/sort-wide.jpg" controls muted playsinline preload="none" aria-label="Video: the Report Writer sorts a day of photos by house and by room and drafts the findings"><source src="/assets/rows/sort-wide.mp4" type="video/mp4"></video>\n\n<h2 id="one-metric">Judge report software by one metric</h2>\n<p>Report writing software should be judged on one metric: minutes between leaving the house and a report you are proud to send. Template libraries and comment banks help, but if you still type every finding at night, the software moved your paperwork, not removed it. The best tools capture findings during the inspection, in your words, with location and severity attached.</p>\n<p>Spex captures findings as you talk through the house — what you see, where it is, how severe it is — and drafts report language read back for your yes before you leave. Mia and Spex Office handle the phone and booking meanwhile. Faster reports, or three months free: that is the standard to judge us by.</p>\n<ul><li>Findings captured during the inspection.</li><li>Severity asked, never guessed.</li><li>Language approved by you on site.</li><li>Report substantially done at departure.</li></ul>\n'}, 'ai-home-inspection-software': {'cost': "<h2 id=\"kinds-of-ai\">AI in inspection software: three useful kinds, and the decoration</h2>\n<p>AI in home inspection software comes in three useful flavors and a lot of decoration. Useful: answering and booking callers you would otherwise miss, turning requests into scheduled jobs, and drafting report language from your spoken findings. Decoration: chatbots that cannot book, photo labels you must redo, and summaries that invent confidence. Judge AI by whether it removes work without removing your judgment.</p>\n<p>Gablewalk's AI is scoped to the office and the draft — that is how you run a fully staffed inspection business without hiring anyone. Mia answers, quotes, and books. Spex Office runs requests into jobs. Spex captures findings from your voice, asks severity, and reads drafted language back for your yes. Nothing sends, books, or publishes outside rules you set and approvals you give.</p>\n<ul><li>AI that answers and books.</li><li>AI that drafts, you approve.</li><li>Severity asked, never guessed.</li><li>No invented findings, ever.</li></ul>\n<h3>Will AI replace the inspector?</h3>\n<p>No. AI handles phone, booking, and first drafts. Observation, judgment, and the signed report remain yours.</p>\n"}}
PRE_ACTS = {'ai-home-inspection-software': '<h2 id="keep-reading">Keep reading</h2><ul class="gw-links"><li><a href="/ai-home-inspection-report-accuracy">Verifying AI-written findings before you sign</a></li></ul> ', 'ai-receptionist-for-home-inspectors': '<h2 id="keep-reading">Keep reading</h2><ul class="gw-links"><li><a href="/hiring-vs-ai-home-inspection-business">Hiring help vs. using AI in your inspection business</a></li></ul> '}
FAQ_EXTRA = {'ai-home-inspection-software': [(12, 'Will AI replace the inspector?', 'No. AI handles phone, booking, and first drafts. Observation, judgment, and the signed report remain yours.')]}

for P in PAGES:
    url = 'https://gablewalk.com/' + P['slug']
    date = P.get('date', DATE)
    # A page with body_count has body sections first, then question-and-answer pairs shown under one "FAQ" heading.
    n = P.get('body_count', len(P['sections']))
    body, pairs = P['sections'][:n], P['sections'][n:]
    faq = {'@context': 'https://schema.org', '@type': 'FAQPage',
           'author': {'@type': 'Person', 'name': 'Moises Avila', 'description': 'Licensed Florida home inspector and founder of Gablewalk'},
           'datePublished': P.get('published', '2026-12-11'), 'dateModified': date, 'mainEntity':
           [{'@type': 'Question', 'name': P['q'], 'acceptedAnswer': {'@type': 'Answer', 'text': P['a']}}] +
           [{'@type': 'Question', 'name': sec[1], 'acceptedAnswer': {'@type': 'Answer', 'text': sec[3] if len(sec) > 3 else text_of(sec[2])}}
           for sec in sorted(P['sections'], key=lambda sec: P['faq_order'].index(sec[0]) if 'faq_order' in P else 0)]}
    for pos, q, a in FAQ_EXTRA.get(P['slug'], []):
        faq['mainEntity'].insert(pos, {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}})
    # The site-wide @graph (Organization/WebSite/WebPage/BreadcrumbList, PR #269 on the other pages),
    # with this page's title/URL; breadcrumb name drops the " — Gablewalk" title suffix, as " | Gablewalk" is dropped elsewhere.
    graph = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'Organization', '@id': 'https://gablewalk.com/#org', 'name': 'Gablewalk', 'alternateName': 'Inspyx',
         'legalName': 'INSPYX LLC', 'url': 'https://gablewalk.com/', 'logo': 'https://gablewalk.com/assets/apple-touch-icon.png',
         'email': 'support@gablewalk.com', 'telephone': '+1-888-772-2919',
         'address': {'@type': 'PostalAddress', 'addressLocality': 'Miami Gardens', 'addressRegion': 'FL', 'postalCode': '33015', 'addressCountry': 'US'},
         'founder': {'@type': 'Person', 'name': 'Moises Avila', 'jobTitle': 'Founder'},
         'sameAs': ['https://apps.apple.com/app/id6834978525', 'https://www.instagram.com/gablewalk/', 'https://www.youtube.com/@gablewalk',
                    'https://www.facebook.com/profile.php?id=61596652405827', 'https://www.linkedin.com/company/gablewalk/', 'https://x.com/gablewalkapp',
                    'https://www.threads.com/@gablewalk', 'https://www.crunchbase.com/organization/gablewalk',
                    'https://www.g2.com/products/gablewalk/reviews', 'https://www.capterra.com/p/10318843/Gablewalk/']},
        {'@type': 'WebSite', '@id': 'https://gablewalk.com/#site', 'url': 'https://gablewalk.com/', 'name': 'Gablewalk',
         'publisher': {'@id': 'https://gablewalk.com/#org'}},
        {'@type': 'WebPage', '@id': url + '#webpage', 'url': url, 'name': P['title'],
         'isPartOf': {'@id': 'https://gablewalk.com/#site'}, 'about': {'@id': 'https://gablewalk.com/#software'},
         'author': {'@type': 'Person', 'name': 'Moises Avila'}, 'dateModified': MODIFIED.get(P['slug'], '2026-12-21')},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://gablewalk.com/'},
            {'@type': 'ListItem', 'position': 2, 'name': P['title'].removesuffix(' — Gablewalk'), 'item': url}]}]}
    e = lambda s: html.escape(s, quote=True)
    tail = ('<p>' + P['tail'] + '</p>\n') if P.get('tail') else ''
    secs = '\n\n'.join(EXTRA.get(P['slug'], {}).get(sec[0], '') + '<h2 id="%s">%s</h2>\n%s' % (sec[0], html.escape(sec[1]), chat_of(body_of(sec[2])) if sec[0] == P.get('chat') else body_of(sec[2])) for sec in body)
    if pairs:
        secs += '\n\n<h2 id="faq">FAQ</h2>\n<div class="faq">\n' + '\n'.join('<h3>%s</h3>\n%s' % (html.escape(sec[1]), body_of(sec[2])) for sec in pairs) + '\n</div>'
    # The list of headings is read from the finished article: every section heading, in its own words.
    heads = re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', secs + PRE_ACTS.get(P['slug'], ''))
    toc = '\n'.join(('<a href="#%s" aria-current="true">%s</a>' if i == 0 else '<a href="#%s">%s</a>') % h for i, h in enumerate(heads))
    btns = ' '.join('<a class="%s" href="%s">%s</a>' % (c, e(href), html.escape(t)) for c, href, t in P['buttons'])
    # A stage from tools/show_pages.json (tools/build_show.py writes the same block): its block and its files.
    stage = SHOWS.get(P['slug'])
    css, js = build_show.assets(stage) if stage else (P.get('styles', []), P.get('scripts', []))
    styles = ''.join('\n<link rel="stylesheet" href="%s">' % h for h in css)
    show = build_show.block(stage) if stage else show_of(P) if P.get('scene') else ''
    scripts = ''.join('\n<script src="%s" defer></script>' % h for h in js)
    page = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="apple-itunes-app" content="app-id=6834978525">
<title>{html.escape(P['title'])}</title>
<meta name="description" content="{e(P['desc'])}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Gablewalk">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(P['title'])}">
<meta property="og:description" content="{e(P['desc'])}">
<meta property="og:image" content="https://gablewalk.com/assets/share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="An office In/Out board: Mia, the Booker and the Report Writer are in, and you are out. Beside it: Run a fully staffed inspection business without hiring anyone.">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{e(P['title'])}"><meta name="twitter:description" content="{e(P['desc'])}"><meta name="twitter:image" content="https://gablewalk.com/assets/share.jpg">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/page.css">
<link rel="stylesheet" href="/assets/marketing.css">
<link rel="stylesheet" href="/assets/footer.css">{styles}
<script src="/assets/page.js" defer></script>{scripts}
<script src="/_vercel/insights/script.js" defer></script>
<!-- An answer page for search and AI answers (SEO/AEO, 2026-12-11). Its words are Moises's approved ones
     ("Yes, publish both", 2026-12-11; the shorter description and the author line: "Yes, publish all of it and
     turn on visit counting", the same evening); the questions below repeat the page's own words, word for word. -->
<script type="application/ld+json">{json.dumps(faq, ensure_ascii=P.get("ascii_ld", False))}</script>
<script type="application/ld+json">{json.dumps(graph, ensure_ascii=False)}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
{header}

<main id="main" class="doc">
<section class="title">
<h1>{html.escape(P['q'])}</h1>
<p class="answer">{html.escape(P['a'], quote=False)}</p>
<p class="updated">{html.escape(BYLINE % said(P.get('byline', date)), quote=False)}</p>
</section>

{show}<div class="cols">
<nav class="toc" aria-label="On this page">
{toc}
</nav>
<article>
{secs}

{tail}{PRE_ACTS.get(P["slug"], "")}<p class="acts">{btns}</p>
<p>{P['close']}</p>
</article>
</div>
</main>

{footer}
</body>
</html>
'''
    page = stack(page)
    open(f"{ROOT}/coming-soon/{P['slug']}.html", 'w').write(page)
    print('wrote', P['slug'], len(page), 'bytes')

# The stage on a product page (2026-12-22): a 3D phone, its chips and its buttons, written from tools/show_pages.json.
# usage: python3 tools/build_show.py            writes every page in the definitions file (a second run changes nothing)
#        python3 tools/build_show.py --render   reads one definition as JSON on stdin, prints its block (for the check)
# A page that tools/build_answer_pages.py writes gets the same block from that builder, which this tool then runs.
# A hand-written page gets it between <!-- show:stage --> and <!-- /show:stage --> (first run: after its lead paragraph,
# p.lead, or else its title section),
# and its style sheets and scripts between <!-- show:head --> and <!-- /show:head --> (first run: before </head>).
# Two kinds. "call": the phone's screen is a call drawn in the page; "exchanges" are {"ask", "answer"}, the page's own
# words. "recordings": one to three {"key", "title", "lines" (may be left out), "shows" (the screen reader's sentence)};
# "note" (may be left out) is a small line under the chips while that recording is picked;
# "lines" are {"label", "text"}, each label a card (lines of one label in a row share it), the label one of LABELS.
# One recording gets no chips; its title stands in a pill on the stage, unless the page says "pill": false. The files are /assets/show/<key>.mp4 and /assets/show/<key>-poster.jpg. "try" is "mia", "spex" or left out; "tel": true adds the tap-to-call link.
import html, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DEFS = os.path.join(HERE, 'show_pages.json')
# The home page's two demo buttons, its markup and words (assets/try/try.js opens them).
TRY = {
    'spex': '<button type="button" class="try-btn" data-try><i></i><span>Try Spex now <small>Talk to the app, live</small></span></button>',
    'mia': '<button type="button" class="try-btn try-btn-mia" data-try-mia><i></i><span>Try Mia now <small>Call our AI receptionist</small></span></button>',
}
TEL = '<a class="sh-tel" href="tel:+18887722919">Call (888) 772-2919</a>'

def load():
    with open(DEFS, encoding='utf-8') as f:
        return json.load(f)

def assets(d):
    styles = ['/assets/show.css', '/assets/show-more.css']
    scripts = ['/assets/show-set.js'] + (['/assets/try/try.js'] if d.get('try') else [])
    return styles, scripts

def _t(s): return html.escape(s, quote=False)
def _a(s): return html.escape(s, quote=True)

# Every version of a card's words lies in the same cell, so a card is as tall as its longest; one is seen at a time.
def _stack(versions):
    return '<div class="sh-text" aria-live="polite">%s</div>' % ''.join(
        '<div class="sh-v%s"%s>%s</div>' % (' sh-other' if i else '', ' aria-hidden="true"' if i else '', v) for i, v in enumerate(versions))

def _card(cls, label, versions):
    return '\n'.join(['<div class="sh-pos sh-%s">' % cls, '<div class="sh-glass">'] +
                     (['<p class="sh-label">%s</p>' % _t(label)] if label else []) + [_stack(versions), '</div>', '</div>'])

def _call_face(d):
    x = d['exchanges'][0]
    return '\n'.join([
        '<div class="sh-face" role="group" aria-label="Phone call with Mia">',
        '<div class="sh-screen" aria-hidden="true">',
        '<div class="sc-top"><p class="sc-who">Mia</p><p class="sc-what">AI receptionist</p><p class="sc-time">0:00</p></div>',
        '<span class="sc-wave">' + '<i></i>' * 11 + '</span>',
        '<div class="sc-talk"><p class="sc-b sc-caller">%s</p><p class="sc-b sc-mia">%s</p></div>' % (_t(x['ask']), _t(x['answer'])),
        '<span class="sc-keys">' + '<i></i>' * 3 + '</span>',
        '</div>',
        '</div>'])

# The recordings' speech cards: who says it decides the card's glass (assets/show.css's three).
LABELS = {'You say': 'say', 'You ask': 'say', 'You wrote': 'say', 'Spex says': 'ask', 'Spex’s version': 'report', 'Caller asks': 'say', 'Mia answers': 'ask'}
WAVE = '<span class="sh-wave" aria-hidden="true">' + '<i></i>' * 9 + '</span>'
ORB = '<span class="sh-orb" aria-hidden="true"></span>'

def _speech(r):
    cards = []
    for line in r.get('lines', []):
        label = line['label'].replace("'", '’')
        assert label in LABELS, 'unknown label: %s' % label
        if not cards or cards[-1][0] != label:
            cards.append((label, []))
        cards[-1][1].append(line['text'])
    return cards

def _group(r, i):
    out = []
    for label, texts in _speech(r):
        before = WAVE if label == 'You say' else ORB if label == 'Spex says' else ''
        out.append('<div class="sh-pos sh-%s"><div class="sh-glass"><p class="sh-label">%s</p><div class="sh-row">%s<div class="sh-said">%s</div></div></div></div>'
                   % (LABELS[label], _t(label), before, ''.join('<p class="sh-quote">“%s”</p>' % _t(t) for t in texts)))
    return '<div class="sh-group%s"%s>%s</div>' % (' sh-other' if i else '', ' aria-hidden="true"' if i else '', ''.join(out))

def _video_face(d):
    r = d['recordings'][0]
    return ('<div class="sh-face"><video width="540" height="1170" poster="/assets/show/%s-poster.jpg" muted loop playsinline preload="none" '
            'aria-label="Screen recording of the Gablewalk app: %s"><source src="/assets/show/%s.mp4" type="video/mp4"></video></div>'
            % (_a(r['key']), _a(r['shows']), _a(r['key'])))

def block(d):
    call = d['kind'] == 'call'
    assert d['kind'] in ('call', 'recordings'), 'unknown kind'
    items = d['exchanges'] if call else d['recordings']
    assert items and (call or len(items) <= 3), 'a recordings stage takes 1 to 3 recordings'
    if call:
        cards = [_card('ask', 'Caller asks', ['<p>%s</p>' % _t(x['ask']) for x in items]),
                 _card('say', 'Mia answers', ['<p>%s</p>' % _t(x['answer']) for x in items])]
        chips = ['<button type="button" class="sh-chip" aria-pressed="%s">%s</button>' % ('false' if i else 'true', _t(x['ask'])) for i, x in enumerate(items)]
        group = 'Caller’s questions'
        kind, before = 'sh-call', []
        cards = ['<div class="sh-cards">'] + cards + ['</div>']
    else:
        # The phone's size on a narrow screen goes by how much its longest cards hold (assets/show-more.css).
        most = max(sum(len(line['text']) for line in r.get('lines', [])) for r in items)
        kind = 'sh-recordings ' + ('sh-nocards' if not most else 'sh-long' if most > 130 else 'sh-short')
        if most and not items[0].get('lines'):
            kind += ' sh-bare'
        before = ['<p class="sh-pill">%s</p>' % _t(items[0]['title'])] if len(items) == 1 and d.get('pill', True) else []
        cards = ['<div class="sh-cards" aria-live="polite">'] + [_group(r, i) for i, r in enumerate(items)] + ['</div>'] if most else []
        chips = ['<button type="button" class="sh-chip" aria-pressed="%s" data-key="%s" data-shows="%s">%s</button>' % ('false' if i else 'true', _a(r['key']), _a(r['shows']), _t(r['title'])) for i, r in enumerate(items)]
        group = 'Recordings'
    acts = ([TRY[d['try']]] if d.get('try') else []) + ([TEL] if d.get('tel') else [])
    lines = ['<div class="sh sh-set %s">' % kind,
             '<div class="sh-stage">',
             '<div class="sh-tilt">',
             '<div class="sh-float">'] + before + [
             '<div class="sh-phone">',
             '<span class="sh-edge" aria-hidden="true"></span><span class="sh-edge sh-mid" aria-hidden="true"></span>',
             _call_face(d) if call else _video_face(d),
             '</div>'] + cards
    if d.get('note'):
        lines.append('<p class="sh-note">%s</p>' % _t(d['note']))
    lines += ['</div>', '</div>', '</div>']
    if len(items) > 1:
        lines.append('<div class="sh-chips" role="group" aria-label="%s" hidden>%s</div>' % (_a(group), ''.join(chips)))
    if not call and any(r.get('note') for r in items):
        lines.append('<div class="sh-about">%s</div>' % _stack([_t(r.get('note', '')) for r in items]))
    if acts:
        lines.append('<div class="sh-acts">%s</div>' % ''.join(acts))
    return '<!-- show:stage -->\n' + '\n'.join(lines + ['</div>']) + '\n<!-- /show:stage -->\n\n'

# Puts `new` in place of what stands between the two markers; with no markers yet, at the place `first` finds, with
# `before` and `after` around it. Nothing else of the page is touched.
def _put(page, name, new, first, before='', after=''):
    old = re.compile(r'<!-- %s -->.*?<!-- /%s -->' % (name, name), re.S)
    if old.search(page):
        return old.sub(lambda m: new, page, count=1)
    at = first(page)
    return page[:at] + before + new + after + page[at:]

def _after_lead(page):
    m = re.search(r'<p class="lead">.*?</p>', page, re.S) or re.search(r'<section class="title">.*?</section>', page, re.S)
    assert m, 'no lead paragraph or title section: put <!-- show:stage --><!-- /show:stage --> where the stage belongs'
    return m.end()

def write_hand(path, d):
    with open(path, encoding='utf-8') as f:
        page = f.read()
    styles, scripts = assets(d)
    head = '<!-- show:head -->\n%s\n<!-- /show:head -->' % '\n'.join(
        ['<link rel="stylesheet" href="%s">' % h for h in styles] + ['<script src="%s" defer></script>' % h for h in scripts])
    out = _put(page, 'show:stage', block(d).strip(), _after_lead, before='\n')
    out = _put(out, 'show:head', head, lambda p: p.index('</head>'), after='\n')
    if out != page:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(out)
    print('wrote' if out != page else 'unchanged', os.path.basename(path))

def main():
    if '--render' in sys.argv:
        sys.stdout.write(block(json.load(sys.stdin)))
        return
    with open(os.path.join(HERE, 'build_answer_pages.py'), encoding='utf-8') as f:
        made = set(re.findall(r"dict\(slug='([^']+)'", f.read()))
    defs = load()
    for slug, d in defs.items():
        if slug not in made:
            write_hand(os.path.join(ROOT, 'coming-soon', slug + '.html'), d)
    if made & set(defs):
        subprocess.run([sys.executable, '-I', os.path.join(HERE, 'build_answer_pages.py'), ROOT], check=True)

if __name__ == '__main__':
    main()

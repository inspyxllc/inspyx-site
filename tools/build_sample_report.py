# The public sample report (gablewalk.com/sample, /sample/<booking name>), written from the short list below.
# usage: python3 tools/build_sample_report.py     writes coming-soon/sample-public/report.json and its pictures
# Counts, "At a glance", "Who to call" and the contents are worked out from the findings, so they always agree.
# The pictures are the site's own licensed photos (assets/try/photos/CREDITS.md) and the home page's attic picture,
# with an arrow or a circle drawn where an inspector would draw one. Needs Pillow.
import json, math, os
from PIL import Image, ImageDraw, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, 'coming-soon')
OUT = os.path.join(SITE, 'sample-public')
PHOTOS = 'assets/try/photos/'
RED = (229, 57, 53)

# name: (picture, crop as parts of it, mark). A mark is ("arrow", from, to) or ("circle", middle, half width, half
# height), in parts of the cropped picture.
PICTURES = {
    'front': (PHOTOS + 'exterior.jpg', None, None),
    'plants': (PHOTOS + 'exterior.jpg', (0.34, 0.56, 1, 1), ('circle', (0.23, 0.44), 0.20, 0.27)),
    'roof': (PHOTOS + 'roof.jpg', (0, 0.12, 1, 0.76), None),
    'heater': (PHOTOS + 'water-heater.jpg', None, None),
    'burner': (PHOTOS + 'water-heater-rust.jpg', None, ('arrow', (0.88, 0.12), (0.57, 0.38))),
    'panel': (PHOTOS + 'electrical-panel.jpg', (0.05, 0.12, 0.95, 0.80), ('circle', (0.26, 0.47), 0.235, 0.36)),
    'insulation': (PHOTOS + 'attic.jpg', (0, 0.30, 1, 1), ('arrow', (0.30, 0.22), (0.44, 0.62))),
    'vent': ('assets/scenes/attic-feed.webp', None, ('circle', (0.56, 0.40), 0.27, 0.17)),
    'leak': ('assets/scenes/report-leak-poster.jpg', None, None),
    'kitchen': (PHOTOS + 'kitchen.jpg', None, None),
}
CLIP = {'leak': {'url': '/assets/scenes/report-leak.mp4', 'duration_ms': 12000}}

SECTIONS = [
    ('Exterior', [
        {'title': 'Walls and landscaping', 'lines': ['Stucco walls, painted, no open cracks seen.'], 'findings': [
            ('MN', 'Plants growing against the wall',
             'Shrubs and small palms touch the front wall and hide the bottom of it.',
             'Leaves hold water against the stucco, and nobody can see insects or cracks behind them.',
             'Trim the plants back so there is a clear foot of space along the wall.',
             'landscaper', [('plants', 'Plants touching the front wall')])]},
    ], {}),
    ('Roof', [
        {'title': 'Coverings', 'lines': ['Clay tile, looked at from a ladder at the eaves.', 'No broken or slipped tiles were seen.'],
         'photos': [('roof', 'Tiles over the living room')], 'findings': []},
    ], {'not_inspected': [{'item': 'Chimney', 'reason': 'Too high to reach safely from the ladder.'}]}),
    ('Attic', [
        {'title': 'Structure and leaks', 'findings': [
            ('MD', 'Roof leak at the vent pipe',
             'The wood around the plumbing vent is stained dark, and it was wet when touched.',
             'Water is getting in where the pipe goes through the roof. Left alone, the wood will rot.',
             'Have a licensed roofer replace the seal around the pipe and check the wood under it.',
             'licensed roofer', [('vent', 'Stain around the vent pipe'), ('leak', 'Water dripping at the edge of the roof')])]},
        {'title': 'Insulation', 'findings': [
            ('MN', 'Insulation pushed out of place',
             'Several batts are folded or moved aside, which leaves thin spots over the hall.',
             'Heating and cooling cost more than they need to.',
             'Lay the batts flat again and fill the thin spots.',
             'insulation contractor', [('insulation', 'A folded batt over the hall')])]},
    ], {}),
    ('Electrical', [
        {'title': 'Panels', 'lines': ['Main panel and one subpanel, side by side.'], 'findings': [
            ('SH', 'Subpanel without its cover',
             'The cover of the left panel is missing, so its wires and live parts are open to the room.',
             'Anyone who touches the inside can be badly shocked.',
             'Keep people away from it, and have a licensed electrician fit the right cover now.',
             'licensed electrician', [('panel', 'The panel on the left is open')])]},
    ], {}),
    ('Plumbing', [
        {'title': 'Water heater', 'lines': ['Gas, 50 gallons, made in 2019.', 'Hot water reached 118°F at the kitchen sink.'],
         'photos': [('heater', 'Gas valve and temperature dial')], 'findings': [
            ('MD', 'Rust at the water heater burner',
             'The burner and the tray under it are covered in rust.',
             'Water has been reaching the burner. It can stop it from burning cleanly, and can mean the tank leaks.',
             'Have a licensed plumber check the heater and find where the water comes from.',
             'licensed plumber', [('burner', 'Rust on the burner')])]},
    ], {}),
    ('Kitchen', [
        {'title': 'Appliances', 'lines': ['Refrigerator, oven, microwave and dishwasher were run.'],
         'photos': [('kitchen', 'Kitchen, seen from the dining room')], 'findings': [
            ('MD', 'Dishwasher leaks at the door',
             'Water came out at the bottom of the door while the dishwasher ran.',
             'It can swell the floor and the cabinets beside it.',
             'Have an appliance technician replace the door gasket.',
             'appliance technician', [])]},
        {'title': 'Outlets', 'findings': [
            ('SH', 'No shock protection by the sink',
             'The outlet beside the sink does not have ground fault circuit interrupter (GFCI) protection.',
             'Water and electricity are close together here, and a GFCI is what cuts the power in time.',
             'Have a licensed electrician add GFCI protection.',
             'licensed electrician', [])]},
    ], {'clean': ['Sink and faucet', 'Cabinets and counters']}),
]
DETAILS = [['Weather', '73°F, mostly cloudy'], ['Year built', '1998'], ['Size', '2,140 square feet'], ['At the inspection', 'Maria Lopez and Daniel Kim']]
HOUSE = '12 Palm Way'
TOWN = 'Cape Coral, FL 33904'
CLIENT = 'Maria Lopez'
AGENT = 'Daniel Kim'
DAY, TIME = 'December 1, 2026', '9:00 AM'

HEADS = [('SH', 'Safety hazards — correct promptly'), ('MD', 'Recommendations — plan the repair'), ('MN', 'Maintenance'), ('NT', 'Information')]


def draw(name):
    path, crop, mark = PICTURES[name]
    im = ImageOps.exif_transpose(Image.open(os.path.join(SITE, path))).convert('RGB')
    if crop:
        w, h = im.size
        im = im.crop((round(crop[0] * w), round(crop[1] * h), round(crop[2] * w), round(crop[3] * h)))
    im.thumbnail((1200, 1200), Image.LANCZOS)
    if mark:
        k = 3                                       # drawn large and made small: smooth edges
        w, h = im.size
        over = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0))
        d = ImageDraw.Draw(over)
        at = lambda p: (p[0] * w * k, p[1] * h * k)
        thick = max(w, h) * k * 0.011
        for color, t in (((255, 255, 255, 235), thick * 1.7), (RED + (255,), thick)):
            grow = (t - thick) / 2
            if mark[0] == 'circle':
                x, y = at(mark[1])
                rx, ry = mark[2] * w * k + t / 2, mark[3] * h * k + t / 2
                d.ellipse((x - rx, y - ry, x + rx, y + ry), outline=color, width=round(t))
            else:
                (ax, ay), (bx, by) = at(mark[1]), at(mark[2])
                a = math.atan2(by - ay, bx - ax)
                head = thick * 4.2
                nx, ny = bx - math.cos(a) * head * 0.8, by - math.sin(a) * head * 0.8
                d.line((ax, ay, nx, ny), fill=color, width=round(t))
                d.ellipse((ax - t / 2, ay - t / 2, ax + t / 2, ay + t / 2), fill=color)
                tip = [(bx + math.cos(a) * grow * 2.4, by + math.sin(a) * grow * 2.4)]
                for side in (2.62, -2.62):
                    r = head + grow * 2.4
                    tip.append((bx + math.cos(a + side) * r, by + math.sin(a + side) * r))
                d.polygon(tip, fill=color)
        im.paste(over.resize((w, h), Image.LANCZOS), (0, 0), over.resize((w, h), Image.LANCZOS))
    im.save(os.path.join(OUT, name + '.jpg'), quality=80, progressive=True)
    small = ImageOps.contain(im, (420, 420), Image.LANCZOS)
    small.save(os.path.join(OUT, name + '-small.jpg'), quality=78, progressive=True)
    return {'url': '/sample-public/%s.jpg' % name, 'thumb': '/sample-public/%s-small.jpg' % name, 'w': im.width, 'h': im.height}


def signature():
    # Alex Rivera's: made up, like the name. Its curve goes through these points.
    lines = [[(20, 118), (52, 64), (92, 18), (104, 30), (100, 84), (112, 122), (128, 104)], [(58, 84), (96, 78), (138, 72)],
             [(128, 104), (146, 92), (150, 40), (158, 24), (160, 60), (156, 112), (172, 108), (186, 84), (198, 88), (190, 108), (206, 112), (222, 88), (238, 110), (256, 86)],
             [(300, 122), (308, 70), (318, 26), (352, 20), (362, 46), (330, 70), (352, 98), (376, 118), (394, 88), (398, 112), (418, 84), (430, 112), (448, 80), (462, 106),
              (478, 82), (492, 84), (486, 106), (508, 84), (516, 106), (540, 92), (596, 98)]]
    k = 4
    im = Image.new('RGBA', (616 * k, 142 * k), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for pts in lines:
        p = [pts[0]] + pts + [pts[-1]]
        for i in range(1, len(p) - 2):
            for step in range(60):
                t = step / 60
                x, y = (0.5 * (2 * p[i][a] + (p[i + 1][a] - p[i - 1][a]) * t + (2 * p[i - 1][a] - 5 * p[i][a] + 4 * p[i + 1][a] - p[i + 2][a]) * t * t
                               + (3 * p[i][a] - p[i - 1][a] - 3 * p[i + 1][a] + p[i + 2][a]) * t ** 3) for a in (0, 1))
                r = 2.1 + 0.7 * math.sin(i * 1.7 + t * 2)
                d.ellipse(((x - r) * k, (y - r) * k, (x + r) * k, (y + r) * k), fill=(16, 32, 72, 255))
    im = im.resize((616, 142), Image.LANCZOS)
    im.save(os.path.join(OUT, 'signature.png'), optimize=True)
    return {'url': '/sample-public/signature.png', 'thumb': '/sample-public/signature.png', 'w': im.width, 'h': im.height}


def photo(p):
    out = {'file': 'sample-' + p[0], 'caption': p[1]}
    if p[0] in CLIP:
        out['motion'] = {'kind': 'clip', 'file': 'sample-clip-' + p[0]}
    return out


def main():
    path = os.path.join(OUT, 'report.json')
    with open(path, encoding='utf-8') as f:
        answer = json.load(f)
    old = answer['report']                          # its fixed words: legend, headings, labels, the closing note
    sections, found = [], []
    for n, (name, items, status) in enumerate(SECTIONS, 1):
        sid, k = 'C%d' % n, 0
        rows = []
        for it in items:
            findings = []
            for cat, title, observed, why, what, trade, photos in it['findings']:
                k += 1
                one = {'id': '%s.%d' % (sid, k), 'number': '%d.%d' % (n, k), 'place': it['title'], 'category': cat, 'title': title,
                       'crumb': '%s › %s' % (name, it['title']), 'observed': observed, 'implication': why, 'recommendation': what,
                       'trade': trade, 'photos': [photo(p) for p in photos]}
                findings.append(one)
                found.append((name, one))
            rows.append({'title': it['title'], 'heading': it['title'], 'lines': it.get('lines', []), 'lines2': it.get('lines', []),
                         'photos': [photo(p) for p in it.get('photos', [])], 'findings': findings})
        sections.append({'id': sid, 'number': str(n), 'name': name, 'standard': '', 'scope': '', 'not_inspected': '', 'description': '',
                         'counts': {c: sum(f['category'] == c for r in rows for f in r['findings']) for c, _ in HEADS}, 'items': rows,
                         'status': {key: status.get(key, []) for key in ('not_inspected', 'partial', 'clean', 'not_present')}, 'nothing_recorded': ''})
    groups = [(c, head, [(s, f) for s, f in found if f['category'] == c]) for c, head in HEADS]
    groups = [g for g in groups if g[2]]
    urgent = [x for g in groups for x in g[2]]
    first = lambda f: f['photos'][0]['file'] if f['photos'] else None
    trades = []
    for _, f in urgent:
        if f['trade'] not in trades:
            trades.append(f['trade'])
    skipped = [(s['name'], x) for s in sections for x in s['status']['not_inspected']]
    used = [p['file'][len('sample-'):] for s in sections for r in s['items'] for p in r['photos'] + [q for f in r['findings'] for q in f['photos']]]
    report = dict(old)
    report['title'] = 'Home inspection report'
    report['cover'] = dict(old['cover'], address=HOUSE, locality=TOWN, prepared_for=CLIENT, inspected='%s, %s' % (DAY, TIME), inspected_day=DAY,
                           photo='sample-front', clients=[CLIENT], agents=[{'name': AGENT, 'phone': '', 'email': ''}], sections=len(sections))
    report['counts'] = dict({c: sum(f['category'] == c for _, f in found) for c, _ in HEADS}, findings=len(found), photos=len(used), not_inspected=len(skipped))
    report['glance'] = {
        'lead': '%s · %s, %s · Inspector: {{inspector}} · %d findings recorded.' % (CLIENT, DAY, TIME, len(found)),
        'groups': [{'code': c, 'heading': head, 'rows': [{'id': f['id'], 'title': f['title'], 'crumb': f['crumb'], 'photo': first(f)} for _, f in fs]} for c, head, fs in groups],
        'none': '', 'not_inspected': []}
    report['glance2'] = {
        'lead': 'Every finding, the most urgent first.', 'none': '',
        'groups': [{'code': c, 'head': '%s (%d)' % (head, len(fs)),
                    'rows': [{'id': f['id'], 'number': f['number'], 'title': f['title'], 'place': f['crumb'], 'category': c, 'photo': first(f)} for _, f in fs]} for c, head, fs in groups],
        'not_inspected': None}
    report['details'] = {'rows': DETAILS, 'none': '', 'property': None}
    report['sections'] = sections
    report['contents'] = [{'id': s['id'], 'number': s['number'], 'name': s['name']} for s in sections]
    report['who_to_call'] = [{'id': f['id'], 'category': f['category'], 'text': f['recommendation'], 'trade': f['trade']} for _, f in found]
    report['who_to_call2'] = [{'head': t, 'findings': [{'id': f['id'], 'number': f['number'], 'text': '%s %s · %s' % (f['number'], f['title'], s)}
                                                      for s, f in urgent if f['trade'] == t]} for t in trades]
    report['signature'] = {'image': 'sample-signature', 'name': '{{inspector}}', 'license': '', 'date': DAY}
    answer['report'] = report
    answer['files'] = {'sample-' + name: draw(name) for name in PICTURES}
    answer['files']['sample-signature'] = signature()
    answer['media'] = {'sample-clip-' + k: dict(v, audio=False) for k, v in CLIP.items()}
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(answer, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('%d sections, %d findings, %d photos' % (len(sections), len(found), len(used)))


if __name__ == '__main__':
    main()

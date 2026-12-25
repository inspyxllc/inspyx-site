#!/usr/bin/env python3
"""The home page film's pictures, from the renders to the site, in one command. Safe to run again.

    python3 tools/film_import.py                      reads ~/inspyx-lanes/site-film/{seq,screens}
    python3 tools/film_import.py --seq DIR --screens DIR

Reads <seq>/<wide|phone>/<shot>.json and <shot>-NN.png (NN from 01) and writes
coming-soon/assets/film/{wide|phone}/<shot>-NN.webp (NN from 00, each at its render's own size), the app screens in assets/film/screens/, the shots in
assets/film/config.js (real points, sizes, screen corners, brightness) and a new version in config.js and index.html.
A shot or layout that is not rendered yet keeps what the site already has. Needs ffmpeg and cwebp.

The JSON: {"frames":[{"n":1,"points":{"name":[x,y],...},"size":s,"quad":[[x,y] x4]}]}, x and y as 0 to 1 of the picture
from its top left; quad is top left, top right, bottom right, bottom left.

A shot on the clock (leave) has in its JSON "band":[x,y,w,h] and "fps", a full plate <shot>-plate.png and band pictures
<shot>-NNN.png (from 001): they become <shot>-00.webp and a few sheets <shot>-sheetN.webp."""
import argparse, glob, hashlib, json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILM = os.path.join(ROOT, 'coming-soon', 'assets', 'film')
SIZES = {'wide': (1280, 720), 'phone': (780, 1690)}
# weight: a shot; on a phone a frame of it on average (the whole story stays under 6 MB); the very first picture
SHOT_MAX, PHONE_FRAME, CLIP_MAX = 1500000, 200000, 1500000
# the pictures a visitor rests on keep their quality; the weight comes off the moving ones
REST = {'street': 'first', 'cab': 'last', 'desk': 'last', 'attic': 'all', 'evening': 'last'}
REST_Q, MOVE_Q = 90, 84
FIRST_MAX = {'phone': 150000, 'wide': 300000}
PER_SHEET = 8
# in story order: where each plays, its device, and the point the camera is on
SHOTS = [
    ('street', {'from': [0, 0], 'to': [1, 715], 'still': 0, 'device': 'phone'}, ['cab', 'phone']),
    ('cab', {'from': [1, 715], 'to': [2, 78], 'still': 0, 'device': 'phone'}, ['phone']),
    ('desk', {'from': [2, 78], 'to': [3, 200], 'still': 0.8, 'device': 'tablet'}, ['tablet']),
    ('vent', {'from': [3, 200], 'to': [3, 'E1'], 'still': 0, 'night': True}, ['vent']),
    ('attic', {'from': [3, 'E1'], 'to': [4, 240], 'still': 0.67, 'night': True, 'device': 'attic',
               'top': 'rgb(32,26,22)', 'ground': 'rgb(34,33,37)'}, ['head']),
    ('out', {'from': [4, 240], 'to': [4, 760], 'still': 1}, ['vent']),
    ('evening', {'from': [4, 760], 'to': [4, 'h'], 'still': 1, 'top': 'rgb(40,55,90)', 'ground': 'rgb(28,31,44)'}, ['door']),
    ('leave', {'still': 1, 'top': 'rgb(40,55,90)', 'ground': 'rgb(28,31,44)'}, ['door']),
]
# the app's screens, in the story's order (a later one is laid over an earlier): name, width in px, may be left out
SCREENS = [('phone-day', 720, False), ('phone-booked', 720, False), ('tablet-1', 1600, False), ('tablet-2', 1600, False),
           ('tablet-3', 1600, False), ('attic-open', 720, True), ('attic-camera', 720, False), ('attic-circle', 720, True), ('attic-white', 720, True),
           ('attic-marked', 720, False),
           ('attic-done', 720, True)]


def run(*cmd):
    return subprocess.run(cmd, check=True, stdout=subprocess.PIPE).stdout


def warn(text):
    print('  ! ' + text)


def read_config():
    path = os.path.join(FILM, 'config.js')
    if not os.path.exists(path):
        return {}
    text = open(path).read()
    return json.loads(text[text.index('window.__gwFilm = ') + len('window.__gwFilm = '):].rstrip().rstrip(';'))


def webp(src, dst, size, q, *extra):
    with tempfile.TemporaryDirectory() as tmp:
        png = os.path.join(tmp, 'a.png')
        scale = ['-vf', 'scale=%d:%d:flags=lanczos' % size] if size else []
        run('ffmpeg', '-v', 'error', '-y', '-i', src, *scale, '-frames:v', '1', png)
        run('cwebp', '-quiet', '-q', str(q), *extra, png, '-o', dst)


def dimensions(path):
    out = run('ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path)
    return tuple(int(v) for v in out.decode().strip().split(',')[:2])


def luma(path, quad=None):
    """The mean brightness of a picture, or of what stands inside the middle of a quad of it (0 to 255)."""
    w, h = 160, 320
    raw = run('ffmpeg', '-v', 'error', '-i', path, '-vf', 'scale=%d:%d' % (w, h), '-frames:v', '1', '-pix_fmt', 'gray', '-f', 'rawvideo', '-')
    if quad is None:
        return sum(raw) / len(raw)
    total = n = 0
    tl, tr, br, bl = quad
    for i in range(24):
        for j in range(24):
            u, v = 0.08 + 0.84 * i / 23, 0.08 + 0.84 * j / 23
            x = (tl[0] * (1 - u) + tr[0] * u) * (1 - v) + (bl[0] * (1 - u) + br[0] * u) * v
            y = (tl[1] * (1 - u) + tr[1] * u) * (1 - v) + (bl[1] * (1 - u) + br[1] * u) * v
            if 0 <= x < 1 and 0 <= y < 1:
                total += raw[int(y * h) * w + int(x * w)]
                n += 1
    return total / n if n else 255


def edges(path):
    """The mean colour of a picture's top rows and of its last rows: what the page puts beyond its edges."""
    def mean(crop):
        return list(run('ffmpeg', '-v', 'error', '-i', path, '-vf', 'crop=iw:trunc(ih/50):0:%s,scale=1:1:flags=area' % crop,
                        '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'))[:3]
    return {'top': mean('0'), 'ground': mean('ih-oh')}


def flat(v):
    return [n for item in v for n in flat(item)] if isinstance(v, (list, tuple)) else [round(float(v), 4)]


def points_of(shot, raw):
    """A frame's points under the names the player uses."""
    p = {k: flat(v) for k, v in (raw.get('points') or {}).items()}
    # where the render gives the inspector's box [x, y, w, h], `man` is its two corners
    if raw.get('manBox'):
        x, y, w, h = raw['manBox']
        p['man'] = flat([x, y, x + w, y + h])
    quad = raw.get('quad')
    if shot in ('street', 'cab') and 'cab' in p:
        p.setdefault('phone', p['cab'][:2])
    if shot == 'desk':
        if 'tablet' in p:
            p.setdefault('tabletMid', p['tablet'])
        if quad:
            xs, ys = [c[0] for c in quad], [c[1] for c in quad]
            p['screen'] = flat([min(xs), min(ys), max(xs), max(ys)])
    if shot == 'attic':
        if len(p.get('stain', [])) == 2:
            x, y = p['stain']
            p['stain'] = flat([x - 0.06, y - 0.045, x + 0.06, y + 0.045])
    if shot in ('evening', 'leave') and len(p.get('pages', [])) == 2 and 'door' in p:
        x, y = p['pages']
        p['pages'] = flat([[x + dx, y + dy] for dx, dy in ((0, 0), (0.09, 0), (-0.15, -0.01), (-0.09, 0.02), (-0.15, -0.12), (0.07, -0.13))])
    elif len(p.get('pages', [])) == 2:
        p['pages'] = p['pages'] * 6
    return p


def frames_of(seq, side, shot):
    """The rendered frames of a shot, or None where it is not (wholly) there."""
    path = os.path.join(seq, side, shot + '.json')
    if not os.path.exists(path):
        return None
    try:
        frames = sorted(json.load(open(path))['frames'], key=lambda f: f['n'])
    except (ValueError, KeyError) as e:
        warn('%s/%s.json cannot be read (%s): kept as it was' % (side, shot, e))
        return None
    out = []
    for f in frames:
        png = os.path.join(seq, side, '%s-%02d.png' % (shot, f['n']))
        if not os.path.exists(png):
            warn('%s/%s: frame %d is not rendered: shot kept as it was' % (side, shot, f['n']))
            return None
        out.append((f, png))
    old = [f['n'] for f, png in out if os.path.getmtime(path) - os.path.getmtime(png) > 600]
    if old:
        warn('%s/%s: frames %s are over 10 minutes older than the json: if the shot was re-rendered only in part, the '
             'screen will not sit on the glass' % (side, shot, ','.join(map(str, old))))
    return out or None


def import_shot(side, shot, subjects, device, frames):
    out = os.path.join(FILM, side)
    os.makedirs(out, exist_ok=True)
    pics = same_pictures(frames) if shot == 'attic' else list(range(len(frames)))
    for k, (f, png) in enumerate(frames):          # each at its own size: every place in them is 0 to 1
        check_shape(side, shot, dimensions(png))
    paths = [os.path.join(out, '%s-%02d.webp' % (shot, k)) for k in sorted(set(pics))]
    budget = SHOT_MAX if side == 'wide' else min(SHOT_MAX, PHONE_FRAME * len(paths))
    if shot == 'attic':            # the man's phone shows the inspection in every picture, and nothing else
        import attic_screen
        tmp = tempfile.mkdtemp()
        frames = list(frames)
        for k, (f, png) in enumerate(frames):
            if attic_screen.seen(f.get('quad')):
                painted = os.path.join(tmp, '%s-%02d.png' % (side, k))
                attic_screen.paint(png, f['quad'], painted)
                frames[k] = (f, painted)
    used = sorted(set(pics))
    rest = {'first': used[:1], 'last': used[-1:], 'all': used}.get(REST.get(shot), [])
    for k, dst in zip(used, paths):
        if k in rest:
            webp(frames[k][1], dst, None, REST_Q)
    for q in (MOVE_Q, 78, 70, 62, 54, 46, 38, 30):
        for k, dst in zip(used, paths):
            if k not in rest:
                webp(frames[k][1], dst, None, q)
        total = sum(os.path.getsize(p) for p in paths)
        if total <= budget:
            break
    else:
        warn('%s/%s is over its budget even at q %d' % (side, shot, q))
    if shot == 'street':
        for first in range(REST_Q, 20, -6):
            if os.path.getsize(paths[0]) <= FIRST_MAX[side]:
                break
            webp(frames[0][1], paths[0], None, first)
        if os.path.getsize(paths[0]) > FIRST_MAX[side]:
            warn('%s: the first picture is over %d kB' % (side, FIRST_MAX[side] // 1000))
    drop_old(out, shot, paths)
    keys, before = [], None
    for k, (f, png) in enumerate(frames):
        p = points_of(shot, f)
        sub = next((p[n] for n in subjects if n in p), None)
        quad = f.get('quad') if device else None
        if sub is None and quad:
            sub = [sum(c[0] for c in quad) / 4, sum(c[1] for c in quad) / 4]
        z = float(f.get('size') or 1)
        if before and max(z / before, before / z) > 1.16:
            warn('%s/%s: frame %d grows %.2fx from the one before (1.15 at most)' % (side, shot, f['n'], max(z / before, before / z)))
        before = z
        key = {'at': round(k / (len(frames) - 1), 4) if len(frames) > 1 else 0,
               'focus': flat([sub[0], sub[1]] if sub else [0.5, 0.5]) + [round(z, 4)]}
        key.update(p)
        if quad:
            key['quad'] = flat(quad)
            if sum(c[1] for c in quad) / 4 > 1:
                del key['quad']      # the phone is out of the picture: no screen, and no hand to point at
                key.pop('hand', None)
            key['_png'] = png
        if side == 'phone':
            key.update(edges(frames[pics[k]][1]))
        if pics[k] != k:
            key['pic'] = pics[k]
        keys.append(key)
    print('  %s/%s: %d frames, %d pictures, %d kB at q %d' % (side, shot, len(frames), len(paths), total // 1000, q))
    return keys


def check_shape(side, shot, got):
    size = SIZES[side]
    if abs(got[0] / got[1] - size[0] / size[1]) > 0.01:
        warn('%s/%s has a picture of %dx%d, not the shape of %dx%d' % ((side, shot) + got + size))
    if got[0] < size[0] * 0.98:
        warn('%s/%s is %dx%d: a rough render' % ((side, shot) + got))


def drop_old(out, shot, keep):
    for old in glob.glob(os.path.join(out, shot + '-*.webp')):
        if old not in keep:
            os.remove(old)


def same_pictures(frames):
    """For each frame, the frame whose picture it can show: the one before, where the phone stands in the same place
    and nothing outside its glass differs (the live screen supplies the difference)."""
    def grey(png):
        return run('ffmpeg', '-v', 'error', '-i', png, '-vf', 'scale=160:320', '-frames:v', '1', '-pix_fmt', 'gray', '-f', 'rawvideo', '-')
    pics = [0]
    for k in range(1, len(frames)):
        a, b = frames[pics[-1]], frames[k]
        qa, qb = a[0].get('quad'), b[0].get('quad')
        same = bool(qa and qb) and max(abs(m - n) for m, n in zip(flat(qa), flat(qb))) < 0.002
        if same:
            xs, ys = [c[0] for c in qa], [c[1] for c in qa]
            x0, x1, y0, y1 = min(xs) * 160 - 2, max(xs) * 160 + 2, min(ys) * 320 - 2, max(ys) * 320 + 2
            pa, pb = grey(a[1]), grey(b[1])
            diff = [abs(pa[i] - pb[i]) for i in range(len(pa)) if not (x0 <= i % 160 <= x1 and y0 <= i // 160 <= y1)]
            same = sum(diff) / len(diff) < 1.2
        pics.append(pics[-1] if same else k)
    # (the group is shown by its last frame: the one the shot is left from, with motion off or data saving)
    return [max(j for j in range(len(frames)) if pics[j] == g) for g in pics]


def import_clip(seq, side, shot):
    """A shot that plays on the clock: a full plate, and a band of it at `fps` pictures a second, packed PER_SHEET to
    a picture, one under another. None where it is not a clip or not wholly there."""
    path = os.path.join(seq, side, shot + '.json')
    if not os.path.exists(path):
        return None
    data = json.load(open(path))
    if 'band' not in data:
        return None
    frames = sorted(data['frames'], key=lambda f: f['n'])
    plate = os.path.join(seq, side, data.get('plate') or shot + '-plate.png')
    band = [os.path.join(seq, side, '%s-%03d.png' % (shot, f['n'])) for f in frames]
    missing = [p for p in [plate] + band if not os.path.exists(p)]
    if missing:
        warn('%s/%s: %s is not rendered: kept as it was' % (side, shot, os.path.basename(missing[0])))
        return None
    out = os.path.join(FILM, side)
    os.makedirs(out, exist_ok=True)
    check_shape(side, shot, dimensions(plate))
    px = dimensions(band[0])
    first = os.path.join(out, shot + '-00.webp')
    webp(plate, first, None, MOVE_Q)
    sheets = [band[i:i + PER_SHEET] for i in range(0, len(band), PER_SHEET)]
    paths = [os.path.join(out, '%s-sheet%d.webp' % (shot, i)) for i in range(len(sheets))]
    for q in (MOVE_Q, 76, 70, 60, 50, 40, 30):
        with tempfile.TemporaryDirectory() as tmp:
            for part, dst in zip(sheets, paths):
                png = os.path.join(tmp, 's.png')
                inputs = [a for p in part for a in ('-i', p)]
                stack = ['-filter_complex', 'vstack=inputs=%d' % len(part)] if len(part) > 1 else []
                run('ffmpeg', '-v', 'error', '-y', *inputs, *stack, '-frames:v', '1', png)
                run('cwebp', '-quiet', '-q', str(q), png, '-o', dst)
        total = sum(os.path.getsize(p) for p in paths)
        if total <= CLIP_MAX:
            break
    else:
        warn('%s/%s is over its budget even at q %d' % (side, shot, q))
    drop_old(out, shot, [first] + paths)
    key = dict(points_of(shot, frames[-1]), at=0, focus=[0.5, 0.5, 1])
    if side == 'phone':
        key.update(edges(plate))
    print('  %s/%s: a clip of %d pictures in %d sheets, %d kB at q %d' % (side, shot, len(band), len(paths), total // 1000, q))
    return [key], {'band': data['band'], 'fps': data.get('fps', 20), 'n': len(band), 'per': PER_SHEET,
                   'sheets': len(paths), 'px': list(px)}


def screens(source):
    out = os.path.join(FILM, 'screens')
    os.makedirs(out, exist_ok=True)
    made, mean = {}, {}
    fallback = os.path.join(source, 'phone-day.png')
    for name, width, optional in SCREENS:
        src = os.path.join(source, name + '.png')
        # the inspection screen of the live attic scene (tools/scenes) stands in the man's phone
        if os.path.exists(os.path.join(ROOT, 'tools', 'scenes', 'screens', name + '.png')):
            src = os.path.join(ROOT, 'tools', 'scenes', 'screens', name + '.png')
        # the tablet's captures with the larger text stand in for the plain ones, on every layout
        if name.startswith('tablet-') and os.path.exists(os.path.join(source, name + '-big.png')):
            src = os.path.join(source, name + '-big.png')
        if not os.path.exists(src):
            if optional:
                if os.path.exists(os.path.join(out, name + '.webp')):
                    os.remove(os.path.join(out, name + '.webp'))
                continue
            warn('screens/%s.png is missing: phone-day.png stands in' % name)
            src = fallback
        if not os.path.exists(src):
            sys.exit('screens/phone-day.png is missing: nothing to stand in')
        w, h = dimensions(src)
        webp(src, os.path.join(out, name + '.webp'), (width, round(width * h / w / 2) * 2), 84, '-m', '6', '-sharp_yuv')
        made[name] = {'file': name + '.webp'}
        mean[name] = luma(src)
    return made, mean


def main():
    home = os.path.expanduser('~/inspyx-lanes/site-film')
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--seq', default=os.path.join(home, 'seq'))
    ap.add_argument('--screens', default=os.path.join(home, 'screens'))
    args = ap.parse_args()
    old = read_config()
    had = {s['id']: s for s in old.get('shots', [])}
    made, mean = screens(args.screens)
    shots = []
    for shot, meta, subjects in SHOTS:
        e = dict(had.get(shot) or dict(meta, id=shot, frames={}, keys={}))
        if meta.get('device'):
            e['device'] = meta['device']
        for side in SIZES:
            clip = import_clip(args.seq, side, shot) if shot == 'leave' else None
            if clip:
                e['frames'] = dict(e['frames'], **{side: 1})
                e['keys'] = dict(e['keys'], **{side: clip[0]})
                e['clip'] = dict(e.get('clip') or {}, **{side: clip[1]})
                continue
            frames = frames_of(args.seq, side, shot)
            if frames is None:
                continue
            keys = import_shot(side, shot, subjects, meta.get('device'), frames)
            # how bright the screen stands in the render, against the app's own picture of it
            first = {'phone': 'phone-day', 'tablet': 'tablet-1', 'attic': 'attic-camera'}.get(meta.get('device'))
            for key in keys:
                png = key.pop('_png', None)
                if png:
                    q = key['quad']
                    ratio = luma(png, [q[i:i + 2] for i in (0, 2, 4, 6)]) / max(1, mean[first])
                    key['lum'] = [round(max(0.95, min(1, ratio)), 3)]
            e['frames'] = dict(e['frames'], **{side: len(keys)})
            e['keys'] = dict(e['keys'], **{side: keys})
            if e.get('clip'):
                e['clip'].pop(side, None)
                if not e['clip']:
                    del e['clip']
        if set(e['frames']) == set(SIZES):
            shots.append(e)
        else:
            warn('%s has no pictures for both layouts yet: left out' % shot)
    film = {'v': '', 'base': '/assets/film/', 'sets': {'wide': {'size': [1280, 720], 'align': [0.5, 0.6]},
                                                       'phone': {'size': [780, 1690], 'align': [0.5, 1]}},
            'screens': made, 'shots': shots}
    h = hashlib.sha256(json.dumps(film, sort_keys=True).encode())
    for path in sorted(glob.glob(os.path.join(FILM, '*', '*.webp'))):
        h.update(open(path, 'rb').read())
    film['v'] = v = h.hexdigest()[:8]
    body = json.dumps({k: film[k] for k in ('v', 'base', 'sets', 'screens')}, separators=(',', ':'))[:-1]
    lines = []
    for s in shots:
        rest = json.dumps({k: s[k] for k in s if k != 'keys'}, separators=(',', ':'))[:-1]
        sides = ','.join('\n "%s":[\n  %s]' % (side, ',\n  '.join(json.dumps(k, separators=(',', ':')) for k in s['keys'][side])) for side in SIZES)
        lines.append(rest + ',"keys":{' + sides + '}}')
    with open(os.path.join(FILM, 'config.js'), 'w') as fh:
        fh.write(HEADER + 'window.__gwFilm = ' + body + ',"shots":[\n' + ',\n'.join(lines) + '\n]};\n')
    index = os.path.join(ROOT, 'coming-soon', 'index.html')
    page = open(index).read()
    open(index, 'w').write(re.sub(r'(/assets/film/[^"\s]*?\?v=)[\w.-]+', lambda m: m.group(1) + v, page))
    print('version ' + v)


HEADER = """/* The home page film's pictures, read by assets/home.js (the player). Written by tools/film_import.py from the renders:
   run it again rather than editing this. Under `keys`, per layout and frame: `at` 0 to 1 along the shot; `focus` [x, y,
   size] the camera's subject (it lines neighbouring frames up); `quad` the lit screen's corners (top left, top right,
   bottom right, bottom left) and `lum` its brightness; the other names are points the live cards hang from. All as
   fractions of the picture. On phones `top` and `ground` are the colours of the picture's top and last rows, which the
   page puts beyond its edges. `from`/`to` are [scene, px into its stretch]; `still` the one picture for motion off or
   data saving; `device` whose app screens (`screens`) go on the glass. */
"""

if __name__ == '__main__':
    main()

"""The attic's pictures are rendered with a screen inside the man's phone (his day, the camera, the marked photo).  The
page lays the live screen over it, but that fades in with the picture, so the old one showed through.  This paints the
inspection screen (tools/scenes/screens/attic-open.png) onto the glass in the picture itself, at the corners the render
gives, so every picture of him shows that and nothing else.  film_import.py calls it on the attic's pictures; run it
alone to repaint them from the renders:  python3 tools/attic_screen.py <renders folder, with wide/ and phone/>"""
import json, math, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCREEN = os.path.join(ROOT, 'tools', 'scenes', 'screens', 'attic-open.png')


def raw(path, size=None):
    if size is None:
        out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path])
        size = tuple(int(v) for v in out.decode().strip().split(',')[:2])
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-vf', 'scale=%d:%d:flags=lanczos' % size,
                                    '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
    return bytearray(data), size


def solve(rows):
    n = len(rows)
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(rows[r][c]))
        rows[c], rows[p] = rows[p], rows[c]
        for r in range(n):
            if r != c:
                k = rows[r][c] / rows[c][c]
                rows[r] = [a - k * b for a, b in zip(rows[r], rows[c])]
    return [rows[i][n] / rows[i][i] for i in range(n)]


def paint(src, quad, dst):
    """src with the screen laid on the quad (top left, top right, bottom right, bottom left, 0 to 1), written to dst."""
    pic, (w, h) = raw(src)
    pts = [(x * w, y * h) for x, y in quad]
    rows = []
    for (x, y), (u, v) in zip(pts, [(0, 0), (1, 0), (1, 1), (0, 1)]):        # picture to screen
        rows.append([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
        rows.append([0, 0, 0, x, y, 1, -v * x, -v * y, v])
    a, b, c, d, e, f, g, k = solve(rows)
    side = lambda i, j: math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1])
    wide, tall = (side(0, 1) + side(3, 2)) / 2, (side(0, 3) + side(1, 2)) / 2
    scr, (sw, sh) = raw(SCREEN, (int(round(wide * 2)), int(round(tall * 2))))
    ru, rv, lit, n = 0.11, 0.11 * wide / tall, 0.97, 3                       # the page's own rounded corners and light
    for py in range(max(0, int(min(p[1] for p in pts))), min(h, int(max(p[1] for p in pts)) + 2)):
        for px in range(max(0, int(min(p[0] for p in pts))), min(w, int(max(p[0] for p in pts)) + 2)):
            total, hits = [0.0, 0.0, 0.0], 0
            for i in range(n * n):
                x, y = px + (i % n + 0.5) / n, py + (i // n + 0.5) / n
                z = g * x + k * y + 1
                u, v = (a * x + b * y + c) / z, (d * x + e * y + f) / z
                if not (0 <= u <= 1 and 0 <= v <= 1):
                    continue
                du, dv = max(0, ru - min(u, 1 - u)) / ru, max(0, rv - min(v, 1 - v)) / rv
                if du * du + dv * dv > 1:
                    continue
                at = (min(sh - 1, int(v * sh)) * sw + min(sw - 1, int(u * sw))) * 3
                for ch in range(3):
                    total[ch] += scr[at + ch] * lit
                hits += 1
            if hits:
                at = (py * w + px) * 3
                for ch in range(3):
                    pic[at + ch] = int(round((total[ch] + pic[at + ch] * (n * n - hits)) / (n * n)))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (w, h), '-i', '-',
                    '-frames:v', '1', dst], input=bytes(pic), check=True)


def seen(quad):
    return quad and min(x for x, y in quad) < 1 and min(y for x, y in quad) < 1


if __name__ == '__main__':
    import film_import as F
    renders = sys.argv[1]
    for side in F.SIZES:
        d = json.load(open(os.path.join(renders, side, 'attic.json')))
        for k, f in enumerate(d['frames']):
            out = os.path.join(F.FILM, side, 'attic-%02d.webp' % k)
            if not os.path.exists(out) or not seen(f.get('quad')):
                continue
            png = os.path.join(renders, side, 'attic-%02d.png' % f['n'])
            tmp = os.path.join(F.tempfile.gettempdir(), 'attic-%s-%d.png' % (side, k))
            paint(png, f['quad'], tmp)
            F.webp(tmp, out, None, F.REST_Q)
            os.remove(tmp)
            print(side, k, os.path.getsize(out))

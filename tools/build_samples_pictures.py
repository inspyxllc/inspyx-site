# The pictures on gablewalk.com/samples: for each form, a photo from its own sample and the first page of its own PDF.
# Run it after tools/build_sample_report.py. Needs Pillow and poppler (pdftoppm).
# The two of the home inspection (computer.webp, phone.webp) are pictures of /sample itself in a browser, 1280 x 800
# and 390 x 800: take them again when the report's look or its first screen changes.
# usage: python3 tools/build_samples_pictures.py     writes coming-soon/assets/samples/
import os, subprocess, tempfile
from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FROM, OUT = os.path.join(HERE, 'coming-soon', 'sample-public'), os.path.join(HERE, 'coming-soon', 'assets', 'samples')
PHOTOS = {'florida-4-point': '2-right-panel-with-its-cover-off.jpg',
          'florida-wind-mitigation': '5-concrete-tile-rear-slope.jpg', 'texas': 'front.jpg'}

os.makedirs(OUT, exist_ok=True)
for form, photo in PHOTOS.items():
    im = Image.open(os.path.join(FROM, form, photo)).convert('RGB')
    im.thumbnail((800, 800), Image.LANCZOS)
    im.save(os.path.join(OUT, form + '.webp'), quality=78, method=6)
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['pdftoppm', '-f', '1', '-l', '1', '-r', '60', '-png', '-singlefile',
                        os.path.join(FROM, form, 'report.pdf'), os.path.join(d, 'page')], check=True)
        page = Image.open(os.path.join(d, 'page.png')).convert('RGB')
        page.save(os.path.join(OUT, form + '-page.webp'), quality=80, method=6)
    print(form, im.size, page.size)

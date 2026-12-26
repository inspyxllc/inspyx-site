# The public sample report (gablewalk.com/sample, /sample/<booking name>): one full inspection of a real house, made by
# the app itself. The app repo's test/src/shell/full_sample_report_test.dart writes the inspection, prints its PDF and
# publishes it to the report function on that machine; it leaves a folder with page.json (what a client's page is
# given), files/ (its photos) and report.pdf. This turns that folder into the files the public page reads.
# usage: python3 tools/build_sample_report.py <that folder>              writes coming-soon/sample-public/
#        python3 tools/build_sample_report.py <that folder> <form>       writes coming-soon/sample-public/<form>/
# The forms are the samples of the state forms (test/src/shell/form_samples_test.dart in the app repo makes them):
# florida-4-point, florida-wind-mitigation and texas. sample.js opens them as /sample?r=<form>.
# The company and the inspector become {{company}} and {{inspector}} (sample.js puts the visitor's inspector in), the
# report says that it is a sample, and every page of the PDF says so too. Needs Pillow, pypdf and reportlab.
import io, json, os, re, sys
from PIL import Image
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'coming-soon', 'sample-public')
STANDARDS = ('This is a sample. The people and the address in it are made up, and some details were added. '
             'This is a visual inspection of readily accessible areas and is not technically exhaustive.')
FORMS = {'florida-4-point': 'Sample 4-Point Inspection', 'florida-wind-mitigation': 'Sample Wind Mitigation Inspection',
         'texas': 'Sample Texas Home Inspection'}
PDF_LINE = 'Sample report. The people and the address are made up.'
THUMB = 480


def names(report):
    """Every photo's file name, from its words: 1-1-raised-edge, front, 6-loft-vents."""
    out = {report['cover']['photo']: 'front'}
    if report['signature']['image']:
        out[report['signature']['image']] = 'signature'

    def add(number, photo):
        words = re.sub(r'[^a-z0-9]+', '-', photo['caption'].lower()).strip('-')
        name = '-'.join((number.replace('.', '-') + '-' + words).split('-')[:7])
        base, n = name, 2
        while name in out.values():
            name, n = base + '-' + str(n), n + 1
        out.setdefault(photo['file'], name)

    for s in report['sections']:
        for item in s['items']:
            for p in item['photos']:
                add(s['number'], p)
            for f in item['findings']:
                for p in f['photos']:
                    add(f['number'], p)
    return out


def stamped(path, height=14):
    """The PDF with one small line on every page that says it is a sample, height points up: under the form's own
    last line, which on the Texas form is lower than on the others."""
    out = PdfWriter(clone_from=path)
    for page in out.pages:
        w, layer = float(page.mediabox.width), io.BytesIO()
        c = canvas.Canvas(layer, pagesize=(w, float(page.mediabox.height)))
        c.setFont('Helvetica', 7.5)
        c.setFillGray(0.42)
        c.drawCentredString(w / 2, height, PDF_LINE)
        c.save()
        page.merge_page(PdfReader(layer).pages[0])
    out.add_metadata({'/Title': 'Sample inspection report'})
    done = io.BytesIO()
    out.write(done)
    return done.getvalue()


def main(folder, form=None):
    out = os.path.join(OUT, form) if form else OUT
    at = '/sample-public/' + (form + '/' if form else '')
    title = FORMS[form] if form else 'Sample Inspection Report'
    page = json.load(open(os.path.join(folder, 'page.json'), encoding='utf-8'))
    report = page['report']
    named = names(report)
    company, inspector = report['cover']['inspector']['company'], report['cover']['inspector']['name']
    # The home inspection's files sit beside the forms' folders: those stay.
    os.makedirs(out, exist_ok=True)
    for old in os.listdir(out):
        if os.path.isfile(os.path.join(out, old)):
            os.remove(os.path.join(out, old))
    files = {}
    for file, name in named.items():
        data = open(os.path.join(folder, 'files', file + '-url'), 'rb').read()
        im = Image.open(io.BytesIO(data))
        ext = '.png' if im.format == 'PNG' else '.jpg'
        open(os.path.join(out, name + ext), 'wb').write(data)
        entry = {'url': at + name + ext}
        if ext == '.jpg':
            small = im.convert('RGB')
            small.thumbnail((THUMB, THUMB), Image.LANCZOS)
            small.save(os.path.join(out, name + '-small.jpg'), quality=80, optimize=True, progressive=True)
            entry['thumb'] = at + name + '-small.jpg'
        files['sample-' + name] = dict(entry, w=im.width, h=im.height)
    report.update(report_id='sample', report_number='SAMPLE', standards=STANDARDS)
    answer = {'state': 'open', 'sample': True, 'published_at': page['published_at'], 'report': report, 'files': files,
              'media': {}, 'pdf': {'url': at + 'report.pdf', 'name': title + '.pdf'}}
    text = json.dumps(answer, ensure_ascii=False, separators=(',', ':'))
    for file, name in named.items():
        text = text.replace(file, 'sample-' + name)
    text = text.replace(company, '{{company}}').replace(inspector, '{{inspector}}')
    if re.search(r'[0-9a-f]{64}|localhost', text):
        raise SystemExit('a private name or address was left in the report')
    open(os.path.join(out, 'report.json'), 'w', encoding='utf-8').write(text + '\n')
    open(os.path.join(out, 'report.pdf'), 'wb').write(stamped(os.path.join(folder, 'report.pdf'), 5 if form == 'texas' else 14))
    print(len(files), 'pictures,', sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out) if '.' in f) // 1024, 'KB')


if __name__ == '__main__':
    if len(sys.argv) not in (2, 3) or (len(sys.argv) == 3 and sys.argv[2] not in FORMS):
        raise SystemExit('usage: python3 tools/build_sample_report.py <folder with page.json, files/ and report.pdf> [' + '|'.join(FORMS) + ']')
    main(*sys.argv[1:])

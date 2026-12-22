# Marks a page's tables so /assets/marketing.css can show each row as a card on a phone: class "stack" on the table and,
# on each body cell, data-label with its column's heading. A table with no thead takes its labels from the first row
# (class "stack-labels", hidden on a phone). Adds no words; running it again changes nothing.
import html, re
def _words(cell): return ' '.join(html.unescape(re.sub(r'<[^>]+>', '', cell)).split())
def _cells(row): return re.findall(r'<t[hd]\b[^>]*>(.*?)</t[hd]>', row, re.S)
def _label(row, labels):
    n = [-1]
    def cell(m):
        n[0] += 1
        tag = m.group(0)
        if 'data-label=' in tag or n[0] >= len(labels): return tag
        return tag[:-1] + ' data-label="%s">' % html.escape(labels[n[0]], quote=True)
    return re.sub(r'<t[hd]\b[^>]*>', cell, row)
def _table(m):
    t = m.group(0)
    head = re.search(r'<thead\b.*?</thead>', t, re.S)
    rows = list(re.finditer(r'<tr\b[^>]*>.*?</tr>', t, re.S))
    first = head.group(0) if head else rows[0].group(0)
    labels = [_words(c) for c in _cells(first)]
    out, at = [], 0
    for i, r in enumerate(rows):
        row = r.group(0)
        if head and head.start() <= r.start() < head.end(): continue
        if not head and i == 0:
            if 'stack-labels' not in row: row = row.replace('<tr', '<tr class="stack-labels"', 1)
        else: row = _label(row, labels)
        out.append(t[at:r.start()] + row); at = r.end()
    t = ''.join(out) + t[at:]
    start = t[:t.index('>') + 1]
    if 'stack' not in start:
        assert 'class=' not in start, start
        t = '<table class="stack"' + t[len('<table'):]
    return t
def stack(page): return re.sub(r'<table\b.*?</table>', _table, page, flags=re.S)

"""Build a Slides-type deck (project/deck.json, deck.css, slides/*.html) from the HTML deck.

Usage: python3 build_slides.py OUTDIR --deck out/ch12.html --title 'EE 304 · Ch. 1–2' --prefix c12 [--svgpath] [--only 1,33,36]
Needs: Google Chrome, pdftocairo (poppler). Reads ../out/fourier-series.html.
Fonts: FACES below names the uploaded TeX Gyre Pagella files by their /_blob/ ids.
"""
import json, re, subprocess, sys, datetime, html, hashlib
from pathlib import Path

HERE = Path(__file__).resolve().parent
arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d   # named option
DECK = (HERE.parent / arg('--deck')).resolve()                  # built deck page
TITLE, PREFIX = arg('--title'), arg('--prefix')                 # deck title, slide id prefix
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
MAXSVG = 52 * 1024                                   # Slides' limit for one drawing
SVGDIR = 'project/ds/figs/assets/' if '--svgpath' in sys.argv else None   # drawings as deck files, shown by path
PLAIN = '--plain' in sys.argv                                    # plain warm-white ground, no grid paper
THEME = arg('--theme')                                           # 'tedu': navy, warm light, red and gold
LIGHT = '--light' in sys.argv                                    # tedu theme without dark grounds
ACAD = '--acad' in sys.argv                                      # tedu light, textbook look: white ground, ruled footer with section and n / N
FOOT = arg('--foot', '')                                         # footer text at the bottom left

out = Path(sys.argv[1]).resolve()
only = None
if '--only' in sys.argv:
    only = sys.argv[sys.argv.index('--only') + 1].split(',')
work = out / '_work'
work.mkdir(parents=True, exist_ok=True)

# 1. the print copy (all steps shown, interactive states expanded), plus the converter
subprocess.run([sys.executable, str(HERE.parent / 'toprint.py'), str(DECK), str(work / 'base.html')], check=True)
base = (work / 'base.html').read_text()
conv = (HERE / 'conv.js').read_text()
for mode in ('dump', 'print'):
    cfg = json.dumps({'mode': mode, 'only': only})
    page = base.replace('</body>', f'<script>window.CONV={cfg};\ndocument.body.offsetHeight;  // start web-font loads, then measure once they are in\ndocument.fonts.ready.then(() => {{\n{conv}\n}});</script></body>')
    (work / f'{mode}.html').write_text(page)

def chrome(*args):
    """Run headless Chrome on one of the work pages."""
    return subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-pdf-header-footer',
                           '--run-all-compositor-stages-before-draw', '--virtual-time-budget=30000', *args],
                          capture_output=True, text=True, check=True).stdout

# 2. slide markup and the list of drawings
dom = chrome('--dump-dom', (work / 'dump.html').as_uri())
m = re.search(r'<script type="application/json" id="convout">(.*?)</script>', dom, re.S)
data = json.loads(html.unescape(m.group(1)) if '&quot;' in m.group(1) else m.group(1))
slides, graphics = data['slides'], data['graphics']
print(f'{len(slides)} slides, {len(graphics)} drawings')

# 3. every drawing on its own PDF page, then to SVG with glyphs as paths
chrome(f'--print-to-pdf={work / "g.pdf"}', (work / 'print.html').as_uri())
pages = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', str(work / 'g.pdf')], capture_output=True, text=True).stdout).group(1))
assert pages == len(graphics), f'{pages} PDF pages for {len(graphics)} drawings'

def num(m):
    """Round a coordinate to one decimal (0.1 pt: invisible at slide size)."""
    v = float(m.group(0))
    s = f'{v:.1f}'.rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s

def rdp(pts, eps):
    """Ramer-Douglas-Peucker: drop points within eps of the line through their neighbours."""
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1; L = (dx * dx + dy * dy) ** .5 or 1e-9
        far, d = -1, eps
        for k in range(a + 1, b):
            dd = abs(dy * (pts[k][0] - x1) - dx * (pts[k][1] - y1)) / L
            if dd > d: far, d = k, dd
        if far >= 0:
            keep[far] = True; stack += [(a, far), (far, b)]
    return [p for p, k in zip(pts, keep) if k]

def thin(m):
    """Simplify a long polyline path (M x y L x y ...), the sampled curves."""
    d = m.group(1)
    if not re.fullmatch(r'[\sMLZ\d.\-]+', d) or d.count('L') < 40:
        return m.group(0)
    out = []
    for sub in re.findall(r'M[^M]*', d):            # each subpath (dashes are many small ones)
        closed = 'Z' in sub
        xy = [tuple(map(float, p.split())) for p in re.split(r'[MLZ]', sub) if p.strip()]
        xy = rdp(xy, 0.12)
        out.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in xy) + ('Z' if closed else ''))
    return 'd="' + ''.join(out) + '"'

def circles(s):
    """A closed all-curve path with a square outline is a dot: write it as <circle>."""
    def one(m):
        dm = re.search(r' d="([^"]*)"', m.group(1))
        if not dm:
            return m.group(0)
        attrs, d = m.group(1).replace(dm.group(0), ''), re.sub(r'Z\s*M[-\d. ]+$', 'Z', dm.group(1))  # cairo's trailing moveto
        if not d.startswith('M') or d.count('M') != 1 or 'L' in d or d.count('C') < 4:   # one closed curve, no lines
            return m.group(0)
        v = [float(x) for x in re.findall(r'-?\d+(?:\.\d+)?', d)]
        xs, ys = v[0::2], v[1::2]
        w, h = max(xs) - min(xs), max(ys) - min(ys)
        if abs(w - h) > 0.4 or w > 40:
            return m.group(0)
        return f'<circle{attrs} cx="{(max(xs)+min(xs))/2:.1f}" cy="{(max(ys)+min(ys))/2:.1f}" r="{w/2:.1f}"/>'
    return re.sub(r'<path((?: [a-z-]+="[^"]*")*)/>', one, s)

def group_runs(s):
    """Runs of sibling shapes with the same attributes share one <g> carrying them."""
    tok = re.compile(r'<(path|circle)((?: [a-z-]+="[^"]*")*)/>')
    out, i = [], 0
    for run in re.finditer(r'(?:<(?:path|circle)(?: [a-z-]+="[^"]*")*/>){3,}', s):
        out.append(s[i:run.start()]); i = run.end()
        items = [(m.group(1), m.group(2)) for m in tok.finditer(run.group(0))]
        def split(a):  # geometry stays on the shape, paint and transform move to the group
            geo = ' '.join(re.findall(r'(?:d|cx|cy|r)="[^"]*"', a))
            rest = re.sub(r' (?:d|cx|cy|r)="[^"]*"', '', a)
            return geo, rest
        k = 0
        while k < len(items):
            geo, rest = split(items[k][1]); j = k + 1
            while j < len(items) and split(items[j][1])[1] == rest: j += 1
            shapes = ''.join(f'<{items[q][0]} {split(items[q][1])[0]}/>' for q in range(k, j))
            out.append(f'<g{rest}>{shapes}</g>' if j - k > 1 and rest else
                       ''.join(f'<{items[q][0]}{items[q][1]}/>' for q in range(k, j)))
            k = j
    out.append(s[i:])
    return ''.join(out)

def clean_svg(path, n, w, h, label):
    """pdftocairo SVG -> one self-contained drawing for a slide."""
    s = path.read_text()
    s = re.sub(r'<\?xml[^>]*\?>\s*', '', s)
    assert '<text' not in s and '<image' not in s, f'drawing {n} holds text or an image'
    s = re.sub(r'<rect [^>]*fill="rgb\(100%, 100%, 100%\)"[^>]*/>', '', s)                     # white page fill
    s = re.sub(r'id="([^"]+)"', lambda m: f'id="g{n}-{m.group(1)}"', s)          # ids unique per slide
    s = re.sub(r'href="#([^"]+)"', lambda m: f'href="#g{n}-{m.group(1)}"', s)
    s = re.sub(r'url\(#([^)]+)\)', lambda m: f'url(#g{n}-{m.group(1)})', s)
    s = re.sub(r'd="([^"]*)"', thin, s)                                           # fewer curve points
    s = re.sub(r'rgb\(([\d.]+)%,\s*([\d.]+)%,\s*([\d.]+)%\)',                      # rgb(%) -> #rrggbb
               lambda m: '#' + ''.join(f'{round(float(v) * 2.55):02x}' for v in m.groups()), s)
    s = re.sub(r' (fill-opacity|stroke-opacity)="1"| fill-rule="nonzero"| stroke-miterlimit="10"', '', s)  # default attributes
    s = re.sub(r'( (?:d|x|y|cx|cy|r|width|height)=")([^"]*)"',                     # shorter numbers, never inside a transform
               lambda m: m.group(1) + re.sub(r'-?\d+\.\d+', num, m.group(2)) + '"', s)
    s = re.sub(r'd="([^"]*)"', lambda m: 'd="' + re.sub(r'\s*([MLCZ])\s*', r'\1', m.group(1)).strip() + '"', s)  # compact paths
    s = re.sub(r'>\s+<', '><', s)
    s = re.sub(r'<path([^>]*?)\s*/>', r'<path\1/>', s)
    head_, sep, body_ = s.partition('</defs>')                                     # glyph outlines in <defs> stay as they are
    s = head_ + sep + group_runs(circles(body_)) if sep else group_runs(circles(s))  # dots and shared paint
    prev = None
    while prev != s:                                                               # neighbouring glyph groups with one paint merge
        prev = s
        s = re.sub(r'(<g( [^>]*)>((?:<use[^>]*/>)+))</g><g\2>', r'\1', s)
    vb = f'0 0 {w * 0.75:.2f} {h * 0.75:.2f}'                                     # the drawing sits at the page origin; crop to it
    head = (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
            f'width="{w}" height="{h}" viewBox="{vb}" aria-label="{html.escape(label, quote=True)}">')
    s = re.sub(r'<svg[^>]*>', lambda _: head, s, count=1)                         # a function: labels hold backslashes
    s = re.sub(r'>\s+<', '><', s).strip()
    return s

svgs = {}
for g in graphics:
    n = g['n']
    p = work / f'g{n}.svg'
    subprocess.run(['pdftocairo', '-svg', '-f', str(n + 1), '-l', str(n + 1), str(work / 'g.pdf'), str(p)], check=True)
    svgs[n] = clean_svg(p, n, g['w'], g['h'], g['label'])
# every drawing is also written as its own .svg file; the editor stops reading a deck whose slides
# hold too many glyph references, so an uploaded drawing is shown by <img> (svgassets.json: hash -> url)
assetmap = json.loads((HERE / 'svgassets.json').read_text()) if (HERE / 'svgassets.json').exists() else {}
(out / 'svg').mkdir(exist_ok=True)
svgneed = []
for n, s in svgs.items():
    if s.startswith('<img '):
        continue
    s = s.replace(f'g{n}-', '')                                        # a file of its own needs no id prefix, so equal drawings share one
    h = hashlib.sha256(s.encode()).hexdigest()[:16]                    # the file name is the drawing's hash
    f = out / 'svg' / f'{h}.svg'
    f.write_text(s)
    url = SVGDIR + f'{h}.svg' if SVGDIR else assetmap.get(h)           # sent with the deck, or uploaded
    if url:                                                            # the slide shows it as a picture
        w = re.search(r' width="([\d.]+)"', s).group(1)
        hh = re.search(r' height="([\d.]+)"', s).group(1)
        svgs[n] = f'<img src="{url}" alt="{html.escape(graphics[n]["label"], quote=True)}" style="width:{w}px;height:{hh}px">'
    else:
        svgneed.append(str(f))
print('SVG files still to upload:', len(svgneed))
big = {n: len(s.encode()) for n, s in svgs.items() if not s.startswith('<img ') and len(s.encode()) > MAXSVG}
print('drawings over 52 KB:', big or 'none')
# a drawing past the limit goes in as a 2x PNG; its uploaded url is looked up by the start of its words in pngs.json
pngmap = json.loads((HERE / 'pngs.json').read_text()) if (HERE / 'pngs.json').exists() else {}
need = []
for n in big:
    g = graphics[n]
    png = out / 'png' / f'g{n}.png'
    png.parent.mkdir(exist_ok=True)
    subprocess.run(['pdftocairo', '-png', '-transp', '-r', '192', '-f', str(n + 1), '-l', str(n + 1), '-x', '0', '-y', '0',
                    '-W', str(round(g['w'] * 2)), '-H', str(round(g['h'] * 2)), '-png', '-singlefile',
                    str(work / 'g.pdf'), str(png.with_suffix(''))], check=True)
    url = next((u for k, u in pngmap.items() if g['label'].startswith(k)), None)    # keys are label prefixes
    if url:
        svgs[n] = f'<img src="{url}" alt="{html.escape(g["label"], quote=True)}" style="width:{g["w"]}px;height:{g["h"]}px;object-fit:contain">'
    else:
        need.append(str(png))
print('PNGs still to upload:', need or 'none')

# 4. slide files
GRID = ''.join(f'<rect x="{48*k-1}" y="0" width="1.5" height="1080"/>' for k in range(41)) + \
       ''.join(f'<rect x="0" y="{48*k-1}" width="1920" height="1.5"/>' for k in range(23))
GRIDSVG = (f'<svg aria-label="grid paper" style="position:absolute;left:0;top:0" width="1920" height="1080" viewBox="0 0 1920 1080" '
           f'xmlns="http://www.w3.org/2000/svg"><g fill="#e7ebef">{GRID}</g></svg>')

def place(m):
    """Swap a placeholder for its drawing, keeping the placeholder's style."""
    n = int(m.group(1))
    if svgs[n].startswith('<img '):                                                # a PNG fallback: merge the two styles
        return svgs[n].replace('style="', f'style="{m.group(2)};', 1)
    return svgs[n].replace('<svg ', f'<svg style="{m.group(2)}" ', 1)

(out / 'project' / 'slides').mkdir(parents=True, exist_ok=True)
order, sections, last_title = [], {}, None
for sl in slides:
    pg = sl['pg']
    sid = 'cover' if sl['cover'] else PREFIX + '-' + (pg.replace(' · ', '-').replace('/', 'of') or 'x')
    sid = re.sub(r'[^A-Za-z0-9_-]', '-', sid)
    order.append(sid)
    if sl['title'] != last_title and sl['title']:
        sections[f's{len(sections) + 1}'] = {'description': sl['title'].rstrip(':'), 'start': sid}
        last_title = sl['title']
    body = re.sub(r'<svg data-g="(\d+)" style="([^"]*)"></svg>', place, sl['html'])
    pad = sl['pad']
    notes = f"<aside>{html.escape(sl['notes'][:4000])}</aside>" if sl.get('notes') else ''   # speaker notes: the slide's last child
    dark = sl.get('dark')                                          # section opener or summary: dark ground
    bg = '#1b2433' if dark else ('#fbfaf6' if PLAIN else '#fdfdfb')   # slide ground colour
    grid = '' if (dark or PLAIN) else GRIDSVG                      # grid paper only on the default ground
    pgc = '#a9b4c4' if dark else '#5c6670'                         # page-number colour
    if THEME == 'notebook':                                        # one cream paper with faint grid for every slide
        bg = '#fbf8ef'; grid = GRIDSVG; pgc = '#5c6670'
    if THEME == 'tedu':                                            # navy dark slides, warm light and tinted grounds
        if LIGHT:                                                  # projector-friendly: no dark grounds
            bg = '#eaecf4' if dark else '#f6f5f0'; grid = ''; pgc = '#4e5370'
        else:
            bg = '#292e6f' if dark else ('#eaecf4' if sl.get('tint') else '#f6f5f0'); grid = ''
            pgc = '#c9cce4' if dark else '#4e5370'
    pgnum = '' if sl['cover'] else f'<p style="position:absolute;right:128px;bottom:52px;width:300px;text-align:right;font-family:\'Atkinson Hyperlegible\', Arial, sans-serif;font-size:26px;color:{pgc}">{html.escape(pg)}</p>'
    FF = "\'Atkinson Hyperlegible\', Arial, sans-serif" if THEME == 'notebook' else "\'Source Sans 3\', Arial, sans-serif"   # footer face
    if THEME in ('tedu', 'notebook') and not sl['cover']:                         # one footer row: course name left, page right
        pgnum = (f'<div style="position:absolute;left:128px;bottom:56px;width:1664px;display:flex;justify-content:space-between;'
                 f'font-family:{FF};font-size:24px;color:{pgc}"><p style="font-size:24px">{html.escape(FOOT)}</p>'
                 f'<p style="font-size:24px">{html.escape(pg)}</p></div>')
    if ACAD and THEME == 'tedu':                                   # white ground, pale tint for openers and examples
        bg = '#f2f4f9' if (dark or sl.get('tint')) else '#ffffff'
        if not sl['cover']:                                        # ruled footer: course left, section centre, n / N right
            pgnum = (f'<div style="position:absolute;left:128px;bottom:48px;width:1664px;display:grid;grid-template-columns:1fr auto 1fr;'
                     f'border-top:2px solid #d5d9e6;padding-top:14px;font-family:{FF};font-size:24px;color:#4e5370">'
                     f'<p style="font-size:24px">{html.escape(FOOT)}</p><p style="font-size:24px;color:#1f5fbf">{html.escape(sl["title"])}</p>'
                     f'<p style="font-size:24px;text-align:right">{html.escape(pg)} / {len(slides)}</p></div>')
    sec = (f'<section id="{sid}" lang="en" style="background:{bg};display:flex;flex-direction:column;'
           f'padding:{pad[0]}px {pad[1]}px {pad[2]}px {pad[3]}px">{grid}{body}{pgnum}{notes}</section>')
    (out / 'project' / 'slides' / f'{sid}.html').write_text(sec)
if 'cover' not in order:
    sections = {k: v for k, v in sections.items()}
if not sections or list(sections.values())[0]['start'] != order[0]:
    sections = {'s0': {'description': TITLE, 'start': order[0]}, **sections}

# 5. index and shared rules
faces = json.loads((HERE / 'faces.json').read_text())
if THEME == 'notebook':                                          # Caveat headings, Kalam pen notes, Atkinson text
    NF = 'https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Kalam:wght@400;700&family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&display=swap'
    faces = {'caveat': {'family': 'Caveat', 'href': NF}, 'kalam': {'family': 'Kalam', 'href': NF}, 'atkinson-hyperlegible': {'family': 'Atkinson Hyperlegible', 'href': NF}}
if THEME == 'tedu':                                              # Barlow headings, Source Sans 3 text
    TF = 'https://fonts.googleapis.com/css2?family=Barlow:ital,wght@0,500;0,600;0,700;1,600&family=Source+Sans+3:ital,wght@0,400;0,600;0,700;1,400;1,600&display=swap'
    faces = {}                                                   # only the two theme faces
    faces.update({'barlow': {'family': 'Barlow', 'href': TF}, 'source-sans-3': {'family': 'Source Sans 3', 'href': TF}})
index = {'v': 5, 'createdOnFiles': {'v': 1, 'at': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')},
         'lists': 'css', 'format': {'v': 1, 'shared': ['project/deck.css']},
         'title': TITLE, 'cover': order[0], 'order': order, 'sections': sections,
         'faces': faces, 'designSystems': []}
(out / 'project' / 'deck.json').write_text(json.dumps(index, ensure_ascii=False, indent=1))
(out / 'project' / 'deck.css').write_text(
    "body { font-family: 'Atkinson Hyperlegible', Arial, sans-serif; color: #1d2126; }\n"
    ".fragment { opacity: 0; transition: opacity .28s ease; }\n"
    ".fragment.visible { opacity: 1; }\n")
sizes = sorted(((len((out / 'project' / 'slides' / f'{s}.html').read_bytes()), s) for s in order), reverse=True)
print('largest slides (bytes):', sizes[:5])

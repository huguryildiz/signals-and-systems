"""Join a built Slides deck into one local page, as the Slides viewer lays it out.

Usage: python3 preview.py DECKDIR OUTDIR
Fragments are shown; TeX Gyre Pagella comes from the local TeX install.
"""
import json, shutil, sys
from pathlib import Path

deck, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
idx = json.loads((deck / 'project' / 'deck.json').read_text())
gyre = Path('/usr/local/texlive/2021/texmf-dist/fonts/opentype/public/tex-gyre')
for f in ('texgyrepagella-regular.otf', 'texgyrepagella-bold.otf'):
    shutil.copy(gyre / f, out / f)
links = ''.join(f'<link rel="stylesheet" href="{v["href"]}">' for v in idx['faces'].values() if 'href' in v)
css = """* { margin: 0 }
body { font: 32px/1.2 sans-serif; background:#888 }
body > section { width: 1920px !important; height: 1080px !important; overflow: hidden !important; box-sizing: border-box !important; position: relative; isolation: isolate; margin: 0 0 40px }
section[hidden], aside, noscript { display: none !important }
h1 { font-size: 96px; font-weight: 600 } h2 { font-size: 64px; font-weight: 600 } h3 { font-size: 44px; font-weight: 600 }
p, li, h1, h2, h3, td, th { overflow-wrap: break-word; text-wrap: pretty }
section > svg[aria-label="grid paper"] { z-index: -1 }  /* pinned before the flow: under it, as in Slides */
@font-face { font-family: 'TeX Gyre Pagella'; src: url(texgyrepagella-regular.otf) }
@font-face { font-family: 'TeX Gyre Pagella Bold'; src: url(texgyrepagella-bold.otf) }
"""
body = ''.join((deck / 'project' / 'slides' / f'{sid}.html').read_text() for sid in idx['order'])
body = body.replace('class="fragment"', 'class="fragment visible"')
page = (f'<!DOCTYPE html><html><head><meta charset="utf-8">{links}<style>{css}</style>'
        f'<style>{(deck / "project" / "deck.css").read_text()}</style></head><body>{body}</body></html>')
(out / 'index.html').write_text(page)
print(out / 'index.html')

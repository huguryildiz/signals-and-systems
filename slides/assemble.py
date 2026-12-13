"""Join template head, a chapter's slide body and figure script into one deck page.
Usage: python3 assemble.py src/ch12 "EE 304 · Ch. 1–2 Basic Concepts"   -> out/ch12.html (KaTeX still from CDN)"""
import sys, pathlib
here = pathlib.Path(__file__).parent
name, title = sys.argv[1], sys.argv[2]
src = here / name
head = (here / 'template_head.html').read_text().replace('TITLE', title)
tail = (here / 'template_tail.html').read_text()
body = (src.with_suffix('.body.html')).read_text()                       # the slides
figs = src.with_suffix('.figs.js')                                        # optional figure code
tail = tail.replace('/*FIGS*/', figs.read_text() if figs.exists() else '')
extra = '<style>.venn .rg{fill:#f4b4ad}.venn circle.o,.venn rect.o{fill:none;stroke:#1d2126;stroke-width:2.5}.venn text{font:400 22px Kalam,cursive;fill:#1d2126}.icol{flex:none;display:flex;flex-direction:column;align-items:center;gap:10px}.nrow{display:flex;gap:18px;align-items:center}:root{--green:#1769d6;--purple:#1769d6;--cyan:#fff16a}.cg,.cp{color:#1769d6}.katex{font-size:1.12em}.venn text{font-size:26px}.hd{flex-direction:column;gap:2px}.hd .eb{margin:0;font:400 28px/1.2 "Atkinson Hyperlegible",sans-serif;color:#5c6670;letter-spacing:.5px}.icol .sol{display:block;width:auto;height:auto;padding:17px 12px;border-radius:50%}</style>'
page = head + extra + '<body>\n<div id="vp">\n<div id="stage">\n' + body + tail
out = here / 'out'; out.mkdir(exist_ok=True)
(out / (src.name + '.html')).write_text(page)
print(out / (src.name + '.html'))

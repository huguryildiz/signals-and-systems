"""Write the slide body of one half of a chapter that is too large for one deck (512 files).
Usage: python3 split.py 1 a   -> src/c1a.body.html   (half b keeps the contents slide)"""
import re, sys, pathlib
here = pathlib.Path(__file__).parent
SPLIT = {'1': 4, '4': 3}                                     # parts in half a, per chapter
ch, half = sys.argv[1], sys.argv[2]
src = here / 'src'
secs = lambda t: re.findall(r'<section.*?</section>', t, flags=re.S)   # slides of a text
parts = sorted((src / f'ch{ch}').glob('part*.body.html'))              # chapter parts, in order
head = ''.join((src / n).read_text() for n in ('tedu.head.html', 'light.css.html', 'hybrid.css.html', 'acad.css.html'))
cover = (src / f'ch{ch}' / f'cover_{half}.html').read_text()           # this half's own cover
first = secs(parts[0].read_text())                                      # its [0] is the full cover, [1] the contents
if half == 'a':
    body = [s for p in parts[:SPLIT[ch]] for s in secs(p.read_text())][1:]          # drop the full cover
else:
    body = [first[1]] + [s for p in parts[SPLIT[ch]:] for s in secs(p.read_text())]  # contents, then the rest
out = src / f'c{ch}{half}.body.html'
out.write_text(head + cover + '\n' + '\n\n'.join(body) + '\n')
print(out, 1 + len(body), 'slides')

"""Write out/<name>.html: the deck with the repository's KaTeX 0.16.11 inlined (no CDN at view time)."""
import pathlib, sys
here = pathlib.Path(__file__).parent                      # slides/
src = here / sys.argv[1]                                  # deck source file
ktx = here.parent / 'build' / 'src'                       # vendored KaTeX
css = (ktx / '20_katex.css').read_text()                  # stylesheet with fonts as data: URIs
js = (ktx / '30_katex.js').read_text()                    # UMD build
html = src.read_text()
cdn_css = '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.11/katex.min.css">'
cdn_js = '<script src="https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.11/katex.min.js"></script>'
assert html.count(cdn_css) == 1 and html.count(cdn_js) == 1   # both tags present once
html = html.replace(cdn_css, '<style>' + css + '</style>')   # inline the stylesheet
html = html.replace(cdn_js, '<script>' + js.replace('</script', '<\\/script') + '</script>')  # inline the script
out = here / 'out'; out.mkdir(exist_ok=True)              # output folder
(out / src.name).write_text(html)                          # built page
print(out / src.name, len(html))

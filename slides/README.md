# EE 311 lecture slides

These are the sources of the EE 311 lecture slides. Each chapter of the handwritten lecture notes has one deck. The decks are published as Claude Slides artifacts. A one-slide index deck links to all of them.

The published artifact is the copy students open. This folder is the master copy: change a slide here, rebuild, and publish a new version of the same artifact so that its link stays the same.

## Layout

| Path | What it holds |
| --- | --- |
| `src/chN/part*.body.html` | The slides of chapter N, split into parts |
| `src/cN.figs.js` | Figure code for the chapter N deck |
| `src/tedu.head.html`, `src/*.css.html` | Fonts and the shared look (light, hybrid pen colours, academic style) |
| `src/tedu-logo.png` | University logo used on the covers |
| `assemble.py`, `inline.py`, `template_*.html` | Join a chapter into one HTML deck and inline its assets |
| `toprint.py`, `prev.sh`, `sheet.sh`, `shot.sh` | Render a deck to PDF, contact sheets or single-slide screenshots for checking |
| `conv/build_slides.py` | Convert a built HTML deck into the files of a Claude Slides artifact |
| `hub/project/` | The index deck: `deck.json`, `deck.css` and its single slide |

Generated files (`out/`, `src/cN.body.html`, `pdf/`) are not tracked. `NOTE_ERRORS.md`, the list of errors found in the handwritten notes, is kept locally and not tracked.

## Scope

A deck transfers the course's own lecture notes into this format. Errors in the notes are corrected and logged in `NOTE_ERRORS.md`, and figures are redrawn. A deck adds no worked example, derivation, proof or topic that the notes do not contain; a result the notes state without proof stays without proof. A notes page is split over several slides only when it does not fit on one.

Each chapter meets two targets, measured again after every change to its deck:

- Content: at least 75 % of the content slides (all slides except the cover, contents, section openers and summaries) have a direct counterpart on a notes page.
- Coverage: every notes page in the chapter's range has at least one slide.

## Build one chapter

Run from this folder. Replace `3` with the chapter.

```bash
cat src/tedu.head.html src/light.css.html src/hybrid.css.html src/acad.css.html src/ch3/part*.body.html > src/c3.body.html
python3 assemble.py src/c3 "EE 311 · Ch. 3"
python3 inline.py out/c3.html
./prev.sh c3
python3 conv/build_slides.py /tmp/deckc3 --deck out/c3.html --title "EE 311 · Ch. 3 · <Title>" --prefix c3 --svgpath --theme tedu --light --acad --foot "EE 311 · Signals and Systems"
```

`prev.sh` prints the deck to PDF in a temporary folder; `sheet.sh c3 1 9` then makes a 3×3 contact sheet of slides 1 to 9. Check for overflow below y ≈ 950, overlapping boxes and KaTeX errors.

## Chapters split into two decks

Chapters 1 and 4 are too large for one deck (512 files), so each is published as two decks, `(1/2)` and `(2/2)`. Their slides stay in `src/ch1/` and `src/ch4/`; each half has its own cover, `src/chN/cover_a.html` and `cover_b.html`. Build a half with `python3 split.py 1 a` in place of the `cat` line, then run the other steps with the name `c1a` (and `c1b`, `c4a`, `c4b`).

`build_slides.py` writes `project/deck.json`, `project/deck.css`, `project/slides/*.html` and the drawings as SVG files. Publish only the files that changed, in patch mode, to the existing artifact. A deck holds at most 512 files.

The drawings land in `svg/`, but slides refer to them as `project/ds/figs/assets/<name>.svg`: copy them there before publishing. The source cover has no logo; add the uploaded logo (`<img src="/_blob/<id>">`, top right) to the converted cover slide each time it is republished.

A transient Chrome failure in `build_slides.py` goes away on a retry.

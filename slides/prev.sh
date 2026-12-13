#!/bin/sh
# Print a built deck to PDF (all steps shown) and render pages as PNGs: prev.sh ch12
S=${TMPDIR:-/tmp}/slides_prev_ee311_$1; rm -rf $S; mkdir -p $S
python3 toprint.py out/$1.html $S/print.html
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-pdf-header-footer --virtual-time-budget=20000 --print-to-pdf=$S/deck.pdf "file://$S/print.html" >/dev/null 2>&1
pdftoppm -r 36 -png $S/deck.pdf $S/s
ls $S | wc -l

#!/bin/sh
# Contact sheet of preview PNGs via Chrome: sheet.sh ch12 FIRST LAST  (3x3 grid, 1920 wide)
S=${TMPDIR:-/tmp}/slides_prev_ee311_$1
pdftoppm -r 54 -f $2 -l $3 -png $S/deck.pdf $S/m >/dev/null
H="<html><body style='margin:0;background:#555;display:grid;grid-template-columns:repeat(3,640px);gap:0'>"
for f in $(ls $S/m-*.png | sort); do n=$(basename $f .png | sed 's/m-0*//'); H="$H<div style='position:relative'><img src='$f' width=640><b style='position:absolute;left:4px;top:2px;background:#ff0;font:16px sans-serif'>$n</b></div>"; done
echo "$H</body></html>" > $S/sheet.html
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=1920,1080 --screenshot=$S/sheet_$2.png "file://$S/sheet.html" >/dev/null 2>&1
rm $S/m-*.png; echo $S/sheet_$2.png

#!/bin/sh
# Screenshot slides N.. of an out/ deck: shot.sh out/ch12.html 2 3 4
f=$1; shift
for n in "$@"; do
 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=1920,1080 --virtual-time-budget=8000 --screenshot=${TMPDIR:-/tmp}/slides_shot$n.png "file://$PWD/$f#slide-$n" >/dev/null 2>&1
done

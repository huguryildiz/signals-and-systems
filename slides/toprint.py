# Build a print-only copy of the deck for PDF: every slide one 1920x1080 page, every step shown,
# and every state of an interactive figure on a page of its own.
# Usage: python3 toprint.py out/fourier-series.html print.html
#        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer \
#          --virtual-time-budget=20000 --print-to-pdf=out/Fourier_Series_slides.pdf "file://$PWD/print.html"
import sys, urllib.parse
src, dst = sys.argv[1], sys.argv[2]
s = open(src).read()

# page geometry, all steps visible, toolbar and on-screen hints hidden
css = '''<style id="printmode">
@page{size:1920px 1080px;margin:0}
html,body{height:auto!important;overflow:visible!important;background:#fff!important}
#vp{position:static!important;overflow:visible!important}
#stage{position:static!important;transform:none!important;width:1920px!important;height:auto!important;box-shadow:none!important;background:none!important;overflow:visible!important}
.slide{position:relative!important;inset:auto!important;display:flex!important;width:1920px;height:1080px;overflow:hidden;break-after:page;page-break-after:always;
 background:var(--paper) url("GRIDSVG") 0 0/1920px 1080px no-repeat}
.slide:last-of-type{break-after:auto;page-break-after:auto}
.slide::after{content:attr(data-pg);position:absolute;right:128px;bottom:52px;font-size:26px;color:var(--mute)}
.f{opacity:1!important;transition:none!important}
.ft,#bar,.cover .hint{display:none!important}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
</style>'''

# runs after the deck script: number the pages and expand interactive figures into one page per state
js = '''<script id="printstates">
{
const S=[...document.querySelectorAll('.slide')];
S.forEach((s,i)=>s.dataset.pg=i?String(i+1):'');      // deck numbering; the cover has none
const snap=sec=>sec.cloneNode(true);                     // a clone keeps the figure as currently drawn
const label=(group,n)=>group.forEach((p,k)=>p.dataset.pg=`${n} \\u00b7 ${k+1}/${group.length}`);
for(const sec of S){
  const ctl=sec.querySelector('.ctl');if(!ctl)continue;
  const chips=[...ctl.querySelectorAll('button.chip')];if(!chips.length)continue;
  const n=sec.dataset.pg,sel=chips.filter(b=>b.classList.contains('ch')),tog=chips.filter(b=>!b.classList.contains('ch'));
  if(!sel.length){
    // term toggles (all on by default): build up one term at a time, the full sum last
    tog.slice(1).forEach(b=>b.click());
    const pre=[snap(sec)];
    for(let i=1;i<tog.length-1;i++){tog[i].click();pre.push(snap(sec))}
    tog[tog.length-1].click();                            // back to all terms on
    pre.forEach(p=>sec.before(p));label([...pre,sec],n);
  }else{
    // choice chips: one page per value in order, then each extra toggle (envelope) on the middle value,
    // where samples and envelope are still told apart
    const post=[];
    for(let i=1;i<sel.length;i++){sel[i].click();post.push(snap(sec))}
    if(tog.length)sel[Math.floor(sel.length/2)].click();
    tog.forEach(b=>{b.click();post.push(snap(sec));b.click()});
    sel[0].click();                                       // the original page shows the first value
    let at=sec;post.forEach(p=>{at.after(p);at=p});label([sec,...post],n);
  }
}
}
</script>'''

assert s.count('</head>') == 1 and s.count('</body>') == 1
s = s.replace('</head>', css + '</head>')   # print styles last in <head> so they win
s = s.replace('</body>', js + '</body>')    # after the deck script, so the figures exist
# the paper grid as one vector image per page, so the PDF shows no tile seams
r = ''.join(f'<rect x="{48*k-1}" y="0" width="1.5" height="1080"/>' for k in range(41)) + \
    ''.join(f'<rect x="0" y="{48*k-1}" width="1920" height="1.5"/>' for k in range(23))
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080"><g fill="#e7ebef">{r}</g></svg>'
s = s.replace('GRIDSVG', 'data:image/svg+xml,' + urllib.parse.quote(svg))
open(dst, 'w').write(s)

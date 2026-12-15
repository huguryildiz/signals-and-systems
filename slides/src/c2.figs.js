/* ---------- Chapter 2 figures: each <svg class="fig"> carries its own plot spec ---------- */
{
const RED='#C8102E',NAVY='#292E6F',GOLD='#F6E3A1',BLUE='#1f6fb8',GREEN='#1E7B4F';
const col=c=>({r:RED,n:NAVY,y:GOLD,b:BLUE,g:GREEN})[c]||c||BLUE;           // short colour names
const fn=s=>new Function('t','const u=v=>v>=0?1:0;return '+s);             // curve given as an expression in t
document.querySelectorAll('svg.fig').forEach(svg=>{
  const d=JSON.parse(svg.dataset.spec),vb=svg.viewBox.baseVal,W=vb.width,H=vb.height;   // lay out in viewBox units
  const top=d.title?44:16,bot=d.nox?16:44,left=d.yt?62:18;                  // margins around the frame
  const h=H-top-bot,lv=(d.stems||[]).flatMap(s=>s.v.filter((v,i)=>s.lab&&s.lab[i]));   // frame height, labelled stem values
  const hi=Math.max(0,...lv),lo=Math.min(0,...lv);                          // highest and lowest labelled values
  for(let r=0;r<2;r++){                                                      // keep 34 units above and 36 below for value labels
    if(hi>0&&(d.yr[1]-hi)/(d.yr[1]-d.yr[0])*h<34)d.yr[1]=(hi*h-34*d.yr[0])/(h-34);
    if(lo<0&&(lo-d.yr[0])/(d.yr[1]-d.yr[0])*h<36)d.yr[0]=(lo*h-36*d.yr[1])/(h-36)}
  const ax=axes(svg,{x:left,y:top,w:W-left-18,h:H-top-bot,xr:d.xr,yr:d.yr,xt:d.xt,yt:d.yt});
  const P=p=>p.map((q,i)=>(i?'L':'M')+ax.X(q[0]).toFixed(1)+' '+ax.Y(q[1]).toFixed(1)).join('');
  const sample=c=>Array.from({length:161},(_,i)=>{const t=c.a+(c.b-c.a)*i/160;return [t,fn(c.f)(t)]});
  (d.fills||[]).forEach(f=>{const p=f.p||[[f.a,0],...sample(f),[f.b,0]];
    mk('path',{d:P(p)+'Z',fill:col(f.c||'y'),'fill-opacity':f.o||1,stroke:'none','clip-path':ax.clip},ax.g)});
  const line=(p,l)=>{const e=mk('path',{d:P(p),fill:'none',stroke:col(l.c),'stroke-width':l.w||3.5,'stroke-linejoin':'round','clip-path':ax.clip},ax.g);
    if(l.dash)e.setAttribute('stroke-dasharray','9 7')};
  (d.lines||[]).forEach(l=>line(l.p,l));
  (d.curves||[]).forEach(c=>line(sample(c),c));
  (d.stems||[]).forEach(s=>s.k.forEach((k,i)=>{const x=ax.X(k),y=ax.Y(s.v[i]),c=col(s.c);
    mk('line',{x1:x,x2:x,y1:ax.Y(0),y2:y,stroke:c,'stroke-width':3.5},ax.g);
    mk('circle',{cx:x,cy:y,r:7,fill:c},ax.g);
    if(s.lab&&s.lab[i])txt(ax.g,x,s.v[i]<0?y+32:y-14,s.lab[i],'tk').style.fill=c}));
  (d.arrows||[]).forEach(a=>{const x=ax.X(a.x),y=ax.Y(a.h),c=col(a.c);                // impulse arrows
    mk('line',{x1:x,x2:x,y1:ax.Y(0),y2:y+12,stroke:c,'stroke-width':3.5},ax.g);
    mk('path',{d:`M${x} ${y}l-9 17h18z`,fill:c},ax.g);
    if(a.label)txt(ax.g,x,y-12,a.label,'tk').style.fill=c});
  (d.texts||[]).forEach(t=>{const e=txt(ax.g,ax.X(t.x),ax.Y(t.y),t.s,'tk',t.anchor);e.style.fill=t.c?col(t.c):'#23264A';e.style.fontSize=(t.size||26)+'px'});
  if(d.title){const e=txt(ax.g,left,top-14,d.title,'ttl','start');e.style.fontSize='28px';e.style.fontStyle='italic';e.style.fill=col(d.tc||'n')}
  if(d.xl){const e=txt(ax.g,W-22,H-bot-12,d.xl,'lb','end');e.style.fontSize='26px'}
});
}

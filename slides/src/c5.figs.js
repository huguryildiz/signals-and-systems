/* Figures of the Ch. 5 deck: every plot is drawn here into <svg data-fig="name">. */
const C={ink:'#23264A',navy:'#292E6F',blue:'#1F5FBF',red:'#C8102E',grid:'#C9CDDA',gold:'#F6E3A1',green:'#1E7B4F'};
const FN="'Source Sans 3',Arial,sans-serif";
const sinc0=(a,b)=>Math.abs(Math.sin(b))<1e-9?null:Math.sin(a)/Math.sin(b);
/* text with ^{sup} and _{sub} */
function T(p,x,y,s,o){o=o||{};const size=o.size||24;
  const e=mk('text',{x,y,'text-anchor':o.anchor||'middle',style:`font-family:${FN};font-size:${size}px;fill:${o.fill||C.ink};font-weight:${o.weight||400}`},p);
  let shift=0;s.split(/(\^\{[^}]*\}|_\{[^}]*\})/).filter(Boolean).forEach(q=>{
    const t=mk('tspan',{},e);const sup=q[0]==='^'&&q[1]==='{',sub=q[0]==='_'&&q[1]==='{';
    const want=sup?-0.42*size:sub?0.22*size:0;t.setAttribute('dy',(want-shift).toFixed(1));shift=want;
    if(sup||sub){t.style.fontSize=(size*0.7)+'px';t.textContent=q.slice(2,-1)}else t.textContent=q});
  return e}
const L=(p,x1,y1,x2,y2,col,w,dash)=>mk('line',Object.assign({x1,y1,x2,y2,stroke:col||C.ink,'stroke-width':w||1.5},dash?{'stroke-dasharray':dash}:{}),p);
/* a set of axes: o={x,y,w,h,xr,yr,xt:[[v,label]],yt,title,xl,size} */
function A(svg,o){const X=v=>o.x+(v-o.xr[0])/(o.xr[1]-o.xr[0])*o.w,Y=v=>o.y+o.h-(v-o.yr[0])/(o.yr[1]-o.yr[0])*o.h;
  const g=mk('g',{},svg),size=o.size||26,base=Y(Math.max(o.yr[0],Math.min(o.yr[1],0)));
  (o.yt||[]).forEach(t=>{L(g,o.x,Y(t[0]),o.x+o.w,Y(t[0]),C.grid,1,'4 5');T(g,o.x-10,Y(t[0])+size*0.35,t[1],{size,anchor:'end'})});
  L(g,o.x,base,o.x+o.w+14,base,C.ink,1.6);L(g,o.x,o.y-6,o.x,o.y+o.h,C.ink,1.6);
  (o.xt||[]).forEach(t=>{L(g,X(t[0]),base-5,X(t[0]),base+5,C.ink,1.6);T(g,X(t[0]),o.y+o.h+size+8,t[1],{size})});
  if(o.title)T(g,o.x+o.w/2,o.y-20,o.title,{size:o.tsize||30,weight:600,fill:C.navy});
  if(o.xl)T(g,o.x+o.w+26,base+8,o.xl,{size:size+2});
  return {X,Y,g,o,base}}
function fn(a,f,opt){opt=opt||{};const n=opt.n||240,x0=opt.from??a.o.xr[0],x1=opt.to??a.o.xr[1];let d='';
  for(let i=0;i<=n;i++){const t=x0+(x1-x0)*i/n;d+=(i?'L':'M')+a.X(t).toFixed(1)+' '+a.Y(f(t)).toFixed(1)}
  return mk('path',{d,fill:'none',stroke:opt.col||C.blue,'stroke-width':opt.w||3,'stroke-linejoin':'round'},a.g)}
function poly(a,P,opt){opt=opt||{};const d=P.map((p,i)=>(i?'L':'M')+a.X(p[0]).toFixed(1)+' '+a.Y(p[1]).toFixed(1)).join('');
  return mk('path',Object.assign({d,fill:opt.fill||'none',stroke:opt.col||C.blue,'stroke-width':opt.w||3,'stroke-linejoin':'round'},opt.dash?{'stroke-dasharray':opt.dash}:{}),a.g)}
function stem(a,ks,f,opt){opt=opt||{};const col=opt.col||C.blue,r=opt.r||5;
  ks.forEach(k=>{const v=f(k),x=a.X(k);if(Math.abs(v)>1e-9)L(a.g,x,a.base,x,a.Y(v),col,opt.w||3);mk('circle',{cx:x,cy:a.Y(v),r,fill:col},a.g)})}
/* impulses: list of [position, height, label] */
function imp(a,list,opt){opt=opt||{};const col=opt.col||C.blue;
  list.forEach(([w,h,lab])=>{const x=a.X(w),y=a.Y(h),s=h<0?-1:1,hs=opt.head||12;L(a.g,x,a.base,x,y+s*hs*0.8,col,opt.w||3.5);
    mk('path',{d:`M${x} ${y}L${x-hs*0.55} ${y+s*hs}L${x+hs*0.55} ${y+s*hs}Z`,fill:col},a.g);
    if(lab)T(a.g,x,h<0?y+26:y-10,lab,{size:opt.size||22,fill:col})})}
const ks=(a,b)=>range(a,b);
const pT=(list)=>list.map(([v,s])=>[v*PI,s]);
const T2=pT([[-2,'−2π'],[-1,'−π'],[0,'0'],[1,'π'],[2,'2π']]);
const T4=pT([[-4,'−4π'],[-2,'−2π'],[0,'0'],[2,'2π'],[4,'4π']]);
const T1=pT([[-1,'−π'],[0,'0'],[1,'π']]);
const nt=(a,b,s)=>range(Math.ceil(a/s),Math.floor(b/s)).map(i=>[i*s,i*s<0?'−'+(-i*s):String(i*s)]);
const FIG={};

/* ---- section 1 ---- */
FIG.impulse=svg=>{[0,2].forEach((n0,i)=>{const y=60+i*320;
  const a=A(svg,{x:60,y,w:400,h:190,xr:[-4.5,4.5],yr:[0,1.15],xt:nt(-4,4,2),yt:[[1,'1']],title:n0?'x[n] = δ[n−2]':'x[n] = δ[n]',xl:'n'});
  stem(a,ks(-4,4),k=>k===n0?1:0);
  const b=A(svg,{x:620,y,w:400,h:190,xr:[-PI,PI],yr:[0,2.2],xt:T1,yt:[[1,'1'],[2,'2']],title:'|X(e^{jω})|',xl:'ω'});fn(b,()=>1);
  const c=A(svg,{x:1180,y,w:400,h:190,xr:[-PI,PI],yr:[-PI-0.3,PI+0.3],xt:T1,yt:[[-PI,'−π'],[0,'0'],[PI,'π']],title:n0?'∠X(e^{jω}) = −2ω (wrapped)':'∠X(e^{jω})',xl:'ω'});
  if(!n0)fn(c,()=>0);else{poly(c,[[-PI,0],[-PI/2,-PI]]);poly(c,[[-PI/2,PI],[PI/2,-PI]]);poly(c,[[PI/2,PI],[PI,0]]);[-PI/2,PI/2].forEach(w=>L(c.g,c.X(w),c.Y(PI),c.X(w),c.Y(-PI),C.blue,1.5,'6 6'))}})};
const mag=a=>w=>1/Math.sqrt(1-2*a*Math.cos(w)+a*a), ph=a=>w=>-Math.atan(a*Math.sin(w)/(1-a*Math.cos(w)));
FIG.expo=svg=>{[[0.5,'1/2',[[0.667,'0.67'],[2,'2']],[-PI/6,PI/6],[[-PI/6,'−π/6'],[PI/6,'π/6']]],[0.125,'1/8',[[0.889,'0.89'],[1.143,'1.14']],null,[[-0.1253,'−0.13'],[0.1253,'0.13']]]].forEach((d,i)=>{
  const [a,s,yt,_,pt]=d,y=60+i*325;
  const p=A(svg,{x:60,y,w:380,h:190,xr:[-0.5,10.5],yr:[0,1.15],xt:nt(0,10,5),yt:[[0.5,'0.5'],[1,'1']],title:'x[n] = ('+s+')^{n} u[n]',xl:'n'});stem(p,ks(0,10),k=>Math.pow(a,k));
  const q=A(svg,{x:580,y,w:430,h:190,xr:[-4*PI,4*PI],yr:i?[0.8,1.2]:[0,2.3],xt:T4,yt,title:'|X(e^{jω})|',xl:'ω'});fn(q,mag(a),{n:320});
  const r=A(svg,{x:1160,y,w:430,h:190,xr:[-4*PI,4*PI],yr:i?[-0.16,0.16]:[-0.65,0.65],xt:T4,yt:pt,title:'∠X(e^{jω})',xl:'ω'});fn(r,ph(a),{n:320})})};
FIG.twosided=svg=>{[[0.5,'1/2',[[1,'1'],[3,'3']],3.4],[0.25,'1/4',[[0.6,'0.6'],[1.667,'1.67']],1.9]].forEach((d,i)=>{const [a,s,yt,top]=d,y=60+i*320;
  const p=A(svg,{x:60,y,w:620,h:190,xr:[-10.5,10.5],yr:[0,1.15],xt:nt(-10,10,5),yt:[[0.5,'0.5'],[1,'1']],title:'x[n] = ('+s+')^{|n|}',xl:'n'});stem(p,ks(-10,10),k=>Math.pow(a,Math.abs(k)),{r:4.5});
  const q=A(svg,{x:860,y,w:730,h:190,xr:[-4*PI,4*PI],yr:[0,top],xt:T4,yt,title:'X(e^{jω})',xl:'ω'});fn(q,w=>(1-a*a)/(1-2*a*Math.cos(w)+a*a),{n:400})})};
FIG.rectdef=svg=>{const a=A(svg,{x:20,y:40,w:500,h:120,xr:[-7,7],yr:[0,1.2],xt:[[-3,'−N_{1}'],[0,'0'],[3,'N_{1}']],title:'x[n]',xl:'n'});stem(a,ks(-6,6),k=>Math.abs(k)<=3?1:0,{r:4.5})};
const dir=N1=>w=>{const v=sinc0(w*(N1+0.5),w/2);return v===null?2*N1+1:v};
FIG.rect=svg=>{[[2,[[0,'0'],[5,'5']],[-1.8,5.6]],[4,[[0,'0'],[9,'9']],[-2.8,10]]].forEach((d,i)=>{const [N1,yt,yr]=d,y=60+i*320;
  const p=A(svg,{x:60,y,w:620,h:190,xr:[-8.5,8.5],yr:[0,1.15],xt:nt(-8,8,2),yt:[[0.5,'0.5'],[1,'1']],title:'N_{1} = '+N1,xl:'n'});stem(p,ks(-8,8),k=>Math.abs(k)<=N1?1:0);
  const q=A(svg,{x:860,y,w:730,h:190,xr:[-4*PI,4*PI],yr,xt:T4,yt,title:'X(e^{jω})',xl:'ω'});fn(q,dir(N1),{n:480})})};
/* periodic ideal band: height h on |w - 2πk| <= W */
function bands(a,W,h,centres,col){const P=[[a.o.xr[0],0]];centres.forEach(c=>P.push([c-W,0],[c-W,h],[c+W,h],[c+W,0]));P.push([a.o.xr[1],0]);return poly(a,P,{col})}
FIG.lpfdef=svg=>{const a=A(svg,{x:40,y:80,w:1560,h:240,xr:[-3*PI,3*PI],yr:[0,1.35],yt:[[1,'1']],title:'X(e^{jω})',xl:'ω'});
  const W=1.1;bands(a,W,1,[-2*PI,0,2*PI]);
  [[-2*PI,'−2π'],[-PI,'−π'],[-W,'−W'],[W,'W'],[PI,'π'],[2*PI,'2π']].forEach(([v,s])=>{L(a.g,a.X(v),a.base-6,a.X(v),a.base+6);T(a.g,a.X(v),a.base+34,s,{size:28})});
  T(a.g,a.X(0),a.base+34,'0',{size:28});
  mk('rect',{x:a.X(-PI),y:a.o.y-2,width:a.X(PI)-a.X(-PI),height:a.base-a.o.y+2,fill:'none',stroke:C.green,'stroke-width':3},a.g);T(a.g,a.X(0),a.o.y+a.o.h+74,'single period',{size:28,fill:C.green})};
FIG.lpf=svg=>{[[PI/4,'π/4',[-0.09,0.3],[[0.25,'0.25']]],[PI/2,'π/2',[-0.18,0.6],[[0.5,'0.5']]]].forEach((d,i)=>{const [W,s,yr,yt]=d,y=60+i*325;
  const p=A(svg,{x:80,y,w:640,h:190,xr:[-10.5,10.5],yr,xt:nt(-10,10,5),yt,title:'x[n] = sin('+s+' n) / (πn)',xl:'n'});stem(p,ks(-10,10),k=>k?Math.sin(W*k)/(PI*k):W/PI,{r:4.5});
  const q=A(svg,{x:860,y,w:730,h:190,xr:[-3*PI,3*PI],yr:[0,1.25],xt:[[-2*PI,'−2π'],[-W,'−'+s],[W,s],[2*PI,'2π']],yt:[[1,'1']],title:'X(e^{jω})',xl:'ω'});bands(q,W,1,[-2*PI,0,2*PI])})};
FIG.three=svg=>{const a=A(svg,{x:40,y:46,w:720,h:200,xr:[-PI,PI],yr:[-1.3,3.4],xt:pT([[-1,'−π'],[-2/3,'−2π/3'],[0,'0'],[2/3,'2π/3'],[1,'π']]),yt:[[-1,'−1'],[3,'3']],title:'X(e^{jω})',xl:'ω'});fn(a,w=>1+2*Math.cos(w));
  [-2*PI/3,2*PI/3].forEach(w=>mk('circle',{cx:a.X(w),cy:a.Y(0),r:8,fill:C.red},a.g))};

/* ---- section 2 ---- */
/* a bare frequency line with impulses; ticks = [[w,label]] */
function freq(svg,o){const a=A(svg,{x:o.x,y:o.y,w:o.w,h:o.h,xr:o.xr,yr:[0,o.top],title:o.title,xl:'ω'});
  (o.ticks||[]).forEach(([v,s])=>{L(a.g,a.X(v),a.base-6,a.X(v),a.base+6);T(a.g,a.X(v),a.base+34,s,{size:o.size||26})});
  a.g.querySelectorAll('line').forEach(l=>{if(l.getAttribute('x1')===l.getAttribute('x2')&&+l.getAttribute('x1')===a.o.x)l.remove()});return a}
const boxp=(a,v0,v1,extra)=>mk('rect',{x:a.X(v0),y:a.o.y-6,width:a.X(v1)-a.X(v0),height:a.base-a.o.y+6+(extra||0),fill:'none',stroke:C.green,'stroke-width':2.5},a.g);
FIG.expimp=svg=>{const w0=PI/4,a=freq(svg,{x:20,y:50,w:760,h:160,xr:[-2.6*PI,3*PI],top:1.3,ticks:[[w0-2*PI,'π/4−2π'],[-PI,'−π'],[w0,'π/4'],[PI,'π'],[w0+2*PI,'π/4+2π']]});
  boxp(a,-PI,PI);imp(a,[[w0-2*PI,1,'(2π)'],[w0,1,'(2π)'],[w0+2*PI,1,'(2π)']])};
FIG.general=svg=>{const a=freq(svg,{x:40,y:80,w:1540,h:240,xr:[-3,3],top:1.3,title:'X(e^{jω})',size:30,ticks:[[-1,'−ω_{0} = −2π/N'],[0,'0'],[1,'ω_{0} = 2π/N'],[2,'2ω_{0}'],[-2,'−2ω_{0}']]});
  imp(a,[[-2,0.55,'(2πa_{−2})'],[-1,0.85,'(2πa_{−1})'],[0,1.05,'(2πa_{0})'],[1,0.85,'(2πa_{1})'],[2,0.55,'(2πa_{2})']],{size:28,head:16})};
FIG.cosspec=svg=>{const w0=1.1,c=[-2*PI,0,2*PI],a=freq(svg,{x:20,y:40,w:1440,h:130,xr:[-2.9*PI,2.9*PI],top:1.3,ticks:[[-2*PI-w0,'−2π−ω_{0}'],[-2*PI+w0,'−2π+ω_{0}'],[-w0,'−ω_{0}'],[0,'0'],[w0,'ω_{0}'],[2*PI-w0,'2π−ω_{0}'],[2*PI+w0,'2π+ω_{0}']]});
  boxp(a,-PI,PI);c.forEach(k=>imp(a,[[k-w0,1,'(π)'],[k+w0,1,'(π)']]))};
const sqw=(N,N1)=>n=>{const r=((n%N)+N)%N;return (r<=N1||r>=N-N1)?1:0};
const coef=(N,N1)=>k=>{const v=sinc0(2*PI*k/N*(N1+0.5),PI*k/N);return (v===null?2*N1+1:v)/N};
FIG.sqdef=svg=>{const a=A(svg,{x:20,y:40,w:500,h:130,xr:[-13,13],yr:[0,1.2],xt:[[-10,'−N'],[-2,'−N_{1}'],[2,'N_{1}'],[10,'N']],title:'x[n]',xl:'n'});stem(a,ks(-12,12),sqw(10,2),{r:3.5})};
FIG.square=svg=>{[10,20,30].forEach((N,i)=>{const y=45+i*207,xm=N===10?14:N===20?30:40,c=coef(N,2),km=2*N;
  const p=A(svg,{x:50,y,w:440,h:118,xr:[-xm-0.5,xm+0.5],yr:[0,1.15],xt:nt(-xm,xm,N),yt:[[1,'1']],title:'x[n],  N = '+N,xl:'n'});stem(p,ks(-xm,xm),sqw(N,2),{r:3,w:2});
  const q=A(svg,{x:600,y,w:440,h:118,xr:[-km-0.5,km+0.5],yr:[-0.3*c(0),1.15*c(0)],xt:nt(-km,km,N),yt:[[c(0),N===10?'0.5':N===20?'0.25':'0.17']],title:'a_{k}',xl:'k'});stem(q,ks(-km,km),c,{r:3,w:2});
  const m=2*PI*c(0),r=A(svg,{x:1160,y,w:450,h:118,xr:[-4*PI-0.1,4*PI+0.1],yr:[-0.3*m,1.2*m],xt:T4,yt:[[m,N===10?'π':N===20?'π/2':'π/3']],title:'X(e^{jω})',xl:'ω'});
  imp(r,ks(-2*N,2*N).filter(k=>Math.abs(2*PI*c(k))>1e-6).map(k=>[2*PI*k/N,2*PI*c(k)]),{w:1.8,head:N===30?6:8})})};
FIG.traindef=svg=>{const a=A(svg,{x:20,y:50,w:500,h:120,xr:[-7,7],yr:[0,1.25],xt:[[-4,'−N'],[0,'0'],[4,'N']],title:'x[n]',xl:'n'});stem(a,ks(-6,6),k=>k%4===0?1:0,{r:4.5});
  const b=freq(svg,{x:20,y:270,w:500,h:110,xr:[-1.8,1.8],top:1.4,title:'X(e^{jω})',ticks:[[-1,'−2π/N'],[0,'0'],[1,'2π/N']],size:24});imp(b,[[-1,1,'(2π/N)'],[0,1,'(2π/N)'],[1,1,'(2π/N)']],{size:22})};
FIG.harm3=svg=>{const a=freq(svg,{x:20,y:50,w:800,h:50,xr:[-0.3,2*PI+0.5],top:1.3,title:'N = 3',ticks:[[0,'0'],[2*PI/3,'2π/3'],[4*PI/3,'4π/3'],[2*PI,'2π']],size:24});imp(a,[0,1,2,3].map(k=>[2*PI*k/3,1]),{head:10})};
FIG.train=svg=>{[5,10,15].forEach((N,i)=>{const y=50+i*220;
  const p=A(svg,{x:60,y,w:620,h:130,xr:[-30.5,30.5],yr:[0,1.15],xt:nt(-30,30,10),yt:[[1,'1']],title:'x[n],  N = '+N,xl:'n'});stem(p,ks(-30,30),k=>k%N===0?1:0,{r:3.5,w:2.5});
  const r=A(svg,{x:880,y,w:720,h:130,xr:[-4*PI-0.3,4*PI+0.3],yr:[0,1.2],xt:T4,yt:[[1,'2π/'+N]],title:'X(e^{jω})',xl:'ω'});imp(r,ks(-2*N,2*N).map(k=>[2*PI*k/N,1]),{w:1.8,head:N===15?7:9})})};
FIG.twocos=svg=>{const c=[-2*PI,0,2*PI];const rows=[['X_{1}(e^{jω})',[[PI/3,2,'(2π)']]],['X_{2}(e^{jω})',[[PI/4,1,'(π)']]],['X(e^{jω}) = X_{1} + X_{2}',[[PI/4,1,'(π)'],[PI/3,2,'(2π)']]]];
  rows.forEach(([t,L0],i)=>{const tk=i===2?[[0,'0'],[-PI,'−π'],[PI,'π'],[-2*PI,'−2π'],[2*PI,'2π']]:i?[[-9*PI/4,'−9π/4'],[-7*PI/4,'−7π/4'],[-PI,'−π'],[-PI/4,'−π/4'],[0,'0'],[PI/4,'π/4'],[PI,'π'],[7*PI/4,'7π/4'],[9*PI/4,'9π/4']]:[[-7*PI/3,'−7π/3'],[-5*PI/3,'−5π/3'],[-PI,'−π'],[-PI/3,'−π/3'],[0,'0'],[PI/3,'π/3'],[PI,'π'],[5*PI/3,'5π/3'],[7*PI/3,'7π/3']];
    const a=freq(svg,{x:20,y:60+i*220,w:1600,h:110,xr:[-2.8*PI,2.8*PI],top:2.7,title:t,size:24,ticks:tk});boxp(a,-PI,PI);
    c.forEach(k=>L0.forEach(([w,h,lab])=>imp(a,[[k-w,h,i===2?null:lab],[k+w,h,i===2?null:lab]])));
    if(i===2)[[-PI/3,'−π/3',-34],[-PI/4,'−π/4',34],[PI/4,'π/4',-34],[PI/3,'π/3',34]].forEach(([w,s,dx])=>{L(a.g,a.X(w),a.base-6,a.X(w),a.base+6);T(a.g,a.X(w)+dx,a.base+34,s,{size:22})});
    if(i===2)[[-PI/3,'(2π)',-44],[-PI/4,'(π)',34],[PI/4,'(π)',-34],[PI/3,'(2π)',44]].forEach(([w,s,dx])=>T(a.g,a.X(w)+dx,a.Y(Math.abs(w)>0.9?1.9:0.9),s,{fill:C.blue,size:24}))})};
FIG.twocosk=svg=>{const x1=n=>2*Math.cos(PI*n/3),x2=n=>Math.cos(PI*n/4);
  [[x1,6,{1:1},'x_{1}[n]',12,2,'2π'],[x2,8,{1:0.5},'x_{2}[n]',16,1,'π'],[n=>x1(n)+x2(n),24,{4:1,3:0.5},'x[n]',24,3,null]].forEach(([f,N,a1,t,xm,am,pl],i)=>{const y=50+i*205;
   const p=A(svg,{x:50,y,w:440,h:112,xr:[-xm-0.5,xm+0.5],yr:[-am*1.15,am*1.15],xt:nt(-xm,xm,xm/2),yt:[[am,String(am)],[-am,'−'+am]],title:t,xl:'n'});stem(p,ks(-xm,xm),f,{r:2.8,w:2});
   const ak=k=>{const r=((k%N)+N)%N;return a1[r]||a1[N-r]||0};
   const q=A(svg,{x:600,y,w:440,h:112,xr:[-24.5,24.5],yr:[0,1.15],xt:nt(-24,24,12),yt:[[0.5,'0.5'],[1,'1']],title:'a_{k},  N = '+N,xl:'k'});stem(q,ks(-24,24),ak,{r:2.8,w:2});
   const r=A(svg,{x:1160,y,w:450,h:112,xr:[-3*PI,3*PI],yr:[0,7.5],xt:pT([[-2,'−2π'],[0,'0'],[2,'2π']]),yt:[[PI,'π'],[2*PI,'2π']],title:['X_{1}(e^{jω})','X_{2}(e^{jω})','X(e^{jω})'][i],xl:'ω'});
   const list=[];ks(-36,36).forEach(k=>{const v=2*PI*ak(k),w=2*PI*k/N;if(v&&Math.abs(w)<3*PI)list.push([w,v])});imp(r,list,{w:2.2,head:8})})};

/* ---- section 3 ---- */
FIG.expand=svg=>{[1,2,3].forEach((k,i)=>{const y=50+i*220,t=k===1?'x[n]':'x_{('+k+')}[n]';
  const p=A(svg,{x:50,y,w:620,h:130,xr:[-8.5,8.5],yr:[0,1.15],xt:nt(-8,8,k===3?3:2),yt:[[1,'1']],title:t,xl:'n'});stem(p,ks(-8,8),n=>n%k===0&&Math.abs(n/k)<=2?1:0,{r:4});
  const q=A(svg,{x:860,y,w:730,h:130,xr:[-4*PI,4*PI],yr:[-1.6,5.6],xt:T4,yt:[[0,'0'],[5,'5']],title:k===1?'X(e^{jω})':'X(e^{j'+k+'ω})',xl:'ω'});fn(q,w=>dir(2)(k*w),{n:560})})};
/* three rows: stems on the left, one or two spectra on the right */
function rows3(svg,data){data.forEach((d,i)=>{const y=50+i*220;const [ts,f,yr,yt,tw,spec]=d;
  const p=A(svg,{x:60,y,w:580,h:130,xr:[-10.5,10.5],yr,xt:nt(-10,10,5),yt,title:ts,xl:'n'});stem(p,ks(-10,10),f,{r:4});spec(y,tw)})}
const lp=(W,n)=>n?Math.sin(W*n)/(PI*n):W/PI;
const bandT=[[-4*PI,'−4π'],[-2*PI,'−2π'],[0,'0'],[2*PI,'2π'],[4*PI,'4π']];
/* piecewise-constant spectrum: levels = [[half width, height]] added together */
function level(svg,y,title,levels,top){const a=A(svg,{x:860,y,w:730,h:130,xr:[-4*PI,4*PI],yr:[0,top*1.2],xt:bandT,yt:range(1,top).map(v=>[v,String(v)]),title,xl:'ω'});
  const val=w=>{const r=Math.abs(w-2*PI*Math.round(w/(2*PI)));return levels.reduce((s,[W,h])=>s+(r<=W?h:0),0)};
  const cuts=[-4*PI,4*PI];range(-2,2).forEach(k=>levels.forEach(([W])=>cuts.push(2*PI*k-W,2*PI*k+W)));const c=cuts.filter(v=>v>=-4*PI&&v<=4*PI).sort((a,b)=>a-b);
  const P=[];for(let i=0;i<c.length-1;i++){const v=val((c[i]+c[i+1])/2);P.push([c[i],v],[c[i+1],v])}poly(a,P)}
FIG.lp2=svg=>rows3(svg,[['x[n]',n=>lp(PI/2,n),[-0.15,0.6],[[0.5,'0.5']],'X(e^{jω}):  1 on |ω| ≤ π/2',(y,t)=>level(svg,y,t,[[PI/2,1]],1)],
  ['h[n]',n=>lp(PI/4,n),[-0.09,0.3],[[0.25,'0.25']],'H(e^{jω}):  1 on |ω| ≤ π/4',(y,t)=>level(svg,y,t,[[PI/4,1]],1)],
  ['y[n]',n=>lp(PI/4,n),[-0.09,0.3],[[0.25,'0.25']],'Y = XH',(y,t)=>level(svg,y,t,[[PI/4,1]],1)]]);
FIG.lp3=svg=>rows3(svg,[['x[n]',n=>lp(PI/4,n)+lp(3*PI/4,n),[-0.2,1.15],[[1,'1']],'X(e^{jω}):  2, 1, 0',(y,t)=>level(svg,y,t,[[PI/4,1],[3*PI/4,1]],2)],
  ['h[n]',n=>lp(PI/2,n),[-0.15,0.6],[[0.5,'0.5']],'H(e^{jω}):  1 on |ω| ≤ π/2',(y,t)=>level(svg,y,t,[[PI/2,1]],1)],
  ['y[n]',n=>lp(PI/2,n)+lp(PI/4,n),[-0.2,0.9],[[0.75,'0.75']],'Y = XH',(y,t)=>level(svg,y,t,[[PI/4,1],[PI/2,1]],2)]]);
FIG.conv=svg=>{const a=0.5,b=0.25,Y=w=>mag(a)(w)*mag(b)(w),P=w=>ph(a)(w)+ph(b)(w);
  [['x[n] = (1/2)^{n} u[n]',n=>Math.pow(a,n),mag(a),ph(a),'|X|','∠X',2.3,0.65],['h[n] = (1/4)^{n} u[n]',n=>Math.pow(b,n),mag(b),ph(b),'|H|','∠H',1.55,0.32],['y[n] = x[n] * h[n]',n=>(Math.pow(a,n+1)-Math.pow(b,n+1))/(a-b),Y,P,'|Y| = |X| |H|','∠Y = ∠X + ∠H',3,0.9]].forEach((d,i)=>{const [t,f,M0,P0,tm,tp,top,pt]=d,y=50+i*220;
   const p=A(svg,{x:50,y,w:400,h:130,xr:[-0.5,10.5],yr:[0,1.15],xt:nt(0,10,5),yt:[[1,'1']],title:t,xl:'n'});stem(p,ks(0,10),f,{r:4});
   const q=A(svg,{x:600,y,w:430,h:130,xr:[-4*PI,4*PI],yr:[0,top],xt:T4,yt:[[1,'1'],[2,'2']].filter(v=>v[0]<top),title:tm,xl:'ω'});fn(q,M0,{n:320});
   const r=A(svg,{x:1170,y,w:430,h:130,xr:[-4*PI,4*PI],yr:[-pt*1.15,pt*1.15],xt:T4,yt:i===0?[[PI/6,'π/6'],[-PI/6,'−π/6']]:i===1?[[0.25,'0.25'],[-0.25,'−0.25']]:[[PI/4,'π/4'],[-PI/4,'−π/4']],title:tp,xl:'ω'});fn(r,P0,{n:320})})};

FIG.zspec=svg=>{[[3*PI/4,'3π/4','X(e^{jω})'],[PI/2,'π/2','Y(e^{jω})']].forEach(([W,t,title],i)=>{const a=A(svg,{x:20,y:55+i*165,w:500,h:80,xr:[-1.25*PI,1.25*PI],yr:[0,1.3],xt:[[-PI,'−π'],[-W,'−'+t],[W,t],[PI,'π']],yt:[[1,'1']],title,size:22,tsize:26});bands(a,W,1,[-2*PI,0,2*PI].filter(c=>c===0))})};
const trap=w=>{const r=Math.abs(w);return r<=PI/4?0.5:r>=5*PI/4?0:0.5*(5*PI/4-r)/PI};
const zT=[[-5*PI/4,'−5π/4'],[-PI/4,'−π/4'],[0,'0'],[PI/4,'π/4'],[5*PI/4,'5π/4']];
FIG.trap=svg=>{const box=(a,x0,x1,fill,col)=>poly(a,[[x0,0],[x0,1],[x1,1],[x1,0]],{col,fill,w:2.5});
  const p=A(svg,{x:60,y:50,w:130,h:70,xr:[0,1.3],yr:[0,1.3],xt:[[0,'0'],[1,'1']],title:'pulse * same pulse',size:20,tsize:22});box(p,0,1,'none',C.blue);
  const t=A(svg,{x:60,y:180,w:210,h:55,xr:[0,2.3],yr:[0,1.3],xt:[[0,'0'],[1,'1'],[2,'2']],yt:[],size:20});poly(t,[[0,0],[1,1],[2,0]]);
  const b=A(svg,{x:330,y:60,w:330,h:150,xr:[-3,3],yr:[0,1.5],xt:[[-2.356,'−3π/4'],[-1.571,''],[1.571,'π/2'],[2.356,'3π/4']],yt:[[1,'1']],title:'full overlap: width π',size:20,tsize:24});
  box(b,-1.571,1.571,C.gold,C.green);box(b,-2.356,2.356,'none',C.blue);T(b.g,b.X(0),b.Y(0.4),'area π',{size:22});
  const a=A(svg,{x:760,y:50,w:840,h:160,xr:[-1.6*PI,1.6*PI],yr:[0,0.62],xt:zT,yt:[[0.5,'1/2']],title:'one pulse of X with one pulse of Y, divided by 2π',xl:'ω',size:22,tsize:26});
  poly(a,[[-5*PI/4,0],[-PI/4,0.5],[PI/4,0.5],[5*PI/4,0]])};
FIG.simtri=svg=>{const a=A(svg,{x:90,y:50,w:560,h:180,xr:[0,1.12],yr:[0,0.58],title:'falling ramp near ω = π'});
  poly(a,[[0,0.5],[1,0]]);[[0,0.5,'1/2','π/4'],[0.5,0.25,'a','3π/4'],[0.75,0.125,'b','π']].forEach(([x,v,s,w])=>{L(a.g,a.X(x),a.base,a.X(x),a.Y(v),C.red,3);T(a.g,a.X(x)+22,a.Y(v)-8,s,{size:28,fill:C.red});T(a.g,a.X(x),a.base+34,w,{size:22})});
  T(a.g,a.X(1),a.base+34,'5π/4',{size:22});T(a.g,a.X(0.56),a.base+84,'a / (1/2) = (π/2) / π → a = 1/4',{size:28});T(a.g,a.X(0.56),a.base+124,'b / (1/2) = (π/4) / π → b = 1/8',{size:28})};
FIG.overlap=svg=>{const xt=[[-2*PI,'−2π'],[-5*PI/4,'−5π/4'],[-3*PI/4,'−3π/4'],[0,'0'],[3*PI/4,'3π/4'],[5*PI/4,'5π/4'],[2*PI,'2π']];
  const cols=[C.blue,C.green,C.red];
  const base={x:60,w:1520,h:200,xr:[-2*PI,2*PI],yr:[0,0.62],xt,yt:[[0.25,'1/4'],[0.5,'1/2']],xl:'ω'};
  const a=A(svg,Object.assign({y:60,title:'copies shifted by −2π, 0 and 2π'},base));
  [-3*PI/4-2*PI*0,3*PI/4].forEach(v=>mk('rect',{x:a.X(v<0?-5*PI/4:3*PI/4),y:a.o.y,width:a.X(PI/2-2*PI)-a.X(-2*PI),height:a.base-a.o.y,fill:C.gold,opacity:0.6},a.g));
  [-2*PI,0,2*PI].forEach((c,i)=>fn(a,w=>trap(w-c),{col:cols[i],n:320}));
  const b=A(svg,Object.assign({y:370,title:'sum: Z(e^{jω})'},base));fn(b,w=>trap(w)+trap(w-2*PI)+trap(w+2*PI),{n:320})};
FIG.zfinal=svg=>{const a=A(svg,{x:60,y:46,w:1260,h:150,xr:[-3*PI,3*PI],yr:[0,0.62],xt:pT([[-2,'−2π'],[-1,'−π'],[-0.25,'−π/4'],[0.25,'π/4'],[1,'π'],[2,'2π']]),yt:[[0.25,'1/4'],[0.5,'1/2']],title:'Z(e^{jω})',xl:'ω'});
  fn(a,w=>trap(w)+trap(w-2*PI)+trap(w+2*PI)+trap(w-4*PI)+trap(w+4*PI),{n:480})};
const tri=w=>0.5*(1-Math.abs(w-2*PI*Math.round(w/(2*PI)))/PI);
FIG.tri=svg=>{const sp=(W,title)=>(y)=>level(svg,y,title,[[W,1]],1);
  rows3(svg,[['x[n]',n=>lp(PI/2,n),[-0.15,0.6],[[0.5,'0.5']],'',sp(PI/2,'X(e^{jω})')],['y[n]',n=>lp(PI/2,n),[-0.15,0.6],[[0.5,'0.5']],'',sp(PI/2,'Y(e^{jω})')],
   ['z[n] = x[n] y[n]',n=>lp(PI/2,n)*lp(PI/2,n),[-0.02,0.3],[[0.25,'0.25']],'',y=>{const a=A(svg,{x:860,y,w:730,h:130,xr:[-4*PI,4*PI],yr:[0,0.6],xt:bandT,yt:[[0.5,'0.5']],title:'Z(e^{jω})',xl:'ω'});fn(a,tri,{n:480})}]])};
FIG.mod=svg=>{rows3(svg,[['x[n]',n=>lp(PI/4,n),[-0.09,0.3],[[0.25,'0.25']],'',y=>level(svg,y,'X(e^{jω})',[[PI/4,1]],1)],
  ['y[n] = cos(πn/3)',n=>Math.cos(PI*n/3),[-1.15,1.15],[[1,'1'],[-1,'−1']],'',y=>{const a=A(svg,{x:860,y,w:730,h:130,xr:[-4*PI,4*PI],yr:[0,1.3],xt:bandT,yt:[[1,'π']],title:'Y(e^{jω})',xl:'ω'});const l=[];range(-2,2).forEach(k=>[-1,1].forEach(s=>{const w=2*PI*k+s*PI/3;if(Math.abs(w)<4*PI)l.push([w,1])}));imp(a,l,{w:2.5,head:9})}],
  ['z[n] = x[n] y[n]',n=>lp(PI/4,n)*Math.cos(PI*n/3),[-0.09,0.3],[[0.25,'0.25']],'',y=>{const a=A(svg,{x:860,y,w:730,h:130,xr:[-4*PI,4*PI],yr:[0,0.6],xt:bandT,yt:[[0.5,'0.5']],title:'Z(e^{jω}):  edges at ±π/12 and ±7π/12',xl:'ω'});
    fn(a,w=>{const r=Math.abs(w-2*PI*Math.round(w/(2*PI)));return r>=PI/12&&r<=7*PI/12?0.5:0},{n:960})}]])};

/* ---- sections 4 and 5 ---- */
FIG.dualfs=svg=>{const N=21,c=coef(N,2),x=sqw(N,2);
  const P=(cx,y,t,f,yr,yt,xm,xl)=>{const a=A(svg,{x:cx,y,w:680,h:190,xr:[-xm-0.5,xm+0.5],yr,xt:nt(-xm,xm,xm===28?7:20),yt,title:t,xl});stem(a,ks(-xm,xm),f,{r:3.5,w:2.2})};
  P(60,60,'x[n]',x,[0,1.15],[[1,'1']],28,'n');P(920,60,'a_{k} = a[k]',c,[-0.09,0.28],[[0.2,'0.2']],40,'k');
  P(60,370,'y[n] = a[n]',c,[-0.09,0.28],[[0.2,'0.2']],40,'n');P(920,370,'b_{k} = x[−k] / N',k=>x(-k)/N,[0,0.058],[[1/N,'1/21']],28,'k')};
FIG.dualft=svg=>{const a=k=>k?Math.sin(k*PI/2)/(k*PI):0.5,H=PI/2;
  const sq=(cx,y,title,xl)=>{const q=A(svg,{x:cx,y,w:680,h:190,xr:[-3*PI,3*PI],yr:[0,1.25],xt:[[-2*PI,'−2π'],[-H,'−π/2'],[H,'π/2'],[2*PI,'2π']],yt:[[1,'1']],title,xl});bands(q,H,1,[-2*PI,0,2*PI])};
  const st=(cx,y,title,xl)=>{const p=A(svg,{x:cx,y,w:680,h:190,xr:[-10.5,10.5],yr:[-0.16,0.6],xt:nt(-10,10,5),yt:[[0.5,'0.5']],title,xl});stem(p,ks(-10,10),a,{r:4})};
  sq(60,60,'x(t):  Fourier series, period 2π','t');st(920,60,'a_{k} = a[k]','k');st(60,370,'y[n] = a[n]','n');sq(920,370,'Y(e^{jω}) = x(−ω):  DTFT','ω')};
const hs=n=>4*Math.pow(0.5,n)-2*Math.pow(0.25,n);
FIG.sys=svg=>{const p=A(svg,{x:60,y:60,w:620,h:320,xr:[-0.5,10.5],yr:[0,2.3],xt:nt(0,10,2),yt:[[1,'1'],[2,'2']],title:'h[n]',xl:'n'});stem(p,ks(0,10),hs);
  const q=A(svg,{x:880,y:60,w:720,h:320,xr:[-2*PI,2*PI],yr:[0,6],xt:T2,yt:[[16/3,'16/3'],[16/15,'1.07']],title:'|H(e^{jω})|',xl:'ω'});
  fn(q,w=>mag(0.5)(w)*mag(0.25)(w)*2,{n:360})};
FIG.xhy=svg=>{const y=n=>-4*Math.pow(0.25,n)-2*(n+1)*Math.pow(0.25,n)+8*Math.pow(0.5,n);
  [['x[n]',n=>Math.pow(0.25,n),1.2,[[1,'1']]],['h[n]',hs,2.8,[[1,'1'],[2,'2']]],['y[n]',y,2.8,[[1,'1'],[2,'2']]]].forEach(([t,f,top,yt],i)=>{
    const p=A(svg,{x:60+i*545,y:70,w:440,h:380,xr:[-0.5,9.5],yr:[0,top],xt:nt(0,9,3),yt,title:t,xl:'n'});stem(p,ks(0,9),f,{r:6})})};
/*PARTS*/
document.querySelectorAll('svg[data-fig]').forEach(s=>{const n=s.dataset.fig;if(!FIG[n])throw new Error('no figure '+n);FIG[n](s)});

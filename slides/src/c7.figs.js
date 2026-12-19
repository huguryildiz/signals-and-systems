/* Figures of the Chapter 7 (Sampling) deck: every plot is computed here. */
{
const NAVY='#292E6F',RED='#C8102E',BLUE='#1F5FBF',GOLD='#E9B824',GREEN='#1E7B4F',GREY='#8A8FA8',INK='#23264A';
const sinc=u=>Math.abs(u)<1e-9?1:Math.sin(PI*u)/(PI*u);              // sin(pi u)/(pi u)
const sig=t=>Math.abs(Math.cos(0.7*PI*t)+Math.cos(1.3*PI*t));        // test signal of the chapter
const tri=(w,m)=>Math.max(0,1-Math.abs(w)/m);                        // unit triangle of half-width m

/* text with subscripts written as _x */
function T(p,x,y,s,opt){const o=opt||{};
  const e=mk('text',{x,y,'text-anchor':o.a||'middle',style:`fill:${o.c||INK};font-size:${o.s||23}px${o.b?';font-weight:700':''}`},p);
  if(o.rot)e.setAttribute('transform',`rotate(${o.rot} ${x} ${y})`);
  s.split(/(_LP|_\w)/).forEach(q=>{if(!q)return;const sub=q[0]==='_';
    const t=mk('tspan',sub?{'baseline-shift':'sub','font-size':'0.72em'}:{},e);t.textContent=sub?q.slice(1):q});
  return e}
/* framed panel with data coordinates; ticks are [value,label] pairs */
function panel(svg,o){const ax=axes(svg,{x:o.x,y:o.y,w:o.w,h:o.h,xr:o.xr,yr:o.yr,xt:[],yt:[],grid:false,zero:true});
  (o.xt||[]).forEach(t=>{const x=ax.X(t[0]);mk('line',{x1:x,x2:x,y1:o.y+o.h,y2:o.y+o.h+6,class:'zl'},ax.g);T(ax.g,x,o.y+o.h+28,t[1],{s:o.ts||22})});
  (o.yt||[]).forEach(t=>{const y=ax.Y(t[0]);mk('line',{x1:o.x-6,x2:o.x,y1:y,y2:y,class:'zl'},ax.g);T(ax.g,o.x-12,y+7,t[1],{a:'end',s:o.ts||22})});
  if(o.title)T(ax.g,o.x+o.w/2,o.y-14,o.title,{s:24,b:1});
  if(o.xl)T(ax.g,o.x+o.w+18,o.y+o.h+8,o.xl,{a:'start',s:25});
  return ax}
/* cut a polyline to the panel's x range: a list of runs, so nothing is drawn outside the frame */
function cutx(ax,P){const [a,b]=ax.o.xr,R=[];let run=null;
  const at=(p,q,x)=>[x,p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0])];                 // point of segment p-q at abscissa x
  P.forEach((q,i)=>{const p=P[i-1],inq=q[0]>=a&&q[0]<=b;
    if(p){const inp=p[0]>=a&&p[0]<=b;
      if(!inp){const c=[a,b].map(x=>(p[0]-x)*(q[0]-x)<0?at(p,q,x):null).filter(Boolean).sort((u,v)=>Math.abs(u[0]-p[0])-Math.abs(v[0]-p[0]));
        if(c.length){run=[c[0]];R.push(run);if(!inq&&c[1])run.push(c[1])}}
      else if(!inq){const x=q[0]<a?a:b;run.push(at(p,q,x));run=null}}
    else if(inq){run=[];R.push(run)}
    if(inq){if(!run){run=[];R.push(run)}run.push(q)}});
  return R.filter(r=>r.length>1)}
const path=(ax,P,c,w,dash)=>{const R=cutx(ax,P),e=pts(ax,R.flat(),'ln');           // one path, a moveto per run
  e.setAttribute('d',R.map(r=>r.map((q,i)=>(i?'L':'M')+ax.X(q[0]).toFixed(1)+' '+ax.Y(q[1]).toFixed(1)).join('')).join(''));e.setAttribute('style',`stroke:${c};stroke-width:${w||3}`+(dash?`;stroke-dasharray:${dash}`:''));return e};
const fn=(ax,f,c,w,n,dash)=>{const [a,b]=ax.o.xr,P=[];n=n||500;for(let i=0;i<=n;i++){const t=a+(b-a)*i/n;P.push([t,f(t)])}return path(ax,P,c,w,dash)};
const seg=(ax,x1,y1,x2,y2,c,w,dash)=>mk('line',{x1:ax.X(x1),y1:ax.Y(y1),x2:ax.X(x2),y2:ax.Y(y2),style:`stroke:${c};stroke-width:${w||3}`+(dash?`;stroke-dasharray:${dash}`:'')},ax.g);
const dot=(ax,x,y,c,r)=>mk('circle',{cx:ax.X(x),cy:ax.Y(y),r:r||6,style:`fill:${c||RED}`},ax.g);
/* impulse drawn as an arrow of height h (down when h is negative) */
function imp(ax,x,h,c,w){const X=ax.X(x),y0=ax.Y(0),y1=ax.Y(h),d=h<0?-1:1,L=Math.min(15,Math.abs(y0-y1)),B=L*8/15;
  mk('line',{x1:X,x2:X,y1:y0,y2:y1+d*L*2/3,style:`stroke:${c||NAVY};stroke-width:${w||3}`},ax.g);
  mk('path',{d:`M${X} ${y1}L${X-B} ${y1+d*L}L${X+B} ${y1+d*L}Z`,style:`fill:${c||NAVY}`},ax.g)}
function stem(ax,x,y,c,r){seg(ax,x,0,x,y,c||NAVY,3);dot(ax,x,y,c||NAVY,r||6)}
const run=(id,f)=>{const s=$(id);if(!s)return;try{f(s)}catch(e){console.error(id,e)}};   // one bad figure must not stop the deck

/* ---------- section 1: time domain ---------- */
run('f7-prop',s=>{const a=panel(s,{x:40,y:40,w:600,h:380,xr:[0,10],yr:[0,4],xt:[[4,'t_0']],xl:'t'});
  const f=t=>2+0.35*Math.sin(1.1*t)+0.09*(t-4)*(t-4)*0.4;
  fn(a,f,RED,4);imp(a,4,3.6,INK);dot(a,4,f(4),BLUE,8);
  T(a.g,a.X(4)+22,a.Y(3.65),'δ(t − t_0)',{a:'start',s:30});T(a.g,a.X(4)+18,a.Y(f(4))+44,'x(t_0)',{a:'start',s:30,c:BLUE});
  T(a.g,a.X(8.6),a.Y(f(8.6))-18,'x(t)',{s:30,c:RED})});
const nT=range(-4,4),Tt=nT.map(n=>[n,n===0?'0':n===1?'T':n===-1?'−T':(n<0?'−':'')+Math.abs(n)+'T']);
run('f7-train',s=>{
  const a=panel(s,{x:90,y:36,w:1480,h:150,xr:[-4.3,4.3],yr:[0,2.3],xt:kt(-4,4),yt:[[1,'1'],[2,'2']],title:'x(t)',xl:'t'});fn(a,sig,NAVY,3,800);
  const b=panel(s,{x:90,y:256,w:1480,h:110,xr:[-4.3,4.3],yr:[0,1.3],xt:Tt,yt:[[1,'1']],title:'p(t)',xl:'t'});nT.forEach(n=>imp(b,n,1,NAVY));
  const c=panel(s,{x:90,y:436,w:1480,h:170,xr:[-4.3,4.3],yr:[0,2.5],xt:Tt,yt:[[1,'1'],[2,'2']],title:'x_p(t)',xl:'t'});
  fn(c,sig,GREY,2,800,'7 6');nT.forEach(n=>{imp(c,n,sig(n),RED);T(c.g,c.X(n),c.Y(sig(n))-12,sig(n).toFixed(2),{s:20,c:RED})})});   // value label centred above its arrow
run('f7-ctdt',s=>{
  const a=panel(s,{x:70,y:50,w:700,h:330,xr:[-4.5,4.5],yr:[0,2.3],xt:Tt,yt:[[1,'1'],[2,'2']],title:'x_p(t): impulses, areas x(nT)',xl:'t',ts:21});nT.forEach(n=>imp(a,n,sig(n),NAVY));
  const b=panel(s,{x:880,y:50,w:700,h:330,xr:[-4.5,4.5],yr:[0,2.3],xt:kt(-4,4),yt:[[1,'1'],[2,'2']],title:'x_p[n] = x(nT): numbers',xl:'n'});nT.forEach(n=>stem(b,n,sig(n),RED,7))});
run('f7-ex1',s=>{const a=panel(s,{x:60,y:30,w:820,h:200,xr:[-0.06,1.06],yr:[-1.3,1.3],xt:[[0,'0'],[0.25,'0.25'],[0.5,'0.5'],[0.75,'0.75'],[1,'1']],yt:[[-1,'−1'],[1,'1']],xl:'t'});
  fn(a,t=>Math.cos(2*PI*t),GREY,2.5,400,'7 6');range(0,7).forEach(n=>stem(a,n/8,Math.cos(PI*n/4),RED,7))});
run('f7-ex2',s=>{const a=panel(s,{x:60,y:30,w:820,h:170,xr:[-0.3,3.2],yr:[0,1.25],xt:[[0,'0'],[0.5,'0.5'],[1,'1'],[1.5,'1.5'],[2,'2'],[2.5,'2.5'],[3,'3']],yt:[[1,'1']],xl:'t'});
  path(a,[[-0.3,0],[0,0]],GREY,2.5,'7 6');const P=[];for(let i=0;i<=200;i++){const t=3.2*i/200;P.push([t,Math.exp(-2*t)])}path(a,P,GREY,2.5,'7 6');
  range(0,6).forEach(n=>imp(a,n/2,Math.exp(-n),RED))});

/* ---------- section 2: frequency domain (axis in units of ω_M) ---------- */
function spectrum(s,id,o){const ws=o.ws;                              // ws = 0 draws the original spectrum
  const lab=o.lab||[];
  const a=panel(s,{x:o.x||90,y:o.y,w:o.w||1480,h:o.h,xr:[-4.2,4.2],yr:[0,1.35],xt:lab,yt:[[1,o.peak]],title:o.title,xl:'ω'});
  if(!ws){path(a,[[-4.2,0],[-1,0],[0,1],[1,0],[4.2,0]],NAVY,4);return a}
  const sum=w=>range(-6,6).reduce((v,k)=>v+tri(w-k*ws,1),0);
  if(ws<2){range(-4,4).forEach(k=>path(a,[[k*ws-1,0],[k*ws,1],[k*ws+1,0]],k?GREY:BLUE,2.5,'8 6'));fn(a,sum,NAVY,4,840)}
  else range(-4,4).forEach(k=>path(a,[[k*ws-1,0],[k*ws,1],[k*ws+1,0]],k?NAVY:BLUE,4));
  return a}
const band=(a,x1,x2,label)=>{mk('rect',{x:a.X(x1),y:a.Y(0.3),width:a.X(x2)-a.X(x1),height:a.Y(0)-a.Y(0.3),style:`fill:${GOLD};opacity:.45`},a.g);if(label)T(a.g,a.X((x1+x2)/2),a.Y(0.36),label,{s:21,c:GREEN,b:1})};
const lpf=(a,wc,label)=>{path(a,[[-wc,0],[-wc,1.12],[wc,1.12],[wc,0]],RED,3,'10 6');if(label)T(a.g,a.X(wc)+10,a.Y(1.16),label,{a:'start',s:22,c:RED})};
run('f7-over',s=>{
  spectrum(s,'',{y:40,h:170,ws:0,peak:'A',title:'X(jω)',lab:[[-1,'−ω_M'],[0,'0'],[1,'ω_M']]});
  const a=spectrum(s,'',{y:290,h:250,ws:3,peak:'A/T',title:'X_p(jω),  ω_s = 3ω_M',lab:[[-3,'−ω_s'],[-2,'−ω_s + ω_M'],[-1,'−ω_M'],[0,'0'],[1,'ω_M'],[2,'ω_s − ω_M'],[3,'ω_s'],[4,'ω_s + ω_M']]});
  band(a,1,2,'guard band');band(a,-2,-1,'guard band');lpf(a,1.18,'H_LP, cut-off ω_c')});
run('f7-nyq',s=>{const a=spectrum(s,'',{y:70,h:320,ws:2,peak:'A/T',title:'X_p(jω),  ω_s = 2ω_M',lab:[[-3,'−ω_s − ω_M'],[-2,'−ω_s'],[-1,'−ω_M'],[0,'0'],[1,'ω_M'],[2,'ω_s'],[3,'ω_s + ω_M']]});lpf(a,1,'H_LP, ω_c = ω_M')});
run('f7-under',s=>{
  const a=spectrum(s,'',{y:60,h:230,ws:1.5,peak:'A/T',title:'replicas (dashed) and their sum X_p(jω),  ω_s = 1.5ω_M',lab:[[-3,'−2ω_s'],[-1.5,'−ω_s'],[-1,'−ω_M'],[0,'0'],[0.5,'0.5ω_M'],[1,'ω_M'],[1.5,'ω_s'],[3,'2ω_s']]});
  [[0.5,1],[-1,-0.5]].forEach(r=>{mk('rect',{x:a.X(r[0]),y:a.Y(0.62),width:a.X(r[1])-a.X(r[0]),height:a.Y(0)-a.Y(0.62),style:`fill:${GOLD};opacity:.4`},a.g);T(a.g,a.X((r[0]+r[1])/2),a.Y(0.7),'aliasing',{s:22,c:RED,b:1})});
  const b=panel(s,{x:90,y:380,w:1480,h:170,xr:[-4.2,4.2],yr:[0,1.35],xt:[[-1,'−ω_M'],[-0.75,''],[0,'0'],[0.75,'0.75ω_M'],[1,'']],yt:[[0.5,'A/2'],[1,'A']],title:'filter output X_r(jω) (solid) is not X(jω) (dashed)',xl:'ω'});
  path(b,[[-4.2,0],[-1,0],[0,1],[1,0],[4.2,0]],GREY,2.5,'8 6');path(b,[[-4.2,0],[-0.75,0],[-0.75,0.5],[-0.5,0.5],[0,1],[0.5,0.5],[0.75,0.5],[0.75,0],[4.2,0]],NAVY,4)});
run('f7-ex-sp',s=>{const a=panel(s,{x:60,y:50,w:860,h:260,xr:[-17,17],yr:[0,6.4],xt:[[-14,'−14π'],[-10,'−10π'],[-6,'−6π'],[-4,'−4π'],[0,'0'],[4,'4π'],[6,'6π'],[10,'10π'],[14,'14π']],yt:[[5,'5']],title:'X_p(jω)',xl:'ω',ts:20});
  [-2,-1,0,1,2].forEach(k=>path(a,[[10*k-4,0],[10*k,5],[10*k+4,0]],k?NAVY:BLUE,4));path(a,[[-5,0],[-5,5.6],[5,5.6],[5,0]],RED,3,'10 6')});
run('f7-ex-cos',s=>{const a=panel(s,{x:60,y:50,w:860,h:215,xr:[-18,18],yr:[0,24],xt:[[-16,'−16π'],[-12,'−12π'],[-8,'−8π'],[-4,'−4π'],[0,'0'],[4,'4π'],[8,'8π'],[12,'12π'],[16,'16π']],yt:[[18.85,'6π']],title:'X_p(jω): impulse areas π/T',xl:'ω',ts:20});
  [-16,-8,-4,4,8,16].forEach(w=>imp(a,w,18.85,Math.abs(w)===4?BLUE:NAVY,4));path(a,[[-6,0],[-6,22],[6,22],[6,0]],RED,3,'10 6')});

/* ---------- section 3: sampling theorem ---------- */
run('f7-sin',s=>{const a=panel(s,{x:60,y:40,w:850,h:300,xr:[-4.4,4.4],yr:[-1.35,1.35],xt:Tt,yt:[[-1,'−1'],[1,'1']],xl:'t'});
  fn(a,t=>Math.sin(PI*t),NAVY,3,500);nT.forEach(n=>dot(a,n,0,RED,9))});
const x2=t=>sinc(t)*sinc(t);
function sampled(s,T0,title){const ws=2/T0;                           // ws in units of π
  const a=panel(s,{x:60,y:70,w:700,h:330,xr:[-3,3],yr:[0,1.12],xt:kt(-3,3),yt:[[0.5,'0.5'],[1,'1']],title:'x(t) and samples, T = '+title,xl:'t'});
  fn(a,x2,NAVY,3,600);range(Math.ceil(-3/T0),Math.floor(3/T0)).forEach(n=>dot(a,n*T0,x2(n*T0),RED,7));
  const top=1/T0,b=panel(s,{x:890,y:70,w:700,h:330,xr:[-6.6,6.6],yr:[0,top*1.25],xt:[[-6,'−6π'],[-4,'−4π'],[-2,'−2π'],[0,'0'],[2,'2π'],[4,'4π'],[6,'6π']],yt:[[top/2,(top/2).toFixed(2).replace(/\.?0+$/,'')],[top,String(+top.toFixed(2))]],title:'X_p(jω)',xl:'ω'});
  const rep=w=>range(-5,5).reduce((v,k)=>v+tri(w-k*ws,2),0)*top;
  if(ws<4){range(-4,4).forEach(k=>path(b,[[k*ws-2,0],[k*ws,top],[k*ws+2,0]],GREY,2,'8 6'));fn(b,rep,NAVY,4,1320)}
  else range(-4,4).forEach(k=>path(b,[[k*ws-2,0],[k*ws,top],[k*ws+2,0]],k?NAVY:BLUE,4));
  if(ws>4)[[2,ws-2],[2-ws,-2]].forEach(r=>{seg(b,r[0],top*0.1,r[1],top*0.1,GREEN,6);T(b.g,b.X((r[0]+r[1])/2),b.Y(top*0.16),'π',{s:26,c:GREEN,b:1})});
  T(b.g,b.X(ws),b.Y(top)-12,'ω_s',{s:24,c:RED,b:1})}
run('f7-sq',s=>{
  const a=panel(s,{x:60,y:50,w:700,h:200,xr:[-3,3],yr:[0,1.15],xt:kt(-3,3),yt:[[0.5,'0.5'],[1,'1']],title:'x(t)',xl:'t'});fn(a,x2,NAVY,3,600);
  const b=panel(s,{x:890,y:50,w:700,h:200,xr:[-6,6],yr:[0,1.15],xt:[[-4,'−4π'],[-2,'−2π'],[0,'0'],[2,'2π'],[4,'4π']],yt:[[1,'1']],title:'X(jω)',xl:'ω'});path(b,[[-6,0],[-2,0],[0,1],[2,0],[6,0]],NAVY,4)});
run('f7-t1',s=>sampled(s,0.4,'0.4'));
run('f7-t2',s=>sampled(s,0.5,'0.5'));
run('f7-t3',s=>sampled(s,2/3,'2/3'));
/* spectra of the worked signals: axis in units of 1000π rad/s */
const kp=v=>v===0?'0':(v<0?'−':'')+Math.abs(v)+'kπ';
function kspec(s,o){const a=panel(s,{x:84,y:o.y||40,w:850,h:o.h||250,xr:o.xr,yr:o.yr,xt:o.xt.map(v=>[v,kp(v)]),yt:o.yt||[],title:o.title||'X(jω)',xl:'ω',ts:21});return a}
run('f7-qa',s=>{const a=kspec(s,{xr:[-6,6],yr:[-2.6,3.4],h:300,xt:[-4,-2,0,2,4]});
  imp(a,0,2,NAVY,4);T(a.g,a.X(0),a.Y(2)-10,'2π δ',{s:24});[-2,2].forEach(w=>{imp(a,w,1,BLUE,4);T(a.g,a.X(w),a.Y(1)-10,'π',{s:26,c:BLUE})});
  imp(a,4,1,RED,4);T(a.g,a.X(4),a.Y(1)-10,'π/j',{s:26,c:RED});imp(a,-4,-1,RED,4);T(a.g,a.X(-4),a.Y(-1)+30,'−π/j',{s:26,c:RED})});
run('f7-qb',s=>{const a=kspec(s,{xr:[-7,7],yr:[0,1.4],xt:[-4,0,4],yt:[[1,'1']]});path(a,[[-7,0],[-4,0],[-4,1],[4,1],[4,0],[7,0]],NAVY,4)});
run('f7-qc',s=>{const a=kspec(s,{xr:[-10,10],yr:[0,4800],xt:[-8,0,8],yt:[[4000,'4000']]});path(a,[[-10,0],[-8,0],[0,4000],[8,0],[10,0]],NAVY,4)});
run('f7-qd',s=>{const a=kspec(s,{xr:[-24,24],yr:[0,0.75],xt:[-20,-12,0,12,20],yt:[[0.5,'1/2']]});[-16,16].forEach(c=>path(a,[[c-4,0],[c-4,0.5],[c+4,0.5],[c+4,0]],NAVY,4));path(a,[[-24,0],[24,0]],NAVY,2);
  [-16,16].forEach(c=>T(a.g,a.X(c),a.Y(0.55),'around '+kp(c),{s:21,c:BLUE}))});
run('f7-qe',s=>{const a=kspec(s,{xr:[-15,15],yr:[0,5200],xt:[-12,-4,0,4,12],yt:[[4000,'4000']]});path(a,[[-15,0],[-12,0],[-4,4000],[4,4000],[12,0],[15,0]],NAVY,4)});
run('f7-gbx',s=>{const a=panel(s,{x:60,y:40,w:1500,h:150,xr:[-6,15],yr:[0,1.5],xt:[[-4,'−4kπ'],[0,'0'],[4,'4kπ'],[5,'5kπ'],[9,'9kπ'],[13,'13kπ']],title:'x_2: two neighbouring copies when ω_s = 9000π',xl:'ω',ts:21});
  [0,9].forEach(c=>path(a,[[c-4,0],[c-4,1],[c+4,1],[c+4,0]],c?NAVY:BLUE,4));path(a,[[-6,0],[15,0]],NAVY,2);
  mk('rect',{x:a.X(4),y:a.Y(1),width:a.X(5)-a.X(4),height:a.Y(0)-a.Y(1),style:`fill:${GOLD};opacity:.45`},a.g);T(a.g,a.X(4.5),a.Y(1.14),'1000π',{s:22,c:GREEN,b:1})});
run('f7-gb',s=>{const a=panel(s,{x:60,y:50,w:820,h:250,xr:[-2,13],yr:[0,1.4],xt:[[0,'0'],[4,'ω_M'],[5.4,'ω_s − ω_M'],[9.4,'ω_s']],title:'first two copies of the spectrum',xl:'ω'});
  [0,9.4].forEach(c=>path(a,[[c-4,0],[c-4,1],[c+4,1],[c+4,0]],c?NAVY:BLUE,4));
  mk('rect',{x:a.X(4),y:a.Y(1),width:a.X(5.4)-a.X(4),height:a.Y(0)-a.Y(1),style:`fill:${GOLD};opacity:.4`},a.g);T(a.g,a.X(4.7),a.Y(1.12),'ω_g',{s:28,c:GREEN,b:1})});

/* ---------- section 4: reconstruction ---------- */
const zoh=(f,T0)=>t=>f(Math.floor(t/T0+1e-9)*T0);
const foh=(f,T0)=>t=>{const n=Math.floor(t/T0+1e-9),u=t/T0-n;return (1-u)*f(n*T0)+u*f((n+1)*T0)};
const bli=(f,T0)=>{const N=Math.round(400/T0),v=[];for(let n=-N;n<=N;n++)v.push(f(n*T0));
  return t=>{const u=t/T0,m=Math.round(u);if(Math.abs(u-m)<1e-9)return f(m*T0);
    const S=Math.sin(PI*u)/PI;let y=0;for(let n=-N;n<=N;n++)y+=v[n+N]*(n&1?-1:1)/(u-n);return S*y}};
function rows(s,list,make,o){o=o||{};                                  // one row per sampling period
  list.forEach((T0,i)=>{const y=38+i*(o.step||280),h=o.h||200,yr=o.yr||[0,2.25],yt=[[0,'0'],[2,'2']];
    const a=panel(s,{x:50,y,w:750,h,xr:[-5,5],yr,xt:[[-5,'−5'],[0,'0'],[5,'5']],yt,title:'T = '+T0+(T0>=0.1?': signal, samples, output':': signal and output'),ts:20});
    const g=make(sig,T0),b=panel(s,{x:880,y,w:750,h,xr:[-5,5],yr,xt:[[-5,'−5'],[0,'0'],[5,'5']],yt,title:'T = '+T0+': output alone',ts:20});
    const P=[];
    if(o.step0){const n0=Math.ceil(-5/T0-1e-9),n1=Math.floor(5/T0+1e-9);for(let n=n0-1;n<=n1;n++){P.push([n*T0,sig(n*T0)],[(n+1)*T0,sig(n*T0)])}}
    else if(o.lin){const n0=Math.floor(-5/T0),n1=Math.ceil(5/T0);for(let n=n0;n<=n1;n++)P.push([n*T0,sig(n*T0)])}
    else{const n=T0<0.05?900:700;for(let k=0;k<=n;k++){const t=-5+10*k/n;P.push([t,g(t)])}}
    fn(a,sig,GREY,4,800);path(a,P,RED,2.2);
    if(T0>=0.1)range(Math.ceil(-5/T0-1e-9),Math.floor(5/T0+1e-9)).forEach(n=>dot(a,n*T0,sig(n*T0),NAVY,T0<0.3?2.6:5));
    path(b,P,NAVY,2.5)})}
run('f7-test',s=>{const a=panel(s,{x:60,y:40,w:1520,h:240,xr:[-5,5],yr:[0,2.3],xt:kt(-5,5),yt:[[1,'1'],[2,'2']],title:'x(t) = |cos(0.7πt) + cos(1.3πt)| and its samples, T = 0.5',xl:'t'});
  fn(a,sig,NAVY,3,900);range(-10,10).forEach(n=>dot(a,n/2,sig(n/2),RED,7))});
run('f7-zoh1',s=>rows(s,[0.5,0.1],zoh,{step0:1}));
run('f7-zoh2',s=>rows(s,[0.05,0.01],zoh,{step0:1}));
run('f7-foh1',s=>rows(s,[0.5,0.1],foh,{lin:1}));
run('f7-foh2',s=>rows(s,[0.05,0.01],foh,{lin:1}));
run('f7-bl1',s=>rows(s,[0.5,0.1],bli,{yr:[-0.9,2.3]}));
run('f7-bl2',s=>rows(s,[0.05,0.01],bli,{yr:[-0.9,2.3]}));
run('f7-kern',s=>{                                                    // the pulses of the two holds
  const a=panel(s,{x:60,y:50,w:330,h:200,xr:[-1.8,1.8],yr:[0,1.3],xt:[[-1,'−T'],[0,'0'],[1,'T']],yt:[[1,'1']],title:'h_0(t), zero-order',xl:'t'});path(a,[[-1.8,0],[0,0],[0,1],[1,1],[1,0],[1.8,0]],NAVY,4);
  const b=panel(s,{x:60,y:370,w:330,h:200,xr:[-1.8,1.8],yr:[0,1.3],xt:[[-1,'−T'],[0,'0'],[1,'T']],yt:[[1,'1']],title:'h_1(t), first-order',xl:'t'});path(b,[[-1.8,0],[-1,0],[0,1],[1,0],[1.8,0]],NAVY,4)});
run('f7-lp',s=>{const a=panel(s,{x:50,y:60,w:520,h:260,xr:[-4,4],yr:[-0.35,1.25],xt:[[-3,'−3T'],[-2,'−2T'],[-1,'−T'],[0,'0'],[1,'T'],[2,'2T'],[3,'3T']],yt:[[1,'1']],title:'h_LP(t) when ω_c = ω_s/2',xl:'t',ts:19});
  fn(a,sinc,NAVY,3,500);range(-3,3).forEach(n=>dot(a,n,n?0:1,RED,7))});
run('f7-pulses',s=>{const T0=0.5,a=panel(s,{x:70,y:50,w:1500,h:400,xr:[-5,5],yr:[-0.75,2.35],xt:range(-9,9).filter(n=>n%2).map(n=>[n*T0,n===1?'T':n===-1?'−T':(n<0?'−':'')+Math.abs(n)+'T']).concat([[0,'0']]),yt:[[-0,'0'],[1,'1'],[2,'2']],xl:'t'});
  range(-10,10).forEach(n=>{const v=sig(n*T0);if(v>1e-6)fn(a,t=>v*sinc(t/T0-n),n===2?RED:GREY,n===2?4:1.6,500,n===2?'':'7 6')});
  fn(a,bli(sig,T0),BLUE,3,800);range(-10,10).forEach(n=>dot(a,n*T0,sig(n*T0),RED,7));
  T(a.g,a.X(1.25),a.Y(1.75),'the n = 2 pulse',{a:'start',s:24,c:RED,b:1})});
run('f7-ex-hold',s=>{const a=panel(s,{x:60,y:40,w:840,h:250,xr:[-1.4,3.6],yr:[-0.5,3.8],xt:[[-1,'−T'],[0,'0'],[1,'T'],[2,'2T'],[3,'3T']],yt:[[1,'1'],[2,'2'],[3,'3']],xl:'t'});
  const v={0:1,1:3,2:2},f=n=>v[n]||0;fn(a,t=>[0,1,2].reduce((y,n)=>y+v[n]*sinc(t-n),0),NAVY,3,400);
  path(a,[[-1.4,0],[-1,0],[0,1],[1,3],[2,2],[3,0],[3.6,0]],GREEN,3,'9 6');path(a,[[-1.4,0],[0,0],[0,1],[1,1],[1,3],[2,3],[2,2],[3,2],[3,0],[3.6,0]],GREY,3);
  seg(a,1.5,-0.5,1.5,3.8,RED,2,'6 6');[0,1,2].forEach(n=>dot(a,n,v[n],RED,8))});
run('f7-droop',s=>{const a=panel(s,{x:60,y:50,w:860,h:250,xr:[0,2],yr:[0,1.2],xt:[[0,'0'],[0.5,'ω_s/4'],[1,'ω_s/2'],[1.5,'3ω_s/4'],[2,'ω_s']],yt:[[0.405,'0.41'],[0.637,'0.64'],[1,'1']],title:'|H(jω)| / T',xl:'ω'});
  path(a,[[0,1],[1,1],[1,0],[2,0]],RED,3,'10 6');fn(a,u=>Math.abs(sinc(u/2)),NAVY,4,400);fn(a,u=>sinc(u/2)**2,GREEN,4,400);
  seg(a,1,0,1,0.637,GREY,2,'5 5');dot(a,1,0.637,NAVY,7);dot(a,1,0.405,GREEN,7)});

/* ---------- section 5: aliasing ---------- */
const two=t=>Math.cos(PI*t)+Math.cos(3*PI*t),alias=t=>Math.cos(PI*t)+Math.cos(2*PI*t);
function tpanel(s,y,h,title){return panel(s,{x:60,y,w:700,h,xr:[-1,1],yr:[-2.3,2.3],xt:[[-1,'−1'],[-0.5,'−0.5'],[0,'0'],[0.5,'0.5'],[1,'1']],yt:[[-2,'−2'],[0,'0'],[2,'2']],title,xl:'t'})}
function wpanel(s,y,h,title,top,lab){return panel(s,{x:890,y,w:700,h,xr:[-12,12],yr:[0,1.35],xt:[-11,-9,-7,-5,-3,-1,1,3,5,7,9,11].map(k=>[k,(k<0?'−':'')+(Math.abs(k)===1?'':Math.abs(k))+'π']),yt:[[1,top]],title,xl:'ω',ts:17})}
run('f7-al0',s=>{const a=tpanel(s,60,300,'x(t) = cos(πt) + cos(3πt)');fn(a,two,NAVY,3,500);
  const b=wpanel(s,60,300,'X(jω): impulse areas π','π');[-3,-1,1,3].forEach(w=>imp(b,w,1,BLUE,4))});
run('f7-al1',s=>{const a=tpanel(s,60,300,'samples, T_1 = 1/4');fn(a,two,NAVY,3,500);range(-4,4).forEach(n=>dot(a,n/4,two(n/4),RED,8));
  const b=wpanel(s,60,300,'X_p(jω),  ω_s = 8π','π/T_1');[-8,0,8].forEach(c=>[-3,-1,1,3].forEach(w=>imp(b,w+c,1,c?NAVY:BLUE,4)));
  path(b,[[-4,0],[-4,1.18],[4,1.18],[4,0]],RED,3,'10 6')});
run('f7-al2',s=>{const a=tpanel(s,60,300,'samples, T_2 = 2/5');fn(a,two,NAVY,3,500);fn(a,alias,RED,3,500,'10 7');range(-2,2).forEach(n=>dot(a,n*0.4,two(n*0.4),RED,8));
  const b=wpanel(s,60,300,'X_p(jω),  ω_s = 5π','π/T_2');[-15,-10,-5,0,5,10,15].forEach(c=>[-3,-1,1,3].forEach(w=>{const v=w+c;if(Math.abs(v)<=12)imp(b,v,1,Math.abs(v)<2.5?BLUE:NAVY,4)}));
  path(b,[[-2.5,0],[-2.5,1.18],[2.5,1.18],[2.5,0]],RED,3,'10 6')});
run('f7-al-fold',s=>{const a=panel(s,{x:90,y:40,w:780,h:300,xr:[0,2],yr:[0,0.62],xt:[[0,'0'],[0.5,'ω_s/2'],[1,'ω_s'],[1.5,'3ω_s/2'],[2,'2ω_s']],yt:[[0.5,'ω_s/2']],title:'recovered frequency ω_a',xl:'ω_0'});
  path(a,[[0,0],[0.5,0.5],[1,0],[1.5,0.5],[2,0]],NAVY,4);dot(a,0.6,0.4,RED,8);T(a.g,a.X(0.6)+14,a.Y(0.4),'3π → 2π',{a:'start',s:23,c:RED,b:1})});
run('f7-al-7k',s=>{const a=panel(s,{x:60,y:40,w:860,h:260,xr:[0,1],yr:[-1.3,1.3],xt:[[0,'0'],[0.2,'0.2'],[0.4,'0.4'],[0.6,'0.6'],[0.8,'0.8'],[1,'1 ms']],yt:[[-1,'−1'],[1,'1']],xl:'t'});
  fn(a,t=>Math.cos(2*PI*7*t),NAVY,3,600);fn(a,t=>Math.cos(2*PI*3*t),RED,3,600,'10 7');range(0,10).forEach(n=>dot(a,n/10,Math.cos(2*PI*7*n/10),RED,8))});
run('f7-al-sin',s=>{const a=panel(s,{x:60,y:40,w:860,h:260,xr:[0,1],yr:[-1.3,1.3],xt:[[0,'0'],[0.2,'0.2'],[0.4,'0.4'],[0.6,'0.6'],[0.8,'0.8'],[1,'1 ms']],yt:[[-1,'−1'],[1,'1']],xl:'t'});
  fn(a,t=>Math.sin(2*PI*7*t),NAVY,3,600);fn(a,t=>-Math.sin(2*PI*3*t),RED,3,600,'10 7');range(0,10).forEach(n=>dot(a,n/10,Math.sin(2*PI*7*n/10),RED,8))});
}

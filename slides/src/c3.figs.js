/* Figures of the Ch. 3 deck. Every plot is computed from its formula. */
{
const F=(id,fn)=>{const s=$(id);if(s)fn(s)};
const num=v=>String(Math.round(v*1000)/1000).replace('-','−');
const tk=a=>a.map(v=>[v,num(v)]);
const sinc=(x)=>Math.abs(x)<1e-12?1:Math.sin(x)/x;
const mod=(n,N)=>((n%N)+N)%N;
/* one set of axes inside an svg */
function ax(s,o){return axes(s,Object.assign({grid:false},o))}
/* a full-width row plot: left margin for the y ticks, title above */
function row(s,y,h,o){return ax(s,Object.assign({x:110,y,w:1530,h},o))}
/* a half-width panel used for spectra and responses */
function half(s,o){const H=+s.getAttribute('height');return ax(s,Object.assign({x:110,y:20,w:680,h:H-95,ylOff:80},o))}
function st(a,ks,f,r){return stems(a,ks,ks.map(f),r||6)}
/* phase stems: a zero coefficient has no phase, so it gets no mark */
function stp(a,ks,z,r){const K=ks.filter(k=>mag(z(k))>1e-9);return st(a,K,k=>ang(z(k)),r)}
function line(a,f,n,cls){return curve(a,f,a.o.xr[0],a.o.xr[1],n||900,cls)}
const PT=[[-PI,'−π'],[-PI/2,'−π/2'],[0,'0'],[PI/2,'π/2'],[PI,'π']];
const PH=[[-PI/2,'−π/2'],[0,'0'],[PI/2,'π/2']];
const W6=[[-6*PI,'−6π'],[-3*PI,'−3π'],[0,'0'],[3*PI,'3π'],[6*PI,'6π']];
/* phase of a complex number, zero when the value itself is zero */
const ang=z=>Math.hypot(z[0],z[1])<1e-9?0:Math.atan2(z[1],z[0]);
const mag=z=>Math.hypot(z[0],z[1]);
const cmul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];
const pol=(r,p)=>[r*Math.cos(p),r*Math.sin(p)];
/* real signal from a list of [k, coefficient] pairs */
const synth=(c,w0)=>t=>c.reduce((s,[k,z])=>s+z[0]*Math.cos(k*w0*t)-z[1]*Math.sin(k*w0*t),0);

/* ---- example: 1 + 0.5 cos 2πt + sin 3πt ---- */
const ex1=k=>k===0?[1,0]:Math.abs(k)===2?[.25,0]:k===3?[0,-.5]:k===-3?[0,.5]:[0,0];
F('f-ex1-x',s=>{const a=row(s,20,180,{xr:[-4,4],yr:[-.8,2.6],xt:tk(range(-4,4)),yt:tk([0,1,2]),xl:'t',yl:'x(t)',ylOff:60});line(a,t=>1+.5*Math.cos(2*PI*t)+Math.sin(3*PI*t),1200)});
F('f-ex1-m',s=>{const a=half(s,{xr:[-3.5,3.5],yr:[0,1.15],xt:kt(-3,3),yt:tk([0,.25,.5,1]),xl:'k',yl:'|a_k|'});st(a,range(-3,3),k=>mag(ex1(k)),8)});
F('f-ex1-p',s=>{const a=half(s,{xr:[-3.5,3.5],yr:[-2,2],xt:kt(-3,3),yt:PH,xl:'k',yl:'∠a_k'});stp(a,range(-3,3),ex1,8)});
/* ---- home exercise: 3 + 5 cos + 4 sin ---- */
const hw=k=>k===0?[3,0]:k===8?pol(2.5,PI/4):k===-8?pol(2.5,-PI/4):k===3?pol(2,-7*PI/10):k===-3?pol(2,7*PI/10):[0,0];
F('f-hw1-x',s=>{const a=row(s,20,190,{xr:[-5,5],yr:[-10,15],xt:tk(range(-5,5)),yt:tk([-5,0,5,10]),xl:'t',yl:'x(t)',ylOff:66});line(a,t=>3+5*Math.cos(10*PI*t/3+PI/4)+4*Math.sin(5*PI*t/4-PI/5),1500)});
F('f-hw1-m',s=>{const a=half(s,{xr:[-9,9],yr:[0,3.4],xt:kt(-8,8,2),yt:tk([0,1,2,3]),xl:'k',yl:'|a_k|'});st(a,range(-8,8),k=>mag(hw(k)))});
F('f-hw1-p',s=>{const a=half(s,{xr:[-9,9],yr:[-PI,PI],xt:kt(-8,8,2),yt:PT,xl:'k',yl:'∠a_k'});stp(a,range(-8,8),hw)});

/* ---- rectangular wave ---- */
const rect=(t,T,T1)=>Math.abs(t-T*Math.round(t/T))<T1?1:0;
/* step signal drawn exactly, with vertical edges */
function steps(a,T,T1){const [lo,hi]=a.o.xr,P=[];let y=rect(lo+1e-9,T,T1);P.push([lo,y]);
  const e=[];for(let m=Math.floor(lo/T)-1;m<=Math.ceil(hi/T)+1;m++)e.push(m*T-T1,m*T+T1);
  e.filter(v=>v>lo&&v<hi).sort((p,q)=>p-q).forEach(v=>{P.push([v,y]);y=rect(v+1e-6,T,T1);P.push([v,y])});P.push([hi,y]);return pts(a,P)}
F('f-rect',s=>{const a=row(s,30,300,{xr:[-6,6],yr:[0,1.25],xt:[[-4,'−T'],[-2,'−T/2'],[-1,'−T_1'],[0,'0'],[1,'T_1'],[2,'T/2'],[4,'T']],yt:tk([0,.5,1]),xl:'t',yl:'x(t)'});steps(a,4,1)});
const ak=m=>k=>k===0?2/m:Math.sin(2*PI*k/m)/(k*PI);          /* m = T/T1 */
function specRows(s,ms,H,gap){ms.forEach((m,i)=>{const mx=2/m;const a=row(s,34+i*(H+gap),H,{xr:[-31,31],yr:[-.25*mx,1.15*mx],xt:kt(-30,30,5),yt:tk([0,+mx.toFixed(4)]),title:'T = '+m+' T_1',yl:'a_k',ylOff:80,xl:i===ms.length-1?'k':''});st(a,range(-30,30),ak(m),4.5)})}
F('f-spec1',s=>specRows(s,[4,8,16],140,70));
F('f-spec2',s=>specRows(s,[32,64],200,90));
F('f-env',s=>{[4,8,16].forEach((m,i)=>{const T=m,w0=2*PI/T;const a=ax(s,{x:110+i*535,y:40,w:460,h:360,xr:[-3*PI,3*PI],yr:[-.7,2.3],xt:[[-2*PI,'−2π'],[-PI,'−π'],[0,'0'],[PI,'π'],[2*PI,'2π']],yt:i===0?tk([0,1,2]):[],title:'T = '+m+' T_1',xl:'ω T_1',yl:i===0?'T a_k':''});
  line(a,w=>2*sinc(w),600,'env');const K=Math.floor(3*PI/w0-1e-9);st(a,range(-K,K),k=>k*w0,0);a.g.lastChild.remove();
  const g=mk('g',{},a.g);range(-K,K).forEach(k=>{const x=a.X(k*w0),y=a.Y(2*sinc(k*w0));const q=mk('g',{class:'stem'},g);mk('line',{x1:x,x2:x,y1:a.Y(0),y2:y},q);mk('circle',{cx:x,cy:y,r:4},q)})})});

/* ---- partial sums ---- */
const xr4=N=>t=>{let v=.5;for(let k=1;k<=N;k+=2)v+=2*(((k-1)/2)%2?-1:1)/(k*PI)*Math.cos(k*PI*t/2);return v};
function psRows(s,list,H,gap,o,f0){list.forEach((it,i)=>{const a=row(s,34+i*(H+gap),H,Object.assign({title:it[1],yl:it[2],ylOff:70,xl:i===list.length-1?'t':''},o));it[0]===0?f0(a):line(a,it[0],2400,'ln thin')})}
const R4={xr:[-6,6],yr:[-.18,1.22],xt:tk(range(-6,6)),yt:tk([0,.5,1])};
F('f-ps1',s=>psRows(s,[[0,'T_1 = 1, T = 4','x(t)'],[xr4(3),'N = 3,   MSE = 0.025','x_3(t)'],[xr4(9),'N = 9,   MSE = 0.010','x_9(t)']],150,72,R4,a=>steps(a,4,1)));
F('f-ps2',s=>psRows(s,[[xr4(27),'N = 27,   MSE = 0.004',''],[xr4(81),'N = 81,   MSE = 0.001','']],220,86,R4));
F('f-gibbs',s=>{const a=ax(s,{x:100,y:40,w:760,h:500,xr:[-1.3,-.5],yr:[-.15,1.2],xt:tk([-1.2,-1,-.8,-.6]),yt:tk([0,.5,1,1.09]),xl:'t',yl:'x_N(t)',ylOff:76});
  pts(a,[[-1.3,0],[-1,0],[-1,1],[-.5,1]],'ln ref');
  [[9,'#8A8FA8',830],[27,'#1f6fb8',860],[81,'#C8102E',890]].forEach(([N,c],i)=>{const p=line(a,xr4(N),1500,'ln thin');p.style.stroke=c;const t=txt(a.g,640,400+i*36,'N = '+N,'tk','start');t.style.fill=c})});
/* ---- sawtooth ---- */
const saw=t=>t-Math.round(t);
const sawN=N=>t=>{let v=0;for(let k=1;k<=N;k++)v+=(k%2?1:-1)*Math.sin(2*PI*k*t)/(PI*k);return v};
function sawSig(a){[-2,-1,0,1,2].forEach(m=>{pts(a,[[m-.5,-.5],[m+.5,.5]]);pts(a,[[m+.5,.5],[m+.5,-.5]],'ln thin')})}
const R5={xr:[-1.5,1.5],yr:[-.68,.68],xt:tk([-1.5,-1,-.5,0,.5,1,1.5]),yt:tk([-.5,0,.5])};
F('f-saw-x',s=>{const a=row(s,20,150,Object.assign({xl:'t',yl:'x(t)',ylOff:70},R5));sawSig(a)});
F('f-saw-m',s=>{const a=half(s,{xr:[-11,11],yr:[0,.19],xt:kt(-10,10,2),yt:tk([0,.08,.16]),xl:'k',yl:'|a_k|'});st(a,range(-10,10),k=>k?1/(2*PI*Math.abs(k)):0)});
F('f-saw-p',s=>{const a=half(s,{xr:[-11,11],yr:[-2,2],xt:kt(-10,10,2),yt:PH,xl:'k',yl:'∠a_k'});stp(a,range(-10,10),k=>k?[0,(k%2?-1:1)/k]:[0,0])});
F('f-sps1',s=>psRows(s,[[sawN(3),'N = 3,   MSE = 0.014','x_3(t)'],[sawN(9),'N = 9,   MSE = 0.005','x_9(t)']],200,92,R5));
F('f-sps2',s=>psRows(s,[[sawN(27),'N = 27,   MSE = 0.002',''],[sawN(81),'N = 81,   MSE = 0.001','']],220,86,R5));
/* ---- impulse train ---- */
function arrows(a,ks,h,lab){ks.forEach(k=>{const x=a.X(k);mk('line',{x1:x,x2:x,y1:a.Y(0),y2:a.Y(h)+14,class:'ln'},a.g);const p=mk('path',{d:`M${x-11} ${a.Y(h)+18}L${x} ${a.Y(h)-4}L${x+11} ${a.Y(h)+18}Z`},a.g);p.style.fill='#1f6fb8';txt(a.g,x+34,a.Y(h)+6,lab,'tk')})}
F('f-comb-x',s=>{const a=ax(s,{x:60,y:30,w:660,h:210,xr:[-2.6,2.6],yr:[0,1.4],xt:[[-2,'−2T'],[-1,'−T'],[0,'0'],[1,'T'],[2,'2T']],yt:[],xl:'t',title:'x(t)'});arrows(a,range(-2,2),1,'(1)')});
F('f-comb-a',s=>{const a=ax(s,{x:60,y:30,w:660,h:210,xr:[-5.6,5.6],yr:[0,1.4],xt:kt(-5,5),yt:[[1,'1/T']],xl:'k',title:'a_k'});st(a,range(-5,5),()=>1,7)});

/* ---- DT: two sinusoids ---- */
const d1=k=>k===10?[0,-.5]:k===-10?[0,.5]:k===9?pol(.5,PI/5):k===-9?pol(.5,-PI/5):[0,0];
F('f-dt1-x',s=>{const a=row(s,20,200,{xr:[-25,25],yr:[-2.2,2.2],xt:kt(-24,24,8),yt:tk([-2,-1,0,1,2]),xl:'n',yl:'x[n]',ylOff:60});st(a,range(-24,24),n=>Math.sin(5*PI*n/6)+Math.cos(3*PI*n/4+PI/5),5)});
F('f-dt1-m',s=>{const a=half(s,{xr:[-12.8,12.8],yr:[0,.6],xt:kt(-12,12,3),yt:tk([0,.5]),xl:'k',yl:'|a_k|'});st(a,range(-12,11),k=>mag(d1(k)))});
F('f-dt1-p',s=>{const a=half(s,{xr:[-12.8,12.8],yr:[-2,2],xt:kt(-12,12,3),yt:PH,xl:'k',yl:'∠a_k'});stp(a,range(-12,11),d1)});
/* ---- DT rectangular wave ---- */
const drect=(N,N1)=>n=>{const m=mod(n,N);return m<=N1||m>=N-N1?1:0};
F('f-drect',s=>{const a=row(s,30,220,{xr:[-13,13],yr:[0,1.25],xt:[[-9,'−N'],[-2,'−N_1'],[0,'0'],[2,'N_1'],[9,'N']],yt:tk([0,.5,1]),xl:'n',yl:'x[n]'});st(a,range(-12,12),drect(9,2))});
const dak=(N,N1)=>k=>mod(k,N)===0?(2*N1+1)/N:Math.sin(2*PI*k*(N1+.5)/N)/Math.sin(PI*k/N)/N;
F('f-dspec',s=>{[10,20,30].forEach((N,i)=>{const mx=5/N;const a=row(s,34+i*210,140,{xr:[-41,41],yr:[-.35*mx,1.15*mx],xt:kt(-40,40,10),yt:tk([0,+mx.toFixed(3)]),title:'N = '+N+',  N_1 = 2',yl:'a_k',ylOff:80,xl:i===2?'k':''});st(a,range(-40,40),dak(N,2),4)})});
/* truncated DT series of a period-N signal given by its samples */
function dtrunc(x,N,M){const A=range(0,N-1).map(k=>{let re=0,im=0;for(let n=0;n<N;n++){const p=-2*PI*k*n/N;re+=x(n)*Math.cos(p)/N;im+=x(n)*Math.sin(p)/N}return [k>N/2?k-N:k,re,im]});
  return n=>A.reduce((s,[k,re,im])=>Math.abs(k)<=M?s+re*Math.cos(2*PI*k*n/N)-im*Math.sin(2*PI*k*n/N):s,0)}
function dRows(s,list,H,gap,o){list.forEach((it,i)=>{const a=row(s,34+i*(H+gap),H,Object.assign({title:it[1],yl:it[2],ylOff:70,xl:i===list.length-1?'n':''},o));st(a,range(Math.ceil(o.xr[0]),Math.floor(o.xr[1])),it[0],5)})}
const D9={xr:[-12.8,12.8],yr:[-.2,1.3],xt:kt(-12,12,4),yt:tk([0,.5,1])},r9=drect(9,2);
F('f-drec1',s=>dRows(s,[[r9,'original:  N = 9,  N_1 = 2','x[n]'],[dtrunc(r9,9,1),'M = 1,   MSE = 0.042','x_1[n]'],[dtrunc(r9,9,2),'M = 2,   MSE = 0.035','x_2[n]']],120,62,D9));
F('f-drec2',s=>dRows(s,[[dtrunc(r9,9,3),'M = 3,   MSE = 0.011','x_3[n]'],[dtrunc(r9,9,4),'M = 4,   MSE = 0.000','x_4[n]']],185,88,D9));
/* ---- DT sawtooth ---- */
const dsaw=n=>mod(n+5,11)-5;
const dsb=k=>{let v=0;for(let n=1;n<=5;n++)v+=n*Math.sin(2*PI*k*n/11);return [0,-2*v/11]};
const DS={xr:[-16.8,16.8],yr:[-6.5,6.5],xt:kt(-16,16,4),yt:tk([-5,0,5])};
F('f-dsaw-x',s=>{const a=row(s,20,200,Object.assign({xl:'n',yl:'x[n]',ylOff:60},DS));st(a,range(-16,16),dsaw,5)});
F('f-dsaw-m',s=>{const a=half(s,{xr:[-21,21],yr:[0,2.1],xt:kt(-20,20,5),yt:tk([0,.5,1,1.5,2]),xl:'k',yl:'|a_k|'});st(a,range(-20,20),k=>mod(k,11)?mag(dsb(k)):0,4.5)});
F('f-dsaw-p',s=>{const a=half(s,{xr:[-21,21],yr:[-2,2],xt:kt(-20,20,5),yt:PH,xl:'k',yl:'∠a_k'});stp(a,range(-20,20),k=>mod(k,11)?dsb(k):[0,0],4.5)});
F('f-dsr1',s=>dRows(s,[[dsaw,'original','x[n]'],[dtrunc(dsaw,11,2),'M = 2,   MSE = 1.990','x_2[n]'],[dtrunc(dsaw,11,3),'M = 3,   MSE = 1.115','x_3[n]']],140,70,DS));
F('f-dsr2',s=>dRows(s,[[dtrunc(dsaw,11,4),'M = 4,   MSE = 0.510','x_4[n]'],[dtrunc(dsaw,11,5),'M = 5,   MSE = 0.000','x_5[n]']],185,88,DS));

/* ---- circuits ---- */
function circuit(s,hp){const g=mk('g',{},s);const L=(d)=>mk('path',{d,class:'wire'},g);const dot=(x,y)=>mk('circle',{cx:x,cy:y,r:7,class:'wire'},g);
  dot(80,60);dot(560,60);
  if(!hp){L('M87 60H200');L('M200 60l10 -18l20 36l20 -36l20 36l20 -36l20 36l10 -18');L('M320 60H553');L('M430 60V105M400 105H460M400 125H460M430 125V170');txt(g,260,28,'R = 1','tk');txt(g,492,122,'C = 1','tk')}
  else{L('M87 60H248M248 30V90M272 30V90M272 60H553');L('M430 60V80l-18 8l36 16l-36 16l36 16l-36 16l18 8v10');txt(g,260,20,'C = 1','tk');txt(g,500,128,'R = 1','tk')}
  L('M405 170H455M415 180H445M424 190H436');txt(g,40,68,'v_i','lb');txt(g,605,68,'v_o','lb')}
F('f-rc-lp',s=>circuit(s,false));F('f-rc-hp',s=>circuit(s,true));

/* ---- CT filters ---- */
const Hlp=w=>[1/(1+w*w),-w/(1+w*w)],Hhp=w=>[w*w/(1+w*w),w/(1+w*w)];
function resp(id,f,o){F(id,s=>{const a=half(s,o);f(a)})}
const RM={xr:[-6*PI,6*PI],yr:[0,1.12],xt:W6,yt:tk([0,.5,1]),xl:'ω'};
const RP={xr:[-6*PI,6*PI],yr:[-1.8,1.8],xt:W6,yt:PH,xl:'ω'};
resp('f-lp-m',a=>line(a,w=>mag(Hlp(w)),1200),Object.assign({yl:'|H(jω)|'},RM));
resp('f-lp-p',a=>line(a,w=>-Math.atan(w),1200),Object.assign({yl:'∠H(jω)'},RP));
resp('f-hp-m',a=>line(a,w=>mag(Hhp(w)),1200),Object.assign({yl:'|H(jω)|'},RM));
resp('f-hp-p',a=>{curve(a,w=>-PI/2-Math.atan(w),-6*PI,-1e-4,700);curve(a,w=>PI/2-Math.atan(w),1e-4,6*PI,700)},Object.assign({yl:'∠H(jω)'},RP));
const K3=range(-3,3);
const ain=k=>k===0?[1,0]:Math.abs(k)===1?[.5,0]:k===2?[0,-.5]:k===-2?[0,.5]:k===3?pol(.5,PI/3):pol(.5,-PI/3);
const blp=k=>cmul(ain(k),Hlp(k*PI)),bhp=k=>cmul(ain(k),Hhp(k*PI));
function spec(id,title,f,o,z){F(id,s=>{const H=+s.getAttribute('height');const a=ax(s,Object.assign({x:110,y:36,w:680,h:H-110,ylOff:80,xl:'k',title},o));const ks=range(Math.ceil(o.xr[0]),Math.floor(o.xr[1])).filter(k=>!z||mag(z(k))>1e-9);
  st(a,ks,f,7);ks.forEach(k=>{const v=f(k),y=a.Y(v);let dy=v<-1e-9?22:-8;               // value label beside its dot
    if(y+dy-22<a.o.y)dy=22;else if(y+dy+2>a.o.y+a.o.h)dy=-8;                      // flip it inside the frame near an edge
    txt(a.g,a.X(k)+28,y+dy,v.toFixed(2).replace('-','−'),'vl')})})}
const SM=m=>({xr:[-3.6,3.6],yr:[0,m],xt:kt(-3,3),yt:tk([0,.5,1].filter(v=>v<=m))});
const SP={xr:[-3.6,3.6],yr:[-PI-.5,PI+.5],xt:kt(-3,3),yt:PT};
spec('f-lpa-m','|a_k|',k=>mag(ain(k)),SM(1.2));spec('f-lpa-p','∠a_k',k=>ang(ain(k)),SP,ain);
spec('f-lpb-m','|b_k|',k=>mag(blp(k)),SM(1.2));spec('f-lpb-p','∠b_k',k=>ang(blp(k)),SP,blp);
spec('f-hpa-m','|a_k|',k=>mag(ain(k)),SM(1.2));spec('f-hpa-p','∠a_k',k=>ang(ain(k)),SP,ain);
spec('f-hpb-m','|b_k|',k=>mag(bhp(k)),SM(.65));spec('f-hpb-p','∠b_k',k=>ang(bhp(k)),SP,bhp);
const xin=synth(K3.map(k=>[k,ain(k)]),PI),ylp=synth(K3.map(k=>[k,blp(k)]),PI),yhp=synth(K3.map(k=>[k,bhp(k)]),PI);
function sigRow(id,f,yr,yt,yl){F(id,s=>{const H=+s.getAttribute('height');const a=row(s,20,H-90,{xr:[-6,6],yr,xt:tk(range(-6,6)),yt:tk(yt),xl:'t',yl,ylOff:66});line(a,f,2000)})}
sigRow('f-lp-x',xin,[-2.2,3.2],[-1,0,1,2],'x(t)');sigRow('f-lp-y',ylp,[.4,1.6],[.5,1,1.5],'y(t)');sigRow('f-hp-y',yhp,[-3,2.2],[-2,0],'y(t)');sigRow('f-hp-x',xin,[-2.2,3.2],[0,2],'x(t)');

/* ---- DT filters ---- */
F('f-h-hp',s=>{const a=ax(s,{x:60,y:34,w:520,h:148,xr:[-1.5,2.5],yr:[-.8,.8],xt:kt(-1,2),yt:tk([-.5,0,.5]),xl:'n',title:'h[n]'});st(a,range(-1,2),n=>n===0?.5:n===1?-.5:0,8)});
F('f-dimp',s=>{const a=ax(s,{x:60,y:30,w:520,h:100,xr:[-6.8,6.8],yr:[0,1.3],xt:kt(-4,4,4),yt:tk([1]),xl:'n',title:'x[n]'});st(a,range(-6,6),n=>mod(n,4)?0:1,6)});
const DM={xr:[-PI,PI],yr:[0,1.12],xt:PT,yt:tk([0,.5,1]),xl:'ω'};
const DP={xr:[-PI,PI],yr:[-1.8,1.8],xt:PT,yt:PH,xl:'ω'};
resp('f-dhp-m',a=>line(a,w=>Math.abs(Math.sin(w/2))),Object.assign({yl:'magnitude'},DM));
resp('f-dhp-p',a=>{curve(a,w=>-PI/2-w/2,-PI,-1e-4,200);curve(a,w=>PI/2-w/2,1e-4,PI,200)},Object.assign({yl:'phase (rad)'},DP));
resp('f-dlp-m',a=>line(a,w=>Math.cos(w/2)),Object.assign({yl:'magnitude'},DM));
resp('f-dlp-p',a=>{line(a,w=>-w/2);[-PI,PI].forEach(w=>{const c=mk('circle',{cx:a.X(w),cy:a.Y(-w/2),r:7},a.g);c.style.fill='#fff';c.style.stroke='#1f6fb8';c.style.strokeWidth='3'})},Object.assign({yl:'phase (rad)'},DP));
const Q=range(-1,2),SQ=(m,yt)=>({xr:[-1.6,2.6],yr:[0,m],xt:kt(-1,2),yt:tk(yt)}),SQP={xr:[-1.6,2.6],yr:[-PI/2-.3,PI/2+.3],xt:kt(-1,2),yt:PH};
const dH=(sg,k)=>{const w=k*PI/2;return [(1+sg*Math.cos(w))/2,-sg*Math.sin(w)/2]};
const dbh=k=>cmul([.25,0],dH(-1,k)),dbl=k=>cmul([.25,0],dH(1,k));
spec('f-dhpa-m','|a_k|',()=>.25,SQ(.32,[0,.1,.2]));spec('f-dhpa-p','∠a_k',()=>0,SQP,()=>[.25,0]);
spec('f-dlpa-m','|a_k|',()=>.25,SQ(.32,[0,.1,.2]));spec('f-dlpa-p','∠a_k',()=>0,SQP,()=>[.25,0]);
spec('f-dhpb-m','|b_k|',k=>mag(dbh(k)),SQ(.32,[0,.1,.2]));spec('f-dhpb-p','∠b_k',k=>ang(dbh(k)),SQP,dbh);
spec('f-dlpb-m','|b_k|',k=>mag(dbl(k)),SQ(.32,[0,.1,.2]));spec('f-dlpb-p','∠b_k',k=>ang(dbl(k)),SQP,dbl);
const imp=n=>mod(n,4)?0:1;
function dsig(id,f,yr,yt,title){F(id,s=>{const W=+s.getAttribute('width'),H=+s.getAttribute('height');const a=ax(s,{x:110,y:36,w:W-134,h:H-110,xr:[-12.8,12.8],yr,xt:kt(-12,12,4),yt:tk(yt),xl:'n',title,ylOff:80});st(a,range(-12,12),f,6)})}
dsig('f-dhp-x',imp,[0,1.25],[0,.5,1],'x[n]');
dsig('f-dhp-y',n=>.5*imp(n)-.5*imp(n-1),[-.65,.65],[-.5,0,.5],'y[n]');
dsig('f-dlp-x',imp,[0,1.25],[0,.5,1],'x[n]');
dsig('f-dlp-y',n=>.5*imp(n)+.5*imp(n-1),[0,.65],[0,.5],'y[n]');

/* ---- small sketches ---- */
const train=(P,o)=>n=>mod(n-o,P)===0?1:0;
F('f-lcm',s=>{const A=train(2,0),C=train(3,2),list=[[A,'period 2'],[n=>2*C(n),'period 3'],[n=>A(n)+2*C(n),'sum: period 6']];
  list.forEach((it,i)=>{const a=row(s,34+i*168,100,{xr:[-6.8,12.8],yr:[0,3.6],xt:kt(-6,12),yt:tk([0,1,2,3]),title:it[1],xl:i===2?'n':''});const K=range(-6,12).filter(n=>it[0](n));st(a,K,it[0],7)})});
function cplane(s,x,y,w,h,xr,yr){const a=ax(s,{x,y,w,h,xr,yr,xt:[],yt:[]});mk('line',{x1:a.X(0),x2:a.X(0),y1:y,y2:y+h,class:'zl'},a.g);
  return {a,vec:(px,py,lab,dx)=>{mk('line',{x1:a.X(0),y1:a.Y(0),x2:a.X(px),y2:a.Y(py),class:'ln'},a.g);const c=mk('circle',{cx:a.X(px),cy:a.Y(py),r:8},a.g);c.style.fill='#1f6fb8';txt(a.g,a.X(px)+(dx||36),a.Y(py)-12,lab,'lb')}}}
F('f-cplane',s=>{const p=cplane(s,60,10,580,250,[-2.5,4],[-.5,2.4]);p.vec(1,0,'1');p.vec(0,2,'2j');txt(p.a.g,p.a.X(.42),p.a.Y(1.05),'π/2','tk');txt(p.a.g,p.a.X(3.6),p.a.Y(0)-12,'Re','tk');txt(p.a.g,p.a.X(0)-26,p.a.Y(2.15),'Im','tk')});
F('f-angle',s=>{const p=cplane(s,60,20,600,520,[-.3,1.6],[-.3,1.6]);const w=1.2;p.vec(1,w,'1 + jω',70);
  mk('line',{x1:p.a.X(1),x2:p.a.X(1),y1:p.a.Y(0),y2:p.a.Y(w),class:'ln ref'},p.a.g);mk('line',{x1:p.a.X(0),x2:p.a.X(w),y1:p.a.Y(w),y2:p.a.Y(w),class:'ln ref'},p.a.g).setAttribute('x2',p.a.X(1));
  txt(p.a.g,p.a.X(1),p.a.Y(0)+30,'1','tk');txt(p.a.g,p.a.X(0)-24,p.a.Y(w)+8,'ω','lb');txt(p.a.g,p.a.X(.22),p.a.Y(.09),'θ','lb');txt(p.a.g,p.a.X(1.5),p.a.Y(0)-12,'Re','tk');txt(p.a.g,p.a.X(0)-30,p.a.Y(1.48),'Im','tk')});
}

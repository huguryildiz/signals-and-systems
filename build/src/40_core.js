/* ==========================================================================
   Application core — state, storage, routing, navigation, overlays.
   Presentation logic only. Course content lives in the CONTENT modules.
   ========================================================================== */
const APP = (() => {

  /* ---------- privacy-preserving local store (device only, never network) --- */
  const STORE_KEY = 'sigsys.v1.progress';
  const mem = {};
  const store = {
    ok:(()=>{ try{ const k='__t'; localStorage.setItem(k,'1'); localStorage.removeItem(k); return true; }
              catch(e){ return false; } })(),
    read(){
      if(!store.ok) return mem.data || (mem.data={});
      try{ return JSON.parse(localStorage.getItem(STORE_KEY)||'{}'); }catch(e){ return {}; }
    },
    write(d){
      if(!store.ok){ mem.data=d; return; }
      try{ localStorage.setItem(STORE_KEY, JSON.stringify(d)); }catch(e){ mem.data=d; }
    },
    clear(){ mem.data={}; if(store.ok){ try{ localStorage.removeItem(STORE_KEY); }catch(e){} } }
  };

  const state = {
    i: 0,               // scene index
    step: 0,            // reveal step inside the scene
    mode: 'lecture',    // 'lecture' | 'study' — fixed; the course is taught from these pages
    edition: 'instructor', // 'student' | 'instructor' — fixed; the published copy is built as the student one
    visited: {},
    sidebar: 'on',      // contents rail
    theme: 'light',     // 'light' | 'dark'
    pointer: 'arrow',   // 'laser' | 'arrow' — the laser is off until it is turned on
    trail:   'off',     // 'fade' | 'hold' | 'off' — ink drawn while the button is held
    inkWas:  'fade',    // the ink the laser comes back to when it is turned on again
    trailSec: 1,        // seconds a faded trail stays fully visible
    paper:   'blank',   // 'blank' | 'grid' | 'lined' — the board's paper
    quiz: {},           // qid -> {picked, correct, attempts, revealed}
    drillPage: {},      // module id -> index of the drill question on screen
    secOpen: {},        // section number -> the reader's own open/closed choice
    layout: 'wide',     // 'wide' | 'phone' — read from the screen, never stored
    rail: 'on'          // the rail as the wide layout left it; this is what is stored
  };

  /* ---------- the two layouts ----------
     The stage below is a fixed 1920×1080 drawing scaled to fit whatever room
     it is given. That works down to a small laptop window and fails on a phone
     held upright: at 390 px of width the factor is about a fifth, and nothing
     on the page can be read. Below the width where the factor stops being
     honest the stage is not shrunk further — it is dropped. The scene becomes
     one fluid column of real pixels that scrolls, the contents rail becomes a
     drawer over it, and the header keeps only the controls a thumb reaches for.
     The measure is content-driven and holds only for a screen held upright.
     A window narrower than 760 px cannot hold the two-column editorial grid or a
     readable line at the scale the basis is then reduced to, and a screen up to
     1024 px wide with a finger on it is a tablet held as a page, which the
     stage fits at about two fifths — small print at arm's length. Both ask for
     the column, in real pixels. A screen on its side, a phone included, gets
     the slide exactly as the desktop does: the stage scaled to its height, the
     same page the lecture shows. A laptop window is neither, because a mouse
     is not a finger. */
  const NARROW = matchMedia(
    '(max-width:760px) and (orientation:portrait),'
  + '(max-width:1024px) and (orientation:portrait) and (pointer:coarse)');
  const layoutNow = () => NARROW.matches ? 'phone' : 'wide';
  /* A phone on its side keeps the wide layout, but at 390 px of height the
     contents rail takes half the stage from the slide. There the rail opens
     closed, and the reader's stored choice is left for the desktop. */
  const SHORT = matchMedia('(max-height:480px) and (pointer:coarse)');
  const railRoom = () => !SHORT.matches;
  /* There is no motion control. A reader who has asked the system for less
     movement is answered here and in the `prefers-reduced-motion` blocks of
     the stylesheet, which is the whole of it. */
  const lessMotion = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

  let SCENES = [], MODULES = [], CHAPTERS = [], onRender = ()=>{};

  /* ---------- initialisation ---------- */
  function init({scenes, modules, chapters, render}){
    SCENES = scenes; MODULES = modules; CHAPTERS = chapters || [];
    /* every render is followed by the writing that belongs to the scene shown */
    onRender = () => { render(); board.turn(); };
    /* a practice question's pager and its solution redraw the scene by themselves */
    const host = document.getElementById('scene-host');
    if(host && window.MutationObserver) new MutationObserver(()=>board.turn()).observe(host, { childList:true });
    const saved = store.read();
    Object.assign(state, {
      mode: 'lecture',
      edition: 'instructor',
      sidebar: saved.sidebar || 'on',
      theme: saved.theme || (matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'),
      pointer: saved.laser==='on' ? 'laser' : 'arrow',
      trail:   saved.laser==='on' ? (saved.trail==='hold' ? 'hold' : saved.trail==='off' ? 'off' : 'fade') : 'off',
      inkWas:  saved.ink==='hold' ? 'hold' : 'fade',
      trailSec: saved.trailLen || 1,
      paper:   saved.paper || 'blank',
      visited: saved.visited || {},
      quiz: saved.quiz || {},
      drillPage: saved.drillPage || {}
    });
    /* The layout is a fact about the screen, not a preference, so it is read
       here and never restored from storage. A drawer opens closed — and the
       reader's own choice about the rail is put aside rather than overwritten,
       so that reading a chapter on a phone does not close the rail on the
       desktop the same reader comes back to. */
    state.layout = layoutNow();
    state.rail = state.sidebar;
    if(state.layout==='phone' || !railRoom()) state.sidebar = 'off';
    applyBodyFlags();
    relayoutChrome();
    bindKeys();
    bindSwipe();
    bindSliderTouch();
    bindChrome();
    window.addEventListener('hashchange', fromHash);
    watchSize();
    fit();
    fromHash(true);
  }

  function persist(){
    /* what is stored for the rail is always the wide-layout choice */
    if(state.layout!=='phone' && railRoom()) state.rail = state.sidebar;
    store.write({ sidebar:state.rail,
                  theme:state.theme, laser:state.pointer==='laser'?'on':'off', trail:state.trail, ink:state.inkWas, trailLen:state.trailSec, paper:state.paper,
                  visited:state.visited, quiz:state.quiz, drillPage:state.drillPage,
                  at:SCENES[state.i]&&SCENES[state.i].id });
  }
  function applyBodyFlags(){
    document.body.dataset.mode = state.mode;
    document.body.dataset.edition = state.edition;
    document.body.dataset.sidebar = state.sidebar;
    document.body.dataset.theme = state.theme;
    document.body.dataset.pointer = state.pointer;
    document.body.dataset.trail = state.trail;
    document.body.dataset.layout = state.layout;
    laser.sync();
  }

  /* ---------- where the header controls live ----------
     The bar carries thirteen controls, and a phone has room for four. On a
     phone the ones a reader touches while reading — the contents, search and
     the notation list — stay in the bar, and the rest move to the foot of the
     contents drawer, where there is room to label them and to hit them. The
     click handler is delegated on the document, so a control works exactly the
     same wherever it is sitting; only its styling has to follow it, which the
     `hmoved` class does. The laser, its ink and the board belong to teaching in
     front of a class and are dropped on a phone altogether.
     Each control's first home is recorded the first time it is moved, so the
     way back is the DOM as it was authored rather than a second guess at it. */
  const HANDOFF = ['btn-theme'];
  let _home = null;
  function relayoutChrome(){
    const hd = document.getElementById('appheader');
    const foot = document.querySelector('#sidebar .sfoot');
    if(!hd || !foot) return;
    const items = HANDOFF.map(id=>document.getElementById(id))
      .concat([hd.querySelector('[data-act=help]'),
               document.querySelector('#chrome .byline')])
      .filter(Boolean);
    if(!_home) _home = items.map(el=>({el, parent:el.parentNode, next:el.nextSibling}));
    if(state.layout==='phone'){
      const reset = foot.querySelector('[data-act=reset]');
      items.forEach(el=>{ el.classList.add('hmoved'); foot.insertBefore(el, reset); });
    } else {
      _home.forEach(h=>{ h.el.classList.remove('hmoved'); h.parent.insertBefore(h.el, h.next); });
    }
  }

  /* ---------- laser pointer ----------
     In front of a class the pointer is an instrument, not a control: the
     system arrow is too small to follow from the back of a room. The Laser
     button turns the arrow into a red dot, and turns it back. It is off until
     it is asked for, so reading is never short of a cursor. Holding the mouse button down, or
     pressing a pen such as the Apple Pencil to a tablet, draws with it; a
     finger still scrolls. Strokes accumulate and fade together after a pause, or remain
     until cleared, according to the header control. Everything is drawn on
     one fixed canvas above the page that takes no clicks, so nothing else
     changes. Under reduced motion the stroke is left out and only the dot is
     drawn.
     The canvas must stay in front of everything. Where the browser has a top
     layer (the popover API) the canvas is put there, above every card,
     figure, sheet and menu whatever stacking context or compositing layer
     they make; a flip card turned in 3D or a scaled stage could otherwise be
     painted over it on an iPad. A menu opened later enters the top layer above
     it, so the canvas steps back in front each time one opens. Elsewhere the
     highest z-index and a layer of its own do the same job.
     Pinched in on a tablet, browsers disagree about which viewport client
     coordinates refer to: Safari on iOS, and so every browser on an iPad,
     measures them from the visible part, Chrome on a desktop from the page.
     The canvas is therefore never moved: it covers the whole page, as the
     application frame does, and zooms with it, so the ink stays on what it was
     drawn over. Each point is carried into it through the canvas's own box,
     measured in the same client coordinates at the same moment, whichever
     viewport they refer to. The ink keeps the size it has unzoomed. */
  const laser = (() => {
    const FADE = 900, KEEP = 6000, MAXPX = 12e6;
    const hold = () => state.trailSec*1000;
    const TOP = typeof HTMLElement!=='undefined' && 'showPopover' in HTMLElement.prototype;
    let cv=null, cx=null, on=false, raf=0, dpr=1, W=0, H=0, zoom=1;
    let head=null, drawing=false, released=0, tap=null, clicked=false, stirred=0;
    const strokes = [];
    function count(){ let n=0; for(const s of strokes) n+=s.length; return n; }
    function drop(){
      while(count()>KEEP && strokes.length){
        strokes[0].shift();
        if(strokes[0].length<2) strokes.shift();
      }
    }
    function size(){
      const v = window.visualViewport, de = document.documentElement;
      zoom = (v && v.scale) || 1;
      /* the backing store follows the glass, so zoomed-in ink stays sharp; it
         is stepped by halves, so a pinch does not reallocate it every frame */
      const w = de.clientWidth, h = de.clientHeight;
      const k = Math.min(Math.round((window.devicePixelRatio||1)*zoom*2)/2, Math.sqrt(MAXPX/Math.max(1,w*h)));
      if(w===W && h===H && k===dpr) return;
      W = w; H = h; dpr = k;
      cv.style.width = W+'px'; cv.style.height = H+'px';
      cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr);
      cx.setTransform(dpr,0,0,dpr,0,0);
    }
    /* a client point in the canvas's own coordinates */
    function at(e){
      const r = cv.getBoundingClientRect();
      return { x:(e.clientX-r.left)*(r.width ? W/r.width : 1), y:(e.clientY-r.top)*(r.height ? H/r.height : 1) };
    }
    function refit(){ if(!on) return; size(); tick(); }
    function raise(){
      if(!TOP || !on) return;
      try{ if(cv.matches(':popover-open')) cv.hidePopover(); cv.showPopover(); }catch(_){}
    }
    function toggled(e){ if(e.target!==cv && e.newState==='open') raise(); }
    function frame(){
      raf = 0;
      const keep = state.trail==='hold';
      const idle = (drawing||keep) ? 0 : performance.now() - released;
      let a = idle<=hold() ? 1 : 1 - (idle-hold())/FADE;
      if(a<=0){ a=0; strokes.length=0; }
      /* The dot is the cursor, so it goes out with the ink once the pointer has
         been still for as long as the ink is held. A red mark left on a slide
         that nobody is pointing at reads as part of the figure. Any movement
         brings it straight back, at once and at full strength. */
      const stillFor = drawing ? 0 : performance.now() - stirred;
      let d = stillFor<=hold() ? 1 : 1 - (stillFor-hold())/FADE;
      if(d<0) d=0;
      cx.save(); cx.setTransform(1,0,0,1,0,0); cx.clearRect(0,0,cv.width,cv.height); cx.restore();
      const u = 1/zoom;
      if(a>0 && strokes.length && state.trail!=='off' && !lessMotion()){
        cx.lineCap='round'; cx.lineJoin='round'; cx.globalAlpha=a;
        cx.beginPath();
        for(const pts of strokes){
          if(pts.length<2) continue;
          cx.moveTo(pts[0].x, pts[0].y);
          for(let k=1;k<pts.length-1;k++) cx.quadraticCurveTo(pts[k].x,pts[k].y,(pts[k].x+pts[k+1].x)/2,(pts[k].y+pts[k+1].y)/2);
          const b=pts[pts.length-1]; cx.lineTo(b.x,b.y);
        }
        cx.strokeStyle='rgba(255,66,44,0.26)'; cx.lineWidth=21*u; cx.stroke();
        cx.strokeStyle='rgba(228,38,22,0.94)'; cx.lineWidth=11*u; cx.stroke();
        cx.strokeStyle='rgba(255,231,226,0.96)'; cx.lineWidth=4*u; cx.stroke();
        cx.globalAlpha=1;
      }
      if(head && d>0){
        cx.globalAlpha=d;
        const g=cx.createRadialGradient(head.x,head.y,0,head.x,head.y,19*u);
        g.addColorStop(0,'rgba(255,236,230,1)');
        g.addColorStop(.10,'rgba(255,64,40,1)');
        g.addColorStop(.32,'rgba(214,45,32,.92)');
        g.addColorStop(.55,'rgba(214,45,32,.32)');
        g.addColorStop(1,'rgba(214,45,32,0)');
        cx.fillStyle=g; cx.beginPath(); cx.arc(head.x,head.y,19*u,0,Math.PI*2); cx.fill();
        cx.globalAlpha=1;
      }
      if(!drawing && ((state.trail!=='hold' && a>0 && strokes.length) || (head && d>0))) raf=requestAnimationFrame(frame);
    }
    function tick(){ if(!raf) raf=requestAnimationFrame(frame); }
    function mouse(e){ return (!board.isOpen() || board.lasering()) && (!e.pointerType || e.pointerType==='mouse' || e.pointerType==='pen'); }
    function move(e){
      if(!mouse(e)) return;
      head=at(e); stirred=performance.now();
      if(tap && Math.hypot(e.clientX-tap.x, e.clientY-tap.y)>10) tap=null;
      if(drawing){ strokes[strokes.length-1].push(head); drop(); }
      tick();
    }
    function down(e){
      if(!mouse(e)||e.button!==0) return;
      if(!drawing && state.trail!=='hold' && performance.now()-released>hold()) strokes.length=0;
      drawing=true; head=at(e); stirred=performance.now(); strokes.push([head]); tick();
      tap = e.pointerType==='pen' ? { x:e.clientX, y:e.clientY, t:performance.now() } : null;
    }
    /* a pencil tap must still press what it lands on. On an iPad the browser
       may cancel the pencil's pointer, or take its small wobble for a stroke,
       and then sends no click; a tap that travelled little and briefly is
       clicked here, unless the browser's own click arrives first */
    function pressed(){ clicked=true; }
    function press(p){
      clicked=false;
      setTimeout(()=>{ if(clicked) return; const el=document.elementFromPoint(p.x,p.y); if(el && el.click) el.click(); }, 350);
    }
    /* a pencil lifted from glass leaves no hover to follow, so its dot goes with it */
    function up(e){
      if(e && e.pointerType==='pen'){ head=null; if(tap && performance.now()-tap.t<500) press(tap); }
      tap=null;
      if(!drawing) return; drawing=false; released=performance.now(); tick();
    }
    /* on a tablet the browser takes a moving pencil for a scroll and cancels the
       stroke; while a stroke is being drawn its touch moves are kept from it */
    function still(e){ if(drawing && e.cancelable) e.preventDefault(); }
    /* a picture or a link would otherwise start a native drag and cut the stroke */
    function nodrag(e){ e.preventDefault(); }
    function leave(){ if(drawing){ drawing=false; released=performance.now(); } head=null; tick(); }
    function start(){
      if(on) return;
      if(!cv){
        cv=document.createElement('canvas'); cv.id='laser'; cv.setAttribute('aria-hidden','true');
        if(TOP) cv.setAttribute('popover','manual');
        document.body.appendChild(cv); cx=cv.getContext('2d');
      }
      on=true; cv.style.display='block'; raise(); size();
      document.addEventListener('toggle',toggled,true);
      if(window.visualViewport){ visualViewport.addEventListener('resize',refit); }
      window.addEventListener('pointermove',move,{passive:true});
      window.addEventListener('pointerdown',down,{passive:true});
      window.addEventListener('pointerup',up,{passive:true});
      window.addEventListener('pointercancel',up,{passive:true});
      window.addEventListener('dragstart',nodrag);
      window.addEventListener('click',pressed,true);
      window.addEventListener('touchmove',still,{passive:false});
      document.addEventListener('mouseleave',leave); window.addEventListener('blur',leave); window.addEventListener('resize',refit);
    }
    function stop(){
      if(!on) return;
      on=false; window.removeEventListener('pointermove',move); window.removeEventListener('pointerdown',down);
      window.removeEventListener('pointerup',up); window.removeEventListener('pointercancel',up); window.removeEventListener('dragstart',nodrag); window.removeEventListener('click',pressed,true); window.removeEventListener('touchmove',still);
      document.removeEventListener('mouseleave',leave); window.removeEventListener('blur',leave); window.removeEventListener('resize',refit);
      document.removeEventListener('toggle',toggled,true);
      if(window.visualViewport){ visualViewport.removeEventListener('resize',refit); }
      if(raf){ cancelAnimationFrame(raf); raf=0; } leave();
      if(cv){ if(TOP){ try{ cv.hidePopover(); }catch(_){} } cv.style.display='none'; }
    }
    return { sync(){ ((state.pointer==='laser' && state.layout!=='phone') || board.lasering()) ? start() : stop(); }, clear(){ if(on&&strokes.length){ strokes.length=0; drawing=false; tick(); } },
             rest(){ if(on) leave(); } };
  })();

  /* ---------- the board ----------
     A page for working a derivation in front of the class, opened with W or
     the Board button and closed the same way or with Esc. It lies over the
     whole window in the top layer, on the page colour of the theme, so no slide
     shows through it, and the keys that move the slides do nothing while it is
     open. The paper is blank, squared or ruled, drawn in the theme's hairline
     colour and remembered with the other settings. A pen or the mouse writes,
     in one of four inks and three widths. Once a pen has touched the board a
     finger is taken for the palm resting on the glass and writes nothing, so a
     hand can lie on an iPad while the Pencil writes; before that a finger
     writes too, and a pen set down while a finger is writing takes the board
     from it, the finger's stroke being dropped as a palm. The laser tool hands the pointer to the laser, which then works
     over the board as it does over a slide, whatever the header has it set to.
     The eraser, in three sizes, removes every stroke it touches, and so does
     the eraser end of a pen that has one, at the size last chosen. While the
     eraser is chosen a ring of its reach follows the mouse or a hovering pen,
     in place of the cursor, and a finger's contact while it rubs.
     The board has no edge. A finger's drag moves the paper under the glass, in
     any direction, and so does the wheel or a two-finger slide on a trackpad;
     two fingers pinching also zoom it, about the point between them, and so
     does a pinch on a trackpad, from a quarter to four times its size:
     with two fingers always, and with one once a pen has touched the board or
     under the laser or select tool, where a finger has nothing else to do. A finger must
     travel a little before the paper follows, and a pen set down puts the
     paper back where that drag found it, so a palm laid down ahead of the
     Pencil does not shift the page. Strokes are kept in the paper's own
     coordinates, and the squared or ruled paper moves with them.
     The writing stays in memory while the board is closed, so the class can
     look at a slide and come back to it; a reload loses it.
     The select tool takes the strokes a pen or the mouse circles, each one that
     has at least half its points inside the loop, and puts a dashed box round
     them with Cut, Copy, Paste and Delete beside it; dragged from inside the
     box they move. Paste puts the copied strokes a step down and to the right
     of where they were, or, after a tap on empty paper, centred on the tap, and
     the pasted strokes are then the selection, ready to be dragged into place.
     The keys are the usual ones (Ctrl or Cmd with X, C, V; Delete; Esc lets go
     of the selection). What is copied stays while the board is closed. C clears
     the board and Z undoes, a clearing included. A stroke keeps the name of its
     ink, not the colour, so the board redraws in the other theme's inks.
     Points are carried into the canvas through its own box, as the laser's
     are, and the canvas takes every touch, so the page under it never scrolls
     and the browser never reads a pencil's tap or stroke as a gesture.
     The same glass also lies over the slide itself, opened with A or the Pen
     button. Then it is clear, so the slide shows through, and the paper is
     fixed to the stage: strokes are kept in the stage's own 1920-wide units,
     follow it when the window is resized, and have no paper of their own to
     drag or zoom. Each scene keeps its own writing and its own Undo. The keys
     and the arrows in the tool row that move the slides still move them while
     it is open, and the writing of the scene arrived at comes up. Closed, the
     writing stays on its slide, drawn on a canvas inside the stage that takes
     no clicks, until it is cleared or the page is reloaded. A finger writes
     only until a pen has touched the glass, and then rests. Two fingers over
     the slide belong to the browser, which pinches the whole page, glass and
     slide together, so the writing stays on what it was drawn over. What Copy keeps is
     shared with the board, so strokes can be carried between the two. */
  const board = (() => {
    const INKS = [['ink','--ink','Black'],['red','--sig-err','Red'],['blue','--slate','Blue'],['green','--sig-out','Green']];
    const WIDTHS = [[2,'Fine'],[3.4,'Medium'],[6.5,'Bold']];
    const PAPERS = [['blank','Blank paper','<rect x="4" y="4" width="16" height="16" rx="1.5"/>'],
                    ['grid','Squared paper','<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>'],
                    ['lined','Ruled paper','<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 9.3h16M4 14.7h16"/>']];
    const RUBS = [[8,'Small'],[16,'Medium'],[30,'Large']];
    const UNDO = 200;
    const TOP = typeof HTMLElement!=='undefined' && 'showPopover' in HTMLElement.prototype;
    let el=null, cv=null, cx=null, ring=null, W=0, H=0, dpr=1, open=false, raf=0;
    let strokes=[], past=[], cur=null, id=null, kind='', erasing=false, cut=false, pen=false;
    let tool='pen', ink='ink', width=WIDTHS[1][0], rubr=RUBS[1][0];
    /* the select tool: the selected strokes, the copied ones, the loop being
       drawn, what the pointer is doing ('lasso' or 'move'), where a drag last
       was and whether it has moved anything, the pointer over the paper, and
       the point of a tap where Paste would go */
    let sel=[], clip=[], lasso=null, mode='', grab=null, moved=false, hov=null, spot=null, mn=null;
    /* the paper's offset under the glass; the fingers that drag it, each with
       where it was last seen and whether it has travelled far enough to count */
    const SLOP = 8;
    const ZMIN = 0.25, ZMAX = 4;
    let ox=0, oy=0, zm=1, pox=0, poy=0, pzm=1, gest=null;
    const fing = new Map();
    /* writing on the slide: whether the glass lies over the slide, the scene it
       is on, each scene's strokes and Undo, the board's own, the board's view
       while the slide has the glass, and the canvas in the stage that shows a
       scene's writing while the glass is closed */
    let glass=false, sid=null, bview={ ox:0, oy:0, zm:1 }, sk=null, skx=null;
    const pages = new Map(), paper = { s:[], u:[] };
    /* the page the writing belongs to: the scene, and on a practice page the question shown */
    const here = () => { const s = SCENES[state.i]; if(!s) return '';
      return document.querySelector('#scene-host .dr-page') ? s.id+'#'+(state.drillPage[s.module]|0) : s.id; };
    function page(){ if(!glass) return paper; if(!pages.has(sid)) pages.set(sid, { s:[], u:[] }); return pages.get(sid); }
    function stash(){ const p = page(); p.s = strokes; p.u = past; }
    function load(){ const p = page(); strokes = p.s; past = p.u; }
    /* A practice question scrolls inside its own page, so the writing on it is
       kept in the page's scrolled units and moves with the question */
    const scrolled = st => { const d = st.querySelector('.dr-page'); return d ? d.scrollTop : 0; };
    /* over the slide the paper is the stage: one stage unit is zm glass pixels */
    function onStage(){
      const st = document.getElementById('stage'); if(!st || !cv) return;
      const r = st.getBoundingClientRect(), c = cv.getBoundingClientRect(), f = c.width ? W/c.width : 1;
      zm = (r.width/(st.offsetWidth||1920))*f || 1; ox = -(r.left-c.left)*f/zm; oy = -(r.top-c.top)*f/zm + scrolled(st);
    }
    function size(){
      const de = document.documentElement, w = de.clientWidth, h = de.clientHeight;
      /* the backing store follows a pinch, stepped by halves and capped, so zoomed-in ink stays sharp */
      const v = window.visualViewport, z = (v && v.scale) || 1;
      const k = Math.min(Math.round((window.devicePixelRatio||1)*z*2)/2, Math.sqrt(12e6/Math.max(1,w*h)));
      if(w===W && h===H && k===dpr) return;
      W = w; H = h; dpr = k;
      cv.style.width = W+'px'; cv.style.height = H+'px';
      cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr);
    }
    /* a point on the glass, and the same point on the paper */
    function scr(e){
      const r = cv.getBoundingClientRect();
      return { x:(e.clientX-r.left)*(r.width ? W/r.width : 1), y:(e.clientY-r.top)*(r.height ? H/r.height : 1) };
    }
    function at(e){ const q = scr(e); return { x:q.x/zm+ox, y:q.y/zm+oy }; }
    function place(){
      el.style.setProperty('--z', zm);
      el.style.backgroundPosition = (-ox*zm)+'px '+(-oy*zm)+'px'; tick();
    }
    /* zoom to k about the glass point (x,y), which stays over the same paper */
    function zoomAt(k, x, y){
      const z = Math.max(ZMIN, Math.min(ZMAX, zm*k));
      ox += x/zm - x/z; oy += y/zm - y/z; zm = z; place();
    }
    function draw(){
      raf = 0;
      cx.setTransform(1,0,0,1,0,0); cx.clearRect(0,0,cv.width,cv.height);
      cx.setTransform(dpr*zm,0,0,dpr*zm,-ox*dpr*zm,-oy*dpr*zm);
      const css = getComputedStyle(el);
      strokeAll(cx, strokes, css);
      cx.strokeStyle = css.getPropertyValue('--graphite').trim(); cx.lineWidth = 1.2/zm; cx.setLineDash([5/zm,4/zm]);
      if(lasso){ cx.beginPath(); lasso.forEach((q,k)=>k ? cx.lineTo(q.x,q.y) : cx.moveTo(q.x,q.y)); if(lasso.length>2) cx.closePath(); cx.stroke(); }
      if(sel.length){ const b = box(sel); cx.strokeRect(b.x0,b.y0,b.x1-b.x0,b.y1-b.y0); }
      cx.setLineDash([]);
      menu();
    }
    /* strokes drawn into a context already set to paper units, in the theme's inks */
    function strokeAll(c, ss, css){
      const col = {};
      INKS.forEach(([k,v])=>{ col[k] = css.getPropertyValue(v).trim(); });
      c.lineCap='round'; c.lineJoin='round';
      for(const s of ss){
        const p = s.p;
        c.strokeStyle = c.fillStyle = col[s.c]; c.lineWidth = s.w;
        if(p.length===1){ c.beginPath(); c.arc(p[0].x,p[0].y,s.w/2,0,Math.PI*2); c.fill(); continue; }
        c.beginPath(); c.moveTo(p[0].x,p[0].y);
        for(let k=1;k<p.length-1;k++) c.quadraticCurveTo(p[k].x,p[k].y,(p[k].x+p[k+1].x)/2,(p[k].y+p[k+1].y)/2);
        c.lineTo(p[p.length-1].x,p[p.length-1].y); c.stroke();
      }
    }
    /* a scene's writing on the stage while the glass is closed, sharp at the
       size the stage is shown; nothing is drawn, and nothing kept, for an empty page */
    function paint(){
      const st = document.getElementById('stage'); if(!st) return;
      const p = pages.get(here()), ss = (p && !(open && glass) && state.layout!=='phone') ? p.s : [];
      if(!ss.length){ if(sk) sk.style.display = 'none'; return; }
      if(!sk){ sk = document.createElement('canvas'); sk.id = 'slide-ink'; sk.setAttribute('aria-hidden','true'); skx = sk.getContext('2d'); }
      if(sk.parentNode!==st) st.appendChild(sk);
      const w = st.offsetWidth||1920, h = st.offsetHeight||1080;
      const k = Math.min(3, Math.max(1, (parseFloat(st.dataset.k)||1)*(window.devicePixelRatio||1)));
      sk.style.display = 'block'; sk.style.width = w+'px'; sk.style.height = h+'px';
      /* the backing store is reallocated only when its size changes, so a scroll just redraws */
      if(sk.width!==Math.round(w*k) || sk.height!==Math.round(h*k)){ sk.width = Math.round(w*k); sk.height = Math.round(h*k); }
      skx.setTransform(1,0,0,1,0,0); skx.clearRect(0,0,sk.width,sk.height);
      skx.setTransform(k,0,0,k,0,-scrolled(st)*k); strokeAll(skx, ss, getComputedStyle(sk));
    }
    let sraf = 0;
    document.addEventListener('scroll', e=>{
      if(sraf || !(e.target.classList && e.target.classList.contains('dr-page'))) return;
      sraf = requestAnimationFrame(()=>{ sraf = 0; paint(); });
    }, true);
    /* the box round some strokes, with a margin, and whether q lies in it or in the loop */
    function box(ss){
      let x0=Infinity, y0=Infinity, x1=-Infinity, y1=-Infinity;
      for(const s of ss) for(const q of s.p){
        x0 = Math.min(x0,q.x-s.w/2); y0 = Math.min(y0,q.y-s.w/2);
        x1 = Math.max(x1,q.x+s.w/2); y1 = Math.max(y1,q.y+s.w/2);
      }
      const m = 8/zm; return { x0:x0-m, y0:y0-m, x1:x1+m, y1:y1+m };
    }
    const inBox = (q,b) => q.x>=b.x0 && q.x<=b.x1 && q.y>=b.y0 && q.y<=b.y1;
    function inLoop(q,L){
      let n = false;
      for(let i=0, j=L.length-1; i<L.length; j=i++){
        const a = L[i], b = L[j];
        if((a.y>q.y)!==(b.y>q.y) && q.x < (b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x) n = !n;
      }
      return n;
    }
    /* Cut, Copy, Paste and Delete sit under the selection, or over it at the
       foot of the screen, and Paste alone at a tap when something is copied */
    function menu(){
      const on = !mode && tool==='select' && (sel.length>0 || (!!spot && clip.length>0));
      mn.style.display = on ? 'flex' : 'none';
      if(!on) return;
      mn.querySelectorAll('[data-sel]').forEach(b=>{ b.style.display = (b.dataset.sel==='paste' ? clip.length : sel.length) ? '' : 'none'; });
      let x, y, top;
      if(sel.length){ const b = box(sel); x = ((b.x0+b.x1)/2-ox)*zm; y = (b.y1-oy)*zm+8; top = (b.y0-oy)*zm-8; }
      else { x = (spot.x-ox)*zm; y = (spot.y-oy)*zm+12; top = y-24; }
      const w = mn.offsetWidth, h = mn.offsetHeight;
      if(y+h > H-8) y = top-h;
      x = Math.max(8, Math.min(W-w-8, x-w/2)); y = Math.max(8, Math.min(H-h-8, y));
      mn.style.transform = 'translate('+x+'px,'+y+'px)';
    }
    const dup = s => ({ c:s.c, w:s.w, p:s.p.map(q=>({ x:q.x, y:q.y })) });
    function copySel(){ if(sel.length){ clip = sel.map(dup); spot = null; tick(); } }
    function delSel(){ if(!sel.length) return; save(); strokes = strokes.filter(s=>!sel.includes(s)); sel = []; tick(); }
    function cutSel(){ copySel(); delSel(); }
    function pasteSel(){
      if(!clip.length) return;
      const b = box(clip), cp = clip.map(dup);
      let dx = 24/zm, dy = 24/zm;
      if(spot){ dx = spot.x-(b.x0+b.x1)/2; dy = spot.y-(b.y0+b.y1)/2; }
      cp.forEach(s=>s.p.forEach(q=>{ q.x += dx; q.y += dy; }));
      if(!spot) clip = cp.map(dup);                  /* the next paste goes a step further */
      save(); strokes = strokes.concat(cp); sel = cp; spot = null;
      if(tool!=='select') use('select'); tick();
    }
    function tick(){ if(!raf) raf=requestAnimationFrame(draw); }
    /* the ring shows the eraser's reach where the pointer is */
    function aim(e){
      if(tool!=='erase' && !erasing){ ring.style.display = 'none'; return; }
      const q = scr(e);
      ring.style.width = ring.style.height = 2*rubr+'px';
      ring.style.transform = 'translate('+(q.x-rubr)+'px,'+(q.y-rubr)+'px)';
      ring.style.display = 'block';
    }
    /* snap keeps the page as it was before the last change, and the oldest Undo step it pushed out */
    let snap = null;
    function save(){ past.push(strokes); snap = { s:strokes, d:past.length>UNDO ? past.shift() : null }; }
    /* a finger's unfinished stroke, rub or move given up to the browser's pinch: the page goes back to before it */
    function abandon(){
      try{ cv.releasePointerCapture(id); }catch(_){}
      if(mode!=='lasso' && (mode!=='move' || moved) && snap){
        strokes = snap.s;
        /* the Undo step is taken back only if it is still the top one, and the step it pushed out returns */
        if(past[past.length-1]===snap.s){ past.pop(); if(snap.d) past.unshift(snap.d); }
      }
      if(mode==='move') sel = [];                             /* the selection held the moved copies */
      id = null; cur = null; erasing = false; mode = ''; lasso = null; moved = false; grab = null; snap = null;
      ring.style.display = 'none'; tick();
    }
    /* the distance from q to the segment a–b, for the eraser */
    function near(q,a,b){
      const dx=b.x-a.x, dy=b.y-a.y, L=dx*dx+dy*dy;
      const t = L ? Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/L)) : 0;
      return Math.hypot(q.x-a.x-t*dx, q.y-a.y-t*dy) < rubr/zm;
    }
    function rub(q){
      const left = strokes.filter(s=>{
        const p = s.p;
        if(p.length===1) return !near(q,p[0],p[0]);
        for(let k=1;k<p.length;k++) if(near(q,p[k-1],p[k])) return false;
        return true;
      });
      if(left.length!==strokes.length){ strokes = left; cut = true; tick(); }
    }
    function drag(e){
      if(!fing.size){ pox = ox; poy = oy; pzm = zm; }
      gest = null;
      fing.set(e.pointerId, null); try{ cv.setPointerCapture(e.pointerId); }catch(_){}
    }
    function down(e){
      if(e.pointerType==='touch'){
        if(id!==null && kind!=='touch') return;               /* a palm beside the writing pen */
        /* over the slide there is no paper to drag: a finger after a pen is a palm, and a second finger rests */
        if(glass){
          /* a second finger beside a writing finger starts the browser's pinch: that stroke is dropped */
          if(id!==null && kind==='touch'){ abandon(); return; }
          if(pen || tool==='laser' || id!==null){ e.preventDefault(); return; }
        }
        else if(pen || tool==='laser' || tool==='select' || fing.size || id!==null){
          e.preventDefault();
          /* a second finger turns the first one's stroke into a drag */
          if(id!==null){ fing.set(id, null); strokes = past.pop(); id = null; cur = null; erasing = false; ring.style.display = 'none'; tick(); }
          drag(e); return;
        }
      }
      if(tool==='laser') return;
      if(e.pointerType==='pen'){
        pen = true;
        if(fing.size){ fing.clear(); gest = null; ox = pox; oy = poy; zm = pzm; place(); }   /* that drag was the palm */
      }
      if(e.button!==0 && e.button!==5) return;
      if(id!==null){
        if(e.pointerType!=='pen' || kind==='pen') return;
        try{ cv.releasePointerCapture(id); }catch(_){}
        if(mode!=='lasso' && (mode!=='move' || moved)) strokes = past.pop();
        id = null; cur = null; erasing = false; mode = ''; lasso = null; moved = false;
      }
      e.preventDefault();
      if(e.button===5) erasing = true;
      aim(e);
      id = e.pointerId; kind = e.pointerType; try{ cv.setPointerCapture(id); }catch(_){}
      if(tool==='select' && e.button!==5){
        const q = at(e);
        if(sel.length && inBox(q, box(sel))){ mode = 'move'; grab = q; moved = false; }
        else { sel = []; spot = null; mode = 'lasso'; lasso = [q]; }
        tick(); return;
      }
      save();
      if(tool==='erase' || e.button===5){ erasing = true; cut = false; rub(at(e)); }
      /* over the slide a line is as wide on the glass as on the board, and then grows and shrinks with the stage */
      else { cur = { c:ink, w:glass ? width/zm : width, p:[at(e)] }; strokes = strokes.concat([cur]); tick(); }
    }
    function move(e){
      if(fing.has(e.pointerId)){
        const f = fing.get(e.pointerId), q = scr(e);
        if(!f){ fing.set(e.pointerId, { x:q.x, y:q.y, sx:q.x, sy:q.y, go:false }); return; }
        const px = f.x, py = f.y;
        f.x = q.x; f.y = q.y;
        if(!f.go){ if(Math.hypot(q.x-f.sx, q.y-f.sy) < SLOP) return; f.go = true; gest = null; }
        /* two fingers: the paper follows their midpoint and their spread zooms it */
        const two = fing.size===2 ? [...fing.values()] : null;
        if(two && two[0] && two[1]){
          const cxm = (two[0].x+two[1].x)/2, cym = (two[0].y+two[1].y)/2;
          const d = Math.hypot(two[0].x-two[1].x, two[0].y-two[1].y);
          if(gest){
            zoomAt(gest.d ? d/gest.d : 1, gest.x, gest.y);
            ox -= (cxm-gest.x)/zm; oy -= (cym-gest.y)/zm; place();
          }
          gest = { x:cxm, y:cym, d };
          return;
        }
        ox -= (q.x-px)/zm/fing.size; oy -= (q.y-py)/zm/fing.size; place(); return;
      }
      if(e.pointerType!=='touch'){
        hov = at(e);
        el.toggleAttribute('data-over', tool==='select' && sel.length>0 && (id===null ? inBox(hov, box(sel)) : mode==='move'));
      }
      if(id===null || e.pointerId===id) aim(e);
      if(e.pointerId!==id) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      if(mode==='lasso'){ for(const v of (evs.length ? evs : [e])) lasso.push(at(v)); tick(); return; }
      if(mode==='move'){
        const q = at(e), dx = q.x-grab.x, dy = q.y-grab.y;
        if(!dx && !dy) return;
        /* the strokes moved are copies, so the ones kept for Undo stay where they were */
        if(!moved){ save(); const cp = sel.map(dup); strokes = strokes.map(s=>{ const k = sel.indexOf(s); return k<0 ? s : cp[k]; }); sel = cp; moved = true; }
        for(const s of sel) for(const p of s.p){ p.x += dx; p.y += dy; }
        grab = q; tick(); return;
      }
      for(const v of (evs.length ? evs : [e])){
        if(erasing) rub(at(v)); else cur.p.push(at(v));
      }
      tick();
    }
    function up(e){
      if(fing.delete(e.pointerId)){ gest = null; return; }
      if(e.pointerId!==id) return;
      /* over the slide a finger cancelled by the browser was taken for its pinch: what it drew is dropped */
      if(glass && kind==='touch' && e.type==='pointercancel'){ abandon(); return; }
      if(mode){
        if(mode==='lasso'){
          /* a loop that hardly leaves its start is a tap: Paste goes there */
          const q0 = lasso[0]; let far = 0;
          for(const q of lasso) far = Math.max(far, Math.hypot(q.x-q0.x, q.y-q0.y));
          if(far*zm < 6){ sel = []; spot = clip.length ? q0 : null; }
          else sel = strokes.filter(s=>2*s.p.filter(q=>inLoop(q,lasso)).length >= s.p.length);
          lasso = null;
        }
        id = null; mode = ''; grab = null; moved = false; tick(); return;
      }
      /* an eraser that touched nothing leaves nothing to undo */
      if(erasing && !cut) past.pop();
      if(e.pointerType==='touch' || e.type==='pointercancel' || tool!=='erase') ring.style.display = 'none';
      id = null; cur = null; erasing = false;
    }
    /* the pressed state of every tool follows from tool, ink, width, eraser size and paper */
    function mark(){
      el.dataset.tool = tool; el.dataset.paper = state.paper;
      el.querySelectorAll('[data-ink]').forEach(b=>b.setAttribute('aria-pressed', tool==='pen' && b.dataset.ink===ink));
      el.querySelectorAll('[data-w]').forEach(b=>b.setAttribute('aria-pressed', tool==='pen' && +b.dataset.w===width));
      el.querySelectorAll('[data-rub]').forEach(b=>b.setAttribute('aria-pressed', tool==='erase' && +b.dataset.rub===rubr));
      el.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed', b.dataset.tool===tool));
      el.querySelectorAll('[data-paper]').forEach(b=>b.setAttribute('aria-pressed', b.dataset.paper===state.paper));
    }
    function use(t){
      if(t!=='laser' && tool==='laser') laser.clear();
      if(t!=='select'){ sel = []; spot = null; if(el) el.removeAttribute('data-over'); }
      tool = t; if(ring && t!=='erase') ring.style.display = 'none'; laser.sync(); if(tool!=='laser') laser.rest(); mark(); tick();
    }
    const svg = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
    function build(){
      el = document.createElement('div'); el.id = 'board';
      if(TOP) el.setAttribute('popover','manual');
      const sep = '<span class="bd-sep"></span>';
      el.innerHTML = '<canvas aria-label="Board"></canvas><div class="bd-ring"></div><div class="bd-tools">'
        + INKS.map(([k,v,n])=>'<button data-ink="'+k+'" title="'+n+' pen" aria-label="'+n+' pen"><i style="background:var('+v+')"></i></button>').join('')
        + sep
        + WIDTHS.map(([w,n])=>'<button data-w="'+w+'" title="'+n+' line" aria-label="'+n+' line"><b style="height:'+w+'px"></b></button>').join('')
        + sep
        + '<button data-tool="laser" title="Laser pointer over the board">Laser</button>'
        + '<button data-tool="select" title="Select: circle strokes to cut, copy, paste or move them">Select</button>'
        + sep
        + RUBS.map(([r,n])=>'<button data-rub="'+r+'" title="'+n+' eraser: removes whole strokes" aria-label="'+n+' eraser"><u style="width:'+(8+r*0.35)+'px;height:'+(8+r*0.35)+'px"></u></button>').join('')
        + sep
        + PAPERS.map(([k,n,d])=>'<button data-paper="'+k+'" title="'+n+'" aria-label="'+n+'">'+svg(d)+'</button>').join('')
        + '<span class="bd-sep bd-paper"></span>'
        + '<button data-bd="prev" title="Previous (←)" aria-label="Previous">'+svg('<path d="M15 5l-7 7 7 7"/>')+'</button>'
        + '<button data-bd="next" title="Next (→)" aria-label="Next">'+svg('<path d="M9 5l7 7-7 7"/>')+'</button>'
        + '<span class="bd-sep bd-nav"></span>'
        + '<button data-bd="undo" title="Undo (Z)">Undo</button>'
        + '<button data-bd="clear" title="Clear (C)">Clear</button>'
        + '<button data-bd="close" title="Close (Esc)">Close</button></div>'
        + '<div class="bd-menu"><button data-sel="cut" title="Cut (Ctrl or Cmd X)">Cut</button><button data-sel="copy" title="Copy (Ctrl or Cmd C)">Copy</button>'
        + '<button data-sel="paste" title="Paste (Ctrl or Cmd V)">Paste</button><button data-sel="del" title="Delete (Delete)">Delete</button></div>';
      document.body.appendChild(el);
      cv = el.querySelector('canvas'); cx = cv.getContext('2d'); ring = el.querySelector('.bd-ring'); mn = el.querySelector('.bd-menu');
      cv.addEventListener('pointerdown',down);
      cv.addEventListener('pointermove',move);
      cv.addEventListener('pointerup',up);
      cv.addEventListener('pointercancel',up);
      cv.addEventListener('pointerleave',e=>{ if(e.pointerId!==id) ring.style.display = 'none'; });
      /* touch-action alone does not keep iPadOS from taking a pencil's first
         contact for a tap, a long press or a scroll and cancelling it */
      const hold = e=>{
        if(!e.cancelable) return;
        /* over the slide a finger is left to touch-action, so two fingers can pinch the page */
        if(glass && ![...e.touches].some(t=>t.touchType==='stylus')) return;
        e.preventDefault();
      };
      cv.addEventListener('touchstart',hold,{passive:false});
      cv.addEventListener('touchmove',hold,{passive:false});
      cv.addEventListener('wheel', e=>{
        e.preventDefault();
        if(glass) return;                                     /* the slide's paper does not move */
        const k = e.deltaMode===1 ? 32 : 1;
        if(e.ctrlKey){ const q = scr(e); zoomAt(Math.exp(-e.deltaY*k*0.01), q.x, q.y); return; }   /* a trackpad pinch */
        ox += e.deltaX*k/zm; oy += e.deltaY*k/zm; place();
      }, {passive:false});
      el.addEventListener('click', e=>{
        const b = e.target.closest('button'); if(!b) return;
        if(b.dataset.ink){ ink = b.dataset.ink; use('pen'); }
        else if(b.dataset.w){ width = +b.dataset.w; use('pen'); }
        else if(b.dataset.rub){ rubr = +b.dataset.rub; use('erase'); }
        else if(b.dataset.tool) use(b.dataset.tool);
        else if(b.dataset.paper){ state.paper = b.dataset.paper; persist(); mark(); }
        else if(b.dataset.bd==='undo') undo();
        else if(b.dataset.bd==='clear') clear();
        else if(b.dataset.bd==='close') hide();
        else if(b.dataset.bd==='prev') prev();
        else if(b.dataset.bd==='next') next();
        else if(b.dataset.sel) ({ cut:cutSel, copy:copySel, paste:pasteSel, del:delSel })[b.dataset.sel]();
      });
    }
    function refit(){ if(open){ size(); if(glass) onStage(); tick(); } }
    /* the glass goes over the slide (g) or becomes the board; each keeps its own
       strokes and Undo, and the board its own view of the paper */
    function setGlass(g){
      stash();
      if(!glass) bview = { ox, oy, zm };
      glass = g; sid = g ? here() : null;
      load();
      if(glass) onStage(); else ({ ox, oy, zm } = bview);
      id = null; cur = null; erasing = false; fing.clear(); gest = null;
      mode = ''; lasso = null; moved = false; sel = []; spot = null;
      el.toggleAttribute('data-glass', glass);
      cv.setAttribute('aria-label', glass ? 'Writing on the slide' : 'Board');
      if(!glass) place();
      mark(); paint(); tick();
    }
    function show(g){
      if(!el) build();
      if(open){ if(glass===g) hide(); else setGlass(g); return; }
      open = true;
      el.style.display = 'block';
      if(TOP){ try{ el.showPopover(); }catch(_){} }
      size(); setGlass(g);
      use(tool);
      draw();
      window.addEventListener('resize',refit);
      if(window.visualViewport) visualViewport.addEventListener('resize',refit);
    }
    function hide(){
      stash();
      open = false; id = null; cur = null; erasing = false; fing.clear(); gest = null;
      mode = ''; lasso = null; moved = false; sel = []; spot = null;
      window.removeEventListener('resize',refit);
      if(window.visualViewport) visualViewport.removeEventListener('resize',refit);
      if(TOP){ try{ el.hidePopover(); }catch(_){} }
      el.style.display = 'none';
      laser.clear(); laser.sync();
      paint();
    }
    /* after every render: a new scene brings its own writing to the glass, and
       the stage shows the writing of the scene now on it */
    function turn(){
      if(open && glass && here()!==sid){
        stash(); sid = here(); load();
        id = null; cur = null; erasing = false; mode = ''; lasso = null; moved = false; sel = []; spot = null;
      }
      requestAnimationFrame(()=>{ if(open && glass){ onStage(); tick(); } paint(); });
    }
    function undo(){ if(past.length){ strokes = past.pop(); sel = []; spot = null; tick(); } }
    function clear(){ if(strokes.length){ save(); strokes = []; sel = []; spot = null; tick(); } }
    function deselect(){ if(!sel.length && !spot) return false; sel = []; spot = null; tick(); return true; }
    return { isOpen:()=>open, lasering:()=>open && tool==='laser',
             onSlide:()=>open && glass,
             toggle(){ show(false); },
             /* a phone has no stage to write on: there the key only closes the glass */
             slide(){ if(state.layout!=='phone') show(true); else if(open && glass) hide(); },
             close(){ if(open) hide(); }, turn, undo, clear,
             cut:cutSel, copy:copySel, paste:pasteSel, del:delSel, deselect };
  })();

  /* ---------- stage scaling: exact 1920×1080 basis, scaled to fit ---------- */
  let _ro = null;
  function fit(){
    const stage = document.getElementById('stage');
    const wrap  = document.getElementById('stagewrap');
    if(!stage||!wrap) return;
    /* On a phone there is no scaled stage to place: the scene is laid out in
       real pixels and scrolls. Any transform left over from the wide layout is
       cleared here, so turning a phone from landscape to portrait does not
       leave the column shrunk. */
    if(state.layout==='phone'){ stage.style.transform=''; stage.style.height=''; stage.dataset.k='1'; stage.style.setProperty('--ik','1'); return; }
    /* measure the painted box, not the window: inside a panel, an iframe or a
       zoomed view, window.innerWidth does not describe the area we can use. */
    const r = wrap.getBoundingClientRect();
    const w = Math.max(1, Math.min(r.width,  wrap.clientWidth  || r.width));
    const h = Math.max(1, Math.min(r.height, wrap.clientHeight || r.height));
    const k = Math.min(w/1920, h/1080);
    /* A practice-question page scrolls rather than scales, so on a window taller
       than 16:9 the stage grows downward to the window's foot instead of
       leaving a letterbox band under the question. */
    const tall = !!stage.querySelector('.dr-page');
    const H = tall ? Math.max(1080, h/k) : 1080;
    stage.style.height = tall ? H + 'px' : '';
    const dx = Math.round((w - 1920*k) / 2);
    const dy = Math.round((h - H*k) / 2);
    stage.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')';
    stage.dataset.k = k.toFixed(4);
    stage.style.setProperty('--ik', Math.min(2.5, 1/k).toFixed(3));
  }
  function watchSize(){
    const wrap = document.getElementById('stagewrap');
    if(!wrap) return;
    if(window.ResizeObserver){
      _ro = new ResizeObserver(()=>fit());
      _ro.observe(wrap);
      _ro.observe(document.documentElement);
    }
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', fit);
    /* Crossing the width where the two layouts change hands is a different
       event from a resize: the whole page is rebuilt on the other side of it. */
    const onLayout = () => {
      const L = layoutNow();
      if(L === state.layout) return;
      /* the glass over the slide has no stage to lie on in the column */
      if(L === 'phone'){ if(railRoom()) state.rail = state.sidebar; state.sidebar = 'off'; if(board.onSlide()) board.close(); }
      else state.sidebar = railRoom() ? (state.rail || 'on') : 'off';
      state.layout = L;
      applyBodyFlags(); relayoutChrome();
      requestAnimationFrame(()=>{ fit(); onRender(); });
    };
    if(NARROW.addEventListener) NARROW.addEventListener('change', onLayout);
    else if(NARROW.addListener) NARROW.addListener(onLayout);   /* older Safari */
    document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) fit(); });
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(fit).catch(()=>{});
    [60,250,900].forEach(ms=>setTimeout(fit, ms));
  }

  /* ---------- routing ---------- */
  function idxOf(id){ return SCENES.findIndex(s=>s.id===id); }
  function fromHash(first){
    const h = decodeURIComponent(location.hash.replace(/^#/,''));
    if(!h){ if(first) go(0,{replace:true}); return; }
    const [sid, st] = h.split('/');
    const i = idxOf(sid);
    if(i>=0) go(i,{step: st?parseInt(st,10)||0:0, silent:true});
  }
  function syncHash(replace){
    const s = SCENES[state.i]; if(!s) return;
    const h = '#'+s.id+(state.step?('/'+state.step):'');
    if(location.hash===h) return;
    if(replace) history.replaceState(null,'',h); else history.pushState(null,'',h);
  }

  function go(i, opt={}){
    if(i<0||i>=SCENES.length) return;
    const moved = (i !== state.i);
    /* ink belongs to the scene it was drawn over, not to the next one */
    if(moved) laser.clear();
    state.i = i;
    state.step = opt.step!=null ? opt.step : 0;
    state.visited[SCENES[i].id] = 1;
    if(!opt.silent) syncHash(opt.replace);
    persist();
    onRender();
    /* A phone scrolls the scene rather than fitting it, so a new scene has to
       start at its own first line. A reveal step inside the scene leaves the
       reader where they were, because what appears is below them. */
    if(moved && state.layout==='phone'){
      const w = document.getElementById('stagewrap'); if(w) w.scrollTop = 0;
    }
  }
  const next = () => {
    const s = SCENES[state.i];
    const total = s.steps||0;
    if(state.step < total){ state.step++; syncHash(true); persist(); onRender(); }
    else go(state.i+1);
  };
  const prev = () => {
    if(state.step>0){ state.step--; syncHash(true); persist(); onRender(); }
    else if(state.i>0){
      const p = SCENES[state.i-1];
      go(state.i-1, {step: (state.mode==='lecture' ? (p.steps||0) : 0)});
    }
  };
  const goId = (id, step) => { const i=idxOf(id); if(i>=0) go(i,{step:step||0}); closeAll(); };

  /* ---------- overlays ---------- */
  function open(id){
    closeAll();
    /* On a phone a sheet fills the screen and the drawer lies over the screen.
       Two of those at once is one too many, and the header can start a sheet
       while the drawer is open, so opening one puts the drawer away. */
    if(state.layout==='phone' && state.sidebar==='on') toggleSidebar();
    const el=document.getElementById(id); if(!el) return;
    el.classList.add('open');
    const f = el.querySelector('input,button,a'); if(f) f.focus();
  }
  function closeAll(){
    document.querySelectorAll('.overlay.open').forEach(e=>e.classList.remove('open'));
  }
  const anyOpen = () => !!document.querySelector('.overlay.open');

  /* ---------- keyboard ---------- */
  function bindKeys(){
    document.addEventListener('keydown', e=>{
      const tag=(e.target.tagName||'').toLowerCase();
      const typing = tag==='input'||tag==='textarea';
      /* the board takes the keyboard while it is open: the slides under it stay
         put, except that writing on the slide lets the keys that move them through */
      const NAV = ['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','PageUp','PageDown',' ','Home','End'];
      if(board.isOpen() && !(board.onSlide() && NAV.includes(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey)){
        if(e.metaKey||e.ctrlKey||e.altKey){
          const k = e.key.toLowerCase(), f = { x:board.cut, c:board.copy, v:board.paste }[k];
          if(k==='z' && !e.shiftKey){ e.preventDefault(); board.undo(); }
          else if(f && !e.altKey){ e.preventDefault(); f(); }
          return;
        }
        if(e.key==='Escape'){ if(!board.deselect()) board.close(); }
        else if(e.key==='w'||e.key==='W') board.toggle();
        else if(e.key==='a'||e.key==='A') board.slide();
        else if(e.key==='Delete'||e.key==='Backspace') board.del();
        else if(e.key==='c'||e.key==='C') board.clear();
        else if(e.key==='z'||e.key==='Z') board.undo();
        e.preventDefault(); return;
      }
      if(e.key==='Escape'){ closeAll(); return; }
      if(typing) return;
      /* a focused button on the slide (a prediction, a sound) takes its own Space */
      if(e.key===' ' && tag==='button' && e.target.closest('#scene-host')) return;
      switch(e.key){
        case 'ArrowRight': case 'PageDown': case ' ': e.preventDefault(); next(); break;
        case 'ArrowLeft': case 'PageUp': e.preventDefault(); prev(); break;
        case 'ArrowDown': e.preventDefault(); go(state.i+1); break;
        case 'ArrowUp': e.preventDefault(); go(state.i-1); break;
        case 'Home': e.preventDefault(); go(0); break;
        case 'End': e.preventDefault(); go(SCENES.length-1); break;
        case 'm': case 'M': e.preventDefault(); anyOpen()?closeAll():open('ov-map'); break;
        case '/': case 'f': case 'F': e.preventDefault(); open('ov-search'); break;
        case 'g': case 'G': e.preventDefault(); anyOpen()?closeAll():open('ov-gloss'); break;
        case '?': e.preventDefault(); anyOpen()?closeAll():open('ov-help'); break;
        case 's': case 'S': toggleSidebar(); break;
        case 'd': case 'D': toggleTheme(); break;
        case 'p': case 'P': togglePointer(); break;
        case 't': case 'T': toggleTrail(); break;
        case 'c': case 'C': laser.clear(); break;
        case 'w': case 'W': e.preventDefault(); closeAll(); board.toggle(); break;
        case 'a': case 'A': e.preventDefault(); closeAll(); board.slide(); break;
      }
    });
  }

  /* ---------- finger swipe ----------
     A quick sideways swipe of one finger on the slide is Next or Previous,
     as the arrow keys are. Touch events are used, not pointer events, because
     the browser cancels a pointer as soon as it takes the finger for a scroll.
     A pencil (touchType 'stylus') never swipes: it draws the laser trail. A
     swipe that starts on a control, a sketch figure, or anything that scrolls
     sideways belongs to that element, and so does one whose pointerdown a
     laboratory already took for a drag (it called preventDefault; pointer
     events arrive before touch events). One that starts at the screen edge
     belongs to the browser's own back gesture; a zoomed page is being panned. */
  function bindSwipe(){
    let t0 = null, claimed = false;
    const EDGE = 24, MIN = 60, MAXT = 700;
    function owned(el){
      const wrap = document.getElementById('stagewrap');
      if(!wrap || !wrap.contains(el)) return true;
      if(el.closest('input,textarea,select,[contenteditable],figure.sketch > svg')) return true;
      for(let e = el; e && e !== wrap; e = e.parentElement){
        if(e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true;
      }
      return false;
    }
    document.addEventListener('pointerdown', e=>{ claimed = e.pointerType==='touch' && e.defaultPrevented; });
    document.addEventListener('touchstart', e=>{
      t0 = null;
      if(e.touches.length !== 1 || anyOpen() || claimed) return;
      const p = e.touches[0];
      if(p.touchType === 'stylus') return;
      if(p.clientX < EDGE || p.clientX > window.innerWidth - EDGE) return;
      if(window.visualViewport && window.visualViewport.scale > 1.05) return;
      if(owned(e.target)) return;
      t0 = { x:p.clientX, y:p.clientY, t:performance.now() };
    }, {passive:true});
    document.addEventListener('touchmove', e=>{ if(e.touches.length > 1) t0 = null; }, {passive:true});
    document.addEventListener('touchcancel', ()=>{ t0 = null; }, {passive:true});
    document.addEventListener('touchend', e=>{
      if(!t0) return;
      const p = e.changedTouches[0], s = t0; t0 = null;
      const dx = p.clientX - s.x, dy = p.clientY - s.y;
      if(performance.now() - s.t > MAXT || Math.abs(dx) < MIN || Math.abs(dx) < 1.5*Math.abs(dy)) return;
      dx < 0 ? next() : prev();
    }, {passive:true});
  }

  /* ---------- slider under a finger ----------
     iOS Safari moves a range input only when the finger lands on its handle.
     A finger anywhere on the slider sets the value at that point and drags it
     from there; the input and change events are the ones a mouse would fire.
     THUMB is the handle width in screen pixels that 10_style.css draws for a
     coarse pointer, whatever the stage scale; the rectangle is in screen pixels. */
  function bindSliderTouch(){
    const THUMB = 26;
    let r = null, id = null;
    function setAt(x){
      const b = r.getBoundingClientRect(), w = Math.min(THUMB, b.width/4);
      const f = Math.min(1, Math.max(0, (x - b.left - w/2) / Math.max(1, b.width - w)));
      const lo = +r.min || 0, hi = r.max === '' ? 100 : +r.max;
      const old = r.value;
      r.value = lo + f*(hi - lo);
      if(r.value !== old) r.dispatchEvent(new Event('input', {bubbles:true}));
    }
    const find = e=>{ for(const t of e.changedTouches) if(t.identifier === id) return t; return null; };
    document.addEventListener('touchstart', e=>{
      const el = e.target.closest && e.target.closest('input[type=range]');
      if(!el || el.disabled || r || e.touches.length !== 1) return;
      e.preventDefault();
      r = el; id = e.changedTouches[0].identifier;
      setAt(e.changedTouches[0].clientX);
    }, {passive:false});
    document.addEventListener('touchmove', e=>{
      const t = r && find(e);
      if(!t) return;
      e.preventDefault();
      setAt(t.clientX);
    }, {passive:false});
    const end = e=>{
      if(!r || !find(e)) return;
      r.dispatchEvent(new Event('change', {bubbles:true}));
      r = null; id = null;
    };
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
  }

  function toggleTheme(){ state.theme = state.theme==='light'?'dark':'light'; applyBodyFlags(); persist(); onRender(); }
  /* The Laser button is one control with three states, in the order a lecturer
     reaches for them: off, the red dot alone, and the dot that leaves ink
     behind it. `pointer` says whether the dot is drawn and `trail` whether the
     ink is, so the two keep the meanings the canvas already gives them. The
     ink the T key holds until it is cleared is remembered, so a lecturer who
     asked for held ink gets it back at the third press. */
  function togglePointer(){
    if(state.pointer!=='laser'){ state.pointer='laser'; state.trail='off'; }
    else if(state.trail==='off'){ state.trail = state.inkWas || 'fade'; }
    else { state.inkWas = state.trail; state.pointer='arrow'; state.trail='off'; laser.clear(); }
    applyBodyFlags(); persist(); onRender();
  }
  /* T swaps the ink between fading on its own and staying until C clears it.
     It has no button: it is the one choice a lecture needs mid-sentence. */
  function toggleTrail(){
    if(state.pointer!=='laser' || state.trail==='off') return;
    state.trail = state.trail==='fade' ? 'hold' : 'fade';
    applyBodyFlags(); persist(); onRender();
  }
  function toggleSidebar(){ state.sidebar = state.sidebar==='on'?'off':'on'; applyBodyFlags(); persist();
    requestAnimationFrame(()=>{ fit(); onRender(); }); }

  function bindChrome(){
    document.addEventListener('input', e=>{
      if(e.target.id!=='trail-sec') return;
      state.trailSec = +e.target.value; e.target.nextElementSibling.textContent = state.trailSec+' s'; persist();
    });
    /* once set, the slider gives the arrow keys back to the slides */
    document.addEventListener('change', e=>{ if(e.target.id==='trail-sec') e.target.blur(); });
    document.addEventListener('click', e=>{
      const t = e.target.closest('[data-act]');
      if(!t) return;
      const a = t.dataset.act;
      if(a==='next') next();
      else if(a==='prev') prev();
      else if(a==='home') go(0);
      else if(a==='map') open('ov-map');
      else if(a==='search') open('ov-search');
      else if(a==='gloss') open('ov-gloss');
      else if(a==='help') open('ov-help');
      else if(a==='close') closeAll();
      else if(a==='sidebar') toggleSidebar();
      else if(a==='theme') toggleTheme();
      else if(a==='pointer') togglePointer();
      else if(a==='trail') toggleTrail();
      else if(a==='board') board.toggle();
      else if(a==='slide-ink'){ closeAll(); board.slide(); }
      else if(a==='goto'){ goId(t.dataset.id, parseInt(t.dataset.step||'0',10));
        /* a drawer has done its job once a scene is chosen */
        if(state.layout==='phone' && state.sidebar==='on') toggleSidebar(); }
      else if(a==='sec'){ const n=t.dataset.sec;
        state.secOpen[n] = !secIsOpen(n); buildSidebar(); }
      else if(a==='reset'){ store.clear(); state.visited={}; state.quiz={}; persist(); onRender(); buildMap(); buildSidebar(); }
    });
    document.querySelectorAll('.overlay').forEach(ov=>{
      ov.addEventListener('click', e=>{ if(e.target===ov) closeAll(); });
    });
    /* On a phone the open drawer dims the scene behind it. That dimmed sheet is
       the drawer's way out: a tap on it closes the drawer and does nothing
       else, which is why the tap is caught on the way down and stopped there
       rather than being allowed to reach the control it landed on. */
    const wrap = document.getElementById('stagewrap');
    if(wrap) wrap.addEventListener('click', e=>{
      if(state.layout==='phone' && state.sidebar==='on'){
        e.stopPropagation(); e.preventDefault(); toggleSidebar();
      }
    }, true);
    /* page box in the footer: type a number, Enter jumps, Escape restores */
    const pb = document.getElementById('pagebox');
    if(pb){
      pb.addEventListener('focus', ()=>pb.select());
      pb.addEventListener('keydown', e=>{
        if(e.key==='Enter'){
          const k = parseInt(pb.value,10);
          if(k>=1 && k<=SCENES.length) go(k-1);
          pb.blur();
        } else if(e.key==='Escape') pb.blur();
      });
      pb.addEventListener('blur', ()=>{ pb.value = state.i+1; });
    }
  }

  /* ---------- contents, shared by the rail and the map ----------
     Both surfaces list the same thing in the same order, so they are built
     from one pair of helpers. A scene title is typeset rather than
     interpolated: several of them carry mathematics, and a raw field would
     print the dollar signs (R8).

     The textbook anchor is deliberately absent here. It belongs on the scene
     itself, in the eyebrow band, where a reader who wants the long treatment is
     actually working. In a contents rail it competed with the titles for a
     narrow column and pushed half of them onto a second line. */
  function label(s){
    return `<span class="cnum">${s.sec||''}</span>`
         + `<span class="ctitle">${RENDER.md(s.nav||s.title||s.id)}</span>`;
  }

  /* A section is open unless the reader has closed it, so the whole contents
     are visible on arrival. */
  function secIsOpen(n){
    if(n in state.secOpen) return state.secOpen[n];
    return true;
  }
  /* The practice questions follow the teaching scenes. `row` is given the
     scene, not a position, so both surfaces place it the same way; the third
     argument marks the practice row so the rail can draw it at heading level,
     where the chapter heading above already names the module. */
  function chapterRows(ch, row, head, collapse){
    const out = [];
    ch.sections.forEach(sec=>{
      const titled = !ch.flat && sec.title;
      const open = !collapse || !titled || secIsOpen(sec.n);
      if(titled) out.push(head(sec, open));
      if(open) sec.scenes.forEach(s=>out.push(row(s, titled)));
    });
    if(ch.q.drill) out.push(row(ch.q.drill, false, true));
    return out.join('');
  }

  /* ---------- course map ---------- */
  function buildMap(){
    const host = document.getElementById('mapgrid'); if(!host) return;
    host.innerHTML = CHAPTERS.map(ch=>{
      const rows = chapterRows(ch,
        s => `<li><a data-act="goto" data-id="${s.id}"
                class="${state.visited[s.id]?'done':''}" tabindex="0">${label(s)}</a></li>`,
        sec => `<li class="csec"><span class="cnum">${sec.n}</span>${RENDER.md(sec.title)}</li>`,
        false);
      if(!rows) return '';
      return `<div class="mapmod">
        <h4>${ch.n}</h4><p class="mt">${RENDER.md(ch.title)}</p>
        <ol>${rows}</ol>
      </div>`;
    }).join('');
  }

  /* ---------- contents rail ---------- */
  function buildSidebar(){
    const host = document.getElementById('sidenav');
    if(!host || state.sidebar!=='on') return;
    const cur = SCENES[state.i] || {};
    host.innerHTML = CHAPTERS.map(ch=>{
      const rows = chapterRows(ch,
        /* A scene inside an open section is marked, so the rail can draw a
           rule down the left of the run and show where the section ends. */
        (s, inSec, drill) => `<li class="${inSec?'insec':drill?'cdrill':''}"><a data-act="goto" data-id="${s.id}" tabindex="0"
                class="${s.id===cur.id?'on':''}${state.visited[s.id]?' seen':''}"
                >${drill?`<span class="cnum">${s.sec}</span><span class="ctitle">Practice questions</span>`:label(s)}</a></li>`,
        (sec, open) => `<li class="csec"><button type="button" data-act="sec" data-sec="${sec.n}"
                aria-expanded="${open}" class="${open?'open':''}"
                ><span class="cnum">${sec.n}</span><span class="ctitle">${RENDER.md(sec.title)}</span
                ><span class="ccaret" aria-hidden="true"></span></button></li>`,
        true);
      if(!rows) return '';
      return `<div class="sgroup">
        <div class="sgh"><span class="sid">${ch.n}</span>${RENDER.md(ch.title)}</div>
        <ol>${rows}</ol></div>`;
    }).join('');
    const on = host.querySelector('a.on');
    if(on) on.scrollIntoView({block:'nearest'});
  }

  /* ---------- full-text search ---------- */
  function buildSearchIndex(){
    return SCENES.map((s,i)=>({
      i, id:s.id, title:s.title||s.nav||s.id, module:s.module,
      hay:( (s.title||'')+' '+(s.nav||'')+' '+(s.objective||'')+' '+(s.keywords||'')+' '+
            (s.src||'')+' '+(s.searchText||'') ).toLowerCase()
    }));
  }
  function wireSearch(){
    const box=document.getElementById('searchbox'), out=document.getElementById('sresults');
    if(!box) return;
    const idx = buildSearchIndex();
    let sel = 0;
    const draw = q=>{
      const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      const hits = (terms.length? idx.filter(r=>terms.every(t=>r.hay.includes(t))) : idx).slice(0,60);
      sel = 0;
      out.innerHTML = hits.length? hits.map((r,k)=>`<div class="sres ${k===0?'on':''}" data-act="goto" data-id="${r.id}">
        <div class="t">${r.title}</div><div class="m">${r.module} · scene ${r.i+1}</div></div>`).join('')
        : `<div class="sres"><div class="t">No match.</div><div class="m">Try a symbol, a property name, or a question id such as D1-07.</div></div>`;
    };
    draw('');
    box.addEventListener('input', ()=>draw(box.value));
    box.addEventListener('keydown', e=>{
      const items=[...out.querySelectorAll('.sres')];
      if(e.key==='ArrowDown'){ e.preventDefault(); sel=Math.min(sel+1,items.length-1); }
      else if(e.key==='ArrowUp'){ e.preventDefault(); sel=Math.max(sel-1,0); }
      else if(e.key==='Enter'){ e.preventDefault(); items[sel]&&items[sel].click(); return; }
      else return;
      items.forEach((el,k)=>el.classList.toggle('on',k===sel));
      items[sel]&&items[sel].scrollIntoView({block:'nearest'});
    });
  }

  return { state, init, go, goId, next, prev, open, closeAll, buildMap, buildSidebar, wireSearch,
           persist, store, fit, idxOf,
           scenes:()=>SCENES, modules:()=>MODULES };
})();

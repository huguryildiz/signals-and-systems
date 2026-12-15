/* Convert the print copy of the deck into Slides-type slide HTML.
   Runs in headless Chrome after toprint.py's state expansion.
   window.CONV = {mode:'dump'|'print', only:[deck numbers] or null}
   dump  : writes {slides:[...], graphics:[...]} as JSON into <script id="convout">
   print : lays out every graphic alone on its own PDF page (page n = graphic n) */
{
const CONV = window.CONV || {mode: 'dump', only: null};
const PAD = 4;                                   // px of air around each printed graphic
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cs = el => getComputedStyle(el);
const px = v => parseFloat(v) || 0;

/* ---------- colours and fonts ---------- */
function hex(c) {                                // rgb(a) -> #rrggbb, null when transparent
  const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null;
  const p = m[1].split(',').map(s => parseFloat(s));
  if (p.length > 3 && p[3] === 0) return null;
  return '#' + p.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
}
function face(fam, weight) {                     // deck font stack -> Slides font stack
  if (/Palatino|Iowan|Pagella/i.test(fam)) return weight >= 600 ? "'TeX Gyre Pagella Bold', Georgia, serif" : "'TeX Gyre Pagella', Georgia, serif";
  if (/Kalam/i.test(fam)) return 'Kalam, cursive';
  if (/Caveat/i.test(fam)) return 'Caveat, cursive';
  if (/Barlow/i.test(fam)) return "'Barlow', Arial, sans-serif";
  if (/Source Sans/i.test(fam)) return "'Source Sans 3', Arial, sans-serif";
  return "'Atkinson Hyperlegible', Arial, sans-serif";
}

/* ---------- TeX -> Unicode for flat inline maths ---------- */
const GR = {alpha:'𝛼',beta:'𝛽',gamma:'𝛾',delta:'𝛿',epsilon:'𝜖',varepsilon:'𝜀',theta:'𝜃',lambda:'𝜆',mu:'𝜇',pi:'𝜋',sigma:'𝜎',tau:'𝜏',phi:'𝜙',varphi:'𝜑',omega:'𝜔',
  zeta:'𝜁',eta:'𝜂',iota:'𝜄',kappa:'𝜅',nu:'𝜈',xi:'𝜉',rho:'𝜌',upsilon:'𝜐',chi:'𝜒',psi:'𝜓',vartheta:'𝜗',varrho:'𝜚',varpi:'𝜛',
  Omega:'Ω',Delta:'Δ',Phi:'Φ',Sigma:'Σ',Theta:'Θ',Lambda:'Λ',Pi:'Π',Gamma:'Γ',Psi:'Ψ',Xi:'Ξ',Upsilon:'Υ'};
const SYM = {infty:'∞',angle:'∠',sphericalangle:'∢',cdot:'·',pm:'±',in:'∈',ldots:'…',dots:'…',cdots:'⋯',to:'→',times:'×',le:'≤',leq:'≤',ge:'≥',geq:'≥',
  neq:'≠',ne:'≠',approx:'≈',leftrightarrow:'↔',rightarrow:'→',Rightarrow:'⇒',Leftrightarrow:'⇔',uparrow:'↑',downarrow:'↓',ast:'∗',circ:'∘',sim:'∼',
  equiv:'≡',propto:'∝',prime:'′',ell:'ℓ',partial:'∂',forall:'∀',emptyset:'∅',mid:'|',vert:'|',lvert:'|',rvert:'|',lbrace:'{',rbrace:'}',
  perp:'⊥',cap:'∩',cup:'∪',
  quad:' ',qquad:'  ',',':' ',';':' ',':':' ','!':'',' ':' ',neg:'¬',star:'⋆',deg:'°'};
const FN = new Set(['cos','sin','tan','log','ln','exp','max','min','arg','Re','Im','sinc','LCM','lcm','gcd']);
const BIN = new Set(['=','<','>','≤','≥','≠','≈','→','↔','⇒','⇔','∈','≡','∼','∝','±','×','·']);
const SUB = {'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉',a:'ₐ',e:'ₑ',h:'ₕ',i:'ᵢ',j:'ⱼ',k:'ₖ',l:'ₗ',m:'ₘ',n:'ₙ',o:'ₒ',p:'ₚ',r:'ᵣ',s:'ₛ',t:'ₜ',u:'ᵤ',v:'ᵥ',x:'ₓ','+':'₊','-':'₋','−':'₋','=':'₌','(':'₍',')':'₎'};
const SUP = {'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹',n:'ⁿ',i:'ⁱ','+':'⁺','-':'⁻','−':'⁻','=':'⁼','(':'⁽',')':'⁾','*':'*'};
const COL = {R: '#cf2a1f', B: '#1769d6', G: '#0b7a4b'};
const itl = c => c === 'h' ? 'ℎ' : (c >= 'a' && c <= 'z') ? String.fromCodePoint(0x1D44E + c.charCodeAt(0) - 97)
  : (c >= 'A' && c <= 'Z') ? String.fromCodePoint(0x1D434 + c.charCodeAt(0) - 65) : c;

function tex2u(src) {                            // returns HTML, or null when not exactly expressible
  let i = 0;
  const peek = () => src[i];
  function group() {                             // read {..} or one token, return raw source
    while (src[i] === ' ') i++;
    if (src[i] === '{') { let d = 0, s = i; for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && --d === 0) { i++; return src.slice(s + 1, i - 1); } } return null; }
    if (src[i] === '\\') { const m = /^\\([A-Za-z]+|.)/.exec(src.slice(i)); i += m[0].length; return m[0]; }
    return src[i++];
  }
  function script(raw, map) {                    // sub/superscript body -> Unicode, or null
    let out = '';
    const t = raw.replace(/\\mathrm\{([^}]*)\}|\\text\{([^}]*)\}/g, '$1$2').replace(/\\(min|max)(?![A-Za-z])/g, '$1').replace(/\\circ(?![A-Za-z])/g, '°').replace(/\s+/g, '');
    for (const ch of t) { if (ch === '°') { out += ch; continue; } if (!(ch in map)) return null; out += map[ch]; }
    return out;
  }
  const parts = [];                              // tokens: {s, kind:'op'|'bin'|'open'}
  const push = (s, kind = 'op') => parts.push({s, kind});
  while (i < src.length) {
    const c = src[i];
    if (c === ' ') { i++; continue; }
    if (c === '{' || c === '}') { i++; continue; }           // plain grouping
    if (c === '_' || c === '^') {
      i++; const g = group(); if (g == null) return null;
      const u = script(g, c === '_' ? SUB : SUP); if (u == null) return null;
      if (!parts.length) return null; parts[parts.length - 1].s += u; continue;
    }
    if (c === '&' || c === '#' || c === '%') return null;
    if (c === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(src.slice(i)); i += m[0].length; const w = m[1];
      if (w === '\\') return null;
      if (/^(left|right|big|Big|bigl|bigr|Bigl|Bigr|displaystyle|textstyle)$/.test(w)) continue;
      if (w === 'R' || w === 'B' || w === 'G') { const g = group(); if (g == null) return null; const inner = tex2u(g); if (inner == null) return null;
        push(`<span style="color:${COL[w]}">${inner}</span>`); continue; }
      if (/^(mathrm|text|textrm|operatorname|mathit)$/.test(w)) { const g = group(); if (g == null || /\\/.test(g)) return null;
        push(esc(w === 'mathit' ? [...g].map(itl).join('') : g)); continue; }
      if (/^(bar|hat|tilde)$/.test(w)) { const g = group(); if (g == null || !/^[A-Za-z]$/.test(g)) return null;   // accent over one letter
        push(itl(g) + {bar: '\u0304', hat: '\u0302', tilde: '\u0303'}[w]); continue; }
      if (FN.has(w)) { push(w, 'fn'); continue; }
      if (w in GR) { push(GR[w]); continue; }
      if (w in SYM) { const s = SYM[w]; push(s, BIN.has(s) ? 'bin' : 'op'); continue; }
      if (w === '{' || w === '}' || w === '|' || w === '%' || w === '$') { push(w); continue; }
      return null;                                // anything else needs real typesetting
    }
    i++;
    if (/[A-Za-z]/.test(c)) { push(itl(c)); continue; }
    if (c === '-') { push('−', 'pm'); continue; }
    if (c === '+') { push('+', 'pm'); continue; }
    if (c === "'") { if (!parts.length) return null; parts[parts.length - 1].s += '′'; continue; }
    if ('=<>'.includes(c)) { push(c, 'bin'); continue; }
    if (c === '(' || c === '[') { push(c, 'open'); continue; }
    if (c === ',') { push(',', 'comma'); continue; }
    push(esc(c));
  }
  let out = '';                                   // spacing as TeX sets it, roughly
  parts.forEach((p, k) => {
    let k0 = k - 1; while (k0 >= 0 && parts[k0].s.trim() === '') k0--;   // explicit spaces (\ \; \quad) do not change what a sign is
    const prev = parts[k0];
    const unary = !prev || prev.kind === 'bin' || prev.kind === 'open' || prev.kind === 'pm' || prev.kind === 'comma';
    if (p.kind === 'bin') out += ' ' + p.s + ' ';
    else if (p.kind === 'pm') out += unary ? p.s : ' ' + p.s + ' ';
    else if (p.kind === 'comma') out += ', ';
    else if (p.kind === 'fn') out += (prev && !unary ? '\u2009' : '') + p.s + (parts[k + 1] && parts[k + 1].kind !== 'open' ? '\u2009' : '');
    else out += p.s;
  });
  return out.replace(/ {2,}/g, ' ').replace(/\( /g, '(').trim();
}

/* ---------- DOM classification ---------- */
const isText = n => n.nodeType === 3 && n.textContent.trim() !== '';
function inlineLevel(n) {
  if (n.nodeType === 3) return true;
  if (n.nodeType !== 1) return false;
  return cs(n).display.startsWith('inline');
}
function normalize(el) {                          // wrap inline runs that sit beside blocks
  if (el.matches('.katex, svg, .m, .M, table, .ctl')) return;
  [...el.children].forEach(normalize);
  const kids = [...el.childNodes];
  const blockKid = kids.some(k => k.nodeType === 1 && !inlineLevel(k) && cs(k).display !== 'none');
  if (!blockKid) return;
  let run = [];
  const flush = () => {
    if (run.some(k => isText(k) || (k.nodeType === 1 && k.tagName !== 'BR'))) {
      const w = document.createElement('div'); w.className = 'anon'; run[0].before(w); run.forEach(r => w.appendChild(r));
    }
    run = [];
  };
  for (const k of kids) { if (k.nodeType === 1 && !inlineLevel(k)) flush(); else run.push(k); }
  flush();
}
function boxy(st) {                               // an inline element that draws a box
  return px(st.borderTopWidth) + px(st.borderLeftWidth) > 0 || hex(st.backgroundColor) || px(st.paddingLeft) + px(st.paddingTop) > 0 || st.display === 'inline-block';
}
function textBlock(el) {                          // all children inline and something to say
  if (el.matches('svg, .M, .ctl, table, ul, ol')) return false;
  const kids = [...el.childNodes];
  if (!kids.some(k => isText(k) || k.nodeType === 1)) return false;
  return kids.every(k => k.nodeType !== 1 || inlineLevel(k) || k.tagName === 'BR');
}
function inlineHTML(el) {                         // inline content as Slides text, or null
  const base = cs(el); let h = '';
  for (const n of el.childNodes) {
    if (n.nodeType === 3) { h += esc(n.textContent.replace(/[^\S\u00a0]+/g, ' ')).replace(/\u00a0/g, '&nbsp;'); continue; }  // a no-break space stays one
    if (n.nodeType !== 1) continue;
    if (n.tagName === 'BR') { h += '<br>'; continue; }
    const st = cs(n);
    if (n.matches('.m')) {
      const an = n.querySelector('annotation'); if (!an) return null;
      const u = tex2u(an.textContent); if (u == null) return null;
      const c = hex(st.color); h += c && c !== hex(base.color) ? `<span style="color:${c}">${u}</span>` : u; continue;
    }
    if (boxy(st) || st.fontSize !== base.fontSize || face(st.fontFamily, 400) !== face(base.fontFamily, 400)) return null;
    let inner = inlineHTML(n); if (inner == null) return null;
    if (px(st.fontWeight) >= 600 && px(base.fontWeight) < 600) inner = `<b>${inner}</b>`;
    if (st.fontStyle === 'italic' && base.fontStyle !== 'italic') inner = `<i>${inner}</i>`;
    if (/underline/.test(st.textDecorationLine) && !/underline/.test(base.textDecorationLine)) inner = `<u>${inner}</u>`;
    const c = hex(st.color); if (c && c !== hex(base.color)) inner = `<span style="color:${c}">${inner}</span>`;
    h += inner;
  }
  return h;
}

/* ---------- style capture ---------- */
const BOX = ['marginTop','marginRight','marginBottom','marginLeft','paddingTop','paddingRight','paddingBottom','paddingLeft'];
const kebab = s => s.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
function boxStyle(el, st, out) {
  for (const k of BOX) { const v = px(st[k]); if (Math.abs(v) > 0.5) out.push(`${kebab(k)}:${Math.round(v)}px`); }
  const bw = ['Top','Right','Bottom','Left'].map(s => px(st['border' + s + 'Width']));
  if (bw.some(v => v > 0)) {
    const same = bw.every(v => v === bw[0]);
    if (same) out.push(`border:${bw[0]}px solid ${hex(st.borderTopColor)}`);
    else ['Top','Right','Bottom','Left'].forEach((s, k) => { if (bw[k] > 0) out.push(`border-${s.toLowerCase()}:${bw[k]}px solid ${hex(st['border' + s + 'Color'])}`); });
  }
  if (px(st.borderTopLeftRadius) > 0) out.push(`border-radius:${Math.min(256, Math.round(px(st.borderTopLeftRadius)))}px`);
  const bg = hex(st.backgroundColor); if (bg) out.push(`background:${bg}`);
}
function typeStyle(st, out) {
  const w = px(st.fontWeight);
  out.push(`font-family:${face(st.fontFamily, w)}`, `font-size:${Math.round(px(st.fontSize))}px`);
  // Pagella's bold is its own family; elsewhere say the weight (h1-h3 default to 600 in Slides)
  out.push(`font-weight:${w >= 600 && !/Pagella/.test(face(st.fontFamily, w)) ? 700 : 400}`);
  if (st.fontStyle === 'italic') out.push('font-style:italic');
  const lh = px(st.lineHeight); if (lh) out.push(`line-height:${(lh / px(st.fontSize)).toFixed(2)}`);
  out.push(`color:${hex(st.color)}`);
  if (st.textAlign === 'center' || st.textAlign === 'right') out.push(`text-align:${st.textAlign}`);
  if (/underline/.test(st.textDecorationLine)) out.push('text-decoration:underline');
  if (st.whiteSpace === 'nowrap') out.push('white-space:nowrap');
  if (px(st.letterSpacing)) out.push(`letter-spacing:${px(st.letterSpacing)}px`);
}
function layoutStyle(el, st, out) {
  const d = st.display;
  if (d === 'flex' || d === 'inline-flex') {
    out.push('display:flex');
    if (st.flexDirection !== 'row') out.push(`flex-direction:${st.flexDirection}`);
    if (st.flexWrap === 'wrap') out.push('flex-wrap:wrap');
    if (st.alignItems !== 'normal' && st.alignItems !== 'stretch') out.push(`align-items:${st.alignItems}`);
    if (st.justifyContent !== 'normal' && st.justifyContent !== 'flex-start') out.push(`justify-content:${st.justifyContent}`);
  } else if (d === 'grid') {
    out.push('display:grid', `grid-template-columns:${st.gridTemplateColumns.split(' ').map(v => Math.round(px(v)) + 'px').join(' ')}`);
    if (st.alignItems !== 'normal' && st.alignItems !== 'stretch') out.push(`align-items:${st.alignItems}`);
  }
  const rg = px(st.rowGap), cg = px(st.columnGap);
  if ((d.includes('flex') || d === 'grid') && (rg || cg)) out.push(rg === cg ? `gap:${Math.round(rg)}px` : `gap:${Math.round(rg)}px ${Math.round(cg)}px`);
  const pst = el.parentElement && cs(el.parentElement);
  if (pst && (pst.display.includes('flex') || pst.display === 'grid')) {
    if (st.flexGrow !== '0') out.push(`flex:${st.flexGrow} 1 0`);
    if (st.alignSelf !== 'auto') out.push(`align-self:${st.alignSelf}`);
  }
}
function explicitWidth(el, st, out) {             // keep a width the deck set on purpose
  const p = el.parentElement; if (!p) return;
  const pst = cs(p);
  if (pst.display.includes('flex') || pst.display === 'grid') return;
  if (st.display.startsWith('inline')) return;
  const pw = p.getBoundingClientRect().width - px(pst.paddingLeft) - px(pst.paddingRight);
  const w = el.getBoundingClientRect().width;
  if (w < pw - 2) out.push(`width:${Math.round(w)}px`, 'box-sizing:border-box');
}

/* ---------- emission ---------- */
let G = [];                                       // graphics: {el, w, h, label, frag}
let sectionEl = null;
function graphic(el, label, extra = []) {
  const r = el.getBoundingClientRect(), sr = sectionEl.getBoundingClientRect();
  // a formula wider than its column spills to the right: widen the drawing to cover it
  let L = r.left, T = r.top, R = r.right, B = r.bottom;
  if (el.matches('.M, .m') && el.scrollWidth > r.width + 1) R = r.left + el.scrollWidth;
  const ex = {l: r.left - L, t: r.top - T, r: R - r.right, b: B - r.bottom};
  const n = G.length;
  const g = {n, x: L - sr.left - PAD, y: T - sr.top - PAD, w: R - L + 2 * PAD, h: B - T + 2 * PAD, label};
  G.push(g); el.setAttribute('data-gid', n);
  const st = cs(el); const s = [];
  // keep the element's own outer margins, less the air added around the drawing
  s.push(`margin:${Math.round(px(st.marginTop) - PAD - ex.t)}px ${Math.round(px(st.marginRight) - PAD - ex.r)}px ${Math.round(px(st.marginBottom) - PAD - ex.b)}px ${Math.round(px(st.marginLeft) - PAD - ex.l)}px`);
  s.push(...extra);
  return `<svg data-g="${n}" style="${s.join(';')}"></svg>`;
}
function labelOf(el) {                            // plain words for a drawing
  const c = el.cloneNode(true);
  c.querySelectorAll('.katex').forEach(k => { const a = k.querySelector('annotation'); k.replaceWith(a ? ' ' + a.textContent + ' ' : ''); });
  return (el.getAttribute && el.getAttribute('aria-label')) || c.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) || 'diagram';
}
function frag(el) { return el.classList && el.classList.contains('f') && FRAG ? ' class="fragment"' : ''; }
let FRAG = true;

function emit(el) {
  const st = cs(el);
  if (st.display === 'none' || st.visibility === 'hidden') return '';
  const fr = frag(el);
  // drawings: plots, display maths, controls, tables with maths, and lines that need typesetting
  if (el.tagName.toLowerCase() === 'svg') return wrapFrag(fr, graphic(el, labelOf(el)));
  if (el.matches('.M, .ctl')) return wrapFrag(fr, graphic(el, labelOf(el)));
  if (el.tagName === 'TABLE') return wrapFrag(fr, tableHTML(el) ?? tableGrid(el));
  if (el.tagName === 'LI') return listRow(el, fr);
  if (textBlock(el)) {
    const inner = inlineHTML(el);
    if (inner == null) return wrapFrag(fr, graphic(el, labelOf(el)));
    const s = []; typeStyle(st, s); boxStyle(el, st, s); layoutStyle(el, st, s); explicitWidth(el, st, s);
    const tag = el.tagName === 'H2' ? 'h2' : 'p';
    return `<${tag}${fr} style="${s.join(';')}">${inner.trim()}</${tag}>`;
  }
  // a container: keep its box and layout, emit its children
  const s = []; boxStyle(el, st, s); layoutStyle(el, st, s); explicitWidth(el, st, s);
  const kids = [...el.children].map(emit).join('');
  if (!kids) return '';
  return `<div${fr} style="${s.join(';')}">${kids}</div>`;
}
function wrapFrag(fr, html) { return fr ? `<div${fr}>${html}</div>` : html; }

function listRow(li, fr) {                        // a bullet row: marker + content
  const st = cs(li), b = getComputedStyle(li, '::before');
  const lh = px(st.lineHeight) || px(st.fontSize) * 1.38;
  const oneLine = li.getBoundingClientRect().height < 1.7 * lh;
  let marker;
  const content = b.content && b.content !== 'none' ? b.content.replace(/^"|"$/g, '') : '';
  if (content) {
    marker = `<p style="flex:none;width:${Math.round(px(b.width) || 56)}px;font-size:${Math.round(px(b.fontSize))}px;line-height:${(lh / px(b.fontSize)).toFixed(2)};color:${hex(b.color)}">${esc(content)}</p>`;
  } else {
    const d = Math.round(px(b.width) || 18);
    marker = `<div style="flex:none;width:${d}px;height:${d}px;border-radius:50%;background:${hex(b.backgroundColor)}${oneLine ? '' : `;margin-top:${Math.round((lh - d) / 2)}px`}"></div>`;
  }
  // a one-line item centres on its marker; a taller item keeps the marker on its first line
  const s = ['display:flex', `align-items:${oneLine ? 'center' : 'flex-start'}`, 'gap:26px'];
  ['marginTop','marginBottom'].forEach(k => { const v = px(st[k]); if (v) s.push(`${kebab(k)}:${Math.round(v)}px`); });
  s.push(`padding-left:${Math.max(0, Math.round(px(st.paddingLeft) - (content ? 56 : 44)))}px`);
  // the item's own content, as if it were a plain block
  let body;
  if (textBlock(li)) {
    const inner = inlineHTML(li);
    if (inner == null) body = graphicInline(li);
    else { const t = []; typeStyle(st, t); body = `<p style="flex:1 1 0;${t.join(';')}">${inner.trim() || '&nbsp;'}</p>`; }
  } else {
    body = `<div style="flex:1 1 0">${[...li.children].map(emit).join('')}</div>`;
  }
  return `<div${fr} style="${s.join(';')}">${marker}${body}</div>`;
}
function graphicInline(li) {                      // the words of an item, drawn without its marker
  const span = document.createElement('div'); span.className = 'anon-li';
  while (li.firstChild) span.appendChild(li.firstChild);
  li.appendChild(span);
  span.style.display = 'inline-block';           // hug the content so the drawing is tight
  return graphic(span, labelOf(span), ['flex:none']);
}
function cellStyle(c) {                           // a cell's own box: padding, alignment, rules, weight
  const st = cs(c), s = [];
  const pad = [st.paddingTop, st.paddingRight, st.paddingBottom, st.paddingLeft].map(v => Math.round(px(v)));
  if (pad.some(v => v > 0)) s.push(`padding:${pad.join('px ')}px`);         // the gap between neighbouring cells
  if (/center|right|end/.test(st.textAlign)) s.push(`text-align:${st.textAlign === 'end' ? 'right' : st.textAlign}`);
  if (st.verticalAlign !== 'baseline') s.push(`vertical-align:${st.verticalAlign}`);
  for (const side of ['Top', 'Bottom']) {                                    // horizontal rules of the table
    const w = px(st[`border${side}Width`]);
    if (w > 0 && st[`border${side}Style`] !== 'none') s.push(`border-${side.toLowerCase()}:${w}px solid ${hex(st[`border${side}Color`])}`);
  }
  if (px(st.fontWeight) >= 600 && px(cs(c.closest('table')).fontWeight) < 600) s.push('font-weight:700');  // header cells stay bold
  const bg = hex(st.backgroundColor); if (bg) s.push(`background:${bg}`);
  return s;
}
function tableHTML(t) {                           // a table of plain cells, else null
  const rows = [...t.rows]; let h = '';
  for (const r of rows) {
    let row = '';
    for (const c of r.cells) { if (!textBlock(c) && c.childNodes.length && c.textContent.trim()) return null;
      const inner = c.childNodes.length ? inlineHTML(c) : ''; if (inner == null) return null;
      const tag = c.tagName.toLowerCase(); row += `<${tag} style="${cellStyle(c).join(';')}">${inner.trim()}</${tag}>`; }
    h += `<tr>${row}</tr>`;
  }
  const st = cs(t), s = []; typeStyle(st, s);
  if (st.borderCollapse === 'collapse') s.push('border-collapse:collapse');   // ruled rows meet without gaps
  if (/width/.test(t.getAttribute('style') || '') || /\btbl\b/.test(t.className)) s.push('width:100%');  // full-width tables stay full width
  return `<table style="${s.join(';')}">${h}</table>`;
}

function tableGrid(t) {                          // a table with typeset cells: a grid of boxes, text kept as text
  const rows = [...t.rows];
  const widths = [...rows[0].cells].map(c => Math.round(c.getBoundingClientRect().width));
  const tst = cs(t), s = ['display:grid', `grid-template-columns:${widths.map(w => w + 'px').join(' ')}`]; boxStyle(t, tst, s);
  let h = '';
  for (const r of rows) for (const c of r.cells) {
    const st = cs(c), cell = ['display:flex', 'align-items:center'];
    boxStyle(c, st, cell);
    const inner = textBlock(c) ? inlineHTML(c) : (c.textContent.trim() ? null : '');
    let body;
    if (inner != null) { const ty = []; typeStyle(st, ty); body = `<p style="${ty.join(';')}">${inner.trim() || '&nbsp;'}</p>`; }
    else {                                          // draw only the cell's content, not its rules
      const span = document.createElement('div'); span.style.display = 'inline-block';
      while (c.firstChild) span.appendChild(c.firstChild); c.appendChild(span);
      body = graphic(span, labelOf(span));
    }
    h += `<div style="${cell.join(';')}">${body}</div>`;
  }
  return `<div style="${s.join(';')}">${h}</div>`;
}

/* ---------- per slide ---------- */
const slides = [...document.querySelectorAll('.slide')];
const OUT = {slides: [], graphics: null};
slides.forEach((sec, k) => {
  const pg = sec.dataset.pg || '';
  const num = pg.split(' ')[0];
  if (CONV.only && !CONV.only.includes(num)) return;
  sectionEl = sec;
  normalize(sec);
  // fragments only where the step order is still to come: the first page of a slide
  FRAG = !pg.includes('·') || / 1\//.test(pg);
  const st = cs(sec);
  const kids = [...sec.children].filter(c => !c.matches('.ft, aside')).map(emit).join('');
  const notes = [...sec.querySelectorAll(':scope > aside')].map(a => a.textContent.trim()).join('\n\n');   // speaker notes, kept as plain text
  const title = (sec.querySelector('.hd .eb') || sec.querySelector('.hd h2, h1') || {}).textContent || '';   // the section name: the eyebrow when there is one
  OUT.slides.push({k, pg, num, title: title.trim(),
    pad: [st.paddingTop, st.paddingRight, st.paddingBottom, st.paddingLeft].map(v => Math.round(px(v))),
    cover: sec.classList.contains('cover'), dark: sec.classList.contains('dark'), tint: sec.classList.contains('tint'), html: kids, notes});
});
OUT.graphics = G.map(g => ({n: g.n, w: Math.round(g.w * 100) / 100, h: Math.round(g.h * 100) / 100, label: g.label}));

if (CONV.mode === 'dump') {
  const s = document.createElement('script'); s.type = 'application/json'; s.id = 'convout';
  s.textContent = JSON.stringify(OUT).replace(/</g, '\\u003c'); document.body.appendChild(s);
} else {
  // one PDF page per drawing: a clone of its slide, everything hidden but the drawing, shifted to the page origin
  const css = ['@page{size:1920px 1080px;margin:0}', '#vp{display:none!important}', '.gpage{position:relative;overflow:hidden;break-after:page}',
    '.gpage .slide{position:absolute!important;inset:auto!important;width:1920px!important;height:1080px!important;background:none!important;visibility:hidden!important;break-after:auto!important}',
    '.gpage .slide::after{content:none!important}', '.gpage [data-target],.gpage [data-target] *{visibility:visible!important}'];
  const host = document.createElement('div'); document.body.appendChild(host);
  G.forEach(g => {
    const el = document.querySelector(`[data-gid="${g.n}"]`);
    const sec = el.closest('.slide');
    const c = sec.cloneNode(true);
    c.querySelectorAll('[data-target]').forEach(e => e.removeAttribute('data-target'));
    c.querySelector(`[data-gid="${g.n}"]`).setAttribute('data-target', '');
    const p = document.createElement('div'); p.className = 'gpage';
    p.style.cssText = 'width:1920px;height:1080px';  // one page size for all: Chrome shrinks mixed sizes
    c.style.setProperty('left', -g.x + 'px', 'important'); c.style.setProperty('top', -g.y + 'px', 'important');
    p.appendChild(c); host.appendChild(p);

  });
  const s = document.createElement('style'); s.textContent = css.join('\n'); document.head.appendChild(s);
}
}

/* ==========================================================================
   web/build-site.js — assemble the public site in `site/`.

   The published site is not the same set of files as the working tree. Three
   of the four documents are gitignored intermediates, so they are built here
   rather than committed; the instructor solutions are built by the same
   command and deliberately left behind; and the artifact is published with
   its instructor edition removed.

   Removed, not hidden. In the artifact the instructor material is separated
   from the student material by CSS alone — `body[data-edition=instructor]`
   reveals it — so anything that reaches the file reaches the reader who
   presses `I`. What this script strips from the published copy is:

     · every `{t:'instr'}` block, which is where presenter notes and the
       production record live;
     · the `src` field of every scene, laboratory item and question, which
       names the source page or the paper question it came from;
     · the `teach` field of every question, which is the teaching note;
     · the edition control itself — the toolbar button, the `I` shortcut,
       the help-screen line and the saved-state path that could restore it.

   Nothing in `build/src` is modified and nothing in `dist/` is overwritten.
   The transforms run over the built artifact in memory, one script module at
   a time, so `30_katex.js` and `60_plot.js` are never touched. Every one of
   them asserts its own hit count: a transform that stops matching stops the
   build instead of quietly publishing the material it was meant to remove.
   ========================================================================== */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT  = path.join(__dirname, '..');
const DIST  = path.join(ROOT, 'dist');
const SITE  = path.join(ROOT, 'site');

const log = m => console.log(m);
const fail = m => { throw new Error('build-site: ' + m); };

/* ---------------------------------------------------------------- 1. build */

function run(cwd, script) {
  log('  · ' + path.relative(ROOT, path.join(cwd, script)));
  execFileSync(process.execPath, [script], { cwd, stdio: ['ignore', 'pipe', 'inherit'] });
}

log('Building the pipeline');
run(path.join(ROOT, 'build'), 'build.js');      /* → dist/Signals_and_Systems.html */
run(path.join(ROOT, 'notes'), 'build.js');      /* → dist/Lecture_Notes.html       */
run(path.join(ROOT, 'notes'), 'editions.js');   /* → the three printed editions    */

/* ------------------------------------------------- 2. scanning primitives */

/* Walks JavaScript from `i`, skipping over string literals, template
   literals and comments, and returns the index just past the construct that
   starts there. Everything below needs this: a scene carries TeX in single
   quotes, and TeX is full of braces and apostrophes that must not be read as
   code. */
function skipAt(s, i) {
  const c = s[i];
  if (c === "'" || c === '"' || c === '`') {
    for (let k = i + 1; k < s.length; k++) {
      if (s[k] === '\\') { k++; continue; }
      if (s[k] === c) return k + 1;
    }
    fail('unterminated string literal at ' + i);
  }
  if (c === '/' && s[i + 1] === '/') {
    const nl = s.indexOf('\n', i);
    return nl === -1 ? s.length : nl + 1;
  }
  if (c === '/' && s[i + 1] === '*') {
    const end = s.indexOf('*/', i + 2);
    return end === -1 ? s.length : end + 2;
  }
  return i + 1;
}

/* The end of the string literal that starts at `i` (which must be a quote). */
function endOfString(s, i) { return skipAt(s, i); }

/* The index just past the `}` that closes the `{` at `i`. */
function endOfObject(s, i) {
  if (s[i] !== '{') fail('expected { at ' + i);
  let depth = 0;
  for (let k = i; k < s.length;) {
    const c = s[k];
    if (c === '{') { depth++; k++; continue; }
    if (c === '}') { depth--; k++; if (depth === 0) return k; continue; }
    k = skipAt(s, k);
  }
  fail('unbalanced object starting at ' + i);
}

/* Eat a trailing comma and the whitespace around it, so removing a field or
   an array element leaves valid JavaScript behind. */
function eatComma(s, end) {
  let k = end;
  while (k < s.length && /\s/.test(s[k])) k++;
  return s[k] === ',' ? k + 1 : end;
}

/* ------------------------------------------------------ 3. the transforms */

/* Remove `name:'...'` wherever it appears as an object field. */
function stripField(code, name) {
  const re = new RegExp('(^|[{,\\s])' + name + ':\\s*', 'g');
  let out = '', last = 0, hits = 0, m;
  while ((m = re.exec(code)) !== null) {
    const lead = m[1];
    const fieldStart = m.index + lead.length;
    const valStart = m.index + m[0].length;
    /* A scene factory may pass the field through, as `src:cfg.src`; the
       literal at its call site is stripped, so the pass-through goes too. */
    const pass = new RegExp('^[A-Za-z_$][\\w$]*\\.' + name + '(?![\\w$])').exec(code.slice(valStart));
    if (!pass && code[valStart] !== "'") fail(name + ' field is not a plain string literal at ' + valStart);
    const end = eatComma(code, pass ? valStart + pass[0].length : endOfString(code, valStart));
    out += code.slice(last, fieldStart);
    last = end;
    hits++;
    re.lastIndex = end;
  }
  out += code.slice(last);
  return { code: out, hits };
}

/* Remove every `{t:'instr', ...}` block object. */
function stripInstrBlocks(code) {
  const re = /\{\s*t:\s*'instr'/g;
  let out = '', last = 0, hits = 0, m;
  while ((m = re.exec(code)) !== null) {
    const end = eatComma(code, endOfObject(code, m.index));
    out += code.slice(last, m.index);
    last = end;
    hits++;
    re.lastIndex = end;
  }
  out += code.slice(last);
  return { code: out, hits };
}

/* A replacement that must happen exactly `n` times or the build stops. */
function replaceExactly(text, find, into, n, what) {
  const parts = text.split(find);
  if (parts.length - 1 !== n)
    fail(what + ': expected ' + n + ' occurrence(s), found ' + (parts.length - 1));
  return parts.join(into);
}

/* ------------------------------------- 4. sanitise the artifact in memory */

log('Removing the instructor edition from the published artifact');

let art = fs.readFileSync(path.join(DIST, 'Signals_and_Systems.html'), 'utf8');

/* `build/build.js` labels every script module it concatenates, so the module
   boundaries survive into the built file. The content transforms are applied
   to the modules that carry authored content and to nothing else — KaTeX and
   the plotting library are left exactly as built. */
const MODULE_RE = /(<script>\n\/\* ==== )([0-9A-Za-z_.]+\.js)( ==== \*\/\n)([\s\S]*?)(\n<\/script>)/g;
const CONTENT_MODULE = /^(7|8|9)[0-9]_/;

let instrBlocks = 0, srcFields = 0, teachFields = 0, seen = 0;

art = art.replace(MODULE_RE, (whole, open, name, mid, body, close) => {
  if (!CONTENT_MODULE.test(name)) return whole;
  seen++;
  let r = stripInstrBlocks(body);  instrBlocks += r.hits;  body = r.code;
  r = stripField(body, 'src');     srcFields   += r.hits;  body = r.code;
  r = stripField(body, 'teach');   teachFields += r.hits;  body = r.code;
  return open + name + mid + body + close;
});

if (seen < 20) fail('found only ' + seen + ' content modules in the built artifact');
if (instrBlocks < 3) fail('found only ' + instrBlocks + ' instructor blocks');
if (srcFields < 600) fail('found only ' + srcFields + ' src fields');
if (teachFields < 200) fail('found only ' + teachFields + ' teaching notes');

/* A reader whose device already holds `edition:'instructor'` from an earlier
   visit would otherwise come back into a mode that no longer has content. */
art = replaceExactly(art,
  `      edition: 'instructor',`,
  `      edition: 'student',`,
  1, 'fixed edition');

art = replaceExactly(art,
  `    edition: 'instructor', // 'student' | 'instructor' — fixed; the published copy is built as the student one`,
  `    edition: 'student',`,
  1, 'edition state field');

/* Belt and braces: the renderer for an instructor block now draws nothing,
   so a block that some later edit reintroduces still cannot reach the page. */
art = replaceExactly(art,
  `    instr:   b => \`<div class="instr"><div class="instr-panel">
        <span class="note-h">\${md(b.head||'Instructor note')}</span>\${symLinks(md(b.html))}</div></div>\`,`,
  `    instr:   () => '',`,
  1, 'instructor block renderer');

/* The teaching note behind each question is gone with its `teach` field, so
   the branch that would have drawn it is emptied too — otherwise the words
   survive in the renderer and turn up in a source search. */
art = replaceExactly(art,
  '${q.teach?`<div class="instr"><div class="instr-panel"><span class="note-h">Teaching note</span>${md(q.teach)}</div></div>`:\'\'}',
  '', 1, 'question teaching-note renderer');

/* Nothing that names the removed edition may survive as something a reader
   can see. What is left after the transforms above is code and comments —
   a state field and its comment, a CSS rule and a stylesheet comment, two
   emptied checks — none of which puts a character on the page. Each is
   listed here by its own signature rather than waved through by keyword, so
   a new occurrence anywhere else stops the build. */
const RESIDUE = [
  /kept for the instructor edition \*\//,              /* stylesheet comment      */
  /body\[data-edition=instructor\]/,                   /* rules that select nothing */
  /instructor-only material/,                          /* stylesheet section head */
  /\/\/ 'student' \| 'instructor'/,                    /* state field comment     */
  /the published copy has one edition/,                /* the emptied toggle      */
  /S\.edition==='instructor'/                          /* checks that stay false  */
];
const leaks = [];
const lower = art.toLowerCase();
for (const word of ['instructor', 'presenter note', 'teaching note']) {
  let from = 0, i;
  while ((i = lower.indexOf(word, from)) !== -1) {
    const around = art.slice(Math.max(0, i - 70), i + 70).replace(/\s+/g, ' ');
    if (!RESIDUE.some(r => r.test(around))) leaks.push(around);
    from = i + word.length;
  }
}
if (leaks.length) {
  console.error(leaks.slice(0, 5).join('\n---\n'));
  fail(leaks.length + ' reference(s) to the instructor edition survived');
}

log('  · ' + instrBlocks + ' instructor blocks, ' + srcFields + ' source references, '
    + teachFields + ' teaching notes removed from ' + seen + ' content modules');

/* --------------------------------------------------------- 5. assemble it */

fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(SITE, { recursive: true });

const copy = (from, to) => {
  fs.copyFileSync(from, path.join(SITE, to));
  log('  · ' + to + '  ' + (fs.statSync(from).size / 1048576).toFixed(2) + ' MB');
};

log('Assembling site/');
fs.writeFileSync(path.join(SITE, 'Signals_and_Systems.html'), art);
log('  · Signals_and_Systems.html  ' + (art.length / 1048576).toFixed(2) + ' MB  (sanitised)');

/* The workbook, the formula reference and the laboratory sheets embed the
   question files as they are, so each inline script of theirs gets the same
   three transforms as the artifact's content modules. KaTeX's own `src:h` is
   not a field of ours: a script is touched only when it carries a question file. */
const SCRIPT_RE = /(<script>)([\s\S]*?)(<\/script>)/g;
const sanitiseEdition = name => {
  let hits = 0;
  const html = fs.readFileSync(path.join(DIST, name), 'utf8').replace(SCRIPT_RE, (whole, open, body, close) => {
    /* a question file, or the content core that the formula pages read */
    if (!/\bDRILL_M\d+\b|CONTENT\.DRILL\s*=|^const CONTENT\s*=/m.test(body)) return whole;
    let r = stripInstrBlocks(body); hits += r.hits; body = r.code;
    r = stripField(body, 'src');    hits += r.hits; body = r.code;
    r = stripField(body, 'teach');  hits += r.hits; body = r.code;
    return open + body + close;
  });
  if (!hits) fail(name + ': the edition transforms removed nothing; its question scripts were not found');
  fs.writeFileSync(path.join(SITE, name), html);
  log('  · ' + name + '  ' + (html.length / 1048576).toFixed(2) + ' MB  (sanitised: ' + hits + ' removed)');
};

copy(path.join(DIST, 'Lecture_Notes.html'), 'Lecture_Notes.html');
sanitiseEdition('Student_Workbook.html');
sanitiseEdition('Formula_Reference.html');

/* The lecture notes, student workbook and formula reference PDFs are published
   as tracked deliverables. The instructor edition remains local. */
copy(path.join(DIST, 'Lecture_Notes.pdf'), 'Lecture_Notes.pdf');
copy(path.join(DIST, 'Student_Workbook.pdf'), 'Student_Workbook.pdf');
copy(path.join(DIST, 'Formula_Reference.pdf'), 'Formula_Reference.pdf');

/* The cover page, its backdrop, Figure 1, and the cover and inside page of
   each PDF, rendered from the PDFs themselves. The label over each download
   (`PDF · 106 pp · 5.6 MB`) is read from the PDF it links to, so it cannot
   fall behind a rebuilt document. The page count is the number of page
   objects; Chromium writes them uncompressed. */
function pdfLabel(file) {
  const buf = fs.readFileSync(file);
  const pages = (buf.toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
  if (!pages) fail('no pages found in ' + path.basename(file));
  const size = buf.length >= 1048576 ? (buf.length / 1048576).toFixed(1) + ' MB'
                                     : Math.round(buf.length / 1024) + ' KB';
  return 'PDF · ' + pages + ' pp · ' + size;
}
let labels = 0;
const index = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').replace(
  /(<a class="doc" href="([^"]+\.pdf)"[\s\S]*?<span class="label">)[^<]*(<\/span>)/g,
  (m, head, pdf, tail) => { labels++; return head + pdfLabel(path.join(SITE, pdf)) + tail; });
if (labels !== 3) fail('expected 3 PDF labels on the cover page, found ' + labels);
fs.writeFileSync(path.join(SITE, 'index.html'), index);
log('  · index.html  (' + labels + ' PDF labels from the PDFs)');
for (const f of ['backdrop.js', 'fig.js'])
  copy(path.join(__dirname, f), f);
copy(path.join(ROOT, 'assets', 'icon.svg'), 'icon.svg');
fs.mkdirSync(path.join(SITE, 'img'));
for (const f of fs.readdirSync(path.join(__dirname, 'img')).filter(f => f.endsWith('.jpg')))
  copy(path.join(__dirname, 'img', f), path.join('img', f));

/* The Python runtime for the code pages' Run button, fetched and checked
   against pinned hashes by web/pyodide.js. */
execFileSync(process.execPath, [path.join(__dirname, 'pyodide.js'), path.join(SITE, 'pyodide')],
  { stdio: ['ignore', 'inherit', 'inherit'] });

/* ------------------------------------------------------------ 6. last look */

const published = fs.readdirSync(SITE, { recursive: true }).filter(f => !f.startsWith('pyodide')).sort();
const forbidden = published.filter(f => /instructor/i.test(f));
if (forbidden.length) fail('instructor material reached the site: ' + forbidden.join(', '));

const workbook = fs.readFileSync(path.join(SITE, 'Student_Workbook.html'), 'utf8');
if (/Teaching note|Not for distribution/i.test(workbook))
  fail('the student workbook carries instructor material');

/* A scan that does not depend on how a field was written: every published
   HTML and JS file is read as text, and a string-valued src or teach field in
   any spelling (spaced, quoted key), an instr block in any key order, or a
   reference in the form the private records use, stops the build. */
const LEAK = [
  [/(?:^|[{,\s])['"]?(?:src|teach)['"]?\s*:\s*['"`]/, 'a string-valued src or teach field'],
  [/['"]?\bt['"]?\s*:\s*['"]instr['"]/, 'an instructor block'],
  [/\b(?:MT\d?|Final|Midterm)\s*Q\d/, 'an examination reference'],
  [/\bpp\.\s*\d+\s*[–-]\s*\d+/, 'a textbook page reference'],
];
for (const f of published.filter(f => /\.(html|js)$/.test(f))) {
  let skipped = 0;
  /* KaTeX ships `src:h` and font `src:` rules that are not ours: drop its script and style bodies first */
  const text = fs.readFileSync(path.join(SITE, f), 'utf8')
    .replace(/<style>[\s\S]*?<\/style>/g, st => /\.katex\b/.test(st) && /@font-face/.test(st) ? '' : st)   /* only KaTeX's own stylesheet */
    .replace(/<script>[\s\S]*?<\/script>/g, s => {
      /* only the KaTeX library itself is skipped, recognised by its UMD header */
      if (/^<script>\s*!function\(e,t\)\{"object"==typeof exports&&"object"==typeof module\?module\.exports=t\(\)/.test(s)) { skipped++; return ''; }
      return s; });
  log('  · leak scan: ' + f + ', ' + skipped + ' KaTeX script(s) skipped');
  for (const [re, what] of LEAK) {
    const m = re.exec(text);
    if (m) fail(f + ' carries ' + what + ': ' + text.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' '));
  }
}

log('site/ holds ' + published.length + ' files: ' + published.join(', '));

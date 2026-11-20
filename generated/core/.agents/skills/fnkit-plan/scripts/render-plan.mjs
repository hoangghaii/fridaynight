#!/usr/bin/env node
// Render a plan directory (plan.md + linked phase files) into a single plan.html view, or any other
// Markdown file (for example brainstorm.md) into <name>.html beside it, without phases or progress.
// The Markdown stays the source of truth; the HTML is a derived, git-ignored view.
// Usage: node render-plan.mjs <plan-dir|file.md> [--open]
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

export const STATUSES = ['pending', 'implementing', 'testing', 'fixing', 'reviewing', 'awaiting-review', 'done', 'blocked'];
// Pinned CDN builds with Subresource Integrity; bump version and hash together.
export const CDN = [
  {src: 'https://cdn.jsdelivr.net/npm/marked@15.0.12/marked.min.js', integrity: 'sha384-948ahk4ZmxYVYOc+rxN1H2gM1EJ2Duhp7uHtZ4WSLkV4Vtx5MUqnV+l7u9B+jFv+'},
  {src: 'https://cdn.jsdelivr.net/npm/dompurify@3.2.6/dist/purify.min.js', integrity: 'sha384-JEyTNhjM6R1ElGoJns4U2Ln4ofPcqzSsynQkmEc/KGy6336qAZl70tDLufbkla+3'},
  {src: 'https://cdn.jsdelivr.net/npm/mermaid@11.6.0/dist/mermaid.min.js', integrity: 'sha384-zkWMJO4sgpPUzyuOgDx8HB/K55glbAwajEpk1Go2NWRuPkPA/wIhoEJTuSkmOYrV'},
];

export const stripFences = md => md.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, '');
const cells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
const plain = text => text.replace(/\*\*|__|[*`]/g, '').trim();

// Find the first Markdown table whose header has a "Phase" column and return its rows.
// Each row: {number, name, file, status, executor}. `hasStatus` is false when the table has no Status column.
export function parsePhaseTable(md) {
  const lines = stripFences(md).split('\n');
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].trim().startsWith('|') || !/^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) continue;
    const header = cells(lines[i]).map(h => plain(h).toLowerCase());
    const col = name => header.indexOf(name);
    if (col('phase') < 0) continue;
    const rows = [];
    for (let j = i + 2; j < lines.length && lines[j].trim().startsWith('|'); j++) {
      const row = cells(lines[j]), phase = row[col('phase')] || '';
      const link = phase.match(/\[([^\]]+)\]\(([^)\s]+)\)/);
      rows.push({
        number: col('#') >= 0 ? plain(row[col('#')] || '') : String(rows.length + 1),
        name: plain(link ? link[1] : phase),
        file: link ? decodeURIComponent(link[2].split('#')[0]) : null,
        status: col('status') >= 0 ? plain(row[col('status')] || '').toLowerCase() || 'pending' : null,
        executor: col('executor') >= 0 ? plain(row[col('executor')] || '') || null : null,
      });
    }
    return {hasStatus: col('status') >= 0, rows};
  }
  return {hasStatus: false, rows: []};
}

// Count Markdown task-list items outside fenced code blocks.
export function countTodos(md) {
  const items = stripFences(md).match(/^\s*[-*+] \[[ xX]\]/gm) || [];
  const done = items.filter(item => /\[[xX]\]$/.test(item)).length;
  return {done, total: items.length};
}

const xml = text => String(text).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// Greedy word wrap into at most `max` lines of about `width` characters; the last line ends in "…" when cut.
export function wrapLabel(text, width = 22, max = 2) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (line && (line + ' ' + word).length > width) { lines.push(line); line = word; } else line = line ? line + ' ' + word : word;
  }
  if (line) lines.push(line);
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  kept[max - 1] = kept[max - 1].slice(0, width - 1).replace(/\s+$/, '') + '…';
  return kept;
}

// The phase chain as a "Steps" diagram in the fn-diagram-design grammar: one segmented rail, a numbered
// medallion per phase, title and status below. The first phase that is not done is the single focal
// step (accent); done phases get a filled medallion with a check, blocked ones a cross. Colours come
// from CSS classes so the page theme applies. Long plans wrap into rows of five.
export function buildPhaseDiagram(phases) {
  if (!phases.length) return '';
  const W = 184, ROW = 212, PER = Math.min(5, phases.length), pad = 8;
  const focal = phases.findIndex(p => p.status && p.status !== 'done');
  const rows = Math.ceil(phases.length / PER);
  const width = PER * W + pad * 2, height = rows * ROW;
  const out = [`<svg class="dd" viewBox="0 0 ${width} ${height}" style="max-width:${width}px" role="img" aria-labelledby="dd-title">`,
    `<title id="dd-title">Phases: ${xml(phases.map(p => `${p.number}. ${p.name}${p.status ? ` (${p.status})` : ''}`).join(', '))}</title>`];
  phases.forEach((p, i) => {
    const row = Math.floor(i / PER), col = i % PER;
    const x = pad + col * W, cx = x + W / 2, y = row * ROW;
    const isFocal = i === focal, done = p.status === 'done', blocked = p.status === 'blocked';
    const tone = isFocal ? ' focal' : '';
    const num = String(p.number).padStart(2, '0');
    out.push(`<g class="step${tone}${done ? ' done' : ''}">`);
    out.push(`<rect class="seg ${col % 2 ? 'b' : 'a'}" x="${x}" y="${y + 60}" width="${W}" height="48"/>`);
    if (isFocal) out.push(`<path class="edge" d="M${x} ${y + 60.5}H${x + W}M${x} ${y + 107.5}H${x + W}"/>`);
    out.push(`<text class="num" x="${cx}" y="${y + 22}">${xml(num)}</text>`);
    out.push(`<path class="guide" d="M${cx} ${y + 32}V${y + 56}"/>`);
    out.push(`<circle class="medal" cx="${cx}" cy="${y + 84}" r="22"/>`);
    if (done) out.push(`<path class="mark" d="M${cx - 8} ${y + 84}l5.5 5.5 10.5-11"/>`);
    else if (blocked) out.push(`<path class="mark" d="M${cx - 6} ${y + 78}l12 12m0-12l-12 12"/>`);
    else if (isFocal) out.push(`<circle class="dot" cx="${cx}" cy="${y + 84}" r="5"/>`);
    wrapLabel(p.name).forEach((line, k) => out.push(`<text class="name" x="${cx}" y="${y + 138 + k * 17}">${xml(line)}</text>`));
    const sub = [p.status, p.todos && p.todos.total ? `${p.todos.done}/${p.todos.total} todos` : ''].filter(Boolean).join(' · ');
    if (sub) out.push(`<text class="sub" x="${cx}" y="${y + 186}">${xml(sub)}</text>`);
    out.push('</g>');
  });
  out.push('</svg>');
  return out.join('');
}

// Read plan.md and its linked phase files (or a single Markdown file) into the data the page renders.
export function loadPlan(input) {
  const planFile = fs.existsSync(input) && fs.statSync(input).isDirectory() ? path.join(input, 'plan.md') : input;
  if (!fs.existsSync(planFile)) throw new Error(`Markdown file not found: ${planFile}`);
  if (!planFile.endsWith('.md')) throw new Error(`Not a Markdown file: ${planFile}`);
  const dir = path.dirname(planFile), md = fs.readFileSync(planFile, 'utf8');
  const single = path.basename(planFile) !== 'plan.md';
  const table = single ? {hasStatus: false, rows: []} : parsePhaseTable(md);
  const phases = table.rows.map(row => {
    const full = row.file && !/^[a-z]+:/i.test(row.file) ? path.join(dir, row.file) : null;
    const exists = Boolean(full && fs.existsSync(full) && fs.statSync(full).isFile());
    const body = exists ? fs.readFileSync(full, 'utf8') : '';
    return {...row, missing: Boolean(row.file) && !exists, md: body, todos: countTodos(body)};
  });
  const heading = md.match(/^#\s+(.+)$/m);
  const title = (heading && plain(heading[1])) || path.basename(dir);
  const done = phases.filter(p => p.status === 'done').length;
  const progress = table.hasStatus && phases.length ? {done, total: phases.length} : null;
  // The page header shows the title, so drop that heading from the rendered overview.
  const overview = heading ? md.slice(0, heading.index) + md.slice(heading.index + heading[0].length).replace(/^\n+/, '') : md;
  const output = path.basename(planFile).replace(/\.md$/, '.html');
  return {dir, output, title, md: overview, phases, progress, diagram: buildPhaseDiagram(phases)};
}

const escapeHtml = text => String(text).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// JSON inside <script> must not contain "<" so "</script>" or "<!--" cannot end the element early.
const scriptJson = value => JSON.stringify(value).replace(/</g, '\\u003c');

export function renderHtml(plan, now = new Date()) {
  const data = {title: plan.title, md: plan.md, phases: plan.phases, progress: plan.progress, rendered: now.toISOString()};
  const scripts = CDN.map(s => `<script src="${s.src}" integrity="${s.integrity}" crossorigin="anonymous"></script>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(plan.title)}</title>
<script>try{if(localStorage.getItem('plan-theme')==='dark')document.documentElement.dataset.theme='dark'}catch{}</script>
<style>
:root{color-scheme:light;--bg:#f5f5f5;--panel:#fff;--text:#2d3142;--heading:#2d3142;--muted:#4f5d75;--soft-text:#5a6580;--border:rgba(45,49,66,.12);--rule:#bfc0c0;--soft:#ececec;--accent:#2e5aa8;--accent-soft:rgba(46,90,168,.07);--focal:#bf4520;--focal-tint:rgba(191,69,32,.08);--ink-a:rgba(45,49,66,.05);--ink-b:rgba(45,49,66,.09);--code:#f0f0f0;--shadow:0 1px 2px rgba(45,49,66,.05);
--pending:#5a6580;--implementing:#2e5aa8;--testing:#6e6479;--fixing:#9c6b50;--reviewing:#b8915a;--awaiting-review:#5e7a9b;--done:#4d7a52;--blocked:#bf4520;--other:#5a6580}
:root[data-theme=dark]{color-scheme:dark;--bg:#2d3142;--panel:#353a4d;--text:#f5f5f5;--heading:#f5f5f5;--muted:#bfc0c0;--soft-text:#949eb2;--border:rgba(245,245,245,.12);--rule:rgba(191,192,192,.25);--soft:#393e53;--accent:#739fdf;--accent-soft:rgba(115,159,223,.10);--focal:#f08a59;--focal-tint:rgba(240,138,89,.10);--ink-a:rgba(245,245,245,.05);--ink-b:rgba(245,245,245,.09);--code:#3d4258;--shadow:none;
--pending:#949eb2;--implementing:#739fdf;--testing:#8d8298;--fixing:#b88670;--reviewing:#d3ad7a;--awaiting-review:#82a0c0;--done:#8fc095;--blocked:#f08a59;--other:#949eb2}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.7 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:920px;margin:0 auto;padding:40px 16px 80px}
header{display:flex;gap:16px;align-items:flex-start;justify-content:space-between;margin-bottom:8px}
header h1{font-size:1.75rem;line-height:1.25;letter-spacing:-.01em;margin:0 0 6px;color:var(--heading)}
.meta{color:var(--muted);font-size:.82rem}
#theme{flex:none;font:inherit;font-size:.82rem;color:var(--muted);background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:5px 12px;cursor:pointer;box-shadow:var(--shadow)}
#theme:hover{color:var(--text)}
section{background:var(--panel);border:1px solid var(--border);border-radius:14px;padding:20px 28px;margin-top:20px;overflow-x:auto;box-shadow:var(--shadow)}
#progress{display:flex;align-items:center;gap:16px;padding:16px 24px;flex-wrap:wrap}
#progress .label{font-weight:600;color:var(--heading)}
#progress .count{color:var(--muted);font-size:.9rem;font-variant-numeric:tabular-nums}
.bar{flex:1;min-width:160px;height:8px;border-radius:999px;background:var(--soft);overflow:hidden}
.bar>span{display:block;height:100%;border-radius:999px;background:var(--text)}
.warn{border-color:var(--fixing);border-left-width:4px}
h1,h2,h3,h4{color:var(--heading);line-height:1.3;letter-spacing:-.005em}
section h1:first-child,.body>h1:first-child{display:none}
h2{font-size:1.2rem;margin:1.8em 0 .6em;padding-bottom:.35em;border-bottom:1px solid var(--border)}
h3{font-size:1.02rem;margin:1.5em 0 .5em}
section>:first-child,.body>:first-child,section>h1:first-child+*,.body>h1:first-child+*{margin-top:0}
p,ul,ol{margin:.6em 0}
li{margin:.2em 0}
blockquote{margin:1em 0;padding:.4em 1em;border-left:3px solid var(--accent);background:var(--accent-soft);border-radius:0 8px 8px 0;color:var(--text)}
hr{border:0;border-top:1px solid var(--border);margin:1.6em 0}
.badge{display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border-radius:999px;font-size:.75rem;font-weight:600;white-space:nowrap;background:var(--soft)}
.badge::before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
${[...STATUSES, 'other'].map(s => `.s-${s}{color:var(--${s})}`).join('')}
#phases{margin-top:28px}
#phases:not(:empty)::before{content:"Phases";display:block;font-size:.78rem;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 10px 4px}
details{border:1px solid var(--border);border-left:4px solid var(--status,var(--border));border-radius:12px;margin:10px 0;background:var(--panel);box-shadow:var(--shadow);overflow:hidden}
summary{cursor:pointer;padding:14px 20px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;list-style:none}
summary::-webkit-details-marker{display:none}
summary::before{content:"";width:7px;height:7px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(-45deg);transition:transform .15s;flex:none}
details[open]>summary::before{transform:rotate(45deg)}
summary:hover{background:var(--soft)}
summary .name{font-weight:600;color:var(--heading);flex:1;min-width:12rem}
summary .todos{color:var(--muted);font-size:.82rem;font-variant-numeric:tabular-nums}
details>.body{padding:4px 28px 16px;border-top:1px solid var(--border);overflow-x:auto}
table{border-collapse:separate;border-spacing:0;width:100%;margin:14px 0;font-size:.9rem;border:1px solid var(--border);border-radius:10px;overflow:hidden}
th,td{padding:8px 12px;text-align:left;vertical-align:top;border-bottom:1px solid var(--border)}
tr:last-child>td{border-bottom:0}
th{background:var(--soft);font-weight:600;color:var(--heading);font-size:.85rem}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--code);padding:1px 6px;border-radius:5px;font-size:.85em;overflow-wrap:anywhere}
pre{background:var(--code);padding:14px 16px;border-radius:10px;overflow-x:auto;font-size:.88rem;line-height:1.55}
pre code{padding:0;background:none}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
pre.mermaid{background:none;text-align:center;overflow-x:auto;padding:4px 0}
#diagram{padding:20px 12px 8px}
svg.dd{display:block;margin:0 auto;width:100%;height:auto;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
.dd .seg.a{fill:var(--ink-a)}.dd .seg.b{fill:var(--ink-b)}.dd .focal .seg{fill:var(--focal-tint)}
.dd .edge{stroke:var(--focal);stroke-width:1;fill:none}
.dd .num{font:600 10px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.14em;fill:var(--muted);text-anchor:middle}
.dd .guide{stroke:var(--rule);stroke-width:1}
.dd .medal{fill:var(--panel);stroke:var(--text);stroke-width:1}
.dd .done .medal{fill:var(--text)}
.dd .mark{fill:none;stroke:var(--text);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.dd .done .mark{stroke:var(--panel)}
.dd .dot{fill:var(--focal)}
.dd .name{font-size:13px;font-weight:600;fill:var(--text);text-anchor:middle}
.dd .sub{font:10px ui-monospace,SFMono-Regular,Menlo,monospace;fill:var(--muted);text-anchor:middle;letter-spacing:.04em}
.dd .focal .num,.dd .focal .name{fill:var(--focal)}.dd .focal .guide{stroke:var(--focal)}.dd .focal .medal{stroke:var(--focal);fill:var(--focal-tint)}
li:has(>input[type=checkbox]){list-style:none;margin-left:-1.4em}
input[type=checkbox]{accent-color:var(--done);margin-right:6px}
@media (max-width:600px){section{padding:16px 18px}details>.body{padding:4px 18px 14px}header h1{font-size:1.4rem}}
</style>
</head>
<body>
<main>
<header><div><h1 id="title">${escapeHtml(plan.title)}</h1><div class="meta" id="meta"></div></div><button id="theme" type="button"></button></header>
<section id="progress" hidden></section>
${plan.diagram ? `<section id="diagram">${plan.diagram}</section>` : ''}
<section id="overview"></section>
<div id="phases"></div>
</main>
<script type="application/json" id="plan-data">${scriptJson(data)}</script>
${scripts}
<script>
(() => {
  const data = JSON.parse(document.getElementById('plan-data').textContent);
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const known = ${JSON.stringify(STATUSES)};
  const cls = s => 's-' + (known.includes(s) ? s : 'other');
  const anchor = file => 'phase-' + String(file).replace(/[^a-z0-9-]/gi, '-');
  $('meta').textContent = 'Rendered ' + new Date(data.rendered).toLocaleString() + ' from Markdown; edit the .md files, not this page.';
  const ready = typeof marked !== 'undefined' && typeof DOMPurify !== 'undefined';
  const md = text => {
    if (!ready) return '<pre>' + esc(text) + '</pre>';
    const html = DOMPurify.sanitize(marked.parse(text, {gfm: true}));
    const box = document.createElement('div'); box.innerHTML = html;
    box.querySelectorAll('code.language-mermaid').forEach(code => {
      const div = document.createElement('pre'); div.className = 'mermaid'; div.textContent = code.textContent;
      code.parentElement.replaceWith(div);
    });
    box.querySelectorAll('a[href]').forEach(a => {
      const href = a.getAttribute('href');
      const hit = data.phases.find(p => p.file && href.split('#')[0] === p.file);
      if (hit && !hit.missing) a.setAttribute('href', '#' + anchor(hit.file));
    });
    return box.innerHTML;
  };
  if (!ready) {
    const note = document.createElement('section'); note.className = 'warn';
    note.textContent = 'Could not load the Markdown renderer from the CDN. Showing raw Markdown; check your connection and refresh.';
    $('overview').before(note);
  }
  if (data.progress) {
    const pct = Math.round(data.progress.done / data.progress.total * 100);
    $('progress').hidden = false;
    $('progress').innerHTML = '<span class="label">Progress</span>' +
      '<div class="bar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><span style="width:' + pct + '%"></span></div>' +
      '<span class="count">' + data.progress.done + ' / ' + data.progress.total + ' phases · ' + pct + '%</span>';
  } else if (data.phases.length) {
    $('progress').hidden = false; $('progress').className = 'warn';
    $('progress').textContent = 'The phase table has no Status column, so progress is not shown.';
  }
  $('overview').innerHTML = md(data.md);
  const list = $('phases');
  for (const p of data.phases) {
    const d = document.createElement('details');
    if (p.file) d.id = anchor(p.file);
    if (p.status) d.style.setProperty('--status', 'var(--' + (known.includes(p.status) ? p.status : 'other') + ')');
    if (p.status && p.status !== 'done') d.open = ['implementing','testing','fixing','reviewing','awaiting-review','blocked'].includes(p.status);
    const todos = p.todos.total ? p.todos.done + '/' + p.todos.total + ' todos' : '';
    d.innerHTML = '<summary><span class="name">' + esc(p.number + '. ' + p.name) + '</span>' +
      (p.executor ? '<span class="todos">' + esc(p.executor) + '</span>' : '') +
      (todos ? '<span class="todos">' + todos + '</span>' : '') +
      (p.status ? '<span class="badge ' + cls(p.status) + '">' + esc(p.status) + '</span>' : '') + '</summary>' +
      '<div class="body">' + (p.missing ? '<p class="warn">Phase file not found: <code>' + esc(p.file) + '</code></p>' : p.md ? md(p.md) : '<p>No phase file linked.</p>') + '</div>';
    list.append(d);
  }
  addEventListener('hashchange', () => { const t = document.querySelector(location.hash); if (t && t.tagName === 'DETAILS') t.open = true; });
  const graphs = [...document.querySelectorAll('.mermaid')].map(el => [el, el.textContent]);
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  const draw = () => {
    if (typeof mermaid === 'undefined') return;
    for (const [el, src] of graphs) { el.removeAttribute('data-processed'); el.textContent = src; }
    // Skin from fn-diagram-design: paper, ink, muted lines; read from the page tokens so both themes match.
    const css = getComputedStyle(document.documentElement), v = name => css.getPropertyValue(name).trim();
    mermaid.initialize({startOnLoad: false, securityLevel: 'strict', theme: 'base', themeVariables: {
      darkMode: isDark(), background: v('--panel'), fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif', fontSize: '14px',
      primaryColor: v('--panel'), primaryTextColor: v('--text'), primaryBorderColor: v('--text'), lineColor: v('--muted'),
      secondaryColor: v('--soft'), tertiaryColor: v('--soft'), clusterBkg: v('--soft'), clusterBorder: v('--rule'),
      edgeLabelBackground: v('--panel'), noteBkgColor: v('--focal-tint'), noteBorderColor: v('--focal'), noteTextColor: v('--text')}});
    mermaid.run({querySelector: '.mermaid'}).catch(err => console.warn('mermaid:', err));
  };
  const label = () => { $('theme').textContent = isDark() ? 'Light mode' : 'Dark mode'; };
  $('theme').addEventListener('click', () => {
    const dark = !isDark();
    if (dark) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
    try { localStorage.setItem('plan-theme', dark ? 'dark' : 'light'); } catch {}
    label(); draw();
  });
  label(); draw();
})();
</script>
</body>
</html>
`;
}

// Keep plan.html out of Git with a per-plan .gitignore; never touch the project's root .gitignore.
export function ensureGitignore(dir, name = 'plan.html') {
  const file = path.join(dir, '.gitignore');
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (text.split(/\r?\n/).some(line => line.trim() === name)) return false;
  fs.writeFileSync(file, text + (text && !text.endsWith('\n') ? '\n' : '') + name + '\n');
  return true;
}

// Best effort: open in the default browser, ignore failures (headless or remote sessions).
export function openInBrowser(file) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [file]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', file]] : ['xdg-open', [file]];
  try {
    const child = spawn(cmd, args, {detached: true, stdio: 'ignore'});
    child.on('error', () => {});
    child.unref();
  } catch { /* opening is optional; the path is printed either way */ }
}

export function main(argv) {
  const args = argv.filter(a => a !== '--open'), open = argv.includes('--open');
  if (args.length !== 1) {
    console.error('Usage: render-plan.mjs <plan-dir|file.md> [--open]');
    return 2;
  }
  let plan;
  try { plan = loadPlan(path.resolve(args[0])); } catch (err) { console.error(err.message); return 1; }
  const out = path.join(plan.dir, plan.output);
  fs.writeFileSync(out, renderHtml(plan));
  ensureGitignore(plan.dir, plan.output);
  for (const p of plan.phases.filter(p => p.missing)) console.warn(`warning: phase file not found: ${p.file}`);
  if (!plan.progress && plan.phases.length) console.warn('warning: phase table has no Status column; progress not shown');
  console.log(out);
  if (open) openInBrowser(out);
  return 0;
}

const invoked = process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (invoked) process.exitCode = main(process.argv.slice(2));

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
// The anchor of a phase's section on the page; the page script uses the same rule for links.
export const phaseAnchor = file => 'phase-' + String(file).replace(/[^a-z0-9-]/gi, '-');

const ICON = {
  done: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>',
  blocked: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7m0-7l-7 7"/></svg>',
};

// The phase chain as an HTML stepper: a numbered marker per phase joined by a rail that fills after
// done phases. The first phase that is not done is the single current step; done phases show a check,
// blocked ones a cross. Up to five phases run horizontally, longer plans (and narrow screens) vertically.
// Each step links to its phase section when the phase file exists.
export function buildStepper(phases) {
  if (!phases.length) return '';
  const current = phases.findIndex(p => p.status && p.status !== 'done');
  const items = phases.map((p, i) => {
    const state = p.status === 'done' ? 'done' : p.status === 'blocked' ? 'blocked' : i === current ? 'current' : 'todo';
    const marker = ICON[state] || xml(p.number);
    const sub = [p.status, p.todos && p.todos.total ? `${p.todos.done}/${p.todos.total} todos` : ''].filter(Boolean).join(' · ');
    const inner = `<span class="marker">${marker}</span><span class="text"><span class="num">Phase ${xml(String(p.number).padStart(2, '0'))}</span>` +
      `<span class="name">${xml(p.name)}</span>${sub ? `<span class="sub">${xml(sub)}</span>` : ''}</span>`;
    const body = p.file && !p.missing ? `<a href="#${phaseAnchor(p.file)}">${inner}</a>` : `<span class="link">${inner}</span>`;
    return `<li class="step ${state}"${state === 'current' ? ' aria-current="step"' : ''}>${body}</li>`;
  });
  return `<ol class="stepper ${phases.length > 5 ? 'vertical' : 'horizontal'}" aria-label="Phases">${items.join('')}</ol>`;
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
  return {dir, output, title, md: overview, phases, progress, stepper: buildStepper(phases)};
}

// "Plan: X" shows as the eyebrow "Plan" over the heading "X"; other titles keep the file name as eyebrow.
export function splitTitle(title, output = 'plan.html') {
  const m = String(title).match(/^(plan|brainstorm)\s*:\s*(.+)$/i);
  if (m) return {kind: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), heading: m[2]};
  const base = String(output).replace(/\.html$/, '');
  return {kind: base[0].toUpperCase() + base.slice(1), heading: title};
}

// JSON inside <script> must not contain "<" so "</script>" or "<!--" cannot end the element early.
const scriptJson = value => JSON.stringify(value).replace(/</g, '\\u003c');

export function renderHtml(plan, now = new Date()) {
  const data = {title: plan.title, md: plan.md, phases: plan.phases, progress: plan.progress, rendered: now.toISOString()};
  const scripts = CDN.map(s => `<script src="${s.src}" integrity="${s.integrity}" crossorigin="anonymous"></script>`).join('\n');
  const {kind, heading} = splitTitle(plan.title, plan.output);
  const pct = plan.progress ? Math.round(plan.progress.done / plan.progress.total * 100) : 0;
  const summary = plan.progress
    ? `<div class="progress"><div class="progress-head"><span class="progress-label">Progress</span><span class="progress-count"><strong>${plan.progress.done}</strong> / ${plan.progress.total} phases · ${pct}%</span></div>` +
      `<div class="bar${pct === 100 ? ' complete' : ''}" role="progressbar" aria-label="Phases done" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div></div>`
    : plan.phases.length ? '<p class="callout warn">The phase table has no Status column, so progress is not shown.</p>' : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${xml(plan.title)}</title>
<script>try{const t=localStorage.getItem('plan-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.dataset.theme='dark'}catch{}</script>
<style>
:root{color-scheme:light;--bg:#fff;--surface:#f6f7f9;--raised:#fff;--text:#1f2328;--heading:#0d1117;--muted:#59636e;--faint:#8b949e;--border:#e3e6ea;--border-strong:#d0d7de;--accent:#3451b2;--accent-soft:#eef2ff;--code:#f3f4f6;--shadow:0 1px 2px rgba(15,23,42,.04),0 1px 3px rgba(15,23,42,.06);
--pending:#6e7781;--implementing:#3451b2;--testing:#8250df;--fixing:#bc4c00;--reviewing:#9a6700;--awaiting-review:#0a7ea4;--done:#1a7f37;--blocked:#cf222e;--other:#6e7781;--done-soft:#dafbe1;--blocked-soft:#ffebe9;--warn-soft:#fff8c5}
:root[data-theme=dark]{color-scheme:dark;--bg:#0f1216;--surface:#161a20;--raised:#1b2028;--text:#d6dbe1;--heading:#f0f3f6;--muted:#9aa4af;--faint:#6e7681;--border:#262c36;--border-strong:#323a46;--accent:#8ca5ff;--accent-soft:rgba(140,165,255,.12);--code:#1e242d;--shadow:none;
--pending:#8b949e;--implementing:#8ca5ff;--testing:#bc8cff;--fixing:#f0883e;--reviewing:#d29922;--awaiting-review:#56d4dd;--done:#3fb950;--blocked:#f85149;--other:#8b949e;--done-soft:rgba(63,185,80,.15);--blocked-soft:rgba(248,81,73,.15);--warn-soft:rgba(210,153,34,.15)}
*{box-sizing:border-box}
[hidden]{display:none!important}
html{scroll-behavior:smooth;scroll-padding-top:24px}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.7 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.shell{max-width:1160px;margin:0 auto;padding:48px 16px 96px;display:grid;grid-template-columns:minmax(0,1fr);gap:56px}
@media (min-width:1100px){.shell{grid-template-columns:minmax(0,780px) 240px;justify-content:center;padding-left:32px;padding-right:32px}}
main{min-width:0}
.hero{display:flex;gap:16px;align-items:flex-start;justify-content:space-between;padding-bottom:24px;border-bottom:1px solid var(--border);margin-bottom:32px}
.eyebrow{font-size:.75rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--accent);margin-bottom:8px}
.hero h1{font-size:2rem;line-height:1.2;letter-spacing:-.02em;margin:0 0 10px;color:var(--heading);font-weight:700}
.meta{color:var(--muted);font-size:.85rem;line-height:1.5}
#theme{flex:none;display:inline-flex;align-items:center;gap:6px;font:inherit;font-size:.8rem;color:var(--muted);background:var(--raised);border:1px solid var(--border);border-radius:8px;padding:6px 12px;cursor:pointer}
#theme:hover{color:var(--heading);border-color:var(--border-strong)}
#theme svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round}
.summary{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:20px 24px;margin-bottom:40px}
.progress-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:10px}
.progress-label{font-size:.75rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.progress-count{font-size:.85rem;color:var(--muted);font-variant-numeric:tabular-nums}
.progress-count strong{color:var(--heading);font-size:1rem}
.bar{height:6px;border-radius:999px;background:var(--border);overflow:hidden}
.bar>span{display:block;height:100%;border-radius:999px;background:var(--accent);transition:width .4s}
.bar.complete>span{background:var(--done)}
.progress+.stepper{margin-top:24px;padding-top:24px;border-top:1px solid var(--border)}
.stepper{list-style:none;margin:0;padding:0;display:flex;counter-reset:step}
.step{position:relative;flex:1 1 0;min-width:0}
.step>a,.step>.link{display:flex;color:inherit;text-decoration:none;border-radius:10px}
.step>a:hover .name{color:var(--accent)}
.step>a:focus-visible{outline:2px solid var(--accent);outline-offset:4px}
.marker{position:relative;z-index:1;flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:.8rem;font-weight:600;font-variant-numeric:tabular-nums;background:var(--raised);color:var(--muted);border:1.5px solid var(--border-strong)}
.marker svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.step.done .marker{background:var(--done);border-color:var(--done);color:#fff}
.step.blocked .marker{background:var(--blocked-soft);border-color:var(--blocked);color:var(--blocked)}
.step.current .marker{border-color:var(--accent);color:var(--accent);background:var(--accent-soft);box-shadow:0 0 0 4px var(--accent-soft)}
.text{display:flex;flex-direction:column;min-width:0}
.num{font-size:.7rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--faint)}
.name{font-size:.9rem;font-weight:600;line-height:1.35;color:var(--heading);overflow-wrap:anywhere}
.sub{font-size:.78rem;color:var(--muted);margin-top:2px}
.step.current .num{color:var(--accent)}
.step.blocked .num,.step.blocked .sub{color:var(--blocked)}
.step::after{content:"";position:absolute;background:var(--border-strong)}
.step:last-child::after{display:none}
.step.done::after{background:var(--done)}
.stepper.horizontal .step>a,.stepper.horizontal .step>.link{flex-direction:column;align-items:center;text-align:center;gap:10px;padding:0 8px}
.stepper.horizontal .step::after{top:15px;height:2px;left:calc(50% + 22px);right:calc(-50% + 22px)}
.stepper.vertical{flex-direction:column;gap:0}
.stepper.vertical .step>a,.stepper.vertical .step>.link{gap:14px;padding:0 0 20px}
.stepper.vertical .step:last-child>a,.stepper.vertical .step:last-child>.link{padding-bottom:0}
.stepper.vertical .text{padding-top:4px}
.stepper.vertical .step::after{left:15px;width:2px;top:38px;bottom:4px}
@media (max-width:640px){
.stepper.horizontal{flex-direction:column}
.stepper.horizontal .step>a,.stepper.horizontal .step>.link{flex-direction:row;align-items:flex-start;text-align:left;gap:14px;padding:0 0 20px}
.stepper.horizontal .step:last-child>a{padding-bottom:0}
.stepper.horizontal .text{padding-top:4px}
.stepper.horizontal .step::after{left:15px;right:auto;width:2px;height:auto;top:38px;bottom:4px}
.hero h1{font-size:1.6rem}.summary{padding:16px 18px}}
.prose{min-width:0}
.prose>:first-child{margin-top:0}
.prose h2{font-size:1.4rem;line-height:1.3;letter-spacing:-.01em;margin:2.4em 0 .7em;color:var(--heading);font-weight:650}
.prose h3{font-size:1.1rem;line-height:1.35;margin:1.9em 0 .5em;color:var(--heading);font-weight:600}
.prose h4{font-size:1rem;margin:1.6em 0 .4em;color:var(--heading)}
.prose h2,.prose h3,.prose h4{position:relative;scroll-margin-top:24px}
.anchor{position:absolute;left:-1.1em;padding-right:.3em;color:var(--faint);text-decoration:none;opacity:0;font-weight:400}
h2:hover>.anchor,h3:hover>.anchor,h4:hover>.anchor,.anchor:focus{opacity:1}
.prose p,.prose ul,.prose ol{margin:.85em 0}
.prose ul,.prose ol{padding-left:1.4em}
.prose li{margin:.35em 0}
.prose li::marker{color:var(--faint)}
.prose strong{color:var(--heading);font-weight:600}
.prose blockquote,.callout{margin:1.4em 0;padding:12px 16px;border:1px solid var(--border);border-left:3px solid var(--accent);background:var(--accent-soft);border-radius:8px;color:var(--text)}
.prose blockquote>:first-child{margin-top:0}.prose blockquote>:last-child{margin-bottom:0}
.callout.warn{border-left-color:var(--reviewing);background:var(--warn-soft);font-size:.9rem;margin:0 0 24px}
.prose hr{border:0;border-top:1px solid var(--border);margin:2.4em 0}
.table-wrap{margin:1.4em 0;overflow-x:auto;border:1px solid var(--border);border-radius:10px}
.prose table{border-collapse:collapse;width:100%;font-size:.88rem;line-height:1.55}
.prose th,.prose td{padding:10px 14px;text-align:left;vertical-align:top;border-bottom:1px solid var(--border)}
.prose tr:last-child>td{border-bottom:0}
.prose th{background:var(--surface);font-weight:600;color:var(--muted);font-size:.75rem;letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}
.prose tbody tr:hover{background:var(--surface)}
code{font-family:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,monospace;font-size:.84em;background:var(--code);border:1px solid var(--border);padding:.1em .4em;border-radius:5px;overflow-wrap:anywhere}
pre{background:var(--code);border:1px solid var(--border);padding:14px 16px;border-radius:10px;overflow-x:auto;font-size:.85rem;line-height:1.6;margin:1.3em 0}
pre code{padding:0;background:none;border:0;font-size:inherit;overflow-wrap:normal}
a{color:var(--accent);text-decoration:underline;text-decoration-color:transparent;text-underline-offset:2px;transition:text-decoration-color .15s}
a:hover{text-decoration-color:currentColor}
pre.mermaid{background:var(--surface);text-align:center;padding:20px}
.prose li:has(>input[type=checkbox]){list-style:none;margin-left:-1.3em}
input[type=checkbox]{accent-color:var(--done);margin:0 8px 0 0;vertical-align:-1px}
.badge{display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border-radius:999px;font-size:.75rem;font-weight:600;white-space:nowrap;border:1px solid currentColor;background:var(--raised)}
.badge::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
${[...STATUSES, 'other'].map(s => `.s-${s}{color:var(--${s})}`).join('')}
#phases{margin-top:56px}
#phases>h2{margin-top:0}
.phase{border:1px solid var(--border);border-radius:12px;margin:12px 0;background:var(--raised);box-shadow:var(--shadow);scroll-margin-top:24px}
.phase>summary{cursor:pointer;padding:14px 18px;display:flex;gap:14px;align-items:center;flex-wrap:wrap;list-style:none;border-radius:12px}
.phase>summary::-webkit-details-marker{display:none}
.phase>summary:hover{background:var(--surface)}
.phase>summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.phase .pnum{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:.78rem;font-weight:600;color:var(--status,var(--muted));border:1.5px solid var(--status,var(--border-strong));font-variant-numeric:tabular-nums}
.phase .pname{font-weight:600;color:var(--heading);flex:1;min-width:12rem;line-height:1.4}
.phase .pmeta{color:var(--muted);font-size:.8rem;font-variant-numeric:tabular-nums}
.phase .chev{flex:none;width:8px;height:8px;border-right:1.5px solid var(--faint);border-bottom:1.5px solid var(--faint);transform:rotate(-45deg);transition:transform .15s;margin-right:4px}
.phase[open]>summary .chev{transform:rotate(45deg)}
.phase[open]>summary{border-bottom:1px solid var(--border);border-radius:12px 12px 0 0}
.phase>.prose{padding:8px 24px 20px}
.phase>.prose h1:first-child{display:none}
.phase>.prose h2{font-size:1.15rem;margin-top:1.8em}
.phase>.prose h3{font-size:1rem}
.toc{display:none}
@media (min-width:1100px){.toc{display:block}.toc nav{position:sticky;top:32px;max-height:calc(100vh - 64px);overflow-y:auto;padding-left:16px;border-left:1px solid var(--border)}}
.toc-title{font-size:.72rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 10px}
.toc ul{list-style:none;margin:0;padding:0;font-size:.84rem;line-height:1.4}
.toc li{margin:0}
.toc a{display:block;padding:5px 0 5px 10px;margin-left:-17px;border-left:2px solid transparent;color:var(--muted);text-decoration:none}
.toc a:hover{color:var(--heading)}
.toc a.active{color:var(--accent);border-left-color:var(--accent);font-weight:500}
.toc .l3>a{padding-left:22px;font-size:.8rem}
@media print{.toc,#theme,.anchor{display:none!important}.shell{display:block;padding:0}.phase{box-shadow:none;break-inside:avoid-page}body{font-size:12pt}}
</style>
</head>
<body>
<div class="shell">
<main>
<header class="hero"><div><div class="eyebrow">${xml(kind)}</div><h1 id="title">${xml(heading)}</h1><div class="meta" id="meta"></div></div><button id="theme" type="button"></button></header>
${summary || plan.stepper ? `<section class="summary" aria-label="Progress">${summary}${plan.stepper}</section>` : ''}
<p class="callout warn" id="cdn-warning" hidden>Could not load the Markdown renderer from the CDN. Showing raw Markdown; check your connection and refresh.</p>
<article id="overview" class="prose"></article>
<section id="phases" hidden><h2 id="phases-heading">Phase details</h2><div id="phase-list"></div></section>
</main>
<aside class="toc" aria-label="On this page"><nav><p class="toc-title">On this page</p><ul id="toc"></ul></nav></aside>
</div>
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
  $('meta').textContent = 'Rendered ' + new Date(data.rendered).toLocaleString() + ' from Markdown · edit the .md files, not this page';
  const ready = typeof marked !== 'undefined' && typeof DOMPurify !== 'undefined';
  const used = new Set(['title', 'phases-heading', 'overview', 'phases', 'toc']);
  const slug = text => {
    const base = String(text).normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
    let id = base, n = 2;
    while (used.has(id) || document.getElementById(id)) id = base + '-' + n++;
    used.add(id); return id;
  };
  const md = (text, prefix) => {
    if (!ready) return '<pre>' + esc(text) + '</pre>';
    const box = document.createElement('div');
    box.innerHTML = DOMPurify.sanitize(marked.parse(text, {gfm: true}));
    box.querySelectorAll('code.language-mermaid').forEach(code => {
      const div = document.createElement('pre'); div.className = 'mermaid'; div.textContent = code.textContent;
      code.parentElement.replaceWith(div);
    });
    box.querySelectorAll('table').forEach(t => { const w = document.createElement('div'); w.className = 'table-wrap'; t.replaceWith(w); w.append(t); });
    box.querySelectorAll('h2,h3,h4').forEach(h => {
      h.id = slug((prefix ? prefix + '-' : '') + h.textContent);
      const a = document.createElement('a'); a.className = 'anchor'; a.href = '#' + h.id; a.textContent = '#'; a.setAttribute('aria-label', 'Link to this section');
      h.prepend(a);
    });
    box.querySelectorAll('a[href]').forEach(a => {
      const href = a.getAttribute('href');
      const hit = data.phases.find(p => p.file && href.split('#')[0] === p.file);
      if (hit && !hit.missing) a.setAttribute('href', '#' + anchor(hit.file));
    });
    return box.innerHTML;
  };
  if (!ready) $('cdn-warning').hidden = false;
  $('overview').innerHTML = md(data.md);
  const active = ['implementing','testing','fixing','reviewing','awaiting-review','blocked'];
  for (const p of data.phases) {
    const d = document.createElement('details'); d.className = 'phase';
    if (p.file) d.id = anchor(p.file);
    if (p.status) d.style.setProperty('--status', 'var(--' + (known.includes(p.status) ? p.status : 'other') + ')');
    d.open = active.includes(p.status);
    const meta = [p.executor, p.todos.total ? p.todos.done + '/' + p.todos.total + ' todos' : ''].filter(Boolean).join(' · ');
    d.innerHTML = '<summary><span class="chev"></span><span class="pnum">' + esc(p.number) + '</span><span class="pname">' + esc(p.name) + '</span>' +
      (meta ? '<span class="pmeta">' + esc(meta) + '</span>' : '') +
      (p.status ? '<span class="badge ' + cls(p.status) + '">' + esc(p.status) + '</span>' : '') + '</summary>' +
      '<div class="prose">' + (p.missing ? '<p class="callout warn">Phase file not found: <code>' + esc(p.file) + '</code></p>' : p.md ? md(p.md, d.id || 'phase-' + p.number) : '<p>No phase file linked.</p>') + '</div>';
    $('phase-list').append(d);
  }
  $('phases').hidden = !data.phases.length;
  const openTarget = () => {
    if (!location.hash) return;
    const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const d = t && t.closest('details'); if (d) d.open = true;
  };
  addEventListener('hashchange', openTarget); openTarget();
  addEventListener('beforeprint', () => document.querySelectorAll('details').forEach(d => { d.open = true; }));
  // Table of contents: the overview's h2/h3, then each phase; the section in view is highlighted.
  const toc = $('toc'), links = [];
  const entry = (target, text, level) => {
    const li = document.createElement('li'); li.className = 'l' + level;
    const a = document.createElement('a'); a.href = '#' + target.id; a.textContent = text;
    li.append(a); toc.append(li); links.push([target, a]);
  };
  $('overview').querySelectorAll('h2,h3').forEach(h => entry(h, h.textContent.replace(/^#/, ''), h.tagName === 'H2' ? 2 : 3));
  if (data.phases.length) {
    entry($('phases-heading'), 'Phase details', 2);
    document.querySelectorAll('.phase[id]').forEach(d => entry(d, d.querySelector('.pnum').textContent + '. ' + d.querySelector('.pname').textContent, 3));
  }
  if (!links.length) document.querySelector('.toc').hidden = true;
  const spy = () => {
    let current = links[0];
    for (const pair of links) if (pair[0].getBoundingClientRect().top < 120) current = pair;
    links.forEach(([, a]) => a.classList.toggle('active', current && a === current[1]));
  };
  addEventListener('scroll', spy, {passive: true}); spy();
  const graphs = [...document.querySelectorAll('.mermaid')].map(el => [el, el.textContent]);
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  const draw = () => {
    if (typeof mermaid === 'undefined') return;
    for (const [el, src] of graphs) { el.removeAttribute('data-processed'); el.textContent = src; }
    // Read the page tokens so diagrams match both themes.
    const css = getComputedStyle(document.documentElement), v = name => css.getPropertyValue(name).trim();
    mermaid.initialize({startOnLoad: false, securityLevel: 'strict', theme: 'base', themeVariables: {
      darkMode: isDark(), background: v('--surface'), fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif', fontSize: '14px',
      primaryColor: v('--raised'), primaryTextColor: v('--heading'), primaryBorderColor: v('--border-strong'), lineColor: v('--muted'),
      secondaryColor: v('--accent-soft'), tertiaryColor: v('--surface'), clusterBkg: v('--surface'), clusterBorder: v('--border-strong'),
      edgeLabelBackground: v('--surface'), noteBkgColor: v('--accent-soft'), noteBorderColor: v('--accent'), noteTextColor: v('--text')}});
    mermaid.run({querySelector: '.mermaid'}).catch(err => console.warn('mermaid:', err));
  };
  const sun = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1"/></svg>';
  const moon = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z"/></svg>';
  const label = () => { $('theme').innerHTML = isDark() ? sun + 'Light' : moon + 'Dark'; $('theme').setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme'); };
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

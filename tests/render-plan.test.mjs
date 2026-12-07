import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parsePhaseTable,countTodos,buildStepper,splitTitle,loadPlan,renderHtml,ensureGitignore} from '../skills/fnkit-plan/scripts/render-plan.mjs';
import {ROOT} from '../scripts/lib/source.mjs';

const SCRIPT=path.join(ROOT,'skills/fnkit-plan/scripts/render-plan.mjs');
const tmpPlan=files=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fridaynight-plan-'));
  for(const [name,text] of Object.entries(files))fs.writeFileSync(path.join(dir,name),text);
  return dir;
};
const PLAN=`# Plan: demo

## Phases

| # | Phase | Executor | Status | Commit |
|---|---|---|---|---|
| 1 | [Data model](phase-01-data.md) | codex | **done** | abc123 |
| 2 | [API "v2"](phase-02-api.md) | claude | implementing | |
| 3 | [Ghost](phase-03-missing.md) | claude | | |
`;

test('parses the autopilot phase table, ignoring extra columns and emphasis',()=>{
  const {hasStatus,rows}=parsePhaseTable(PLAN);
  assert.equal(hasStatus,true);
  assert.deepEqual(rows.map(r=>[r.number,r.name,r.file,r.status,r.executor]),[
    ['1','Data model','phase-01-data.md','done','codex'],
    ['2','API "v2"','phase-02-api.md','implementing','claude'],
    ['3','Ghost','phase-03-missing.md','pending','claude'],
  ]);
});

test('a table without a Status column yields rows but no status',()=>{
  const {hasStatus,rows}=parsePhaseTable('| Phase | Goal |\n|---|---|\n| [A](a.md) | x |\n');
  assert.equal(hasStatus,false);assert.equal(rows[0].status,null);assert.equal(rows[0].file,'a.md');
});

test('ignores tables inside fenced code and tables without a Phase column',()=>{
  const md='| Topic | Decision |\n|---|---|\n| a | b |\n\n```md\n| Phase | Status |\n|---|---|\n| [X](x.md) | done |\n```\n';
  assert.deepEqual(parsePhaseTable(md),{hasStatus:false,rows:[]});
});

test('reviewing is a known status and becomes the focal step',()=>{
  const {rows}=parsePhaseTable('| # | Phase | Status |\n|---|---|---|\n| 1 | [A](a.md) | reviewing |\n');
  assert.equal(rows[0].status,'reviewing');
  assert.match(buildStepper(rows),/<li class="step current" aria-current="step">/);
});

test('counts task-list items outside code fences',()=>{
  assert.deepEqual(countTodos('- [x] a\n- [ ] b\n  * [X] c\n```\n- [ ] fenced\n```\n- not a todo\n'),{done:2,total:3});
});

test('stepper follows table order, escapes labels, links phases and has one current step',()=>{
  const rows=parsePhaseTable(PLAN).rows.map(r=>({...r,todos:{done:0,total:0},missing:r.file==='phase-03-missing.md'}));
  const html=buildStepper(rows);
  assert.match(html,/^<ol class="stepper horizontal"/);
  const names=[...html.matchAll(/<span class="name">([^<]*)</g)].map(m=>m[1]);
  assert.deepEqual(names,['Data model','API &quot;v2&quot;','Ghost']);
  assert.equal(html.match(/class="step current"/g).length,1);
  assert.match(html,/<li class="step done"><a href="#phase-phase-01-data-md">/);
  assert.match(html,/<li class="step todo"><span class="link">/);
  assert.doesNotMatch(html,/<script|"v2"/);
  assert.equal(buildStepper([]),'');
  const many=Array.from({length:6},(_,i)=>({number:String(i+1),name:'P'+i,file:null,status:'pending',todos:{done:0,total:0}}));
  assert.match(buildStepper(many),/^<ol class="stepper vertical"/);
});

test('splitTitle turns a Plan or Brainstorm prefix into the eyebrow',()=>{
  assert.deepEqual(splitTitle('Plan: quy ước docs'),{kind:'Plan',heading:'quy ước docs'});
  assert.deepEqual(splitTitle('Brainstorm: X','brainstorm.html'),{kind:'Brainstorm',heading:'X'});
  assert.deepEqual(splitTitle('Notes','notes.html'),{kind:'Notes',heading:'Notes'});
});

test('loads phases, flags missing files and computes progress from Status',()=>{
  const dir=tmpPlan({'plan.md':PLAN,'phase-01-data.md':'- [x] one\n- [x] two\n','phase-02-api.md':'- [x] one\n- [ ] two\n'});
  const plan=loadPlan(dir);
  assert.equal(plan.title,'Plan: demo');assert.match(plan.md,/^## Phases/);
  assert.deepEqual(plan.progress,{done:1,total:3});
  assert.deepEqual(plan.phases.map(p=>[p.missing,p.todos.done,p.todos.total]),[[false,2,2],[false,1,2],[true,0,0]]);
  assert.equal(loadPlan(path.join(dir,'plan.md')).dir,dir);
});

test('embedded data cannot close the script element early',()=>{
  const dir=tmpPlan({'plan.md':'# T\n\n</script><script>alert(1)</script>\n'});
  const html=renderHtml(loadPlan(dir));
  const data=html.match(/<script type="application\/json" id="plan-data">([\s\S]*?)<\/script>/);
  assert.ok(data);assert.doesNotMatch(data[1],/</);
  assert.equal(JSON.parse(data[1]).md,'</script><script>alert(1)</script>\n');
  for(const src of html.match(/<script src="[^"]+"[^>]*>/g))assert.match(src,/integrity="sha384-[^"]+" crossorigin="anonymous"/);
});

test('per-plan .gitignore is created once and keeps existing lines',()=>{
  const dir=tmpPlan({'.gitignore':'reports/*.log'});
  assert.equal(ensureGitignore(dir),true);assert.equal(ensureGitignore(dir),false);
  assert.equal(fs.readFileSync(path.join(dir,'.gitignore'),'utf8'),'reports/*.log\nplan.html\n');
});

test('CLI writes plan.html, prints its path and fails without plan.md',()=>{
  const dir=tmpPlan({'plan.md':PLAN,'phase-01-data.md':'x','phase-02-api.md':'y'});
  const ok=spawnSync(process.execPath,[SCRIPT,dir],{encoding:'utf8'});
  assert.equal(ok.status,0,ok.stderr);
  assert.equal(ok.stdout.trim(),path.join(dir,'plan.html'));
  assert.match(ok.stderr,/phase file not found: phase-03-missing\.md/);
  assert.match(fs.readFileSync(path.join(dir,'plan.html'),'utf8'),/<title>Plan: demo<\/title>/);
  const empty=fs.mkdtempSync(path.join(os.tmpdir(),'fridaynight-plan-'));
  assert.equal(spawnSync(process.execPath,[SCRIPT,empty],{encoding:'utf8'}).status,1);
  assert.equal(spawnSync(process.execPath,[SCRIPT],{encoding:'utf8'}).status,2);
});

test('a single Markdown file renders beside itself without phases or progress',()=>{
  const dir=tmpPlan({'brainstorm.md':'# Brainstorm: X\n\n| Phase | Status |\n|---|---|\n| [A](a.md) | done |\n\n```mermaid\nflowchart LR\n a-->b\n```\n','notes.txt':'x'});
  const plan=loadPlan(path.join(dir,'brainstorm.md'));
  assert.equal(plan.output,'brainstorm.html');assert.equal(plan.title,'Brainstorm: X');
  assert.deepEqual([plan.phases,plan.progress,plan.stepper],[[],null,'']);
  const run=spawnSync(process.execPath,[SCRIPT,path.join(dir,'brainstorm.md')],{encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);assert.equal(run.stdout.trim(),path.join(dir,'brainstorm.html'));
  assert.equal(fs.readFileSync(path.join(dir,'.gitignore'),'utf8'),'brainstorm.html\n');
  const page=fs.readFileSync(path.join(dir,'brainstorm.html'),'utf8');
  assert.doesNotMatch(page,/<section class="summary"|<ol class="stepper/);assert.match(page,/<div class="eyebrow">Brainstorm<\/div><h1 id="title">X<\/h1>/);
  assert.equal(spawnSync(process.execPath,[SCRIPT,path.join(dir,'notes.txt')],{encoding:'utf8'}).status,1);
});

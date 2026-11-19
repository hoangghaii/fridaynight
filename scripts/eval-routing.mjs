#!/usr/bin/env node
// Live routing eval: does each skill load for its positive prompts and stay out of near-miss prompts?
// Wraps `claude plugin eval` (real model calls on your account) and summarizes per skill.
// Usage: node scripts/eval-routing.mjs [--plugin fridaynight] [--skill fnkit-plan,fnkit-fix] [--runs 1]
//        [--max-cost-usd 5] [--model <id>] [--concurrency 4]
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {ROOT} from './lib/source.mjs';
const args=process.argv.slice(2),opt=(name,fallback)=>{const i=args.indexOf(`--${name}`);return i>=0?args[i+1]:fallback;};
const plugin=opt('plugin','fridaynight'),dir=path.join(ROOT,'plugins',plugin);
if(!fs.existsSync(path.join(dir,'.claude-plugin/plugin.json'))){console.error(`Unknown plugin ${plugin}; run node scripts/generate.mjs`);process.exit(1);}
const skills=opt('skill','')?.split(',').filter(Boolean);
const out=path.join(dir,'evals/results',`routing-${new Date().toISOString().replace(/[:.]/g,'-')}.json`);
fs.mkdirSync(path.dirname(out),{recursive:true});
const cmd=[ 'plugin','eval',dir,'--ablation','none','--runs',opt('runs','1'),'--max-cost-usd',opt('max-cost-usd','5'),
  '--concurrency',opt('concurrency','4'),'--no-publish','--trust-plugin','--scaffold','--threshold','1',
  // Test and read-only git commands only, so "run the checks" prompts are possible; Bash runs in the eval sandbox.
  '--allow-tools','Bash(npm test*)','Bash(node --test*)','Bash(git diff*)','Bash(git status*)','Bash(git log*)',
  ...(opt('model')?['--model',opt('model')]:[]),
  // Every routing case is tagged with its skill name, so --tag selects skills.
  '--tag',...(skills.length?skills:['routing']),'--json',out];
console.error(`claude ${cmd.join(' ')}`);
const run=spawnSync('claude',cmd,{stdio:['inherit','inherit','inherit']});
if(run.error){console.error(`Cannot run claude: ${run.error.message}`);process.exit(1);}
if(!fs.existsSync(out)){console.error('No result document was written.');process.exit(run.status??1);}
const result=JSON.parse(fs.readFileSync(out,'utf8')),rows=new Map();
// Graders: fires (positive loads the skill), silent (near-miss does not), routes-to-* (near-miss loads the expected skill).
// A run cut off by the session (usage limit, auth, API error) says nothing about routing: exclude it.
const broken=r=>/^exit \d+:|API error|usage limit|rate limit|hit your/i.test(r.error||''),failed=(result.cases||[]).flatMap(c=>(c.arms?.with||[]).filter(broken));
const rate=(c,match)=>{const g=(c.arms?.with||[]).filter(r=>!broken(r)).flatMap(r=>r.graders||[]).filter(g=>match(g.name));return g.length?g.filter(x=>x.passed).length/g.length:null;};
for(const c of result.cases||[]) {
  const m=c.name.match(/^(.*)-(positive|negative)-\d+$/);if(!m)continue;
  const row=rows.get(m[1])||{fires:[],silent:[],routes:[]};
  for(const [key,match] of [['fires',n=>n==='fires'],['silent',n=>n==='silent'],['routes',n=>n.startsWith('routes-to-')]]) {const v=rate(c,match);if(v!==null)row[key].push(v);}
  rows.set(m[1],row);
}
const pct=v=>v.length?`${Math.round(100*v.reduce((a,b)=>a+b,0)/v.length)}%`:'—';
console.log('\n| Skill | Loads on positives | Stays out of near-misses | Near-miss loads expected skill |\n| --- | --- | --- | --- |');
for(const [skill,r] of [...rows].sort())console.log(`| ${skill} | ${pct(r.fires)} | ${pct(r.silent)} | ${pct(r.routes)} |`);
const all=[...rows.values()],flat=k=>all.flatMap(r=>r[k]);
console.log(`\nOverall: loads ${pct(flat('fires'))}, stays out ${pct(flat('silent'))}, routes ${pct(flat('routes'))}`
  +` · cost ~$${(result.costUsd??0).toFixed(2)}${result.partial?` · PARTIAL (${result.partialReason})`:''}\nResult: ${path.relative(ROOT,out)}`);
if(failed.length)console.log(`WARNING: ${failed.length} run(s) were cut off by the session and are excluded: ${failed[0].error}`);
process.exit(run.status??0);

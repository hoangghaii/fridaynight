import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {ROOT,LOCAL_BACKUP_DIR,walk,write} from '../scripts/lib/source.mjs';
import {excludedContent} from '../scripts/validate.mjs';
import {render} from '../scripts/lib/render.mjs';
import {spawnSync} from 'node:child_process';

test('ignored historical copies never enter active source traversal or rendered installs',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'fridaynight-backup-isolation-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  write(path.join(root,'active.txt'),'active');
  const backup=path.join(root,LOCAL_BACKUP_DIR);
  write(path.join(backup,'SKILL.md'),'historical fixture');
  assert.deepEqual(walk(root),[path.join(root,'active.txt')]);
  assert.deepEqual(walk(backup),[]);
  assert.equal(excludedContent(LOCAL_BACKUP_DIR),false);
  assert.equal(excludedContent('/'+LOCAL_BACKUP_DIR+'/README.md'),false);
  assert.equal(excludedContent(LOCAL_BACKUP_DIR+'-unexpected'),true);
  assert.equal(excludedContent('unexpected-'+LOCAL_BACKUP_DIR),true);
  assert.equal(excludedContent('prefix'+LOCAL_BACKUP_DIR),true);
  assert.equal(excludedContent(LOCAL_BACKUP_DIR+'.md'),true);
  assert.equal(excludedContent('đ'+LOCAL_BACKUP_DIR),true);
  assert.equal(excludedContent(Buffer.from('Y2xhdWRla2l0','base64').toString()),true);
  for(const rel of render().files.keys())assert.ok(!rel.split('/').includes(LOCAL_BACKUP_DIR));
});

test('optional installed statusline works from nested directories without an external usage tool',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'fridaynight-statusline-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const {files}=render(['core'],['claude'],root);
  for(const [rel,entry] of files)if(rel.startsWith('.fridaynight/templates/'))write(path.join(root,rel),entry.data);
  const nested=path.join(root,'src','nested');fs.mkdirSync(nested,{recursive:true});
  const config=JSON.parse(files.get('.fridaynight/templates/claude-statusline.json.example').data.toString());
  const result=spawnSync(config.statusLine.command,{shell:true,cwd:nested,encoding:'utf8',
    env:{...process.env,NO_COLOR:'1',FRIDAYNIGHT_CCUSAGE:'0'},
    input:JSON.stringify({workspace:{current_dir:root},model:{display_name:'Fixture Model'}}),timeout:5000});
  assert.equal(result.status,0,result.stderr);
  assert.ok(result.stdout.includes('Fixture Model'));
  assert.ok(result.stdout.includes(path.basename(root)));
  assert.ok(fs.readFileSync(path.join(ROOT,'.gitignore'),'utf8').includes('/'+LOCAL_BACKUP_DIR+'/'));
});

test('statusline adds a Codex row: newest limits, plus tokens and context of the project session',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'fridaynight-statusline-codex-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const project=path.join(root,'project'),other=path.join(root,'other'),elsewhere=path.join(root,'elsewhere');
  for(const dir of [project,other,elsewhere])fs.mkdirSync(dir);
  const day=path.join(root,'codex','sessions','2026','11','09');fs.mkdirSync(day,{recursive:true});
  const future=Math.floor(Date.now()/1000)+3600,past=Math.floor(Date.now()/1000)-60;
  fs.writeFileSync(path.join(day,'rollout-a.jsonl'),[
    {type:'session_meta',payload:{cwd:project}},
    {type:'event_msg',payload:{type:'token_count',info:{total_token_usage:{total_tokens:251380},last_token_usage:{total_tokens:47500},model_context_window:475000},
      rate_limits:{primary:{used_percent:40,resets_at:past},secondary:{used_percent:12,resets_at:future}}}}
  ].map(l=>JSON.stringify(l)).join('\n')+'\n');
  // A newer session in another project supplies the limits but not the tokens or context.
  fs.writeFileSync(path.join(day,'rollout-b.jsonl'),[
    {type:'session_meta',payload:{cwd:other}},
    {type:'event_msg',payload:{type:'token_count',info:{total_token_usage:{total_tokens:999}},
      rate_limits:{primary:{used_percent:40,resets_at:past},secondary:{used_percent:30,resets_at:future}}}}
  ].map(l=>JSON.stringify(l)).join('\n')+'\n');
  const later=new Date(Date.now()+1000);fs.utimesSync(path.join(day,'rollout-b.jsonl'),later,later);
  const run=cwd=>spawnSync(process.execPath,[path.join(ROOT,'templates/statusline/claude-statusline.cjs')],{cwd,encoding:'utf8',
    env:{...process.env,NO_COLOR:'1',CODEX_HOME:path.join(root,'codex')},
    input:JSON.stringify({workspace:{current_dir:cwd},model:{display_name:'Fixture'}}),timeout:5000});
  const inside=run(project);
  assert.equal(inside.status,0,inside.stderr);
  assert.ok(inside.stdout.includes('\nCodex 5h 100% left · weekly 70% left · 251K used · Context 10% used\n'),inside.stdout);
  const outside=run(elsewhere);
  assert.ok(outside.stdout.endsWith('\nCodex 5h 100% left · weekly 70% left\n'),outside.stdout);
});

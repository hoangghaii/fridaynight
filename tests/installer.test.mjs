import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parse as toml} from 'smol-toml';
import {install,status} from '../scripts/lib/install.mjs';
import {readJSON,write} from '../scripts/lib/source.mjs';
const temp=t=>{const p=fs.mkdtempSync(path.join(os.tmpdir(),'fridaynight project '));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));return p;};
test('new project, spaces, no Git, both host discovery trees and idempotency',t=>{
  const p=temp(t);assert.equal(install(p,['core'],['codex','claude']).ok,true);
  assert.ok(fs.existsSync(path.join(p,'.agents/skills/fnkit-plan/SKILL.md')));
  assert.ok(fs.existsSync(path.join(p,'.claude/skills/fnkit-plan/SKILL.md')));
  assert.equal(toml(fs.readFileSync(path.join(p,'.codex/agents/planner.toml'),'utf8')).model,'gpt-6.1-sol');
  assert.deepEqual(install(p,['core'],['codex','claude']).actions,[]);
  assert.equal(status(p).changed.length,0);
});
test('preflight collision is atomic and dry-run does not write',t=>{
  const p=temp(t);write(path.join(p,'.agents/skills/fnkit-plan/SKILL.md'),'custom');
  const result=install(p,['core'],['codex','claude']);assert.equal(result.ok,false);
  assert.equal(fs.existsSync(path.join(p,'CLAUDE.md')),false);
  const clean=path.join(p,'dry run');assert.equal(install(clean,['core'],['codex'],{dryRun:true}).ok,true);
  assert.equal(fs.existsSync(clean),false);
});
test('merge user instructions, JSON hooks and TOML config; uninstall restores them',t=>{
  const p=temp(t),instructions='# My project\n',config='model = "custom"\n\n[mcp_servers.my_server]\nurl = "https://example.org/mcp"\n';
  const settings={permissions:{deny:['Read(.env)']},hooks:{PreToolUse:[{matcher:'Bash',hooks:[{type:'command',command:'echo custom'}]}]}};
  write(path.join(p,'AGENTS.md'),instructions);write(path.join(p,'.codex/config.toml'),config);
  write(path.join(p,'.claude/settings.json'),JSON.stringify(settings));write(path.join(p,'.mcp.json'),JSON.stringify({mcpServers:{mine:{url:'https://example.org/mcp'}}}));
  assert.equal(install(p,['core'],['codex','claude']).ok,true);
  assert.equal(readJSON(path.join(p,'.claude/settings.json')).hooks.PreToolUse.length,2);
  const userFile=path.join(p,'user.txt');write(userFile,'keep');
  assert.equal(install(p,[],[],{uninstall:true}).ok,true);
  assert.equal(fs.readFileSync(path.join(p,'AGENTS.md'),'utf8'),instructions);
  assert.equal(fs.readFileSync(path.join(p,'.codex/config.toml'),'utf8'),config);
  assert.deepEqual(readJSON(path.join(p,'.claude/settings.json')),settings);
  assert.equal(fs.readFileSync(userFile,'utf8'),'keep');
});
test('pack and host changes remove only unchanged managed files',t=>{
  const p=temp(t);install(p,['core','web','backend-data'],['codex','claude']);
  const result=install(p,['core'],['codex']);assert.equal(result.ok,true);
  assert.equal(fs.existsSync(path.join(p,'.agents/skills/fn-webapp-testing/SKILL.md')),false);
  assert.equal(fs.existsSync(path.join(p,'.claude/skills/fnkit-plan/SKILL.md')),false);
  assert.equal(fs.existsSync(path.join(p,'.agents/skills/fnkit-plan/SKILL.md')),true);
  // Directories emptied by removed packs/hosts do not linger.
  assert.equal(fs.existsSync(path.join(p,'.agents/skills/fn-webapp-testing')),false);
  assert.equal(fs.existsSync(path.join(p,'.claude/skills')),false);
});
test('edited file and edited managed config survive update and uninstall',t=>{
  const p=temp(t);install(p,['core'],['codex','claude']);
  const f=path.join(p,'.agents/skills/fnkit-plan/SKILL.md');fs.appendFileSync(f,'\nUser edit\n');
  const settings=readJSON(path.join(p,'.claude/settings.json'));settings.hooks.PreToolUse[0].hooks[0].command='echo user';write(path.join(p,'.claude/settings.json'),JSON.stringify(settings));
  const before=fs.readFileSync(f);assert.equal(install(p,['core'],['codex','claude']).ok,false);
  const result=install(p,[],[],{uninstall:true});assert.equal(result.ok,false);assert.equal(result.conflicts.length,2);
  assert.deepEqual(fs.readFileSync(f),before);assert.equal(readJSON(path.join(p,'.claude/settings.json')).hooks.PreToolUse[0].hooks[0].command,'echo user');
  assert.ok(fs.existsSync(path.join(p,'.fridaynight/manifest.json')));
});
test('unknown packs and target symlinks are rejected without writing',t=>{
  const p=temp(t);assert.throws(()=>install(p,['unknown'],['codex']),/Unknown pack/);
  if(process.platform==='win32')return;
  const outside=temp(t);fs.symlinkSync(outside,path.join(p,'.agents'),'dir');
  assert.throws(()=>install(p,['core'],['codex']),/Symlink/);
  assert.deepEqual(fs.readdirSync(outside),[]);
});
test('user-added config remains after install and uninstall',t=>{
  const p=temp(t);install(p,['core'],['claude']);
  const settings=readJSON(path.join(p,'.claude/settings.json'));settings.theme='dark';settings.hooks.PreToolUse.push({matcher:'Read',hooks:[{type:'command',command:'echo user'}]});write(path.join(p,'.claude/settings.json'),JSON.stringify(settings));
  assert.equal(install(p,['core'],['claude']).ok,true);
  assert.equal(install(p,[],[],{uninstall:true}).ok,true);
  assert.deepEqual(readJSON(path.join(p,'.claude/settings.json')),{theme:'dark',hooks:{PreToolUse:[{matcher:'Read',hooks:[{type:'command',command:'echo user'}]}]}});
});
test('dangling symlinks cannot redirect installed files outside the target',t=>{
  if(process.platform==='win32')return;
  const p=temp(t),outside=path.join(temp(t),'missing.md'),destination=path.join(p,'.agents/skills/fnkit-plan/SKILL.md');
  fs.mkdirSync(path.dirname(destination),{recursive:true});fs.symlinkSync(outside,destination);
  assert.throws(()=>install(p,['core'],['codex']),/Symlink/);
  assert.equal(fs.existsSync(outside),false);
});
test('empty user config containers and instructions without newline survive uninstall',t=>{
  const p=temp(t),config={hooks:{PreToolUse:[]}};
  write(path.join(p,'.claude/settings.json'),JSON.stringify(config));write(path.join(p,'AGENTS.md'),'user instructions');
  assert.equal(install(p,['core'],['codex','claude']).ok,true);
  assert.equal(install(p,[],[],{uninstall:true}).ok,true);
  assert.deepEqual(readJSON(path.join(p,'.claude/settings.json')),config);
  assert.equal(fs.readFileSync(path.join(p,'AGENTS.md'),'utf8'),'user instructions');
});
test('a manifest write failure rolls back installed content and preserves ownership',t=>{
  const p=temp(t);install(p,['core'],['codex']);
  const mp=path.join(p,'.fridaynight/manifest.json'),before=fs.readFileSync(mp),rename=fs.renameSync;
  fs.renameSync=(from,to)=>{if(to===mp)throw new Error('simulated manifest failure');return rename(from,to);};
  try {assert.throws(()=>install(p,['core','web'],['codex']),/simulated manifest failure/);}
  finally {fs.renameSync=rename;}
  assert.deepEqual(fs.readFileSync(mp),before);
  assert.equal(fs.existsSync(path.join(p,'.agents/skills/fn-webapp-testing/SKILL.md')),false);
  assert.equal(status(p).changed.length,0);
});
test('reinstall respects deletion of unowned empty config containers',t=>{
  const p=temp(t);write(path.join(p,'.claude/settings.json'),JSON.stringify({custom:{}}));install(p,['core'],['claude']);
  const config=readJSON(path.join(p,'.claude/settings.json'));delete config.custom;write(path.join(p,'.claude/settings.json'),JSON.stringify(config));
  assert.equal(install(p,['core'],['claude']).ok,true);
  assert.equal(Object.hasOwn(readJSON(path.join(p,'.claude/settings.json')),'custom'),false);
});
test('empty JSON config is rejected before any installation writes',t=>{
  const p=temp(t),config=path.join(p,'.claude/settings.json');
  write(config,'');
  const result=install(p,['core'],['codex','claude']);
  assert.equal(result.ok,false);
  assert.ok(result.conflicts.some(c=>c.file==='.claude/settings.json'));
  assert.equal(fs.readFileSync(config,'utf8'),'');
  assert.equal(fs.existsSync(path.join(p,'AGENTS.md')),false);
  assert.equal(fs.existsSync(path.join(p,'.fridaynight/manifest.json')),false);
});
test('partial uninstall keeps selected hosts and packs for recovery',t=>{
  const p=temp(t);install(p,['core','web'],['codex','claude']);
  const file=path.join(p,'.agents/skills/fnkit-plan/SKILL.md'),original=fs.readFileSync(file);
  fs.appendFileSync(file,'\nUser change\n');
  assert.equal(install(p,[],[],{uninstall:true}).ok,false);
  const manifest=readJSON(path.join(p,'.fridaynight/manifest.json'));
  assert.deepEqual(manifest.packs,['core','web']);assert.deepEqual(manifest.agents,['codex','claude']);
  assert.equal(fs.existsSync(path.join(p,'.claude/skills/fn-webapp-testing/SKILL.md')),false);
  write(file,original);
  assert.equal(install(p,manifest.packs,manifest.agents).ok,true);
  assert.ok(fs.existsSync(path.join(p,'.claude/skills/fn-webapp-testing/SKILL.md')));
  assert.equal(status(p).changed.length,0);
});
test('empty host selection cannot silently discard an installation',t=>{
  const p=temp(t);install(p,['core'],['codex']);
  const before=fs.readFileSync(path.join(p,'.fridaynight/manifest.json'));
  assert.throws(()=>install(p,['core'],[]),/at least one target agent/);
  assert.deepEqual(fs.readFileSync(path.join(p,'.fridaynight/manifest.json')),before);
});
test('project edits around the instruction block never conflict and doctor ignores them',t=>{
  const p=temp(t);install(p,['core'],['codex','claude']);
  const file=path.join(p,'CLAUDE.md');
  write(file,'# Project rules\nUse pnpm.\n\n'+fs.readFileSync(file,'utf8')+'\n## Local notes\nDeploy via staging.\n');
  const result=install(p,['core'],['codex','claude']);
  assert.equal(result.ok,true);assert.deepEqual(result.warnings,[]);
  assert.match(fs.readFileSync(file,'utf8'),/Use pnpm\.[\s\S]*fridaynight:begin[\s\S]*Deploy via staging\./);
  assert.equal(status(p).changed.length,0);
  assert.equal(install(p,[],[],{uninstall:true}).ok,true);
  const left=fs.readFileSync(file,'utf8');
  assert.doesNotMatch(left,/fridaynight:begin/);assert.match(left,/Use pnpm\./);assert.match(left,/Deploy via staging\./);
});
test('a customized instruction block is kept and the latest block is offered as pending',t=>{
  const p=temp(t);install(p,['core'],['codex','claude']);
  const file=path.join(p,'AGENTS.md'),edited=fs.readFileSync(file,'utf8').replace('# FridayNight','# FridayNight\n\nThis project uses Go; skip Node checks.');
  write(file,edited.replace(/\n/g,'\r\n'));
  const result=install(p,['core'],['codex','claude']);
  assert.equal(result.ok,true);assert.equal(result.conflicts.length,0);
  assert.ok(result.warnings.some(w=>w.startsWith('AGENTS.md: FridayNight block was customized')));
  assert.equal(fs.readFileSync(file,'utf8'),edited.replace(/\n/g,'\r\n'));
  assert.match(fs.readFileSync(path.join(p,'.fridaynight/pending/AGENTS.md'),'utf8'),/fridaynight:begin/);
  assert.deepEqual(status(p).changed,['AGENTS.md']);
  // Restoring the block clears the pending copy.
  write(file,'');assert.equal(install(p,['core'],['codex','claude']).ok,true);
  assert.equal(fs.existsSync(path.join(p,'.fridaynight/pending/AGENTS.md')),false);
  assert.equal(status(p).changed.length,0);
});
test('whitespace and line-ending changes inside the block are not customizations',t=>{
  const p=temp(t);install(p,['core'],['claude']);
  const file=path.join(p,'CLAUDE.md');write(file,fs.readFileSync(file,'utf8').replace(/\n/g,'  \r\n'));
  const result=install(p,['core'],['claude']);
  assert.equal(result.ok,true);assert.deepEqual(result.warnings,[]);
  assert.equal(status(p).changed.length,0);
});
test('a removed block is re-added and malformed markers still conflict',t=>{
  const p=temp(t);install(p,['core'],['claude']);
  const file=path.join(p,'CLAUDE.md');write(file,'# Mine\n');
  const result=install(p,['core'],['claude']);
  assert.equal(result.ok,true);assert.ok(result.warnings.some(w=>/re-added/.test(w)));
  assert.match(fs.readFileSync(file,'utf8'),/^# Mine\n<!-- fridaynight:begin -->/);
  write(file,'# Mine\n<!-- fridaynight:begin -->\nhalf\n');
  const broken=install(p,['core'],['claude']);
  assert.equal(broken.ok,false);assert.ok(broken.conflicts.some(c=>c.file==='CLAUDE.md'&&/Malformed/.test(c.reason)));
});
test('customized TOML block is preserved instead of conflicting',t=>{
  const p=temp(t);install(p,['core'],['codex']);
  const file=path.join(p,'.codex/config.toml');
  const edited=fs.readFileSync(file,'utf8').replace('# fridaynight:end','model_reasoning_effort = "high"\n# fridaynight:end');
  write(file,edited);
  const result=install(p,['core'],['codex']);
  assert.equal(result.ok,true);assert.equal(fs.readFileSync(file,'utf8'),edited);
  assert.ok(result.warnings.some(w=>w.startsWith('.codex/config.toml')));
});
test('.gitignore gets a managed block for the kit and plans; uninstall restores it',t=>{
  const p=temp(t);
  assert.equal(install(p,['core'],['codex','claude']).ok,true);
  const created=fs.readFileSync(path.join(p,'.gitignore'),'utf8');
  for(const line of ['/plans/','/.fridaynight/','/.claude/skills/fnkit-plan/','/.agents/skills/fnkit-plan/','/.claude/agents/planner.md','/.codex/agents/planner.toml'])assert.ok(created.split('\n').includes(line),line);
  for(const shared of ['CLAUDE.md','AGENTS.md','.claude/settings.json','.mcp.json','.codex/hooks.json','.codex/config.toml','.claude/skills/','.claude/']) assert.ok(!created.split('\n').includes('/'+shared),shared);
  assert.equal(status(p).changed.length,0);
  assert.equal(install(p,[],[],{uninstall:true}).ok,true);
  assert.equal(fs.existsSync(path.join(p,'.gitignore')),false);
  const own='node_modules\n.env';write(path.join(p,'.gitignore'),own);
  install(p,['core'],['claude']);
  const merged=fs.readFileSync(path.join(p,'.gitignore'),'utf8');
  assert.ok(merged.startsWith('node_modules\n.env\n# fridaynight:begin\n'));
  install(p,[],[],{uninstall:true});
  assert.equal(fs.readFileSync(path.join(p,'.gitignore'),'utf8'),own);
});
test('Git ignores the installed kit and warns about kit files it already tracks',t=>{
  const p=temp(t),git=(...a)=>spawnSync('git',['-c','user.email=t@example.org','-c','user.name=t',...a],{cwd:p,encoding:'utf8'});
  if(git('init','-q').status!==0)return t.skip('git unavailable');
  write(path.join(p,'.claude/agents/planner.md'),'committed earlier');git('add','.');git('commit','-qm','init');
  fs.rmSync(path.join(p,'.claude'),{recursive:true});git('rm','-rq','--cached','.claude');git('commit','-qm','untrack');
  assert.equal(install(p,['core'],['codex','claude']).ok,true);
  const left=git('status','--porcelain','--untracked-files=all').stdout.split('\n').filter(Boolean).map(l=>l.slice(3)).sort();
  assert.deepEqual(left,['.claude/settings.json','.codex/config.toml','.codex/hooks.json','.gitignore','.mcp.json','AGENTS.md','CLAUDE.md']);
  write(path.join(p,'plans/x/plan.md'),'# x');git('add','-f','plans/x/plan.md');git('commit','-qm','tracked plan');
  const warning=install(p,['core'],['codex','claude']).warnings.find(w=>w.startsWith('.gitignore:'));
  assert.match(warning,/1 FridayNight or plan files are already tracked/);assert.match(warning,/git rm -r --cached -- plans$/);
});
test('a customized .gitignore block is kept and the latest block goes to pending',t=>{
  const p=temp(t);install(p,['core'],['claude']);
  const file=path.join(p,'.gitignore'),edited=fs.readFileSync(file,'utf8').replace('/plans/\n','');
  write(file,edited);
  const result=install(p,['core','web'],['claude']);
  assert.equal(result.ok,true);assert.equal(fs.readFileSync(file,'utf8'),edited);
  assert.ok(result.warnings.some(w=>w.startsWith('.gitignore: FridayNight block was customized')));
  assert.match(fs.readFileSync(path.join(p,'.fridaynight/pending/.gitignore'),'utf8'),/^\/plans\/$/m);
});
test('Claude settings drop the attribution trailer but keep a user choice',t=>{
  const p=temp(t),config=path.join(p,'.claude/settings.json');
  assert.equal(install(p,['core'],['claude']).ok,true);
  assert.deepEqual(readJSON(config).attribution,{commit:'',pr:''});
  assert.equal(install(p,[],[],{uninstall:true}).ok,true);
  assert.equal(fs.existsSync(config),false);
  const mine=path.join(p,'mine');write(path.join(mine,'.claude/settings.json'),JSON.stringify({attribution:{commit:'Co-Authored-By: Me'}}));
  assert.equal(install(mine,['core'],['claude']).ok,true);
  assert.deepEqual(readJSON(path.join(mine,'.claude/settings.json')).attribution,{commit:'Co-Authored-By: Me',pr:''});
  assert.deepEqual(install(mine,['core'],['claude']).actions,[]);
  assert.equal(install(mine,[],[],{uninstall:true}).ok,true);
  assert.deepEqual(readJSON(path.join(mine,'.claude/settings.json')),{attribution:{commit:'Co-Authored-By: Me'}});
});

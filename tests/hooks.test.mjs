import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {ROOT,write} from '../scripts/lib/source.mjs';
import {install} from '../scripts/lib/install.mjs';
const adapter=path.join(ROOT,'hooks/adapter.cjs');
function run(mode,payload,host='codex') {return spawnSync(process.execPath,[adapter,host,mode],{input:typeof payload==='string'?payload:JSON.stringify(payload),encoding:'utf8'});}
test('search advises explicit dependency search and permits build/debug commands',()=>{
  for(const host of ['codex','claude']) {
    assert.match(run('search',{tool_input:{command:'rg token node_modules/pkg'}},host).stdout,/additionalContext/);
    for(const command of ['npm run build','node dist/debug.js','npm test','rg notification src','git diff','rg x src']) {
      const result=run('search',{tool_input:{command}},host);assert.equal(result.status,0);assert.equal(result.stdout,'');
    }
    assert.equal(run('search','{invalid',host).status,0);assert.equal(run('search',{},host).stdout,'');
  }
});
test('modularization resolves relative paths and Codex patch payloads',t=>{
  const p=fs.mkdtempSync(path.join(os.tmpdir(),'agentkit-hook '));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));
  write(path.join(p,'large.js'),'const x=1;\n'.repeat(205));
  for(const input of [{file_path:'large.js'},{command:'*** Begin Patch\n*** Update File: large.js\n@@\n*** End Patch'}]) {
    const result=run('modularization',{cwd:p,tool_input:input});assert.equal(result.status,0);assert.match(result.stdout,/205|206/);
  }
  assert.equal(run('modularization',{cwd:p,tool_input:{file_path:'missing'}}).stdout,'');
});
test('installed hook launcher works from a nested directory with spaces',t=>{
  const p=fs.mkdtempSync(path.join(os.tmpdir(),'agentkit hook project '));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));
  install(p,['core'],['codex','claude']);const cwd=path.join(p,'src','nested');fs.mkdirSync(cwd,{recursive:true});
  for(const rel of ['.codex/hooks.json','.claude/settings.json']) {
    const config=JSON.parse(fs.readFileSync(path.join(p,rel),'utf8'));
    const result=spawnSync(config.hooks.PreToolUse[0].hooks[0].command,{cwd,input:JSON.stringify({tool_input:{command:'find node_modules -name test'}}),shell:true,encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/additionalContext/);
  }
});
test('guard blocks destructive commands and secret access but allows normal work',t=>{
  for(const host of ['codex','claude']) {
    for(const command of ['rm -rf /','rm -rf ~','rm -fr .','sudo rm -rf $HOME','git push --force origin main','git push -f','git reset --hard HEAD~1','git clean -fdx','cat .env','tail -n 5 config/.env.local']) {
      const result=run('pre',{tool_input:{command}},host);
      assert.equal(result.status,2,`${host}: ${command}`);assert.match(result.stderr,/AgentKit guard/);
    }
    for(const command of ['rm -rf ./dist','rm -rf node_modules','git push --force-with-lease origin feature','git push origin main','git reset --soft HEAD~1','cat .env.example','npm test','cp .env.example .env']) {
      const result=run('pre',{tool_input:{command}},host);
      assert.equal(result.status,0,`${host}: ${command} ${result.stderr}`);
    }
  }
  assert.equal(run('pre',{tool_name:'Read',tool_input:{file_path:'/p/.env.production'}},'claude').status,2);
  assert.equal(run('pre',{tool_name:'Read',tool_input:{file_path:'/p/.env.example'}},'claude').status,0);
  assert.equal(run('pre',{tool_name:'apply_patch',tool_input:{command:'*** Begin Patch\n*** Update File: .env\n*** End Patch'}}).status,2);
});
test('guard rules can be allowed through the installed config',t=>{
  const p=fs.mkdtempSync(path.join(os.tmpdir(),'agentkit guard '));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));
  install(p,['core'],['claude']);
  const installed=path.join(p,'.agentkit/hooks/adapter.cjs');
  const call=command=>spawnSync(process.execPath,[installed,'claude','pre'],{input:JSON.stringify({tool_input:{command}}),encoding:'utf8'});
  assert.equal(call('git reset --hard').status,2);
  write(path.join(p,'.agentkit/config.json'),JSON.stringify({guard:{allow:['reset-hard']}}));
  assert.equal(call('git reset --hard').status,0);assert.equal(call('cat .env').status,2);
  write(path.join(p,'.agentkit/config.json'),JSON.stringify({guard:false}));
  assert.equal(call('cat .env').status,0);
});
test('large-file advice targets source files once per session',t=>{
  const p=fs.mkdtempSync(path.join(os.tmpdir(),'agentkit-hook '));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));
  write(path.join(p,'big.md'),'line\n'.repeat(400));write(path.join(p,'big.ts'),'x;\n'.repeat(400));
  assert.equal(run('post',{cwd:p,tool_input:{file_path:'big.md'}}).stdout,'');
  const session=`test-${process.pid}-${Date.now()}`;t.after(()=>fs.rmSync(path.join(os.tmpdir(),`agentkit-hook-${session}.json`),{force:true}));
  assert.match(run('post',{cwd:p,session_id:session,tool_input:{file_path:'big.ts'}}).stdout,/big\.ts has 401 lines/);
  assert.equal(run('post',{cwd:p,session_id:session,tool_input:{file_path:'big.ts'}}).stdout,'');
});
test('session start surfaces the newest plan with open todos',t=>{
  const p=fs.mkdtempSync(path.join(os.tmpdir(),'agentkit session '));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));
  install(p,['core'],['claude']);
  const installed=path.join(p,'.agentkit/hooks/adapter.cjs');
  const call=()=>spawnSync(process.execPath,[installed,'claude','session'],{input:'{}',encoding:'utf8'});
  assert.equal(call().stdout,'');
  write(path.join(p,'plans/20261101-0900-old/plan.md'),'# Old\n- [ ] stale\n');
  write(path.join(p,'plans/20261105-1000-auth/plan.md'),'# Auth\n');
  write(path.join(p,'plans/20261105-1000-auth/phase-01-model.md'),'- [x] done\n');
  write(path.join(p,'plans/20261105-1000-auth/phase-02-api.md'),'- [ ] route\n- [ ] tests\n');
  const out=JSON.parse(call().stdout).hookSpecificOutput;
  assert.equal(out.hookEventName,'SessionStart');
  assert.match(out.additionalContext,/plans\/20261105-1000-auth\/plan\.md.*phase-02-api\.md \(2 open todos\)/);
  write(path.join(p,'plans/20261105-1000-auth/phase-02-api.md'),'- [x] route\n');
  assert.match(JSON.parse(call().stdout).hookSpecificOutput.additionalContext,/20261101-0900-old/);
});

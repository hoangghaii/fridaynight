import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parse as yaml} from 'yaml';
import {ROOT,readJSON,write} from '../scripts/lib/source.mjs';
import {renderPlugins,pluginName} from '../scripts/lib/plugin.mjs';
const files=renderPlugins();
const text=rel=>files.get(rel).data?.toString?.()??files.get(rel).toString();
test('marketplace lists one valid plugin per pack and non-core plugins depend on core',()=>{
  const packs=Object.keys(readJSON(path.join(ROOT,'kit/packs.json')));
  const market=JSON.parse(text('.claude-plugin/marketplace.json'));
  assert.deepEqual(market.plugins.map(p=>p.name),packs.map(pluginName));
  for(const entry of market.plugins) {
    const manifest=JSON.parse(text(`${entry.source.slice(2)}/.claude-plugin/plugin.json`));
    assert.equal(manifest.name,entry.name);
    assert.deepEqual(manifest.dependencies,entry.name==='agentkit'?undefined:['agentkit']);
    for(const name of Object.keys(manifest.commands||{}))assert.match(name,/^[a-z0-9-]+$/);
  }
});
test('every pack skill and role is in its plugin, with read-only tools preserved',()=>{
  const packs=readJSON(path.join(ROOT,'kit/packs.json'));
  for(const [pack,skills] of Object.entries(packs))for(const s of skills)assert.ok(files.has(`plugins/${pluginName(pack)}/skills/${s}/SKILL.md`),s);
  for(const role of readJSON(path.join(ROOT,'kit/agents.json'))) {
    const md=text(`plugins/${pluginName(role.pack)}/agents/${role.name}.md`);
    const meta=yaml(md.match(/^---\n([\s\S]*?)\n---\n/)[1]);
    if(role.readOnly)assert.ok(!/\b(Write|Edit)\b/.test(meta.tools),role.name);
  }
  assert.ok(files.has('plugins/agentkit-ai-media/skills/common/api_key_helper.py'));
  assert.ok(files.has('plugins/agentkit-documents/skills/common/render_office.py'));
  assert.equal(files.has('plugins/agentkit-web/skills/common/api_key_helper.py'),false);
  assert.ok(files.has('plugins/agentkit-motion/skills/fn-remotion-video/scripts/probe-mp4.sh'));
  assert.ok(files.has('plugins/agentkit-motion/skills/fn-manim/scripts/contact-sheet.sh'));
});
test('core plugin hooks use the plugin root and instructions are rewritten for plugin names',()=>{
  const hooks=JSON.parse(text('plugins/agentkit/hooks/hooks.json')).hooks;
  for(const event of ['SessionStart','PreToolUse','PostToolUse'])assert.match(hooks[event][0].hooks[0].command,/^node "\$\{CLAUDE_PLUGIN_ROOT\}\/hooks\/adapter\.cjs" claude (session|pre|post)$/);
  const instructions=text('plugins/agentkit/instructions.md');
  assert.match(instructions,/\/agentkit:fnkit-plan/);assert.match(instructions,/\{\{PLUGIN_ROOT\}\}\/workflows\//);
  assert.doesNotMatch(instructions,/\.agentkit\/workflows/);
});
test('plugin skills point at shipped plugin files, not CLI install paths',()=>{
  for(const [rel,data] of files)if(rel.startsWith('plugins/')&&rel.endsWith('.md'))assert.doesNotMatch(data.toString(),/`\.agentkit\/(templates|workflows)\//,rel);
  const prismantis=text('plugins/agentkit/skills/fnkit-prismantis/SKILL.md');
  assert.match(prismantis,/"\$\{CLAUDE_PLUGIN_ROOT\}\/hooks\/adapter\.cjs" claude flag prismantis/);
  assert.doesNotMatch(prismantis,/\.agentkit\/hooks/);
  assert.ok(files.has('plugins/agentkit/hooks/adapter.cjs'));
  const mcp=text('plugins/agentkit/skills/fnkit-mcp/SKILL.md');
  assert.match(mcp,/`\$\{CLAUDE_PLUGIN_ROOT\}\/templates\/`/);
  assert.ok(files.has('plugins/agentkit/templates/claude-mcp.json.example'));
  // The CLI install keeps the project-relative path, where render() places the templates.
  assert.match(fs.readFileSync(path.join(ROOT,'skills/fnkit-mcp/SKILL.md'),'utf8'),/`\.agentkit\/templates\/`/);
});
test('core plugin ships shared Git templates with their directory preserved',()=>{
  for(const name of ['pull_request_template.md','gitmessage']) {
    assert.equal(text(`plugins/agentkit/templates/git/${name}`),fs.readFileSync(path.join(ROOT,'templates/git',name),'utf8'));
    assert.equal(files.has(`plugins/agentkit/templates/${name}`),false);
  }
});
test('routing evals cover every skill with positive and near-miss negative cases',()=>{
  const trigger=readJSON(path.join(ROOT,'kit/trigger-cases.json'));
  const packs=readJSON(path.join(ROOT,'kit/packs.json'));
  for(const [pack,skills] of Object.entries(packs))for(const s of skills) {
    const base=`plugins/${pluginName(pack)}/evals/${s}`;
    trigger[s].positive.forEach((p,i)=>{
      const prompt=text(`${base}/positive-${i+1}/prompt.md`);assert.ok(prompt.endsWith(p+'\n'));
      assert.equal(yaml(text(`${base}/positive-${i+1}/case.yaml`)).name,`${s}-positive-${i+1}`);
      assert.ok(files.has(`${base}/positive-${i+1}/fixture.sh`));
      assert.match(text(`${base}/positive-${i+1}/graders/fires.md`),new RegExp(`\\?${s}"'`));
    });
    trigger[s].negative.forEach((n,i)=>{
      const silent=yaml(text(`${base}/negative-${i+1}/graders/silent.md`).match(/^---\n([\s\S]*?)\n---\n/)[1]);
      assert.equal(silent.max,0);assert.equal(silent.arm,'both');
      assert.ok(new RegExp(silent.input_match).test(`{"skill":"${pluginName(pack)}:${s}"}`));
      assert.ok(!new RegExp(silent.input_match).test(`{"skill":"${pluginName(pack)}:${s}-extra"}`));
      if(n.expect&&skills.includes(n.expect))assert.ok(files.has(`${base}/negative-${i+1}/graders/routes-to-${n.expect}.md`));
    });
  }
});
test('plugin hook injects instructions and reads project config only in plugin mode',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'agentkit plugin '));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const plugin=path.join(root,'cache','agentkit'),project=path.join(root,'project');
  for(const [rel,data] of files)if(rel.startsWith('plugins/agentkit/hooks/')||rel==='plugins/agentkit/instructions.md')write(path.join(plugin,rel.slice('plugins/agentkit/'.length)),data);
  fs.mkdirSync(project,{recursive:true});
  const run=(mode,input,env={})=>spawnSync(process.execPath,[path.join(plugin,'hooks/adapter.cjs'),'claude',mode],{input:JSON.stringify(input),encoding:'utf8',cwd:project,env:{...process.env,CLAUDE_PLUGIN_ROOT:plugin,CLAUDE_PROJECT_DIR:project,...env}});
  const context=JSON.parse(run('session',{}).stdout).hookSpecificOutput.additionalContext;
  assert.match(context,/# AgentKit Engineer/);assert.ok(context.includes(plugin.split(path.sep).join('/')+'/workflows/'));
  write(path.join(project,'plans/20261105-1000-x/plan.md'),'- [ ] todo\n');
  // A finished plan archived by autopilot is never reported as the active plan.
  write(path.join(project,'plans/archived/20261106-1000-done/plan.md'),'- [ ] todo\n');
  write(path.join(project,'plans/archived/20261106-1000-done/phase-01-x.md'),'- [ ] todo\n');
  assert.match(JSON.parse(run('session',{}).stdout).hookSpecificOutput.additionalContext,/AgentKit Engineer[\s\S]*Active AgentKit plan: plans\/20261105-1000-x\/plan\.md/);
  write(path.join(project,'.agentkit/manifest.json'),'{}');
  assert.doesNotMatch(JSON.parse(run('session',{}).stdout).hookSpecificOutput.additionalContext,/# AgentKit Engineer/);
  assert.equal(run('pre',{tool_input:{command:'git reset --hard'}}).status,2);
  write(path.join(project,'.agentkit/config.json'),JSON.stringify({guard:{allow:['reset-hard']}}));
  assert.equal(run('pre',{tool_input:{command:'git reset --hard'}}).status,0);
  // Without the matching plugin root the copy behaves as an installed adapter and injects nothing.
  assert.equal(run('session',{},{CLAUDE_PLUGIN_ROOT:''}).stdout,'');
});

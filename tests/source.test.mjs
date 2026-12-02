import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parse as toml} from 'smol-toml';
import {parse as yaml} from 'yaml';
import {validate} from '../scripts/validate.mjs';
import {ROOT,readJSON} from '../scripts/lib/source.mjs';
import {render} from '../scripts/lib/render.mjs';
test('all canonical metadata, cleanup policy and local links validate',()=>{
  const result=validate();assert.equal(result.ok,true,JSON.stringify(result.errors));assert.equal(result.commands,52);assert.equal(result.skills,61);
});
test('every selected skill and all roles render into both native formats',()=>{
  const {files}=render(Object.keys(readJSON(path.join(ROOT,'kit/packs.json'))));
  for(const [rel,entry] of files) {
    const text=entry.data.toString();
    if(rel.endsWith('.json'))JSON.parse(text);
    if(rel.endsWith('.toml'))toml(text);
    if(rel.endsWith('SKILL.md')) {
      const match=text.match(/^---\n([\s\S]*?)\n---\n/);assert.ok(match,rel);assert.ok(yaml(match[1]).description);
    }
  }
  for(const role of readJSON(path.join(ROOT,'kit/agents.json'))) {
    const codex=toml(files.get(`.codex/agents/${role.name}.toml`).data.toString());assert.equal(codex.model,role.models?.codex);assert.equal(codex.model_reasoning_effort,role.effort?.codex);
    const claude=files.get(`.claude/agents/${role.name}.md`).data.toString();
    if(role.models?.claude)assert.match(claude,new RegExp(`^model: ${role.models.claude}$`,'m'));else assert.doesNotMatch(claude,/^model:/m);
    if(role.readOnly) {
      const metadata=yaml(claude.match(/^---\n([\s\S]*?)\n---\n/)[1]);
      const tools=metadata.tools.split(', ');
      assert.ok(!tools.includes('Write')&&!tools.includes('Edit'));
      if(['code-reviewer','security-reviewer','debugger'].includes(role.name))assert.ok(tools.includes('Bash'));
      if(['researcher','planner'].includes(role.name))assert.ok(tools.includes('WebSearch')&&tools.includes('WebFetch'));
    }
  }
});
test('technical notification guidance survives cleanup',()=>{
  for(const name of ['fn-mobile-development','fn-payment-integration','fn-mcp-builder']) {
    const source=fs.readFileSync(path.join(ROOT,`skills/${name}/SKILL.md`),'utf8');
    // Each domain must remain installed and retain meaningful capability guidance.
    assert.ok(source.length>300,name);
  }
  const mobile=fs.readFileSync(path.join(ROOT,'skills/fn-mobile-development/references/mobile-best-practices.md'),'utf8');
  assert.match(mobile,/notification/i);
  const payment=fs.readFileSync(path.join(ROOT,'skills/fn-payment-integration/references/polar/benefits.md'),'utf8');
  assert.match(payment,/webhook|notification/i);
});
test('cleanup classifier rejects excluded identifiers and preserves technical language',async()=>{
  const {excludedContent}=await import('../scripts/validate.mjs');
  for(const encoded of ['RHV5IE5ndXnhu4Vu','RElTQ09SRA==','aHR0cHM6Ly94LmNvbS9leGFtcGxl'])assert.equal(excludedContent(Buffer.from(encoded,'base64').toString()),true);
  for(const value of ['x','notification','payment webhook notification','MCP notifications/tools/list_changed','mobile push notification'])assert.equal(excludedContent(value),false);
});
test('public aliases preserve distinct task modes in installed commands',()=>{
  const {files}=render(['core']);
  const mode=alias=>files.get(`.claude/commands/${alias}.md`).data.toString().match(/Mode arguments: ([^\n]+)/)[1];
  assert.equal(mode('brainstorm'),'(default).');
  assert.match(files.get('.claude/commands/brainstorm.md').data.toString(),/Use the fnkit-brainstorm skill\./);
  // Bare /plan and /debug are Claude Code built-ins; the fnkit-plan and fnkit-debug skills are invoked directly.
  assert.equal(files.has('.claude/commands/plan.md'),false);
  assert.equal(files.has('.claude/commands/debug.md'),false);
  assert.equal(mode('plan/fast'),'--fast.');
  assert.equal(mode('journal'),'--journal.');
  assert.equal(mode('watzup'),'(default).');
  assert.equal(mode('code'),'--from-plan.');
  assert.equal(mode('cook'),'(default).');
  assert.equal(mode('bootstrap/auto/fast'),'--bootstrap --auto --fast.');
});
test('validator rejects aliases and skills that collide with Claude Code built-ins',async()=>{
  const {claudeReserved}=await import('../scripts/validate.mjs');
  for(const name of ['plan','debug','code-review','review','init'])assert.ok(claudeReserved.has(name),name);
  for(const c of readJSON(path.join(ROOT,'kit/commands.json')))assert.ok(!claudeReserved.has(c.alias),c.alias);
});
test('legacy command input hints are installed as valid string metadata',()=>{
  const {files}=render(['core']);
  const metadata=alias=>yaml(files.get(`.claude/commands/${alias}.md`).data.toString().match(/^---\n([\s\S]*?)\n---\n/)[1]);
  assert.equal(metadata('skill/add')['argument-hint'],'[skill-name] [reference-or-script-prompt]');
  assert.equal(metadata('git/pr')['argument-hint'],'[branch] [from-branch]');
});
test('metadata.hosts limits a skill to the listed hosts',()=>{
  const {files}=render(['orchestration'],['codex','claude']);
  assert.ok(files.has('.claude/skills/fnkit-autopilot/SKILL.md'));
  assert.ok(![...files.keys()].some(rel=>rel.startsWith('.agents/skills/fnkit-autopilot/')));
  const core=render(['core'],['codex','claude']).files;
  assert.ok(core.has('.claude/skills/fnkit-prismantis/SKILL.md'));
  assert.ok(![...core.keys()].some(rel=>rel.startsWith('.agents/skills/fnkit-prismantis/')));
  // Unscoped skills still install for both hosts.
  assert.ok(files.has('.agents/skills/fnkit-plan/SKILL.md')&&files.has('.claude/skills/fnkit-plan/SKILL.md'));
});
test('project instructions and the fnkit-docs contract list the same seven docs',()=>{
  const instructions=fs.readFileSync(path.join(ROOT,'kit/project.md'),'utf8');
  const tree=instructions.match(/## Docs\n\n```text\ndocs\/\n([\s\S]*?)```/);assert.ok(tree,'kit/project.md has a ## Docs tree');
  const fromTree=new Set(tree[1].match(/[a-z-]+\.md/g).map(name=>`docs/${name}`));
  const contract=new Set([...fs.readFileSync(path.join(ROOT,'skills/fnkit-docs/references/docs-layout.md'),'utf8').matchAll(/^\| `(docs\/[a-z-]+\.md)` \|/gm)].map(m=>m[1]));
  assert.equal(fromTree.size,7);assert.deepEqual([...contract].sort(),[...fromTree].sort());
  const {files}=render(['core'],['codex','claude']);
  for(const rel of ['CLAUDE.md','AGENTS.md']){const text=files.get(rel).data.toString();assert.match(text,/## Docs/);for(const p of fromTree)assert.ok(text.includes(p.slice(5)),`${rel} lists ${p}`);}
});

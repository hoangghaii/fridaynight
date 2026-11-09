import fs from 'node:fs';
import path from 'node:path';
import {parse as yaml} from 'yaml';
import {parse as toml} from 'smol-toml';
import {ROOT,walk,readJSON,hash,LOCAL_BACKUP_DIR} from './lib/source.mjs';
// Encoded policy permits testing absence without embedding removed identities in source.
const denied=Buffer.from('ZHV5W1xzLl8tXSpuZ3V5ZW58ZHV5bmd1eWVufG1yZ29vbmllfGdvb25uZ3V5ZW58ZGlzY29yZHx0ZWxlZ3JhbXxyZWRkaXR8dHdpdHRlcnxmYWNlYm9va3xsaW5rZWRpbnxpbnN0YWdyYW18dGlrdG9rfGh1bWFuW1xzLV0qbWNwfGNsYXVkZWtpdHxodHRwcz86Ly8oPzp3d3dcLik/KD86eFwuY29tfHRcLmNvKSg/OlsvXHNdfCQpfHNvY2lhbFsgLV1tZWRpYXx5b3V0dWJlfHlvdXR1XC5iZXx0d2l0Y2h8cGludGVyZXN0fHNuYXBjaGF0fG1hc3RvZG9ufHRocmVhZHNcLm5ldHxic2t5XC5hcHB8c3Vic3RhY2t8d2hhdHNhcHB8d2VpYm8=','base64').toString();
// The explicitly ignored historical-copy path is allowed; its contents are never active source.
const backupToken = new RegExp(`(?<![\\p{L}\\p{N}_.-])${LOCAL_BACKUP_DIR}(?![\\p{L}\\p{N}_.-])`,'gu');
export const excludedContent = text => new RegExp(denied,'iu').test(text.replace(backupToken,'<local-backup>').normalize('NFD').replace(/\p{M}/gu,''));
// Claude Code built-in commands and bundled skills (code.claude.com/docs/en/commands, checked 2026-11-05).
// A same-named project command is shadowed by them, and a same-named skill replaces them.
export const claudeReserved=new Set('add-dir advisor agents batch branch btw bug cd chrome claude-api clear code-review color compact config context copy cost debug design desktop diff doctor checkup effort exit export fast feedback focus fork goal help hooks ide import init insights keybindings login logout loop mcp memory mobile model output-style permissions plan plugin recap release-notes reload-plugins reload-skills rename restart resume review rewind run sandbox schedule security-review simplify skill-doctor skills stats status statusline stop tasks teleport theme ultraplan ultrareview upgrade usage verify vim workflows'.split(' '));
export function validate(root=ROOT) {
  const errors=[],warnings=[],packs=readJSON(path.join(root,'kit/packs.json'));
  const declared=new Set(Object.values(packs).flat()),known=new Set();
  for(const f of walk(path.join(root,'skills')).filter(f=>path.basename(f)==='SKILL.md')) {
    const name=path.basename(path.dirname(f));known.add(name);
    try {
      const raw=fs.readFileSync(f,'utf8'),match=raw.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
      if(!match)throw new Error('Missing frontmatter');
      const meta=yaml(match[1]);
      if(meta.name!==name||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)||name.length>64)throw new Error('Skill name mismatch or invalid name');
      if(typeof meta.description!=='string'||!meta.description.trim()||meta.description.length>1024)throw new Error('Invalid description');
      for(const key of Object.keys(meta))if(!['name','description','license','compatibility','metadata','allowed-tools'].includes(key))throw new Error(`Unsupported metadata ${key}`);
      if(meta.metadata?.hosts!==undefined) {
        const hosts=typeof meta.metadata.hosts==='string'?meta.metadata.hosts.split(',').map(h=>h.trim()):[];
        if(!hosts.length||hosts.some(h=>!['codex','claude'].includes(h)))throw new Error('metadata.hosts must list codex and/or claude');
      }
      if(!declared.has(name))throw new Error('Not assigned to a pack');
      if(claudeReserved.has(name))throw new Error('Skill name collides with a Claude Code built-in command');
    } catch(e) {errors.push(`${path.relative(root,f)}: ${e.message}`);}
  }
  for(const name of declared)if(!known.has(name))errors.push(`Missing skill ${name}`);
  const files=walk(root).filter(f=>!f.startsWith(path.join(root,'generated')+path.sep)&&!f.startsWith(path.join(root,'plugins')+path.sep));
  for(const f of files) {
    const rel=path.relative(root,f),data=fs.readFileSync(f);
    if(data.includes(0))continue;
    const text=data.toString('utf8');
    if(excludedContent(text))errors.push(`${rel}: excluded content`);
    try {
      if(f.endsWith('.json')||f.endsWith('.json.example'))JSON.parse(text);
      if(/\.ya?ml$/.test(f))yaml(text);
      if(f.endsWith('.toml')||f.endsWith('.toml.example'))toml(text);
      if(rel.startsWith('agents'+path.sep)) {
        const m=text.match(/^---\n([\s\S]*?)\n---\n/);if(!m||!yaml(m[1]).description)throw new Error('Invalid agent metadata');
      }
    } catch(e) {errors.push(`${rel}: ${e.message}`);}
    if(f.endsWith('.md'))for(const match of text.matchAll(/\[[^\]\n]*\]\(([^)\s]+)(?:\s+"[^"\n]*")?\)/g)) {
      const link=match[1].replace(/^<|>$/g,'').split('#')[0];
      if(!link||/^(?:[a-z]+:|\/)/i.test(link)||/[{}*<>]/.test(link))continue;
      let dest;try{dest=decodeURIComponent(link);}catch{continue;}
      const direct=path.resolve(path.dirname(f),dest);
      if(!fs.existsSync(direct))errors.push(`${rel}: broken link ${link}`);
    }
  }
  const commands=readJSON(path.join(root,'kit/commands.json'));
  if(new Set(commands.map(c=>c.alias)).size!==commands.length)errors.push('Command aliases must be unique');
  for(const c of commands) {
    if(claudeReserved.has(c.alias))errors.push(`Alias ${c.alias} is shadowed by a Claude Code built-in command`);
    if(known.has(c.alias))errors.push(`Alias ${c.alias} duplicates a skill name`);
    if(!known.has(c.workflow)){errors.push(`Missing workflow ${c.workflow}`);continue;}
    const entry=fs.readFileSync(path.join(root,'skills',c.workflow,'SKILL.md'),'utf8');
    for(const mode of c.arguments.split(/\s+/).filter(Boolean))if(!entry.includes(mode))errors.push(`Undefined mode ${mode} for ${c.alias}`);
    if(!packs[c.pack]?.includes(c.workflow))errors.push(`Alias ${c.alias} is not installed with its workflow pack`);
  }
  const cases=readJSON(path.join(root,'kit/trigger-cases.json'));
  const prompts=new Set(),owner=new Map();
  for(const name of known)for(const p of cases[name]?.positive||[])if(!owner.has(p))owner.set(p,name);
  for(const name of known) {
    const c=cases[name];
    if(!c||c.positive?.length<2||c.negative?.length<2){errors.push(`Missing trigger scenarios ${name}`);continue;}
    for(const p of c.positive) {
      // Routing evals must not name the skill, or they test nothing.
      if(new RegExp(`\\$${name}\\b|\\b${name}\\b`).test(p))errors.push(`Positive trigger for ${name} names the skill: ${p}`);
      if(prompts.has(p))errors.push(`Duplicate trigger prompt: ${p}`);prompts.add(p);
    }
    for(const n of c.negative) {
      if(typeof n?.prompt!=='string'||!('expect' in n))errors.push(`Negative trigger for ${name} needs {prompt, expect}`);
      else if(n.expect!==null&&(!known.has(n.expect)||n.expect===name))errors.push(`Negative trigger for ${name} expects unknown or same skill ${n.expect}`);
      // A near-miss may reuse another skill's positive only when it expects that skill.
      if(owner.has(n?.prompt)&&owner.get(n.prompt)!==n.expect)errors.push(`Negative trigger for ${name} reuses a positive of ${owner.get(n.prompt)} but expects ${n.expect}`);
    }
  }
  for(const u of readJSON(path.join(root,'kit/upstreams.json'))) {
    const local=path.join(root,'skills',u.name),expected=u.files||{};
    for(const f of walk(local)) {
      const rel=path.relative(local,f).split(path.sep).join('/');
      if(expected[rel]!==hash(fs.readFileSync(f)))errors.push(`Snapshot drift ${u.name}/${rel}`);
    }
    for(const rel of Object.keys(expected))if(!fs.existsSync(path.join(local,rel)))errors.push(`Missing snapshot file ${u.name}/${rel}`);
    if(!/^[a-f0-9]{40}$/.test(u.commit)||!/^[a-f0-9]{64}$/.test(u.archiveSha256))errors.push(`Unpinned upstream ${u.name}`);
    if(!fs.existsSync(path.join(root,'skills',u.name,'UPSTREAM-LICENSE.txt'))&&!fs.existsSync(path.join(root,'skills',u.name,'LICENSE.txt'))&&!fs.existsSync(path.join(root,'skills',u.name,'UPSTREAM-NOTICE.md')))errors.push(`Missing upstream license ${u.name}`);
  }
  return {ok:!errors.length,skills:known.size,commands:commands.length,errors,warnings};
}

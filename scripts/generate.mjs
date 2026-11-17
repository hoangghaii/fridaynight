import fs from 'node:fs';
import path from 'node:path';
import {ROOT,walk,write,readJSON} from './lib/source.mjs';
import {render} from './lib/render.mjs';
import {renderPlugins} from './lib/plugin.mjs';
const check=process.argv.includes('--check'),base=path.join(ROOT,'generated/core');
const {files}=render();
const expected=new Set();let failures=[];
// generated/core previews the install; a real .gitignore there would hide tracked previews from Git.
const previewName=rel=>rel==='.gitignore'?'gitignore.preview':rel;
for(const [rel,entry] of files) {
  const p=path.join(base,previewName(rel));expected.add(p);
  if(check) {if(!fs.existsSync(p)||!fs.readFileSync(p).equals(entry.data))failures.push(rel);}
  else write(p,entry.data);
}
for(const f of walk(base))if(!expected.has(f)) {if(check)failures.push(path.relative(base,f));else fs.unlinkSync(f);}
// Claude plugin marketplace: plugins/<name>/ plus .claude-plugin/marketplace.json. Eval results stay untouched.
const plugins=renderPlugins(),pluginBase=path.join(ROOT,'plugins'),expectedPlugins=new Set();
for(const [rel,data] of plugins) {
  const p=path.join(ROOT,rel);expectedPlugins.add(p);
  if(check) {if(!fs.existsSync(p)||!fs.readFileSync(p).equals(data))failures.push(rel);}
  else write(p,data);
}
const isResult=f=>path.relative(pluginBase,f).split(path.sep).includes('results');
for(const f of walk(pluginBase))if(!expectedPlugins.has(f)&&!isResult(f)) {if(check)failures.push(path.relative(ROOT,f));else fs.unlinkSync(f);}
// Remove directories emptied by renamed or removed skills and templates (Git does not track them).
function pruneEmpty(dir) {
  if(!fs.existsSync(dir))return;
  for(const e of fs.readdirSync(dir,{withFileTypes:true}))if(e.isDirectory())pruneEmpty(path.join(dir,e.name));
  if(dir!==base&&dir!==pluginBase&&!fs.readdirSync(dir).length)fs.rmdirSync(dir);
}
if(!check){pruneEmpty(base);pruneEmpty(pluginBase);}
const commands=readJSON(path.join(ROOT,'kit/commands.json'));
const commandDoc='# Command mapping\n\nGenerated from [kit/commands.json](../kit/commands.json). Mode arguments preserve each alias’s intent.\n\n| Claude alias | Shared skill | Mode arguments | Input hint | Pack |\n| --- | --- | --- | --- | --- |\n'+commands.map(c=>`| /${c.alias.replaceAll('/',':')} | $${c.workflow} | ${c.arguments||'default'} | ${c.argumentHint||'—'} | ${c.pack} |\n`).join('');
const guide=path.join(ROOT,'guide/COMMANDS.md');
if(check){if(!fs.existsSync(guide)||fs.readFileSync(guide,'utf8')!==commandDoc)failures.push('guide/COMMANDS.md');}
else write(guide,commandDoc);
if(failures.length){console.error('Generated output differs:',failures.join(', '));process.exitCode=1;}
else console.log(check?'Generated output is synchronized.':'Generated core output.');

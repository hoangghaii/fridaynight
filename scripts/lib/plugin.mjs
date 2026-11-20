import fs from 'node:fs';
import path from 'node:path';
import {ROOT,walk,readJSON} from './source.mjs';
import {skillFiles,claudeAgent,commandBody} from './render.mjs';
// Claude Code plugin marketplace: one self-contained plugin per pack under plugins/, generated from
// canonical source. Core is `fridaynight`; other packs are `fridaynight-<pack>` and depend on core.
export const MARKETPLACE='fridaynight';
export const pluginName=pack=>pack==='core'?'fridaynight':`fridaynight-${pack}`;
const descriptions={
  core:'FridayNight workflows (plan, implement, debug, fix, test, review), focused subagents and safety hooks.',
  web:'FridayNight frontend, design, accessibility, browser testing, Three.js and React/Next.js guidance.',
  'backend-data':'FridayNight backend, databases, Better Auth, payments and Postgres guidance.',
  platform:'FridayNight DevOps, mobile and Shopify guidance.',
  documents:'FridayNight DOCX, PDF, PPTX and XLSX tools, and editorial HTML/SVG diagrams.',
  'ai-media':'FridayNight Gemini/ADK, image, audio and video tools.',
  motion:'FridayNight programmatic video: Remotion, Manim, explainer and data videos, motion principles.',
  quality:'FridayNight opt-in test-driven development.',
  orchestration:'FridayNight plan autopilot: Codex implements each phase, Claude tests, fixes and gates it.',
};
const posix=p=>p.split(path.sep).join('/');
// skills/common holds the Gemini key helper (ai-media) and the Office renderer (documents).
const commonPacks=new Set(['ai-media','documents']);
// Claude-specific instructions: plugins cannot ship CLAUDE.md, so the SessionStart hook injects this file.
export function pluginInstructions() {
  const text=fs.readFileSync(path.join(ROOT,'kit/project.md'),'utf8');
  const out=text
    .replace(/\(Codex `\$fnkit-plan`, Claude `\/fnkit-plan` or the installed aliases\)/,'(`/fridaynight:fnkit-plan`, or aliases such as `/fridaynight:plan-fast` and `/fridaynight:fix-ci`)')
    .replace('Workflow details are in `.fridaynight/workflows/`.','Workflow details are in `{{PLUGIN_ROOT}}/workflows/`.');
  if(out===text||!out.includes('{{PLUGIN_ROOT}}'))throw new Error('kit/project.md no longer matches the plugin instruction rewrite');
  return out;
}
function evalCases(skills,trigger) {
  const files=[],inPlugin=new Set(skills);
  const fires=name=>`'"skill"\\s*:\\s*"(?:[\\w-]+:)?${name}"'`;
  const prompt=(name,tags,body)=>`---\nname: ${name}\ntags: [${tags.join(', ')}]\nruns: 1\nmax_turns: 10\ntimeout_seconds: 300\nallowed_tools: [Read, Glob, Grep, Skill]\n---\n\n${body}\n`;
  // Each case seeds the same small project (kit/eval-fixture.sh) when run with --scaffold.
  const fixture=fs.readFileSync(path.join(ROOT,'kit/eval-fixture.sh'));
  const seed=(dir,name)=>{files.push([`${dir}/fixture.sh`,fixture]);files.push([`${dir}/case.yaml`,`schema_version: "1.1"\nname: ${name}\ncontext:\n  scaffold_script: fixture.sh\n`]);};
  for(const skill of skills) {
    const cases=trigger[skill];
    cases.positive.forEach((text,i)=>{
      const dir=`evals/${skill}/positive-${i+1}`;
      files.push([`${dir}/prompt.md`,prompt(`${skill}-positive-${i+1}`,['routing','positive',skill],text)]);
      seed(dir,`${skill}-positive-${i+1}`);
      files.push([`${dir}/graders/fires.md`,`---\ntype: tool_used\ntool: Skill\ninput_match: ${fires(skill)}\n---\n`]);
    });
    cases.negative.forEach(({prompt:text,expect},i)=>{
      const dir=`evals/${skill}/negative-${i+1}`;
      files.push([`${dir}/prompt.md`,prompt(`${skill}-negative-${i+1}`,['routing','negative',skill],text)]);
      seed(dir,`${skill}-negative-${i+1}`);
      // Scored in both arms: a near-miss prompt must not load this skill.
      files.push([`${dir}/graders/silent.md`,`---\ntype: tool_used\ntool: Skill\ninput_match: ${fires(skill)}\nmin: 0\nmax: 0\narm: both\n---\n`]);
      if(expect&&inPlugin.has(expect))files.push([`${dir}/graders/routes-to-${expect}.md`,`---\ntype: tool_used\ntool: Skill\ninput_match: ${fires(expect)}\n---\n`]);
    });
  }
  return files;
}
// A CLI install puts kit files in <project>/.fridaynight/; the core plugin ships them at its own root.
// Claude substitutes ${CLAUDE_PLUGIN_ROOT} in skill Markdown, so rewrite those paths for the plugin copy.
// A quoted adapter path (fnkit-prismantis runs the flag command) points at the plugin's own hook adapter.
const pluginPaths=data=>Buffer.from(data.toString().replace(/`\.fridaynight\/(templates|workflows)\//g,'`${CLAUDE_PLUGIN_ROOT}/$1/').replaceAll('".fridaynight/hooks/adapter.cjs"','"${CLAUDE_PLUGIN_ROOT}/hooks/adapter.cjs"'));
export function renderPlugins() {
  const out=new Map(),add=(rel,data)=>out.set(rel,Buffer.isBuffer(data)?data:Buffer.from(data));
  const packs=readJSON(path.join(ROOT,'kit/packs.json')),agents=readJSON(path.join(ROOT,'kit/agents.json'));
  const commands=readJSON(path.join(ROOT,'kit/commands.json')),trigger=readJSON(path.join(ROOT,'kit/trigger-cases.json'));
  const version=readJSON(path.join(ROOT,'package.json')).version,entries=[];
  for(const [pack,skills] of Object.entries(packs)) {
    const name=pluginName(pack),base=`plugins/${name}`;
    for(const skill of [...skills,...(commonPacks.has(pack)?['common']:[])])for(const [rel,data] of skillFiles(skill))add(`${base}/skills/${skill}/${rel}`,pack==='core'&&rel.endsWith('.md')?pluginPaths(data):data);
    for(const agent of agents.filter(a=>a.pack===pack))add(`${base}/agents/${agent.name}.md`,claudeAgent(agent));
    const map={};
    // Plugin commands are flat: /fridaynight:plan-fast instead of the project alias /plan:fast.
    for(const c of commands.filter(c=>c.pack===pack))map[c.alias.replaceAll('/','-')]={content:commandBody(c),description:`FridayNight ${c.workflow}${c.arguments?' '+c.arguments:''}`,...(c.argumentHint?{argumentHint:c.argumentHint}:{})};
    const manifest={name,version,description:descriptions[pack],author:{name:'FridayNight'},license:'MIT',keywords:['fridaynight',pack],
      ...(pack==='core'?{}:{dependencies:[pluginName('core')]}),...(Object.keys(map).length?{commands:map}:{})};
    add(`${base}/.claude-plugin/plugin.json`,JSON.stringify(manifest,null,2)+'\n');
    if(pack==='core') {
      const hook=mode=>({type:'command',command:`node "\${CLAUDE_PLUGIN_ROOT}/hooks/adapter.cjs" claude ${mode}`});
      add(`${base}/hooks/hooks.json`,JSON.stringify({hooks:{SessionStart:[{hooks:[hook('session')]}],PreToolUse:[{matcher:'Bash|Read|Write|Edit|MultiEdit|NotebookEdit',hooks:[hook('pre')]}],PostToolUse:[{matcher:'Write|Edit|MultiEdit',hooks:[hook('post')]}]}},null,2)+'\n');
      add(`${base}/hooks/adapter.cjs`,fs.readFileSync(path.join(ROOT,'hooks/adapter.cjs')));
      for(const f of walk(path.join(ROOT,'workflows')))add(`${base}/workflows/${path.basename(f)}`,fs.readFileSync(f));
      // Ship the MCP examples and shared Git templates. The statusline launcher looks for a CLI install
      // (.fridaynight/templates/statusline) and plugins cannot set statusLine, so it stays CLI-only.
      for(const f of walk(path.join(ROOT,'templates')).filter(f=>/-mcp\.[a-z]+\.example$/.test(f)))add(`${base}/templates/${path.basename(f)}`,fs.readFileSync(f));
      for(const f of walk(path.join(ROOT,'templates/git')))add(`${base}/templates/git/${path.basename(f)}`,fs.readFileSync(f));
      add(`${base}/instructions.md`,pluginInstructions());
    }
    for(const [rel,data] of evalCases(skills,trigger))add(`${base}/${rel}`,data);
    entries.push({name,source:`./${base}`,description:descriptions[pack],category:'development'});
  }
  add('.claude-plugin/marketplace.json',JSON.stringify({name:MARKETPLACE,owner:{name:'FridayNight'},description:'FridayNight skills, subagents and hooks for Claude Code, one plugin per pack.',plugins:entries},null,2)+'\n');
  return out;
}

import React from 'react';
import {loadFont as loadSpaceGrotesk} from '@remotion/google-fonts/SpaceGrotesk';
import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadJetBrains} from '@remotion/google-fonts/JetBrainsMono';
import {registerRoot, Composition, AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig, interpolate, spring, Easing, random} from 'remotion';
import {z} from 'zod';

// One analogy for the whole video (fn-explainer-video): the work week as a calendar.
// Problem: the week fills with redo work and Friday evening turns into overtime.
// Payoff: every day is checked off and the Friday evening block becomes "Friday night".

// ---------- style system ----------
// Paper calendar by day; one night colour, used only for the Friday night block and the brand.
const C = {
  paper: '#f7f2ea', card: '#ffffff', line: '#e6ddcf', ink: '#1c1a2b', muted: '#6f6a80',
  accent: '#ff5a3c', redo: '#ff5a3c', redoBg: '#ffe6df', work: '#dfe7ff', workInk: '#2f3f8f',
  done: '#14a06b', doneBg: '#dcf5ea', night: '#16153a', night2: '#2b2466', moon: '#ffd77a',
};
const T = {bg: '#16153a', bar: '#221f4d', text: '#f1efff', muted: '#a7a3cf', green: '#5ee6a8', accent: '#ffb199', red: '#ff7a63'};
const SHADOW = '0 18px 40px rgba(40, 30, 20, 0.12)';
const {fontFamily: DISPLAY} = loadSpaceGrotesk('normal', {weights: ['500', '700'], subsets: ['latin']});
const {fontFamily: INTER} = loadInter('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin']});
const {fontFamily: JB} = loadJetBrains('normal', {weights: ['400', '600'], subsets: ['latin']});
const HEAD = `"${DISPLAY}", sans-serif`, SANS = `"${INTER}", sans-serif`, MONO = `"${JB}", monospace`;

// fn-animation-principles: ease-out enters, ease-in exits, ease-in-out moves, slight overshoot for branded pops.
const ENTER = Easing.bezier(0.16, 1, 0.3, 1);
const EXIT = Easing.bezier(0.7, 0, 0.84, 0);
const MOVE = Easing.bezier(0.65, 0, 0.35, 1);
const FADE = 10;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'};
const prog = (f, start, dur, easing = ENTER) => interpolate(f, [start, start + dur], [0, 1], {...clamp, easing});

const Enter = ({at = 0, dur = 14, dy = 24, dx = 0, children, style}) => {
  const f = useCurrentFrame();
  const p = prog(f, at, dur);
  return <div style={{opacity: p, transform: `translate(${(1 - p) * dx}px, ${(1 - p) * dy}px)`, ...style}}>{children}</div>;
};
const Scene = ({duration, children}) => {
  const f = useCurrentFrame();
  const opacity = Math.min(prog(f, 0, FADE), 1 - prog(f, duration - FADE, FADE, EXIT));
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};
const Title = ({kicker, children, at = 0, size = 76, color = C.ink}) => (
  <Enter at={at}>
    {kicker && <div style={{fontFamily: MONO, fontSize: 24, letterSpacing: 3, color: C.accent, marginBottom: 14}}>{kicker}</div>}
    <div style={{fontFamily: HEAD, fontWeight: 700, fontSize: size, lineHeight: 1.05, letterSpacing: -1.5, color}}>{children}</div>
  </Enter>
);

// Ambient layer: paper grain dots that drift very slowly.
const Paper = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: C.paper}}>
      <AbsoluteFill style={{backgroundImage: `radial-gradient(${C.line} 1.2px, transparent 1.2px)`, backgroundSize: '34px 34px', backgroundPosition: `${(f * 0.15) % 34}px 0px`, opacity: 0.7}} />
    </AbsoluteFill>
  );
};

const Logo = ({size = 120}) => (
  <div style={{width: size, height: size, borderRadius: size * 0.28, background: `linear-gradient(160deg, ${C.night2}, ${C.night})`, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', boxShadow: '0 18px 40px rgba(22,21,58,0.35)'}}>
    <div style={{position: 'absolute', top: size * 0.16, right: size * 0.18, width: size * 0.2, height: size * 0.2, borderRadius: '50%', boxShadow: `${size * 0.05}px ${size * 0.03}px 0 0 ${C.moon}`}} />
    <span style={{fontFamily: HEAD, fontWeight: 700, color: '#ffffff', fontSize: size * 0.4, letterSpacing: -1}}>FN</span>
  </div>
);

// ---------- the week calendar ----------
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const H0 = 9, H1 = 22;                    // 09:00 to 22:00
const CAL = {x: 150, y: 150, w: 1620, h: 720, head: 64, gutter: 70};
const colW = (CAL.w - CAL.gutter) / 5;
const yOf = (h) => CAL.y + CAL.head + ((h - H0) / (H1 - H0)) * (CAL.h - CAL.head);

// kind: work | redo | overtime | done | night
const WEEK = [
  [0, 9.5, 11.5, 'work', 'Feature: order filters'], [0, 13, 14.5, 'redo', 'Re-explain the repo'], [0, 15, 17, 'redo', 'Prompt it again'],
  [1, 9.5, 12, 'work', 'API endpoints'], [1, 13, 15, 'redo', '"Done", but tests never ran'], [1, 15.5, 17, 'redo', 'Re-explain the repo'],
  [2, 9.5, 11, 'work', 'UI states'], [2, 11.5, 13.5, 'redo', 'Undo a wrong refactor'], [2, 14, 17, 'redo', 'Prompt it again'],
  [3, 9.5, 12.5, 'work', 'Review comments'], [3, 13, 15, 'redo', 'Re-explain the repo'], [3, 15.5, 17, 'redo', 'Fix "fixed" bug'],
  [4, 9.5, 12, 'redo', 'Fix flaky tests'], [4, 13, 17, 'redo', 'Still not shipped'],
];
const OVERTIME = [4, 18, 22, 'overtime', 'Overtime'];

const Block = ({day, from, to, kind, label, at, f, exitAt}) => {
  const {fps} = useVideoConfig();
  const pop = spring({frame: f - at, fps, config: {damping: 15, stiffness: 170}});
  const out = exitAt === undefined ? 0 : prog(f, exitAt, 12, EXIT);
  const style = {
    work: {bg: C.work, fg: C.workInk, border: '#c3d0ff'},
    redo: {bg: C.redoBg, fg: '#b8341d', border: '#ffc2b4'},
    overtime: {bg: C.redo, fg: '#ffffff', border: C.redo},
    done: {bg: C.doneBg, fg: '#0c6b47', border: '#a9e6cb'},
    night: {bg: `linear-gradient(160deg, ${C.night2}, ${C.night})`, fg: '#ffffff', border: C.night2},
  }[kind];
  const x = CAL.x + CAL.gutter + day * colW + 8, y = yOf(from) + 3, h = yOf(to) - yOf(from) - 6;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: colW - 16, height: h, borderRadius: 12, background: style.bg, border: `1.5px solid ${style.border}`, color: style.fg, padding: '10px 14px', fontFamily: SANS, fontSize: 20, fontWeight: 600, lineHeight: 1.25, overflow: 'hidden',
      opacity: Math.min(1, pop) * (1 - out), transform: `translateY(${(1 - pop) * -18 + out * 30}px) scale(${0.96 + 0.04 * Math.min(1, pop)})`, boxShadow: kind === 'overtime' || kind === 'night' ? '0 12px 30px rgba(22,21,58,0.25)' : 'none'}}>
      {kind === 'redo' && <span style={{fontFamily: MONO, fontSize: 18}}>↺ </span>}
      {kind === 'done' && <span>✓ </span>}
      {label}
    </div>
  );
};

const CalendarGrid = ({at = 0, nowHour}) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 16);
  return (
    <div style={{position: 'absolute', inset: 0, opacity: p}}>
      <div style={{position: 'absolute', left: CAL.x, top: CAL.y, width: CAL.w, height: CAL.h, background: C.card, borderRadius: 22, boxShadow: SHADOW, border: `1px solid ${C.line}`}} />
      {/* evening shading after 18:00 */}
      <div style={{position: 'absolute', left: CAL.x + CAL.gutter, top: yOf(18), width: CAL.w - CAL.gutter, height: yOf(H1) - yOf(18) - 2, background: '#f4efe6', borderRadius: '0 0 20px 0'}} />
      {DAYS.map((d, i) => (
        <div key={d} style={{position: 'absolute', left: CAL.x + CAL.gutter + i * colW, top: CAL.y, width: colW, height: CAL.h, borderLeft: `1px solid ${C.line}`}}>
          <div style={{height: CAL.head, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HEAD, fontWeight: 700, fontSize: 28, color: d === 'Fri' ? C.accent : C.ink}}>{d}</div>
        </div>
      ))}
      {[9, 12, 15, 18, 21].map((h) => (
        <div key={h} style={{position: 'absolute', left: CAL.x, top: yOf(h) - 11, width: CAL.gutter - 12, textAlign: 'right', fontFamily: MONO, fontSize: 18, color: C.muted}}>{h}:00</div>
      ))}
      {[9, 12, 15, 18, 21].map((h) => (
        <div key={`l${h}`} style={{position: 'absolute', left: CAL.x + CAL.gutter, top: yOf(h), width: CAL.w - CAL.gutter, borderTop: `1px dashed ${C.line}`}} />
      ))}
      {nowHour !== undefined && (
        <div style={{position: 'absolute', left: CAL.x + CAL.gutter + 4 * colW, top: yOf(nowHour), width: colW, borderTop: `3px solid ${C.accent}`}}>
          <div style={{position: 'absolute', left: -8, top: -8, width: 13, height: 13, borderRadius: 7, background: C.accent}} />
        </div>
      )}
    </div>
  );
};

// ---------- scenes ----------
// 1 + 2. Problem and stakes: the week fills with redo work; Friday evening turns into overtime.
const SWeek = () => {
  const f = useCurrentFrame();
  const now = interpolate(f, [250, 400], [17, 21.4], {...clamp, easing: MOVE});
  return (
    <AbsoluteFill>
      <CalendarGrid at={0} nowHour={f > 250 ? now : undefined} />
      {WEEK.map(([day, from, to, kind, label], i) => {
        const at = kind === 'work' ? 18 + day * 3 : 70 + i * 6;
        return <Block key={i} day={day} from={from} to={to} kind={kind} label={label} at={at} f={f} />;
      })}
      <Block day={OVERTIME[0]} from={OVERTIME[1]} to={OVERTIME[2]} kind="overtime" label="Overtime. Again." at={250} f={f} />
    </AbsoluteFill>
  );
};

// 3. Solution: the brand, in one line.
const SMeet = ({tagline}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 4, fps, config: {damping: 12, stiffness: 140}});
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 30}}>
      <div style={{transform: `scale(${s})`}}><Logo size={150} /></div>
      <Enter at={12}><div style={{fontFamily: HEAD, fontWeight: 700, fontSize: 132, letterSpacing: -4, color: C.ink}}>Friday<span style={{color: C.night2}}>Night</span></div></Enter>
      <Enter at={22}><div style={{fontFamily: SANS, fontSize: 40, color: C.muted}}>{tagline}</div></Enter>
      <div style={{display: 'flex', gap: 16, marginTop: 6}}>
        {['Claude Code', 'Codex'].map((label, i) => (
          <Enter key={label} at={32 + i * 3}>
            <div style={{fontFamily: MONO, fontSize: 24, color: C.ink, background: C.card, border: `1px solid ${C.line}`, borderRadius: 999, padding: '10px 24px', boxShadow: SHADOW}}>{label}</div>
          </Enter>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Terminal = ({title, width = 980, children, style}) => (
  <div style={{width, background: T.bg, borderRadius: 20, boxShadow: '0 30px 70px rgba(22,21,58,0.3)', overflow: 'hidden', ...style}}>
    <div style={{height: 46, background: T.bar, display: 'flex', alignItems: 'center', gap: 9, padding: '0 18px'}}>
      {['#ff5f57', '#febc2e', '#28c840'].map((c) => <div key={c} style={{width: 13, height: 13, borderRadius: 7, background: c}} />)}
      <div style={{flex: 1, textAlign: 'center', fontFamily: SANS, fontSize: 17, color: T.muted, marginRight: 60}}>{title}</div>
    </div>
    <div style={{padding: '24px 30px', fontFamily: MONO, fontSize: 24, lineHeight: 1.65, color: T.text, whiteSpace: 'pre'}}>{children}</div>
  </div>
);
const Typed = ({text, at, perChar = 1, prompt = '$', color = T.green}) => {
  const f = useCurrentFrame();
  if (f < at - 2) return null;
  const n = Math.max(0, Math.min(text.length, Math.floor((f - at) / perChar)));
  const typing = n < text.length || f < at + text.length * perChar + 16;
  return <div><span style={{color}}>{prompt} </span>{text.slice(0, n)}{typing && <span style={{opacity: Math.floor(f / 14) % 2 ? 0 : 0.85}}>▍</span>}</div>;
};
const Line = ({at, color = T.muted, children}) => {
  const f = useCurrentFrame();
  return f < at ? null : <div style={{opacity: prog(f, at, 8), color}}>{children}</div>;
};

// 4. How 1: install once.
const INSTALL = 'node bin/fridaynight.mjs install --target . --packs core,web';
const SInstall = () => {
  const done = 24 + INSTALL.length;
  const out = [
    '✓ 36 skills  → .claude/skills  .agents/skills',
    '✓ 8 agents   → scout, planner, tester, reviewer…',
    '✓ hooks      → .claude/settings.json  .codex/hooks.json',
    '✓ manifest   → .fridaynight/manifest.json',
  ];
  return (
    <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 130px 90px', gap: 90}}>
      <div style={{width: 520}}>
        <Title kicker="STEP 1" at={4}>Install once.</Title>
        <Enter at={16}><div style={{fontFamily: SANS, fontSize: 32, color: C.muted, marginTop: 26, lineHeight: 1.45}}>Pick the packs you need. Core is always in. Claude Code and Codex get the same skills, agents and hooks.</div></Enter>
      </div>
      <Enter at={0} dx={40} dy={0}>
        <Terminal title="~/my-app — zsh" width={1060}>
          <Typed text={INSTALL} at={24} />
          <div style={{height: 10}} />
          {out.map((l, i) => <Line key={l} at={done + 14 + i * 5} color={T.green}>{l}</Line>)}
        </Terminal>
      </Enter>
    </AbsoluteFill>
  );
};

// 5. How 2: one task card moves through four stations; Test fails once, so the card goes back.
const STATIONS = [
  {name: 'Plan', cmd: '/fnkit-plan', note: 'plan.md + 3 phases'},
  {name: 'Implement', cmd: '/fnkit-implement', note: 'phase 1 of 3 done'},
  {name: 'Test', cmd: '/fnkit-test', note: 'test · types · build'},
  {name: 'Review', cmd: '/fnkit-review', note: '0 blocking issues'},
];
// Card position over time (station index), with the bounce back from Test to Implement.
const PATH = [[20, 0], [80, 0], [100, 1], [160, 1], [180, 2], [230, 2], [250, 1], [290, 1], [310, 2], [360, 2], [380, 3], [450, 3]];
const stationAt = (f) => {
  for (let i = 0; i < PATH.length - 1; i++) {
    const [f0, s0] = PATH[i], [f1, s1] = PATH[i + 1];
    if (f <= f1) return s0 + (s1 - s0) * prog(f, f0, f1 - f0, MOVE);
  }
  return PATH[PATH.length - 1][1];
};
const SFlow = () => {
  const f = useCurrentFrame();
  const sw = 380, gap = 36, x0 = (1920 - (sw * 4 + gap * 3)) / 2, y0 = 330;
  const pos = stationAt(f);
  const failing = f >= 220 && f < 300;
  const passed = [f >= 90, f >= 290, f >= 370, f >= 440];
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: 0, right: 0, top: 120, textAlign: 'center'}}>
        <Title kicker="STEP 2" at={0} size={68}>One workflow, every task.</Title>
      </div>
      {STATIONS.map((s, i) => {
        const x = x0 + i * (sw + gap);
        const ok = passed[i], bad = i === 2 && failing;
        return (
          <Enter key={s.name} at={8 + i * 3} style={{position: 'absolute', left: x, top: y0, width: sw}}>
            <div style={{height: 400, background: C.card, borderRadius: 22, border: `2px solid ${bad ? C.redo : ok ? C.done : C.line}`, boxShadow: SHADOW, padding: 26}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                <div style={{width: 46, height: 46, borderRadius: 23, background: bad ? C.redo : ok ? C.done : '#efe9df', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HEAD, fontWeight: 700, fontSize: 24}}>{bad ? '✕' : ok ? '✓' : <span style={{color: C.muted}}>{i + 1}</span>}</div>
                <div style={{fontFamily: HEAD, fontWeight: 700, fontSize: 36, color: C.ink}}>{s.name}</div>
              </div>
              <div style={{fontFamily: MONO, fontSize: 22, color: C.night2, marginTop: 18}}>{s.cmd}</div>
              <div style={{fontFamily: SANS, fontSize: 22, color: bad ? '#b8341d' : C.muted, marginTop: 8}}>{bad ? '1 test failing' : s.note}</div>
            </div>
          </Enter>
        );
      })}
      {/* the task card (primary motion) */}
      <div style={{position: 'absolute', left: x0 + pos * (sw + gap) + 24, top: y0 + 250, width: sw - 48, opacity: prog(f, 16, 12)}}>
        <div style={{background: C.ink, color: '#fff', borderRadius: 14, padding: '14px 18px', fontFamily: SANS, fontSize: 26, fontWeight: 600, boxShadow: '0 16px 30px rgba(28,26,43,0.3)', transform: `rotate(${(pos % 1) * 3}deg)`}}>
          Add order status filter
        </div>
      </div>
    </AbsoluteFill>
  );
};

// 6. How 3: packs.
const PACKS = [
  ['core', 20, 'plan · implement · debug · fix · test · review'], ['web', 16, 'frontend · UI/UX · browser tests'], ['backend-data', 6, 'APIs · databases · auth · payments'],
  ['platform', 3, 'DevOps · mobile · Shopify'], ['documents', 5, 'DOCX · PDF · PPTX · XLSX · diagrams'], ['ai-media', 3, 'Gemini · images · audio · video'],
  ['motion', 5, 'Remotion · Manim · explainers'], ['quality', 1, 'test-driven development'], ['orchestration', 1, 'autopilot, phase by phase'],
];
const SPacks = () => {
  const f = useCurrentFrame();
  const n = Math.round(interpolate(f, [10, 60], [0, 60], {...clamp, easing: ENTER}));
  return (
    <AbsoluteFill style={{padding: '110px 150px 0'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end'}}>
        <Title kicker="STEP 3" size={68}>Only what you need.</Title>
        <Enter at={6}><div style={{fontFamily: HEAD, fontWeight: 700, fontSize: 40, color: C.ink}}><span style={{fontSize: 110, color: C.accent}}>{n}</span> skills · 9 packs</div></Enter>
      </div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 22, marginTop: 40}}>
        {PACKS.map(([name, count, desc], i) => (
          <Enter key={name} at={18 + i} dy={18}>
            <div style={{height: 130, background: name === 'core' ? C.ink : C.card, color: name === 'core' ? '#fff' : C.ink, border: `1px solid ${C.line}`, borderRadius: 18, padding: '22px 26px', boxShadow: SHADOW}}>
              <div style={{display: 'flex', alignItems: 'baseline', gap: 12}}>
                <span style={{fontFamily: MONO, fontWeight: 600, fontSize: 30}}>{name}</span>
                <span style={{fontFamily: SANS, fontSize: 22, opacity: 0.65}}>{count} {count === 1 ? 'skill' : 'skills'}</span>
                {name === 'core' && <span style={{marginLeft: 'auto', fontFamily: SANS, fontSize: 18, color: C.moon}}>always in</span>}
              </div>
              <div style={{fontFamily: SANS, fontSize: 22, marginTop: 12, opacity: 0.75}}>{desc}</div>
            </div>
          </Enter>
        ))}
      </div>
    </AbsoluteFill>
  );
};

// 7. How 4: specialist agents and autopilot.
const AGENTS = ['scout', 'researcher', 'planner', 'tester', 'debugger', 'code-reviewer', 'security-reviewer', 'ui-ux-designer', 'database-admin'];
const PHASES = ['Phase 1 · Data model', 'Phase 2 · API + UI', 'Phase 3 · Verify'];
const SAgents = () => {
  const f = useCurrentFrame();
  const AP = '/autopilot plans/order-filter';
  const start = 40 + AP.length + 10, len = 45;
  return (
    <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 150px 90px', gap: 90}}>
      <div style={{flex: 1}}>
        <Title kicker="STEP 4" size={68}>A specialist for every role.</Title>
        <div style={{display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 40}}>
          {AGENTS.map((a, i) => (
            <Enter key={a} at={14 + i * 2} dy={14}>
              <div style={{fontFamily: MONO, fontSize: 24, color: C.ink, background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: '12px 20px', boxShadow: SHADOW}}>{a}</div>
            </Enter>
          ))}
        </div>
      </div>
      <Enter at={24} dx={40} dy={0}>
        <Terminal title="claude — my-app" width={760}>
          <Typed text={AP} at={40} prompt=">" color={T.accent} />
          <div style={{height: 14}} />
          {PHASES.map((p, i) => {
            const s = start + i * len, d = f >= s + len, run = f >= s && !d;
            const stage = ['implement', 'test', 'review'][Math.min(2, Math.floor(((f - s) / len) * 3))];
            return (
              <div key={p} style={{display: 'flex', gap: 16, color: d ? T.green : run ? T.text : T.muted}}>
                <span style={{width: 26}}>{d ? '✓' : run ? '▶' : '○'}</span>
                <span style={{flex: 1}}>{p}</span>
                <span style={{fontSize: 20, color: d ? T.green : T.accent}}>{d ? 'committed' : run ? stage : ''}</span>
              </div>
            );
          })}
          <div style={{height: 12, background: T.bar, borderRadius: 6, marginTop: 18, overflow: 'hidden'}}>
            <div style={{height: '100%', width: `${interpolate(f, [start, start + len * 3], [0, 100], clamp)}%`, background: `linear-gradient(90deg, ${T.accent}, ${T.green})`}} />
          </div>
        </Terminal>
      </Enter>
    </AbsoluteFill>
  );
};

// 8. Payoff: the same week, all checked off; Friday evening becomes Friday night.
const DONE = [[0, 9.5, 12, 'Order filters'], [1, 9.5, 12.5, 'API endpoints'], [2, 9.5, 12, 'UI states'], [3, 9.5, 12, 'Review'], [4, 9.5, 12, 'Shipped']];
const STARS = Array.from({length: 18}, (_, i) => ({x: random(`sx${i}`) * 92 + 4, y: random(`sy${i}`) * 70 + 15, r: 2 + random(`sr${i}`) * 2}));
const SPayoff = ({payoff, hidePayoff = false}) => {
  const f = useCurrentFrame();
  const nightP = prog(f, 70, 24);
  const x = CAL.x + CAL.gutter + 4 * colW + 8, y = yOf(18) + 3, w = colW - 16, h = yOf(H1) - yOf(18) - 6;
  return (
    <AbsoluteFill>
      <CalendarGrid at={0} />
      {DONE.map(([day, from, to, label], i) => <Block key={i} day={day} from={from} to={to} kind="done" label={label} at={10 + i * 3} f={f} />)}
      {/* Friday night block: the one place the night colour appears */}
      <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 14, overflow: 'hidden', opacity: nightP, transform: `scale(${0.9 + 0.1 * nightP})`, background: `linear-gradient(160deg, ${C.night2}, ${C.night})`, boxShadow: `0 20px 50px rgba(22,21,58,${0.35 * nightP})`}}>
        {STARS.map((s, i) => <div key={i} style={{position: 'absolute', left: `${s.x}%`, top: `${s.y}%`, width: s.r, height: s.r, borderRadius: s.r, background: '#fff', opacity: 0.5 + 0.4 * Math.sin(f / 10 + i)}} />)}
        <div style={{position: 'absolute', right: 26, top: 22, width: 44, height: 44, borderRadius: '50%', boxShadow: `10px 6px 0 0 ${C.moon}`}} />
        <div style={{position: 'absolute', left: 20, bottom: 20, fontFamily: HEAD, fontWeight: 700, fontSize: 32, color: '#fff'}}>Friday night</div>
      </div>
      {!hidePayoff && (
        <Enter at={100} style={{position: 'absolute', left: CAL.x + CAL.gutter + 40, top: yOf(13.3)}}>
          <div style={{fontFamily: HEAD, fontWeight: 700, fontSize: 64, color: C.ink, letterSpacing: -1.5, background: C.card, border: `1px solid ${C.line}`, borderRadius: 20, padding: '22px 40px', boxShadow: '0 24px 60px rgba(40,30,20,0.18)'}}>{payoff}</div>
        </Enter>
      )}
    </AbsoluteFill>
  );
};

// 9. CTA: one next action.
const SCta = ({ctaCommand}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f, fps, config: {damping: 14, stiffness: 140}});
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 30, paddingBottom: 60}}>
      <div style={{transform: `scale(${s})`}}><Logo size={120} /></div>
      <Enter at={8}><div style={{fontFamily: HEAD, fontWeight: 700, fontSize: 104, letterSpacing: -3, color: C.ink}}>Friday<span style={{color: C.night2}}>Night</span></div></Enter>
      <Enter at={18}>
        <div style={{fontFamily: MONO, fontSize: 30, color: T.text, background: T.bg, borderRadius: 16, padding: '20px 32px', boxShadow: '0 24px 50px rgba(22,21,58,0.3)'}}>
          <Typed text={ctaCommand} at={26} perChar={0.8} />
        </div>
      </Enter>
      <Enter at={70}><div style={{fontFamily: SANS, fontSize: 28, color: C.muted}}>or as Claude Code plugins: <span style={{fontFamily: MONO, color: C.ink}}>fridaynight</span>, <span style={{fontFamily: MONO, color: C.ink}}>fridaynight-web</span>, …</div></Enter>
    </AbsoluteFill>
  );
};

// ---------- captions: one cue list in global frames (≤2 lines, ≤42 chars per line) ----------
const Captions = ({cues}) => {
  const f = useCurrentFrame();
  const cue = cues.find(([a, b]) => f >= a && f < b);
  if (!cue) return null;
  const [a, b, text] = cue;
  const p = Math.min(prog(f, a, 8), 1 - prog(f, b - 6, 6, EXIT));
  return (
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 48, display: 'flex', justifyContent: 'center', opacity: p}}>
      <div style={{background: C.ink, color: '#fff', borderRadius: 12, padding: '12px 26px', fontFamily: SANS, fontWeight: 500, fontSize: 34, textAlign: 'center', whiteSpace: 'pre-line', lineHeight: 1.35}}>{text}</div>
    </div>
  );
};

// ---------- timeline ----------
// Story arc: problem + stakes 17%, solution 8%, how it works 52%, payoff + CTA 23%.
export const TIMELINE = [
  [SWeek, 420], [SMeet, 210], [SInstall, 300], [SFlow, 480], [SPacks, 270], [SAgents, 300], [SPayoff, 270], [SCta, 240],
];
const TOTAL = TIMELINE.reduce((a, [, d]) => a + d, 0);
const at = (i) => TIMELINE.slice(0, i).reduce((a, [, d]) => a + d, 0);
export const CUES = [
  [20, 130, 'Your AI agent is powerful.'],
  [140, 250, 'But every week, it starts from zero.'],
  [260, at(1) - 4, 'And Friday night turns into overtime.'],
  [at(1) + 26, at(2) - 4, 'FridayNight gives your agents\none shared workflow.'],
  [at(2) + 20, at(3) - 4, 'Install it once.\nCore is always included.'],
  [at(3) + 20, at(3) + 210, 'Every step is a skill.'],
  [at(3) + 220, at(4) - 4, 'Nothing moves on\nuntil the checks pass.'],
  [at(4) + 20, at(5) - 4, '60 skills in 9 packs.\nInstall only what you need.'],
  [at(5) + 20, at(6) - 4, 'Specialist agents. Autopilot runs\nyour plan phase by phase.'],
  [at(6) + 20, at(7) - 4, 'Shipped by Friday.\nThe evening is yours.'],
  [at(7) + 90, TOTAL - 2, 'Try it on your next project.'],
];

export const schema = z.object({tagline: z.string(), payoff: z.string(), ctaCommand: z.string()});
const defaultProps = {
  tagline: 'One shared workflow for your AI coding agents.',
  payoff: 'All done. Evening off.',
  ctaCommand: 'node bin/fridaynight.mjs install --target . --packs core,web',
};

const KitIntro = (props) => {
  let from = 0;
  return (
    <AbsoluteFill>
      <Paper />
      {TIMELINE.map(([Comp, d], i) => {
        const el = <Sequence key={i} from={from} durationInFrames={d}><Scene duration={d}><Comp {...props} /></Scene></Sequence>;
        from += d;
        return el;
      })}
      <Captions cues={CUES} />
    </AbsoluteFill>
  );
};

// README poster: the payoff week with the title over it.
const Poster = (props) => (
  <AbsoluteFill>
    <Paper />
    <Sequence from={-160}><SPayoff {...props} hidePayoff /></Sequence>
    <AbsoluteFill style={{background: 'linear-gradient(90deg, rgba(247,242,234,0.96) 0%, rgba(247,242,234,0.9) 55%, rgba(247,242,234,0) 80%)'}} />
    <div style={{position: 'absolute', left: 170, top: 300}}>
      <Logo size={110} />
      <div style={{fontFamily: HEAD, fontWeight: 700, fontSize: 120, letterSpacing: -4, color: C.ink, marginTop: 30}}>Friday<span style={{color: C.night2}}>Night</span></div>
      <div style={{fontFamily: SANS, fontSize: 38, color: C.muted, marginTop: 10}}>{props.tagline}</div>
      <div style={{display: 'inline-flex', alignItems: 'center', gap: 16, marginTop: 44, background: C.ink, color: '#fff', borderRadius: 999, padding: '14px 30px 14px 16px', fontFamily: SANS, fontSize: 30, fontWeight: 600}}>
        <div style={{width: 48, height: 48, borderRadius: 24, background: C.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, paddingLeft: 3}}>▶</div>
        Watch the intro · {Math.floor(TOTAL / 30 / 60)}:{String(Math.round(TOTAL / 30) % 60).padStart(2, '0')}
      </div>
    </div>
  </AbsoluteFill>
);

const Root = () => (
  <>
    <Composition id="KitIntro" component={KitIntro} durationInFrames={TOTAL} fps={30} width={1920} height={1080} schema={schema} defaultProps={defaultProps} />
    <Composition id="Poster" component={Poster} durationInFrames={150} fps={30} width={1920} height={1080} schema={schema} defaultProps={defaultProps} />
  </>
);
registerRoot(Root);

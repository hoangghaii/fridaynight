import React from 'react';
import {loadFont as loadFiraSans} from '@remotion/google-fonts/FiraSans';
import {loadFont as loadFiraCode} from '@remotion/google-fonts/FiraCode';
import {loadFont as loadJetBrains} from '@remotion/google-fonts/JetBrainsMono';
import {registerRoot, Composition, AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig, interpolate, spring, Easing} from 'remotion';

// ---------- design tokens ----------
// Friday night palette: dusk-to-night sky, neon pink/violet signage, warm amber window light.
const C = {
  bg: '#0b0d26', panel: 'rgba(22, 20, 58, 0.78)', panel2: 'rgba(40, 32, 90, 0.6)', border: 'rgba(255, 255, 255, 0.14)',
  text: '#fbf7ff', muted: '#b9b4dc', accent: '#ff4fa3', accent2: '#8b6cff', cyan: '#46e0ff', green: '#4ade80', amber: '#ffb547', red: '#ff6b8a',
};
// Code surfaces stay dark (real terminals), with their own palette.
const T = {bg: '#11152a', bar: '#1b2038', border: '#2a3157', text: '#eef1ff', muted: '#a0a8cc', green: '#4ade80', accent: '#9aa8ff', amber: '#fbbf24'};
const SHADOW = '0 18px 50px rgba(5, 4, 30, 0.55)';
const GLOW = (c, r = 18) => `0 0 ${r}px ${c}, 0 0 ${r * 2.5}px ${c}66`;
const {fontFamily: FIRA_SANS} = loadFiraSans('normal', {weights: ['400', '500', '600', '700', '800'], subsets: ['latin', 'latin-ext', 'vietnamese']});
const {fontFamily: FIRA_CODE} = loadFiraCode('normal', {weights: ['400', '500', '600', '700'], subsets: ['latin', 'latin-ext']});
// Fira Code has no Vietnamese glyphs; JetBrains Mono fills only those characters.
const {fontFamily: JB_MONO} = loadJetBrains('normal', {weights: ['400', '500', '700'], subsets: ['latin', 'vietnamese']});
const SANS = `"${FIRA_SANS}", sans-serif`;
const MONO = `"${FIRA_CODE}", "${JB_MONO}", monospace`;
const EASE = Easing.bezier(0.22, 1, 0.36, 1);
const FADE = 12;

// ---------- helpers (pure functions of frame) ----------
const prog = (f, start, dur) => interpolate(f, [start, start + dur], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE});
const typed = (text, f, start, perChar = 1.5) => text.slice(0, Math.max(0, Math.min(text.length, Math.floor((f - start) / perChar))));
const typingDone = (text, start, perChar = 1.5) => start + text.length * perChar;

const Enter = ({at = 0, dur = 18, dy = 28, dx = 0, children, style}) => {
  const f = useCurrentFrame();
  const p = prog(f, at, dur);
  return <div style={{opacity: p, transform: `translate(${(1 - p) * dx}px, ${(1 - p) * dy}px)`, ...style}}>{children}</div>;
};

const Scene = ({duration, children}) => {
  const f = useCurrentFrame();
  const opacity = Math.min(prog(f, 0, FADE), 1 - prog(f, duration - FADE, FADE));
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

const mix = (a, b, k) => {
  const h = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [h(a), h(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
};
const rand = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const hex2 = (n) => Math.round(n).toString(16).padStart(2, '0');
const STARS = Array.from({length: 90}, (_, i) => ({x: rand(i) * 100, y: rand(i + 500) * 55, r: 1 + rand(i + 900) * 2.2, tw: rand(i + 1300) * 6.28}));
const BUILDINGS = Array.from({length: 26}, (_, i) => ({w: 60 + rand(i + 40) * 70, h: 120 + rand(i + 80) * 240}));

// `t` runs from 0 (Friday 17:00, sunset) to 1 (Friday night). Driven by the global frame, so all scenes share one sky.
const Background = ({t: fixed}) => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const t = fixed ?? Math.min(1, f / (durationInFrames * 0.7));
  const top = mix('#3b2a78', '#05061a', t), mid = mix('#c4507e', '#14123d', t), low = mix('#ffad5c', '#3a1a5c', t);
  const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'};
  return (
    <AbsoluteFill style={{background: `linear-gradient(180deg, ${top} 0%, ${mid} 55%, ${low} 100%)`}}>
      {/* setting sun, then the moon */}
      <div style={{position: 'absolute', left: '72%', top: `${62 + t * 40}%`, width: 260, height: 260, borderRadius: 130, background: 'radial-gradient(circle, #ffd27a 0%, #ff8a5c 55%, transparent 72%)', opacity: Math.max(0, 1 - t * 1.2)}} />
      <div style={{position: 'absolute', left: '58%', top: '4%', width: 72, height: 72, borderRadius: 36, background: 'radial-gradient(circle at 38% 38%, #fff8e6, #f3e3b8 60%, #d9c590)', boxShadow: '0 0 60px #fff3c866, 0 0 140px #c9b4ff33', opacity: interpolate(t, [0.35, 0.75], [0, 1], clamp)}} />
      {STARS.map((s, i) => (
        <div key={i} style={{position: 'absolute', left: `${s.x}%`, top: `${s.y}%`, width: s.r, height: s.r, borderRadius: s.r, background: '#ffffff', opacity: interpolate(t, [0.25, 0.8], [0, 1], clamp) * (0.45 + 0.4 * Math.sin(f / 18 + s.tw))}} />
      ))}
      {/* soft neon haze */}
      <AbsoluteFill style={{background: `radial-gradient(900px 500px at 15% 85%, ${C.accent}${hex2(20 + t * 30)} 0%, transparent 65%), radial-gradient(900px 500px at 85% 80%, ${C.accent2}${hex2(18 + t * 30)} 0%, transparent 65%)`}} />
      {/* skyline: windows switch on as the evening goes on */}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 380, display: 'flex', alignItems: 'flex-end', gap: 4, opacity: 0.55}}>
        {BUILDINGS.map((b, i) => (
          <div key={i} style={{width: b.w, height: b.h, background: mix('#2a1b4d', '#090a20', t), borderRadius: '3px 3px 0 0', display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start', gap: 8, padding: 10}}>
            {Array.from({length: Math.floor(b.h / 34) * 2}, (_, j) => (
              <div key={j} style={{width: 9, height: 12, borderRadius: 1, background: rand(i * 50 + j) < 0.15 + t * 0.55 ? (rand(i * 7 + j) < 0.8 ? C.amber : C.cyan) : 'transparent', opacity: 0.85}} />
            ))}
          </div>
        ))}
      </div>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, transparent 55%, rgba(5,4,24,0.55) 100%)'}} />
    </AbsoluteFill>
  );
};

// Friday clock in the corner: 17:00 to 21:30 over the video.
const Clock = () => {
  const f = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const mins = 17 * 60 + Math.round((f / durationInFrames) * 270);
  const hh = String(Math.floor(mins / 60)).padStart(2, '0'), mm = String(mins % 60).padStart(2, '0');
  return (
    <div style={{position: 'absolute', top: 40, right: 56, fontFamily: MONO, fontSize: 24, color: C.text, background: 'rgba(10,8,34,0.55)', border: `1px solid ${C.border}`, borderRadius: 999, padding: '8px 20px', fontVariantNumeric: 'tabular-nums'}}>
      <span style={{color: C.amber}}>●</span> Thứ Sáu {hh}:{mm}
    </div>
  );
};

const Caption = ({text, at = 15}) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 16);
  return (
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 56, display: 'flex', justifyContent: 'center', opacity: p, transform: `translateY(${(1 - p) * 16}px)`}}>
      <div style={{background: 'rgba(12,10,40,0.82)', border: `1px solid ${C.border}`, boxShadow: SHADOW, borderRadius: 14, padding: '14px 28px', color: C.text, fontFamily: SANS, fontSize: 34, maxWidth: 1500, textAlign: 'center'}}>{text}</div>
    </div>
  );
};

const Heading = ({kicker, title, at = 0, align = 'left', size = 64}) => (
  <Enter at={at} style={{textAlign: align}}>
    {kicker && <div style={{fontFamily: MONO, color: C.accent, fontSize: 26, fontWeight: 600, letterSpacing: 2, marginBottom: 12, textShadow: GLOW(C.accent + '88', 10)}}>{kicker}</div>}
    <div style={{fontFamily: SANS, color: C.text, fontSize: size, fontWeight: 800, lineHeight: 1.1}}>{title}</div>
  </Enter>
);

const Logo = ({size = 120}) => (
  <div style={{width: size, height: size, borderRadius: size * 0.26, background: `linear-gradient(135deg, ${C.accent}, ${C.accent2})`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: GLOW(C.accent + '99', 24)}}>
    <span style={{fontFamily: MONO, fontWeight: 700, color: '#ffffff', fontSize: size * 0.4}}>FN</span>
  </div>
);

const Cursor = () => {
  const f = useCurrentFrame();
  return <span style={{display: 'inline-block', width: '0.55em', height: '1.05em', background: T.text, verticalAlign: 'text-bottom', opacity: Math.floor(f / 15) % 2 ? 0 : 0.85, marginLeft: 2}} />;
};

// ---------- laptop ----------
// Three-quarter view of a thin-bezel laptop: seen from slightly above, turned toward the scene's text (`ry` > 0 faces right).
// The angle is static on purpose: slow sub-pixel motion makes text snap and judder.
const Laptop = ({width = 1000, title = 'zsh', app = 'Terminal', time = 'Thứ Sáu 17:05', ry = 20, rx = -12, children}) => {
  const lidH = Math.round(width * 0.64), deckW = Math.round(width * 1.0), deckD = Math.round(width * 0.5);
  const keys = Array.from({length: 5 * 14});
  return (
    <div style={{perspective: 2600, perspectiveOrigin: '50% 20%'}}>
    <div style={{position: 'relative', width, height: lidH + 40, transformStyle: 'preserve-3d', transform: `translateY(-${Math.round(width * 0.11)}px) rotateX(${rx}deg) rotateY(${ry}deg)`}}>
      {/* base deck: lies flat toward the viewer from the hinge */}
      <div style={{position: 'absolute', top: lidH, left: (width - deckW) / 2, width: deckW, height: deckD, transformOrigin: 'top center', transform: 'rotateX(90deg)', borderRadius: '6px 6px 26px 26px', background: 'linear-gradient(180deg, #c9ced8 0%, #dfe3ea 40%, #b9bec9 100%)', boxShadow: 'inset 0 2px 0 #f4f6fa, 0 0 0 1px #8e94a3', padding: `${Math.round(deckD * 0.08)}px ${Math.round(deckW * 0.07)}px 0`}}>
        <div style={{display: 'grid', gridTemplateColumns: 'repeat(14, 1fr)', gap: 6, padding: 10, borderRadius: 10, background: '#1c1e26'}}>
          {keys.map((_, i) => <div key={i} style={{height: Math.round(deckD * 0.07), borderRadius: 4, background: '#2c2f3a', boxShadow: `inset 0 -2px 0 #15171d, 0 0 6px ${C.accent}22`}} />)}
        </div>
        <div style={{width: '42%', height: Math.round(deckD * 0.34), margin: `${Math.round(deckD * 0.06)}px auto 0`, borderRadius: 12, background: 'linear-gradient(180deg, #d3d7df, #c3c8d2)', boxShadow: 'inset 0 0 0 1px #a9aebb'}} />
      </div>
      {/* lid: aluminium rim + black glass bezel, leaning back a little */}
      <div style={{position: 'absolute', top: 0, left: 0, transformOrigin: 'bottom center', transform: 'rotateX(-6deg)', width, height: lidH, borderRadius: 22, padding: 2, background: 'linear-gradient(180deg, #e9ecf2, #b7bcc8 50%, #9aa0ae)', boxShadow: '0 40px 90px rgba(5,4,30,0.6)'}}>
        <div style={{width: '100%', height: '100%', borderRadius: 20, background: '#050608', padding: '14px 14px 16px', position: 'relative'}}>
          <div style={{position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)', width: 110, height: 18, background: '#050608', borderRadius: '0 0 10px 10px', zIndex: 3, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <div style={{width: 7, height: 7, borderRadius: 4, background: '#1c2a3a', boxShadow: 'inset 0 0 2px #4a6a8a'}} />
          </div>
          {/* screen: wallpaper, menu bar, app window */}
          <div style={{width: '100%', height: '100%', borderRadius: 8, overflow: 'hidden', position: 'relative', background: 'radial-gradient(700px 450px at 10% 0%, #6a4cff 0%, transparent 65%), radial-gradient(700px 450px at 100% 100%, #ff4fa3 0%, transparent 65%), radial-gradient(600px 400px at 90% 0%, #ffb547 0%, transparent 60%), #2b1f6b', display: 'flex', flexDirection: 'column'}}>
            <div style={{height: 28, background: 'rgba(255,255,255,0.35)', display: 'flex', alignItems: 'center', padding: '0 16px', gap: 22, fontFamily: SANS, fontSize: 14, color: '#151a3d'}}>
              <span style={{fontWeight: 700}}>●</span><span style={{fontWeight: 700}}>{app}</span><span>File</span><span>Edit</span><span>View</span><span>Window</span>
              <span style={{marginLeft: 'auto', fontVariantNumeric: 'tabular-nums'}}>{time}</span>
            </div>
            <div style={{flex: 1, margin: '16px 20px 20px', borderRadius: 11, overflow: 'hidden', background: T.bg, border: `1px solid ${T.border}`, boxShadow: '0 20px 40px rgba(20,20,80,0.35)', display: 'flex', flexDirection: 'column'}}>
              <div style={{height: 36, background: T.bar, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 8, borderBottom: `1px solid ${T.border}`}}>
                {['#ff5f57', '#febc2e', '#28c840'].map((c) => <div key={c} style={{width: 12, height: 12, borderRadius: 6, background: c}} />)}
                <div style={{flex: 1, textAlign: 'center', fontFamily: SANS, fontSize: 15, color: T.muted, marginRight: 50}}>{title}</div>
              </div>
              <div style={{flex: 1, padding: '18px 22px', fontFamily: MONO, fontSize: Math.round(width * 0.02), lineHeight: 1.6, color: T.text, overflow: 'hidden', whiteSpace: 'pre'}}>{children}</div>
            </div>
            <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(118deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.02) 28%, transparent 45%)', pointerEvents: 'none'}} />
          </div>
        </div>
      </div>
    </div>
    </div>
  );
};

const PromptLine = ({prompt = '$', text, start, perChar = 1.5, color = T.green}) => {
  const f = useCurrentFrame();
  if (f < start - 4) return null;
  const shown = typed(text, f, start, perChar);
  const typing = f < typingDone(text, start, perChar) + 20;
  return <div><span style={{color}}>{prompt} </span>{shown}{typing && <Cursor />}</div>;
};

const OutLine = ({at, children, color = T.muted}) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 10);
  if (f < at) return null;
  return <div style={{opacity: p, color}}>{children}</div>;
};

// ---------- scenes ----------
const S1Intro = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - 5, fps, config: {damping: 14, stiffness: 120}});
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 34}}>
      <div style={{transform: `scale(${s})`}}><Logo size={150} /></div>
      <Enter at={20}><div style={{fontFamily: SANS, fontSize: 112, fontWeight: 800, letterSpacing: -2, color: '#fff0f8', textShadow: GLOW(C.accent, 22)}}>FridayNight</div></Enter>
      <Enter at={36}><div style={{fontFamily: SANS, fontSize: 40, color: C.text}}>Kit lo phần việc lặp lại. Bạn tận hưởng tối thứ Sáu.</div></Enter>
      <Enter at={46}><div style={{fontFamily: SANS, fontSize: 30, color: C.muted}}>Skill, agent và workflow dùng chung cho AI coding agent</div></Enter>
      <div style={{display: 'flex', gap: 18}}>
        {['Claude Code', 'Codex'].map((t, i) => (
          <Enter key={t} at={55 + i * 8}>
            <div style={{fontFamily: MONO, fontSize: 26, fontWeight: 500, color: C.accent, border: `1px solid ${C.border}`, background: C.panel, boxShadow: SHADOW, borderRadius: 999, padding: '10px 26px'}}>{t}</div>
          </Enter>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const S2Problem = () => {
  const items = [
    ['↺', 'Mỗi dự án phải dạy lại AI từ đầu'],
    ['?', 'Prompt rời rạc, kết quả khó đoán'],
    ['✕', 'Báo "xong" mà chưa chạy test'],
  ];
  return (
    <AbsoluteFill style={{padding: '0 160px 120px', justifyContent: 'center'}}>
      <Heading kicker="CẢ TUẦN QUA" title="AI agent mạnh, nhưng thiếu quy trình chung" />
      <div style={{display: 'flex', gap: 36, marginTop: 80}}>
        {items.map(([icon, text], i) => (
          <Enter key={text} at={25 + i * 14} style={{flex: 1}}>
            <div style={{background: C.panel, border: `1px solid ${C.border}`, boxShadow: SHADOW, borderRadius: 22, padding: 44, height: 300}}>
              <div style={{width: 70, height: 70, borderRadius: 35, background: `${C.red}26`, color: C.red, fontSize: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 700}}>{icon}</div>
              <div style={{fontFamily: SANS, fontSize: 36, color: C.text, marginTop: 30, lineHeight: 1.3}}>{text}</div>
            </div>
          </Enter>
        ))}
      </div>
      <Caption text="Thứ Sáu rồi mà việc vẫn chưa xong, vì agent lại bắt đầu từ con số 0." at={70} />
    </AbsoluteFill>
  );
};

const INSTALL_CMD = 'node bin/fridaynight.mjs install --target . --packs core,web,motion';
const S3Install = () => {
  const done = typingDone(INSTALL_CMD, 30);
  const out = [
    [T.green, '✓ 41 skills   → .claude/skills  .agents/skills'],
    [T.green, '✓ 8 agents    → scout, planner, tester, code-reviewer…'],
    [T.green, '✓ hooks       → .claude/settings.json  .codex/hooks.json'],
    [T.green, '✓ CLAUDE.md + AGENTS.md (khối fridaynight)'],
    [T.green, '✓ manifest    → .fridaynight/manifest.json'],
    [T.accent, 'Cài lại an toàn · gỡ cài đặt giữ file bạn đã sửa'],
  ];
  return (
    <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 90px 60px', gap: 60}}>
      <Enter at={0} dy={40}>
        <Laptop width={860} title="~/my-app — zsh" time="Thứ Sáu 17:10">
          <PromptLine prompt="$" text={INSTALL_CMD} start={30} />
          <div style={{height: 12}} />
          {out.map(([color, text], i) => <OutLine key={text} at={done + 16 + i * 16} color={color}>{text}</OutLine>)}
        </Laptop>
      </Enter>
      <div style={{flex: 1}}>
        <Heading kicker="BƯỚC 1 · CÀI ĐẶT" title={<>Cài một lần<br />cho cả dự án</>} at={10} size={58} />
        <Enter at={40}><div style={{fontFamily: SANS, fontSize: 32, color: C.muted, marginTop: 30, lineHeight: 1.5}}>Chọn pack cần dùng. <span style={{color: C.text}}>core</span> luôn có. Codex và Claude cùng nhận skill, agent, hook.</div></Enter>
      </div>
      <Caption text="Kit chép file thật vào dự án và ghi manifest để update/uninstall an toàn." at={done + 40} />
    </AbsoluteFill>
  );
};

const STEPS = [
  {cmd: '/fnkit-plan thêm bộ lọc trạng thái cho trang đơn hàng', out: '● Đã viết plans/…-order-filter/plan.md + 3 phase', name: 'Plan', desc: 'Plan + phase, có tiêu chí chấp nhận'},
  {cmd: '/fnkit-implement', out: '● Phase 1/3 xong · tick todo sau khi kiểm chứng', name: 'Implement', desc: 'Code theo từng phase của plan'},
  {cmd: '/fnkit-test', out: '● test ✓  type-check ✓  build ✓', name: 'Test', desc: 'Chạy lệnh thật, đọc output thật'},
  {cmd: '/fnkit-review', out: '● 0 lỗi nghiêm trọng · sẵn sàng bàn giao', name: 'Review', desc: 'Tìm lỗi trước khi bàn giao'},
];
const STEP_START = 30, STEP_LEN = 125;
const S4Workflow = () => {
  const f = useCurrentFrame();
  const active = Math.min(STEPS.length - 1, Math.max(0, Math.floor((f - STEP_START) / STEP_LEN)));
  return (
    <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 100px', gap: 130}}>
      <Enter at={0} dy={40}>
        <Laptop width={840} title="claude — my-app" app="Terminal" time="Thứ Sáu 17:45">
          <div style={{color: T.muted, marginBottom: 10}}>✻ Claude Code · FridayNight</div>
          {STEPS.map((s, i) => {
            const start = STEP_START + i * STEP_LEN;
            return (
              <div key={s.cmd} style={{marginBottom: 8}}>
                <PromptLine prompt=">" text={s.cmd} start={start} perChar={1.2} color={T.accent} />
                <OutLine at={typingDone(s.cmd, start, 1.2) + 18} color={T.green}>{s.out}</OutLine>
              </div>
            );
          })}
        </Laptop>
      </Enter>
      <div style={{flex: 1}}>
        <Heading kicker="BƯỚC 2 · WORKFLOW" title={<>Từ ý tưởng<br />đến bàn giao</>} at={10} size={58} />
        <div style={{marginTop: 40, position: 'relative'}}>
          {STEPS.map((s, i) => {
            const start = STEP_START + i * STEP_LEN;
            const on = prog(f, start, 15);
            const isDone = f > start + STEP_LEN - 10 && i < STEPS.length - 1 || (i === STEPS.length - 1 && f > start + STEP_LEN - 20);
            const isActive = i === active && !isDone;
            const color = isDone ? C.green : isActive ? C.accent : C.border;
            return (
              <div key={s.name} style={{display: 'flex', gap: 24, alignItems: 'flex-start', marginBottom: 22, opacity: 0.35 + on * 0.65}}>
                <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
                  <div style={{width: 58, height: 58, borderRadius: 29, border: `3px solid ${color}`, background: isActive ? `${C.accent}22` : C.panel, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 700, fontSize: 26, color: isDone ? C.green : C.text, boxShadow: isActive ? `0 0 ${14 + Math.sin(f / 8) * 8}px ${C.accent}88` : 'none'}}>{isDone ? '✓' : i + 1}</div>
                  {i < STEPS.length - 1 && <div style={{width: 3, height: 40, background: C.border, marginTop: 6, position: 'relative'}}><div style={{position: 'absolute', inset: 0, background: C.green, transform: `scaleY(${prog(f, start + STEP_LEN - 12, 14)})`, transformOrigin: 'top'}} /></div>}
                </div>
                <div style={{paddingTop: 6}}>
                  <div style={{fontFamily: SANS, fontSize: 36, fontWeight: 700, color: C.text}}>{s.name}</div>
                  <div style={{fontFamily: SANS, fontSize: 26, color: C.muted, marginTop: 2}}>{s.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <Caption text="Mỗi bước là một skill. Chỉ qua bước tiếp khi kiểm chứng đã pass." at={40} />
    </AbsoluteFill>
  );
};

const PACKS = [
  ['core', 20, 'Plan, implement, debug, fix, test, review, research', true],
  ['web', 16, 'Frontend, UI/UX, design, Three.js, test trình duyệt'],
  ['backend-data', 6, 'Backend, database, auth, thanh toán, Postgres'],
  ['platform', 3, 'DevOps, mobile, Shopify'],
  ['documents', 5, 'DOCX, PDF, PPTX, XLSX, sơ đồ HTML/SVG', false, true],
  ['ai-media', 3, 'Gemini, xử lý ảnh, âm thanh, video'],
  ['motion', 5, 'Render video bằng Remotion và Manim'],
  ['quality', 1, 'TDD khi bạn chọn'],
  ['orchestration', 1, 'Autopilot chạy plan theo từng phase'],
];
const S5Skills = () => {
  const f = useCurrentFrame();
  const count = Math.round(interpolate(f, [20, 110], [0, 60], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE}));
  return (
    <AbsoluteFill style={{padding: '90px 140px'}}>
      <div style={{display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between'}}>
        <Heading kicker="BƯỚC 3 · CHỌN SKILL" title="Chỉ cài thứ bạn cần" />
        <Enter at={15}><div style={{fontFamily: SANS, color: C.text, fontSize: 40, textAlign: 'right'}}><span style={{fontSize: 96, fontWeight: 800, color: '#fff0f8', textShadow: GLOW(C.accent, 18)}}>{count}</span> skill · 9 pack</div></Enter>
      </div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 26, marginTop: 50}}>
        {PACKS.map(([name, n, desc, always, isNew], i) => (
          <Enter key={name} at={30 + i * 7} dy={24}>
            <div style={{background: always ? `linear-gradient(135deg, ${C.accent}33, ${C.accent2}33), rgba(22,20,58,0.85)` : C.panel, border: `1px solid ${always ? C.accent : C.border}`, boxShadow: SHADOW, borderRadius: 18, padding: '24px 28px', height: 150}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
                <div style={{fontFamily: MONO, fontSize: 30, color: C.text, fontWeight: 700}}>{name}</div>
                <div style={{fontFamily: SANS, fontSize: 22, color: C.muted}}>{n} skill</div>
                {always && <div style={{marginLeft: 'auto', fontFamily: SANS, fontSize: 18, color: C.accent, border: `1px solid ${C.accent}`, borderRadius: 999, padding: '2px 12px'}}>luôn cài</div>}
                {isNew && <div style={{marginLeft: 'auto', fontFamily: SANS, fontSize: 18, color: C.amber, border: `1px solid ${C.amber}`, borderRadius: 999, padding: '2px 12px'}}>mới</div>}
              </div>
              <div style={{fontFamily: SANS, fontSize: 25, color: C.muted, marginTop: 14, lineHeight: 1.35}}>{desc}</div>
            </div>
          </Enter>
        ))}
      </div>
      <Caption text="Dùng --packs để chọn; không có --packs thì cài tất cả." at={120} />
    </AbsoluteFill>
  );
};

const AGENTS = ['scout', 'researcher', 'planner', 'tester', 'code-reviewer', 'debugger', 'database-admin', 'ui-ux-designer', 'security-reviewer'];
const PHASES = ['Phase 1 · Data model', 'Phase 2 · API + UI', 'Phase 3 · Kiểm chứng'];
const S6Agents = () => {
  const f = useCurrentFrame();
  const AP = '/autopilot plans/…-order-filter';
  const apDone = typingDone(AP, 110, 1.2);
  const phaseLen = 55;
  const progress = interpolate(f, [apDone + 10, apDone + 10 + phaseLen * 3], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{flexDirection: 'row', alignItems: 'center', padding: '0 130px 120px', gap: 80}}>
      <div style={{flex: 1}}>
        <Heading kicker="SUBAGENT" title="Mỗi vai trò một agent" />
        <div style={{display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 50}}>
          {AGENTS.map((a, i) => (
            <Enter key={a} at={20 + i * 6} dy={18}>
              <div style={{fontFamily: MONO, fontSize: 28, fontWeight: 500, color: C.text, background: C.panel, border: `1px solid ${C.border}`, boxShadow: SHADOW, borderRadius: 14, padding: '14px 22px'}}><span style={{color: C.accent2}}>◆ </span>{a}</div>
            </Enter>
          ))}
        </div>
        <Enter at={80}><div style={{fontFamily: SANS, fontSize: 30, color: C.muted, marginTop: 40, lineHeight: 1.5}}>Việc lớn được chia cho scout, planner, tester, reviewer… mỗi agent chạy model hợp vai trò.</div></Enter>
      </div>
      <Enter at={95} dx={40} dy={0} style={{flex: 1}}>
        <div style={{background: T.bg, border: `1px solid ${T.border}`, boxShadow: '0 30px 70px rgba(5,4,30,0.6)', borderRadius: 22, padding: 40, fontFamily: MONO, fontSize: 26, color: T.text}}>
          <PromptLine prompt=">" text={AP} start={110} perChar={1.2} color={T.accent} />
          <div style={{marginTop: 28}}>
            {PHASES.map((p, i) => {
              const s = apDone + 10 + i * phaseLen;
              const d = f >= s + phaseLen;
              const run = f >= s && !d;
              const stage = ['implement', 'test', 'review'][Math.min(2, Math.floor(((f - s) / phaseLen) * 3))];
              return (
                <div key={p} style={{display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16, color: d ? T.green : run ? T.text : T.muted}}>
                  <span style={{width: 30}}>{d ? '✓' : run ? '▶' : '○'}</span>
                  <span style={{flex: 1}}>{p}</span>
                  <span style={{fontSize: 22, color: d ? T.green : T.amber}}>{d ? 'commit' : run ? stage : ''}</span>
                </div>
              );
            })}
          </div>
          <div style={{height: 14, background: T.bar, borderRadius: 7, marginTop: 20, overflow: 'hidden'}}>
            <div style={{height: '100%', width: `${progress * 100}%`, background: `linear-gradient(90deg, ${T.accent}, ${T.green})`}} />
          </div>
        </div>
      </Enter>
      <Caption text="Autopilot chạy plan từng phase: implement → test → review, bạn duyệt rồi mới commit." at={130} />
    </AbsoluteFill>
  );
};

const BENEFITS = [
  ['Quy trình nhất quán', 'plan → implement → test → review cho mọi việc'],
  ['Một kit, hai host', 'Cùng skill và agent cho Claude Code và Codex'],
  ['Cài đặt an toàn', 'Manifest, cài lại idempotent, gỡ không mất file bạn sửa'],
  ['Xong là xong thật', 'Chạy test, type-check, build thật trước khi báo xong'],
];
const S7Benefits = () => (
  <AbsoluteFill style={{padding: '0 160px 40px', justifyContent: 'center'}}>
    <Heading kicker="VÌ SAO DÙNG" title="Xong việc đúng giờ, không lo thứ Hai" />
    <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 30, marginTop: 60}}>
      {BENEFITS.map(([t, d], i) => (
        <Enter key={t} at={20 + i * 12}>
          <div style={{display: 'flex', gap: 24, background: C.panel, border: `1px solid ${C.border}`, boxShadow: SHADOW, borderRadius: 20, padding: 34}}>
            <div style={{width: 56, height: 56, minWidth: 56, borderRadius: 28, background: `${C.green}22`, color: C.green, fontSize: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 700}}>✓</div>
            <div>
              <div style={{fontFamily: SANS, fontSize: 36, fontWeight: 700, color: C.text}}>{t}</div>
              <div style={{fontFamily: SANS, fontSize: 27, color: C.muted, marginTop: 8, lineHeight: 1.4}}>{d}</div>
            </div>
          </div>
        </Enter>
      ))}
    </div>
  </AbsoluteFill>
);

const CTA_CMD = 'node bin/fridaynight.mjs install --target . --packs core,web';
const S8CTA = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f, fps, config: {damping: 16}});
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 36}}>
      <div style={{transform: `scale(${s})`}}><Logo size={120} /></div>
      <Enter at={10}><div style={{fontFamily: SANS, fontSize: 104, fontWeight: 800, color: '#fff0f8', letterSpacing: -1, textShadow: GLOW(C.accent, 20 + Math.sin(f / 6) * 4), opacity: f > 14 && f < 18 ? 0.55 : 1}}>FridayNight</div></Enter>
      <Enter at={18}><div style={{fontFamily: SANS, fontSize: 40, color: C.text}}>Ship ngày thứ Sáu. Vẫn kịp tận hưởng buổi tối.</div></Enter>
      <Enter at={22}>
        <div style={{fontFamily: MONO, fontSize: 32, color: T.text, background: T.bg, border: `1px solid ${T.border}`, boxShadow: '0 30px 70px rgba(5,4,30,0.6)', borderRadius: 16, padding: '22px 34px'}}>
          <PromptLine prompt="$" text={CTA_CMD} start={30} perChar={1} />
        </div>
      </Enter>
      <Enter at={90}><div style={{fontFamily: SANS, fontSize: 30, color: C.muted, background: 'rgba(12,10,40,0.78)', border: `1px solid ${C.border}`, borderRadius: 14, padding: '10px 24px'}}>Hoặc cài dạng plugin cho Claude Code: <span style={{color: C.accent, fontFamily: MONO, fontWeight: 600}}>fridaynight</span>, <span style={{color: C.accent, fontFamily: MONO, fontWeight: 600}}>fridaynight-web</span>, …</div></Enter>
    </AbsoluteFill>
  );
};

// ---------- timeline ----------
export const TIMELINE = [
  [S1Intro, 150], [S2Problem, 210], [S3Install, 360], [S4Workflow, 570],
  [S5Skills, 480], [S6Agents, 360], [S7Benefits, 300], [S8CTA, 180],
];
const TOTAL = TIMELINE.reduce((a, [, d]) => a + d, 0);

const KitIntro = () => {
  let from = 0;
  return (
    <AbsoluteFill style={{background: C.bg}}>
      <Background />
      <Clock />
      {TIMELINE.map(([Comp, d], i) => {
        const el = <Sequence key={i} from={from} durationInFrames={d}><Scene duration={d}><Comp /></Scene></Sequence>;
        from += d;
        return el;
      })}
    </AbsoluteFill>
  );
};

// README poster: the title card with a play badge.
const Poster = () => (
  <AbsoluteFill style={{background: C.bg}}>
    <Background t={0.85} />
    <S1Intro />
    <div style={{position: "absolute", left: 0, right: 0, bottom: 90, display: "flex", justifyContent: "center"}}>
      <div style={{display: "flex", alignItems: "center", gap: 18, background: "rgba(12,10,40,0.85)", border: `1px solid ${C.border}`, color: "#fff", borderRadius: 999, padding: "16px 34px 16px 18px", fontFamily: SANS, fontSize: 32, fontWeight: 600, boxShadow: SHADOW}}>
        <div style={{width: 52, height: 52, borderRadius: 26, background: `linear-gradient(135deg, ${C.accent}, ${C.accent2})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, paddingLeft: 4}}>▶</div>
        Xem video giới thiệu · 1:27
      </div>
    </div>
  </AbsoluteFill>
);
const Root = () => (
  <>
    <Composition id="KitIntro" component={KitIntro} durationInFrames={TOTAL} fps={30} width={1920} height={1080} />
    <Composition id="Poster" component={Poster} durationInFrames={150} fps={30} width={1920} height={1080} />
  </>
);
registerRoot(Root);

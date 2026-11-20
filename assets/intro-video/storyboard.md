# FridayNight intro — script & storyboard

Built with the motion pack: `fn-explainer-video` (story arc, script, captions), `fn-animation-principles` (easing, stagger, motion layers) and `fn-remotion-video` (composition, zod props, verify loop).

**Core idea (one line):** FridayNight gives your AI agents one shared workflow, so the week ends on time.
**One analogy:** the work week as a calendar. The problem fills the week with redo work and turns Friday evening into overtime; the payoff checks every day off and turns the Friday evening block into "Friday night".
**Format:** 1920x1080, 30 fps, 83 s, English, no voiceover. Captions are the script: one cue list (`CUES` in `src/index.jsx`), at most 2 lines of 42 characters.
**Style:** paper calendar (warm off-white, ink, coral for redo and overtime, green for done); the night colour and the moon appear only in the logo and the Friday night block. Space Grotesk headings, Inter body, JetBrains Mono for commands.
**Motion:** enter `cubic-bezier(0.16, 1, 0.3, 1)`, exit `cubic-bezier(0.7, 0, 0.84, 0)`, moves `cubic-bezier(0.65, 0, 0.35, 1)`; calendar blocks drop in with a damped spring; staggers of 1–3 frames. Primary: blocks and the task card; secondary: badges and output lines; ambient: slowly drifting paper dots.
**Props (zod):** `tagline`, `payoff`, `ctaCommand`.

| # | Frames | Beat | Picture | Caption |
|---|---|---|---|---|
| 1 | 0–420 | Problem + stakes (17%) | Week calendar; work blocks, then coral redo blocks Mon–Fri ("Re-explain the repo", "Prompt it again", "\"Done\", but tests never ran"); Friday's now-line runs past 18:00 and an "Overtime. Again." block fills the evening | Your AI agent is powerful. / But every week, it starts from zero. / And Friday night turns into overtime. |
| 2 | 420–630 | Solution (8%) | Logo, FridayNight, tagline, Claude Code + Codex | FridayNight gives your agents one shared workflow. |
| 3 | 630–930 | How 1 | "Install once." with a terminal running the install | Install it once. Core is always included. |
| 4 | 930–1410 | How 2 | Task card moves Plan → Implement → Test; Test fails, the card goes back to Implement, then passes Test and Review | Every step is a skill. / Nothing moves on until the checks pass. |
| 5 | 1410–1680 | How 3 | 60 skills · 9 packs grid, core marked "always in" | 60 skills in 9 packs. Install only what you need. |
| 6 | 1680–1980 | How 4 (how total 52%) | Nine agent chips; autopilot runs three phases | Specialist agents. Autopilot runs your plan phase by phase. |
| 7 | 1980–2250 | Payoff | Same calendar, every day checked; the Friday evening becomes a night block with moon and stars; "All done. Evening off." | Shipped by Friday. The evening is yours. |
| 8 | 2250–2490 | CTA (payoff + CTA 23%) | Logo, install command, plugin names | Try it on your next project. |

Poster: the payoff calendar behind the logo, name, tagline and a "Watch the intro" button.

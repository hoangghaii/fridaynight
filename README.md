# FridayNight

The kit carries the routine of planning, testing and reviewing, so working with AI agents feels like a Friday night after a long week.

Shared engineering skills, agents and workflows for Codex and Claude, with a conservative project installer. Requires Node.js 20+. Core works without API keys. Optional packs keep service and domain dependencies out of the default install.

https://github.com/user-attachments/assets/46e84e84-c971-4d4f-8c44-3c21bfa34595

```sh
npm ci
node bin/fridaynight.mjs install --target "/path/to/project" --agents codex,claude
node bin/fridaynight.mjs install --target "/path/to/project" --packs core,web --dry-run
node bin/fridaynight.mjs update --target "/path/to/project" --check
node bin/fridaynight.mjs doctor --target "/path/to/project"
node bin/fridaynight.mjs uninstall --target "/path/to/project"
```

Installation copies real files. Reinstall is idempotent. A manifest in `.fridaynight/manifest.json` records owned files, hashes and configuration fragments. Edited managed files cause a preflight conflict before installation writes anything. `update --check` previews file diffs and compares upstream commits; add `--offline` to use only pinned source. Uninstall removes unchanged owned files and preserves edits with a conflict report. Install also adds an `# fridaynight:begin`/`# fridaynight:end` block to the project's `.gitignore` (created when missing) listing `plans/`, `.fridaynight/` and every skill, agent and command the kit installed, so a public repository does not publish the kit or your plans. Files shared with your project (`CLAUDE.md`, `AGENTS.md`, `.claude/settings.json`, `.mcp.json`, `.codex/hooks.json`, `.codex/config.toml`) are not ignored. Kit files Git already tracks stay tracked; install warns and prints the `git rm -r --cached` command. Delete the block to commit the kit; uninstall removes it. Without `--packs`, install selects every pack. Re-run install with the full desired pack list to change packs; core is always included. No Git checkout is required.

| Pack | Contents |
| --- | --- |
| `core` | Research, planning, debugging, review, problem solving, documentation, MCP and skill authoring |
| `web` | Frontend, design, accessibility, browser testing, Three.js and Vercel guidance; UI UX Pro Max, landing page design and Figma design |
| `backend-data` | Backend, databases, authentication, payments and Postgres guidance |
| `platform` | DevOps, mobile and Shopify |
| `documents` | Existing DOCX, PDF, PPTX and XLSX tools, templates and schemas |
| `ai-media` | Gemini/ADK, image, audio and video tools |
| `motion` | Programmatic video: Remotion and Manim rendering, explainer and data videos, motion principles |
| `quality` | Opt-in TDD |
| `orchestration` | Claude-only plan autopilot (`/autopilot`): Codex CLI implements each phase, Claude tests, fixes and gates it |

The `web` pack includes local Python 3 search data for UI UX Pro Max and the two skills currently published by AI Design Skills. `fn-figma-designer` applies when Figma MCP is available; its companion Figma skills are separate dependencies.

Codex loads skills from `.agents/skills/`, roles from `.codex/agents/` and hooks from `.codex/hooks.json`. Claude loads `.claude/skills/`, `.claude/agents/`, aliases in `.claude/commands/` and hooks in `.claude/settings.json`. That file also sets `attribution` to empty strings so Claude Code adds no `Co-Authored-By` trailer or PR footer; a value you already set there is kept. Project instructions merge into `AGENTS.md` and `CLAUDE.md` inside an `fridaynight:begin`/`fridaynight:end` block. Edit anything outside that block freely; updates never touch it and `doctor` does not report it. If you edit inside the block, install and update keep your version without a conflict, write the latest FridayNight block to `.fridaynight/pending/<file>` and print a warning. Empty or delete the block to receive updates again. The same rule applies to the `.codex/config.toml` block. Review and trust the project and hooks in your host before execution. MCP examples are optional templates; no server is enabled by default.

### Git templates

The kit installs a Conventional Commits message template at `.fridaynight/templates/git/gitmessage` and a pull request template at `.fridaynight/templates/git/pull_request_template.md`; the plugin ships them in its `templates/git/` directory. `fnkit-git` uses your project's own PR template and commit rules first and falls back to these. Enable the commit template with:

```sh
git config commit.template .fridaynight/templates/git/gitmessage
```

For GitHub to prefill PR bodies, copy the PR template to `.github/pull_request_template.md`.

### prismantis tip

In Claude, each fresh start (not resume, clear or compact) shows a one-line tip suggesting [prismantis](https://github.com/NahumLitvin/prismantis), a third-party plugin (MIT) that renders Claude's replies in color: tables, code, mermaid diagrams, charts and themes. The tip goes to you only, not to the model. Run `/fnkit-prismantis` (`/fridaynight:fnkit-prismantis` with the plugin) to install it or turn the tip off. Installing follows the upstream README, so you always get the latest release: `claude plugin marketplace add NahumLitvin/prismantis`, then `claude plugin install prismantis@prismantis`, then `/reload` and `/prismantis setup`. FridayNight does not pin or maintain prismantis. It needs Claude Code 2.1.287 or later, and its default `diagramHints` option adds about 630 tokens to each prompt.

The tip state is per user, in `~/.fridaynight/state.json`: `installed` (set by `/fnkit-prismantis`, or when Claude lists `prismantis@…` as installed) and `remind` (set to false when you decline further tips). Delete the file, or run `node .fridaynight/hooks/adapter.cjs claude flag prismantis remind-on`, to see the tip again. Codex never shows it.

### Motion pack

The `motion` pack renders video from code.

| Skill | Use it for |
| --- | --- |
| `fn-remotion-video` | React compositions rendered to MP4/GIF with Remotion: `useCurrentFrame`, `interpolate`, `spring`, audio sync, batch renders per record |
| `fn-manim` | Math, physics and CS animations with Manim Community Edition: equations, graphs, geometric proofs |
| `fn-explainer-video` | 30–90 s explainers: script, storyboard, scene build, narration and caption sync, polish |
| `fn-chart-animation` | Data videos from CSV or JSON: bar chart races, animated charts, counters, rankings over time |
| `fn-animation-principles` | Making motion feel natural: easing, timing, overshoot, stagger, beat sync |

Ask in plain words, for example "make a 60-second explainer of our install flow" or "turn sales.csv into a bar chart race". The skills chain: `fn-explainer-video` plans the scenes, `fn-remotion-video` or `fn-manim` builds and renders them, and `fn-animation-principles` tunes the motion. The intro video above was made this way; its Remotion source, storyboard and render commands are in [assets/intro-video](https://github.com/hoangghaii/fridaynight/tree/main/assets/intro-video).

Requirements: Remotion skills need Node and download a headless Chromium on first render; `fn-manim` needs Python with Manim Community Edition (and LaTeX for formulas); the bundled `probe-mp4.sh` (checks codec, size and frame rate) and `contact-sheet.sh` (frame grid for visual review) need `ffmpeg`/`ffprobe`. `doctor` reports whether `ffmpeg` and `fn-manim` are installed. The skills are pinned snapshots from iart-ai (MIT). Remotion has its own license: larger companies need a company license, so check https://www.remotion.dev/license before commercial use.

### Claude Code plugin

Claude users can install the kit as plugins instead of copying files into each project. The repository is a marketplace with one plugin per pack: `fridaynight` (core) and `fridaynight-web`, `fridaynight-backend-data`, `fridaynight-platform`, `fridaynight-documents`, `fridaynight-ai-media`, `fridaynight-motion`, `fridaynight-quality`, `fridaynight-orchestration`, which depend on core.

```sh
claude plugin marketplace add /path/to/fridaynight   # or owner/repo once published on GitHub
claude plugin install fridaynight@fridaynight
claude plugin install fridaynight-web@fridaynight       # optional packs
```

Plugin components are namespaced: `/fridaynight:fnkit-plan`, `/fridaynight:plan-fast`, `/fridaynight:fix-ci`, agent `fridaynight:code-reviewer`. Plugins cannot ship `CLAUDE.md`, so the core plugin's SessionStart hook injects the kit instructions. It skips them in projects that also have a CLI install, but use one method per project to avoid duplicate skills. Guard rules read `.fridaynight/config.json` from the project in both modes. `plugins/` and `.claude-plugin/marketplace.json` are generated by `node scripts/generate.mjs` and checked by `npm run check:sync`; `claude plugin validate .` checks the marketplace.

### Routing evals

`kit/trigger-cases.json` holds, for every skill, two natural prompts that should load it and two near-miss prompts that should not, with the skill that should handle each one instead. The generator turns them into `claude plugin eval` cases under `plugins/<plugin>/evals/`, each seeded with a small Node project (`kit/eval-fixture.sh`). Evals make real model calls on your account:

```sh
npm run eval:routing -- --skill fnkit-plan,fnkit-fix --max-cost-usd 3
npm run eval:routing -- --plugin fridaynight-web --max-cost-usd 10
```

The script prints three rates per skill: how often it loads on its positives, how often it stays out of its near-misses, and how often a near-miss loads the skill it expects instead. Runs cut off by the session (usage limit, API error) are excluded with a warning. Runs may use test and read-only git commands. Results go to `plugins/<plugin>/evals/results/` (ignored by git). A case costs roughly $0.2–0.3, so one pass over the six core workflows (24 cases) costs about $5; single runs are noisy, so compare several rounds before trusting a change.

When writing cases, refer only to code that exists in the fixture (for example `withRetry`, `POST /orders`, `loginRedirect`, the search plan). Otherwise Claude searches, finds nothing and stops before loading any skill, which reads as a routing failure.

### Model routing

Agent models come from `kit/agents.json` (`models.<host>`, plus `effort.codex`); an agent with no entry inherits the session model. These are starting defaults from published cost guidance, not measurements on this repository.

| Host | Agent | Model |
|---|---|---|
| Claude | `scout` | `haiku` |
| Claude | `researcher`, `tester` | `sonnet` |
| Claude | `planner`, `code-reviewer`, `security-reviewer`, `debugger` | `opus` |
| Claude | `database-admin`, `ui-ux-designer` | session model |
| Codex | every agent and every `fnkit-autopilot` `codex exec` | `gpt-6.1-sol`, `medium` effort |

Skills have no model setting; they run on the session or the agent that loads them. Suggested model when you start a session for a skill: `haiku` for `fnkit-scout` and `fnkit-status`; `sonnet` for `fnkit-test`, `fnkit-git`, `fnkit-docs`, `fnkit-content`, `fn-research`, `fn-docs-seeker` and the document skills (`fn-pdf`, `fn-docx`, `fn-xlsx`, `fn-pptx`); `opus` for `fnkit-plan`, `fnkit-implement`, `fnkit-fix`, `fnkit-debug`, `fnkit-review`, `fnkit-design`, the framework, backend and design skills and the video skills (`fn-remotion-video`, `fn-manim`, `fn-explainer-video`, `fn-chart-animation`); `sonnet` also suits `fn-animation-principles`. After a failed check, retry on the same model at higher effort before moving up; use Fable only on request.

### Workflows

Use `$fnkit-brainstorm`, `$fnkit-plan`, `$fnkit-implement`, `$fnkit-debug`, `$fnkit-fix`, `$fnkit-test` and `$fnkit-review` in Codex. In Claude, invoke skills directly (`/fnkit-plan`, `/fnkit-debug`) or use the mapped aliases such as `/cook`, `/plan:fast` and `/fix:ci`. Bare `/plan` and `/debug` are Claude Code built-ins, so the kit does not install aliases with those names. Small tasks (one source file plus its tests, clear behaviour, no change to a public API, data format, configuration contract or dependency) and `--fast` run directly; `/cook` runs every other task through a pipeline (clarify, `scout`/`researcher`, plan, implement, `tester` with `debugger` until the checks pass, `code-reviewer`, then a report that waits for your approval), and `/fix:hard` runs numbered steps (`debugger`, `researcher` when needed, plan, fix, `tester`, `code-reviewer`). Roles inherit the session model; unavailable delegation falls back to sequential work.

Public aliases preserve distinct modes: `/brainstorm` (`fnkit-brainstorm`, `$fnkit-brainstorm` in Codex) asks clarifying questions, compares 2-3 options, challenges the preferred one and, once you agree, can save `brainstorm.md`, without writing code or phases; `/fnkit-plan` writes a multi-file plan; `/code` follows a supplied plan; `/cook` implements a feature; `/bootstrap` initializes a new project. `/fnkit-debug` and `/test` investigate/run checks without automatic repairs. `/journal` writes an engineering journal, while `/watzup` reports status. See [all alias modes](guide/COMMANDS.md).

With the `orchestration` pack, `/autopilot [plan | idea]` runs an approved plan phase by phase. Given only an idea, it first runs `fnkit-brainstorm --save` with you (questions, options, a debate, then the saved `brainstorm.md`), treats your confirmation of the direction there as Gate 0 (it stops instead on a `needs-clarification` or `stop` verdict), and writes the plan from `brainstorm.md` before the plan approval gate. For each phase, Codex CLI (`codex exec`) or Claude implements it, Claude runs `fnkit-test` and up to three fix rounds (routed to Claude or Codex by severity), then you review it; each accepted phase is committed on a `plan/<date-topic>` branch created from the default branch when phase 1 starts. Nothing is pushed and no pull request is opened. There is one mode: you approve the plan once and review every phase, and the run continues in the same session without asking you to run `/clear`. Claude's work for each phase (implement, test, fix, changes after a rejected review) runs in a fresh subagent, so every phase starts with an empty context and the coordinating session stays small. After a phase passes its checks, the read-only `code-reviewer` agent reviews its change before you do: `critical` and `high` findings go back through the same fix rounds, and smaller ones are listed at the review gate for you to decide. Before the plan is archived, the reviewer reads the whole branch once and, when the plan lists requirements, runs `fnkit-review --converge` to check each one against the branch; `critical` and `high` gaps are fixed with the final review's findings, and every fix is committed only after you accept it. This adds one opus run per phase. If you clear or restart the session anyway, `/autopilot [plan]` (the plan, not the idea) resumes from the state in `plan.md`. When Codex is not installed, not logged in or out of quota, Claude takes over and says so. The skill installs for Claude only (`metadata.hosts: claude` in its `SKILL.md`), so Codex never coordinates.

A plan can also list requirements as `R1`, `R2` under `## Requirements`, tagged in each phase's `## Acceptance`; `check-plan-coverage.mjs` (in the fnkit-plan skill) reports requirements without an acceptance check, undefined IDs and unanswered `[NEEDS CLARIFICATION]` markers, autopilot stops on them before Gate 1, and `fnkit-review --converge` checks every requirement against the current code (autopilot runs it at Finish). It can also record Global Constraints (values to keep verbatim), a Review Focus (defects tests may miss), each phase's Interfaces (what it consumes and produces) and a `TDD: yes` line for phases where you chose test-driven development; a multi-phase plan ends with an interface check between phases. Autopilot shows the interface check at plan approval, and its workers, Codex and the reviewer all follow these sections. Every written plan also gets `plans/<dir>/plan.html`, opened in your browser: an Understanding section to check that the idea was read correctly, a progress bar, a stepper of the phases coloured by status, each phase with its todo count and a table of contents. Autopilot re-renders it after each status change; refresh the page to follow progress. Render one yourself with `node <fnkit-plan skill dir>/scripts/render-plan.mjs plans/<dir> --open`. A brainstorm you choose to keep is saved as `plans/<dir>/brainstorm.md` and rendered the same way to `brainstorm.html`. The page is generated from the Markdown, ignored by Git and needs a network connection for its CDN scripts.

When following a plan, the coordinator updates phase TODOs and the overview only after acceptance checks pass. Read-only roles provide evidence and proposed edits; they do not claim to have written plan or application files.

Canonical source lives in `skills/`, `agents/`, `workflows/` and `hooks/`. `kit/` contains packs, provenance, mappings and trigger scenarios. `generated/core/` is a reproducible preview of default installation; edit canonical source and run `node scripts/generate.mjs` to refresh it. OpenCode files are retained as cleaned legacy material and are outside the supported installation matrix.

```sh
npm test
npm run lint
npm run check:sync
# Optional Python helper regressions (Python 3 required)
npm run test:python
npm run build
```

The build produces `dist/fridaynight.zip` and a SHA-256 checksum. Extract it, run `npm ci` in the extracted directory, then use the same CLI. Build excludes caches, real environment files, coverage and nested archives. Source and dependency provenance are in [the inventory](docs/inventory.md) and [upstream lock](kit/upstreams.json). Existing document-specific terms remain bundled with those skills; the root license does not replace them. Imported snapshots are hash-checked; run `node scripts/lock-upstreams.mjs --refresh` only after reviewing local adaptations.

Installed projects keep their docs in `docs/` (overview and requirements, codebase summary, code standards, system architecture, design guidelines, deployment guide, roadmap); the instructions block lists the files, `/docs:init` creates them and `/docs:update` keeps them current. Read [the Vietnamese guide](guide/README.vi.md), [migration notes](docs/migration.md), [hook behavior](hooks/README.md) and [verification report](docs/verification.md). Host documentation checked for the adapters: [skills](https://learn.chatgpt.com/docs/build-skills), [agents](https://learn.chatgpt.com/docs/agent-configuration/subagents), [hooks](https://learn.chatgpt.com/docs/hooks). New OpenAI integrations should use [OpenAI Plugins](https://github.com/openai/plugins).

The source repository’s `.husky/commit-msg` validates source and conventional commit headers when enabled via `core.hooksPath`. It is not installed into target projects by the kit installer. Pull requests are squash-merged, so the `PR title` workflow checks each pull request title with the same Conventional Commits rules. Contributors can load the shared commit template with:

```sh
git config commit.template templates/git/gitmessage
```

See the [restoration audit](docs/reverification-2026-10-28.md) for recovered behavior, expanded checks and historical comparison limits.

See the [authoritative backup comparison](docs/backup-comparison-2026-10-28.md) for corrected legacy contracts and resource preservation evidence.

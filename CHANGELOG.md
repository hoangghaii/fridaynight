# Changelog

## Unreleased

- `ui-ux-pro-max` updated to upstream `2de1134`: RTL compatibility levels (`rtl_level` column, `--rtl` search filter), design token export (`--tokens dtcg|css`), a static design-system preview page (`--preview`, new `scripts/preview.py`), 11 new UX guidelines (web maps, IME-safe Enter), two new product types (GIS web map, Earth observation) and a new style (80 searchable, 51 active). The local content filter and `<skill-dir>` command paths are kept.
- New read-only core agent `security-reviewer` (opus on Claude): reviews changes that touch authentication, authorization, input, secrets, cryptography, file or network access, payments or webhooks. It traces untrusted input to its use, runs only the project's already-installed audit tools, never prints secret values and leaves actions outside the repository (such as rotating a credential) to the user. Findings use the same severity scale as `code-reviewer`. `code-reviewer` now reports only findings it is confident in, needs a code path and trigger as evidence for `critical` and `high`, and skips issues the framework or callers already handle.
- prismantis tip: in Claude, a fresh start shows a one-line `systemMessage` tip (not sent to the model) suggesting the third-party [prismantis](https://github.com/NahumLitvin/prismantis) reply theme plugin until it is installed or declined. New Claude-only core skill `kit-prismantis` installs the latest release from the upstream marketplace or turns the tip off. State is per user in `~/.agentkit/state.json` (`installed`, `remind`), written through the new `adapter.cjs claude flag prismantis …` mode; an installed `prismantis@…` plugin is detected automatically.
- `kit-autopilot` review gate: after a phase passes its checks, the read-only `code-reviewer` agent reviews the phase's change against the phase file. `critical` and `high` findings go back through the fix loop (shared 3-round budget) and a scoped re-review that only checks the open findings and the fix; `medium` and `low` findings are recorded as `Deferred:` in `plan.md` and shown at Gate 2. Before archiving, a final review of the whole branch gets one fix pass and one re-review, and Gate 3 asks before those fixes are committed. New phase status `reviewing` (also in `plan.html`). Phase workers and Codex now report the decisions the phase file did not dictate as rulings, follow a short red-flags list, and show a covering test failing before a fix and passing after it. Each phase costs one more opus run.
- `kit-plan` template: optional Global Constraints and Review Focus in `plan.md`, an Interfaces section (Consumes/Produces) and a `TDD: yes | no` line per phase (`yes` only when the user chose TDD), and an interface check table between phases written during verification. `kit-autopilot` shows the interface check at Gate 1; phase workers and Codex keep the constraints and interfaces and follow test-first for `TDD: yes` phases (with RED/GREEN evidence, using `kit-tdd` when installed); the reviewer checks constraints, the review focus, interfaces and TDD evidence. Plans without these sections run as before.
- `kit-tdd`: `writing-good-tests.md` no longer links to a skill that does not exist in AgentKit.
- Installer keeps the kit out of Git: a managed `# agentkit:begin`/`# agentkit:end` block in the project's `.gitignore` (created when missing) lists `plans/`, `.agentkit/` and each installed skill, agent and command; shared files such as `CLAUDE.md` and `.claude/settings.json` stay tracked. It follows the existing block rules (edits around it never conflict, a customized block is kept and the latest goes to `.agentkit/pending/`), uninstall removes it, and install warns about kit files Git already tracks. `generated/core` shows it as `gitignore.preview`.
- Plan HTML view: `kit-plan` renders `plan.md` and its phases into `plans/<dir>/plan.html` (progress from the Status column, a Mermaid phase diagram coloured by status, todo counts per phase) and opens it in the default browser. `kit-autopilot` re-renders it after every status change and opens it at Gate 1; `kit-status` offers it. The Markdown stays the source of truth; a per-plan `.gitignore` keeps `plan.html` out of Git. The page loads `marked`, `DOMPurify` and `mermaid` from a pinned CDN with Subresource Integrity, so it needs a network connection.
- Brainstorm view: `kit-plan --brainstorm` offers to save the summary as `plans/<dir>/brainstorm.md` and render it to `brainstorm.html` with the same script (single-file mode: no phases or progress, Mermaid blocks drawn); the later plan reuses that directory and builds on it.
- Plan overviews open with an **Understanding** section (the idea restated, what will and will not be built, what the user will observe when done) so a misread idea surfaces before implementation.

## 2.1.0 — 2026-11-11

- Model routing: Claude agents run on haiku (`scout`), sonnet (`researcher`, `tester`) or opus (`planner`, `code-reviewer`, `debugger`); Codex agents and `kit-autopilot` `codex exec` runs use `gpt-6.1-sol` at medium reasoning effort. Set in `kit/agents.json` (`models`, `effort.codex`); the Codex renderer now writes `model_reasoning_effort`. Agents without a model inherit the session; the orchestration protocol retries a failed check on the same model at higher effort before moving to a stronger one.
- Opt-in `orchestration` pack with `kit-autopilot` (`/autopilot`): runs an approved plan phase by phase in one session with Codex CLI or Claude implementing, Claude testing and fixing (three rounds, routed by severity), a review gate after every phase, and one commit per accepted phase on a plan branch. Claude's per-phase work runs in fresh subagents, so each phase starts with an empty context. Falls back to Claude when Codex is missing, logged out or out of quota. State in `plan.md` lets any later session resume the run.
- Finished plans are archived: when every phase is done, `kit-autopilot` moves `plans/<dir>/` to `plans/archived/<dir>/`, records the date and commits the move; archived plans are never resumed or treated as active.
- Installer installs every pack in `kit/packs.json` when `--packs` is omitted; `--packs` still narrows the selection and `update` keeps the manifest's packs.
- Statusline template: Codex-style Claude row (model/effort, session, 5h and weekly limits left, tokens, context, directory, branch) plus a Codex row with limits from the newest Codex session log and tokens/context from the newest Codex session in this project; colors work through pipes and `refreshInterval` keeps it updating.
- Plugin hooks use forward slashes for the plugin root on Windows.
- Skills can limit their install hosts with `metadata.hosts` in `SKILL.md`; the validator rejects unknown hosts.
- Project instructions: edits outside the `agentkit` block in `CLAUDE.md`/`AGENTS.md`/`.codex/config.toml` never conflict and `doctor` ignores them; a customized block is kept with a warning and the latest block is written to `.agentkit/pending/`.
- Installer removes directories emptied by removed packs or hosts.
- Drop `/plan` and `/debug` aliases, which Claude Code built-ins shadow; use `/kit-plan` and `/kit-debug`. The validator rejects aliases and skill names that collide with Claude Code built-ins.
- Merge `planning`, `code-review`, `debugging` and `mcp-management` into `kit-plan`, `kit-review`, `kit-debug` and `kit-mcp` (references preserved); `code-review` no longer replaces Claude Code's bundled `/code-review`.
- Rewrite skill descriptions with when-to-use and when-not-to-use guidance; fix the `better-auth` description; move the shared resource-path note into project instructions.
- Reduce roles to scout, planner, code-reviewer, tester, debugger, researcher (+ ui-ux-designer, database-admin with their packs), each with a trigger and an output format; optional per-host `models` in `kit/agents.json`.
- Hooks: blocking guard for destructive git/rm commands and secret files (configurable in `.agentkit/config.json`), SessionStart active-plan context, large-file advice limited to source files once per session.
- Claude Code plugin marketplace (`.claude-plugin/marketplace.json`, `plugins/`): one generated plugin per pack, namespaced commands, plugin-mode hooks that inject kit instructions; validated with `claude plugin validate`.
- Routing evals: natural positives and near-miss negatives (with the expected skill) for every skill, generated as `claude plugin eval` cases with a seeded fixture project; `npm run eval:routing` summarizes per-skill hit rates.
- Shorter, concrete project instructions with an explicit "before saying done" checklist.
- Compare the authoritative local backup; restore command contracts, role handoffs and 45 argument hints.
- Preserve optional portable statusline; isolate the ignored backup from traversal and distribution.
- Record resource mappings, unchanged document schemas and behavioral fixture evidence.
- Restore shared YAGNI/KISS/DRY guidance, persisted plan phases and evidence-based phase progress.
- Preserve distinct brainstorm, journal, bootstrap, plan-execution, diagnostic, test and documentation alias behavior.
- Repair conservative installer recovery, optional key lookup, browser server lifecycle and advertised utility paths.
- Fix PostgreSQL backup/restore and monitoring helpers, Docker image-tag analysis and trailing RUN detection.
- Add regression checks, synchronized command documentation and preserved-helper CI coverage.

## 2.0.0 — 2026-10-27

- Rebrand as AgentKit Engineer with shared Codex and Claude source.
- Add project installer, optional packs, managed configuration and conservative uninstall.
- Preserve existing document tools, assets and schemas.
- Import six pinned skill snapshots and map all 53 aliases.
- Replace placeholder checks with executable validation, installer and hook tests.

<!-- fridaynight:begin -->
<!-- Managed by FridayNight. Put project-specific instructions outside this block; edits inside are kept but stop receiving FridayNight updates. -->
# FridayNight

## How to work

- Small change, as `fnkit-implement` defines it (one source file plus its tests, behaviour stated clearly, no public API, data format, configuration or dependency change): do it directly. Anything else goes through `fnkit-implement`'s pipeline: state the acceptance criteria, then clarify → plan → implement → test → review.
- Respect the requested stage. Brainstorm compares options, plan writes plans, debug diagnoses, test runs checks, review reports findings. None of these edit application code unless the user also asked for a fix or implementation.
- Use the workflow's roles for non-trivial work; delegate independent parts in parallel: `scout` to locate code, `researcher` for external facts, `planner`, `tester`, `code-reviewer`, `security-reviewer` for auth, input, secrets or payment changes, `debugger`. Give each one the objective, paths, constraints and expected output. Without delegation, do the same stages yourself.
- Check the installed skills catalog and load every skill the task needs (e.g. `fn-sequential-thinking`, `fn-problem-solving` for hard problems). Skill resources and scripts resolve relative to the installed skill directory, not the shell directory. Check the version the project actually uses before applying a bundled API example.

## Workflows

Invoke `fnkit-brainstorm`, `fnkit-plan`, `fnkit-implement`, `fnkit-debug`, `fnkit-fix`, `fnkit-test` and `fnkit-review` (Codex `$fnkit-plan`, Claude `/fnkit-plan` or the installed aliases). Use `fnkit-tdd` only when TDD is selected and the quality pack is installed.

Plans live in `plans/YYYYMMDD-HHmm-<topic>/`: a `plan.md` overview plus one `phase-NN-<name>.md` per phase, unless the user wants the plan inline. When executing a plan, read the overview and the current phase only. Tick todos and update statuses only after their acceptance checks pass. Workflow details are in `.fridaynight/workflows/`.

## Docs

```text
docs/
├── project-overview-pdr.md
├── codebase-summary.md
├── code-standards.md
├── system-architecture.md
├── design-guidelines.md
├── deployment-guide.md
└── project-roadmap.md
```

Before planning or changing code, read the files relevant to the task when they exist. When a doc and the code disagree, the code wins: say which doc is stale. After delivery, update what the change made stale. `/docs:init` creates them and `/docs:update` reconciles them (`fnkit-docs`).

## Before saying "done"

1. Run the project's real test, type-check and build commands for what you changed, and read the output.
2. Report each command and its result. Say explicitly which checks failed, were skipped or could not run. Never present a skipped check as passing.
3. Review your own diff for unrelated changes, debugging leftovers and secrets.
4. Hand off: changed paths, checks run, remaining risks.

Preserve existing project instructions, user edits, configuration and public APIs. Never silence errors with `any`, broad casts, skipped tests or suppression comments. Commit, push, publish or deploy only when the user asks.

## Replies

Answer first. Skip greetings, recaps and sign-offs, and do not narrate routine tool calls. Be concise, not lossy: never drop negations or limits (not, never, no, only, except), and keep numbers, paths, commands and identifiers exact. Use full prose for security warnings, irreversible actions, ordered steps and questions to the user.

## Principles

YAGNI: build only what is required now. KISS: choose the simplest solution that works. DRY: keep one source of truth, but do not abstract prematurely.
<!-- fridaynight:end -->

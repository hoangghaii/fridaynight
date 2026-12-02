---
name: fnkit-implement
description: "Load before writing code whenever the user asks to build, add, create or wire up a feature, endpoint, UI change or refactor, for example \"add a GET /orders/:id endpoint\", \"build the settings page\" or \"implement X\" (/cook), to execute an existing plan phase by phase (--from-plan), or to bootstrap a new project (--bootstrap). Runs a clarify, plan, implement, test and review pipeline for anything beyond a small change. Not for planning only (use fnkit-plan) or fixing a bug (use fnkit-fix)."
---

# fnkit-implement

Resolve the requested behavior and inspect existing patterns. Follow the project instructions, check the installed skills catalog and load every skill the task needs. Run the pipeline below for every task that is not small; implement small tasks and `--fast` tasks directly.

## Small task

A task is small only when all of these hold: it changes one source file (plus its tests), the request states the expected behavior clearly, and it changes no public API, data format, configuration contract or dependency. Anything else, or any doubt, is not small. A small task still runs the relevant checks and a diff review before handoff.

## Pipeline (default)

Applies to `/cook` and `--auto` for any task that is not small. Use the roles when the host has subagents and run independent roles in parallel; without subagents, do the same steps yourself in order.

1. **Clarify.** When the scope, constraints or success criteria are missing, ask before editing: at most five questions per round, plain text. When the request is an open idea or asks which approach to take, run `fnkit-brainstorm` first and build on its decision.
2. **Investigate.** When the code to change or an external fact is uncertain, run `scout` (codebase) and `researcher` (external facts) in parallel. Skip what is already known.
3. **Plan.** Use `fnkit-plan` with the findings. Persist the plan with `fnkit-plan`; for at most two phases use a single `plan.md` with inline phases. Keep it inline in the reply only when the user asks. Reuse a plan the user supplied instead of writing a new one.
4. **Implement.** Follow the plan step by step. Delegate the UI part to `ui-ux-designer` when that agent is installed. Run the project's type check and build after editing.
5. **Test.** Write tests for the planned behavior and have `tester` run them. Do not use fake data, mocks, stubs or temporary workarounds just to make a check pass. On a failure, have `debugger` find the root cause, fix it and rerun; repeat until the checks pass. Never skip or weaken a failing test; when a failure cannot be fixed within scope, stop and report it as blocked with the evidence.
6. **Review.** Have `code-reviewer` review the change (and `security-reviewer` for auth, input, secrets or payment changes). Fix `critical` and `high` findings, then repeat step 5.
7. **Report and wait.** Summarize the changes, changed paths, each check and its result, remaining risks and open questions, and ask the user to review and approve. If the user rejects the change, ask what is wrong, fix it and repeat from step 5.
8. **Update.** Once approved, update plan progress and the affected documentation (see below): the `docs/` files the change made stale, and `docs/project-roadmap.md` when a plan with two or more phases was delivered or scope or milestones changed. Without `docs/`, suggest `fnkit-docs --init` instead of creating it.
9. **Commit?** Ask whether to commit. Commit only when the user says yes.

`--auto` runs these steps without waiting at step 7 for reversible stages. `--from-plan` starts at step 4 for each phase: the plan already exists, so it never re-plans. An autopilot phase worker has its plan and runs as `--from-plan`, but it runs step 4 only (implement, then the type check and build); the autopilot gates own testing, review, approval, plan updates and commits.

## Entry modes

- Default (`/cook`): implement the requested feature through the pipeline, or directly when the task is small. If the user supplies an existing plan, use it.
- `--from-plan` (`/code`): locate the supplied or clearly active plan, read the overview first, and before any code or progress edit run `fnkit-plan`'s `scripts/check-plan-coverage.mjs <plan dir>` (relative to the fnkit-plan skill directory). It skips plans that use no requirement IDs. Show any errors, or a failure to run it, as a warning naming the affected requirements and phases, then let the scope and dependency rules below decide what can proceed. Validate its assumptions/dependencies and load one phase at a time as execution reaches it. Resume the next pending phase, verify it and update its status before proceeding. If no plan is identifiable, obtain the missing plan or prepare one within the user's scope rather than inventing its contents.
- `--bootstrap`: initialize the requested new project with the selected stack. Inspect the target first; preserve existing files, choose only required dependencies and verify the initial application can run/build. Do not scaffold over an existing project blindly. Explain stack choices where not already selected, apply relevant design conventions, create the initial project docs with `fnkit-docs --init` and provide runnable getting-started/environment instructions.
- `--auto`: create or reuse a persisted plan before executing it: an overview plus phase files for multi-phase work, or a single `plan.md` with inline phases for a small task. With `--fast`, use local-only fast planning; otherwise research material uncertainties proportionally. Then proceed through authorized reversible stages without repeated approval. This does not expand permission to deploy, publish, push or message.
- `--fast`: skip the pipeline and implement a well-understood task directly; retain necessary verification and review. With `--auto`, it keeps the plan but plans locally and fast, as above.

## Delivery and plan progress

Make the smallest complete change. Run the relevant tests, type checks and build checks, inspect failures, and review the diff. Do not claim success from placeholder commands or skipped checks.

When following a plan, update its phase checkboxes and overview status only after the associated acceptance criteria pass. Keep incomplete or blocked work visible, with concrete evidence. A read-only reviewer reports proposed status corrections; the coordinator writes them. Update affected existing documentation, roadmap and changelog when the change warrants it, without creating unrelated files. Hand off changed paths, checks, plan progress and remaining risks.

Preserve existing API contracts and backward compatibility. Identify and document intentional breaking changes and their migration steps rather than silently changing consumers.

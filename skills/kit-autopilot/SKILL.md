---
name: kit-autopilot
description: "Load when the user asks to run an approved multi-phase plan end to end with an implement, test, fix and review gate per phase, delegating implementation to Codex CLI and committing each accepted phase on a plan branch (/autopilot, --auto skips the per-phase review gate). Claude coordinator only. Not for writing the plan (use kit-plan) or implementing a single phase or feature (use kit-implement)."
metadata:
  hosts: claude
---

# kit-autopilot

You are the coordinator. You own the plan files, every status update, the branch and every commit, and you talk to the user. Codex is a worker that implements one phase per call and stops. Reuse `kit-plan`, `kit-implement`, `kit-test`, `kit-fix` and `kit-git` rather than restating them. Resources below resolve relative to this skill's directory.

## Modes

- Default (gated): stop for user review after every phase (Gate 2), then hand off to a cleared context.
- `--auto`: skip Gate 2. Claude's heavy work for each phase runs in fresh subagents ([phase worker](references/phase-worker.md)). Stop conditions still apply.
- `--claude-only`: never call Codex; Claude executes every phase.

All state lives in `plan.md` ([git and state](references/git-and-state.md#state-in-planmd)), so any session can resume a run from the plan alone.

## Start

1. **Plan.** Use the supplied or clearly active `plans/<dir>/plan.md`; plans under `plans/archived/` are finished and never active. When the supplied plan is already archived, or its path is gone because it was archived, report its final state and stop. With only an idea, run `kit-plan --brainstorm` for open questions, then `kit-plan` to write the plan. Every phase row needs an `Executor` of `codex` or `claude` ([routing](references/fix-routing.md#choosing-the-executor)).
2. **Codex preflight** once per session ([Codex handoff](references/codex-handoff.md#preflight)). If Codex is unavailable, say why in one line and switch every `codex` phase to `claude`.
3. **Baseline.** Only when `plan.md` has no `Approved` yet: before Gate 1, run the project's test, type-check and build commands once on the current tree. Record any check that already fails as `Baseline:` in `plan.md`, so a pre-existing failure is not found halfway through the run.
4. **Gate 1.** Skip it when `plan.md` already records `Approved`. Otherwise show the phase table (phase, executor, status), the mode, the Codex state and the baseline failures, ask whether those failures block phases, and wait for approval or edits. On approval record `Approved: <date>` and `Mode`, then [reset context](#context-reset).
5. **Resume.** Follow [resume](references/git-and-state.md#resume): switch to the recorded branch and continue from the first phase that is not `done`.

## Per phase

Run phases in dependency order. Load only the current phase file.

1. **Prepare.** For the first phase, create the plan branch ([git and state](references/git-and-state.md#branch)). Require a clean working tree apart from plan files; otherwise stop and ask. Set status `implementing`.
2. **Implement.**
   - `codex`: write the handoff prompt and run Codex in the background ([Codex handoff](references/codex-handoff.md#run)). Do not edit project files while it runs. Read only its result JSON and `git diff --stat`.
   - `claude`: follow `kit-implement --from-plan` for this phase only (in `--auto`, an `implement` phase worker).
   - Codex unavailable mid-run (auth, quota, subscription, rate limit): mark Codex unavailable for the rest of the run, tell the user in one line, and let Claude continue from the current working tree. Do not revert partial work ([classification](references/codex-handoff.md#failure-classification)).
3. **Scope check.** Compare `git status --porcelain`, ignoring the plan directory, with the phase's file list and Codex's `out_of_scope` list. Unexpected paths: ask the user (gated) or stop (`--auto`).
4. **Test.** Set status `testing`. Run `kit-test` against the phase acceptance checks and the project's real test, type-check and build commands (in `--auto`, a `verify` phase worker). A failure listed in `Baseline` blocks only if the user said so at Gate 1; report it either way.
5. **Fix loop.** On failure set status `fixing`, pick Claude (`kit-fix`) or Codex (`resume`) per [fix routing](references/fix-routing.md), then test again. At most 3 fix rounds per phase, Claude and Codex combined. After the third failed round set status `blocked` and stop with the real failing output.
6. **Gate 2** (skipped by `--auto`). Set status `awaiting-review` and report:
   - changed files (names only, no diff);
   - each check command and its result;
   - executor, fix rounds used, any Codex fallback and why;
   - remaining risks.

   Ask: accept, reject with feedback, or stop. A reject starts a new cycle with a fresh 3-round budget, routed per [fix routing](references/fix-routing.md#user-rejection), in the same context.
7. **Done.** Tick the phase todos, set status `done`, then commit the phase ([git and state](references/git-and-state.md#commit)) and record the commit. Never push and never open a pull request.
8. **Next.** Gated: [reset context](#context-reset) before the next phase. `--auto`: continue with the next phase and new phase workers.

## Context reset

You cannot clear the conversation yourself, so hand off through `plan.md`:

1. Make sure `plan.md` is saved with the current statuses, `Approved`, `Mode`, `Branch` and the last commit.
2. Stop and tell the user exactly what to run, using the same autopilot command they used (plugin installs are namespaced):

   > Phase NN committed (`<sha>`). Run `/clear`, then `/autopilot <path to plan.md>` to start phase MM.

   After Gate 1, name phase 01 instead. In `--auto`, reset only once, after Gate 1, and give the `--auto` command.
3. End the turn. Do not start the next phase in this context.

On the last phase, skip the reset and go to Finish.

## Stop conditions

Stop, keep the work in place and report status, evidence and the next action when:

- the fix budget is exhausted;
- the scope check fails in `--auto`;
- a required check cannot run (missing dependency, service or credential);
- Git blocks branch creation or a commit (dirty tree, hook failure, missing identity);
- the user says stop.

Never commit while a check fails. Never skip, disable or weaken a test to pass the gate. Never present a skipped check as passing.

## Finish

When every phase is `done`:

1. [Archive the plan](references/git-and-state.md#archive): move `plans/<dir>/` to `plans/archived/<dir>/`. Do not archive a plan with any phase that is not `done`.
2. Report the branch, its base, one commit per phase, the checks run and the archived plan path. Suggest `kit-git --pr <base> <branch>` and leave the decision to the user.

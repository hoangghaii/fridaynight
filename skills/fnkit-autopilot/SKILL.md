---
name: fnkit-autopilot
description: "Load when the user asks to run an approved multi-phase plan end to end, or to start from an idea and take it through brainstorm and planning to a finished branch, with an implement, test, fix and review gate per phase, delegating implementation to Codex CLI and committing each accepted phase on a plan branch (/autopilot). Claude coordinator only. Not for writing the plan (use fnkit-plan) or implementing a single phase or feature (use fnkit-implement)."
metadata:
  hosts: claude
---

# fnkit-autopilot

You are the coordinator. You own the plan files, every status update, the branch and every commit, and you talk to the user. Keep your own context small: Codex implements one phase per call and stops, and Claude's heavy work for each phase runs in a fresh [phase worker](references/phase-worker.md). An independent `code-reviewer` agent reads each phase's change and, at Finish, the whole branch ([phase review](references/phase-review.md)). Never run `fnkit-implement`, `fnkit-test` or `fnkit-fix` yourself, and after the baseline never run a project check yourself; start a phase worker for that work. Reuse `fnkit-plan` and `fnkit-git` rather than restating them. Resources below resolve relative to this skill's directory.

## Modes

- Default (`gated`): stop for user review after every phase (Gate 2), then continue with the next phase in the same session.
- `--claude-only`: never call Codex; phase workers execute every phase.

There is no unattended mode: Gate 2 always runs.

All state lives in `plan.md` ([git and state](references/git-and-state.md#state-in-planmd)), so any session can resume a run from the plan alone.

`plan.html` is the user's view of that state. After every status change, re-render it with `fnkit-plan`'s `scripts/render-plan.mjs plans/<dir>` (path relative to the fnkit-plan skill directory); pass `--open` only at Gate 1, and the user refreshes the page afterwards. A render failure is noted, never a reason to stop.

## Start

1. **Plan.** Use the supplied or clearly active `plans/<dir>/plan.md`; plans under `plans/archived/` are finished and never active. When the supplied plan is already archived, or its path is gone because it was archived, report its final state and stop. With only an idea, start from it (below). Every phase row needs an `Executor` of `codex` or `claude` ([routing](references/fix-routing.md#choosing-the-executor)).
   - **Brainstorm.** Run `fnkit-brainstorm --save` with the idea, interactively: the user answers its questions and agrees the direction, and it always saves `plans/<dir>/brainstorm.md`. Record `Brainstorm: plans/<dir>/brainstorm.md` in `plan.md` once the plan exists ([state](references/git-and-state.md#state-in-planmd)).
   - **Gate 0.** The user's confirmation at the brainstorm's Consensus step is Gate 0; do not ask again. Write a plan only when the verdict is `go` and the user confirmed the direction. On `needs-clarification` or `stop`, show the saved decision, verdict and open questions and stop there; `brainstorm.md` stays for a later run.
   - **Plan from the brainstorm.** Run `fnkit-plan` in the same `plans/<dir>/`, building on `brainstorm.md` instead of brainstorming again. Then continue with step 2.
   - **Resume.** A `brainstorm.md` without `plan.md` means no plan was written: show its decision and verdict and ask whether to continue the brainstorm or plan from it. A `plan.md` that records `Brainstorm` has passed Gate 0.
2. **Coverage.** Run `fnkit-plan`'s `scripts/check-plan-coverage.mjs plans/<dir>` (path relative to the fnkit-plan skill directory) on every start and resume, even when `plan.md` records `Approved`. Exit 0 continues; it covers plans that use no requirement IDs, which the script skips. On exit 1 show its errors; on exit 2, or when the script cannot be found or run, say so. In both cases stop before Gate 1, the branch and any phase, and ask the user to fix the plan. Run it again after the user edits the plan at Gate 1, before recording approval.
3. **Codex preflight** once per session ([Codex handoff](references/codex-handoff.md#preflight)): find the binary (also outside PATH), check the login, then run one short read-only probe call in the project. Never conclude that Codex is missing from the project's own files or history. If Codex is unavailable, say why in one line, with the class and the evidence line, and switch every `codex` phase to `claude`.
4. **Baseline.** Only when `plan.md` has no `Approved` yet: before Gate 1, run the project's test, type-check and build commands once on the current tree, with their output written to `plans/<dir>/reports/<ts>-baseline.log` (`<ts>` is a local `YYYYMMDD-HHmm` timestamp). Read only the exit codes and the failing part of the log. Record any check that already fails as `Baseline:` in `plan.md`, so a pre-existing failure is not found halfway through the run.
5. **Gate 1.** Skip it when `plan.md` already records `Approved`. Otherwise render and open `plan.html`, then show the phase table (phase, executor, status), the mode, the Codex state (path and version, or the class and evidence line), the baseline failures, the plan's interface check with any mismatch it records, and the phases marked `TDD: yes`, ask whether those failures block phases, and wait for approval or edits. On approval record `Approved: <date>` and `Mode`, then go straight to step 6 in the same session.
6. **Resume.** Follow [resume](references/git-and-state.md#resume): switch to the recorded branch and continue from the first phase that is not `done`.

## Per phase

Run phases in dependency order. Load only the current phase file.

1. **Prepare.** For the first phase, create the plan branch ([git and state](references/git-and-state.md#branch)). Require a clean working tree apart from plan files; otherwise stop and ask. Set status `implementing`.
2. **Implement.**
   - `codex`: write the handoff prompt and run Codex in the background ([Codex handoff](references/codex-handoff.md#run)). Do not edit project files while it runs. Read only its result JSON and `git diff --stat`.
   - `claude`: start an `implement` [phase worker](references/phase-worker.md) for this phase only.
   - Codex unavailable mid-run (auth, quota, subscription, rate limit): mark Codex unavailable for the rest of the run, tell the user in one line, and start an `implement` phase worker that continues from the current working tree. Do not revert partial work ([classification](references/codex-handoff.md#failure-classification)).
3. **Scope check.** Compare `git status --porcelain`, ignoring the plan directory, with the phase's file list and Codex's `out_of_scope` list. Unexpected paths: always ask the user.
4. **Test.** Set status `testing` and start a `verify` phase worker. The worker, not you, runs `fnkit-test` against the phase acceptance checks and the project's real test, type-check and build commands, and fixes failures with `fnkit-fix` when [fix routing](references/fix-routing.md) picks Claude. A failure listed in `Baseline` blocks only if the user said so at Gate 1; report it either way.
5. **Fix loop.** Act on the worker's report ([using the report](references/phase-worker.md#using-the-report)) and record its `fix_rounds_used`. When it is `failed` or `needs-codex` with budget left, set status `fixing`. On `needs-codex`, run `codex exec resume` in the background yourself ([resume](references/codex-handoff.md#resume-for-a-fix-round)), count it as one round, then start a new `verify` worker. At most 3 fix rounds per phase, Claude and Codex combined. After the third failed round set status `blocked` and stop with the real failing output.
6. **Review.** When the worker reports `passed`, set status `reviewing` and start a `code-reviewer` ([phase review](references/phase-review.md#review)). `critical` and `high` findings block: route them as a fix round ([fix round from a review](references/phase-review.md#fix-round-from-a-review)), then a `verify` worker, then a [re-review](references/phase-review.md#re-review). These rounds share the 3-round budget; with it used up, set status `blocked` and stop with the open findings. `medium` and `low` findings are recorded as `Deferred:` and never fixed in the loop.
7. **Gate 2.** Always runs. Set status `awaiting-review` and report, from the worker and reviewer reports and `git diff --stat`:
   - changed files (names only, no diff);
   - each check command and its result;
   - executor, fix rounds used, any Codex fallback and why;
   - remaining risks.

   - review verdict, blocking findings fixed or ruled out, deferred findings and `cannot_verify` items ([Gate 2 additions](references/phase-review.md#gate-2-additions));
   - rulings: decisions the worker or Codex made that the phase file did not dictate.

   Ask: accept, reject with feedback, or stop. A reject starts a new cycle with a fresh budget (0 of 3 rounds used): pass the feedback verbatim to a new `revise` phase worker, or to Codex (`resume`) followed by a new `verify` worker when [fix routing](references/fix-routing.md#user-rejection) picks Codex. A `passed` report leads to a new review, then back to Gate 2. Never apply the feedback yourself.
8. **Done.** Only after the user accepts: tick the phase todos, set status `done`, then commit the phase ([git and state](references/git-and-state.md#commit)) and record the commit. Never push and never open a pull request.
9. **Next.** Continue with the next phase in the same session, with new phase workers. After the last phase, go to Finish.

## Context

- Never stop to ask the user to run `/clear`.
- Work from worker reports, the Codex result JSON and `git diff --stat`. Open a project file only when the scope check flags a path or the user asks about one at Gate 2.
- Take a worker or reviewer report as written. Do not re-run a check, run project code or read the changed files to confirm it. When a worker report is unclear or looks wrong, start a new `verify` worker; when a review is, start a new review.
- A prompt for a worker or for Codex holds the fields of its template and nothing else. Do not add notes, lessons or feedback from another phase; what a later phase needs to know belongs in its phase file.
- After the conversation is compacted, or whenever you are unsure of the state, reread `plan.md` and `git status` before continuing.
- The user may run `/clear` at any time and call `/autopilot <plan>` again; the new session picks up from `plan.md` ([resume](references/git-and-state.md#resume)).

## Stop conditions

Stop, keep the work in place and report status, evidence and the next action when:

- the fix budget is exhausted;
- a required check cannot run (missing dependency, service or credential);
- Git blocks branch creation or a commit (dirty tree, hook failure, missing identity);
- the user says stop.

Never commit while a check fails. Never skip, disable or weaken a test to pass the gate. Never present a skipped check as passing.

## Finish

When every phase is `done`:

1. **Final review.** Run the [final review](references/phase-review.md#final-review) of the whole branch. When `plan.md` has `## Requirements`, also run the [converge check](references/phase-review.md#converge) of every requirement against the branch; its `critical` and `high` gaps join the final review's blocking findings. With blocking findings: one `revise` worker for the whole list, one `verify` worker, one re-review and, with `## Requirements`, one converge re-run that replaces the `Converge` line, then [Gate 3](references/phase-review.md#gate-3). A `clean` verdict that still lists `cannot_verify` items also goes to Gate 3. Never commit those fixes before the user accepts at Gate 3.
2. [Archive the plan](references/git-and-state.md#archive): move `plans/<dir>/` to `plans/archived/<dir>/`. Do not archive a plan with any phase that is not `done`, while `Final review` is `pending`, before `Converge` is recorded for a plan with `## Requirements`, or while Gate 3 is unanswered.
3. Report the branch, its base, one commit per phase, the final review and converge results with any finding or gap still open or deferred, the checks run and the archived plan path. Name the `docs/` files the branch made stale (the roadmap included, since the plan has phases) and suggest `fnkit-docs --update`; do not edit them yourself. Suggest `fnkit-git --pr <base> <branch>` and leave the decision to the user.

# Git and plan state

## State in plan.md

The coordinator alone writes these. Add them to the overview when missing:

```markdown
Approved: <YYYY-MM-DD> · Mode: gated | claude-only
Branch: plan/<YYYYMMDD-topic> · Base: <default branch>

| # | Phase | Executor | Status | Fix rounds | Codex session | Commit |
|---|---|---|---|---|---|---|
| 1 | [Name](phase-{NN}-name.md) | codex | done | 1 | <thread id> | <short sha> |
```

Status values: `pending`, `implementing`, `testing`, `fixing`, `reviewing`, `awaiting-review`, `done`, `blocked`. Update the row whenever the status changes, so another session can resume.

Keep the table contiguous: write notes such as a blocked reason, `Baseline: <failing command and summary>; blocks: yes | no`, `Workers: main session` ([phase worker](phase-worker.md)), `Deferred: phase NN: <finding>`, `Brainstorm: plans/<dir>/brainstorm.md` (the plan was written from that brainstorm after Gate 0), `Converge: clean | blocking` (the latest [converge check](phase-review.md#converge) verdict at Finish, replaced by the converge re-run after a fix pass) or `Final review: pending | clean | fixed | residual` (`residual` is followed by `Open findings:` and `Accepted unverified:` lines; [phase review](phase-review.md#gate-3)) on their own lines above or below the table, never between rows.

`Approved` is written only after the user approves the plan at Gate 1. It is what lets a resumed session skip Gate 1. If the user edits the plan's phases after approval, remove `Approved` and ask again.

## Branch

Create the branch when the first phase is about to be implemented, not at planning time and not at pull-request time.

1. Find the default branch: `git symbolic-ref --short refs/remotes/origin/HEAD` with the `origin/` prefix removed; otherwise a local `main`; otherwise a local `master`. If none exists, stop and ask. Do not guess.
2. Require a clean working tree apart from the plan directory. Uncommitted plan files carry over to the new branch.
3. `git switch -c plan/<YYYYMMDD-topic> <default branch>`, where `<YYYYMMDD-topic>` is the plan directory name without its `-HHmm` time. If that branch already exists and is not the recorded plan branch, stop and ask.
4. Record `Branch` and `Base` in `plan.md`.

Do not fetch, pull, push or rebase. The base for a later pull request is the recorded default branch.

## Resume

A resumed session, such as a new one or one the user chose to `/clear`, knows only `plan.md` and the files on disk. A plan directory with `brainstorm.md` but no `plan.md` stopped before a plan was written: show its decision and verdict and ask whether to continue the brainstorm or plan from it. Otherwise read the overview, then:

1. When `plan.md` records a branch, `git switch <branch>` before any work.
2. Pick the first phase that is not `done`.
3. A clean working tree with that phase `pending` is the normal state after a commit: start the phase.
4. If the working tree holds changes from an interrupted phase, show `git status --short` and ask whether to keep them and continue testing that phase, or to set them aside. Never discard them without approval. A phase left in `reviewing` or `awaiting-review` with changes in place needs no question: the earlier session's reports are gone, so start a new `verify` [phase worker](phase-worker.md) to rebuild them, then the [review](phase-review.md#review), then Gate 2. Do not run the checks yourself.
5. When every phase is `done` and `Final review` is `pending`, run the [final review](phase-review.md#final-review) again from the start, with the [converge check](phase-review.md#converge) when the plan has `## Requirements`; replace any recorded `Converge` line with the new verdict. With uncommitted fixes from it in place, start a `verify` worker, a re-review and, with `## Requirements`, a [converge re-run](phase-review.md#converge) that replaces the `Converge` line, then ask at Gate 3.

## Commit

Only after the user accepts the phase at Gate 2:

1. Tick that phase's todos and set its status to `done`.
2. Stage only the phase's reviewed changes, by path, never with `git add -A`. Exclude secrets, caches, unrelated user edits, the Codex run files in `reports/` (prompt, `.jsonl`, `.stderr.log`, result) and the saved review diffs (`*-review-*.diff`): they are local evidence and can be large. Include `plan.md` and phase files only when the project tracks them; never force-add an ignored path. Never commit `plan.html`: it is a generated view, ignored by the plan directory's `.gitignore`.
3. Commit with a conventional message, following the `fnkit-git --cm` rules and any commit-message hook, for example `feat(<topic>): phase 02 <phase name>`. Pick the type from the change: `feat`, `fix`, `refactor`, `docs`, `test` or `chore`. Do not add `Co-Authored-By` or other agent/model attribution trailers unless the user asks for them.
4. Never bypass hooks with `--no-verify`. If a hook fails, treat it like a failing check.
5. Record the short SHA in the phase's `Commit` cell. When plan files are tracked, include that update in the next phase's commit; after the last phase it goes into the archive commit.

Never push and never open a pull request inside autopilot.

## Archive

At Finish, once every phase row is `done`, none is `blocked`, the [final review](phase-review.md#final-review) is settled (`clean`, or `fixed` or `residual` after Gate 3) and, for a plan with `## Requirements`, `Converge` is recorded:

1. Add `Archived: <YYYY-MM-DD>` under the `Approved` line of `plan.md`.
2. Move the whole plan directory, including `reports/`, to `plans/archived/<dir>/`, keeping the directory name. If that path already exists, stop and ask. Never overwrite or merge into it.
3. When the plan files are tracked, use `git mv plans/<dir> plans/archived/<dir>` and commit only that move on the plan branch, for example `chore(plan): archive <dir>`, following the commit rules above. When they are untracked or ignored, move them with the file system and commit nothing.
4. Re-render `plan.html` in the archived directory so the view shows the final state.
5. Report the new path. An archived plan is not resumed: a later `/autopilot` on it reports its final state and stops.

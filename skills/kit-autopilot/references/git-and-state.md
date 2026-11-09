# Git and plan state

## State in plan.md

The coordinator alone writes these. Add them to the overview when missing:

```markdown
Branch: plan/<YYYYMMDD-topic> · Base: <default branch> · Mode: gated | auto | claude-only

| # | Phase | Executor | Status | Fix rounds | Codex session | Commit |
|---|---|---|---|---|---|---|
| 1 | [Name](phase-{NN}-name.md) | codex | done | 1 | <thread id> | <short sha> |
```

Status values: `pending`, `implementing`, `testing`, `fixing`, `awaiting-review`, `done`, `blocked`. Update the row whenever the status changes, so another session can resume.

## Branch

Create the branch when the first phase is about to be implemented, not at planning time and not at pull-request time.

1. Find the default branch: `git symbolic-ref --short refs/remotes/origin/HEAD` with the `origin/` prefix removed; otherwise a local `main`; otherwise a local `master`. If none exists, stop and ask. Do not guess.
2. Require a clean working tree apart from the plan directory. Uncommitted plan files carry over to the new branch.
3. `git switch -c plan/<YYYYMMDD-topic> <default branch>`, where `<YYYYMMDD-topic>` is the plan directory name without its `-HHmm` time. If that branch already exists and is not the recorded plan branch, stop and ask.
4. Record `Branch` and `Base` in `plan.md`.

Do not fetch, pull, push or rebase. The base for a later pull request is the recorded default branch.

## Resume

When `plan.md` records a branch, `git switch <branch>` before any work. If the working tree holds changes from an interrupted phase, show `git status --short` and ask whether to keep them and continue testing that phase, or to set them aside. Never discard them without approval.

## Commit

After a phase is accepted (or its checks pass, in `--auto`):

1. Tick that phase's todos and set its status to `done`.
2. Stage only the phase's reviewed changes. Exclude secrets, caches, Codex logs outside the plan directory and unrelated user edits. Include plan files only when the project tracks them; never force-add an ignored path.
3. Commit with a conventional message, following the `kit-git --cm` rules and any commit-message hook, for example `feat(<topic>): phase 02 <phase name>`. Pick the type from the change: `feat`, `fix`, `refactor`, `docs`, `test` or `chore`. Add the attribution trailer the host requires.
4. Never bypass hooks with `--no-verify`. If a hook fails, treat it like a failing check.
5. Record the short SHA in the phase's `Commit` cell. When plan files are tracked, include that update in the next phase's commit.

Never push and never open a pull request inside autopilot.

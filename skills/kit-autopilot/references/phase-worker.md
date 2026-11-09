# Phase worker (--auto)

In `--auto`, the coordinator keeps its own context small: it holds the plan table, calls Codex in the background and commits. Claude's heavy work for a phase runs in a fresh general-purpose subagent, one per task, so each starts with an empty context. Invoking `--auto` is the user's explicit request for these subagents, so use the host's subagent tool for every `implement` and `verify` task even where the host otherwise discourages spawning agents. If no subagent tool is available, do the task in the main session and say so once.

## Tasks

| Task | When | The worker does |
|---|---|---|
| `implement` | Executor is `claude`, or Codex fell back | Implement the phase with `kit-implement --from-plan`, this phase only |
| `verify` | After implementation and after each fix | Run `kit-test` for the phase; on failure, if [fix routing](fix-routing.md) picks Claude and budget remains, fix with `kit-fix` and test again |

The worker never calls Codex. When routing picks Codex, it stops and returns `needs-codex` with trimmed evidence. The coordinator then runs `codex exec resume` in the background and starts a new `verify` worker.

## Prompt

```text
You are a phase worker for an autopilot run. Task: <implement | verify>.

Plan overview: <path to plan.md>
Phase file: <path to phase-NN-*.md>
Project root: <path>
Fix rounds already used: <n> of 3
Previous evidence (verify after a fix): <trimmed failing output, or "none">

Rules:
- Read the plan overview and this phase file only.
- Use the kit-implement, kit-test and kit-fix skills as the task needs.
- Do not edit plan files, tick todos, change statuses, commit, push or switch branches.
- Do not call Codex.
- Count every fix you apply as one round. Stop when the total reaches 3.
- If a fix needs a large rework, many modules, or a requirement the implementation misread, stop and return needs-codex.
- Never skip, disable or weaken tests, and never report a skipped check as passing.

Return only this report:
status: passed | failed | needs-codex | blocked
fix_rounds_used: <total including earlier rounds>
changed_files: <paths>
checks: <command: passed | failed | not-run>, one per line
evidence: <failing output trimmed to the relevant lines, or "none">
notes: <under 10 lines>
```

## Using the report

- `passed`: the coordinator commits the phase and starts the next one with new workers.
- `failed` with budget left: start a new `verify` worker. With the budget used up, set the phase to `blocked` and stop.
- `needs-codex`: run `codex exec resume` with the evidence, count it as a fix round, then start a new `verify` worker.
- `blocked`: stop and report.

Record `fix_rounds_used` in `plan.md` after every report.

# Phase worker

The coordinator keeps its own context small: it holds the plan table, calls Codex in the background, runs the gates and commits. Claude's heavy work for a phase runs in a fresh general-purpose subagent, one per task, so each starts with an empty context. Invoking autopilot is the user's explicit request for these subagents, so use the host's subagent tool for every `implement`, `verify` and `revise` task even where the host otherwise discourages spawning agents.

If no subagent tool is available, do not do the task in the main session on your own decision. Tell the user that a clean context per phase cannot be guaranteed, ask whether to continue in the main session, and wait for the answer. If the user agrees, record `Workers: main session` in `plan.md`, so a resumed session does not ask again; the line applies only while no subagent tool is available. If the user declines, stop and record nothing.

## Tasks

| Task | When | The worker does |
|---|---|---|
| `implement` | Executor is `claude`, or Codex fell back | Implement the phase with `kit-implement --from-plan`, this phase only |
| `verify` | After implementation and after each fix | Run `kit-test` for the phase; on failure, if [fix routing](fix-routing.md) picks Claude and budget remains, fix with `kit-fix` and test again |
| `revise` | After a Gate 2 rejection that [fix routing](fix-routing.md#user-rejection) gives to Claude | Apply the user's feedback with `kit-fix` (one round), then test and fix within the remaining budget |

The worker never calls Codex. When routing picks Codex, it stops and returns `needs-codex` with trimmed evidence. The coordinator then runs `codex exec resume` in the background and starts a new `verify` worker.

## Prompt

Fill in the fields of the template and nothing else: no extra notes, lessons or context from the conversation. `Previous evidence` and `User feedback` come from the current phase only. What a later phase needs to know belongs in its phase file. The same rule applies to [Codex prompts](codex-handoff.md#implement-prompt).

```text
You are a phase worker for an autopilot run. Task: <implement | verify | revise>.

Plan overview: <path to plan.md>
Phase file: <path to phase-NN-*.md>
Project root: <path>
Codex: <available | unavailable>
Fix rounds already used: <n> of 3
Previous evidence (verify after a fix): <trimmed failing output, or "none">
User feedback (revise only): <verbatim, or "none">

Rules:
- Read the plan overview and this phase file only.
- The working tree may already hold uncommitted work for this phase. Check git status and build on it; do not revert it.
- Before each step, load its skill with the Skill tool and follow it: kit-implement to implement, kit-test to run the checks, kit-fix to fix a failure or apply user feedback.
- Do not edit plan files, tick todos, change statuses, commit, push or switch branches.
- Do not call Codex.
- Count every fix you apply as one round. Applying the user feedback of a revise task is one round too. Stop when the total reaches 3.
- If a fix needs a large rework, many modules, or a requirement the implementation misread, stop and return needs-codex. When Codex is unavailable, fix it yourself within the budget instead.
- Never skip, disable or weaken tests, and never report a skipped check as passing.
- A failure the plan overview records as `Baseline: ...; blocks: no` was there before this phase. Do not fix it or count it as a round, and it does not make the status failed. Report that check as failed (baseline), and add a line to notes if its failure differs from the recorded one.

Return only this report:
status: passed | failed | needs-codex | blocked
fix_rounds_used: <total including earlier rounds>
changed_files: <paths>
checks: <command: passed | failed | failed (baseline) | not-run>, one per line
evidence: <failing output trimmed to the relevant lines, or "none">
notes: <remaining risks for the user's review, under 10 lines>
```

## Using the report

- `passed` from `implement`: run the scope check, then start a `verify` worker.
- `passed` from `verify` or `revise`: go to Gate 2 and build its report from `changed_files`, `checks` and `notes`, without running the checks again yourself. Do not commit before the user accepts.
- `failed` with budget left: start a new `verify` worker with the evidence. With the budget used up, set the phase to `blocked` and stop.
- `needs-codex`: run `codex exec resume` with the evidence, count it as a fix round, then start a new `verify` worker.
- `blocked`: stop and report.

Record `fix_rounds_used` in `plan.md` after every report.

# Codex handoff

Checked against `codex-cli 0.172.0`; run and resume were first checked against 0.167.0. Run `codex exec --help` when a flag is rejected, and update this file.

## Preflight

Run once per autopilot run, before Gate 1. Codex is available only when all three steps pass; a user who has Codex but has never run it in this project must still pass.

1. **Find the binary.** Try in order and stop at the first hit: `command -v codex`; the user's own shell, `"$SHELL" -lic 'command -v codex' 2>/dev/null | tail -1` (login and interactive, so it catches nvm, asdf and other PATH set up only in `.zprofile` or `.zshrc`); then `~/.local/bin/codex`, `/opt/homebrew/bin/codex`, `/usr/local/bin/codex` and `"$(npm prefix -g 2>/dev/null)/bin/codex"`. Use the found path in place of `codex` in every command of this run. Record the path and `codex --version`. Nothing found: Codex is unavailable (`not-installed`); say that a Codex desktop app or IDE extension alone does not put the CLI on PATH.
2. **Login.** `codex login status`. Non-zero exit (it prints `Not logged in`): Codex is unavailable (`not-logged-in`).
3. **Probe.** One real call from the project root proves the plan, the quota and access to this project, which steps 1 and 2 cannot. Run it in the foreground with a 120-second tool timeout (no `timeout` binary; macOS may not have one):

   ```sh
   echo "Reply with the single word OK." | codex exec -C "<project root>" --skip-git-repo-check --ephemeral -s read-only \
     -m gpt-6.1-sol -c 'model_reasoning_effort="low"' --json \
     -o "<reports>/<ts>-codex-probe.txt" - \
     > "<reports>/<ts>-codex-probe.jsonl" 2> "<reports>/<ts>-codex-probe.stderr.log"
   ```

   Exit 0 and a result file containing `OK`: Codex is available. Otherwise classify the failure with [the table](#failure-classification); a timeout is `unknown`. It takes about 10 seconds and a little quota; the read-only sandbox lets Codex change no project file, its output goes only to the three report files and `--ephemeral` keeps no session. Do not read `~/.codex/auth.json` to guess the plan: its claims can be weeks out of date.

Show the result at Gate 1 as one line: available (path, version) or unavailable (class and the evidence line).

## Run

Files go under `plans/<plan>/reports/` with a local timestamp `<ts>` (`YYYYMMDD-HHmm`) and phase number `NN`:

- `<ts>-codex-phase-NN-prompt.md`: the prompt below.
- `<ts>-codex-phase-NN.jsonl`: event stream (stdout).
- `<ts>-codex-phase-NN.stderr.log`: stderr.
- `<ts>-codex-phase-NN-result.json`: final message, shaped by [the result schema](codex-result.schema.json).

From the project root, run this with the shell tool's background option, so a long phase does not hit the foreground timeout:

```sh
codex exec -C "<project root>" --skip-git-repo-check -s workspace-write -m gpt-6.1-sol -c 'model_reasoning_effort="medium"' --json \
  --output-schema "<this skill>/references/codex-result.schema.json" \
  -o "<reports>/<ts>-codex-phase-NN-result.json" \
  - < "<reports>/<ts>-codex-phase-NN-prompt.md" \
  > "<reports>/<ts>-codex-phase-NN.jsonl" 2> "<reports>/<ts>-codex-phase-NN.stderr.log"
```

- The first JSONL line is `{"type":"thread.started","thread_id":"<id>"}`. Save `<id>` in the phase's `Codex session` cell in `plan.md`.
- A finished turn ends with `{"type":"turn.completed","usage":{...}}`. Read the result file, not the whole stream.
- `--skip-git-repo-check` lets Codex run in a project that is not a Git repository and was never trusted in Codex; without it `codex exec` exits 1 before any API call. `-C` and the sandbox still bound what Codex may change. Never pass `--trust`: it writes permanent trust into the user's Codex config.
- Pins `gpt-6.1-sol` at `medium` reasoning effort, matching `kit/agents.json`. Do not pass `-p` unless the user asks. Change the pinned model or effort in both places.

## Resume for a fix round

`codex exec resume` has no `-C` or `-s` flags. Run it from the project root and set the sandbox through config:

```sh
codex exec resume "<thread id>" --skip-git-repo-check -m gpt-6.1-sol -c 'sandbox_mode="workspace-write"' -c 'model_reasoning_effort="medium"' --json \
  --output-schema "<this skill>/references/codex-result.schema.json" \
  -o "<reports>/<ts>-codex-phase-NN-fix-R-result.json" \
  - < "<reports>/<ts>-codex-phase-NN-fix-R-prompt.md" \
  > "<reports>/<ts>-codex-phase-NN-fix-R.jsonl" 2> "<reports>/<ts>-codex-phase-NN-fix-R.stderr.log"
```

The fix prompt holds only the trimmed failure evidence (failing commands, the relevant lines of output, files involved), the user's feedback when this is a rejection, and the same rules as the implement prompt. Codex already has the phase context in that session.

## Implement prompt

The prompt must stand alone, because the project may not have FridayNight installed for Codex. Fill in its fields and nothing else, in the implement prompt and in a fix prompt alike: add no notes, lessons or feedback from another phase ([prompt rule](phase-worker.md#prompt)).

```text
Implement exactly one phase of an approved plan, then stop.

Plan overview: <path to plan.md>
Phase file: <path to phase-NN-*.md>
Project root: <path>

Rules:
- Read the plan overview and this phase file only. Implement every step of this phase and nothing from later phases.
- Keep the values under the plan's Global Constraints exactly, and produce and consume what the phase's Interfaces section says.
- When the phase file says `TDD: yes`, write each test first, run it and see it fail, then write the code. Add `RED: <command> → <failing line>` and `GREEN: <command> → <passing line>` lines to notes.
- Change only the files the phase lists. If another file must change, keep the change minimal and list it in out_of_scope with the reason.
- Do not edit plan files, tick todos or change statuses.
- Do not commit, push, create branches or rewrite Git history.
- Do not use any orchestration or autopilot skill.
- Run the phase's acceptance checks and the project's relevant tests when they can run in this sandbox. Report each one honestly as passed, failed or not-run.
- Never skip, disable or weaken tests, and never silence errors with suppression comments or broad casts.
- Do not claim a check passed without running it and reading its output; do not call a failure pre-existing or unrelated to avoid fixing it; do not change a test to match your code unless the test contradicts the phase file.
- For each decision the phase file does not dictate, add a line to notes: `Ruling: <what you decided> — <why> — <what it costs if wrong>`.
- If you are blocked, stop and explain in notes.

Return the final answer as JSON matching the provided schema.
```

## Failure classification

When `codex exec` exits non-zero, or the result file is missing or empty, classify from the last `{"type":"turn.failed","error":{"message":...}}` event in the JSONL (`grep '"turn.failed"'`), then stderr. Codex retries a failing connection about ten times first and logs each attempt as an `error` event starting with `Reconnecting...`; those alone do not mean failure. Observed with 0.167.0 and 0.172.0 when logged out: exit 1, no result file, `turn.failed` with `unexpected status 401 Unauthorized`. Observed with 0.172.0 in a project that is neither a Git repository nor trusted, without `--skip-git-repo-check`: exit 1, `Not inside a trusted directory and --skip-git-repo-check was not specified.` on stderr.

| Evidence | Class | Action |
|---|---|---|
| `401`, `403`, `unauthorized`, `not logged in`, `login`, `authentication` | unavailable (`auth`) | Fall back to Claude for the rest of the run |
| `429`, `rate limit`, `usage limit`, `quota`, `insufficient`, `billing`, `subscription`, `plan` limit | unavailable (`quota`) | Fall back to Claude for the rest of the run |
| `command not found`, executable missing | unavailable (`not-installed`) | Fall back to Claude for the rest of the run |
| `Not inside a trusted directory`, `--skip-git-repo-check` | `config` | Not a Codex outage: tell the user with the evidence line, add the missing `--skip-git-repo-check` and retry the same call once. It does not count as a fix round. Only a second failure falls back to Claude (`config`) |
| Exit 0 with a result file, but checks fail or `status` is `partial` | task failure | Normal fix loop, which counts a round |
| Anything else | unknown | Retry the same call once; on a second failure treat it as unavailable (`unknown`) |

On fallback:

- Keep the working tree as it is. An `implement` [phase worker](phase-worker.md) continues the phase from it.
- Tell the user in one line, with the class and the matching evidence line.
- Record the executor as `codex→claude (<class>)` in `plan.md`.
- Do not call Codex again in this run.

The retry for an unknown failure does not count as a fix round.

## Token discipline

- Do not read the whole JSONL. Use `grep` or `tail` on it, and on stderr, only for failure classification.
- Read the result JSON and `git diff --stat`. Open individual files only where a check failed or the scope check flagged them.

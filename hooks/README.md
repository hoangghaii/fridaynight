# Hooks

One portable Node.js adapter (`adapter.cjs`) serves Codex (`.codex/hooks.json`) and Claude (`.claude/settings.json`). It parses JSON stdin, tolerates unknown or malformed payloads, has no network dependency and never runs a shell.

| Mode | Event | Behavior |
| --- | --- | --- |
| `pre` | `PreToolUse` (shell, file read/edit tools, Codex `apply_patch`) | **Blocks** (exit 2 with the reason on stderr) recursive force deletes of `/`, `~`, `$HOME`, `.`, `..` or `*`; `git push --force`/`-f` without `--force-with-lease`; `git reset --hard`; `git clean -f`; and reading or editing secret files (`.env*` except `.example`/`.sample`/`.template`/`.dist`, `*.pem`, `*.key`, SSH keys). Also advises on searches that explicitly include `node_modules`, `.git` or `__pycache__`. |
| `post` | `PostToolUse` (edits) | Advises once per file per session when an edited **source** file exceeds 200 lines. Markdown, JSON, lockfiles and other non-code files are ignored. |
| `session` | `SessionStart` | When `plans/` has a plan with open `- [ ]` todos, injects the newest such plan and its next open phase as context. In Claude, on a fresh start (not resume, clear or compact), also shows the user a one-line tip (`systemMessage`, not sent to the model) suggesting the [prismantis](https://github.com/NahumLitvin/prismantis) plugin and `/fnkit-prismantis`, until it is installed or declined. Silent otherwise. |
| `flag` | none (run by `fnkit-prismantis`) | `adapter.cjs claude flag prismantis installed\|remind-off\|remind-on` updates the tip state. |

The tip state is per user, in `~/.fridaynight/state.json` (`FRIDAYNIGHT_STATE_DIR` overrides the directory): `{"prismantis": {"installed": false, "remind": true}}` by default. `installed` is also set when `prismantis@…` appears in Claude's `plugins/installed_plugins.json`. Delete the file or run the `remind-on` flag to see the tip again.

The block message tells the agent to ask the user. To permit a rule in a project, create `.fridaynight/config.json`:

```json
{"guard": {"allow": ["force-push", "reset-hard", "git-clean", "rm-rf", "secrets"]}, "maxLines": 300}
```

List only the rules you need. `{"guard": false}` disables blocking entirely. This file is not managed by the installer, so updates keep it.

In the Claude plugin (`plugins/fridaynight`), the same adapter runs from `${CLAUDE_PLUGIN_ROOT}`. It reads the project from `CLAUDE_PROJECT_DIR`, and at session start also injects the kit instructions (`instructions.md`) unless the project has a CLI install.

The launcher locates `.fridaynight/hooks/adapter.cjs` by walking up from the session working directory, so nested project directories and paths with spaces work without shell-specific environment variables. The legacy mode names `search` and `modularization` still map to `pre` and `post`. Review and trust the project and its hook definitions in the host UI before use.

Formatting and linting after edits are project-specific: add them as your own host hooks (for example a `PostToolUse` command running your formatter on the edited file). The installer preserves user hooks next to the managed ones.

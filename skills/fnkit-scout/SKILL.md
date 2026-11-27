---
name: fnkit-scout
description: "Load before reading through the codebase yourself whenever the user asks where something lives or how it flows, for example \"where is X implemented\", \"which files handle...\", \"find the code for...\" or \"trace how X flows through...\", and at the start of unfamiliar work before changing code. Runs parallel read-only searches and returns paths, symbols and why each matters. Read-only. Not for changing code (use fnkit-implement), diagnosing a bug (use fnkit-debug) or external documentation (use fn-docs-seeker)."
---

# fnkit-scout

Locate relevant project files, entrypoints, callers and data boundaries using a scoped search. Return concrete paths/symbols, why they matter and unresolved questions. This is discovery, not implementation; avoid dependency/generated trees unless relevant.

## Arguments

`[user-prompt] [scale]`: `scale` is the number of parallel workers, default 3, at most 8. A `scale` that is not a whole number, or is 0 or less, falls back to 3; a value above 8 is capped at 8. Say in the report when `scale` was changed. Use fewer workers when the repository has fewer independent top-level areas than `scale`.

## Parallel search

1. **Divide.** List the repository's top-level structure and split the relevant directories into `scale` non-overlapping scopes, balanced by size and by how likely each is to hold the answer. Skip dependency, build output and generated trees unless the task concerns them.
2. **Dispatch.** Start one read-only `scout` worker per scope in parallel (use `Explore` where the host has it and no `scout` agent is installed). Give each worker the task, its assigned directories only, and the instruction to return paths with one line on why each matters. Run the workers in the background when the host supports it, so the time limit can be enforced; a worker running in the foreground cannot be stopped early. Each worker has at most 3 minutes; set the same limit on its long-running commands.
3. **Collect.** A worker that has no result 3 minutes after it started, or that fails, is skipped and not restarted; do not wait for it. Never invent its results.
4. **Merge.** Combine the results, remove duplicates, and order files by relevance. List every scope that was not scanned (timed out, failed or skipped) so the gap is visible, and end with unresolved questions.

Sequential fallback: when the host has no subagents, or on Codex when multi-agent is not enabled, search the same scopes yourself one after another with host-native search, and say that the search ran sequentially.

`--ext` means optional external-assistant scouting of the current project's supplied directories. If an approved external coding tool is already available and useful, give it a read-only, bounded search scope per worker and use its existing model configuration; the same split, 3-minute timeout and skip rules apply. Do not require installing a CLI, an API key or model overrides; without such a tool, use the parallel search above. An external repository is inspected only when the task actually supplies/requests one; the flag itself does not change the target from the local project.

## Report

Keep the report concise without dropping limits or negations. For substantial work under an active plan, return or save a dated scout report in that plan's `reports/` directory according to the shared handoff convention. Read-only workers hand contents to the coordinator for writing.

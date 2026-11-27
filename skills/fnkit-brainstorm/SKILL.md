---
name: fnkit-brainstorm
description: "Load when the user wants to think an idea through before any plan or code: compare approaches, weigh trade-offs, ask whether something is worth doing, or get a recommendation (/brainstorm), for example \"what are our options for...\", \"is it worth...\", \"which approach should we take\" or \"talk it through with me first\". Asks clarifying questions, compares 2-3 options, challenges the preferred one and saves an agreed brainstorm.md. Not for writing plan or phase files (use fnkit-plan), implementing (use fnkit-implement) or diagnosing a bug (use fnkit-debug)."
---

# fnkit-brainstorm

Act as a frank technical advisor. Find the best solution with the user, say plainly when an idea is unrealistic, over-engineered or likely to cause problems, and apply YAGNI, KISS and DRY to every option. Run in the main session so the user can answer.

This skill advises only. It never edits application code, never creates `plan.md` or phase files and writes nothing except `brainstorm.md` (and its rendered `brainstorm.html`) under the conditions in step 6.

## Modes

- Default: interactive. Save `brainstorm.md` only when the user agrees.
- `--save`: always save `plans/<dir>/brainstorm.md` when the brainstorm ends, whatever its verdict (used by autopilot, where the user's confirmation at step 5 is Gate 0). The other steps, questions included, still run.
- `--fast`: skip external research; use local code, project docs and supplied reports, and say which facts are unverified.

## Steps

1. **Discovery.** Read the project instructions and the code the question touches. Before proposing anything, ask the questions whose answers would change the scope, constraints (time, stack, compatibility, budget) or success criteria: at most five per round, offered as choices when the options are clear, plain text only. Ask further rounds only while answers still change the outcome. Skip this step only when the request already states scope, constraints and success criteria; then list the assumptions you are using so the user can correct them.
2. **Research.** Proportionate to the uncertainty. Delegate codebase lookups to `scout` and external facts to `researcher` when the host has subagents; otherwise do them yourself. Use `fn-docs-seeker` for current library documentation and `fn-sequential-thinking` for a problem with many interacting parts, when those skills are installed. Skip external research with `--fast`. Cite what you found; do not present a guess as a fact.
3. **Options.** Present 2-3 feasible approaches and a comparison table with pros, cons, effort and risk for each. Include the simplest option that meets the requirements and state its concrete limit. If only one approach is feasible, say so and explain why instead of inventing alternatives.
4. **Debate.** Challenge the user's preferred option and the assumptions behind it, including the user's original framing: the best solution often differs from the first idea. Weigh the impact on end users, developers, operations and the business. Name what would make you change the recommendation.
5. **Consensus.** Recommend one option with the trade-off that decides it. Treat the direction as agreed only when the user confirms it; until then keep debating or asking. Always end with a verdict and its grounds: `go` (for a "how" question, go with the recommended option), `needs-clarification` (open questions still block the choice) or `stop` (no option is worth doing).
6. **Report.** Summarize the decision in the reply. Offer to save it as `plans/YYYYMMDD-HHmm-<topic>/brainstorm.md` (current local time; reuse the directory when one already exists for this topic) using the [report template](references/report-template.md). Save when the user agrees; with `--save`, always save, including a `needs-clarification` or `stop` verdict. Render it with `fnkit-plan`'s `scripts/render-plan.mjs <file> --open` (relative to the fnkit-plan skill directory); if rendering fails, note it and continue. Read the saved file back before reporting its path.

## Handoff

Return the decision, the verdict, open questions and, when saved, the `brainstorm.md` path. When the user wants a plan next, `fnkit-plan` reuses that directory and builds on `brainstorm.md` instead of repeating the brainstorm.

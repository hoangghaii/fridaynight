---
name: fnkit-plan
description: "Load when the user asks to plan, design, break down, or compare and evaluate approaches before coding, for example \"how should we...\", \"compare ways to...\", \"recommend an approach\" or \"don't implement yet\". Brainstorms options (--brainstorm) or writes a persisted plan (plan.md plus phase files). Not for implementing (use fnkit-implement) or diagnosing a bug (use fnkit-debug)."
---

# fnkit-plan

Read project instructions and the relevant code, then choose the mode before creating artifacts. Apply YAGNI, KISS and DRY. Do not implement during planning.

## Brainstorming: --brainstorm

Do this in the main session (delegate codebase lookups to `scout` and external facts to `researcher` when useful). Clarify the objective and constraints, compare feasible options, challenge assumptions, identify risks and recommend one approach with reasons. Report a decision summary and open questions. When the question is whether an idea is worth doing, end with `go`, `needs-clarification` or `stop` and the grounds for it; when it is how to do it, end with the recommended option and the trade-off that decides it. This mode does not write code or phase files. At the end, offer to save the summary as `plans/YYYYMMDD-HHmm-<topic>/brainstorm.md` (understanding of the idea, options, comparison, recommendation, risks, open questions; a Mermaid diagram where a flow or structure is easier to see than to read; when the `fn-diagram-design` skill is installed and Mermaid cannot show it clearly, draw it with that skill and link the HTML) and render it with `scripts/render-plan.mjs <file> --open`; save only when the user agrees. Move to implementation planning when that is requested; the plan reuses that directory and builds on `brainstorm.md` instead of repeating the brainstorm.

## Implementation planning

1. **Understand**: read project docs and scoped code ([codebase understanding](references/codebase-understanding.md)). Research only material uncertainties ([research phase](references/research-phase.md)); reuse supplied scout/research reports instead of repeating them.
2. **Design**: pick the simplest approach that meets the requirements, covering security, performance and compatibility ([solution design](references/solution-design.md)).
3. **Write the plan** following [plan organization](references/plan-organization.md) and [output standards](references/output-standards.md). Unless the user asks for inline-only output, create `plans/YYYYMMDD-HHmm-<topic>/` in the target project using current local time. Reuse the supplied plan when revising or continuing it.
   - `plan.md`: scope, approach, dependencies and a status table linking every phase.
   - `phase-01-<name>.md`, `phase-02-<name>.md`, …: one file per meaningful phase with scope, affected files, ordered steps, todo checkboxes, acceptance checks and material risks.
   - When they have content: Global Constraints and Review Focus in `plan.md`, Interfaces in each phase that exchanges something with another, and `TDD: yes` only for phases where the user chose TDD ([plan organization](references/plan-organization.md)).
   - `research/`, `reports/`, `scout/`: only for artifacts actually produced.
4. **Verify**: read back the saved files and check relative links. Run `scripts/check-plan-coverage.mjs plans/<dir>` and check that each requirement is observable ([requirements](references/plan-organization.md#requirements-acceptance-ids-and-clarification)); a plan with errors or open `[NEEDS CLARIFICATION]` markers is reported as not ready to implement. For a multi-phase plan, record the [interface check](references/plan-organization.md#verification-and-handoff) in `plan.md`. Render the HTML view with `--open` ([plan organization](references/plan-organization.md#html-view-planhtml)); if rendering fails, note it and continue. Return the actual overview path, the `plan.html` path and a phase summary; never claim proposed files exist. A read-only planner returns per-file contents; the coordinator writes and verifies them.

Small tasks (one or two phases) may use a single `plan.md` with inline phases.

## Planning modes

- `--fast`: no external research. Use supplied reports, local documentation and scoped code analysis. Disclose missing evidence rather than silently browsing.
- `--hard`: expand investigation and risk analysis where complexity warrants it.
- `--two`: produce two detailed, feasible implementation plans: a root comparison overview linking two approach subdirectories, each with its own `plan.md` and phase files, then recommend one. If only one approach is feasible, explain why instead of fabricating another.
- `--ci`: retrieve the supplied GitHub Actions job logs (host GitHub tools or `gh`), inspect workflow configuration and identify the observed failure before planning repairs. Record unavailable logs as a limitation.
- `--cro`: plan website conversion improvements from the actual page and source: headline/value clarity, CTA, message consistency, friction, trust, objections, mobile accessibility and measurable experiments, without invented uplift percentages.

Hand off the overview path, phase order, assumptions and unresolved questions.

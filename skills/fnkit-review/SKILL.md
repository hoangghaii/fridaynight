---
name: fnkit-review
description: "Load to review a diff, branch or codebase (--codebase) for correctness, security, regressions and missing tests, and whenever the user relays review feedback to evaluate (\"the reviewer says X, are they right?\"). Use before claiming work is done or before merge. Read-only unless fixes are requested; not for running tests (use fnkit-test)."
---

# fnkit-review

Read the diff and trace affected call paths. Review data handling, permissions, compatibility, error paths, async/resource cleanup, performance, dependencies and configuration in proportion to the change. Run applicable type/lint/build checks for evidence. Report each finding with severity, `file:line`, a concrete failure scenario and a suggested correction. Avoid speculative findings and do not turn a small edit into a full audit.

Review is read-only unless fixes are requested. Practices: [review practices](references/review-practices.md), [requesting a review](references/requesting-code-review.md), [receiving feedback](references/code-review-reception.md) and [verification before completion](references/verification-before-completion.md).

## Plan-driven work

Compare the diff and check evidence against the relevant phase's acceptance criteria and TODOs. Report incomplete work and proposed status corrections; the coordinator updates plan files. Request missing diff/log/test evidence from the coordinator when read-only tools cannot obtain it.

## --codebase

Review architecture and priority risks beyond a diff. Produce a prioritized improvement overview and phase files for actionable findings, following the `fnkit-plan` conventions; a read-only reviewer hands full contents to the coordinator to save. Do not apply repairs merely because review was requested, and do not create an empty plan when nothing is actionable.

## --converge

Check the current behaviour against a whole plan, not a diff. Use the supplied plan or the clearly active one. It needs `## Requirements`; without it, say the plan must define requirement IDs first ([plan organization](../fnkit-plan/references/plan-organization.md#requirements-acceptance-ids-and-clarification)) and stop. Run `fnkit-plan`'s `scripts/check-plan-coverage.mjs <plan dir>` (relative to the fnkit-plan skill directory) and report its result; coverage only proves the links exist.

Read each `R` and the acceptance lines that refer to it, then trace the behaviour through entry points, code paths and existing tests. Check every `R` even when its todos are ticked or its phase is `done`: those are claims to check, not evidence. Run checks that give evidence without changing tracked files, such as the project's tests. Strictly read-only otherwise: do not change code, plan files, todos, the Git index or branches.

Report one row per `R`: `met` with the evidence, or a gap with a severity (`critical`, `high`, `medium`, `low`), `file:line` or the check you ran, and the remaining work:

- `missing`: the behaviour is absent; `partial`: it exists but does not fully meet the requirement; `contradicts`: the code does something the requirement or a Global Constraint rules out.
- `cannot_verify`: name what is missing to decide (a service, data, credential) rather than guessing.

You may add findings within the plan's scope (a ticked todo the code does not do), each with a severity, evidence and the plan section it comes from. Mark `unrequested` behaviour only as information, and only when a reliable base exists and its diff shows the branch adds behaviour the plan does not call for; code older than the base is never `unrequested`. End with `verdict: clean | blocking` (`blocking` when any gap or finding is `critical` or `high`) and `cannot_verify: <items, or none>`. Do not create plan files or tasks; the coordinator decides what to do with the gaps.

## Receiving feedback

Verify each comment technically before acting: restate it, check it against the code, push back with evidence when it is wrong, and ask about unclear items before implementing any of them. No performative agreement.

Hand off the findings, checks run, changed paths (if fixes were requested) and remaining uncertainty.

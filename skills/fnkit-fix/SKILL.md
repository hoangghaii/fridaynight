---
name: fnkit-fix
description: "Load before editing code to fix any bug, failing test, type error, log error, UI defect or CI failure, including short requests like \"fix it\", \"make this test pass\" or \"the build is broken\". Provides the root-cause-first repair procedure and the checks to rerun. Not for diagnosis-only requests that say not to change code (use fnkit-debug)."
---

# fnkit-fix

Identify the failing behavior before editing. --logs starts from logs; --ci starts from the failing job; --types scopes compiler errors; --test scopes a failed test; --ui checks browser behavior. --hard runs the numbered steps under [--hard](#--hard); --fast applies to well-understood fixes. Find the root cause first ([systematic debugging](../fnkit-debug/references/systematic-debugging.md)) and make the fix at its source, add a meaningful regression check where warranted and rerun the relevant checks.

Treat mode flags as task parameters. Preserve user scope and existing instructions. Use equivalent host tools. Hand off the verdict, changed paths, checks and remaining uncertainty.

## Verdict

End every fix with one verdict, based on evidence about the reported symptom ([verification](../fnkit-debug/references/verification.md)), in any environment (local, CI or another one you may use):

- `verified`: the original reproduction was rerun and passes, or an equivalent regression test was shown to reproduce the same symptom before the fix and passes after it.
- `partial`: the evidence does not yet confirm the original symptom is gone, for example a flaky failure or no environment that reproduces it. State what was checked, what is missing and why. A green test suite alone is `partial`.
- `failed`: the symptom still occurs, or the verification found a remaining defect related to the fix. Give the reproduction or check, the observed result and what remains open.

For `--types`, use the project’s actual type-check command and repair the underlying types. Do not introduce `any`, broad casts or suppression comments merely to hide errors. Rerun the relevant checks after the correction.

For `--logs`, use the supplied log path or default `logs.txt` in the target project. If absent, reproduce/capture relevant diagnostic output where feasible and disclose unavailable evidence. For `--ui`, read design guidance and verify the targeted component visually with screenshots and interaction checks. Choose default depth by actual complexity; reuse an active relevant plan rather than creating duplicates.

## --hard

For a hard or recurring issue. Use `fn-sequential-thinking` to break the problem into ordered steps and `fn-problem-solving` when an approach stalls, when those skills are installed; check the installed skills catalog and load any other skill the issue needs. When the user supplies screenshots or video, first describe the symptom in enough detail to predict root causes (`fn-ai-multimodal` when installed). Use the roles when the host has subagents; without them, do the same steps yourself in order.

1. **Root cause.** `debugger` finds the root cause and reports its evidence.
2. **Research.** `researcher` checks the root cause against external sources, only when it involves a library, platform or error that the local code does not explain.
3. **Plan.** Create or reuse a phased repair plan with `fnkit-plan`, based on those reports.
4. **Fix.** Implement the plan step by step, at the source of the defect.
5. **Test.** `tester` writes a regression test that reproduces the symptom and runs the relevant checks.
6. **Repeat.** On a failure, `debugger` finds its root cause, fix it and go back to step 5 until the checks pass. Never skip or weaken a failing test.
7. **Review.** `code-reviewer` reviews the fix. Fix `critical` and `high` findings and repeat step 5.
8. **Report.** Give the verdict, changed paths, checks and open questions, and ask the user to review the change. Commit only when the user asks.

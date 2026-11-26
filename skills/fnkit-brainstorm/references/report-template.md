# brainstorm.md template

Save as `plans/YYYYMMDD-HHmm-<topic>/brainstorm.md`. Keep every heading; write "None" under one that has no content rather than dropping it. Be concise, not lossy: keep negations, limits, numbers, paths and identifiers exact.

Add a Mermaid block where a flow or structure is easier to see than to read. When the `fn-diagram-design` skill is installed and Mermaid cannot show it clearly, draw it with that skill and link the HTML file instead. Render the result with `node <fnkit-plan skill dir>/scripts/render-plan.mjs plans/<dir>/brainstorm.md --open`, which writes `brainstorm.html` beside it.

```markdown
# Brainstorm: <topic>

Date: YYYY-MM-DD

## Problem and requirements

<The idea restated in one or two sentences, who it is for, and what is in and out of scope.>

- Constraints: <time, stack, compatibility, budget>
- Assumptions: <only when Discovery was skipped or left gaps>

## Options

| Option | Pros | Cons | Effort | Risk |
|---|---|---|---|---|
| A. <name> | ... | ... | S / M / L | low / medium / high |
| B. <name> | ... | ... | ... | ... |

<One short paragraph per option when the table is not enough. If only one option is feasible, say why.>

## Recommendation

<The chosen option, the trade-off that decides it, and what the debate challenged.>

## Implementation risks

- <Risk>: <mitigation>

## Success metrics and validation

- <Observable metric or behaviour>: <how to check it>

## Next steps and open questions

- Next: <first step, usually `fnkit-plan` on this directory>
- Open: <question that is still unanswered, or "None">

Verdict: go | needs-clarification | stop — <grounds>
```

Keep the `Verdict:` line last so a reader and `fnkit-plan` find it without parsing the body. Use `needs-clarification` while an open question would change the recommendation and `stop` when the idea is not worth doing; give the grounds either way.

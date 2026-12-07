# Plan Creation and Organization

## Location and ownership

Save requested implementation plans under `plans/YYYYMMDD-HHmm-<topic>/` in the target project. Obtain the timestamp from the local runtime. Follow an existing project convention or reuse the supplied plan directory when revising a plan. Do not overwrite an unrelated plan with a colliding name; choose a distinct suffix. Plans under `plans/archived/` are finished: never reuse or revise them as the active plan.

A coordinating agent with write access persists the plan. A read-only planner returns proposed file paths and complete contents to that agent. If no writer is available, disclose the limitation rather than claiming files were saved. Respect an explicit user request for inline-only output.

## File layout

```text
plans/YYYYMMDD-HHmm-search/
├── plan.md
├── phase-01-keyword-search.md
└── phase-02-pagination.md
```

This is an example, not a mandatory phase list. Create one file for each meaningful phase of the actual task. Prefer phases that each end in behaviour a user or caller can try and accept on its own, as above: phase 1 makes `GET /search?q=` find products by keyword, phase 2 adds `page` and `limit` to the same endpoint. Split by layer (data model, then API, then UI) only when a dependency or a rollback needs its own boundary, such as a migration that must ship and run first. A small plan may need one phase. Avoid empty phases or automatically adding setup, onboarding or project-management work. Create `research/`, `reports/` or `scout/` only when producing those artifacts. A saved brainstorm lives beside the plan as `brainstorm.md`.

## Overview: plan.md

Keep the overview concise, preferably under 80 lines. Open with an **Understanding** section the user can check before any work starts: the user's idea restated in two or three sentences, what will be built, what will not, and what the user will observe when it is done, written from the user's point of view rather than as file lists or commands. Then include the goal, scope and exclusions, key decisions, dependencies, assumptions and unresolved questions. Add a table with each phase's status and a relative Markdown link to its file, for example a link labeled Keyword search pointing to `phase-01-keyword-search.md`. Keep phase details in the linked files.

Add these sections after Understanding only when they have content; reviewers and implementers read them, so keep them short:

- **Global Constraints**: values the result must keep exactly (names, limits, formats, versions, paths), copied verbatim from the request or the code, each with its source. A paraphrase is not a constraint.
- **Review Focus**: at most five kinds of defect the tests are likely to miss, such as authorization on an error path or backward compatibility of a public API. Not a restatement of the acceptance checks.

## Requirements, acceptance IDs and clarification

Use requirement IDs when the plan has behaviour to accept, which is most multi-phase plans. Put them in `plan.md` under `## Requirements`, one per line, from the user's point of view:

```markdown
## Requirements

- R1: `GET /search` with an empty `q` returns `[]`.
- R2: Results are kept for [NEEDS CLARIFICATION: 30 days or until the next import?].
```

Each phase's `## Acceptance` refers to the IDs it verifies: `- R1: <how it is verified>`, or `- R1, R2: <check>` when one check covers several. An ID may appear in several phases. Lines without an ID, such as ``- `npm test` passes.``, stay valid. A plan without phase files keeps its `## Acceptance` in `plan.md`. Only lines in those two sections count; a todo that names an ID is not an acceptance check, ticked or not.

Clarify while you write the requirements. Ask only what would change scope, compatibility or acceptance, about five questions per round, as a choice of options when the options are clear. Until the user answers, put `[NEEDS CLARIFICATION: <question>]` on the requirement it affects; once answered, rewrite that requirement with the decision and every condition the answer carries. A plan may be saved with open markers for the user to answer, but say it is not ready to implement.

When the plan will run under autopilot (orchestration pack), add an `Executor` column with `codex` or `claude` for each phase: `codex` by default, `claude` for small configuration, documentation or wiring phases and for phases that depend on judgment a handoff prompt cannot carry.

## Phases: phase-NN-name.md

Include the information needed to execute that phase:

- Scope, local date, priority, dependencies, implementation status and review status, and a `TDD: yes | no` line. Write `yes` only when the user chose test-driven development for the plan or this phase; then the phase's acceptance needs tests written before the code.
- An **Interfaces** section when the phase exchanges anything with another phase: `Consumes:` what earlier phases produce, `Produces:` what later phases use (functions and their signatures, types, endpoints, files, configuration keys). An implementer that reads only this phase relies on it.
- Relevant context/research links and the insights that affect the implementation.
- Files to create, modify or delete, with the reason for each change. Mark proposed paths as proposed when they do not exist yet.
- Requirements and architecture decisions where relevant.
- Ordered implementation steps and todo checkboxes.
- `## Acceptance`: acceptance criteria and concrete verification commands or observable checks, each tagged with the requirement IDs it verifies when the plan uses them.
- Material risks, security considerations and rollback steps where relevant, followed by next actions.

Follow project instructions and applicable development rules. Do not pad small phases with empty headings. Phase links are relative to the phase file, not to the project root.

## HTML view: plan.html

`scripts/render-plan.mjs` (relative to the fnkit-plan skill directory) renders `plan.md` and its linked phases into `plans/<dir>/plan.html`: a progress bar from the Status column, the phase chain as a stepper (done phases checked, the first unfinished phase as the single current step, blocked phases crossed; horizontal up to five phases, vertical beyond that and on narrow screens; each step links to its phase), each phase as a collapsible section with its todo count, and an "On this page" table of contents on wide screens. The page follows the system theme; a header button switches between light and dark and the browser remembers the choice. Fenced `mermaid` blocks in the Markdown are drawn too, in the page palette. Given a single Markdown file such as `brainstorm.md`, it renders that file to `brainstorm.html` beside it, without phases or progress. The page loads its renderers from a CDN, so it needs a network connection. The Markdown stays the only source of truth: never edit `plan.html`, regenerate it. The script writes `plans/<dir>/.gitignore` so the generated HTML is never committed, and `--open` opens it in the default browser; when no browser is available it only prints the path.

```sh
node <fnkit-plan skill dir>/scripts/render-plan.mjs plans/<dir> [--open]
node <fnkit-plan skill dir>/scripts/render-plan.mjs plans/<dir>/brainstorm.md [--open]
```

## Verification and handoff

Read back the saved overview and phases. Check that every phase link resolves and dependencies agree with execution order.

Run the coverage check before rendering:

```sh
node <fnkit-plan skill dir>/scripts/check-plan-coverage.mjs plans/<dir>
```

It skips plans that use no requirement IDs (exit 0). It fails (exit 1) when acceptance lines use IDs but `plan.md` has no `## Requirements` heading spelled exactly so, and on a `[NEEDS CLARIFICATION]` marker left in Requirements, a requirement with no acceptance line, an acceptance line naming an undefined ID, a duplicate or malformed ID or an unreadable phase link; exit 2 means it could not read the plan. It checks links only, so also read each requirement and its acceptance yourself: the expected behaviour must be observable (not "update works safely") and the failures that matter must be covered. Fix what you can; report the rest as open questions and the plan as not ready to implement.

When the plan has more than one phase, check interfaces between phases and record the result in `plan.md` below the phase table:

```markdown
## Interface check
| Phases | Shared | Finding |
|---|---|---|
| 1 → 2 | `GET /search` in `src/search.js` | Phase 2 keeps the meaning of `q`; a call without `page` or `limit` returns what phase 1 returns |
```

Slices that change the same file or endpoint are expected; the row records why the later slice keeps the earlier one's behaviour.

Write one row for each pair of phases that share a file or an interface, comparing what one produces with what the other consumes. When no pair shares anything, write one line saying so instead of the table; a bare "no conflicts" is not a check. Fix a mismatch in the plan before handing it off, or list it as an unresolved question. Return the real overview path and summarize the phases. Leave pending work pending; update status only when its acceptance criteria have been verified.

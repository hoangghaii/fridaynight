# Project docs layout

The project instructions list these seven files under `## Docs`; this table is the full contract. A test keeps both lists identical, so rename a file in both places or neither.

| File | Purpose | Contents | Created | Updated | Read by |
|---|---|---|---|---|---|
| `docs/project-overview-pdr.md` | What the product is and must do | Problem, users, scope and exclusions, functional and non-functional requirements, success criteria | `--init`, always | Scope or requirements change | `planner`, `fnkit-plan` |
| `docs/codebase-summary.md` | Map of the code | Top-level layout, main modules and their entry points, data flow, key dependencies, build and test commands | `--init`, always | Modules, entry points or commands change | `scout`, `planner`, `debugger` |
| `docs/code-standards.md` | How code is written here | Naming, structure, error handling, testing conventions, lint and format rules actually in use | `--init`, always | A convention is added or changed | `planner`, `code-reviewer` |
| `docs/system-architecture.md` | How the parts fit | Components and boundaries, data stores, external services, request or event flow, deployment topology at a high level | `--init`, always | A component, boundary or integration changes | `planner`, `code-reviewer` (boundary changes), `debugger` |
| `docs/project-roadmap.md` | Where the project is going | Current focus, next milestones, done milestones with dates, open risks; built from the README, open plans and `CHANGELOG.md` | `--init`, always; with nothing recorded it says so and lists no invented milestone | A plan with two or more phases is delivered, or scope or milestones change | People; `fnkit-implement` and `fnkit-docs --update` before they update it |
| `docs/design-guidelines.md` | How the interface looks and behaves | Tokens (color, type, spacing), components, states, accessibility and language rules | `--init`, only when the project has a user interface | New reusable tokens, components or patterns | `ui-ux-designer`, `fnkit-design`, `planner` (UI work) |
| `docs/deployment-guide.md` | How to ship and run it | Environments, configuration by variable name (never values), build, release, rollback, monitoring | `--init`, only when the project has deploy configuration (Dockerfile, CI deploy job, infrastructure as code, hosting config) | Deploy steps, environments or configuration change | `planner` (deploy work) |

## Rules

- **Equivalent paths.** When the project already keeps one of these under another name or combines several (for example `docs/architecture.md`), use that file and never create a duplicate. Report the mapping.
- **The code wins.** A doc is a starting point, not evidence. When a doc and the code disagree, trust the code and say which doc is stale; read-only roles report it and never edit docs.
- **Read only what the task needs.** Each role reads its own files, and only the sections relevant to the task.
- **No fabrication.** Never invent milestones, dates, percentages, metrics or test results. Configuration is named by variable, never by value.
- **Changelog.** Release notes stay in the project's existing changelog (normally `CHANGELOG.md` at the root); there is no changelog under `docs/`.
- **Large codebases.** `fn-repomix`, when installed, can pack the code to draft `docs/codebase-summary.md`; it is optional.

---
name: fnkit-docs
description: "Create (--init), summarize (--summarize) or update (--update) project documentation from the actual source code. Use when asked to write or refresh README, architecture or API docs. Not for marketing copy (use fnkit-content)."
---

# fnkit-docs

Use existing project documentation and preserve established paths. The `docs/` layout, what each file holds, when it is created and updated and which roles read it are in [docs layout](references/docs-layout.md). Do not implement application code or change project instructions unless explicitly requested.

- `--init`: inspect the codebase and create the files [docs layout](references/docs-layout.md) marks as always created, the roadmap included, then update README with concise getting-started/documentation guidance. Create the design guidelines only when the project has a user interface and the deployment guide only when it has deploy configuration; report each file you skipped and why. Build the roadmap only from the README, open plans and the changelog; with nothing recorded, say so instead of inventing milestones. Prefer established equivalent paths or a combined document already used by the project; do not create duplicates.
- `--summarize`: read the existing codebase summary (normally `docs/codebase-summary.md`) and return a summary report focused on the requested topics, defaulting to all topics. Accept the legacy focused-topics argument followed by a scan boolean, default `false`. Do not scan the entire codebase unless that boolean is true, `--scan` is supplied or the user explicitly requests it. If the summary is absent/stale and scanning is not authorized, report the limitation. This mode returns a report; it does not rewrite documentation, even when scanning is enabled, unless saving/updating is also requested.
- `--scan`: explicitly permit codebase discovery for the requested summary; keep the depth relevant to its topics.
- `--update`: reconcile README and every file of the [docs layout](references/docs-layout.md) that the actual changes made stale, following its "Updated" column. Touch an optional file only when it exists or now applies (a UI or deploy configuration was added). Update the roadmap when a plan with two or more phases was delivered or scope or milestones changed, and the existing changelog only where warranted; keep README focused and concise.

Preserve the exact case and spelling of API identifiers, parameters and request/response fields from source, schemas or contracts. Do not normalize them to a preferred prose convention. Edit `AGENTS.md` or `CLAUDE.md` only on an explicit project-instruction request. Verify paths, commands, links and version claims, and distinguish read-only findings/proposed edits from saved files.

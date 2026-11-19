# Component inventory

Baseline: 34 skill entrypoints, 16 roles, 53 commands and 4 workflows. The template is no longer activatable. Six imported snapshots and fourteen shared command workflows produce 53 active skill entrypoints. The `motion` pack later added five pinned snapshots (`remotion-video`, `manim`, `explainer-video`, `chart-animation`, `animation-principles`), for 58 active skill entrypoints.

| Old skill | New location | Decision | Reason |
| --- | --- | --- | --- |
| .claude/skills/aesthetic/SKILL.md | skills/fn-aesthetic | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/ai-multimodal/SKILL.md | skills/fn-ai-multimodal | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/backend-development/SKILL.md | skills/fn-backend-development | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/better-auth/SKILL.md | skills/fn-better-auth | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/chrome-devtools/SKILL.md | skills/fn-chrome-devtools | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/claude-code/skill.md | skills/fn-claude-code | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/code-review/SKILL.md | skills/code-review | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/databases/SKILL.md | skills/fn-databases | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/debugging/SKILL.md | skills/debugging | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/devops/SKILL.md | skills/fn-devops | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/docs-seeker/SKILL.md | skills/fn-docs-seeker | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/document-skills/docx/SKILL.md | skills/fn-docx | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/document-skills/pdf/SKILL.md | skills/fn-pdf | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/document-skills/pptx/SKILL.md | skills/fn-pptx | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/document-skills/xlsx/SKILL.md | skills/fn-xlsx | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/frontend-design/SKILL.md | skills/fn-frontend-design | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/frontend-development/SKILL.md | skills/fn-frontend-development | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/google-adk-python/SKILL.md | skills/fn-google-adk-python | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/mcp-builder/SKILL.md | skills/fn-mcp-builder | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/mcp-management/SKILL.md | skills/mcp-management | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/media-processing/SKILL.md | skills/fn-media-processing | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/mobile-development/SKILL.md | skills/fn-mobile-development | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/payment-integration/SKILL.md | skills/fn-payment-integration | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/planning/SKILL.md | skills/planning | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/problem-solving/SKILL.md | skills/fn-problem-solving | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/repomix/SKILL.md | skills/fn-repomix | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/research/SKILL.md | skills/fn-research | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/sequential-thinking/SKILL.md | skills/fn-sequential-thinking | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/shopify/SKILL.md | skills/fn-shopify | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/skill-creator/SKILL.md | skills/fnkit-skill-authoring | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/template-skill/SKILL.md | templates/skill | move | Template is not activatable |
| .claude/skills/threejs/SKILL.md | skills/fn-threejs | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/ui-styling/SKILL.md | skills/fn-ui-styling | revise | Shared portable skill; preserve bundled resources |
| .claude/skills/web-frameworks/SKILL.md | skills/fn-web-frameworks | revise | Shared portable skill; preserve bundled resources |

| Agent | Pack | File access | Decision |
| --- | --- | --- | --- |
| code-reviewer | core | read-only | revise |
| scout-external | core | read-only | revise |
| debugger | core | task scoped edits | revise |
| mcp-manager | core | task scoped edits | revise |
| database-admin | backend-data | task scoped edits | revise |
| researcher | core | read-only | revise |
| project-manager | core | task scoped edits | revise |
| copywriter | web | task scoped edits | revise |
| journal-writer | core | task scoped edits | revise |
| tester | core | task scoped edits | revise |
| planner | core | read-only | revise |
| docs-manager | core | task scoped edits | revise |
| git-manager | core | task scoped edits | revise |
| ui-ux-designer | web | task scoped edits | revise |
| scout | core | read-only | revise |
| brainstormer | core | read-only | revise |

The four canonical workflows retain their responsibilities with complexity-based orchestration. See [command mapping](../guide/COMMANDS.md) for all 53 aliases. Skill dependency guidance stays bundled with each skill; core uses host tools, documents require format-specific Python/office tools, and optional service integrations require credentials only when used.

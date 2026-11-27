# Command mapping

Generated from [kit/commands.json](../kit/commands.json). Mode arguments preserve each alias’s intent.

| Claude alias | Shared skill | Mode arguments | Input hint | Pack |
| --- | --- | --- | --- | --- |
| /ask | $fn-research | default | [technical-question] | core |
| /autopilot | $fnkit-autopilot | default | [plan | idea] | orchestration |
| /bootstrap:auto:fast | $fnkit-implement | --bootstrap --auto --fast | [user-requirements] | core |
| /bootstrap:auto | $fnkit-implement | --bootstrap --auto | [user-requirements] | core |
| /bootstrap | $fnkit-implement | --bootstrap | [user-requirements] | core |
| /brainstorm | $fnkit-brainstorm | default | [question] | core |
| /code | $fnkit-implement | --from-plan | [plan] | core |
| /content:cro | $fnkit-content | --cro | [issues] | web |
| /content:enhance | $fnkit-content | --enhance | [issues] | web |
| /content:fast | $fnkit-content | --fast | [user-request] | web |
| /content:good | $fnkit-content | --good | [user-request] | web |
| /cook:auto:fast | $fnkit-implement | --auto --fast | [tasks-or-prompt] | core |
| /cook:auto | $fnkit-implement | --auto | [tasks] | core |
| /cook | $fnkit-implement | default | [tasks] | core |
| /design:3d | $fnkit-design | --3d | [tasks] | web |
| /design:describe | $fnkit-design | --describe | [screenshot] | web |
| /design:fast | $fnkit-design | --fast | [tasks] | web |
| /design:good | $fnkit-design | --good | [tasks] | web |
| /design:screenshot | $fnkit-design | --screenshot | [screenshot] | web |
| /design:video | $fnkit-design | --video | [video] | web |
| /docs:init | $fnkit-docs | --init | — | core |
| /docs:summarize | $fnkit-docs | --summarize | [focused-topics] [should-scan-codebase] | core |
| /docs:update | $fnkit-docs | --update | — | core |
| /fix:ci | $fnkit-fix | --ci | [github-actions-url] | core |
| /fix:fast | $fnkit-fix | --fast | [issues] | core |
| /fix:hard | $fnkit-fix | --hard | [issues] | core |
| /fix:logs | $fnkit-fix | --logs | [issue] | core |
| /fix:test | $fnkit-fix | --test | [issues] | core |
| /fix:types | $fnkit-fix | --types | — | core |
| /fix:ui | $fnkit-fix | --ui | [issue] | core |
| /fix | $fnkit-fix | default | [issues] | core |
| /git:cm | $fnkit-git | --cm | — | core |
| /git:cp | $fnkit-git | --cp | — | core |
| /git:pr | $fnkit-git | --pr | [branch] [from-branch] | core |
| /integrate:polar | $fnkit-integrate | --polar | [tasks] | backend-data |
| /integrate:sepay | $fnkit-integrate | --sepay | [tasks] | backend-data |
| /journal | $fnkit-status | --journal | — | core |
| /plan:ci | $fnkit-plan | --ci | [github-actions-url] | core |
| /plan:cro | $fnkit-plan | --cro | [issues] | core |
| /plan:fast | $fnkit-plan | --fast | [task] | core |
| /plan:hard | $fnkit-plan | --hard | [task] | core |
| /plan:two | $fnkit-plan | --two | [task] | core |
| /review:codebase | $fnkit-review | --codebase | [tasks-or-prompt] | core |
| /scout:ext | $fnkit-scout | --ext | [user-prompt] [scale] | core |
| /scout | $fnkit-scout | default | [user-prompt] [scale] | core |
| /skill:add | $fnkit-skill-authoring | --add | [skill-name] [reference-or-script-prompt] | core |
| /skill:create | $fnkit-skill-authoring | --create | [prompt-or-llms-or-github-url] | core |
| /skill:fix-logs | $fnkit-skill-authoring | --fix-logs | [prompt-or-path-to-skill] | core |
| /skill:optimize | $fnkit-skill-authoring | --optimize | [skill-name] [prompt] | core |
| /test | $fnkit-test | default | — | core |
| /use-mcp | $fnkit-mcp | default | [task] | core |
| /watzup | $fnkit-status | default | — | core |

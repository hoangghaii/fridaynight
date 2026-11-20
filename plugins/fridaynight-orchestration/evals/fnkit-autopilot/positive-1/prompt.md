---
name: fnkit-autopilot-positive-1
tags: [routing, positive, fnkit-autopilot]
runs: 1
max_turns: 10
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill]
---

Run the whole search plan for me: have Codex build each phase, verify it, and commit after I approve.

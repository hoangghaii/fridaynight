---
name: fnkit-fix-positive-1
tags: [routing, positive, fnkit-fix]
runs: 1
max_turns: 10
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill]
---

withRetry in src/orders.js retries one time too many; fix it.

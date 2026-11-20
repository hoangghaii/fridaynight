---
name: fnkit-implement-negative-2
tags: [routing, negative, fnkit-implement]
runs: 1
max_turns: 10
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Skill]
---

loginRedirect passes the next parameter through unescaped; fix it.

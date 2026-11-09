---
name: kit-autopilot
description: "Load when the user asks to run an approved multi-phase plan end to end with an implement, test, fix and review gate per phase, delegating implementation to Codex CLI and committing each accepted phase on a plan branch (/autopilot, --auto skips the per-phase review gate). Claude coordinator only. Not for writing the plan (use kit-plan) or implementing a single phase or feature (use kit-implement)."
metadata:
  hosts: claude
---

# kit-autopilot

Claude-only coordinator. Codex never runs this skill; when invoked by autopilot it implements one phase and stops.

Status: skeleton. The full procedure (Codex handoff, fix routing, branch and commit rules, `--auto` mode and fallback to Claude when Codex is unavailable) is pending. Until it lands, follow `kit-implement --from-plan` one phase at a time and stop for user review after each phase.

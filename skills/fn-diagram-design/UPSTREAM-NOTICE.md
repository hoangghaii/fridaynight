# Upstream and local adaptation

Source: https://github.com/cathrynlavery/diagram-design (path `skills/diagram-design`) at commit `d74d8c2d0c78a9e1efd43137f6a9a51182a8b5f0`. License: MIT; see `UPSTREAM-LICENSE.txt`.

FridayNight ships the upstream skill directory unchanged except for these edits:

- The upstream plugin's slash commands (`commands/`, `prompts/`) are not bundled. Triggers that named them now rely on the natural-language requests the references already list.
- Two audience examples in `references/output-spec.md` and `references/primitive-terminal.md` are reworded to fit the FridayNight source content policy.

Maintainer-only repository scripts referenced from a "repository checkout" (for example `verify-motion.py`) are not part of the installed skill; the references already describe the installed-skill fallback.

FridayNight renamed the skill from `diagram-design` to `fn-diagram-design`.

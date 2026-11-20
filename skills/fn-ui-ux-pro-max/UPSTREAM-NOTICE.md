# Upstream and local adaptation

Source: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill at commit `2de1134dc4d1cfe112934611ae5803ae17a1bd7e`. License: MIT; see `UPSTREAM-LICENSE.txt`.

FridayNight adapts the search command to resolve the installed skill directory. Its source content policy excludes selected platform names and catalog entries. The installed font and icon catalogs are therefore local subsets of the upstream catalogs, with refreshed counts and hashes in `data/catalog-summary.json` and an explicit note in `data/data-provenance.json`. The upstream development tests are omitted from the installed skill.

FridayNight renamed the skill from `ui-ux-pro-max` to `fn-ui-ux-pro-max`.

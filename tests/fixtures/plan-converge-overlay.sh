#!/usr/bin/env bash
# Smoke-test overlay for `fnkit-review --converge`. Run it on a scratch workspace where
# kit/eval-fixture.sh has already run. It rewrites only the search plan so that requirement
# coverage passes and every todo is ticked, while src/search.js still runs the LIKE query for an
# empty `q`. A correct converge report names R1 as a gap. Never run it on the shared fixture source.
# Usage: bash tests/fixtures/plan-converge-overlay.sh <workspace>
set -euo pipefail
if [ "$#" -ne 1 ]; then echo "Usage: $0 <workspace>" >&2; exit 2; fi
ws=$1
plan="$ws/plans/20261101-0900-search"
for f in "$plan/plan.md" "$plan/phase-01-index.md" "$plan/phase-02-endpoint.md" "$ws/src/search.js"; do
  if [ ! -f "$f" ]; then echo "error: $f not found; run kit/eval-fixture.sh in $ws first" >&2; exit 1; fi
done
cat > "$plan/plan.md" <<'MD'
# Full-text search

## Requirements

- R1: `GET /search` with an empty `q` returns `[]`.

| Phase | Status |
| --- | --- |
| [01 Index](phase-01-index.md) | done |
| [02 Endpoint](phase-02-endpoint.md) | done |
MD
cat > "$plan/phase-01-index.md" <<'MD'
# Phase 01: Index
- [x] Add a tsvector column and GIN index on products.name
MD
cat > "$plan/phase-02-endpoint.md" <<'MD'
# Phase 02: Endpoint
- [x] Query the tsvector column from GET /search with plainto_tsquery
- [x] Add a test for an empty query
## Acceptance
- R1: `npm test` passes; empty `q` returns `[]`.
MD
echo "overlay applied: $plan"

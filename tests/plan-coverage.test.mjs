import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {checkCoverage} from '../skills/fnkit-plan/scripts/check-plan-coverage.mjs';
import {ROOT} from '../scripts/lib/source.mjs';

const SCRIPT = path.join(ROOT, 'skills/fnkit-plan/scripts/check-plan-coverage.mjs');
const tmpPlan = files => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fridaynight-coverage-'));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  return dir;
};
const run = dir => spawnSync(process.execPath, [SCRIPT, dir], {encoding: 'utf8'});
const plan = (requirements, phases = '| # | Phase | Status |\n|---|---|---|\n| 1 | [One](phase-01-one.md) | done |\n') =>
  `# Plan\n\n## Requirements\n\n${requirements}\n\n## Phases\n\n${phases}`;

test('an ID that appears only in a ticked todo is reported as uncovered', () => {
  const dir = tmpPlan({
    'plan.md': plan('- R1: empty `q` returns `[]`'),
    'phase-01-one.md': '# One\n\n## Todos\n\n- [x] R1: handle empty q\n\n## Acceptance\n\n- `npm test` passes.\n',
  });
  const result = run(dir);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /plan\.md: R1 has no acceptance check/);
});

test('an acceptance line that refers to an undefined ID is reported with its file', () => {
  const dir = tmpPlan({
    'plan.md': plan('- R1: search works'),
    'phase-01-one.md': '# One\n\n## Acceptance\n\n- R1: `npm test` passes.\n- R9: pagination works.\n',
  });
  const result = run(dir);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /phase-01-one\.md: acceptance refers to undefined R9/);
  assert.doesNotMatch(result.stderr, /R1 has no acceptance/);
});

test('plans that use no requirement IDs are skipped, including old and inline plans', () => {
  const old = tmpPlan({
    'plan.md': '# Plan\n\n| # | Phase | Status |\n|---|---|---|\n| 1 | [One](phase-01-one.md) | done |\n',
    'phase-01-one.md': '# One\n\n## Acceptance\n\n- `npm test` passes.\n',
  });
  const inline = tmpPlan({'plan.md': '# Plan\n\n## Phase 1\n\n- [ ] do R1 later\n\n## Acceptance\n\n- `npm test` passes.\n'});
  for (const dir of [old, inline]) {
    const result = run(dir);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /^skipped: plan\.md has no ## Requirements section/);
  }
});

test('acceptance IDs without a ## Requirements heading fail instead of being skipped', () => {
  const dir = tmpPlan({
    'plan.md': '# Plan\n\n## Requirements (v1)\n\n- R1: a\n- R2: b\n\n| Phase |\n|---|\n| [One](phase-01-one.md) |\n',
    'phase-01-one.md': '# One\n\n## Acceptance\n\n- R1: check a.\n',
  });
  const result = run(dir);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /phase-01-one\.md: acceptance uses requirement IDs but plan\.md has no "## Requirements" section/);
});

test('malformed Requirements lines are reported, not ignored', () => {
  const {errors} = checkCoverage(tmpPlan({'plan.md': '# Plan\n\n## Requirements\n\n- R1, R2: a and b\n- R03: c\n- R4: d\n\n## Acceptance\n\n- R4: check d.\n'}));
  assert.deepEqual(errors, [
    'plan.md: a Requirements line defines several IDs (R1, R2); define one per line',
    'plan.md: invalid requirement ID R03; use R followed by a number without leading zeros',
  ]);
});

test('a [NEEDS CLARIFICATION] marker left in Requirements fails the check', () => {
  const dir = tmpPlan({
    'plan.md': plan('- R1: search works\n- R2: results are kept for [NEEDS CLARIFICATION: how long?]'),
    'phase-01-one.md': '# One\n\n## Acceptance\n\n- R1, R2: `npm test` passes.\n',
  });
  const result = run(dir);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /plan\.md: R2 still has a \[NEEDS CLARIFICATION\] marker/);
});

test('one acceptance line can cover several IDs; a linked phase without Acceptance is valid', () => {
  const phases = '| # | Phase | Status |\n|---|---|---|\n| 1 | [One](phase-01-one.md) | done |\n| 2 | [Two](phase-02-two.md) | pending |\n';
  const dir = tmpPlan({
    'plan.md': plan('- R1: keyword search\n- R2: pagination', phases),
    'phase-01-one.md': '# One\n\n## Todos\n\n- [ ] build it\n',
    'phase-02-two.md': '# Two\n\n## Acceptance\n\n- R1, R2: `GET /search?q=a&page=2` returns the second page.\n- `npm test` passes.\n',
  });
  const result = run(dir);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /coverage ok: 2 requirements, 2 acceptance references/);
});

test('reports duplicates, empty Requirements and unreadable phase links; ignores fenced examples', () => {
  const duplicate = checkCoverage(tmpPlan({
    'plan.md': plan('- R1: a\n- R1: b\n\n```md\n- R7: example only\n```', '| Phase |\n|---|\n| [Ghost](phase-09-ghost.md) |\n'),
  }));
  assert.deepEqual(duplicate.errors, [
    'phase-09-ghost.md: linked phase file cannot be read',
    'plan.md: R1 is defined more than once',
    'plan.md: R1 has no acceptance check',
  ]);
  const empty = checkCoverage(tmpPlan({'plan.md': '# Plan\n\n## Requirements\n\nTo be written.\n'}));
  assert.deepEqual(empty.errors, ['plan.md: ## Requirements has no "- R1: ..." lines']);
});

test('inline plans that use IDs put Acceptance in plan.md; usage errors exit 2', () => {
  const dir = tmpPlan({'plan.md': '# Plan\n\n## Requirements\n\n- R1: a\n\n## Acceptance\n\n- R1: check a.\n'});
  assert.equal(run(dir).status, 0);
  assert.equal(run(path.join(dir, 'missing')).status, 2);
  assert.equal(spawnSync(process.execPath, [SCRIPT], {encoding: 'utf8'}).status, 2);
});

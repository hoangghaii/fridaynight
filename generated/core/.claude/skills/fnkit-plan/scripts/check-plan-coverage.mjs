#!/usr/bin/env node
// Check that every requirement ID in a plan has an acceptance check and that every acceptance
// line refers to a defined requirement. Read-only. Plans that use no requirement IDs are skipped.
// Usage: node check-plan-coverage.mjs <plan-dir|plan.md>
// Exit codes: 0 passed or skipped, 1 coverage errors, 2 usage error or unreadable plan.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parsePhaseTable, stripFences} from './render-plan.mjs';

const MARKER = '[NEEDS CLARIFICATION';
const ID_LINE = /^\s*[-*+]\s+(R[1-9]\d*(?:\s*,\s*R[1-9]\d*)*)\s*:/;

// Body of the first "## <name>" section outside fenced code, or null when there is none.
export function section(md, name) {
  const lines = stripFences(md).split('\n');
  const start = lines.findIndex(line => new RegExp(`^##\\s+${name}\\s*$`, 'i').test(line.trim()));
  if (start < 0) return null;
  const end = lines.findIndex((line, i) => i > start && /^#{1,2}\s/.test(line));
  return lines.slice(start + 1, end < 0 ? lines.length : end);
}

const idsOf = line => {
  const match = line.match(ID_LINE);
  return match ? match[1].split(',').map(id => id.trim()) : [];
};

export function checkCoverage(input) {
  const planFile = fs.existsSync(input) && fs.statSync(input).isDirectory() ? path.join(input, 'plan.md') : input;
  if (!fs.existsSync(planFile) || !fs.statSync(planFile).isFile()) throw new Error(`plan not found: ${planFile}`);
  const dir = path.dirname(planFile), md = fs.readFileSync(planFile, 'utf8');

  // Acceptance lines in plan.md (plans with inline phases) and in every linked phase file.
  const errors = [], sources = [{name: 'plan.md', md}];
  for (const row of parsePhaseTable(md).rows) {
    if (!row.file || /^[a-z]+:/i.test(row.file)) continue;
    const full = path.join(dir, row.file);
    if (fs.existsSync(full) && fs.statSync(full).isFile()) sources.push({name: row.file, md: fs.readFileSync(full, 'utf8')});
    else errors.push(`${row.file}: linked phase file cannot be read`);
  }

  const requirements = section(md, 'Requirements');
  if (!requirements) {
    // Skip only plans that do not use IDs at all; acceptance IDs without Requirements (for example a
    // misspelled or translated heading) must not pass unchecked.
    const tagged = sources.filter(source => (section(source.md, 'Acceptance') || []).some(line => idsOf(line).length));
    if (!tagged.length) return {skipped: true, errors: [], requirements: [], references: 0};
    return {skipped: false, errors: [...errors, ...tagged.map(source => `${source.name}: acceptance uses requirement IDs but plan.md has no "## Requirements" section`)], requirements: [], references: 0};
  }

  const defined = new Map();
  for (const line of requirements) {
    const ids = idsOf(line);
    if (line.includes(MARKER)) errors.push(`plan.md: ${ids.join(', ') || 'Requirements'} still has a [NEEDS CLARIFICATION] marker`);
    if (ids.length > 1) errors.push(`plan.md: a Requirements line defines several IDs (${ids.join(', ')}); define one per line`);
    const invalid = !ids.length && line.match(/^\s*[-*+]\s+(R\w*)\s*:/);
    if (invalid) errors.push(`plan.md: invalid requirement ID ${invalid[1]}; use R followed by a number without leading zeros`);
    if (ids.length !== 1) continue;
    if (defined.has(ids[0])) errors.push(`plan.md: ${ids[0]} is defined more than once`);
    defined.set(ids[0], 0);
  }
  if (!defined.size) errors.push('plan.md: ## Requirements has no "- R1: ..." lines');

  let references = 0;
  for (const source of sources) {
    for (const line of section(source.md, 'Acceptance') || []) {
      for (const id of idsOf(line)) {
        references++;
        if (defined.has(id)) defined.set(id, defined.get(id) + 1);
        else errors.push(`${source.name}: acceptance refers to undefined ${id}`);
      }
    }
  }
  for (const [id, count] of defined) if (!count) errors.push(`plan.md: ${id} has no acceptance check`);
  return {skipped: false, errors, requirements: [...defined.keys()], references};
}

export function main(argv) {
  if (argv.length !== 1) {
    console.error('Usage: check-plan-coverage.mjs <plan-dir|plan.md>');
    return 2;
  }
  let result;
  try { result = checkCoverage(path.resolve(argv[0])); } catch (err) { console.error(`error: ${err.message}`); return 2; }
  if (result.skipped) {
    console.log('skipped: plan.md has no ## Requirements section; coverage not checked');
    return 0;
  }
  if (result.errors.length) {
    for (const error of result.errors) console.error(`error: ${error}`);
    console.error(`coverage failed: ${result.errors.length} problem(s); the plan is not ready to implement`);
    return 1;
  }
  console.log(`coverage ok: ${result.requirements.length} requirements, ${result.references} acceptance references`);
  return 0;
}

const invoked = process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (invoked) process.exitCode = main(process.argv.slice(2));

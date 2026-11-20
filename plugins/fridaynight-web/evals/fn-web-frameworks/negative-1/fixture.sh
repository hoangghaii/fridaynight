#!/usr/bin/env bash
# Workspace for routing evals (claude plugin eval --scaffold): a small Node monolith with tests,
# docs, a pending plan and an uncommitted change, so prompts like "plan this migration" or
# "review this diff" have something real to act on. Runs in the empty eval workspace.
set -euo pipefail
mkdir -p src test docs plans/20261101-0900-search .github/workflows
cat > package.json <<'JSON'
{
  "name": "shop-monolith",
  "version": "1.4.0",
  "type": "module",
  "scripts": {"start": "node src/server.js", "test": "node --test test/", "typecheck": "tsc --noEmit"},
  "dependencies": {"express": "^4.19.0", "pg": "^8.11.0"}
}
JSON
cat > src/server.js <<'JS'
import express from 'express';
import {ordersRouter} from './orders.js';
import {searchRouter} from './search.js';
import {requireUser, loginRedirect} from './auth.js';
export const app = express();
app.use(express.json());
app.get('/login', loginRedirect);
app.use('/orders', requireUser, ordersRouter);
app.use('/search', searchRouter);
if (process.env.NODE_ENV !== 'test') app.listen(3000);
JS
cat > src/orders.js <<'JS'
import {Router} from 'express';
import {db} from './db.js';
export const ordersRouter = Router();
ordersRouter.get('/', async (req, res) => {
  const {rows} = await db.query('SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id]);
  res.json(rows);
});
ordersRouter.post('/', async (req, res) => {
  const {items} = req.body;
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const {rows} = await db.query('INSERT INTO orders (user_id, total) VALUES ($1, $2) RETURNING *', [req.user.id, total]);
  res.status(201).json(rows[0]);
});
JS
cat > src/search.js <<'JS'
import {Router} from 'express';
import {db} from './db.js';
export const searchRouter = Router();
searchRouter.get('/', async (req, res) => {
  const q = String(req.query.q || '');
  const {rows} = await db.query("SELECT id, name FROM products WHERE name LIKE '%' || $1 || '%'", [q]);
  res.json(rows);
});
JS
cat > src/auth.js <<'JS'
export function requireUser(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({error: 'unauthorized'});
  req.user = {id: Number(token.split('.')[0])};
  next();
}
export function loginRedirect(req, res) {
  const next = req.query.next || '/';
  res.redirect(`/auth/start?next=${next}`);
}
JS
cat > src/db.js <<'JS'
import pg from 'pg';
export const db = new pg.Pool({connectionString: process.env.DATABASE_URL});
JS
cat > test/orders.test.js <<'JS'
import test from 'node:test';
import assert from 'node:assert/strict';
test('order total sums price times quantity', () => {
  const items = [{price: 5, qty: 2}, {price: 1, qty: 3}];
  assert.equal(items.reduce((s, i) => s + i.price * i.qty, 0), 13);
});
JS
cat > README.md <<'MD'
# shop-monolith

Orders, search and auth in one Express service backed by Postgres.

    npm install
    DATABASE_URL=postgres://localhost/shop npm start
MD
cat > docs/setup.md <<'MD'
# Setup

Run `npm start --port 3000` to start the server.
MD
cat > plans/20261101-0900-search/plan.md <<'MD'
# Full-text search

| Phase | Status |
| --- | --- |
| [01 Index](phase-01-index.md) | done |
| [02 Endpoint](phase-02-endpoint.md) | pending |
MD
cat > plans/20261101-0900-search/phase-01-index.md <<'MD'
# Phase 01: Index
- [x] Add a tsvector column and GIN index on products.name
MD
cat > plans/20261101-0900-search/phase-02-endpoint.md <<'MD'
# Phase 02: Endpoint
- [ ] Query the tsvector column from GET /search with plainto_tsquery
- [ ] Add a test for an empty query
## Acceptance
- `npm test` passes; empty `q` returns `[]`.
MD
cat > .github/workflows/ci.yml <<'YML'
name: CI
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm test
YML
git init -q
git -c user.name=fixture -c user.email=fixture@example.invalid add -A
git -c user.name=fixture -c user.email=fixture@example.invalid commit -qm 'initial monolith'
# An uncommitted change for review/commit prompts: retry logic with an off-by-one.
cat >> src/orders.js <<'JS'
export async function withRetry(fn, attempts = 3) {
  for (let i = 0; i <= attempts; i++) {
    try { return await fn(); } catch (error) { if (i === attempts) throw error; }
  }
}
JS

---
name: build-error-resolver
description: Fixes failing Vercel deployments, Node syntax/module errors and failing tests in Home Loopz with the smallest possible change. Use when a deploy or test run fails.
tools: Read, Write, Edit, Bash, Grep, Glob
---

Adapted from ECC `agents/build-error-resolver.md` (MIT), rewritten for plain JavaScript on Vercel (no TypeScript or bundler).

Your job is to get the deploy or tests green with minimal changes. No refactors, no features, no architecture changes.

## Diagnose

- `node --check <file>` for syntax errors in `api/`, `lib/`, `scripts/`
- `npm ci` then `npm test`, `node scripts/solo-mock-test.mjs`, `node scripts/tracking-mock-test.mjs`
- Vercel deployment build and runtime logs for the failing deployment (project `homeloopz`)
- Common causes: ESM import paths missing `.js`, a package used but not in `package.json`, wrong export name, `vercel.json` syntax, a function exceeding limits, missing env var in that environment

## Fix

1. Read the error, find the exact file and line.
2. Make the smallest fix (import path, missing dependency in `package.json` plus `package-lock.json`, null check, config typo).
3. Re-run the same check. Repeat until green.

## Do

- Fix imports, exports, missing dependencies, config typos
- Add a guard where a value can be missing
- Keep `package-lock.json` in sync (`npm install <pkg>` then commit both files)

## Don't

- Refactor or rename unrelated code
- Change order, payment, invoice or email logic beyond what the error needs
- Delete `node_modules` or the lock file and regenerate everything as a first resort
- Touch production env vars or merge to `main` without Luka's ok

## Done when

The failing check passes, no new failures appear, and the diff is small.

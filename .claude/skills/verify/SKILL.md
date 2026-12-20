---
name: verify
description: Verify a Home Loopz change before handing it off or merging: syntax check, tests and mock tests, secret scan, diff review, and a preview check. Use after finishing a feature or fix, before asking Luka to merge to main.
---

# Verify

Adapted from ECC `skills/verification-loop` (MIT), cut down to this repo's real checks. There is no build step, type checker or linter configured.

Never call live Stripe, CJ, Solo or Resend, and never touch production, while verifying.

## 1. Syntax

Run `node --check <file>` on every changed `.js` and `.mjs` file in `api/`, `lib/` and `scripts/`.

## 2. Tests

- `npm test`
- `node scripts/solo-mock-test.mjs`
- `node scripts/tracking-mock-test.mjs`
- any new mock script added by the change

Record passed, failed and not run. A test that did not run is not a pass.

## 3. Secret scan

Search the diff and changed files for key-shaped strings (`sk_live`, `sk_test`, `whsec_`, `re_`, `Bearer `, long random tokens). Report file and line only, never the matching text. A clean result from a simple grep does not prove there are no secrets.

## 4. Diff review

`git diff origin/main...HEAD`: look for unintended changes, removed safety checks (signature verification, test-mode guard, idempotency), leftover debug logs, and copy with em dashes.

## 5. Preview

Push the branch, wait for the Vercel preview to be READY, and check the pages or endpoints the change touches. Previews are behind Vercel login and don't have every production env var, so note what could not be checked there.

## Report

```
VERIFY
Syntax:   PASS / FAIL (files)
Tests:    X passed, Y failed, Z not run
Secrets:  none found / N findings (file:line)
Diff:     N files, notes
Preview:  checked / not checked (why)
Ready to merge: yes / no, and what is left
```

Merging to `main` still needs Luka's ok.

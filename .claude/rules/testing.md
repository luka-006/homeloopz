# Testing

Adapted from ECC `rules/common/testing.md` (its 80% coverage and mandatory TDD rules are relaxed for this small codebase).

## What to test

- New or changed logic in `api/` or `lib/` gets a test: either `test/*.test.js` (`npm test`) or an offline mock script in `scripts/` like `solo-mock-test.mjs` and `tracking-mock-test.mjs`.
- Money paths deserve the most care: prices and totals, Stripe webhook handling, idempotency (no double CJ order, invoice or email), test-mode guards.
- Prefer writing the failing test first for bug fixes, then the fix.

## How

- Tests run offline with mocked `fetch`. Never call live Stripe, CJ, Solo or Resend from a test, and never use production data.
- Arrange, act, assert. Descriptive test names that state the behavior, e.g. `does not create a CJ order for test-mode payments`.
- Fix the implementation, not the test, unless the test is wrong.

## Before handing off

Run `npm test` and every `scripts/*-mock-test.mjs`, and report real results (passed, failed, not run). See the `verify` skill.

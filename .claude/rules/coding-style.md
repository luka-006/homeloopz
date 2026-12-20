# Coding style

Adapted from ECC `rules/common/coding-style.md`.

## Principles

- KISS: the simplest solution that works. Clarity over cleverness.
- DRY: extract logic that is really repeated, not speculatively.
- YAGNI: no abstraction, option or factory before there is a second real use.
- Match the existing code: plain JavaScript (ESM in `api/` and `lib/`), no TypeScript, no framework, no new dependency without a clear reason.
- Prefer returning new objects over mutating inputs, unless the surrounding code clearly does otherwise.

## Files and functions

- Keep modules focused. Split a file when it mixes unrelated jobs, not just because it is long.
- Functions under about 50 lines where practical. Early returns over deep nesting (more than 4 levels).
- Name constants for meaningful thresholds, delays and limits.

## Errors

- Handle errors explicitly. Never swallow them silently (`catch {}` or `.catch(() => null)` without a reason).
- Server side: log enough context to debug, without secrets.
- Customer facing: short, plain message that says what to do.
- A failure in one side effect (email, invoice, tracking) must not break the order flow; it should log and alert info@homeloopz.com instead.

## Input validation

- Validate at system boundaries: API handlers, webhooks, external API responses.
- Fail fast with a clear error.

## Checklist before done

- Readable names, small functions, no deep nesting
- Errors handled, nothing swallowed
- No hardcoded secrets or environment-specific values
- No leftover debug logging

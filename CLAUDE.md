# Home Loopz

US dropshipping shop for resistance band kits, run by Luka (Croatian obrt). Live at homeloopz.com.

## Stack

- `site-v5/`: static HTML/CSS/JS site, served as-is by Vercel (`outputDirectory`). No framework.
- `api/`: Vercel Node serverless functions (ESM). `lib/`: shared modules.
  - Stripe (embedded checkout, live keys) and `api/stripe-webhook.js` for `payment_intent.succeeded`
  - CJdropshipping API (`lib/cj.js`): orders are created UNPAID (`CJ_AUTO_PAY` false)
  - Resend emails (`lib/email.js`, `lib/invoice-email.js`, `lib/tracking.js`)
  - Solo fiscal invoices (`lib/solo.js`, F1, EUR), behind `SOLO_INVOICES`
  - CJ tracking: `api/cj-webhook.js` plus daily cron `api/cj-track-cron.js`
- Catalog and prices: `lib/catalog.js`
- Tests: `npm test` (node --test), `node scripts/solo-mock-test.mjs`, `node scripts/tracking-mock-test.mjs`

## Project rules (always)

- Secrets live only in Vercel env vars. Never put a key, token or secret in code, git, logs, test output or chat. Report a found secret by file:line and kind only.
- `main` deploys straight to production homeloopz.com. Work on a branch and get Luka's ok before merging to `main`.
- Never create, pay or cancel a CJ order, never charge or refund in Stripe, never post on social media, never issue a Solo invoice without Luka's explicit ok for that specific action.
- Test-mode Stripe events must never create CJ orders. Keep the existing idempotency (PaymentIntent metadata) intact.
- Do not change checkout, `api/` or `lib/` without a reason tied to the task. Keep `<canvas id="gl">` and the PDF plan link in the site.
- Copy on the site and in emails: short, natural English, no em dashes, no AI-sounding phrases. The brand is written "Home Loopz".
- Talk to Luka in a casual Croatian/English mix, short and direct.

## Imported guidance

Rules adapted from Everything Claude Code (MIT, see `.claude/ECC-NOTICE.md`):

@.claude/rules/security.md
@.claude/rules/coding-style.md
@.claude/rules/testing.md
@.claude/rules/web-security.md

Skills: `security-review`, `verify`. Agents: `code-reviewer`, `security-reviewer`, `planner`, `build-error-resolver`, `silent-failure-hunter`.

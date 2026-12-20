---
name: security-review
description: Security review checklist for Home Loopz code that handles secrets, payments, webhooks, customer data, user input or third-party APIs (Stripe, CJdropshipping, Resend, Solo). Use when adding or changing an API endpoint, webhook, checkout or email code, or before merging to main.
---

# Security review

Adapted from ECC `skills/security-review` (MIT). Next.js, Supabase, SQL and Solana sections were dropped: this project is a static site plus Vercel Node functions with no database.

## How to use

Read the changed files in full, plus their callers. Go through the checklist below. Report each finding with file:line, the concrete failure (input, state, outcome) and the fix. Never print a secret value, not even partly.

## 1. Secrets

- [ ] No API keys, tokens or webhook secrets in code, tests, fixtures or git history
- [ ] All secrets read from `process.env`, and their absence fails clearly
- [ ] Secrets never logged, returned in responses, or put in email bodies or URLs that get logged
- [ ] Read-only check endpoints (`api/cj-check.js`, `api/solo-check.js`) are gated and never echo tokens

A secret that reached git or chat must be rotated: deleting it from the file does not revoke it.

## 2. Payments (Stripe)

- [ ] Amounts and line items come from `lib/catalog.js` on the server, never from client-sent prices
- [ ] `api/stripe-webhook.js` verifies the `stripe-signature` header with `STRIPE_WEBHOOK_SECRET` on the raw body before reading the event
- [ ] Handler is idempotent: a retried event never creates a second CJ order, invoice or email (PaymentIntent metadata state, Resend idempotency keys)
- [ ] Test-mode events (`livemode: false`) never create CJ orders or Solo invoices
- [ ] Failures in one step (email, CJ, Solo, tracking) don't silently lose the order: they log, alert info@homeloopz.com and return a status that makes Stripe retry only when that is safe

## 3. Other webhooks and callbacks (CJ)

- [ ] `api/cj-webhook.js` requires its secret token (and CJ `sign` when present) and returns 401 otherwise
- [ ] Payload data is not trusted: the order is re-read from the CJ API before acting
- [ ] Cron endpoints require `Authorization: Bearer CRON_SECRET`

## 4. Input validation

- [ ] Request bodies and query params are validated with an allow-list (known kit ids, quantities within limits, string lengths)
- [ ] External API responses are checked before use (missing fields, wrong types, error statuses)
- [ ] No user input reaches a shell, a file path or a `fetch` URL without validation

## 5. Output and XSS

- [ ] Site code uses `textContent` or escaping, not `innerHTML` with data
- [ ] Every dynamic value in HTML emails goes through an escape function
- [ ] Error responses to the browser are generic; details stay in server logs

## 6. Customer data

- [ ] Only the personal data needed for the order is stored or sent (name, email, shipping address to CJ)
- [ ] Logs carry ids (PaymentIntent id, order number), not full addresses or card data
- [ ] Emails go only to the customer and info@homeloopz.com

## 7. Abuse and cost

- [ ] Public endpoints that send email or call paid APIs can't be looped cheaply (validation, idempotency, sensible limits)
- [ ] External `fetch` calls have a timeout or a bounded retry (Solo rate limit: retry once after 11 s)

## 8. Dependencies

- [ ] `package-lock.json` committed, installs with `npm ci`
- [ ] `npm audit --audit-level=high` reviewed when dependencies change
- [ ] New dependencies justified; prefer built-ins (`fetch`, `crypto`)

## 9. Headers and site

- [ ] Security headers in `vercel.json` (see `.claude/rules/web-security.md`)
- [ ] Third-party scripts limited to Stripe.js, Meta Pixel and Vercel Analytics

## Before merging to main

Every box above that applies is checked, `npm test` and the `scripts/*-mock-test.mjs` scripts pass, and Luka has approved the merge.

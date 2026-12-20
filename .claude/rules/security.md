# Security rules

Adapted from ECC `rules/common/security.md`.

## Before every commit

- No hardcoded secrets (API keys, tokens, webhook secrets, passwords)
- Every input from outside is validated: request bodies, query strings, webhook payloads, CJ/Stripe/Solo API responses
- Prices, totals and SKUs are computed server-side from `lib/catalog.js`, never taken from the client
- Webhooks are authenticated (Stripe signature, CJ token/sign) before anything is trusted or acted on
- HTML built from data is escaped (emails and site)
- Error responses do not leak internals, stack traces or secrets
- Logs never contain secrets, full card data or more personal data than needed

## Secrets

- Only in Vercel environment variables, read via `process.env`
- Check required secrets exist before use and fail clearly if missing
- If a secret may have been exposed (chat, git, logs), tell Luka so it can be rotated

## If you find a security issue

1. Stop the current change
2. Use the `security-reviewer` agent or the `security-review` skill
3. Fix CRITICAL issues before continuing
4. Look for the same pattern elsewhere in the repo

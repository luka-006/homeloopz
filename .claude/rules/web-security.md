# Web security (site-v5)

Adapted from ECC `rules/web/security.md`.

## XSS

- Do not inject unescaped data with `innerHTML`. Use `textContent` or escape values first.
- Escape every dynamic value in HTML emails (see `esc()` in `lib/invoice-email.js`).

## Third-party scripts

- Keep the list short (Stripe.js, Meta Pixel, Vercel Analytics). Load non-critical ones async or defer.
- Pin versions and use SRI when loading a library from a CDN.
- Never load scripts from domains nobody chose on purpose.

## Headers

Security headers go in `vercel.json` `headers`. Useful set:

```text
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

A Content-Security-Policy must allow Stripe (js.stripe.com, frames and api), Meta Pixel and Vercel Analytics. Test it on a preview branch before `main`, because a wrong CSP breaks checkout.

## Forms and endpoints

- Validate on the server as well as the client.
- Public endpoints that cost money or send email need abuse protection (validation, limits).

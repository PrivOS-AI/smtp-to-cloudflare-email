# Headers

The bridge forwards selected MIME headers to the CF Email API:

- Standard: `Subject`, `From`, `To`, `Cc`, `Bcc`, `Reply-To` — parsed and placed in CF payload fields.
- Custom: all `X-*` headers are forwarded via the CF `headers` field.

CF Email maintains its own [allowlist of headers](https://developers.cloudflare.com/email-service/reference/headers/). Unsupported headers are rejected by CF (the bridge returns SMTP 5xx with the CF error message).

Resend tags do **not** map — they were dropped during migration. If you need per-message categorization, use a custom `X-Category` header.

## Attachments

Forwarded as base64. Total message (including attachments) must be ≤ 5 MiB. Messages over the cap are SMTP-rejected with 552.

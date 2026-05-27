# Configuration

All config via env vars. See `.env.example` for defaults.

| Var | Required | Default | Description |
|-----|----------|---------|-------------|
| `CF_ACCOUNT_ID` | yes | — | Cloudflare account id |
| `CF_EMAIL_API_TOKEN` | yes | — | API token with `Email Sending:Send` permission |
| `DEFAULT_FROM_EMAIL` | no | `noreply@example.com` | Used when MIME omits From |
| `DEFAULT_FROM_NAME` | no | `Mailer` | Used when MIME omits From |
| `BRIDGE_BIND` | no | `127.0.0.1` | SMTP listener bind address |
| `BRIDGE_PORT` | no | `2525` | SMTP listener port |
| `BRIDGE_AUTH_USER` | no | (empty) | If set with PASS, requires AUTH PLAIN/LOGIN |
| `BRIDGE_AUTH_PASS` | no | (empty) | Bridge AUTH password |
| `HEALTH_PORT` | no | `2526` | HTTP `/healthz` port |
| `MAX_MESSAGE_BYTES` | no | `5242880` | Hard cap; CF max is 5 MiB |
| `ALLOWED_FROM_DOMAINS` | no | (any) | Comma-separated allowlist for From-domain |
| `LOG_LEVEL` | no | `info` | pino level |

## Cloudflare API token scope

Create a token with **Email Sending → Send** permission scoped to your account. See <https://developers.cloudflare.com/fundamentals/api/get-started/create-token/>.

## Sender domain

Sender domain (the From address) must be **verified in Cloudflare Email Service** (SPF + DKIM + DMARC). Otherwise CF returns 4xx and the bridge will SMTP-reject with 5xx.

## Loopback-only deployment (recommended)

Bind `127.0.0.1` only. Skip AUTH. Anything that can reach loopback can already inject anyway.

## Multi-tenant deployment

If exposed on a non-loopback interface:
1. Set `BRIDGE_AUTH_USER` and `BRIDGE_AUTH_PASS`
2. Front with TLS terminator (stunnel, haproxy) — bridge does not do STARTTLS
3. Set `ALLOWED_FROM_DOMAINS` to your verified sender domains

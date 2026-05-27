# smtp-to-cloudflare-email

Tiny SMTP server that relays messages to the [Cloudflare Email Service REST API](https://developers.cloudflare.com/email-service/api/send-emails/rest-api/).

Drop-in SMTP endpoint for apps that only speak SMTP (Meteor, WordPress, etc.) but want CF Email as the transport.

> Cloudflare Workers cannot terminate inbound SMTP. This is a self-hosted Node service that bridges SMTP → CF REST.

## Features

- Minimal: ~250 LOC, two HTTP+SMTP listeners
- AUTH PLAIN/LOGIN (optional) — bind loopback by default
- Forwards MIME `html`, `text`, attachments (base64), `cc`, `bcc`, `reply_to`, `X-*` headers
- Maps CF 4xx → SMTP 5xx (permanent), 5xx → SMTP 4xx (retryable)
- Configurable From-domain allowlist
- `/healthz` HTTP endpoint
- Graceful SIGTERM/SIGINT

## Quick start

```bash
git clone https://github.com/PrivOS-AI/smtp-to-cloudflare-email
cd smtp-to-cloudflare-email
cp .env.example .env  # fill in CF_ACCOUNT_ID + CF_EMAIL_API_TOKEN
npm install
npm run build
node dist/index.js
```

Test:
```bash
swaks --to test@example.com --from sender@yourdomain.com \
      --server 127.0.0.1 --port 2525 \
      --header "Subject: hello" --body "world"
```

## Docker

```bash
docker run -d --name cf-smtp --network host --env-file .env \
  ghcr.io/privos-ai/smtp-to-cloudflare-email:latest
```

## Configuration

See [.env.example](.env.example) and [docs/configuration.md](docs/configuration.md).

## Deployment recipes

[docs/deployment.md](docs/deployment.md) — pm2, docker compose, systemd.

## License

MIT

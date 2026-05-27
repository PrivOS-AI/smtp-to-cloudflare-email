# Deployment

## pm2

```bash
git clone https://github.com/PrivOS-AI/smtp-to-cloudflare-email
cd smtp-to-cloudflare-email
cp .env.example .env  # edit
npm install && npm run build
pm2 start ecosystem.config.cjs
pm2 save
```

Logs: `pm2 logs smtp-to-cf`.

## Docker compose

```bash
cp .env.example .env  # edit
docker compose up -d
docker compose logs -f
```

## systemd

`/etc/systemd/system/smtp-to-cf.service`:
```ini
[Unit]
Description=SMTP to Cloudflare Email bridge
After=network.target

[Service]
Type=simple
User=app
WorkingDirectory=/opt/smtp-to-cloudflare-email
EnvironmentFile=/opt/smtp-to-cloudflare-email/.env
ExecStart=/usr/bin/node dist/index.js
Restart=on-failure
RestartSec=5
KillSignal=SIGTERM
TimeoutStopSec=15

[Install]
WantedBy=multi-user.target
```

Then `systemctl daemon-reload && systemctl enable --now smtp-to-cf`.

## Health check

`curl http://127.0.0.1:2526/healthz` → `{"ok":true,"lastSendAt":...,"lastError":null}`.

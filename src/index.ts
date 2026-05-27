#!/usr/bin/env node
import { loadConfig } from './config.js';
import { createCFClient } from './cf-email-client.js';
import { buildSMTPServer } from './smtp-server.js';
import { buildHealthServer, type HealthState } from './health-server.js';
import { logger } from './logger.js';

function main() {
  const cfg = loadConfig();
  const cfClient = createCFClient({ accountId: cfg.cfAccountId, apiToken: cfg.cfApiToken });

  const state: HealthState = { ready: false };

  const smtp = buildSMTPServer({ config: cfg, cfClient: wrapWithHealth(cfClient, state) });
  const health = buildHealthServer(state);

  smtp.on('error', (err) => logger.error({ err: err.message }, 'smtp error'));

  smtp.listen(cfg.bridgePort, cfg.bridgeBind, () => {
    state.ready = true;
    logger.info(
      { bind: cfg.bridgeBind, port: cfg.bridgePort, auth: !!cfg.bridgeAuthUser },
      'SMTP listener up',
    );
  });

  health.listen(cfg.healthPort, cfg.bridgeBind, () => {
    logger.info({ bind: cfg.bridgeBind, port: cfg.healthPort }, 'health endpoint up');
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    state.ready = false;
    logger.info({ signal }, 'shutting down');
    smtp.close(() => {
      health.close(() => process.exit(0));
    });
    setTimeout(() => {
      logger.warn('forced exit');
      process.exit(1);
    }, 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

function wrapWithHealth(
  client: ReturnType<typeof createCFClient>,
  state: HealthState,
): ReturnType<typeof createCFClient> {
  return {
    async send(payload) {
      try {
        const r = await client.send(payload);
        state.lastSendAt = Date.now();
        state.lastError = undefined;
        return r;
      } catch (err) {
        state.lastError = (err as Error).message;
        throw err;
      }
    },
  };
}

main();

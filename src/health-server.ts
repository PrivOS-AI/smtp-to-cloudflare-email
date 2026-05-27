import http from 'node:http';
import { logger } from './logger.js';

export interface HealthState {
  ready: boolean;
  lastSendAt?: number;
  lastError?: string;
}

export function buildHealthServer(state: HealthState): http.Server {
  return http.createServer((req, res) => {
    if (req.url === '/healthz') {
      const ok = state.ready;
      res.statusCode = ok ? 200 : 503;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({
        ok,
        lastSendAt: state.lastSendAt ?? null,
        lastError: state.lastError ?? null,
      }));
      return;
    }
    res.statusCode = 404;
    res.end('not found');
  }).on('error', (err) => logger.error({ err }, 'health server error'));
}

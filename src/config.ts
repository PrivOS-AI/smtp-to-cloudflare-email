export interface AppConfig {
  cfAccountId: string;
  cfApiToken: string;
  defaultFromEmail: string;
  defaultFromName: string;
  bridgeBind: string;
  bridgePort: number;
  bridgeAuthUser: string | null;
  bridgeAuthPass: string | null;
  healthPort: number;
  maxMessageBytes: number;
  allowedFromDomains: string[];
}

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env: ${name}`);
  return v;
}

function num(name: string, fallback: number): number {
  const v = process.env[name];
  if (!v) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`Invalid number for ${name}: ${v}`);
  return n;
}

export function loadConfig(): AppConfig {
  const allowed = (process.env.ALLOWED_FROM_DOMAINS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return {
    cfAccountId: required('CF_ACCOUNT_ID'),
    cfApiToken: required('CF_EMAIL_API_TOKEN'),
    defaultFromEmail: process.env.DEFAULT_FROM_EMAIL ?? 'noreply@example.com',
    defaultFromName: process.env.DEFAULT_FROM_NAME ?? 'Mailer',
    bridgeBind: process.env.BRIDGE_BIND ?? '127.0.0.1',
    bridgePort: num('BRIDGE_PORT', 2525),
    bridgeAuthUser: process.env.BRIDGE_AUTH_USER || null,
    bridgeAuthPass: process.env.BRIDGE_AUTH_PASS || null,
    healthPort: num('HEALTH_PORT', 2526),
    maxMessageBytes: num('MAX_MESSAGE_BYTES', 5 * 1024 * 1024),
    allowedFromDomains: allowed,
  };
}

import { logger } from './logger.js';

export interface CFAddress {
  address: string;
  name?: string;
}

export interface CFAttachment {
  content: string; // base64
  filename: string;
  type?: string;
  disposition?: 'attachment' | 'inline';
  content_id?: string;
}

export interface CFEmailPayload {
  to: string | string[];
  from: string | CFAddress;
  cc?: string | string[];
  bcc?: string | string[];
  reply_to?: string | string[];
  subject: string;
  html?: string;
  text?: string;
  headers?: Record<string, string>;
  attachments?: CFAttachment[];
}

interface CFQueuedEntry {
  id?: string;
  message_id?: string;
  to?: string;
}
interface CFResponse {
  success?: boolean;
  errors?: Array<{ code?: number; message?: string }>;
  result?: {
    queued?: CFQueuedEntry[];
    delivered?: CFQueuedEntry[];
    permanent_bounces?: Array<{ to?: string; reason?: string }>;
  };
}

export class CFEmailError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'CFEmailError';
  }
}

export interface CFClientConfig {
  accountId: string;
  apiToken: string;
}

export function createCFClient(cfg: CFClientConfig) {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${cfg.accountId}/email/sending/send`;

  async function send(payload: CFEmailPayload): Promise<{ id: string }> {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const body = (await res.json().catch(() => ({}))) as CFResponse;

    if (!res.ok || body?.success === false) {
      const detail = body?.errors ? JSON.stringify(body.errors) : `HTTP ${res.status}`;
      const retryable = res.status >= 500;
      logger.warn({ status: res.status, body }, 'CF email send failed');
      throw new CFEmailError(`CF email error: ${detail}`, res.status, retryable);
    }

    const bounces = body?.result?.permanent_bounces ?? [];
    if (bounces.length > 0) {
      logger.warn({ bounces }, 'CF email permanent bounce');
      throw new CFEmailError(
        `CF email bounced: ${JSON.stringify(bounces)}`,
        res.status,
        false,
      );
    }

    // CF accepts async; queued/delivered are populated for sync-paths only.
    // Fall back to cf-ray header (CF request id) when no message id is returned.
    const entry = body?.result?.queued?.[0] ?? body?.result?.delivered?.[0];
    const id = entry?.id ?? entry?.message_id ?? res.headers.get('cf-ray') ?? 'accepted';
    return { id };
  }

  return { send };
}

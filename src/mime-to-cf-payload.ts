import { simpleParser, type AddressObject, type ParsedMail } from 'mailparser';
import type { CFAddress, CFAttachment, CFEmailPayload } from './cf-email-client.js';

export interface MapOptions {
  defaultFrom: CFAddress;
  allowedFromDomains?: string[]; // empty/undefined = any
}

export interface MapResult {
  payload: CFEmailPayload;
  rejected?: { reason: string };
}

function pickAddresses(value: AddressObject | AddressObject[] | undefined): string[] {
  if (!value) return [];
  const arr = Array.isArray(value) ? value : [value];
  return arr.flatMap((a) => a.value.map((v) => v.address).filter((s): s is string => !!s));
}

function pickFrom(value: AddressObject | AddressObject[] | undefined): CFAddress | null {
  if (!value) return null;
  const arr = Array.isArray(value) ? value : [value];
  for (const ao of arr) {
    for (const v of ao.value) {
      if (v.address) return { address: v.address, name: v.name || undefined };
    }
  }
  return null;
}

function domainOf(addr: string): string {
  const i = addr.lastIndexOf('@');
  return i < 0 ? '' : addr.slice(i + 1).toLowerCase();
}

export async function mapRawMimeToCF(
  raw: Buffer | string,
  opts: MapOptions,
): Promise<MapResult> {
  const parsed: ParsedMail = await simpleParser(raw);

  const to = pickAddresses(parsed.to);
  if (to.length === 0) {
    return { payload: emptyPayload(), rejected: { reason: 'No recipients (To header missing)' } };
  }

  const from = pickFrom(parsed.from) ?? opts.defaultFrom;

  if (opts.allowedFromDomains && opts.allowedFromDomains.length > 0) {
    const d = domainOf(from.address);
    if (!opts.allowedFromDomains.includes(d)) {
      return {
        payload: emptyPayload(),
        rejected: { reason: `From domain "${d}" not in ALLOWED_FROM_DOMAINS` },
      };
    }
  }

  const attachments: CFAttachment[] | undefined = parsed.attachments?.length
    ? parsed.attachments.map((a) => ({
        content: a.content.toString('base64'),
        filename: a.filename ?? 'attachment',
        type: a.contentType,
        disposition: (a.contentDisposition === 'inline' ? 'inline' : 'attachment') as 'inline' | 'attachment',
        content_id: a.contentId,
      }))
    : undefined;

  // Forward selected custom headers (X-*) — CF supports a curated set; we pass through
  // and let CF reject unsupported ones rather than encode a header allowlist here.
  const headers: Record<string, string> = {};
  for (const [k, v] of parsed.headers ?? new Map()) {
    if (typeof k === 'string' && k.toLowerCase().startsWith('x-') && typeof v === 'string') {
      headers[k] = v;
    }
  }

  return {
    payload: {
      to: to.length === 1 ? to[0]! : to,
      from,
      cc: arrOrUndef(pickAddresses(parsed.cc)),
      bcc: arrOrUndef(pickAddresses(parsed.bcc)),
      reply_to: arrOrUndef(pickAddresses(parsed.replyTo)),
      subject: parsed.subject ?? '(no subject)',
      html: parsed.html || undefined,
      text: parsed.text || undefined,
      headers: Object.keys(headers).length ? headers : undefined,
      attachments,
    },
  };
}

function arrOrUndef(a: string[]): string | string[] | undefined {
  if (a.length === 0) return undefined;
  if (a.length === 1) return a[0]!;
  return a;
}

function emptyPayload(): CFEmailPayload {
  return { to: '', from: { address: '' }, subject: '' };
}

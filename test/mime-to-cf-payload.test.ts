import { describe, it, expect } from 'vitest';
import { mapRawMimeToCF } from '../src/mime-to-cf-payload.js';

const defaultFrom = { address: 'noreply@example.com', name: 'Mailer' };

describe('mapRawMimeToCF', () => {
  it('maps a simple text message', async () => {
    const raw = [
      'From: sender@example.com',
      'To: recipient@example.com',
      'Subject: hello',
      '',
      'body text',
    ].join('\r\n');

    const { payload, rejected } = await mapRawMimeToCF(raw, { defaultFrom });
    expect(rejected).toBeUndefined();
    expect(payload.to).toBe('recipient@example.com');
    expect(payload.subject).toBe('hello');
    expect(payload.text).toContain('body text');
    expect(payload.from).toEqual({ address: 'sender@example.com', name: undefined });
  });

  it('rejects when To header missing', async () => {
    const raw = ['From: sender@example.com', 'Subject: x', '', 'b'].join('\r\n');
    const { rejected } = await mapRawMimeToCF(raw, { defaultFrom });
    expect(rejected?.reason).toMatch(/No recipients/);
  });

  it('rejects when From domain not allowed', async () => {
    const raw = [
      'From: sender@evil.com',
      'To: a@b.com',
      'Subject: x',
      '',
      'b',
    ].join('\r\n');
    const { rejected } = await mapRawMimeToCF(raw, {
      defaultFrom,
      allowedFromDomains: ['example.com'],
    });
    expect(rejected?.reason).toMatch(/not in ALLOWED_FROM_DOMAINS/);
  });

  it('handles multiple To recipients as array', async () => {
    const raw = [
      'From: s@example.com',
      'To: a@x.com, b@x.com',
      'Subject: x',
      '',
      'b',
    ].join('\r\n');
    const { payload } = await mapRawMimeToCF(raw, { defaultFrom });
    expect(payload.to).toEqual(['a@x.com', 'b@x.com']);
  });
});

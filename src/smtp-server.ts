import { SMTPServer, type SMTPServerSession } from 'smtp-server';
import type { Readable } from 'stream';
import type { AppConfig } from './config.js';
import type { createCFClient } from './cf-email-client.js';
import { CFEmailError } from './cf-email-client.js';
import { mapRawMimeToCF } from './mime-to-cf-payload.js';
import { logger } from './logger.js';

type CFClient = ReturnType<typeof createCFClient>;

interface BuildOpts {
  config: AppConfig;
  cfClient: CFClient;
}

export function buildSMTPServer({ config, cfClient }: BuildOpts): SMTPServer {
  const authEnabled = !!(config.bridgeAuthUser && config.bridgeAuthPass);

  const server = new SMTPServer({
    authOptional: !authEnabled,
    disabledCommands: authEnabled ? [] : ['AUTH'],
    size: config.maxMessageBytes,
    hideSTARTTLS: true,
    secure: false,

    onAuth(auth, _session, cb) {
      if (
        auth.username === config.bridgeAuthUser &&
        auth.password === config.bridgeAuthPass
      ) {
        return cb(null, { user: auth.username });
      }
      return cb(new Error('Invalid credentials'));
    },

    async onData(stream: Readable, session: SMTPServerSession, cb: (err?: Error | null) => void) {
      try {
        const raw = await readStream(stream, config.maxMessageBytes);
        if (raw.length === 0) {
          return cb(makeSMTPError(550, 'Empty message'));
        }

        const mapped = await mapRawMimeToCF(raw, {
          defaultFrom: { address: config.defaultFromEmail, name: config.defaultFromName },
          allowedFromDomains: config.allowedFromDomains,
        });

        if (mapped.rejected) {
          logger.warn({ reason: mapped.rejected.reason, remote: session.remoteAddress }, 'rejected');
          return cb(makeSMTPError(550, mapped.rejected.reason));
        }

        try {
          const { id } = await cfClient.send(mapped.payload);
          logger.info(
            {
              cf_email_id: id,
              to: mapped.payload.to,
              subject: mapped.payload.subject,
              remote: session.remoteAddress,
            },
            'sent',
          );
          return cb();
        } catch (err) {
          if (err instanceof CFEmailError) {
            // 5xx (retryable) → 4xx SMTP so the client retries
            // 4xx (permanent) → 5xx SMTP so the client gives up
            const smtpCode = err.retryable ? 451 : 550;
            return cb(makeSMTPError(smtpCode, err.message));
          }
          throw err;
        }
      } catch (err) {
        const e = err as Error & { responseCode?: number };
        logger.error({ msg: e.message }, 'onData failed');
        if (e.responseCode) return cb(e);
        return cb(makeSMTPError(451, `Internal error: ${e.message}`));
      }
    },
  });

  return server;
}

function readStream(stream: Readable, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    stream.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        stream.destroy();
        reject(makeSMTPError(552, `Message exceeds ${maxBytes} bytes`));
        return;
      }
      chunks.push(chunk);
    });
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

function makeSMTPError(code: number, message: string): Error & { responseCode: number } {
  const e = new Error(message) as Error & { responseCode: number };
  e.responseCode = code;
  return e;
}

import { describe, expect, it } from 'vitest';

import { REDACTION_PATHS, createLogger, redactConnectionStringPassword } from './logger.js';

interface LogLine {
  level: number;
  msg?: string;
  [key: string]: unknown;
}

function captureLines(): { lines: LogLine[]; stream: { write(chunk: string): void } } {
  const lines: LogLine[] = [];
  return {
    lines,
    stream: {
      write(chunk: string): void {
        for (const part of chunk.split('\n')) {
          if (part.length > 0) {
            try {
              lines.push(JSON.parse(part) as LogLine);
            } catch {
              // pino-pretty mode etc. — ignore.
            }
          }
        }
      },
    },
  };
}

describe('redactConnectionStringPassword', () => {
  it('replaces the password segment of a URL', () => {
    expect(redactConnectionStringPassword('mysql://kk:hunter2@db.example/db?ssl=true')).toBe(
      'mysql://kk:[REDACTED]@db.example/db?ssl=true',
    );
  });

  it('returns non-strings untouched', () => {
    expect(redactConnectionStringPassword(42)).toBe(42);
    expect(redactConnectionStringPassword(null)).toBeNull();
    expect(redactConnectionStringPassword(undefined)).toBeUndefined();
  });

  it('returns plain strings without password segments untouched', () => {
    expect(redactConnectionStringPassword('plain text')).toBe('plain text');
  });
});

describe('createLogger — backend.md §Logging → Redaction', () => {
  const env = { KK_DB_PASSWORD: 'super-secret' };

  it('redacts the documented header paths', () => {
    const { stream, lines } = captureLines();
    const logger = createLogger({ level: 'info', nodeEnv: 'production', destination: stream });
    logger.info(
      {
        req: {
          headers: {
            authorization: 'Bearer secret-token',
            cookie: 'sid=abcdef',
            'user-agent': 'curl/8',
          },
        },
      },
      'request',
    );
    const entry = lines[0]!;
    const reqHeaders = (entry.req as { headers: Record<string, string> }).headers;
    expect(reqHeaders.authorization).toBe('[REDACTED]');
    expect(reqHeaders.cookie).toBe('[REDACTED]');
    expect(reqHeaders['user-agent']).toBe('curl/8');
  });

  it('redacts password fields anywhere in the body', () => {
    const { stream, lines } = captureLines();
    const logger = createLogger({ level: 'info', nodeEnv: 'production', destination: stream });
    logger.info({ user: { password: 'p' }, password: 'q' }, 'login attempt');
    const entry = lines[0]!;
    expect((entry.user as { password: string }).password).toBe('[REDACTED]');
    expect(entry.password).toBe('[REDACTED]');
  });

  it('redacts KK_DB_PASSWORD when accidentally logged', () => {
    const { stream, lines } = captureLines();
    const logger = createLogger({ level: 'info', nodeEnv: 'production', destination: stream });
    logger.info({ env }, 'configuration leaked');
    const entry = lines[0]!;
    expect((entry.env as { KK_DB_PASSWORD: string }).KK_DB_PASSWORD).toBe('[REDACTED]');
  });

  it('censors the password segment of a URL when the field is in the redaction set', () => {
    const { stream, lines } = captureLines();
    const logger = createLogger({ level: 'info', nodeEnv: 'production', destination: stream });
    logger.info({ password: 'mysql://kk:secret@db/kk' }, 'oops');
    const entry = lines[0]!;
    // Field is in the redaction set; censor sees a URL-shaped value and
    // scrubs the password portion only.
    expect(entry.password).toBe('mysql://kk:[REDACTED]@db/kk');
  });

  it('is silent when nodeEnv=test regardless of level', () => {
    const { stream, lines } = captureLines();
    const logger = createLogger({ level: 'trace', nodeEnv: 'test', destination: stream });
    logger.error('would normally log');
    expect(lines).toHaveLength(0);
  });

  it('exposes the documented redaction paths', () => {
    expect(REDACTION_PATHS).toContain('req.headers.authorization');
    expect(REDACTION_PATHS).toContain('req.headers.cookie');
    expect(REDACTION_PATHS).toContain('KK_DB_PASSWORD');
    expect(REDACTION_PATHS).toContain('*.password');
  });

  it('uses pino-pretty in development mode without a custom destination', () => {
    // Smoke check: building a development logger must not throw. The
    // resulting transport stream has no `destination` arg, so this
    // exercises the pretty-print branch.
    const logger = createLogger({ level: 'info', nodeEnv: 'development' });
    expect(typeof logger.info).toBe('function');
  });

  it('builds a production logger without a custom destination', () => {
    const logger = createLogger({ level: 'info', nodeEnv: 'production' });
    expect(typeof logger.info).toBe('function');
  });
});

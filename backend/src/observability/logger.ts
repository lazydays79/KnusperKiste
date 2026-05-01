import { pino, type DestinationStream, type Logger, type LoggerOptions } from 'pino';

/**
 * Pino redaction paths used everywhere we create a logger.
 *
 * Implements `backend.md §Logging → Redaction`:
 *  - HTTP `Authorization` and `Cookie` headers are masked.
 *  - Any `password` / `*.password` field is masked, including potential
 *    nested locations like a request body.
 *  - The DB-password ENV (`KK_DB_PASSWORD`) is masked anywhere it appears
 *    in a logged object tree.
 *  - A connection-string-shaped value (e.g. `mysql://user:secret@host/db`)
 *    has its embedded password replaced via `censor` to keep the rest of
 *    the URL diagnosable.
 *
 * Pino expects an array of *paths*; wildcards are supported but only inside
 * a path segment, not as a free-form regex. The connection-string safety net
 * therefore lives in `redactConnectionStringPassword` which is invoked via
 * `redact.censor` only when a path is actually present.
 */
export const REDACTION_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'request.headers.authorization',
  'request.headers.cookie',
  'headers.authorization',
  'headers.cookie',
  'password',
  '*.password',
  '*.*.password',
  'req.body.password',
  'req.body.*.password',
  'KK_DB_PASSWORD',
  '*.KK_DB_PASSWORD',
  'config.KK_DB_PASSWORD',
] as const;

const CONN_STRING_PASSWORD_PATTERN = /(:\/\/[^:/?#@\s]+):([^@/?#\s]+)@/g;

/**
 * Replace the password segment of a `scheme://user:password@host` URL
 * with `[REDACTED]`. Leaves anything else untouched.
 *
 * Exposed for unit testing because pino's redaction censor runs internally.
 */
export function redactConnectionStringPassword(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }
  if (!CONN_STRING_PASSWORD_PATTERN.test(value)) {
    CONN_STRING_PASSWORD_PATTERN.lastIndex = 0;
    return value;
  }
  CONN_STRING_PASSWORD_PATTERN.lastIndex = 0;
  return value.replace(CONN_STRING_PASSWORD_PATTERN, '$1:[REDACTED]@');
}

export interface CreateLoggerOptions {
  readonly level: string;
  readonly nodeEnv: 'development' | 'production' | 'test';
  /** Optional override used in tests to capture log output. */
  readonly destination?: DestinationStream;
}

/**
 * Build the root Pino logger.
 *
 * `backend.md §Logging → Format`:
 *  - production → JSON, single line, stdout
 *  - development → pretty-printed
 *  - test → silent by default
 */
export function createLogger(options: CreateLoggerOptions): Logger {
  const { level, nodeEnv, destination } = options;

  const baseOptions: LoggerOptions = {
    level: nodeEnv === 'test' ? 'silent' : level,
    redact: {
      paths: [...REDACTION_PATHS],
      censor: (value, path) => {
        // Connection-string safety net: when a redaction path matched a
        // string that looks like a URL, scrub only the password portion.
        if (typeof value === 'string' && /:\/\/[^/]+:[^@/]+@/.test(value)) {
          return redactConnectionStringPassword(value);
        }
        // Path is non-empty for normal redactions — used to satisfy lint.
        void path;
        return '[REDACTED]';
      },
      remove: false,
    },
    base: {
      service: 'knusperkiste-backend',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  };

  if (nodeEnv === 'development') {
    baseOptions.transport = {
      target: 'pino-pretty',
      options: { colorize: true, translateTime: 'SYS:standard' },
    };
  }

  if (destination !== undefined) {
    return pino(baseOptions, destination);
  }
  return pino(baseOptions);
}

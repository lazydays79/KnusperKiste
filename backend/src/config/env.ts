import { Type, type Static } from '@sinclair/typebox';
import { envSchema } from 'env-schema';

/**
 * Environment configuration for the Knusperkiste backend.
 *
 * Source of truth: `docs/components/backend.md §Konfiguration & Secrets`.
 *
 * Behaviour:
 *  - All `KK_*` variables are validated at startup against this schema.
 *  - Missing required values or type errors abort the process with a
 *    non-zero exit code; the HTTP server is never started.
 *  - Defaults match the values documented in backend.md (and in
 *    `.env.example`), so adding optional values is non-breaking.
 *
 * `OTEL_*` variables are intentionally left without prefix — they are
 * read by the OpenTelemetry SDK directly. We list them here so that a
 * configuration summary can pick them up without re-reading process.env.
 */

const LOG_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const;
const NODE_ENVS = ['development', 'production', 'test'] as const;
const OTEL_PROTOCOLS = ['http/protobuf', 'http/json', 'grpc'] as const;

export const EnvSchema = Type.Object({
  // HTTP
  KK_PORT: Type.Integer({ minimum: 1, maximum: 65535, default: 3000 }),
  KK_HOST: Type.String({ default: '0.0.0.0' }),
  KK_LOG_LEVEL: Type.Union(
    LOG_LEVELS.map((level) => Type.Literal(level)),
    { default: 'info' },
  ),
  KK_HTTP_BODY_LIMIT_BYTES: Type.Integer({ minimum: 1024, default: 1_048_576 }),

  // Database (required)
  KK_DB_HOST: Type.String({ minLength: 1 }),
  KK_DB_PORT: Type.Integer({ minimum: 1, maximum: 65535, default: 3306 }),
  KK_DB_NAME: Type.String({ minLength: 1 }),
  KK_DB_USER: Type.String({ minLength: 1 }),
  KK_DB_PASSWORD: Type.String({ minLength: 1 }),

  // Connection pool (defaults confirmed in backend.md)
  KK_DB_POOL_MIN: Type.Integer({ minimum: 0, default: 1 }),
  KK_DB_POOL_MAX: Type.Integer({ minimum: 1, default: 10 }),
  KK_DB_CONNECT_TIMEOUT_MS: Type.Integer({ minimum: 1, default: 10_000 }),
  KK_DB_IDLE_TIMEOUT_MS: Type.Integer({ minimum: 1, default: 30_000 }),

  // OpenTelemetry (opt-in)
  OTEL_EXPORTER_OTLP_ENDPOINT: Type.Optional(Type.String()),
  OTEL_EXPORTER_OTLP_PROTOCOL: Type.Union(
    OTEL_PROTOCOLS.map((p) => Type.Literal(p)),
    { default: 'http/protobuf' },
  ),
  OTEL_SERVICE_NAME: Type.String({ default: 'knusperkiste-backend' }),
  OTEL_TRACES_SAMPLER: Type.Optional(Type.String()),
  OTEL_TRACES_SAMPLER_ARG: Type.Optional(Type.String()),

  NODE_ENV: Type.Union(
    NODE_ENVS.map((e) => Type.Literal(e)),
    { default: 'production' },
  ),
});

export type AppEnv = Static<typeof EnvSchema>;

/**
 * Parse and validate process environment.
 *
 * @param input Either `process.env` or a custom record (testing). When an
 *   explicit record is passed, only that record is validated — `process.env`
 *   is *not* merged in. This keeps tests deterministic regardless of which
 *   `KK_*` variables happen to exist in the surrounding shell (e.g. the CI
 *   step that hands the test runner database credentials).
 * @returns A frozen, validated configuration object.
 * @throws The Ajv-style validation error from `env-schema` when invalid.
 */
export function loadEnv(input?: NodeJS.ProcessEnv): AppEnv {
  const useProcessEnv = input === undefined;
  const parsed = envSchema<AppEnv>({
    schema: EnvSchema,
    data: useProcessEnv ? process.env : input,
    env: useProcessEnv,
    dotenv: false,
  });
  return Object.freeze(parsed);
}

/**
 * Build a small, log-safe configuration summary for startup logging.
 *
 * Implements `backend.md §Konfiguration & Secrets → Secrets`:
 *  > Beim Start dumpt das Backend niemals die ENV als Block. […] eine
 *  > kuratierte Konfigurations-Zusammenfassung (Host, Port, Datenbank-Name,
 *  > Pool-Größen, OTLP-Endpoint vorhanden ja/nein) — Passwörter, Tokens
 *  > oder ähnliche Werte werden nie ausgegeben, auch nicht maskiert.
 */
export function summarizeConfig(env: AppEnv): Record<string, unknown> {
  return {
    nodeEnv: env.NODE_ENV,
    httpHost: env.KK_HOST,
    httpPort: env.KK_PORT,
    httpBodyLimitBytes: env.KK_HTTP_BODY_LIMIT_BYTES,
    logLevel: env.KK_LOG_LEVEL,
    dbHost: env.KK_DB_HOST,
    dbPort: env.KK_DB_PORT,
    dbName: env.KK_DB_NAME,
    dbUser: env.KK_DB_USER,
    dbPoolMin: env.KK_DB_POOL_MIN,
    dbPoolMax: env.KK_DB_POOL_MAX,
    dbConnectTimeoutMs: env.KK_DB_CONNECT_TIMEOUT_MS,
    dbIdleTimeoutMs: env.KK_DB_IDLE_TIMEOUT_MS,
    otelEndpointConfigured: Boolean(env.OTEL_EXPORTER_OTLP_ENDPOINT),
    otelServiceName: env.OTEL_SERVICE_NAME,
  };
}

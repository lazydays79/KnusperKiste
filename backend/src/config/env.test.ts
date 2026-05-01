import { describe, expect, it } from 'vitest';

import { loadEnv, summarizeConfig } from './env.js';

const REQUIRED: Record<string, string> = {
  KK_DB_HOST: 'db',
  KK_DB_NAME: 'kk',
  KK_DB_USER: 'kk',
  KK_DB_PASSWORD: 'secret',
};

describe('loadEnv — backend.md §Konfiguration & Secrets', () => {
  it('applies the documented defaults when only the required vars are set', () => {
    const env = loadEnv({ ...REQUIRED });
    expect(env).toMatchObject({
      KK_PORT: 3000,
      KK_HOST: '0.0.0.0',
      KK_LOG_LEVEL: 'info',
      KK_HTTP_BODY_LIMIT_BYTES: 1_048_576,
      KK_DB_PORT: 3306,
      KK_DB_POOL_MIN: 1,
      KK_DB_POOL_MAX: 10,
      KK_DB_CONNECT_TIMEOUT_MS: 10_000,
      KK_DB_IDLE_TIMEOUT_MS: 30_000,
      OTEL_EXPORTER_OTLP_PROTOCOL: 'http/protobuf',
      OTEL_SERVICE_NAME: 'knusperkiste-backend',
    });
    // NODE_ENV is asserted separately because the surrounding test
    // runner forces NODE_ENV=test on the real process.env. We pass an
    // empty environment to verify the documented default of 'production'.
  });

  it('defaults NODE_ENV to production when nothing is set', () => {
    const env = loadEnv({ ...REQUIRED, NODE_ENV: undefined });
    expect(env.NODE_ENV).toBe('production');
  });

  it('throws when a required value is missing', () => {
    const incomplete = { ...REQUIRED } as Record<string, string>;
    delete incomplete.KK_DB_PASSWORD;
    expect(() => loadEnv(incomplete)).toThrow();
  });

  it('rejects an out-of-range port', () => {
    expect(() => loadEnv({ ...REQUIRED, KK_PORT: '0' })).toThrow();
  });

  it('rejects a body limit below the documented minimum', () => {
    expect(() => loadEnv({ ...REQUIRED, KK_HTTP_BODY_LIMIT_BYTES: '512' })).toThrow();
  });

  it('rejects an unknown log level', () => {
    expect(() => loadEnv({ ...REQUIRED, KK_LOG_LEVEL: 'verbose' })).toThrow();
  });

  it('coerces numeric envs from string', () => {
    const env = loadEnv({ ...REQUIRED, KK_PORT: '8080', KK_DB_PORT: '6033' });
    expect(env.KK_PORT).toBe(8080);
    expect(env.KK_DB_PORT).toBe(6033);
  });

  it('returns a frozen object', () => {
    const env = loadEnv({ ...REQUIRED });
    expect(Object.isFrozen(env)).toBe(true);
  });
});

describe('summarizeConfig — never leaks secrets', () => {
  it('reports otelEndpointConfigured=false when no endpoint is set', () => {
    const env = loadEnv({ ...REQUIRED });
    const summary = summarizeConfig(env);
    expect(summary).toMatchObject({
      otelEndpointConfigured: false,
      dbHost: 'db',
      dbUser: 'kk',
    });
  });

  it('reports otelEndpointConfigured=true when an endpoint is set', () => {
    const env = loadEnv({
      ...REQUIRED,
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://collector:4318',
    });
    const summary = summarizeConfig(env);
    expect(summary.otelEndpointConfigured).toBe(true);
  });

  it('does not include the db password under any key', () => {
    const env = loadEnv({ ...REQUIRED });
    const summary = summarizeConfig(env);
    const serialised = JSON.stringify(summary);
    expect(serialised).not.toContain('secret');
    expect(Object.values(summary)).not.toContain('secret');
  });
});

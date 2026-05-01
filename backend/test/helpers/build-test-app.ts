import pino from 'pino';

import { buildApp } from '../../src/app.js';
import type { AppEnv } from '../../src/config/env.js';
import { InMemoryRecipeRepository } from './in-memory-repository.js';

export const TEST_ENV: AppEnv = Object.freeze({
  KK_PORT: 3000,
  KK_HOST: '0.0.0.0',
  KK_LOG_LEVEL: 'fatal',
  KK_HTTP_BODY_LIMIT_BYTES: 1_048_576,
  KK_DB_HOST: 'localhost',
  KK_DB_PORT: 3306,
  KK_DB_NAME: 'kk',
  KK_DB_USER: 'kk',
  KK_DB_PASSWORD: 'unused-in-tests',
  KK_DB_POOL_MIN: 1,
  KK_DB_POOL_MAX: 10,
  KK_DB_CONNECT_TIMEOUT_MS: 10_000,
  KK_DB_IDLE_TIMEOUT_MS: 30_000,
  OTEL_EXPORTER_OTLP_PROTOCOL: 'http/protobuf',
  OTEL_SERVICE_NAME: 'knusperkiste-backend',
  NODE_ENV: 'test',
});

export interface TestAppHandle {
  readonly app: Awaited<ReturnType<typeof buildApp>>;
  readonly repository: InMemoryRecipeRepository;
  readonly metricsCalls: Array<{ method: string; routePattern: string; statusCode: number }>;
  readonly mutations: { count: number };
  setDatabaseReady(value: boolean): void;
  setRetryAfterSeconds(seconds: number): void;
  close(): Promise<void>;
}

export interface BuildTestAppOptions {
  /** Pre-seeded repository. A new one is created when omitted. */
  readonly repository?: InMemoryRecipeRepository;
  readonly initiallyReady?: boolean;
}

export async function buildTestApp(options: BuildTestAppOptions = {}): Promise<TestAppHandle> {
  const repository = options.repository ?? new InMemoryRecipeRepository();
  let dbReady = options.initiallyReady ?? true;
  let retryAfter = 1;
  const metricsCalls: TestAppHandle['metricsCalls'] = [];
  const mutations = { count: 0 };

  const logger = pino({ level: 'silent' });

  const app = await buildApp({
    env: TEST_ENV,
    logger,
    repository,
    health: {
      isDatabaseReady: () => dbReady,
      currentRetryAfterSeconds: () => retryAfter,
    },
    onRequestComplete: (info) => metricsCalls.push(info),
    onMutation: () => {
      mutations.count += 1;
    },
  });

  return {
    app,
    repository,
    metricsCalls,
    mutations,
    setDatabaseReady(value) {
      dbReady = value;
    },
    setRetryAfterSeconds(seconds) {
      retryAfter = seconds;
    },
    async close() {
      await app.close();
    },
  };
}

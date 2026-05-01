/* v8 ignore file */
// untested(bootstrap-glue): server.ts wires up env, OTel, DB, app and
// signal handlers. Each piece is covered by its own unit/integration
// test; the entry point itself is exercised end-to-end by the
// integration tests under `test/integration/server.int.test.ts`.

import { startOpenTelemetry } from './observability/otel.js';
import { closeDatabase, createDatabase } from './db/client.js';
import { createDatabaseHealth } from './db/health.js';
import { runMigrations } from './db/migrate.js';
import { DrizzleRecipeRepository } from './db/recipe-repository.js';
import { buildApp } from './app.js';
import { createLogger } from './observability/logger.js';
import { createRecipeMetrics } from './observability/metrics.js';
import { loadEnv, summarizeConfig } from './config/env.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;
const APP_VERSION = process.env.npm_package_version ?? '0.0.0';

async function main(): Promise<void> {
  const env = loadEnv();
  const otel = startOpenTelemetry(env, APP_VERSION);
  const logger = createLogger({ level: env.KK_LOG_LEVEL, nodeEnv: env.NODE_ENV });
  logger.info({ config: summarizeConfig(env) }, 'starting knusperkiste-backend');

  const db = createDatabase(env);
  const health = createDatabaseHealth({ db, logger });

  await health.waitUntilReady();
  await runMigrations(db);
  logger.info('database migrations applied');

  const repository = new DrizzleRecipeRepository(db);
  const metrics = createRecipeMetrics();
  metrics.setRecipeCount(await repository.count());

  const stopPolling = health.startBackgroundPoll();

  const app = await buildApp({
    env,
    logger,
    repository,
    health: {
      isDatabaseReady: () => health.isReady(),
      currentRetryAfterSeconds: () => health.currentRetryAfterSeconds(),
    },
    onRequestComplete: ({ method, routePattern, statusCode }) =>
      metrics.recordRequest({ method, routePattern, statusCode }),
    onMutation: () => {
      void repository.count().then((count) => metrics.setRecipeCount(count));
    },
  });

  await app.listen({ host: env.KK_HOST, port: env.KK_PORT });
  logger.info({ host: env.KK_HOST, port: env.KK_PORT }, 'http server listening');

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'received shutdown signal');

    const hardExit = setTimeout(() => {
      logger.error('graceful shutdown timed out; forcing exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    hardExit.unref?.();

    try {
      stopPolling();
      await app.close();
      await closeDatabase(db);
      await otel.shutdown();
      logger.info('shutdown complete');
      clearTimeout(hardExit);
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'error during shutdown');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((err: unknown) => {
  // eslint-disable-next-line no-console
  console.error('startup failed:', err);
  process.exit(1);
});

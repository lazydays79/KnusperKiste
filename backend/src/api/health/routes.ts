import type { FastifyPluginAsync } from 'fastify';

import { ProblemError, PROBLEM_TYPES } from '../problem.js';

export interface HealthRoutesOptions {
  /**
   * Reports whether the database is currently considered reachable.
   * The readiness probe is the only place we read this — liveness must
   * stay green even when the DB is unreachable (backend.md §Probes).
   */
  readonly isDatabaseReady: () => boolean;
  /**
   * Backoff hint surfaced via `Retry-After` when readiness is `503`.
   * Falls back to 1s if the caller has no current backoff value.
   */
  readonly currentRetryAfterSeconds?: () => number;
}

/**
 * Liveness/readiness routes. They are deliberately mounted **outside**
 * `/api/v1` because they are not part of the versioned API surface
 * and must not appear in the public OpenAPI document.
 */
export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = (app, options) => {
  app.get(
    '/livez',
    {
      logLevel: 'silent',
      schema: { hide: true },
    },
    () => ({ status: 'alive' }),
  );

  app.get(
    '/readyz',
    {
      logLevel: 'silent',
      schema: { hide: true },
    },
    (_request, reply) => {
      if (options.isDatabaseReady()) {
        return { status: 'ready' };
      }
      const seconds = options.currentRetryAfterSeconds?.() ?? 1;
      reply.header('retry-after', String(seconds));
      throw new ProblemError({
        slug: PROBLEM_TYPES.databaseUnavailable,
        retryAfterSeconds: seconds,
      });
    },
  );

  return Promise.resolve();
};

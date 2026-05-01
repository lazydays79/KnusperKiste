import type { Logger } from 'pino';

import { computeBackoffMs } from '../lib/backoff.js';
import type { Database } from './client.js';

export interface DatabaseHealthOptions {
  readonly db: Database;
  readonly logger: Logger;
  /**
   * Probe interval used while the DB is currently considered healthy.
   * Default 5s — short enough to react to a fresh outage without
   * generating noise.
   */
  readonly healthyIntervalMs?: number;
  /**
   * Override the sleep function. Tests pass a fake here.
   */
  readonly sleep?: (ms: number) => Promise<void>;
  /**
   * Override the actual probe — tests inject a deterministic version.
   * The default issues `SELECT 1`.
   */
  readonly probe?: (db: Database) => Promise<void>;
}

export interface DatabaseHealth {
  readonly isReady: () => boolean;
  readonly currentRetryAfterSeconds: () => number;
  /**
   * Wait until the database is reachable for the first time. Used by
   * the bootstrap path before running migrations and starting the HTTP
   * server. Resolves only on success; on permanent unavailability the
   * caller can opt to abort by throwing from outside.
   */
  readonly waitUntilReady: () => Promise<void>;
  /**
   * Start the background poll loop that flips `isReady` to `false` once
   * a probe fails and back to `true` once it succeeds again. Returns a
   * stop function; tests use it to shut the loop down deterministically.
   */
  readonly startBackgroundPoll: () => () => void;
}

const DEFAULT_HEALTHY_INTERVAL_MS = 5_000;

const DEFAULT_PROBE = async (db: Database): Promise<void> => {
  // mysql2's pool exposes the underlying client via `db.$client`. A
  // plain SELECT is enough to verify connectivity.
  await db.$client.query('SELECT 1');
};

/* v8 ignore next 5 */
// untested(timer-glue): the production sleep is a thin setTimeout
// wrapper. Tests inject a deterministic fake via the `sleep` option;
// covering this branch would require fake timers that interact poorly
// with the polling loop's microtask cadence.
const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms).unref?.();
  });

/**
 * Build a database-health monitor.
 *
 * The monitor implements the contract documented in `backend.md
 * §Verhalten bei Nichterreichbarkeit der Datenbank`:
 *  - on startup it retries with exponential backoff (1s → 2s → … → 60s),
 *  - in steady state it polls every {@link healthyIntervalMs},
 *  - while the DB is unreachable, `isReady()` is `false` so the
 *    readiness probe returns 503 and the route handlers can short-cut
 *    DB-bound work.
 */
export function createDatabaseHealth(options: DatabaseHealthOptions): DatabaseHealth {
  const sleep = options.sleep ?? defaultSleep;
  const probe = options.probe ?? DEFAULT_PROBE;
  const healthyInterval = options.healthyIntervalMs ?? DEFAULT_HEALTHY_INTERVAL_MS;

  let ready = false;
  let attempt = 0;
  let currentBackoffMs = 1_000;

  async function tryProbe(): Promise<boolean> {
    try {
      await probe(options.db);
      if (!ready) {
        options.logger.info('database connection healthy');
      }
      ready = true;
      attempt = 0;
      currentBackoffMs = 1_000;
      return true;
    } catch (err) {
      attempt += 1;
      currentBackoffMs = computeBackoffMs(attempt);
      if (ready) {
        options.logger.warn({ err }, 'database probe failed; marking NOT READY');
      } else {
        options.logger.warn(
          { err, attempt, nextRetryMs: currentBackoffMs },
          'database not reachable; will retry',
        );
      }
      ready = false;
      return false;
    }
  }

  async function waitUntilReady(): Promise<void> {
    while (!(await tryProbe())) {
      await sleep(currentBackoffMs);
    }
  }

  function startBackgroundPoll(): () => void {
    let stopped = false;
    const loop = async (): Promise<void> => {
      while (!stopped) {
        const ok = await tryProbe();
        const delay = ok ? healthyInterval : currentBackoffMs;
        await sleep(delay);
      }
    };
    void loop();
    return () => {
      stopped = true;
    };
  }

  return {
    isReady: () => ready,
    currentRetryAfterSeconds: () => Math.max(1, Math.round(currentBackoffMs / 1000)),
    waitUntilReady,
    startBackgroundPoll,
  };
}

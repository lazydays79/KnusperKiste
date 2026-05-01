import pino from 'pino';
import { describe, expect, it } from 'vitest';

import type { Database } from './client.js';
import { createDatabaseHealth } from './health.js';

const logger = pino({ level: 'silent' });
const fakeDb = {} as Database;

function fakeSleep(): { sleep: (ms: number) => Promise<void>; calls: number[] } {
  const calls: number[] = [];
  return {
    calls,
    sleep: (ms: number) =>
      // Use a real setTimeout(0) so the event loop yields and our
      // `stop` flag has a chance to flip in between iterations. A bare
      // Promise.resolve() would lock the runner in a microtask spin.
      new Promise((resolve) => {
        calls.push(ms);
        setTimeout(resolve, 0).unref?.();
      }),
  };
}

describe('createDatabaseHealth — backend.md §Verhalten bei Nichterreichbarkeit', () => {
  it('starts NOT READY and flips to READY after the first successful probe', async () => {
    let callCount = 0;
    const probe = (): Promise<void> => {
      callCount += 1;
      return Promise.resolve();
    };
    const { sleep } = fakeSleep();
    const health = createDatabaseHealth({ db: fakeDb, logger, sleep, probe });
    expect(health.isReady()).toBe(false);
    await health.waitUntilReady();
    expect(health.isReady()).toBe(true);
    expect(callCount).toBe(1);
  });

  it('retries with backoff while the DB is unreachable', async () => {
    let callCount = 0;
    const probe = (): Promise<void> => {
      callCount += 1;
      if (callCount < 3) {
        return Promise.reject(Object.assign(new Error('boom'), { code: 'ECONNREFUSED' }));
      }
      return Promise.resolve();
    };
    const { sleep, calls } = fakeSleep();
    const health = createDatabaseHealth({ db: fakeDb, logger, sleep, probe });
    await health.waitUntilReady();
    expect(callCount).toBe(3);
    // Two failures consumed two backoff sleeps: 1s and 2s.
    expect(calls).toEqual([1_000, 2_000]);
    expect(health.isReady()).toBe(true);
  });

  it('reports a Retry-After hint that grows with consecutive failures', async () => {
    const probe = (): Promise<void> =>
      Promise.reject(Object.assign(new Error('boom'), { code: 'ECONNREFUSED' }));
    const { sleep } = fakeSleep();
    const health = createDatabaseHealth({ db: fakeDb, logger, sleep, probe });
    // Drive the loop manually by invoking the polling once.
    const stop = health.startBackgroundPoll();
    // Yield the event loop a few times so the loop iterates.
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(health.currentRetryAfterSeconds()).toBeGreaterThanOrEqual(1);
    stop();
  });

  it('flips back to NOT READY when a probe fails after a healthy stretch', async () => {
    let healthy = true;
    const probe = (): Promise<void> => {
      if (healthy) return Promise.resolve();
      return Promise.reject(Object.assign(new Error('boom'), { code: 'ECONNREFUSED' }));
    };
    const { sleep } = fakeSleep();
    const health = createDatabaseHealth({ db: fakeDb, logger, sleep, probe });
    await health.waitUntilReady();
    expect(health.isReady()).toBe(true);

    healthy = false;
    const stop = health.startBackgroundPoll();
    // Allow a few microtask flushes for the loop to run.
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 0));
    }
    expect(health.isReady()).toBe(false);
    stop();
  });

  it('uses the default 5s probe interval in steady state', async () => {
    const probe = (): Promise<void> => Promise.resolve();
    const { sleep, calls } = fakeSleep();
    const health = createDatabaseHealth({ db: fakeDb, logger, sleep, probe });
    const stop = health.startBackgroundPoll();
    for (let i = 0; i < 5; i++) {
      await new Promise((r) => setTimeout(r, 0));
    }
    stop();
    // Healthy probes lead to 5_000 ms sleeps.
    expect(calls.every((ms) => ms === 5_000)).toBe(true);
  });

  it('uses the built-in default probe (db.$client.query) when none is provided', async () => {
    let queried = '';
    const dbWithClient = {
      $client: {
        query: (sql: string) => {
          queried = sql;
          return Promise.resolve();
        },
      },
    } as unknown as Database;
    const health = createDatabaseHealth({ db: dbWithClient, logger });
    await health.waitUntilReady();
    expect(queried).toBe('SELECT 1');
    expect(health.isReady()).toBe(true);
  });

  it('uses the built-in default sleep when none is provided', async () => {
    // Probe always succeeds → no sleep is needed for waitUntilReady.
    // This still exercises the `options.sleep ?? defaultSleep` branch.
    const dbWithClient = {
      $client: { query: () => Promise.resolve() },
    } as unknown as Database;
    const health = createDatabaseHealth({ db: dbWithClient, logger });
    await health.waitUntilReady();
    expect(health.isReady()).toBe(true);
  });
});

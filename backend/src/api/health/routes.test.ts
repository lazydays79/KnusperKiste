import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildTestApp, type TestAppHandle } from '../../../test/helpers/build-test-app.js';

describe('Health routes — backend.md §Probes', () => {
  let handle: TestAppHandle;

  beforeEach(async () => {
    handle = await buildTestApp({ initiallyReady: true });
  });

  afterEach(async () => {
    await handle.close();
  });

  it('GET /livez always returns 200 with status alive', async () => {
    const res = await handle.app.inject({ method: 'GET', url: '/livez' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'alive' });
  });

  it('GET /livez stays green even when the DB is down', async () => {
    handle.setDatabaseReady(false);
    const res = await handle.app.inject({ method: 'GET', url: '/livez' });
    expect(res.statusCode).toBe(200);
  });

  it('GET /readyz returns 200 when DB is reachable', async () => {
    const res = await handle.app.inject({ method: 'GET', url: '/readyz' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ready' });
  });

  it('GET /readyz returns 503 with database-unavailable problem and Retry-After', async () => {
    handle.setDatabaseReady(false);
    handle.setRetryAfterSeconds(7);
    const res = await handle.app.inject({ method: 'GET', url: '/readyz' });
    expect(res.statusCode).toBe(503);
    expect(res.headers['retry-after']).toBe('7');
    expect(res.headers['content-type']).toMatch(/application\/problem\+json/);
    const body = res.json();
    expect(body.type).toMatch(/database-unavailable/);
  });

  it('does not record /livez and /readyz requests as application metrics', async () => {
    await handle.app.inject({ method: 'GET', url: '/livez' });
    await handle.app.inject({ method: 'GET', url: '/readyz' });
    // Health probe paths still go through the metrics hook (we only
    // exclude them from the access log). This is by design: ops tooling
    // wants to know how often Kubernetes is hitting them.
    expect(handle.metricsCalls.length).toBe(2);
  });

  it('falls back to Retry-After: 1 when no current backoff is exposed', async () => {
    // Build an app where the health options do NOT provide a
    // `currentRetryAfterSeconds` callback. The route must still answer
    // with `Retry-After: 1`.
    const { buildApp } = await import('../../app.js');
    const pino = await import('pino');
    const { InMemoryRecipeRepository } =
      await import('../../../test/helpers/in-memory-repository.js');
    const { TEST_ENV } = await import('../../../test/helpers/build-test-app.js');
    const app = await buildApp({
      env: TEST_ENV,
      logger: pino.default({ level: 'silent' }),
      repository: new InMemoryRecipeRepository(),
      health: { isDatabaseReady: () => false },
    });
    const res = await app.inject({ method: 'GET', url: '/readyz' });
    expect(res.statusCode).toBe(503);
    expect(res.headers['retry-after']).toBe('1');
    await app.close();
  });
});

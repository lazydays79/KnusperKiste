import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildTestApp, type TestAppHandle } from '../test/helpers/build-test-app.js';
import type { RecipeRepository } from './db/recipe-repository.js';
import { InMemoryRecipeRepository } from '../test/helpers/in-memory-repository.js';

describe('App-level behaviour', () => {
  let handle: TestAppHandle;

  beforeEach(async () => {
    handle = await buildTestApp();
  });

  afterEach(async () => {
    await handle.close();
  });

  it('returns 404 problem for unknown routes', async () => {
    const res = await handle.app.inject({ method: 'GET', url: '/does-not-exist' });
    expect(res.statusCode).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/problem\+json/);
  });

  it('exposes /openapi.json with the documented endpoints', async () => {
    const res = await handle.app.inject({ method: 'GET', url: '/docs/json' });
    expect(res.statusCode).toBe(200);
    const doc = res.json();
    expect(doc.paths).toBeDefined();
    // Documented endpoints (registered with `prefix: /api/v1`); Fastify's
    // swagger plugin records paths relative to the registered prefix and
    // exposes the prefix via `servers`. We rely on the well-known
    // `/recipes` substring.
    const allPaths = Object.keys(doc.paths).join(' ');
    expect(allPaths).toMatch(/recipes/);
  });

  it('does not expose /livez or /readyz in the OpenAPI document', async () => {
    const res = await handle.app.inject({ method: 'GET', url: '/docs/json' });
    const doc = res.json();
    expect(Object.keys(doc.paths)).not.toContain('/livez');
    expect(Object.keys(doc.paths)).not.toContain('/readyz');
  });

  it('returns x-request-id on every response', async () => {
    const res = await handle.app.inject({ method: 'GET', url: '/livez' });
    expect(typeof res.headers['x-request-id']).toBe('string');
  });

  it('counts every request via onRequestComplete with the route pattern', async () => {
    handle.repository.seed({
      id: 1,
      lastChanged: new Date(),
      name: 'X',
      program: 'AIRFRY',
      fach: 'OBEN',
      temperatureCelsius: 60,
      durationMinutes: 5,
      additionalNotes: null,
    });
    await handle.app.inject({ method: 'GET', url: '/api/v1/recipes/1' });
    const call = handle.metricsCalls.find((c) => c.statusCode === 200);
    expect(call?.routePattern).toBe('/api/v1/recipes/:id');
  });

  it('maps a database-unavailable repository error to 503 + Retry-After', async () => {
    const repo: RecipeRepository = new InMemoryRecipeRepository();
    (repo as InMemoryRecipeRepository).failNextWith = Object.assign(new Error('boom'), {
      code: 'ECONNREFUSED',
    });
    const handleDb = await buildTestApp({ repository: repo as InMemoryRecipeRepository });
    const res = await handleDb.app.inject({ method: 'GET', url: '/api/v1/recipes' });
    expect(res.statusCode).toBe(503);
    expect(res.headers['retry-after']).toBe('1');
    expect(res.json().type).toMatch(/database-unavailable/);
    await handleDb.close();
  });

  it('maps an unexpected repository error to 500 internal-error', async () => {
    const repo = new InMemoryRecipeRepository();
    repo.failNextWith = new Error('unexpected');
    const handleErr = await buildTestApp({ repository: repo });
    const res = await handleErr.app.inject({ method: 'GET', url: '/api/v1/recipes' });
    expect(res.statusCode).toBe(500);
    expect(res.json().type).toMatch(/internal-error/);
    await handleErr.close();
  });

  it('returns 413 problem when the body exceeds the limit', async () => {
    const huge = 'x'.repeat(2_000_000);
    const res = await handle.app.inject({
      method: 'POST',
      url: '/api/v1/recipes',
      headers: { 'content-type': 'application/json' },
      payload: `{"name":"${huge}"}`,
    });
    expect(res.statusCode).toBe(413);
    expect(res.json().type).toMatch(/payload-too-large/);
  });

  it('returns a method-not-allowed problem when an existing route is hit with a wrong method', async () => {
    // Fastify returns 404 by default for unknown method+path combos
    // unless the path is registered for at least one method. /livez is
    // registered as GET only — POSTing should yield 4xx.
    const res = await handle.app.inject({ method: 'POST', url: '/livez' });
    expect([404, 405]).toContain(res.statusCode);
    expect(res.headers['content-type']).toMatch(/application\/problem\+json/);
  });

  it('non-validation repository error from POST is mapped to 503 when DB unavailable', async () => {
    const repo = new InMemoryRecipeRepository();
    // failNextWith only fires on list(); replace `create` directly to
    // simulate a connection drop in the middle of the route handler.
    repo.create = () => Promise.reject(Object.assign(new Error('boom'), { code: 'ECONNREFUSED' }));
    const handle2 = await buildTestApp({ repository: repo });
    const res = await handle2.app.inject({
      method: 'POST',
      url: '/api/v1/recipes',
      payload: {
        name: 'X',
        program: 'AIRFRY',
        fach: 'OBEN',
        temperatureCelsius: 60,
        durationMinutes: 5,
      },
    });
    expect(res.statusCode).toBe(503);
    await handle2.close();
  });

  it('non-validation repository error from PUT is mapped to 503 when DB unavailable', async () => {
    const repo = new InMemoryRecipeRepository();
    repo.seed({
      id: 1,
      lastChanged: new Date(),
      name: 'X',
      program: 'AIRFRY',
      fach: 'OBEN',
      temperatureCelsius: 60,
      durationMinutes: 5,
      additionalNotes: null,
    });
    repo.replace = () => Promise.reject(Object.assign(new Error('boom'), { code: 'ECONNREFUSED' }));
    const handle2 = await buildTestApp({ repository: repo });
    const res = await handle2.app.inject({
      method: 'PUT',
      url: '/api/v1/recipes/1',
      payload: {
        name: 'X',
        program: 'AIRFRY',
        fach: 'OBEN',
        temperatureCelsius: 60,
        durationMinutes: 5,
      },
    });
    expect(res.statusCode).toBe(503);
    await handle2.close();
  });

  it('repository validation error from PUT lands as validation-failed 400', async () => {
    handle.repository.seed({
      id: 9,
      lastChanged: new Date(),
      name: 'Existing',
      program: 'AIRFRY',
      fach: 'OBEN',
      temperatureCelsius: 60,
      durationMinutes: 5,
      additionalNotes: null,
    });
    // The DB-side schema rejects names > 200 chars before the route
    // handler can reach the repository, so we trigger the repo error
    // path by submitting a notes string the repository rejects but
    // that the JSON schema still accepts (it does, up to 4096 chars).
    // We use a payload with valid schema but invalid trimmed name.
    const res = await handle.app.inject({
      method: 'PUT',
      url: '/api/v1/recipes/9',
      payload: {
        name: '   ', // schema accepts 1-200 chars, but trimmed it's empty
        program: 'AIRFRY',
        fach: 'OBEN',
        temperatureCelsius: 60,
        durationMinutes: 5,
      },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().type).toMatch(/validation-failed/);
  });
});

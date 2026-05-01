import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildTestApp, type TestAppHandle } from '../../../test/helpers/build-test-app.js';
import type { Recipe } from '../../domain/recipe.js';
import { applyListDefaults } from './routes.js';

const VALID_BODY = {
  name: 'Pommes',
  program: 'AIRFRY' as const,
  fach: 'UNTEN' as const,
  temperatureCelsius: 200,
  durationMinutes: 18,
  additionalNotes: 'Halbzeit schütteln',
};

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: overrides.id ?? 1,
    lastChanged: overrides.lastChanged ?? new Date('2026-05-01T12:00:00.000Z'),
    name: overrides.name ?? 'Pommes',
    program: overrides.program ?? 'AIRFRY',
    fach: overrides.fach ?? 'UNTEN',
    temperatureCelsius: overrides.temperatureCelsius ?? 200,
    durationMinutes: overrides.durationMinutes ?? 18,
    additionalNotes: overrides.additionalNotes ?? null,
  };
}

describe('Recipe routes — backend.md §API', () => {
  let handle: TestAppHandle;

  beforeEach(async () => {
    handle = await buildTestApp();
  });
  afterEach(async () => {
    await handle.close();
  });

  it('GET /api/v1/recipes returns an empty list initially', async () => {
    const res = await handle.app.inject({ method: 'GET', url: '/api/v1/recipes' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toEqual({ items: [], total: 0, page: 1, pageSize: 20 });
  });

  it('POST /api/v1/recipes creates a recipe and returns 201 with Location', async () => {
    const res = await handle.app.inject({
      method: 'POST',
      url: '/api/v1/recipes',
      payload: VALID_BODY,
    });
    expect(res.statusCode).toBe(201);
    expect(res.headers.location).toMatch(/^\/api\/v1\/recipes\/\d+$/);
    const body = res.json();
    expect(body.name).toBe('Pommes');
    expect(typeof body.id).toBe('number');
    expect(body.lastChanged).toMatch(/Z$/);
    expect(handle.mutations.count).toBe(1);
  });

  it('POST rejects an empty trimmed name with validation-failed', async () => {
    const res = await handle.app.inject({
      method: 'POST',
      url: '/api/v1/recipes',
      payload: { ...VALID_BODY, name: '   ' },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.type).toMatch(/validation-failed/);
    expect(body.errors).toBeDefined();
  });

  it('POST rejects unknown properties (additionalProperties: false)', async () => {
    const res = await handle.app.inject({
      method: 'POST',
      url: '/api/v1/recipes',
      payload: { ...VALID_BODY, extra: 'no' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('POST rejects out-of-range temperature', async () => {
    const res = await handle.app.inject({
      method: 'POST',
      url: '/api/v1/recipes',
      payload: { ...VALID_BODY, temperatureCelsius: 280 },
    });
    expect(res.statusCode).toBe(400);
  });

  it('POST rejects out-of-range durationMinutes', async () => {
    const res = await handle.app.inject({
      method: 'POST',
      url: '/api/v1/recipes',
      payload: { ...VALID_BODY, durationMinutes: 1 },
    });
    expect(res.statusCode).toBe(400);
  });

  it('GET /api/v1/recipes/:id returns 200 for an existing recipe', async () => {
    handle.repository.seed(makeRecipe({ id: 7 }));
    const res = await handle.app.inject({ method: 'GET', url: '/api/v1/recipes/7' });
    expect(res.statusCode).toBe(200);
    expect(res.json().id).toBe(7);
  });

  it('GET /api/v1/recipes/:id returns 404 with recipe-not-found problem', async () => {
    const res = await handle.app.inject({ method: 'GET', url: '/api/v1/recipes/999' });
    expect(res.statusCode).toBe(404);
    expect(res.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(res.json().type).toMatch(/recipe-not-found/);
  });

  it('GET rejects a non-numeric :id with a 400', async () => {
    const res = await handle.app.inject({ method: 'GET', url: '/api/v1/recipes/abc' });
    expect(res.statusCode).toBe(400);
  });

  it('PUT /api/v1/recipes/:id replaces an existing recipe', async () => {
    handle.repository.seed(makeRecipe({ id: 3 }));
    const res = await handle.app.inject({
      method: 'PUT',
      url: '/api/v1/recipes/3',
      payload: { ...VALID_BODY, name: 'Curly Fries', durationMinutes: 25 },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().name).toBe('Curly Fries');
    expect(handle.mutations.count).toBe(1);
  });

  it('PUT returns 404 when the id does not exist', async () => {
    const res = await handle.app.inject({
      method: 'PUT',
      url: '/api/v1/recipes/999',
      payload: VALID_BODY,
    });
    expect(res.statusCode).toBe(404);
    expect(handle.mutations.count).toBe(0);
  });

  it('DELETE /api/v1/recipes/:id returns 204 and removes the recipe', async () => {
    handle.repository.seed(makeRecipe({ id: 11 }));
    const res = await handle.app.inject({ method: 'DELETE', url: '/api/v1/recipes/11' });
    expect(res.statusCode).toBe(204);
    expect(await handle.repository.findById(11)).toBeNull();
    expect(handle.mutations.count).toBe(1);
  });

  it('DELETE returns 404 when the id does not exist', async () => {
    const res = await handle.app.inject({ method: 'DELETE', url: '/api/v1/recipes/999' });
    expect(res.statusCode).toBe(404);
  });

  it('GET /api/v1/recipes paginates and applies the deterministic tie-break', async () => {
    const base = new Date('2026-05-01T00:00:00.000Z');
    for (let i = 1; i <= 25; i++) {
      handle.repository.seed(makeRecipe({ id: i, name: `Recipe-${i}`, lastChanged: base }));
    }
    const page1 = await handle.app.inject({
      method: 'GET',
      url: '/api/v1/recipes?page=1&pageSize=10&sortBy=lastChanged&order=desc',
    });
    expect(page1.statusCode).toBe(200);
    const body1 = page1.json();
    expect(body1.total).toBe(25);
    // Tie-break id desc: highest id first.
    expect(body1.items[0]!.id).toBe(25);

    const page3 = await handle.app.inject({
      method: 'GET',
      url: '/api/v1/recipes?page=3&pageSize=10',
    });
    const body3 = page3.json();
    expect(body3.items).toHaveLength(5);
  });

  it('rejects durationMin > durationMax with a structured problem', async () => {
    const res = await handle.app.inject({
      method: 'GET',
      url: '/api/v1/recipes?durationMin=100&durationMax=20',
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.errors?.[0]?.path).toBe('/durationMin');
  });

  it('filters by program and search text', async () => {
    handle.repository.seed(
      makeRecipe({ id: 1, name: 'Pommes', program: 'AIRFRY', additionalNotes: 'lecker' }),
    );
    handle.repository.seed(
      makeRecipe({ id: 2, name: 'Brot', program: 'BAKE', additionalNotes: null }),
    );
    const res = await handle.app.inject({
      method: 'GET',
      url: '/api/v1/recipes?program=AIRFRY&q=Pomm',
    });
    const body = res.json();
    expect(body.total).toBe(1);
    expect(body.items[0]!.id).toBe(1);
  });

  it('returns request id header', async () => {
    const res = await handle.app.inject({ method: 'GET', url: '/api/v1/recipes' });
    expect(typeof res.headers['x-request-id']).toBe('string');
  });
});

describe('applyListDefaults — defensive defaults when schema is bypassed', () => {
  it('substitutes documented defaults for missing fields', () => {
    expect(applyListDefaults({})).toEqual({
      page: 1,
      pageSize: 20,
      sortBy: 'lastChanged',
      order: 'desc',
      q: undefined,
      program: undefined,
      durationMin: undefined,
      durationMax: undefined,
    });
  });

  it('forwards explicit values unchanged', () => {
    expect(
      applyListDefaults({
        page: 3,
        pageSize: 50,
        sortBy: 'name',
        order: 'asc',
        q: 'pomm',
        program: 'AIRFRY',
        durationMin: 5,
        durationMax: 60,
      }),
    ).toEqual({
      page: 3,
      pageSize: 50,
      sortBy: 'name',
      order: 'asc',
      q: 'pomm',
      program: 'AIRFRY',
      durationMin: 5,
      durationMax: 60,
    });
  });
});

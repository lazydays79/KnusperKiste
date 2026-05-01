import { http, HttpResponse } from 'msw';
import type { Recipe, RecipeListResponse } from '../../api/types';
import type { ProblemDetail } from '../../lib/errors';

// Typed MSW handlers. Using the generated OpenAPI types ensures any drift
// between the backend schema and the frontend mocks fails the build.
// web-frontend.md §HTTP-Mocking in Tests.

const BASE = 'http://localhost/api/v1';

export function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: 1,
    lastChanged: '2026-04-01T12:00:00Z',
    name: 'Pommes',
    program: 'AIRFRY',
    fach: 'OBEN',
    temperatureCelsius: 200,
    durationMinutes: 18,
    additionalNotes: null,
    ...overrides,
  };
}

let store: Recipe[] = [];
let nextId = 1;

export function resetStore(seed: ReadonlyArray<Recipe> = []): void {
  store = seed.map((r) => ({ ...r }));
  nextId = store.reduce((max, r) => Math.max(max, r.id), 0) + 1;
}

export function getStore(): ReadonlyArray<Recipe> {
  return store;
}

function problem(slug: string, status: number, detail: string): ProblemDetail {
  return {
    type: `https://errors.knusperkiste.example/${slug}`,
    title: detail,
    status,
    detail,
  };
}

export const defaultHandlers = [
  http.get(`${BASE}/recipes`, ({ request }) => {
    const url = new URL(request.url);
    const page = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
    const pageSize = Number.parseInt(url.searchParams.get('pageSize') ?? '20', 10);
    const program = url.searchParams.get('program');
    const q = url.searchParams.get('q');
    const sortBy = url.searchParams.get('sortBy') ?? 'lastChanged';
    const order = url.searchParams.get('order') ?? 'desc';

    let items = [...store];
    if (program) items = items.filter((r) => r.program === program);
    if (q) {
      const needle = q.toLowerCase();
      items = items.filter(
        (r) =>
          r.name.toLowerCase().includes(needle) ||
          (r.additionalNotes ?? '').toLowerCase().includes(needle),
      );
    }
    items.sort((a, b) => {
      const cmp =
        sortBy === 'name'
          ? a.name.localeCompare(b.name)
          : a.lastChanged.localeCompare(b.lastChanged);
      return order === 'asc' ? cmp : -cmp;
    });
    const total = items.length;
    const start = (page - 1) * pageSize;
    const paged = items.slice(start, start + pageSize);
    const body: RecipeListResponse = { items: paged, page, pageSize, total };
    return HttpResponse.json(body);
  }),

  http.get(`${BASE}/recipes/:id`, ({ params }) => {
    const id = Number.parseInt(String(params.id), 10);
    const found = store.find((r) => r.id === id);
    if (!found) {
      return HttpResponse.json(problem('recipe-not-found', 404, 'Rezept nicht gefunden'), {
        status: 404,
        headers: { 'content-type': 'application/problem+json' },
      });
    }
    return HttpResponse.json(found);
  }),

  http.post(`${BASE}/recipes`, async ({ request }) => {
    const body = (await request.json()) as Omit<Recipe, 'id' | 'lastChanged'>;
    if (!body || typeof body.name !== 'string' || body.name.trim() === '') {
      return HttpResponse.json(
        {
          ...problem('validation-failed', 400, 'Validierung fehlgeschlagen'),
          errors: [{ path: 'name', message: 'Name ist erforderlich' }],
        },
        { status: 400, headers: { 'content-type': 'application/problem+json' } },
      );
    }
    const created: Recipe = {
      id: nextId++,
      lastChanged: new Date().toISOString(),
      name: body.name,
      program: body.program,
      fach: body.fach,
      temperatureCelsius: body.temperatureCelsius,
      durationMinutes: body.durationMinutes,
      additionalNotes: body.additionalNotes ?? null,
    };
    store.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.put(`${BASE}/recipes/:id`, async ({ params, request }) => {
    const id = Number.parseInt(String(params.id), 10);
    const idx = store.findIndex((r) => r.id === id);
    if (idx === -1) {
      return HttpResponse.json(problem('recipe-not-found', 404, 'Rezept nicht gefunden'), {
        status: 404,
        headers: { 'content-type': 'application/problem+json' },
      });
    }
    const body = (await request.json()) as Omit<Recipe, 'id' | 'lastChanged'>;
    const updated: Recipe = {
      ...store[idx]!,
      ...body,
      id,
      lastChanged: new Date().toISOString(),
      additionalNotes: body.additionalNotes ?? null,
    };
    store[idx] = updated;
    return HttpResponse.json(updated);
  }),

  http.delete(`${BASE}/recipes/:id`, ({ params }) => {
    const id = Number.parseInt(String(params.id), 10);
    const idx = store.findIndex((r) => r.id === id);
    if (idx === -1) {
      return HttpResponse.json(problem('recipe-not-found', 404, 'Rezept nicht gefunden'), {
        status: 404,
        headers: { 'content-type': 'application/problem+json' },
      });
    }
    store.splice(idx, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];

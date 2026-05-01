import { describe, expect, it } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { http, HttpResponse } from 'msw';
import {
  listStateToQuery,
  shouldRetry,
  useCreateRecipeMutation,
  useDeleteRecipeMutation,
  useRecipeQuery,
  useRecipesQuery,
  useUpdateRecipeMutation,
} from './useRecipes';
import { DEFAULT_STATE } from './useUrlListState';
import { server } from '../test/msw/server';
import { resetStore, makeRecipe } from '../test/msw/handlers';
import { HttpProblemError } from '../lib/errors';

function wrap() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { wrapper, client };
}

describe('listStateToQuery', () => {
  it('omits defaults', () => {
    expect(listStateToQuery(DEFAULT_STATE)).toEqual({});
  });
  it('includes only non-default values', () => {
    expect(
      listStateToQuery({ ...DEFAULT_STATE, page: 2, q: 'x', durationMin: 30 }),
    ).toEqual({ page: 2, q: 'x', durationMin: 30 });
  });
});

describe('shouldRetry', () => {
  it('does not retry on 4xx HTTP problem', () => {
    const err = new HttpProblemError(400, { type: 'https://x/errors/validation-failed' });
    expect(shouldRetry(0, err)).toBe(false);
  });
  it('does not retry on 503 database-unavailable', () => {
    const err = new HttpProblemError(503, { type: 'https://x/errors/database-unavailable' });
    expect(shouldRetry(0, err)).toBe(false);
  });
  it('retries other transient errors twice', () => {
    expect(shouldRetry(0, new Error('network'))).toBe(true);
    expect(shouldRetry(1, new Error('network'))).toBe(true);
    expect(shouldRetry(2, new Error('network'))).toBe(false);
  });
});

describe('useRecipesQuery', () => {
  it('fetches the list and exposes typed data', async () => {
    resetStore([makeRecipe({ id: 1, name: 'A' }), makeRecipe({ id: 2, name: 'B' })]);
    const { wrapper } = wrap();
    const { result } = renderHook(() => useRecipesQuery(DEFAULT_STATE), { wrapper });
    await waitFor(() => expect(result.current.data?.items.length).toBe(2));
  });
});

describe('useRecipeQuery', () => {
  it('returns 404 mapping when missing', async () => {
    resetStore([]);
    const { wrapper } = wrap();
    const { result } = renderHook(() => useRecipeQuery(99), { wrapper });
    await waitFor(() => expect(result.current.error?.slug).toBe('recipe-not-found'));
  });
  it('does not fire for invalid id', () => {
    const { wrapper } = wrap();
    const { result } = renderHook(() => useRecipeQuery(0), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('mutations', () => {
  it('createRecipe stores a new entry', async () => {
    resetStore([]);
    const { wrapper } = wrap();
    const { result } = renderHook(() => useCreateRecipeMutation(), { wrapper });
    let returned: { name: string } | undefined;
    await act(async () => {
      returned = await result.current.mutateAsync({
        name: 'Pommes',
        program: 'AIRFRY',
        fach: 'OBEN',
        temperatureCelsius: 200,
        durationMinutes: 18,
        additionalNotes: '',
      });
    });
    expect(returned?.name).toBe('Pommes');
  });

  it('updateRecipe replaces an entry', async () => {
    resetStore([makeRecipe({ id: 1 })]);
    const { wrapper } = wrap();
    const { result } = renderHook(() => useUpdateRecipeMutation(1), { wrapper });
    let returned: { name: string } | undefined;
    await act(async () => {
      returned = await result.current.mutateAsync({
        name: 'Pommes XL',
        program: 'AIRFRY',
        fach: 'OBEN',
        temperatureCelsius: 220,
        durationMinutes: 22,
        additionalNotes: '',
      });
    });
    expect(returned?.name).toBe('Pommes XL');
  });

  it('deleteRecipe removes an entry', async () => {
    resetStore([makeRecipe({ id: 1 })]);
    const { wrapper } = wrap();
    const { result } = renderHook(() => useDeleteRecipeMutation(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(1);
    });
    expect(result.current.isSuccess).toBe(true);
  });

  it('surface backend validation errors via typed error', async () => {
    resetStore([]);
    const { wrapper } = wrap();
    const { result } = renderHook(() => useCreateRecipeMutation(), { wrapper });
    await expect(
      result.current.mutateAsync({
        name: '',
        program: 'AIRFRY',
        fach: 'OBEN',
        temperatureCelsius: 200,
        durationMinutes: 18,
        additionalNotes: '',
      }),
    ).rejects.toMatchObject({ slug: 'validation-failed' });
  });
});

describe('database-unavailable', () => {
  it('surfaces 503 with slug database-unavailable', async () => {
    server.use(
      http.get('http://localhost/api/v1/recipes', () =>
        HttpResponse.json(
          {
            type: 'https://x/errors/database-unavailable',
            title: 'down',
            status: 503,
            detail: 'down',
          },
          { status: 503, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    const { wrapper } = wrap();
    const { result } = renderHook(() => useRecipesQuery(DEFAULT_STATE), { wrapper });
    await waitFor(() => expect(result.current.error?.slug).toBe('database-unavailable'));
  });
});

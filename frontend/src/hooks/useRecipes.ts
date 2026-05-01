import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { HttpProblemError } from '../lib/errors';
import type {
  CreateRecipeBody,
  ListRecipesQuery,
  Recipe,
  RecipeListResponse,
  ReplaceRecipeBody,
} from '../api/types';
import type { ListState } from './useUrlListState';

// web-frontend.md §Server-State (React Query):
// - Mutations: retry: false.
// - Queries: retry up to 2 on transient errors, but NOT on 503 with
//   slug 'database-unavailable' (the global banner handles that case).
// - staleTime: 30 s for lists, 0 for detail when editing.

export const recipesKeys = {
  all: ['recipes'] as const,
  list: (query: ListRecipesQuery) => ['recipes', 'list', query] as const,
  detail: (id: number) => ['recipes', 'detail', id] as const,
};

export function listStateToQuery(state: ListState): ListRecipesQuery {
  const q: ListRecipesQuery = {};
  if (state.page !== 1) q.page = state.page;
  if (state.pageSize !== 20) q.pageSize = state.pageSize;
  if (state.sortBy !== 'lastChanged') q.sortBy = state.sortBy;
  if (state.order !== 'desc') q.order = state.order;
  if (state.q !== '') q.q = state.q;
  if (state.program !== '') q.program = state.program;
  if (state.durationMin !== null) q.durationMin = state.durationMin;
  if (state.durationMax !== null) q.durationMax = state.durationMax;
  return q;
}

export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;
  if (error instanceof HttpProblemError) {
    if (error.status === 503 && error.slug === 'database-unavailable') return false;
    if (error.status >= 400 && error.status < 500) return false;
  }
  return true;
}

export function useRecipesQuery(state: ListState) {
  const query = listStateToQuery(state);
  const options: UseQueryOptions<RecipeListResponse, HttpProblemError> = {
    queryKey: recipesKeys.list(query),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/recipes', { params: { query } });
      // untested(defensive): the openapi-fetch middleware throws an
      // HttpProblemError on every non-2xx response before we get here,
      // so `error` is always undefined when this branch runs in tests.
      // The `!data` arm cannot be reached without a server bug.
      /* v8 ignore next */
      if (error || !data) throw error as HttpProblemError;
      return data;
    },
    retry: shouldRetry,
    staleTime: 30_000,
  };
  return useQuery(options);
}

export function useRecipeQuery(id: number, opts: { staleTime?: number } = {}) {
  const options: UseQueryOptions<Recipe, HttpProblemError> = {
    queryKey: recipesKeys.detail(id),
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/recipes/{id}', {
        params: { path: { id } },
      });
      // untested(defensive): see useRecipesQuery.
      /* v8 ignore next */
      if (error || !data) throw error as HttpProblemError;
      return data as Recipe;
    },
    retry: shouldRetry,
    staleTime: opts.staleTime ?? 30_000,
    enabled: Number.isInteger(id) && id > 0,
  };
  return useQuery(options);
}

export function useCreateRecipeMutation() {
  const qc = useQueryClient();
  return useMutation<Recipe, HttpProblemError, CreateRecipeBody>({
    mutationFn: async (body) => {
      const { data, error } = await apiClient.POST('/recipes', { body });
      // untested(defensive): the middleware already throws on non-2xx.
      /* v8 ignore next */
      if (error || !data) throw error as HttpProblemError;
      return data as Recipe;
    },
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: recipesKeys.all });
    },
  });
}

export function useUpdateRecipeMutation(id: number) {
  const qc = useQueryClient();
  return useMutation<Recipe, HttpProblemError, ReplaceRecipeBody>({
    mutationFn: async (body) => {
      const { data, error } = await apiClient.PUT('/recipes/{id}', {
        params: { path: { id } },
        body,
      });
      // untested(defensive): the middleware already throws on non-2xx.
      /* v8 ignore next */
      if (error || !data) throw error as HttpProblemError;
      return data as Recipe;
    },
    retry: false,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: recipesKeys.all });
      qc.invalidateQueries({ queryKey: recipesKeys.detail(id) });
    },
  });
}

export function useDeleteRecipeMutation() {
  const qc = useQueryClient();
  return useMutation<void, HttpProblemError, number>({
    mutationFn: async (id) => {
      const { error } = await apiClient.DELETE('/recipes/{id}', {
        params: { path: { id } },
      });
      // untested(defensive): the middleware already throws on non-2xx.
      /* v8 ignore next */
      if (error) throw error as HttpProblemError;
    },
    retry: false,
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: recipesKeys.all });
      qc.removeQueries({ queryKey: recipesKeys.detail(id) });
    },
  });
}

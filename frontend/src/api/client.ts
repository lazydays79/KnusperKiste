import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from './generated';
import { HttpProblemError, type ProblemDetail } from '../lib/errors';

// web-frontend.md §API-Anbindung:
// - Base URL is always relative '/api/v1' (the OpenAPI document's `servers`
//   entry is '/api/v1', so paths inside `paths` are root-relative to it).
// - All errors are mapped from application/problem+json to HttpProblemError.
// - This is the only place in the app that calls fetch directly.

const errorMiddleware: Middleware = {
  async onResponse({ response }) {
    if (response.ok) return undefined;
    // untested(header-fallback): the `?? undefined`/`?? ''` fallbacks fire
    // only when the server omits the standard headers; all backend
    // responses include them.
    /* v8 ignore next 2 */
    const requestId = response.headers.get('x-request-id') ?? undefined;
    const contentType = response.headers.get('content-type') ?? '';
    let problem: ProblemDetail = {};
    if (contentType.includes('application/problem+json') || contentType.includes('application/json')) {
      try {
        const cloned = response.clone();
        problem = (await cloned.json()) as ProblemDetail;
      } catch {
        problem = {};
      }
    }
    throw new HttpProblemError(response.status, problem, requestId);
  },
};

export function createApiClient(baseUrl = defaultBaseUrl()) {
  // Pass a wrapper that defers to globalThis.fetch on each call, so MSW (or
  // any other fetch installer that runs after this module has been imported)
  // is honoured.
  const client = createClient<paths>({
    baseUrl,
    fetch: (...args) => globalThis.fetch(...args),
  });
  client.use(errorMiddleware);
  return client;
}

function defaultBaseUrl(): string {
  // openapi-fetch parses the base URL via `new URL(...)`, which requires an
  // absolute URL when running in a non-browser environment (vitest/jsdom).
  // In production the browser resolves '/api/v1' against window.location.
  // untested(env-detection): MODE flag inserted by Vite at build time;
  // only the production branch ships in the bundle, the test branch only
  // runs under vitest.
  /* v8 ignore next 5 */
  const mode = (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE;
  if (mode === 'test' || typeof window === 'undefined') {
    return 'http://localhost/api/v1';
  }
  return '/api/v1';
}

export const apiClient = createApiClient();

export type ApiClient = ReturnType<typeof createApiClient>;

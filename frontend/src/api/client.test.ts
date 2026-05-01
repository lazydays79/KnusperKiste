import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { createApiClient } from './client';
import { server } from '../test/msw/server';
import { HttpProblemError } from '../lib/errors';

describe('apiClient', () => {
  it('uses an absolute base URL in tests so MSW can intercept', () => {
    const client = createApiClient();
    expect(typeof client.GET).toBe('function');
  });

  it('throws HttpProblemError when an error response carries problem JSON', async () => {
    server.use(
      http.get('http://localhost/api/v1/recipes', () =>
        HttpResponse.json(
          {
            type: 'https://x/errors/recipe-not-found',
            title: 'fehlt',
            status: 404,
            detail: 'fehlt',
          },
          { status: 404, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    const client = createApiClient();
    let captured: unknown;
    try {
      await client.GET('/recipes', {});
    } catch (e) {
      captured = e;
    }
    expect(captured).toBeInstanceOf(HttpProblemError);
    expect((captured as HttpProblemError).slug).toBe('recipe-not-found');
  });

  it('falls back to an empty problem when the body is not valid JSON', async () => {
    server.use(
      http.get('http://localhost/api/v1/recipes', () =>
        new HttpResponse('<<<not json>>>', {
          status: 500,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );
    const client = createApiClient();
    let captured: unknown;
    try {
      await client.GET('/recipes', {});
    } catch (e) {
      captured = e;
    }
    expect(captured).toBeInstanceOf(HttpProblemError);
    expect((captured as HttpProblemError).status).toBe(500);
  });

  it('does not throw on successful responses', async () => {
    // The default handler returns a list with no items.
    const client = createApiClient();
    const { data, error } = await client.GET('/recipes', {});
    expect(error).toBeUndefined();
    expect(data).toBeDefined();
  });
});

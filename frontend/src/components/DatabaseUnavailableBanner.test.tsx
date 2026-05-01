import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { DatabaseUnavailableBanner } from './DatabaseUnavailableBanner';
import { server } from '../test/msw/server';
import { apiClient } from '../api/client';
import { strings } from '../strings/de';
import { resetStore, makeRecipe } from '../test/msw/handlers';
import type { ReactNode } from 'react';

function withClient(client: QueryClient) {
  function Wrapper({ children }: { readonly children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return Wrapper;
}

function ListProbe() {
  useQuery({
    queryKey: ['recipes', 'probe'],
    queryFn: async () => {
      const { data, error } = await apiClient.GET('/recipes', {});
      if (error) throw error;
      return data;
    },
    retry: false,
  });
  return <div />;
}

describe('DatabaseUnavailableBanner', () => {
  it('appears on 503 database-unavailable and disappears on next success', async () => {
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
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <>
        <DatabaseUnavailableBanner />
        <ListProbe />
      </>,
      { wrapper: withClient(client) },
    );
    await screen.findByText(strings.errors.databaseUnavailable);

    // Now flip back to success and re-fetch.
    server.resetHandlers();
    resetStore([makeRecipe({ id: 1 })]);
    await act(async () => {
      await client.invalidateQueries();
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(screen.queryByText(strings.errors.databaseUnavailable)).toBeNull();
  });

  it('renders nothing when there is no recent database-unavailable error', () => {
    const client = new QueryClient();
    const { container } = render(<DatabaseUnavailableBanner />, { wrapper: withClient(client) });
    expect(container.firstChild).toBeNull();
  });
});

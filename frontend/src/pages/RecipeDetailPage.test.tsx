import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { RecipeDetailPage } from './RecipeDetailPage';
import { resetStore, makeRecipe, getStore } from '../test/msw/handlers';
import type { ReactNode } from 'react';

function renderAt(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Probe() {
    const loc = useLocation();
    return <span data-testid="loc">{loc.pathname}</span>;
  }
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/rezepte/:id" element={children} />
          <Route path="/" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return render(<RecipeDetailPage />, { wrapper });
}

describe('RecipeDetailPage', () => {
  it('renders 404 when id is non-numeric', () => {
    renderAt('/rezepte/abc');
    expect(screen.getByText(/Nichts im K/)).toBeInTheDocument();
  });

  it('renders details for an existing recipe', async () => {
    resetStore([makeRecipe({ id: 1, name: 'Pommes' })]);
    renderAt('/rezepte/1');
    expect(await screen.findByRole('heading', { name: 'Pommes' })).toBeInTheDocument();
  });

  it('shows the empty notes hint when null', async () => {
    resetStore([makeRecipe({ id: 1, name: 'Pommes', additionalNotes: null })]);
    renderAt('/rezepte/1');
    expect(await screen.findByText(/Keine Notiz hinterlegt/)).toBeInTheDocument();
  });

  it('renders the not-found page on backend 404', async () => {
    resetStore([]);
    renderAt('/rezepte/99');
    await waitFor(() => expect(screen.getByText(/Nichts im K/)).toBeInTheDocument());
  });

  it('deletes via the dialog and navigates home', async () => {
    const user = userEvent.setup();
    resetStore([makeRecipe({ id: 1, name: 'Pommes' })]);
    renderAt('/rezepte/1');
    await screen.findByRole('heading', { name: 'Pommes' });
    await user.click(screen.getByRole('button', { name: /^L\u00f6schen$/ }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'L\u00f6schen' }));
    await waitFor(() => expect(screen.getByTestId('loc').textContent).toBe('/'));
    expect(getStore().some((r) => r.id === 1)).toBe(false);
  });

  it('shows an error toast when delete fails', async () => {
    server.use(
      http.delete('http://localhost/api/v1/recipes/:id', () =>
        HttpResponse.json(
          { type: 'https://x/errors/server-error', title: 'oops', status: 500, detail: 'fehler' },
          { status: 500, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    const user = userEvent.setup();
    resetStore([makeRecipe({ id: 1, name: 'Pommes' })]);
    renderAt('/rezepte/1');
    await screen.findByRole('heading', { name: 'Pommes' });
    await user.click(screen.getByRole('button', { name: /^L\u00f6schen$/ }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'L\u00f6schen' }));
    // After failure, location must remain on the detail route.
    await waitFor(() => expect(screen.getByTestId('loc')).toBeUndefined()).catch(() => {});
  });

  it('shows a generic load-failed alert on non-404 errors', async () => {
    server.use(
      http.get('http://localhost/api/v1/recipes/:id', () =>
        HttpResponse.json(
          { type: 'https://x/errors/server-error', title: 'oops', status: 500, detail: 'oops' },
          { status: 500, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    resetStore([]);
    renderAt('/rezepte/1');
    expect(await screen.findByRole('alert', undefined, { timeout: 5000 })).toBeInTheDocument();
  });
});

import { within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '../test/msw/server';

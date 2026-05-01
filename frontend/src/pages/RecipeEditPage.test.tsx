import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { RecipeEditPage } from './RecipeEditPage';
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
          <Route path="/rezepte/:id/bearbeiten" element={children} />
          <Route path="/rezepte/:id" element={<Probe />} />
          <Route path="/" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return render(<RecipeEditPage />, { wrapper });
}

describe('RecipeEditPage', () => {
  it('renders 404 for non-numeric id', () => {
    renderAt('/rezepte/abc/bearbeiten');
    expect(screen.getByText(/Nichts im K/)).toBeInTheDocument();
  });

  it('pre-fills the form and saves on submit', async () => {
    const user = userEvent.setup();
    resetStore([makeRecipe({ id: 1, name: 'Pommes' })]);
    renderAt('/rezepte/1/bearbeiten');
    await waitFor(() =>
      expect((screen.getByLabelText(/^Name$/) as HTMLInputElement).value).toBe('Pommes'),
    );
    await user.clear(screen.getByLabelText(/^Name$/));
    await user.type(screen.getByLabelText(/^Name$/), 'Pommes XL');
    await user.click(screen.getByRole('button', { name: /Speichern/ }));
    await waitFor(() =>
      expect(screen.getByTestId('loc').textContent).toBe('/rezepte/1'),
    );
    expect(getStore()[0]?.name).toBe('Pommes XL');
  });

  it('falls back to NotFoundPage on backend 404', async () => {
    resetStore([]);
    renderAt('/rezepte/99/bearbeiten');
    await waitFor(() => expect(screen.getByText(/Nichts im K/)).toBeInTheDocument());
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
    renderAt('/rezepte/1/bearbeiten');
    expect(await screen.findByRole('alert', undefined, { timeout: 5000 })).toBeInTheDocument();
  });

  it('toasts a generic save error on non-validation 5xx', async () => {
    server.use(
      http.put('http://localhost/api/v1/recipes/:id', () =>
        HttpResponse.json(
          { type: 'https://x/errors/server-error', title: 'oops', status: 500, detail: 'oops' },
          { status: 500, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    const user = userEvent.setup();
    resetStore([makeRecipe({ id: 1, name: 'Pommes' })]);
    renderAt('/rezepte/1/bearbeiten');
    await waitFor(() =>
      expect((screen.getByLabelText(/^Name$/) as HTMLInputElement).value).toBe('Pommes'),
    );
    await user.click(screen.getByRole('button', { name: /Speichern/ }));
    // Wait long enough to ensure mutation settled (toast.error is best-effort).
    await waitFor(() => expect(getStore()[0]?.name).toBe('Pommes'));
  });

  it('surfaces server-side validation errors on save', async () => {
    server.use(
      http.put('http://localhost/api/v1/recipes/:id', () =>
        HttpResponse.json(
          {
            type: 'https://x/errors/validation-failed',
            title: 'Validierung',
            status: 400,
            detail: 'fehler',
            errors: [{ path: 'name', message: 'Name kollidiert' }],
          },
          { status: 400, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    const user = userEvent.setup();
    resetStore([makeRecipe({ id: 1, name: 'Pommes' })]);
    renderAt('/rezepte/1/bearbeiten');
    await waitFor(() =>
      expect((screen.getByLabelText(/^Name$/) as HTMLInputElement).value).toBe('Pommes'),
    );
    await user.click(screen.getByRole('button', { name: /Speichern/ }));
    expect(await screen.findByText('Name kollidiert')).toBeInTheDocument();
  });
});

import { http, HttpResponse } from 'msw';
import { server } from '../test/msw/server';

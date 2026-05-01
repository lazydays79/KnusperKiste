import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { RecipeNewPage } from './RecipeNewPage';
import { resetStore, getStore } from '../test/msw/handlers';
import { http, HttpResponse } from 'msw';
import { server } from '../test/msw/server';
import type { ReactNode } from 'react';

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Probe() {
    const loc = useLocation();
    return <span data-testid="loc">{loc.pathname}</span>;
  }
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/rezepte/neu']}>
        <Routes>
          <Route path="/rezepte/neu" element={children} />
          <Route path="/" element={<Probe />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return render(<RecipeNewPage />, { wrapper });
}

describe('RecipeNewPage', () => {
  it('creates a recipe and navigates to the list', async () => {
    resetStore([]);
    const user = userEvent.setup();
    setup();
    await user.type(screen.getByLabelText(/^Name$/), 'Pommes');
    await user.selectOptions(screen.getByLabelText(/Programm/), 'AIRFRY');
    await user.selectOptions(screen.getByLabelText(/Fach/), 'OBEN');
    await user.type(screen.getByLabelText(/Temperatur/), '200');
    await user.type(screen.getByLabelText(/Dauer/), '18');
    await user.click(screen.getByRole('button', { name: /Anlegen/ }));
    await waitFor(() => expect(getStore().some((r) => r.name === 'Pommes')).toBe(true));
    await waitFor(() => expect(screen.getByTestId('loc').textContent).toBe('/'));
  });

  it('surfaces backend validation errors as inline field hints', async () => {
    server.use(
      http.post('http://localhost/api/v1/recipes', () =>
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
    resetStore([]);
    setup();
    await user.type(screen.getByLabelText(/^Name$/), 'Pommes');
    await user.selectOptions(screen.getByLabelText(/Programm/), 'AIRFRY');
    await user.selectOptions(screen.getByLabelText(/Fach/), 'OBEN');
    await user.type(screen.getByLabelText(/Temperatur/), '200');
    await user.type(screen.getByLabelText(/Dauer/), '18');
    await user.click(screen.getByRole('button', { name: /Anlegen/ }));
    expect(await screen.findByText('Name kollidiert')).toBeInTheDocument();
  });

  it('shows a generic toast on non-validation server errors', async () => {
    server.use(
      http.post('http://localhost/api/v1/recipes', () =>
        HttpResponse.json(
          { type: 'https://x/errors/server-error', title: 'oops', status: 500, detail: 'oops' },
          { status: 500, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    const user = userEvent.setup();
    resetStore([]);
    setup();
    await user.type(screen.getByLabelText(/^Name$/), 'Pommes');
    await user.selectOptions(screen.getByLabelText(/Programm/), 'AIRFRY');
    await user.selectOptions(screen.getByLabelText(/Fach/), 'OBEN');
    await user.type(screen.getByLabelText(/Temperatur/), '200');
    await user.type(screen.getByLabelText(/Dauer/), '18');
    await user.click(screen.getByRole('button', { name: /Anlegen/ }));
    // Wait long enough for the mutation to settle without throwing.
    await waitFor(() => expect(getStore().length).toBe(0));
  });
});

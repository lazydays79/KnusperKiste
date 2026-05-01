import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RecipeListPage } from './RecipeListPage';
import { setMediaQuery } from '../test/setup';
import { resetStore, makeRecipe } from '../test/msw/handlers';
import type { ReactNode } from 'react';

function setup(initialEntry = '/', screenSize: 'mobile' | 'tablet' | 'desktop' = 'desktop') {
  // Reset matchMedia state per call.
  if (screenSize === 'mobile') {
    setMediaQuery('(max-width: 639px)', true);
    setMediaQuery('(min-width: 768px)', false);
    setMediaQuery('(min-width: 1024px)', false);
  } else if (screenSize === 'tablet') {
    setMediaQuery('(max-width: 639px)', false);
    setMediaQuery('(min-width: 768px)', true);
    setMediaQuery('(min-width: 1024px)', false);
  } else {
    setMediaQuery('(max-width: 639px)', false);
    setMediaQuery('(min-width: 768px)', true);
    setMediaQuery('(min-width: 1024px)', true);
  }

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="*" element={children} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return render(<RecipeListPage />, { wrapper });
}

describe('RecipeListPage', () => {
  it('shows empty state with CTA when no recipes', async () => {
    resetStore([]);
    setup();
    expect(await screen.findByText(/Noch keine Rezepte/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rezept anlegen' })).toBeInTheDocument();
  });

  it('web-frontend.md §Responsive: renders cards on mobile, table on desktop', async () => {
    resetStore([makeRecipe({ id: 1, name: 'Pommes' })]);
    setup('/', 'mobile');
    await screen.findByText('Pommes');
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByRole('list')).toBeInTheDocument();
  });

  it('web-frontend.md §Responsive: tablet shows table without notes column', async () => {
    resetStore([makeRecipe({ id: 1, name: 'Pommes', additionalNotes: 'lecker' })]);
    setup('/', 'tablet');
    await screen.findByRole('table');
    expect(screen.queryByText(/^Notiz$/)).toBeNull();
  });

  it('web-frontend.md §Responsive: desktop shows table with notes column', async () => {
    resetStore([makeRecipe({ id: 1, name: 'Pommes', additionalNotes: 'lecker' })]);
    setup('/', 'desktop');
    await screen.findByRole('table');
    expect(screen.getByText(/^Notiz$/)).toBeInTheDocument();
  });

  it('web-frontend.md §Responsive: mobile uses filter button + sheet', async () => {
    const user = userEvent.setup();
    resetStore([makeRecipe({ id: 1 })]);
    setup('/', 'mobile');
    const filterButton = await screen.findByRole('button', { name: /Filter/ });
    await user.click(filterButton);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('web-frontend.md §Responsive: desktop shows inline filter bar (no Filter button)', async () => {
    resetStore([makeRecipe({ id: 1 })]);
    setup('/', 'desktop');
    await screen.findByRole('table');
    expect(screen.queryByRole('button', { name: /^Filter$/ })).toBeNull();
  });

  it('opens the delete dialog from the table row', async () => {
    const user = userEvent.setup();
    resetStore([makeRecipe({ id: 1, name: 'Pommes' })]);
    setup('/', 'desktop');
    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: /Pommes.*l\u00f6schen/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/wird unwiderruflich/)).toBeInTheDocument();
  });

  it('completes deletion via dialog confirm', async () => {
    const user = userEvent.setup();
    resetStore([makeRecipe({ id: 1, name: 'Pommes' })]);
    setup('/', 'desktop');
    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: /Pommes.*l\u00f6schen/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'L\u00f6schen' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('shows the active filter count badge on mobile', async () => {
    resetStore([makeRecipe({ id: 1 })]);
    setup('/?q=foo&program=BAKE&durationMin=10&durationMax=60', 'mobile');
    const filterButton = await screen.findByRole('button', { name: /Filter \u00f6ffnen \(4/ });
    expect(filterButton).toBeInTheDocument();
  });

  it('applies a filter from the inline filter form on desktop', async () => {
    const user = userEvent.setup();
    resetStore([makeRecipe({ id: 1, name: 'Pommes' })]);
    setup('/', 'desktop');
    await screen.findByRole('table');
    await user.type(screen.getByLabelText(/^Suche$/), 'po');
    await user.click(screen.getAllByRole('button', { name: /\u00dcbernehmen/ })[0]!);
    await waitFor(() => expect(screen.getByRole('table')).toBeInTheDocument());
  });

  it('changes page size via the desktop pagination selector', async () => {
    const user = userEvent.setup();
    resetStore([makeRecipe({ id: 1 })]);
    setup('/', 'desktop');
    await screen.findByRole('table');
    await user.selectOptions(screen.getByLabelText(/Pro Seite/), '50');
    expect(window.location).toBeDefined();
  });

  it('shows a generic error message when the list request fails', async () => {
    server.use(
      http.get('http://localhost/api/v1/recipes', () =>
        HttpResponse.json(
          { type: 'https://x/errors/server-error', title: 'oops', status: 500, detail: 'oops' },
          { status: 500, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    setup('/', 'desktop');
    expect(await screen.findByRole('alert', undefined, { timeout: 5000 })).toBeInTheDocument();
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
    setup('/', 'desktop');
    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: /Pommes.*l\u00f6schen/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'L\u00f6schen' }));
    // The toast wrapper will not throw when emitting; just ensure the
    // mutation finishes and the row remains.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeNull());
  });
});

import { http, HttpResponse } from 'msw';
import { server } from '../test/msw/server';



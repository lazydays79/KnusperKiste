import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { App } from './App';

describe('App', () => {
  it('renders the chrome (header + outlet) for nested routes', () => {
    const client = new QueryClient();
    const { getAllByRole, getByText } = render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<App />}>
              <Route index element={<p>inner</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(getByText('inner')).toBeInTheDocument();
    expect(getAllByRole('banner').length).toBeGreaterThan(0);
  });
});

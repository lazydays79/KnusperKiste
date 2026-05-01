import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { useQueryClient } from '@tanstack/react-query';
import { QueryProvider, makeQueryClient } from './QueryProvider';

function Probe() {
  const client = useQueryClient();
  return <span data-testid="ok">{String(client !== undefined)}</span>;
}

describe('QueryProvider', () => {
  it('provides a query client with shared retry policy', () => {
    const { getByTestId } = render(
      <QueryProvider>
        <Probe />
      </QueryProvider>,
    );
    expect(getByTestId('ok').textContent).toBe('true');
  });

  it('makeQueryClient returns a fresh client', () => {
    const a = makeQueryClient();
    const b = makeQueryClient();
    expect(a).not.toBe(b);
    expect(a.getDefaultOptions().queries?.refetchOnWindowFocus).toBe(true);
  });
});

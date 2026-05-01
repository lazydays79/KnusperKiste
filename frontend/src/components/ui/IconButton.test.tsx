import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { IconButton } from './IconButton';

describe('IconButton', () => {
  it('exposes the aria-label', () => {
    const { getByRole } = render(
      <IconButton aria-label="Schliessen">
        <svg />
      </IconButton>,
    );
    expect(getByRole('button', { name: 'Schliessen' })).toBeInTheDocument();
  });

  it('hits the 44x44 touch target', () => {
    const { getByRole } = render(
      <IconButton aria-label="x">
        <svg />
      </IconButton>,
    );
    const btn = getByRole('button');
    expect(btn.className).toContain('min-h-11');
    expect(btn.className).toContain('min-w-11');
  });

  it('renders subtle and primary variants', () => {
    const { getByRole, rerender } = render(
      <IconButton aria-label="x" variant="subtle">
        <svg />
      </IconButton>,
    );
    expect(getByRole('button').className).toContain('bg-surface-sunken');
    rerender(
      <IconButton aria-label="x" variant="primary">
        <svg />
      </IconButton>,
    );
    expect(getByRole('button').className).toContain('bg-brand');
  });
});

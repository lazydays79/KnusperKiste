import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NotFoundPage } from './NotFoundPage';
import { strings } from '../strings/de';

describe('NotFoundPage', () => {
  it('shows the agreed copy', () => {
    const { getByText, getByRole } = render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>,
    );
    expect(getByText(strings.notFound.headline)).toBeInTheDocument();
    expect(getByText(strings.notFound.body)).toBeInTheDocument();
    expect(getByRole('link', { name: strings.notFound.cta }).getAttribute('href')).toBe('/');
  });
});

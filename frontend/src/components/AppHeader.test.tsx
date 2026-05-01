import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppHeader } from './AppHeader';
import { STORAGE_KEY } from '../hooks/useTheme';

// web-frontend.md §Dark-Mode-Verhalten: cycle button switches the theme.

function render_() {
  return render(
    <MemoryRouter>
      <AppHeader />
    </MemoryRouter>,
  );
}

describe('AppHeader', () => {
  it('renders the wordmark linking home', () => {
    const { getByRole } = render_();
    expect(getByRole('link', { name: /Knusperkiste/ }).getAttribute('href')).toBe('/');
  });

  it('exposes the create CTA on small screens (icon button)', () => {
    const { getAllByRole } = render_();
    const links = getAllByRole('link', { name: /Rezept anlegen/ });
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]!.getAttribute('href')).toBe('/rezepte/neu');
  });

  it('cycles theme on toggle click and persists the choice', async () => {
    const user = userEvent.setup();
    const { getByRole } = render_();
    const button = getByRole('button', {
      name: (n) => n.toLowerCase().includes('farbschema'),
    });
    // Initial saved value: not yet set; useTheme falls back to 'system'.
    await user.click(button);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('light');
    await user.click(button);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');
    await user.click(button);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('system');
  });
});

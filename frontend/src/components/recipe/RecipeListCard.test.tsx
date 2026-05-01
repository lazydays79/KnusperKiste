import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RecipeListCard } from './RecipeListCard';
import { makeRecipe } from '../../test/msw/handlers';

describe('RecipeListCard', () => {
  it('renders name, badges, temperature and duration', () => {
    const { getByText, getByRole } = render(
      <MemoryRouter>
        <RecipeListCard recipe={makeRecipe({ id: 7, name: 'Pommes', additionalNotes: 'lecker' })} />
      </MemoryRouter>,
    );
    expect(getByText('Pommes')).toBeInTheDocument();
    expect(getByText('AIRFRY')).toBeInTheDocument();
    expect(getByText(/200/)).toBeInTheDocument();
    expect(getByText(/18/)).toBeInTheDocument();
    expect(getByRole('link', { name: /Pommes/ }).getAttribute('href')).toBe('/rezepte/7');
  });
  it('omits the notes snippet when missing', () => {
    const { queryByText } = render(
      <MemoryRouter>
        <RecipeListCard recipe={makeRecipe({ id: 1, additionalNotes: null })} />
      </MemoryRouter>,
    );
    expect(queryByText(/lecker/)).toBeNull();
  });
});

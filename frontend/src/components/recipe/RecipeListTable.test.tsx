import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { RecipeListTable } from './RecipeListTable';
import { makeRecipe } from '../../test/msw/handlers';

describe('RecipeListTable', () => {
  const recipes = [
    makeRecipe({ id: 1, name: 'A', additionalNotes: 'note A' }),
    makeRecipe({ id: 2, name: 'B', program: 'BAKE' }),
  ];

  it('renders rows with edit/delete icon buttons', () => {
    const { getByRole, getAllByRole } = render(
      <MemoryRouter>
        <RecipeListTable recipes={recipes} showNotesColumn={false} onDelete={() => {}} />
      </MemoryRouter>,
    );
    expect(getByRole('table')).toBeInTheDocument();
    expect(getAllByRole('button', { name: /l\u00f6schen/i })).toHaveLength(2);
  });

  it('shows the notes column on lg', () => {
    const { getByText } = render(
      <MemoryRouter>
        <RecipeListTable recipes={recipes} showNotesColumn={true} onDelete={() => {}} />
      </MemoryRouter>,
    );
    expect(getByText(/Notiz/)).toBeInTheDocument();
  });

  it('emits onDelete with the row recipe', async () => {
    const user = userEvent.setup();
    let deleted: { id: number } | null = null;
    const { getAllByRole } = render(
      <MemoryRouter>
        <RecipeListTable recipes={recipes} showNotesColumn={false} onDelete={(r) => (deleted = r)} />
      </MemoryRouter>,
    );
    await user.click(getAllByRole('button', { name: /l\u00f6schen/i })[0]!);
    expect(deleted).not.toBeNull();
    expect(deleted!.id).toBe(1);
  });
});

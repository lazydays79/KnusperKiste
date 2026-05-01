import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RecipeFiltersForm } from './RecipeFiltersForm';
import { DEFAULT_STATE } from '../../hooks/useUrlListState';

describe('RecipeFiltersForm', () => {
  it('applies a search filter and resets page', async () => {
    const user = userEvent.setup();
    let applied: typeof DEFAULT_STATE | null = null;
    const { getByLabelText, getByRole } = render(
      <RecipeFiltersForm
        state={{ ...DEFAULT_STATE, page: 5 }}
        onApply={(s) => (applied = s)}
        onReset={() => {}}
      />,
    );
    await user.type(getByLabelText(/Suche/), 'po');
    await user.click(getByRole('button', { name: /\u00dcbernehmen/ }));
    expect(applied!.q).toBe('po');
    expect(applied!.page).toBe(1);
  });

  it('reset triggers onReset', async () => {
    const user = userEvent.setup();
    let didReset = false;
    const { getByRole } = render(
      <RecipeFiltersForm
        state={DEFAULT_STATE}
        onApply={() => {}}
        onReset={() => (didReset = true)}
      />,
    );
    await user.click(getByRole('button', { name: /Filter zur\u00fccksetzen/ }));
    expect(didReset).toBe(true);
  });

  it('rejects out-of-range duration values by clamping to null', async () => {
    const user = userEvent.setup();
    let applied: typeof DEFAULT_STATE | null = null;
    const { getByLabelText, getByRole } = render(
      <RecipeFiltersForm state={DEFAULT_STATE} onApply={(s) => (applied = s)} onReset={() => {}} />,
    );
    await user.type(getByLabelText(/min\./), '4');
    await user.type(getByLabelText(/max\./), '1000');
    await user.click(getByRole('button', { name: /\u00dcbernehmen/ }));
    expect(applied!.durationMin).toBeNull();
    expect(applied!.durationMax).toBeNull();
  });

  it('passes valid duration values through', async () => {
    const user = userEvent.setup();
    let applied: typeof DEFAULT_STATE | null = null;
    const { getByLabelText, getByRole } = render(
      <RecipeFiltersForm state={DEFAULT_STATE} onApply={(s) => (applied = s)} onReset={() => {}} />,
    );
    await user.type(getByLabelText(/min\./), '10');
    await user.type(getByLabelText(/max\./), '60');
    await user.click(getByRole('button', { name: /\u00dcbernehmen/ }));
    expect(applied!.durationMin).toBe(10);
    expect(applied!.durationMax).toBe(60);
  });

  it('changes sort selection', async () => {
    const user = userEvent.setup();
    let applied: typeof DEFAULT_STATE | null = null;
    const { getByLabelText, getByRole } = render(
      <RecipeFiltersForm state={DEFAULT_STATE} onApply={(s) => (applied = s)} onReset={() => {}} />,
    );
    await user.selectOptions(getByLabelText(/Sortieren/), 'name:asc');
    await user.click(getByRole('button', { name: /\u00dcbernehmen/ }));
    expect(applied!.sortBy).toBe('name');
    expect(applied!.order).toBe('asc');
  });
});

import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { RecipeForm } from './RecipeForm';

describe('RecipeForm', () => {
  it('rejects an empty submit and shows field errors', async () => {
    const user = userEvent.setup();
    let submitted = false;
    const { getByRole, findByText } = render(
      <MemoryRouter>
        <RecipeForm
          mode="create"
          submitting={false}
          cancelHref="/"
          onSubmit={() => (submitted = true)}
        />
      </MemoryRouter>,
    );
    await user.click(getByRole('button', { name: /Anlegen/ }));
    expect(await findByText(/Namen/i)).toBeInTheDocument();
    expect(submitted).toBe(false);
  });

  it('submits a fully valid recipe', async () => {
    const user = userEvent.setup();
    let payload: { name: string } | null = null;
    const { getByLabelText, getByRole } = render(
      <MemoryRouter>
        <RecipeForm
          mode="create"
          submitting={false}
          cancelHref="/"
          onSubmit={(values) => (payload = values)}
        />
      </MemoryRouter>,
    );
    await user.type(getByLabelText(/Name/), 'Pommes');
    await user.selectOptions(getByLabelText(/Programm/), 'AIRFRY');
    await user.selectOptions(getByLabelText(/Fach/), 'OBEN');
    await user.type(getByLabelText(/Temperatur/), '200');
    await user.type(getByLabelText(/Dauer/), '18');
    await user.click(getByRole('button', { name: /Anlegen/ }));
    expect(payload).not.toBeNull();
    expect(payload!.name).toBe('Pommes');
  });

  it('exposes server-side field errors via setError', async () => {
    const { findByText } = render(
      <MemoryRouter>
        <RecipeForm
          mode="edit"
          submitting={false}
          cancelHref="/"
          onSubmit={() => {}}
          serverFieldErrors={[{ path: 'name', message: 'Backend-Hinweis' }]}
        />
      </MemoryRouter>,
    );
    expect(await findByText('Backend-Hinweis')).toBeInTheDocument();
  });

  it('renders edit submit label and pre-filled values', () => {
    const { getByLabelText, getByRole } = render(
      <MemoryRouter>
        <RecipeForm
          mode="edit"
          submitting={false}
          cancelHref="/"
          onSubmit={() => {}}
          initial={{
            name: 'Pommes',
            program: 'AIRFRY',
            fach: 'OBEN',
            temperatureCelsius: 200,
            durationMinutes: 18,
            additionalNotes: 'lecker',
          }}
        />
      </MemoryRouter>,
    );
    expect((getByLabelText(/Name/) as HTMLInputElement).value).toBe('Pommes');
    expect(getByRole('button', { name: /Speichern/ })).toBeInTheDocument();
  });

  it('relays Zod boundary failures back into the form (web-frontend.md §Forms)', async () => {
    const user = userEvent.setup();
    let submitted = false;
    const { getByLabelText, getByRole, findByText } = render(
      <MemoryRouter>
        <RecipeForm
          mode="create"
          submitting={false}
          cancelHref="/"
          onSubmit={() => (submitted = true)}
        />
      </MemoryRouter>,
    );
    await user.type(getByLabelText(/Name/), 'Pommes');
    await user.selectOptions(getByLabelText(/Programm/), 'AIRFRY');
    await user.selectOptions(getByLabelText(/Fach/), 'OBEN');
    await user.type(getByLabelText(/Temperatur/), '999');
    await user.type(getByLabelText(/Dauer/), '18');
    await user.click(getByRole('button', { name: /Anlegen/ }));
    expect(await findByText(/30 und 250/)).toBeInTheDocument();
    expect(submitted).toBe(false);
  });

  it('disables submit while submitting', () => {
    const { getByRole } = render(
      <MemoryRouter>
        <RecipeForm
          mode="create"
          submitting={true}
          cancelHref="/"
          onSubmit={() => {}}
        />
      </MemoryRouter>,
    );
    const btn = getByRole('button', { name: /Speichern \u2026|Speichern/ });
    expect(btn.hasAttribute('disabled')).toBe(true);
  });
});

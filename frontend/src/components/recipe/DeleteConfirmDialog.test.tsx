import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DeleteConfirmDialog } from './DeleteConfirmDialog';

describe('DeleteConfirmDialog', () => {
  it('focuses cancel button on open (web-frontend.md §Dialoge)', async () => {
    const { getByRole } = render(
      <DeleteConfirmDialog open recipeName="Pommes" busy={false} onConfirm={() => {}} onCancel={() => {}} />,
    );
    await Promise.resolve();
    expect(getByRole('button', { name: 'Abbrechen' })).toHaveFocus();
  });

  it('emits onConfirm', async () => {
    const user = userEvent.setup();
    let confirmed = false;
    const { getByRole } = render(
      <DeleteConfirmDialog
        open
        recipeName="Pommes"
        busy={false}
        onConfirm={() => (confirmed = true)}
        onCancel={() => {}}
      />,
    );
    await user.click(getByRole('button', { name: 'L\u00f6schen' }));
    expect(confirmed).toBe(true);
  });

  it('disables actions while busy', () => {
    const { getByRole } = render(
      <DeleteConfirmDialog open recipeName="Pommes" busy onConfirm={() => {}} onCancel={() => {}} />,
    );
    expect(getByRole('button', { name: /L\u00f6schen/ }).hasAttribute('disabled')).toBe(true);
  });

  it('closes on cancel', async () => {
    const user = userEvent.setup();
    let closed = false;
    const { getByRole } = render(
      <DeleteConfirmDialog
        open
        recipeName="Pommes"
        busy={false}
        onConfirm={() => {}}
        onCancel={() => (closed = true)}
      />,
    );
    await user.click(getByRole('button', { name: 'Abbrechen' }));
    expect(closed).toBe(true);
  });

  it('renders no description when recipeName is null', () => {
    const { getByRole, queryByText } = render(
      <DeleteConfirmDialog open recipeName={null} busy={false} onConfirm={() => {}} onCancel={() => {}} />,
    );
    expect(getByRole('dialog')).toBeInTheDocument();
    expect(queryByText(/wird unwiderruflich/)).toBeNull();
  });
});

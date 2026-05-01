import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Sheet } from './Sheet';

describe('Sheet', () => {
  it('renders nothing when closed', () => {
    const { queryByRole } = render(
      <Sheet open={false} onClose={() => {}} title="Filter">
        <p>x</p>
      </Sheet>,
    );
    expect(queryByRole('dialog')).toBeNull();
  });
  it('renders dialog when open', () => {
    const { getByRole } = render(
      <Sheet open={true} onClose={() => {}} title="Filter">
        <p>x</p>
      </Sheet>,
    );
    expect(getByRole('dialog').getAttribute('aria-label')).toBe('Filter');
  });
  it('closes on Escape', async () => {
    const user = userEvent.setup();
    let closed = false;
    render(
      <Sheet open={true} onClose={() => (closed = true)} title="Filter">
        <p>x</p>
      </Sheet>,
    );
    await user.keyboard('{Escape}');
    expect(closed).toBe(true);
  });
  it('closes on backdrop click', async () => {
    const user = userEvent.setup();
    let closed = false;
    const { container } = render(
      <Sheet open={true} onClose={() => (closed = true)} title="Filter">
        <p>x</p>
      </Sheet>,
    );
    const backdrop = container.querySelector('button[aria-hidden="true"]') as HTMLButtonElement;
    await user.click(backdrop);
    expect(closed).toBe(true);
  });
});

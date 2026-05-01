import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { Dialog } from './Dialog';

function Harness({ open, onClose, focusFirstButton = false }: { readonly open: boolean; readonly onClose: () => void; readonly focusFirstButton?: boolean }) {
  const initialRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onClose={onClose} title="Titel" description="Body" initialFocusRef={focusFirstButton ? initialRef : undefined}>
      <button ref={initialRef}>OK</button>
      <button>Cancel</button>
    </Dialog>
  );
}

describe('Dialog', () => {
  it('renders nothing when closed', () => {
    const { queryByRole } = render(<Harness open={false} onClose={() => {}} />);
    expect(queryByRole('dialog')).toBeNull();
  });

  it('renders a dialog with title and description when open', () => {
    const { getByRole } = render(<Harness open={true} onClose={() => {}} />);
    const dlg = getByRole('dialog');
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(dlg.getAttribute('aria-labelledby')).toBeTruthy();
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    let closed = false;
    render(<Harness open={true} onClose={() => (closed = true)} />);
    await user.keyboard('{Escape}');
    expect(closed).toBe(true);
  });

  it('closes on backdrop click', async () => {
    const user = userEvent.setup();
    let closed = false;
    const { container } = render(<Harness open={true} onClose={() => (closed = true)} />);
    const backdrop = container.querySelector('button[aria-hidden="true"]') as HTMLButtonElement;
    await user.click(backdrop);
    expect(closed).toBe(true);
  });

  it('respects initialFocusRef', async () => {
    const { getByRole } = render(<Harness open={true} onClose={() => {}} focusFirstButton />);
    // Microtask focus.
    await Promise.resolve();
    expect(getByRole('button', { name: 'OK' })).toHaveFocus();
  });

  it('traps focus on Tab/Shift+Tab', async () => {
    const user = userEvent.setup();
    const { getByRole } = render(<Harness open={true} onClose={() => {}} />);
    await Promise.resolve();
    // Initially focuses the first focusable.
    const first = getByRole('button', { name: 'OK' });
    const last = getByRole('button', { name: 'Cancel' });
    last.focus();
    await user.tab();
    expect(first).toHaveFocus();
    first.focus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it('handles Tab when there are no focusable children', async () => {
    const user = userEvent.setup();
    render(
      <Dialog open onClose={() => {}} title="leer">
        <p>nothing focusable</p>
      </Dialog>,
    );
    // Should not throw.
    await user.tab();
  });
});

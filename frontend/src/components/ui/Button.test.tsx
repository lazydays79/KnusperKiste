import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from './Button';

// web-frontend.md §Eingabemodus & Touch: 44x44 px target.

describe('Button', () => {
  it('renders as a button by default and has type=button', () => {
    const { getByRole } = render(<Button>Speichern</Button>);
    const btn = getByRole('button', { name: 'Speichern' });
    expect(btn.getAttribute('type')).toBe('button');
  });

  it('calls onClick', async () => {
    const user = userEvent.setup();
    let count = 0;
    const { getByRole } = render(<Button onClick={() => (count += 1)}>Klick</Button>);
    await user.click(getByRole('button'));
    expect(count).toBe(1);
  });

  it('applies the touch-target classes', () => {
    const { getByRole } = render(<Button>X</Button>);
    expect(getByRole('button').className).toContain('min-h-11');
    expect(getByRole('button').className).toContain('min-w-11');
  });

  it('supports primary, secondary, ghost, danger variants', () => {
    const variants = ['primary', 'secondary', 'ghost', 'danger'] as const;
    variants.forEach((v) => {
      const { getByRole, unmount } = render(<Button variant={v}>{v}</Button>);
      expect(getByRole('button')).toBeInTheDocument();
      unmount();
    });
  });

  it('respects an explicit type=submit', () => {
    const { getByRole } = render(<Button type="submit">Go</Button>);
    expect(getByRole('button').getAttribute('type')).toBe('submit');
  });

  it('uses small size classes when size=sm', () => {
    const { getByRole } = render(<Button size="sm">x</Button>);
    expect(getByRole('button').className).toContain('min-h-9');
  });

  it('uses lg size classes when size=lg', () => {
    const { getByRole } = render(<Button size="lg">x</Button>);
    expect(getByRole('button').className).toContain('text-lead');
  });
});

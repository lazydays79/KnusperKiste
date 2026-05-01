import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Skeleton } from './Skeleton';

describe('Skeleton', () => {
  it('renders with the given className', () => {
    const { container } = render(<Skeleton className="h-6" />);
    const el = container.querySelector('div');
    expect(el?.className).toContain('h-6');
    expect(el?.getAttribute('aria-hidden')).toBe('true');
  });
});

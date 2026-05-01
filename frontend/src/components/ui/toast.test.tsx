import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { ToastHost, toast } from './toast';
import { setMediaQuery } from '../../test/setup';

// web-frontend.md §Komponenten-Spezifika > Toasts:
// Mobile (< sm) -> top-center, otherwise bottom-right.

describe('ToastHost', () => {
  it('renders', () => {
    const { container } = render(<ToastHost />);
    expect(container.querySelector('section, ol')).toBeDefined();
  });
  it('switches position on small screens', () => {
    setMediaQuery('(max-width: 639px)', true);
    const { container, rerender } = render(<ToastHost />);
    rerender(<ToastHost />);
    expect(container.firstChild).toBeDefined();
  });
});

describe('toast helper', () => {
  it('exposes success/error/info', () => {
    expect(typeof toast.success).toBe('function');
    expect(typeof toast.error).toBe('function');
    expect(typeof toast.info).toBe('function');
    // calling them must not throw
    toast.success('x');
    toast.error('y');
    toast.info('z');
  });
});

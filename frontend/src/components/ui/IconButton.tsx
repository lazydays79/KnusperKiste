import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

// Icon-only button. aria-label is required so it remains accessible.
// web-frontend.md §A11y und §Eingabemodus & Touch (44x44 target).

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly 'aria-label': string;
  readonly children: ReactNode;
  readonly variant?: 'ghost' | 'subtle' | 'primary';
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { className, variant = 'ghost', type, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={cn(
        'inline-flex items-center justify-center rounded-md transition-colors duration-fast',
        'min-h-11 min-w-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface-base',
        variant === 'ghost' && 'text-text-primary hover-hover:hover:bg-surface-sunken',
        variant === 'subtle' && 'bg-surface-sunken text-text-primary hover-hover:hover:bg-border-subtle',
        variant === 'primary' && 'bg-brand text-surface-raised hover-hover:hover:bg-brand-700',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
});

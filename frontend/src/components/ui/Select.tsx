import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  readonly invalid?: boolean;
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, invalid, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        'block w-full rounded-sm border bg-surface-raised px-3 py-2 text-body text-text-primary',
        'focus:outline-none focus:ring-2 focus:ring-brand',
        invalid ? 'border-status-danger focus:ring-status-danger' : 'border-border-subtle focus:border-border-strong',
        'min-h-11 transition-colors duration-fast',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
});

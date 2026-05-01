import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  readonly invalid?: boolean;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, invalid, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        'block w-full rounded-sm border bg-surface-raised px-3 py-2 text-body text-text-primary',
        'placeholder:text-text-muted',
        'focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-0',
        invalid ? 'border-status-danger focus:ring-status-danger' : 'border-border-subtle focus:border-border-strong',
        'min-h-11 transition-colors duration-fast',
        className,
      )}
      {...props}
    />
  );
});

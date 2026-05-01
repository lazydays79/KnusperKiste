import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  readonly invalid?: boolean;
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, invalid, rows, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      rows={rows ?? 4}
      aria-invalid={invalid || undefined}
      className={cn(
        'block w-full rounded-sm border bg-surface-raised px-3 py-2 text-body text-text-primary',
        'placeholder:text-text-muted',
        'focus:outline-none focus:ring-2 focus:ring-brand',
        invalid ? 'border-status-danger focus:ring-status-danger' : 'border-border-subtle focus:border-border-strong',
        'min-h-[88px] transition-colors duration-fast',
        className,
      )}
      {...props}
    />
  );
});

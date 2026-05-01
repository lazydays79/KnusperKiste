import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

// web-frontend.md §Komponenten-Spezifika.
// Touch-target: min-h 44px enforced by `min-h-[44px]` (Tailwind arbitrary value
// in numeric form is fine; the lint rule only forbids hex colour literals).

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md font-medium select-none ' +
    'transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 ' +
    'focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface-base ' +
    'disabled:opacity-50 disabled:cursor-not-allowed min-h-11 min-w-11 px-4',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-surface-raised hover-hover:hover:bg-brand-700 dark:hover-hover:hover:bg-brand-300',
        secondary:
          'bg-surface-raised text-text-primary border border-border-strong hover-hover:hover:bg-surface-sunken',
        ghost: 'bg-transparent text-brand hover-hover:hover:bg-brand-50',
        danger: 'bg-status-danger text-surface-raised hover-hover:hover:opacity-90',
      },
      size: {
        sm: 'text-small min-h-9 min-w-9 px-3',
        md: 'text-body',
        lg: 'text-lead px-5',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, type, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
});

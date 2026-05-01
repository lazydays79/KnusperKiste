import type { LabelHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface FieldLabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  readonly children: ReactNode;
}

export function FieldLabel({ className, children, ...props }: FieldLabelProps) {
  return (
    <label className={cn('block text-small font-medium text-text-secondary mb-1', className)} {...props}>
      {children}
    </label>
  );
}

export function FieldHint({ children }: { readonly children: ReactNode }) {
  return <p className="mt-1 text-caption text-text-muted">{children}</p>;
}

export function FieldError({ children, id }: { readonly children: ReactNode; readonly id?: string }) {
  return (
    <p id={id} role="alert" className="mt-1 text-caption text-status-danger">
      {children}
    </p>
  );
}

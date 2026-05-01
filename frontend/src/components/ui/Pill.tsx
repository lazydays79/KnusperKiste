import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface PillProps extends HTMLAttributes<HTMLSpanElement> {
  readonly children: ReactNode;
  readonly tone?: 'neutral' | 'program';
  // Tailwind classes for bg/fg are passed in by the caller (program badges
  // resolve them via PROGRAM_BADGE_TOKENS); this keeps the component small.
  readonly bgClassName?: string;
  readonly fgClassName?: string;
}

export function Pill({ className, tone = 'neutral', bgClassName, fgClassName, children, ...rest }: PillProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-caption font-medium',
        tone === 'neutral' && 'bg-surface-sunken text-text-secondary',
        tone === 'program' && [bgClassName, fgClassName],
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}

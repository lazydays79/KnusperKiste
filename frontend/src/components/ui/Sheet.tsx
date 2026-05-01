import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

// Bottom-sheet variant of Dialog used for the mobile filter drawer.
// web-frontend.md §Layout-Verhalten je Breakpoint > Filter & Sortierung.

export interface SheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly children: ReactNode;
  readonly testId?: string;
}

export function Sheet({ open, onClose, title, children, testId }: SheetProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" data-testid={testId}>
      <button
        type="button"
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0 bg-[rgba(60,40,20,0.5)]"
        onClick={onClose}
      />
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative w-full max-h-[85vh] overflow-y-auto bg-surface-raised text-text-primary shadow-lg',
          'rounded-t-lg p-6',
          'pb-[max(1.5rem,env(safe-area-inset-bottom))]',
        )}
      >
        <h2 className="text-h3 font-semibold mb-4">{title}</h2>
        {children}
      </div>
    </div>
  );
}

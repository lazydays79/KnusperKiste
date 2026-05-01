import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

// Modal dialog with backdrop. On viewports < sm it renders as a bottom-sheet
// with rounded top corners. Otherwise centred modal.
// web-frontend.md §Dialoge / Bottom-Sheets.

export interface DialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly description?: string;
  readonly initialFocusRef?: React.RefObject<HTMLElement>;
  readonly children: ReactNode;
  readonly labelledById?: string;
  readonly testId?: string;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  initialFocusRef,
  children,
  labelledById,
  testId,
}: DialogProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const previouslyFocusedRef = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    previouslyFocusedRef.current = document.activeElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
      if (e.key === 'Tab') {
        // Simple focus trap.
        const root = containerRef.current;
        if (!root) return;
        const focusables = root.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    // Focus the initial element on open.
    queueMicrotask(() => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus();
      } else {
        const root = containerRef.current;
        const first = root?.querySelector<HTMLElement>('button, [href], input, select, textarea');
        first?.focus();
      }
    });
    return () => {
      document.removeEventListener('keydown', onKey);
      const prev = previouslyFocusedRef.current;
      if (prev instanceof HTMLElement) prev.focus();
    };
  }, [open, onClose, initialFocusRef]);

  if (!open) return null;

  const labelId = labelledById ?? 'dialog-title';
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="presentation"
      data-testid={testId}
    >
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
        aria-labelledby={labelId}
        aria-describedby={description ? 'dialog-description' : undefined}
        className={cn(
          'relative bg-surface-raised text-text-primary shadow-lg',
          'w-full sm:w-[min(92vw,520px)]',
          'rounded-t-lg sm:rounded-lg',
          'p-6 pt-5',
          'pb-[max(1.5rem,env(safe-area-inset-bottom))]',
          'mx-0 sm:mx-4',
        )}
      >
        <h2 id={labelId} className="text-h3 font-semibold mb-2">
          {title}
        </h2>
        {description ? (
          <p id="dialog-description" className="text-body text-text-secondary mb-4">
            {description}
          </p>
        ) : null}
        {children}
      </div>
    </div>
  );
}

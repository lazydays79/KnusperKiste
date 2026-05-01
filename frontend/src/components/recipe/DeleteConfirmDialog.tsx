import { useRef } from 'react';
import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';
import { strings } from '../../strings/de';

export interface DeleteConfirmDialogProps {
  readonly open: boolean;
  readonly recipeName: string | null;
  readonly busy: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function DeleteConfirmDialog({
  open,
  recipeName,
  busy,
  onConfirm,
  onCancel,
}: DeleteConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={strings.deleteDialog.title}
      description={recipeName ? strings.deleteDialog.body(recipeName) : undefined}
      initialFocusRef={cancelRef}
      testId="delete-dialog"
    >
      <div className="mt-section flex justify-end gap-3">
        <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={busy}>
          {strings.deleteDialog.cancel}
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy} aria-busy={busy}>
          {busy ? strings.common.deleting : strings.deleteDialog.confirm}
        </Button>
      </div>
    </Dialog>
  );
}

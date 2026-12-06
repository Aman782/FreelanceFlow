import { useEffect, useState } from 'react';
import Button from './Button.jsx';
import { ErrorAlert } from './Feedback.jsx';
import Modal from './Modal.jsx';

/**
 * "Are you sure?" dialog for destructive actions. `onConfirm` may be async; if
 * it throws (e.g. 409 "client still has projects"), the message is shown
 * inside the dialog instead of closing it.
 */
export default function ConfirmDialog({ open, title, message, confirmLabel = 'Delete', onConfirm, onCancel }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setBusy(false);
      setError('');
    }
  }, [open]);

  async function handleConfirm() {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={busy ? () => {} : onCancel} title={title} size="sm">
      <p className="text-sm text-slate-600">{message}</p>
      {error && <ErrorAlert className="mt-4" message={error} />}
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant="danger" onClick={handleConfirm} loading={busy}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

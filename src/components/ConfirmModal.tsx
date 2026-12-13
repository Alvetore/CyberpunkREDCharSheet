import { X } from 'lucide-react';
import { Modal } from './Modal';

type Props = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmModal({ title, message, confirmLabel, cancelLabel, danger = false, onConfirm, onClose }: Props) {
  return (
    <Modal label={title} onClose={onClose}>
      <section className="ui-dialog">
        <div className="ui-heading">
          <h2>{title}</h2>
          <button type="button" className="ui-btn icon-btn" aria-label={cancelLabel} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p className="text-sm text-[var(--ui-muted)] whitespace-pre-line">{message}</p>
        <div className="ui-actions justify-end">
          <button type="button" className="ui-btn" onClick={onClose}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={danger ? 'ui-btn danger' : 'ui-btn primary'}
            onClick={() => {
              onClose();
              onConfirm();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </Modal>
  );
}

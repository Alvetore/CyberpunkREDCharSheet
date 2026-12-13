import { useLayoutEffect, useRef, type ReactNode } from 'react';

type Props = { label: string; onClose: () => void; children: ReactNode };

// Native modal dialogs isolate background controls and restore the trigger on close.
export function Modal({ label, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} className="app-modal no-print" aria-label={label}
    onCancel={event => {
      // React propagates cancel through the component tree, including parent dialogs.
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }}>
    {children}
  </dialog>;
}

import { useLayoutEffect, useRef, type ReactNode } from 'react';

type Props = { label: string; onClose: () => void; children: ReactNode };

// Native modal dialogs isolate background controls and restore the trigger on close.
export function Modal({ label, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdropPress = useRef(false);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} className="app-modal no-print" aria-label={label}
    onMouseDown={event => {
      backdropPress.current = event.target === ref.current;
    }}
    onClick={event => {
      if (backdropPress.current && event.target === ref.current) onClose();
      backdropPress.current = false;
    }}
    onCancel={event => {
      // React propagates cancel through the component tree, including parent dialogs.
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }}>
    {children}
  </dialog>;
}

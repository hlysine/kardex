import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../utils/uiUtils';

interface ModalProps {
  onClose: () => void;
  className?: string;
  /** Show as a bottom sheet on small screens */
  sheet?: boolean;
  children: ReactNode;
}

/** A modal dialog that is shown as long as it is mounted */
export default function Modal({
  onClose,
  className,
  sheet,
  children,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    // No close() on cleanup: removing the element exits the top layer anyway,
    // and close() would fire an async 'close' event that calls onClose,
    // unmounting the dialog right after StrictMode's effect re-run.
  }, []);
  return (
    <dialog
      ref={ref}
      className={cn('modal', sheet && 'modal-bottom sm:modal-middle')}
      onClose={onClose}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className={cn('modal-box', className)}>{children}</div>
      <form method="dialog" className="modal-backdrop">
        <button type="button" onClick={onClose}>
          close
        </button>
      </form>
    </dialog>
  );
}

import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../utils/uiUtils';

interface ModalProps {
  onClose: () => void;
  className?: string;
  /** Show as a bottom sheet on small screens */
  sheet?: boolean;
  children: ReactNode;
}

/** Open while mounted */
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
    // No close() on cleanup: its async 'close' event would call onClose and
    // unmount the dialog after StrictMode's effect re-run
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

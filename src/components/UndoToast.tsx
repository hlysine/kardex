import { useAtomValue } from 'jotai';
import { dismissToast, toastAtom } from '../state/ui';

export default function UndoToast() {
  const toast = useAtomValue(toastAtom);
  if (!toast) return null;
  return (
    <div
      key={toast.key}
      className="absolute bottom-3 left-3 right-20 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-96 z-20"
      role="status"
    >
      <div className="alert shadow-lg py-2 pl-4 pr-2 flex justify-between gap-2 bg-neutral text-neutral-content border-0">
        <span className="text-sm truncate">{toast.message}</span>
        {toast.onUndo && (
          <button
            type="button"
            className="btn btn-sm btn-ghost text-primary-content uppercase"
            onClick={() => {
              toast.onUndo?.();
              dismissToast();
            }}
          >
            Undo
          </button>
        )}
      </div>
    </div>
  );
}

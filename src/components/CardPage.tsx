import type { ReactNode } from 'react';
import { FaPlus } from 'react-icons/fa';
import { useCardsLoaded } from '../data/cards';

/** Scrollable page container for a list of cards */
export function CardPage({ children }: { children: ReactNode }) {
  const loaded = useCardsLoaded();
  return (
    <div className="flex-1 overflow-y-auto bg-base-200">
      <div className="w-full max-w-250 mx-auto p-2 pb-24 flex flex-col gap-2">
        {loaded ? (
          children
        ) : (
          <span className="loading loading-spinner loading-lg self-center my-16" />
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-16 text-base-content/40 text-center">
      <span className="text-4xl">{icon}</span>
      <span className="font-semibold">{title}</span>
      {hint && <span className="text-sm max-w-72">{hint}</span>}
    </div>
  );
}

export function AddCardButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="btn btn-primary btn-circle btn-lg shadow-lg absolute bottom-4 right-4 z-10"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <FaPlus />
    </button>
  );
}

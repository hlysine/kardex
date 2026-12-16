import { useRef, type ReactNode, type RefObject } from 'react';
import { FaPlus } from 'react-icons/fa';
import { useCardsLoaded } from '../data/cards';

/** Downward movement at the top of the list before a pull starts */
const PULL_SLOP = 10;

/** Elements that handle their own touches (e.g. the bed map) */
const OWN_GESTURES = '[data-bedmap]';

export interface PullHandlers {
  start: (y: number, t: number) => void;
  move: (y: number, t: number) => void;
  end: () => void;
}

/** Scrollable page container for a list of cards */
export function CardPage({
  children,
  scrollRef,
  safeTop = false,
  onInteract,
  pull,
  onScroll,
}: {
  children: ReactNode;
  scrollRef?: RefObject<HTMLDivElement | null>;
  /** Keep content clear of the status bar (when there is no header) */
  safeTop?: boolean;
  /** User touched or focused something in the list */
  onInteract?: () => void;
  /** Pulling down while scrolled to the top is forwarded here */
  pull?: PullHandlers;
  onScroll?: () => void;
}) {
  const loaded = useCardsLoaded();
  const touch = useRef<{ y: number; active: boolean } | null>(null);
  const ownGesture = (e: { target: EventTarget }) =>
    !!(e.target as HTMLElement).closest?.(OWN_GESTURES);

  const list = (
    <div
      ref={scrollRef}
      className="flex-1 overflow-y-auto bg-base-200"
      onPointerDownCapture={e => {
        if (!ownGesture(e)) onInteract?.();
      }}
      onFocusCapture={e => {
        if (!ownGesture(e)) onInteract?.();
      }}
      onScroll={onScroll}
      onTouchStart={e => {
        touch.current =
          pull && !ownGesture(e) && e.currentTarget.scrollTop <= 0
            ? { y: e.touches[0].clientY, active: false }
            : null;
      }}
      onTouchMove={e => {
        const t = touch.current;
        if (!t || !pull) return;
        const y = e.touches[0].clientY;
        if (!t.active) {
          if (y - t.y < PULL_SLOP) {
            // Scrolling the other way: not a pull
            if (y < t.y) touch.current = null;
            return;
          }
          t.active = true;
          pull.start(y, e.timeStamp);
        }
        pull.move(y, e.timeStamp);
      }}
      onTouchEnd={() => {
        if (touch.current?.active) pull?.end();
        touch.current = null;
      }}
      onTouchCancel={() => {
        if (touch.current?.active) pull?.end();
        touch.current = null;
      }}
    >
      <div className="w-full max-w-250 mx-auto p-2 pb-24 flex flex-col gap-2">
        {loaded ? (
          children
        ) : (
          <span className="loading loading-spinner loading-lg self-center my-16" />
        )}
      </div>
    </div>
  );

  if (!safeTop) return list;
  // The inset sits outside the scroller so sticky content stops below it
  return (
    <>
      <div className="h-[env(safe-area-inset-top)] bg-base-200 shrink-0" />
      {list}
    </>
  );
}

/**
 * Large title at the top of a list. It scrolls away with the cards, and while
 * at the top it pushes the first card down to within thumb reach.
 */
export function PageTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <header className="h-[30svh] min-h-24 flex flex-col justify-end px-2 pb-1">
      <h1 className="text-3xl font-bold">{title}</h1>
      {subtitle && (
        <p className="text-sm text-base-content/60 tabular-nums">{subtitle}</p>
      )}
    </header>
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

import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { FaPlus } from 'react-icons/fa';
import { cardIcuDays, toDateString, type PatientCard } from '../data/cards';
import { useMinute } from '../data/ui';
import { cn } from '../utils/uiUtils';
import BedEquation from './BedEquation';

// ── Model ─────────────────────────────────────────────────────────────────────

export type BedState = 'empty' | 'occupied' | 'planned' | 'clash';

export interface BedSlot {
  bed: number;
  /** In-house cards in this bed, in list order */
  cards: PatientCard[];
  state: BedState;
}

/**
 * One slot per bed from 1 to the physical bed count, extended to cover any
 * occupied bed numbers outside that range.
 */
export function buildBedSlots(
  cards: PatientCard[],
  capacity: number | null
): BedSlot[] {
  const byBed = new Map<number, PatientCard[]>();
  for (const c of cards) {
    if (c.bed === null) continue;
    byBed.set(c.bed, [...(byBed.get(c.bed) ?? []), c]);
  }
  const beds = [...byBed.keys()];
  const first = Math.min(1, ...beds);
  const last = Math.max(capacity ?? 0, ...beds, 0);
  const slots: BedSlot[] = [];
  for (let bed = first; bed <= last; bed++) {
    const here = byBed.get(bed) ?? [];
    slots.push({
      bed,
      cards: here,
      state:
        here.length === 0
          ? 'empty'
          : here.length > 1
            ? 'clash'
            : here[0].plannedDischarge
              ? 'planned'
              : 'occupied',
    });
  }
  return slots;
}

const DOT: Record<BedState, string> = {
  empty: 'bg-base-content/15',
  occupied: 'bg-primary',
  planned: 'bg-warning',
  clash: 'bg-error',
};
const UNASSIGNED_DOT = 'ring-2 ring-inset ring-warning';

const CELL: Record<BedState, string> = {
  empty:
    'border border-dashed border-base-content/25 text-base-content/40 bg-transparent',
  occupied: 'bg-primary text-primary-content',
  planned: 'bg-warning text-warning-content',
  clash: 'bg-error text-error-content',
};

const LEGEND: { label: string; className: string }[] = [
  { label: 'Occupied', className: DOT.occupied },
  { label: 'Planned D/C', className: DOT.planned },
  { label: 'Clash', className: DOT.clash },
  { label: 'Unassigned', className: UNASSIGNED_DOT },
  { label: 'Free', className: DOT.empty },
];

/** A scrub target: a bed slot, or the unassigned group */
export type BedTarget = { bed: number } | { unassigned: true };

// ── Expanded grid ─────────────────────────────────────────────────────────────

/**
 * Activates on pointer release instead of waiting for 'click', which some
 * mobile browsers swallow right after a gesture (e.g. the pull that opened
 * the map). 'click' still handles keyboard activation.
 */
function tapProps(onTap: () => void) {
  // State lives on the element so it survives re-renders mid-tap
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const el = e.currentTarget;
      el.dataset.tap = `${e.pointerId},${e.clientX},${e.clientY}`;
      delete el.dataset.tapped;
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      const el = e.currentTarget;
      const [id, x, y] = (el.dataset.tap ?? '').split(',').map(Number);
      delete el.dataset.tap;
      if (id !== e.pointerId) return;
      if (Math.hypot(e.clientX - x, e.clientY - y) > 10) return;
      el.dataset.tapped = '1';
      onTap();
    },
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      const el = e.currentTarget;
      if (el.dataset.tapped) delete el.dataset.tapped;
      else onTap();
    },
  };
}
function openTasks(card: PatientCard) {
  return card.tasks.filter(t => t.completedAt === null).length;
}

function BedCell({
  slot,
  today,
  onSelect,
}: {
  slot: BedSlot;
  today: string;
  onSelect: () => void;
}) {
  const card = slot.cards[0] as PatientCard | undefined;
  const days = card ? cardIcuDays(card, today) : null;
  const tasks = slot.cards.reduce((n, c) => n + openTasks(c), 0);
  return (
    <button
      type="button"
      className={cn(
        'relative h-12 rounded-field flex flex-col items-center justify-center leading-none active:scale-95 transition-transform',
        CELL[slot.state]
      )}
      {...tapProps(onSelect)}
      aria-label={
        slot.state === 'empty'
          ? `Bed ${slot.bed}, free. Add patient`
          : `Bed ${slot.bed}`
      }
    >
      <span className="text-lg font-extrabold tabular-nums">{slot.bed}</span>
      <span className="text-[10px] font-semibold opacity-80 h-3 flex items-center">
        {slot.state === 'empty' ? (
          <FaPlus className="size-2" />
        ) : slot.state === 'clash' ? (
          `×${slot.cards.length}`
        ) : days !== null ? (
          `D${days}`
        ) : null}
      </span>
      {tasks > 0 && (
        <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-base-100 text-base-content text-[10px] font-bold flex items-center justify-center shadow-sm tabular-nums">
          {tasks}
        </span>
      )}
    </button>
  );
}

/**
 * Grid of all beds plus patients without a bed. Tapping an occupied bed
 * calls onJump; tapping a free bed calls onAdd.
 */
export function BedGrid({
  slots,
  unassigned,
  capacity,
  onJump,
  onAdd,
}: {
  slots: BedSlot[];
  unassigned: PatientCard[];
  capacity: number | null;
  onJump: (card: PatientCard) => void;
  onAdd: (bed: number) => void;
}) {
  // Re-renders every minute so day counts roll over at midnight
  const today = toDateString(new Date(useMinute()));
  const cols = Math.min(8, Math.max(5, Math.ceil(slots.length / 4)));

  return (
    <div className="flex flex-col gap-2.5">
      {slots.length > 0 && (
        <div
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {slots.map(slot => (
            <BedCell
              key={slot.bed}
              slot={slot}
              today={today}
              onSelect={() => {
                if (slot.cards.length === 0) onAdd(slot.bed);
                // For a clash, go to the card that needs relocating
                else onJump(slot.cards[slot.cards.length - 1]);
              }}
            />
          ))}
        </div>
      )}
      {unassigned.length > 0 && (
        <div
          className="grid gap-1.5 items-center"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {unassigned.map(card => (
            <button
              key={card.id}
              type="button"
              className="h-12 rounded-field border-2 border-warning text-warning flex flex-col items-center justify-center leading-none active:scale-95 transition-transform"
              {...tapProps(() => onJump(card))}
              aria-label="Patient without bed"
            >
              <span className="text-lg font-extrabold">?</span>
              <span className="text-[10px] font-semibold opacity-80 h-3">
                D{cardIcuDays(card, today) ?? '?'}
              </span>
            </button>
          ))}
        </div>
      )}
      {capacity === null && (
        <p className="text-xs text-base-content/60">
          Set the number of physical beds in Settings to show free beds.
        </p>
      )}
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-base-content/60">
        {LEGEND.map(l => (
          <span key={l.label} className="flex items-center gap-1">
            <span className={cn('size-2 rounded-full', l.className)} />
            {l.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Strip with pull-down panel ────────────────────────────────────────────────

/** Imperative API so the card list can drive the pull-down too */
export interface BedMapControl {
  /** y and t (event timeStamp) of the pointer */
  pullStart: (y: number, t: number) => void;
  pullMove: (y: number, t: number) => void;
  pullEnd: () => void;
  close: () => void;
}

/** Movement before a press becomes a scrub or a pull */
const SLOP = 8;
/** px per ms; a faster release settles in the direction of the flick */
const FLING = 0.4;
const EASE = 'height 220ms cubic-bezier(0.2, 0.8, 0.2, 1)';

function Pill() {
  return <span className="w-10 h-1.5 rounded-full bg-base-content/25" />;
}

export default function BedMap({
  slots,
  unassigned,
  capacity,
  visibleBeds,
  stuck,
  controlRef,
  onScrub,
  onJump,
  onAdd,
}: {
  slots: BedSlot[];
  unassigned: PatientCard[];
  capacity: number | null;
  /** Beds whose cards are currently on screen */
  visibleBeds: Set<number>;
  /** The strip is stuck to the top of the list */
  stuck: boolean;
  controlRef: React.RefObject<BedMapControl | null>;
  /** Scroll the list to where this target sits */
  onScrub: (target: BedTarget) => void;
  onJump: (card: PatientCard) => void;
  onAdd: (bed: number) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [bubble, setBubble] = useState<{ x: number; label: string } | null>(
    null
  );

  // ── Panel height, set directly on the DOM so dragging doesn't re-render
  const pull = useRef<{
    y0: number;
    h0: number;
    lastY: number;
    lastT: number;
    v: number;
  } | null>(null);

  const fullHeight = () => innerRef.current?.offsetHeight ?? 0;
  const currentHeight = () => wrapRef.current?.offsetHeight ?? 0;

  const setHeight = (h: number | 'auto', animate: boolean) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    wrap.style.transition = animate ? EASE : 'none';
    wrap.style.height = h === 'auto' ? 'auto' : `${h}px`;
    if (rootRef.current) {
      rootRef.current.dataset.expanded = h === 'auto' || h > 0 ? '1' : '0';
    }
  };

  const settle = (toOpen: boolean) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    // Animating from 'auto' needs a concrete starting height
    if (wrap.style.height === 'auto') {
      setHeight(currentHeight(), false);
      void wrap.offsetHeight;
    }
    setHeight(toOpen ? fullHeight() : 0, true);
    setOpen(toOpen);
  };

  const pullStart = (y: number, t: number) => {
    const h0 = currentHeight();
    setHeight(h0, false);
    pull.current = { y0: y, h0, lastY: y, lastT: t, v: 0 };
    setBubble(null);
  };

  const pullMove = (y: number, t: number) => {
    const p = pull.current;
    if (!p) return;
    if (t > p.lastT) p.v = (y - p.lastY) / (t - p.lastT);
    p.lastY = y;
    p.lastT = t;
    const full = fullHeight();
    setHeight(Math.min(full, Math.max(0, p.h0 + y - p.y0)), false);
  };

  const pullEnd = () => {
    const p = pull.current;
    pull.current = null;
    if (!p) return;
    const full = fullHeight();
    // Opening needs a third of the way; closing needs two thirds back
    let toOpen = currentHeight() > (p.h0 > 0 ? full * (2 / 3) : full / 3);
    if (Math.abs(p.v) > FLING) toOpen = p.v > 0;
    settle(toOpen);
  };

  const close = () => {
    if (pull.current) return;
    if (currentHeight() > 0) settle(false);
  };

  useImperativeHandle(controlRef, () => ({
    pullStart,
    pullMove,
    pullEnd,
    close,
  }));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') settle(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ── Scrubbing along the dots
  const scrubAt = (clientX: number) => {
    const row = rowRef.current?.getBoundingClientRect();
    const grid = gridRef.current?.getBoundingClientRect();
    if (!row) return;
    let target: BedTarget;
    let label: string;
    let x: number;
    if (!grid || slots.length === 0 || clientX < grid.left) {
      if (unassigned.length === 0 && slots.length === 0) return;
      if (unassigned.length > 0 || !grid) {
        target = { unassigned: true };
        label = 'No bed';
        x = clientX;
      } else {
        target = { bed: slots[0].bed };
        label = `Bed ${slots[0].bed}`;
        x = grid.left + grid.width / slots.length / 2;
      }
    } else {
      const cell = grid.width / slots.length;
      const i = Math.min(
        slots.length - 1,
        Math.max(0, Math.floor((clientX - grid.left) / cell))
      );
      target = { bed: slots[i].bed };
      label = `Bed ${slots[i].bed}`;
      x = grid.left + cell * (i + 0.5);
    }
    setBubble({ x: x - row.left, label });
    onScrub(target);
  };

  // ── One press handler for the dots and both pills.
  // Vertical drag = pull the panel; horizontal drag on dots = scrub; tap =
  // jump (dots) or toggle (pill).
  const press = useRef<{
    id: number;
    x: number;
    y: number;
    mode: 'pending' | 'pull' | 'scrub';
    scrub: boolean;
  } | null>(null);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const pressHandlers = (scrub: boolean) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      press.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        mode: 'pending',
        scrub,
      };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const p = press.current;
      if (!p || p.id !== e.pointerId) return;
      if (p.mode === 'pending') {
        const dx = e.clientX - p.x;
        const dy = e.clientY - p.y;
        if (Math.abs(dy) > SLOP && Math.abs(dy) > Math.abs(dx)) {
          p.mode = 'pull';
          pullStart(p.y, e.timeStamp);
        } else if (p.scrub && Math.abs(dx) > SLOP) {
          p.mode = 'scrub';
          clearTimeout(bubbleTimer.current);
          if (open) settle(false);
        } else return;
      }
      if (p.mode === 'pull') pullMove(e.clientY, e.timeStamp);
      else scrubAt(e.clientX);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const p = press.current;
      press.current = null;
      if (!p || p.id !== e.pointerId) return;
      if (p.mode === 'pull') pullEnd();
      else if (p.mode === 'scrub') setBubble(null);
      else if (p.scrub) {
        // Tap on the dots: jump there, flashing the bed label briefly
        if (open) settle(false);
        scrubAt(e.clientX);
        clearTimeout(bubbleTimer.current);
        bubbleTimer.current = setTimeout(() => setBubble(null), 600);
      } else settle(!open);
    },
    onPointerCancel: () => {
      if (press.current?.mode === 'pull') pullEnd();
      press.current = null;
      setBubble(null);
    },
  });

  const pillProps = {
    ...pressHandlers(false),
    className:
      'w-full h-4 flex items-start justify-center touch-none cursor-grab',
    role: 'button',
    'aria-label': open ? 'Collapse bed map' : 'Expand bed map',
    'aria-expanded': open,
  } as const;

  return (
    <div
      ref={rootRef}
      data-bedmap
      data-expanded="0"
      className={cn(
        'group sticky top-0 z-30 -mx-2 select-none transition-[background-color,box-shadow]',
        // Blends into the page under the title; solid once stuck or opened
        stuck
          ? 'bg-base-300 shadow-md'
          : 'bg-transparent data-[expanded=1]:bg-base-300'
      )}
    >
      <div className="w-full max-w-250 mx-auto">
        <div
          ref={rowRef}
          className="relative flex items-center gap-2 px-3 h-9 touch-none cursor-pointer"
          {...pressHandlers(true)}
          role="slider"
          aria-label="Jump to bed"
          aria-valuemin={slots[0]?.bed ?? 0}
          aria-valuemax={slots[slots.length - 1]?.bed ?? 0}
          aria-valuenow={[...visibleBeds][0] ?? slots[0]?.bed ?? 0}
        >
          {unassigned.length > 0 && (
            <div className="flex gap-0.5 shrink-0">
              {unassigned.slice(0, 3).map(c => (
                <span
                  key={c.id}
                  className={cn('size-2 rounded-full', UNASSIGNED_DOT)}
                />
              ))}
            </div>
          )}
          {slots.length > 0 && (
            <div
              ref={gridRef}
              className="flex-1 grid h-full"
              style={{
                gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))`,
              }}
            >
              {slots.map(slot => (
                <div
                  key={slot.bed}
                  className="relative flex items-center justify-center"
                >
                  <span
                    className={cn(
                      'w-[70%] max-w-2.5 aspect-square rounded-full',
                      DOT[slot.state]
                    )}
                  />
                  {visibleBeds.has(slot.bed) && (
                    <span className="absolute bottom-1 inset-x-0 h-0.5 bg-base-content/40" />
                  )}
                </div>
              ))}
            </div>
          )}
          {bubble && (
            <span
              className="absolute top-full mt-3 -translate-x-1/2 z-40 px-3 py-1.5 rounded-field bg-neutral text-neutral-content text-lg font-extrabold shadow-lg whitespace-nowrap pointer-events-none tabular-nums"
              style={{ left: Math.max(44, bubble.x) }}
            >
              {bubble.label}
            </span>
          )}
        </div>
        {/* Pull indicator; hidden while the panel (with its own) is out */}
        <div
          {...pillProps}
          className={cn(
            pillProps.className,
            'group-data-[expanded=1]:invisible'
          )}
        >
          <Pill />
        </div>
      </div>

      {/* Panel slides out between the dots and the pill */}
      <div className="absolute inset-x-0 top-9 pointer-events-none group-data-[expanded=1]:pointer-events-auto">
        <div
          ref={wrapRef}
          className="overflow-hidden bg-base-300"
          style={{ height: 0 }}
          onTransitionEnd={e => {
            // Once fully open, follow content size changes
            if (e.target === e.currentTarget && open) setHeight('auto', false);
          }}
        >
          <div
            ref={innerRef}
            className="max-h-[70svh] overflow-y-auto overscroll-contain"
          >
            <div className="w-full max-w-250 mx-auto px-3 pt-1 pb-2 flex flex-col gap-3">
              <BedEquation compact />
              <BedGrid
                slots={slots}
                unassigned={unassigned}
                capacity={capacity}
                onJump={card => {
                  settle(false);
                  onJump(card);
                }}
                onAdd={bed => {
                  settle(false);
                  onAdd(bed);
                }}
              />
            </div>
          </div>
        </div>
        <div className="invisible group-data-[expanded=1]:visible bg-base-300 rounded-b-box shadow-md">
          <div {...pillProps}>
            <Pill />
          </div>
        </div>
      </div>
    </div>
  );
}

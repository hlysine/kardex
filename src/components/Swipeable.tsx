import { useRef, useState, type ReactNode } from 'react';
import { cn } from '../utils/uiUtils';

export interface SwipeAction {
  label: string;
  icon: ReactNode;
  /** Background classes for the revealed action */
  className: string;
  onSwipe: () => void;
}

interface SwipeableProps {
  /** Action when swiping towards the left */
  left?: SwipeAction;
  /** Action when swiping towards the right */
  right?: SwipeAction;
  className?: string;
  children: ReactNode;
}

/** Editable elements where a drag should not start a swipe while focused */
const NO_SWIPE_SELECTOR =
  'textarea, select, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="button"])';

const START_DISTANCE = 10;
const TRIGGER_RATIO = 0.35;
const FLING_VELOCITY = 0.6; // px per ms

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastT: number;
  velocity: number;
  mode: 'pending' | 'swipe';
}

export default function Swipeable({
  left,
  right,
  className,
  children,
}: SwipeableProps) {
  const ref = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const [dx, setDx] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [swiping, setSwiping] = useState(false);

  const constrain = (d: number) => {
    // Resist movement in directions without an action
    if ((d > 0 && !right) || (d < 0 && !left)) return d * 0.15;
    return d;
  };

  const snapBack = () => {
    setAnimating(true);
    setDx(0);
  };

  const end = (pointerId: number) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.pointerId !== pointerId || g.mode !== 'swipe') return;
    setSwiping(false);
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false), 0);

    const width = ref.current?.offsetWidth ?? 300;
    const action = dx > 0 ? right : dx < 0 ? left : undefined;
    const flung =
      Math.abs(g.velocity) > FLING_VELOCITY &&
      Math.sign(g.velocity) === Math.sign(dx) &&
      Math.abs(dx) > width * 0.1;
    if (action && (Math.abs(dx) > width * TRIGGER_RATIO || flung)) {
      setAnimating(true);
      setDx(Math.sign(dx) * width * 1.05);
      setTimeout(() => {
        action.onSwipe();
        // If the card stays mounted (e.g. undone quickly), reset its position
        setAnimating(false);
        setDx(0);
      }, 160);
    } else {
      snapBack();
    }
  };

  const action = dx > 0 ? right : dx < 0 ? left : undefined;
  const width = ref.current?.offsetWidth ?? 300;
  const armed = action && Math.abs(dx) > width * TRIGGER_RATIO;

  return (
    <div
      ref={ref}
      className={cn(
        'relative overflow-hidden rounded-box touch-pan-y',
        swiping && 'select-none',
        className
      )}
      onPointerDown={e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const target = e.target as HTMLElement;
        if (target.closest('[data-no-swipe]')) return;
        // Don't hijack drags inside a field being edited (text selection,
        // cursor movement); unfocused fields can still be swiped across.
        const field = target.closest(NO_SWIPE_SELECTOR);
        if (field && field === document.activeElement) return;
        gesture.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastT: e.timeStamp,
          velocity: 0,
          mode: 'pending',
        };
      }}
      onPointerMove={e => {
        const g = gesture.current;
        if (!g || g.pointerId !== e.pointerId) return;
        const mx = e.clientX - g.startX;
        const my = e.clientY - g.startY;
        if (g.mode === 'pending') {
          if (Math.abs(mx) < START_DISTANCE && Math.abs(my) < START_DISTANCE)
            return;
          if (Math.abs(mx) <= Math.abs(my) * 1.2) {
            gesture.current = null;
            return;
          }
          g.mode = 'swipe';
          g.startX = e.clientX;
          ref.current?.setPointerCapture(e.pointerId);
          window.getSelection()?.removeAllRanges();
          setSwiping(true);
          setAnimating(false);
        }
        const dt = e.timeStamp - g.lastT;
        if (dt > 0) g.velocity = (e.clientX - g.lastX) / dt;
        g.lastX = e.clientX;
        g.lastT = e.timeStamp;
        setDx(constrain(e.clientX - g.startX));
      }}
      onPointerUp={e => end(e.pointerId)}
      onPointerCancel={() => {
        if (gesture.current?.mode === 'swipe') setSwiping(false);
        gesture.current = null;
        snapBack();
      }}
      onClickCapture={e => {
        if (suppressClick.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {action && (
        <div
          className={cn(
            'absolute inset-0 flex items-center px-5 gap-2 font-semibold transition-opacity',
            dx > 0 ? 'justify-start' : 'justify-end',
            action.className,
            !armed && 'opacity-60'
          )}
          aria-hidden
        >
          {action.icon}
          <span>{action.label}</span>
        </div>
      )}
      <div
        className={cn(
          'relative',
          animating && 'transition-transform duration-150 ease-out'
        )}
        style={dx !== 0 ? { transform: `translateX(${dx}px)` } : undefined}
        onTransitionEnd={e => {
          if (e.target === e.currentTarget) setAnimating(false);
        }}
      >
        {children}
      </div>
    </div>
  );
}

import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  FaBed,
  FaCalendarAlt,
  FaCheck,
  FaClock,
  FaEllipsisV,
  FaExclamationTriangle,
  FaQrcode,
  FaThumbtack,
  FaTimes,
  FaTrash,
  FaUndo,
} from 'react-icons/fa';
import {
  cardIcuDays,
  cardLabel,
  DispositionLabels,
  Dispositions,
  formatAgo,
  formatDate,
  toDateString,
  updateCard,
  type PatientCard as Card,
} from '../data/cards';
import * as actions from '../data/cardActions';
import {
  clearCardFocus,
  openTransfer,
  useCardFocus,
  useMinute,
} from '../data/ui';
import { cn } from '../utils/uiUtils';
import AutoTextarea from './AutoTextarea';
import {
  BedDialog,
  ConsultTimeDialog,
  DatesDialog,
  MenuSheet,
  type MenuItem,
} from './CardDialogs';
import Swipeable, { type SwipeAction } from './Swipeable';
import TaskList from './TaskList';

type DialogKind = 'menu' | 'bed' | 'dates' | 'consultTime';

const swipeActions = {
  admit: {
    label: 'Admit',
    icon: <FaBed />,
    className: 'bg-success text-success-content',
    onSwipe: () => {},
  },
  reject: {
    label: 'Reject',
    icon: <FaTimes />,
    className: 'bg-warning text-warning-content',
    onSwipe: () => {},
  },
  restore: {
    label: 'Restore',
    icon: <FaUndo />,
    className: 'bg-info text-info-content',
    onSwipe: () => {},
  },
  discharge: {
    label: 'Discharge',
    icon: <FaCheck />,
    className: 'bg-info text-info-content',
    onSwipe: () => {},
  },
  readmit: {
    label: 'Readmit',
    icon: <FaBed />,
    className: 'bg-success text-success-content',
    onSwipe: () => {},
  },
  delete: {
    label: 'Delete',
    icon: <FaTrash />,
    className: 'bg-error text-error-content',
    onSwipe: () => {},
  },
} satisfies Record<string, SwipeAction>;

function swipe(
  kind: keyof typeof swipeActions,
  onSwipe: () => void
): SwipeAction {
  return { ...swipeActions[kind], onSwipe };
}

function menuItems(card: Card, open: (d: DialogKind) => void): MenuItem[] {
  const id = card.id;
  const items: MenuItem[] = [];
  switch (card.status) {
    case 'consult':
      items.push(
        {
          label: 'Admit to ICU',
          icon: <FaBed />,
          onSelect: () => actions.admit(id),
        },
        {
          label: 'Reject',
          icon: <FaTimes />,
          onSelect: () => actions.reject(id),
        },
        {
          label: 'Edit consult time',
          icon: <FaClock />,
          onSelect: () => open('consultTime'),
        }
      );
      break;
    case 'rejected':
      items.push({
        label: 'Restore to consults',
        icon: <FaUndo />,
        onSelect: () => actions.restore(id),
      });
      break;
    case 'inhouse':
      items.push(
        {
          label: card.pinned ? 'Unpin' : 'Pin to top',
          icon: <FaThumbtack />,
          onSelect: () => updateCard(id, { pinned: !card.pinned }),
        },
        {
          label: 'Change bed',
          icon: <FaBed />,
          onSelect: () => open('bed'),
        },
        {
          label: 'Change admission date',
          icon: <FaCalendarAlt />,
          onSelect: () => open('dates'),
        },
        {
          label: 'Discharge',
          icon: <FaCheck />,
          onSelect: () => actions.discharge(id),
        }
      );
      break;
    case 'discharged':
      items.push(
        {
          label: 'Edit ICU stay dates',
          icon: <FaCalendarAlt />,
          onSelect: () => open('dates'),
        },
        {
          label: 'Readmit',
          icon: <FaBed />,
          onSelect: () => actions.readmit(id),
        }
      );
      break;
  }
  items.push(
    {
      label: 'Quick transfer this card',
      icon: <FaQrcode />,
      onSelect: () => openTransfer([id]),
    },
    {
      label: 'Delete',
      icon: <FaTrash />,
      onSelect: () => actions.remove(id),
      danger: true,
    }
  );
  return items;
}

function BedButton({
  card,
  invalid,
  onClick,
}: {
  card: Card;
  invalid: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cn(
        'btn btn-sm px-2 gap-1 font-bold tabular-nums min-w-16',
        card.bed === null
          ? 'btn-warning'
          : invalid
            ? 'btn-error btn-outline'
            : 'btn-neutral'
      )}
      onClick={onClick}
      title={invalid ? 'Bed taken by another patient' : 'Change bed'}
    >
      {invalid && <FaExclamationTriangle />}
      {cardLabel(card)}
    </button>
  );
}

function DaysButton({ card, onClick }: { card: Card; onClick: () => void }) {
  const now = useMinute();
  const days = cardIcuDays(card, toDateString(new Date(now)));
  return (
    <button
      type="button"
      className="btn btn-sm btn-ghost px-2 tabular-nums font-semibold"
      onClick={onClick}
      title={
        card.admissionDate
          ? `Admitted ${formatDate(card.admissionDate)}`
          : 'Set admission date'
      }
    >
      {days === null ? 'Day ?' : `Day ${days}`}
    </button>
  );
}

function MenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="btn btn-sm btn-ghost btn-square shrink-0"
      onClick={onClick}
      aria-label="Card options"
    >
      <FaEllipsisV />
    </button>
  );
}

function LocationInput({
  card,
  inputRef,
}: {
  card: Card;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <input
      ref={inputRef}
      type="text"
      className="flex-1 min-w-0 bg-transparent font-semibold px-1 py-1 rounded outline-none focus:bg-base-200 placeholder:font-normal placeholder:text-base-content/40"
      placeholder="Patient location"
      value={card.location}
      onChange={e => updateCard(card.id, { location: e.target.value })}
      autoComplete="off"
      spellCheck={false}
      aria-label="Patient location"
    />
  );
}

function Header({
  card,
  invalidBed,
  open,
  locationRef,
}: {
  card: Card;
  invalidBed: boolean;
  open: (d: DialogKind) => void;
  locationRef: React.RefObject<HTMLInputElement | null>;
}) {
  const now = useMinute();
  switch (card.status) {
    case 'consult':
      return (
        <div className="flex items-center gap-1">
          <LocationInput card={card} inputRef={locationRef} />
          <button
            type="button"
            className="btn btn-xs btn-ghost text-base-content/50 font-normal shrink-0"
            onClick={() => open('consultTime')}
            title="Consult received"
          >
            {formatAgo(card.consultAt ?? card.createdAt, now)}
          </button>
          <MenuButton onClick={() => open('menu')} />
        </div>
      );
    case 'rejected':
      return (
        <div className="flex items-center gap-1">
          <LocationInput card={card} inputRef={locationRef} />
          <span className="text-xs text-base-content/50 shrink-0 px-1">
            Rejected {formatAgo(card.rejectedAt ?? card.updatedAt, now)}
          </span>
          <MenuButton onClick={() => open('menu')} />
        </div>
      );
    case 'inhouse':
      return (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1">
            <BedButton
              card={card}
              invalid={invalidBed}
              onClick={() => open('bed')}
            />
            <DaysButton card={card} onClick={() => open('dates')} />
            <label className="flex items-center gap-1.5 text-xs ml-auto px-1 cursor-pointer select-none">
              <input
                type="checkbox"
                className="checkbox checkbox-xs checkbox-warning"
                checked={card.plannedDischarge}
                onChange={e =>
                  updateCard(card.id, { plannedDischarge: e.target.checked })
                }
              />
              Planned D/C
            </label>
            {card.pinned && (
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-square text-primary"
                onClick={() => updateCard(card.id, { pinned: false })}
                aria-label="Unpin"
                title="Unpin"
              >
                <FaThumbtack />
              </button>
            )}
            <MenuButton onClick={() => open('menu')} />
          </div>
          {invalidBed && (
            <p className="text-xs text-error px-1">
              Bed {card.bed} was reassigned to another patient. Tap the bed to
              update.
            </p>
          )}
        </div>
      );
    case 'discharged':
      return (
        <div className="flex items-center gap-1">
          <BedButton card={card} invalid={false} onClick={() => open('bed')} />
          <DaysButton card={card} onClick={() => open('dates')} />
          <span className="text-xs text-base-content/50 truncate px-1">
            {card.admissionDate && formatDate(card.admissionDate)}
            {' – '}
            {card.dischargeDate && formatDate(card.dischargeDate)}
          </span>
          <span className="ml-auto" />
          <MenuButton onClick={() => open('menu')} />
        </div>
      );
  }
}

function DispositionRow({ card }: { card: Card }) {
  return (
    <div className="join w-full">
      {Dispositions.map(d => (
        <button
          key={d}
          type="button"
          className={cn(
            'btn btn-xs join-item flex-1 font-normal',
            card.disposition === d
              ? d === 'death'
                ? 'btn-neutral'
                : 'btn-primary'
              : 'btn-ghost bg-base-200'
          )}
          onClick={() =>
            updateCard(card.id, {
              disposition: card.disposition === d ? null : d,
            })
          }
        >
          {DispositionLabels[d]}
        </button>
      ))}
    </div>
  );
}

function getSwipes(card: Card): { left?: SwipeAction; right?: SwipeAction } {
  const id = card.id;
  switch (card.status) {
    case 'consult':
      return {
        left: swipe('reject', () => actions.reject(id)),
        right: swipe('admit', () => actions.admit(id)),
      };
    case 'rejected':
      return {
        left: swipe('delete', () => actions.remove(id)),
        right: swipe('restore', () => actions.restore(id)),
      };
    case 'inhouse':
      return { right: swipe('discharge', () => actions.discharge(id)) };
    case 'discharged':
      return {
        left: swipe('readmit', () => actions.readmit(id)),
        right: swipe('delete', () => actions.remove(id)),
      };
  }
}

export interface PatientCardProps {
  card: Card;
  invalidBed?: boolean;
}

export default memo(function PatientCard({
  card,
  invalidBed = false,
}: PatientCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const locationRef = useRef<HTMLInputElement>(null);
  const infoRef = useRef<HTMLTextAreaElement>(null);
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [highlight, setHighlight] = useState(false);
  // Bed dialog opened for a newly created card: continue to info afterwards
  const [isNew, setIsNew] = useState(false);
  const [focusInfo, setFocusInfo] = useState(false);
  const focus = useCardFocus();

  useEffect(() => {
    if (focus?.id !== card.id) return;
    clearCardFocus();
    ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setHighlight(true);
    if (!focus.edit) return;
    if (card.status === 'inhouse') {
      setIsNew(true);
      setDialog('bed');
    } else if (card.status === 'consult')
      locationRef.current?.focus({ preventScroll: true });
    else infoRef.current?.focus({ preventScroll: true });
  }, [focus, card.id, card.status]);

  // Runs once the modal is gone (content behind an open modal is inert).
  // Layout effect so it stays within the user's tap/keypress on mobile,
  // which lets the on-screen keyboard open.
  useLayoutEffect(() => {
    if (!focusInfo || dialog !== null) return;
    setFocusInfo(false);
    const el = infoRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [focusInfo, dialog]);

  useEffect(() => {
    if (!highlight) return;
    const timer = setTimeout(() => setHighlight(false), 1500);
    return () => clearTimeout(timer);
  }, [highlight]);

  const close = () => {
    setDialog(null);
    setIsNew(false);
  };
  const { left, right } = getSwipes(card);

  return (
    <div
      ref={ref}
      id={`card-${card.id}`}
      className={cn(
        'rounded-box transition-shadow duration-300 scroll-my-4',
        highlight && 'ring-2 ring-primary ring-offset-2 ring-offset-base-200'
      )}
    >
      <Swipeable left={left} right={right}>
        <div
          className={cn(
            'bg-base-100 rounded-box border border-base-300 shadow-sm p-1.5 flex flex-col gap-1',
            card.status === 'rejected' && 'opacity-70',
            card.status === 'inhouse' &&
              card.plannedDischarge &&
              'border-l-4 border-l-warning'
          )}
        >
          <Header
            card={card}
            invalidBed={invalidBed}
            open={setDialog}
            locationRef={locationRef}
          />
          <AutoTextarea
            ref={infoRef}
            className="w-full bg-base-200/60 rounded px-2 py-1 text-sm leading-snug outline-none focus:bg-base-200 placeholder:text-base-content/40"
            placeholder="Patient info"
            value={card.info}
            onChange={e => updateCard(card.id, { info: e.target.value })}
            spellCheck={false}
            aria-label="Patient info"
          />
          {card.status === 'discharged' && <DispositionRow card={card} />}
          <div className="px-1">
            <TaskList card={card} />
          </div>
        </div>
      </Swipeable>
      {dialog === 'menu' && (
        <MenuSheet
          title={cardLabel(card)}
          items={menuItems(card, setDialog)}
          onClose={close}
        />
      )}
      {dialog === 'bed' && (
        <BedDialog
          card={card}
          onClose={close}
          onSaved={isNew ? () => setFocusInfo(true) : undefined}
        />
      )}
      {dialog === 'dates' && <DatesDialog card={card} onClose={close} />}
      {dialog === 'consultTime' && (
        <ConsultTimeDialog card={card} onClose={close} />
      )}
    </div>
  );
});

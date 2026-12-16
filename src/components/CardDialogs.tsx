import { useState, type ReactNode } from 'react';
import {
  getCards,
  icuDays,
  toDateString,
  todayString,
  updateCard,
  type PatientCard,
} from '../data/cards';
import { cn } from '../utils/uiUtils';
import Modal from './Modal';

/**
 * Bed number entry. Saving with an empty box means "no bed assigned".
 * Nothing is changed unless Save is pressed.
 */
export function BedDialog({
  bed: initial,
  cardId,
  checkOccupied,
  onSave,
  onClose,
}: {
  bed: number | null;
  /** Card being edited, excluded from the occupancy check */
  cardId?: string;
  /** Warn when the bed is taken by another in-house patient */
  checkOccupied: boolean;
  onSave: (bed: number | null) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initial?.toString() ?? '');
  const bed = /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;
  const occupied =
    checkOccupied &&
    bed !== null &&
    bed !== initial &&
    getCards().some(
      c => c.id !== cardId && c.status === 'inhouse' && c.bed === bed
    );

  return (
    <Modal onClose={onClose} className="max-w-xs">
      <form
        className="flex flex-col gap-3"
        onSubmit={e => {
          e.preventDefault();
          onClose();
          onSave(bed);
        }}
      >
        <h3 className="font-bold text-lg">Bed number</h3>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          className="input input-bordered input-lg w-full text-3xl font-bold text-center tabular-nums"
          placeholder="?"
          value={value}
          onChange={e => setValue(e.target.value.replace(/\D/g, ''))}
          autoFocus
          onFocus={e => e.currentTarget.select()}
          aria-label="Bed number"
        />
        <p
          className={cn(
            'text-sm',
            occupied ? 'text-warning' : 'text-base-content/60'
          )}
        >
          {occupied
            ? `Bed ${bed} is occupied. The other patient will be flagged for relocation.`
            : bed === null
              ? 'Leave empty if the bed is not known yet.'
              : '\u00a0'}
        </p>
        <div className="flex gap-2 justify-end">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function DatesDialog({
  card,
  onClose,
}: {
  card: PatientCard;
  onClose: () => void;
}) {
  const discharged = card.status === 'discharged';
  const [admission, setAdmission] = useState(
    card.admissionDate ?? todayString()
  );
  const [discharge, setDischarge] = useState(
    card.dischargeDate ?? todayString()
  );
  const valid = !!admission && (!discharged || !!discharge);
  const days = valid
    ? icuDays(admission, discharged ? discharge : todayString())
    : null;

  return (
    <Modal onClose={onClose} className="max-w-xs">
      <form
        className="flex flex-col gap-3"
        onSubmit={e => {
          e.preventDefault();
          if (!valid) return;
          updateCard(card.id, {
            admissionDate: admission,
            ...(discharged ? { dischargeDate: discharge } : {}),
          });
          onClose();
        }}
      >
        <h3 className="font-bold text-lg">
          {discharged ? 'ICU stay' : 'Admission date'}
        </h3>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Admitted</span>
          <input
            type="date"
            className="input input-bordered w-full"
            value={admission}
            max={discharged ? discharge : todayString()}
            onChange={e => setAdmission(e.target.value)}
          />
        </label>
        {discharged && (
          <label className="flex flex-col gap-1">
            <span className="text-sm">Discharged</span>
            <input
              type="date"
              className="input input-bordered w-full"
              value={discharge}
              min={admission}
              onChange={e => setDischarge(e.target.value)}
            />
          </label>
        )}
        {days !== null && (
          <p className="text-sm text-base-content/70">
            {discharged ? 'Stayed' : 'Currently on'} day {days}
          </p>
        )}
        <div className="flex gap-2 justify-end">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

function toDateTimeLocal(time: number) {
  const d = new Date(time);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${toDateString(d)}T${hh}:${mm}`;
}

export function ConsultTimeDialog({
  card,
  onClose,
}: {
  card: PatientCard;
  onClose: () => void;
}) {
  const [value, setValue] = useState(
    toDateTimeLocal(card.consultAt ?? card.createdAt)
  );
  const time = value ? new Date(value).getTime() : NaN;
  return (
    <Modal onClose={onClose} className="max-w-xs">
      <form
        className="flex flex-col gap-3"
        onSubmit={e => {
          e.preventDefault();
          if (Number.isNaN(time)) return;
          updateCard(card.id, { consultAt: time });
          onClose();
        }}
      >
        <h3 className="font-bold text-lg">Consult received</h3>
        <input
          type="datetime-local"
          className="input input-bordered w-full"
          value={value}
          onChange={e => setValue(e.target.value)}
        />
        <div className="flex gap-2 justify-end">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={Number.isNaN(time)}
          >
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
}

export interface MenuItem {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}

export function MenuSheet({
  title,
  items,
  onClose,
}: {
  title: string;
  items: MenuItem[];
  onClose: () => void;
}) {
  return (
    <Modal
      onClose={onClose}
      sheet
      className="p-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-sm"
    >
      <h3 className="font-bold text-lg px-4 py-3 truncate">{title}</h3>
      <ul className="menu menu-lg w-full p-0 gap-1">
        {items.map(item => (
          <li key={item.label}>
            <button
              type="button"
              className={cn(
                'py-3.5 gap-4 [&>svg]:size-5',
                item.danger && 'text-error'
              )}
              onClick={() => {
                onClose();
                item.onSelect();
              }}
            >
              {item.icon}
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

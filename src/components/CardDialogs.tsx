import { useState, type ReactNode } from 'react';
import {
  getCards,
  icuDays,
  setBed,
  toDateString,
  todayString,
  updateCard,
  type PatientCard,
} from '../data/cards';
import { requestCardFocus } from '../data/ui';
import Modal from './Modal';

export function BedDialog({
  card,
  onClose,
  onSaved,
}: {
  card: PatientCard;
  onClose: () => void;
  /** Called after a bed number is saved (not on cancel or clear) */
  onSaved?: () => void;
}) {
  const [value, setValue] = useState(card.bed?.toString() ?? '');
  const bed = /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;
  const occupied =
    bed !== null &&
    card.status === 'inhouse' &&
    bed !== card.bed &&
    getCards().some(
      c => c.id !== card.id && c.status === 'inhouse' && c.bed === bed
    );

  const save = () => {
    if (bed === null) {
      onClose();
      return;
    }
    if (bed !== card.bed) {
      setBed(card.id, bed);
      // The card re-sorts by bed number; follow it to its new position
      requestCardFocus(card.id);
    }
    onClose();
    onSaved?.();
  };

  return (
    <Modal onClose={onClose} className="max-w-xs">
      <form
        className="flex flex-col gap-3"
        onSubmit={e => {
          e.preventDefault();
          save();
        }}
      >
        <h3 className="font-bold text-lg">Bed number</h3>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          className="input input-bordered w-full text-2xl font-bold text-center tabular-nums"
          value={value}
          onChange={e => setValue(e.target.value.replace(/\D/g, ''))}
          autoFocus
          onFocus={e => e.currentTarget.select()}
          aria-label="Bed number"
        />
        {occupied && (
          <p className="text-sm text-warning">
            Bed {bed} is occupied. The other patient will be flagged for
            relocation.
          </p>
        )}
        <div className="flex gap-2 justify-end">
          {card.bed !== null && (
            <button
              type="button"
              className="btn btn-ghost mr-auto"
              onClick={() => {
                setBed(card.id, null);
                requestCardFocus(card.id);
                onClose();
              }}
            >
              Clear
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={bed === null}
          >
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
    <Modal onClose={onClose} sheet className="p-2 pb-4 sm:max-w-xs">
      <h3 className="font-bold px-4 py-2 truncate">{title}</h3>
      <ul className="menu w-full p-0">
        {items.map(item => (
          <li key={item.label}>
            <button
              type="button"
              className={item.danger ? 'text-error' : undefined}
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

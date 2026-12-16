import { useCards } from '../data/cards';
import { cn } from '../utils/uiUtils';
import { useSettings } from './SettingsContext';

function Term({
  value,
  label,
  className,
  compact,
}: {
  value: number;
  label: string;
  className?: string;
  compact: boolean;
}) {
  return (
    <div className="flex flex-col items-center min-w-0">
      <span
        className={cn(
          'font-bold tabular-nums',
          compact ? 'text-2xl leading-7' : 'text-3xl',
          className
        )}
      >
        {value}
      </span>
      <span
        className={cn(
          'text-base-content/60 text-center leading-tight',
          compact ? 'text-[11px]' : 'text-xs'
        )}
      >
        {label}
      </span>
    </div>
  );
}

function Operator({
  children,
  compact,
}: {
  children: string;
  compact: boolean;
}) {
  return (
    <span
      className={cn(
        'text-base-content/40 self-start',
        compact ? 'text-xl leading-7' : 'text-2xl leading-9'
      )}
    >
      {children}
    </span>
  );
}

/**
 * Bed status as an equation:
 * in-house − planned discharges + consults = beds needed
 */
export default function BedEquation({
  compact = false,
}: {
  compact?: boolean;
}) {
  const cards = useCards();
  const [capacity] = useSettings('bedCapacity');
  const inhouse = cards.filter(c => c.status === 'inhouse');
  const planned = inhouse.filter(c => c.plannedDischarge).length;
  const consults = cards.filter(c => c.status === 'consult').length;
  const total = inhouse.length - planned + consults;
  const free = capacity !== null ? capacity - total : null;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start justify-between gap-1">
        <Term compact={compact} value={inhouse.length} label="In-house" />
        <Operator compact={compact}>−</Operator>
        <Term
          compact={compact}
          value={planned}
          label="Planned D/C"
          className="text-warning"
        />
        <Operator compact={compact}>+</Operator>
        <Term
          compact={compact}
          value={consults}
          label="Consults"
          className="text-info"
        />
        <Operator compact={compact}>=</Operator>
        <Term
          compact={compact}
          value={total}
          label="Beds needed"
          className="text-primary"
        />
      </div>
      {capacity !== null && free !== null && (
        <p
          className={cn(
            'text-sm text-center',
            free < 0 ? 'text-error font-semibold' : 'text-base-content/70'
          )}
        >
          {total} / {capacity} beds ·{' '}
          {free >= 0 ? `${free} free` : `${-free} over capacity`}
        </p>
      )}
    </div>
  );
}

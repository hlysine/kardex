import { useAtomValue } from 'jotai';
import { bedStatus } from '../model/beds';
import { cardsAtom } from '../state/cards';
import { useCapacity } from '../state/settings';
import { cn } from '../utils/uiUtils';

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

export default function BedEquation({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { inhouse, planned, consults, needed } = bedStatus(
    useAtomValue(cardsAtom)
  );
  const { operational: capacity } = useCapacity();
  const over = capacity !== null && needed > capacity;

  return (
    <div className="flex items-start justify-between gap-1">
      <Term
        compact={compact}
        value={inhouse}
        label="In-house"
        className="text-primary"
      />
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
        value={needed}
        label={capacity === null ? 'Beds needed' : `of ${capacity} beds`}
        className={over ? 'text-error' : 'text-base-content'}
      />
    </div>
  );
}

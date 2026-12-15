import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { FaArrowRight, FaCheckDouble } from 'react-icons/fa';
import {
  cardLabel,
  cardSnippet,
  sortConsults,
  sortDischarged,
  sortInhouse,
  sortRejected,
  StatusLabels,
  StatusRoutes,
  toggleTask,
  useCards,
  type PatientCard,
} from '../data/cards';
import { requestCardFocus, setRejectedOpen, showToast } from '../data/ui';
import { useSettings } from '../components/SettingsContext';
import { CardPage, EmptyState } from '../components/CardPage';
import { cn } from '../utils/uiUtils';

function Term({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className?: string;
}) {
  return (
    <div className="flex flex-col items-center min-w-0">
      <span className={cn('text-3xl font-bold tabular-nums', className)}>
        {value}
      </span>
      <span className="text-xs text-base-content/60 text-center leading-tight">
        {label}
      </span>
    </div>
  );
}

function Operator({ children }: { children: string }) {
  return (
    <span className="text-2xl text-base-content/40 self-start leading-9">
      {children}
    </span>
  );
}

function BedStatus({ cards }: { cards: PatientCard[] }) {
  const [capacity] = useSettings('bedCapacity');
  const inhouse = cards.filter(c => c.status === 'inhouse');
  const planned = inhouse.filter(c => c.plannedDischarge).length;
  const consults = cards.filter(c => c.status === 'consult').length;
  const total = inhouse.length - planned + consults;
  const free = capacity !== null ? capacity - total : null;

  return (
    <div className="bg-base-100 rounded-box border border-base-300 shadow-sm p-3 flex flex-col gap-2">
      <h2 className="font-semibold text-sm text-base-content/70">Bed status</h2>
      <div className="flex items-start justify-between gap-1">
        <Term value={inhouse.length} label="In-house" />
        <Operator>−</Operator>
        <Term value={planned} label="Planned D/C" className="text-warning" />
        <Operator>+</Operator>
        <Term value={consults} label="Consults" className="text-info" />
        <Operator>=</Operator>
        <Term value={total} label="Beds needed" className="text-primary" />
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

function TaskGroup({ card }: { card: PatientCard }) {
  const navigate = useNavigate();
  const tasks = card.tasks.filter(t => t.completedAt === null);
  const snippet = cardSnippet(card);

  const jump = () => {
    if (card.status === 'rejected') setRejectedOpen(true);
    requestCardFocus(card.id);
    void navigate({ to: StatusRoutes[card.status] });
  };

  return (
    <li className="bg-base-100 rounded-box border border-base-300 shadow-sm p-1.5">
      <button
        type="button"
        className="flex items-center gap-2 w-full text-left px-1 py-0.5 rounded hover:bg-base-200"
        onClick={jump}
      >
        <span className="font-bold shrink-0">{cardLabel(card)}</span>
        <span className="badge badge-xs badge-ghost shrink-0">
          {StatusLabels[card.status]}
        </span>
        <span className="text-xs text-base-content/50 truncate flex-1">
          {snippet}
        </span>
        <FaArrowRight className="shrink-0 text-base-content/50" />
      </button>
      <ul className="flex flex-col px-1">
        {tasks.map(task => (
          <li key={task.id}>
            <label className="flex items-start gap-2 py-0.5 cursor-pointer">
              <input
                type="checkbox"
                className="checkbox checkbox-xs mt-0.5"
                checked={false}
                onChange={() => {
                  toggleTask(card.id, task.id);
                  showToast(`Completed "${task.text}"`, () =>
                    toggleTask(card.id, task.id)
                  );
                }}
              />
              <span className="text-sm leading-snug wrap-break-word min-w-0">
                {task.text}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </li>
  );
}

function OverviewPage() {
  const cards = useCards();
  const ordered = [
    ...sortInhouse(cards.filter(c => c.status === 'inhouse')),
    ...sortConsults(cards.filter(c => c.status === 'consult')),
    ...sortDischarged(cards.filter(c => c.status === 'discharged')),
    ...sortRejected(cards.filter(c => c.status === 'rejected')),
  ];
  const withTasks = ordered.filter(c =>
    c.tasks.some(t => t.completedAt === null)
  );
  const taskCount = withTasks.reduce(
    (n, c) => n + c.tasks.filter(t => t.completedAt === null).length,
    0
  );

  return (
    <CardPage>
      <BedStatus cards={cards} />
      <h2 className="font-semibold text-sm text-base-content/70 px-1 mt-2">
        Outstanding tasks ({taskCount})
      </h2>
      {withTasks.length === 0 ? (
        <EmptyState icon={<FaCheckDouble />} title="All tasks done" />
      ) : (
        <ul className="flex flex-col gap-2">
          {withTasks.map(card => (
            <TaskGroup key={card.id} card={card} />
          ))}
        </ul>
      )}
    </CardPage>
  );
}

export const Route = createFileRoute('/overview')({
  component: OverviewPage,
});

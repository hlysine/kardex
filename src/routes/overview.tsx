import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { FaArrowRight, FaCheckDouble, FaChevronDown } from 'react-icons/fa';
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
import {
  requestCardFocus,
  setOverviewMapOpen,
  setRejectedOpen,
  showToast,
  useOverviewMapOpen,
} from '../data/ui';
import { addInhousePatient } from '../data/cardActions';
import BedEquation from '../components/BedEquation';
import { BedGrid, buildBedSlots } from '../components/BedMap';
import { useSettings } from '../components/SettingsContext';
import { CardPage, EmptyState } from '../components/CardPage';
import { cn } from '../utils/uiUtils';
import { TaskRow } from '../components/TaskList';

function BedStatus({ cards }: { cards: PatientCard[] }) {
  const navigate = useNavigate();
  const [capacity] = useSettings('bedCapacity');
  const open = useOverviewMapOpen();
  const inhouse = sortInhouse(cards.filter(c => c.status === 'inhouse'));

  return (
    <div className="bg-base-100 rounded-box border border-base-300 shadow-sm flex flex-col">
      <button
        type="button"
        className="flex flex-col gap-2 p-3 pb-2 text-left rounded-box"
        onClick={() => setOverviewMapOpen(!open)}
        aria-expanded={open}
      >
        <span className="flex items-center justify-between w-full">
          <h2 className="font-semibold text-sm text-base-content/70">
            Bed status
          </h2>
          <FaChevronDown
            className={cn(
              'text-base-content/50 transition-transform',
              open && 'rotate-180'
            )}
          />
        </span>
        <BedEquation />
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1">
          <BedGrid
            slots={buildBedSlots(inhouse, capacity)}
            unassigned={inhouse.filter(c => c.bed === null)}
            capacity={capacity}
            onJump={card => {
              requestCardFocus(card.id);
              void navigate({ to: '/inhouse' });
            }}
            onAdd={bed => {
              addInhousePatient(bed, true);
              void navigate({ to: '/inhouse' });
            }}
          />
        </div>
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
    <li className="bg-base-100 rounded-box border border-base-300 shadow-sm p-2">
      <button
        type="button"
        className="flex items-center gap-2 w-full text-left px-1 h-10 rounded-field hover:bg-base-200"
        onClick={jump}
      >
        <span
          className={cn(
            'font-extrabold text-lg shrink-0',
            (card.status === 'inhouse' || card.status === 'discharged') &&
              card.bed !== null &&
              'text-primary'
          )}
        >
          {cardLabel(card)}
        </span>
        <span className="badge badge-sm badge-ghost shrink-0">
          {StatusLabels[card.status]}
        </span>
        <span className="text-sm text-base-content/50 truncate flex-1">
          {snippet}
        </span>
        <FaArrowRight className="shrink-0 text-base-content/50" />
      </button>
      <ul className="flex flex-col divide-y divide-base-200 px-1">
        {tasks.map(task => (
          <TaskRow
            key={task.id}
            cardId={card.id}
            task={task}
            onToggle={() => {
              toggleTask(card.id, task.id);
              showToast(`Completed "${task.text}"`, () =>
                toggleTask(card.id, task.id)
              );
            }}
          />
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

import { createFileRoute } from '@tanstack/react-router';
import { useAtom, useAtomValue } from 'jotai';
import { FaChevronDown, FaChevronRight, FaUserMd } from 'react-icons/fa';
import {
  AddCardButton,
  CardPage,
  EmptyState,
  PageTitle,
} from '../components/CardPage';
import PatientCard from '../components/PatientCard';
import { newCard } from '../model/card';
import { addAndEdit } from '../state/cardActions';
import { consultCardsAtom, rejectedCardsAtom } from '../state/cards';
import { rejectedOpenAtom } from '../state/ui';

function ConsultsPage() {
  const consults = useAtomValue(consultCardsAtom);
  const rejected = useAtomValue(rejectedCardsAtom);
  const [rejectedOpen, setRejectedOpen] = useAtom(rejectedOpenAtom);

  return (
    <>
      <CardPage safeTop>
        <PageTitle
          title="Consults"
          subtitle={
            `${consults.length} pending` +
            (rejected.length > 0 ? ` · ${rejected.length} rejected` : '')
          }
        />
        {consults.length === 0 ? (
          <EmptyState
            icon={<FaUserMd />}
            title="No pending consults"
            hint="Swipe right to admit to ICU, swipe left to reject."
          />
        ) : (
          consults.map(card => <PatientCard key={card.id} card={card} />)
        )}
        {rejected.length > 0 && (
          <>
            <button
              type="button"
              className="flex items-center gap-2 text-sm font-semibold text-base-content/60 px-2 py-2 mt-2 self-start"
              onClick={() => setRejectedOpen(!rejectedOpen)}
              aria-expanded={rejectedOpen}
            >
              {rejectedOpen ? <FaChevronDown /> : <FaChevronRight />}
              Rejected ({rejected.length})
            </button>
            {rejectedOpen &&
              rejected.map(card => <PatientCard key={card.id} card={card} />)}
          </>
        )}
      </CardPage>
      <AddCardButton
        label="Add consult"
        onClick={() => addAndEdit(newCard('consult'))}
      />
    </>
  );
}

export const Route = createFileRoute('/consults')({
  component: ConsultsPage,
});

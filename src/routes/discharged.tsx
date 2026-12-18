import { createFileRoute } from '@tanstack/react-router';
import { useAtomValue } from 'jotai';
import { FaDoorOpen } from 'react-icons/fa';
import {
  AddCardButton,
  CardPage,
  EmptyState,
  PageTitle,
} from '../components/CardPage';
import PatientCard from '../components/PatientCard';
import { newCard } from '../model/card';
import { addAndEdit } from '../state/cardActions';
import { dischargedCardsAtom } from '../state/cards';

function DischargedPage() {
  const discharged = useAtomValue(dischargedCardsAtom);

  return (
    <>
      <CardPage safeTop>
        <PageTitle
          title="Discharged"
          subtitle={`${discharged.length} patient${discharged.length === 1 ? '' : 's'}`}
        />
        {discharged.length === 0 ? (
          <EmptyState
            icon={<FaDoorOpen />}
            title="No discharged patients"
            hint="Swipe left to readmit, swipe right to delete permanently."
          />
        ) : (
          discharged.map(card => <PatientCard key={card.id} card={card} />)
        )}
      </CardPage>
      <AddCardButton
        label="Add discharged patient"
        onClick={() => addAndEdit(newCard('discharged'))}
      />
    </>
  );
}

export const Route = createFileRoute('/discharged')({
  component: DischargedPage,
});

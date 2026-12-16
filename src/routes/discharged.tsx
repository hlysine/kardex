import { createFileRoute } from '@tanstack/react-router';
import { FaDoorOpen } from 'react-icons/fa';
import { addCard, newCard, sortDischarged, useCards } from '../data/cards';
import { requestCardFocus } from '../data/ui';
import {
  AddCardButton,
  CardPage,
  EmptyState,
  PageTitle,
} from '../components/CardPage';
import PatientCard from '../components/PatientCard';

function DischargedPage() {
  const cards = useCards();
  const discharged = sortDischarged(
    cards.filter(c => c.status === 'discharged')
  );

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
        onClick={() => {
          const card = newCard('discharged');
          addCard(card);
          requestCardFocus(card.id, true);
        }}
      />
    </>
  );
}

export const Route = createFileRoute('/discharged')({
  component: DischargedPage,
});

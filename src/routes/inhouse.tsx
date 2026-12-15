import { createFileRoute } from '@tanstack/react-router';
import { FaBed } from 'react-icons/fa';
import {
  addCard,
  findInvalidBeds,
  newCard,
  sortInhouse,
  useCards,
} from '../data/cards';
import { requestCardFocus } from '../data/ui';
import { AddCardButton, CardPage, EmptyState } from '../components/CardPage';
import PatientCard from '../components/PatientCard';

function InhousePage() {
  const cards = useCards();
  const inhouse = sortInhouse(cards.filter(c => c.status === 'inhouse'));
  const invalid = findInvalidBeds(inhouse);

  return (
    <>
      <CardPage>
        {inhouse.length === 0 ? (
          <EmptyState
            icon={<FaBed />}
            title="No patients in ICU"
            hint="Swipe right on a card to discharge."
          />
        ) : (
          inhouse.map(card => (
            <PatientCard
              key={card.id}
              card={card}
              invalidBed={invalid.has(card.id)}
            />
          ))
        )}
      </CardPage>
      <AddCardButton
        label="Add patient"
        onClick={() => {
          const card = newCard('inhouse');
          addCard(card);
          requestCardFocus(card.id, true);
        }}
      />
    </>
  );
}

export const Route = createFileRoute('/inhouse')({
  component: InhousePage,
});

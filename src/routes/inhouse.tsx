import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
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
import { BedDialog } from '../components/CardDialogs';
import PatientCard from '../components/PatientCard';

function InhousePage() {
  const cards = useCards();
  const inhouse = sortInhouse(cards.filter(c => c.status === 'inhouse'));
  const invalid = findInvalidBeds(inhouse);
  const [adding, setAdding] = useState(false);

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
      <AddCardButton label="Add patient" onClick={() => setAdding(true)} />
      {adding && (
        // The card is only created when Save is pressed
        <BedDialog
          bed={null}
          checkOccupied
          onSave={bed => {
            const card = newCard('inhouse', {
              bed,
              bedAssignedAt: bed === null ? null : Date.now(),
            });
            addCard(card);
            // Scroll to the new card and start typing patient info
            requestCardFocus(card.id, true);
          }}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}

export const Route = createFileRoute('/inhouse')({
  component: InhousePage,
});

import { createFileRoute } from '@tanstack/react-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { FaBed } from 'react-icons/fa';
import {
  findInvalidBeds,
  sortInhouse,
  useCards,
  type PatientCard as Card,
} from '../data/cards';
import { requestCardFocus } from '../data/ui';
import { addInhousePatient } from '../data/cardActions';
import {
  AddCardButton,
  CardPage,
  EmptyState,
  PageTitle,
} from '../components/CardPage';
import { BedDialog } from '../components/CardDialogs';
import BedMap, {
  buildBedSlots,
  type BedMapControl,
  type BedTarget,
} from '../components/BedMap';
import { useSettings } from '../components/SettingsContext';
import PatientCard from '../components/PatientCard';

/** Gap left between the bed strip and a card scrolled to */
const SCROLL_GAP = 8;

function InhousePage() {
  const cards = useCards();
  const [capacity] = useSettings('bedCapacity');
  const [showBedMap] = useSettings('showBedMap');
  const inhouse = sortInhouse(cards.filter(c => c.status === 'inhouse'));
  const invalid = findInvalidBeds(inhouse);
  const slots = buildBedSlots(inhouse, capacity);
  const unassigned = inhouse.filter(c => c.bed === null);
  const planned = inhouse.filter(c => c.plannedDischarge).length;
  const [adding, setAdding] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<BedMapControl>(null);
  const [visibleBeds, setVisibleBeds] = useState<Set<number>>(new Set());
  const [stuck, setStuck] = useState(false);

  /** Bottom edge of the sticky bed strip, in viewport coordinates */
  const stripBottom = () => {
    const list = scrollRef.current;
    const strip = list?.querySelector<HTMLElement>('[data-bedmap]');
    return strip?.getBoundingClientRect().bottom ?? 0;
  };

  const scrollToCard = (id: string) => {
    const list = scrollRef.current;
    const el = document.getElementById(`card-${id}`);
    const strip = list?.querySelector<HTMLElement>('[data-bedmap]');
    if (!list || !el) return;
    // Where the card would sit if the strip is stuck at the top
    list.scrollTop +=
      el.getBoundingClientRect().top -
      list.getBoundingClientRect().top -
      (strip?.offsetHeight ?? 0) -
      SCROLL_GAP;
  };

  const scrub = (target: BedTarget) => {
    const list = scrollRef.current;
    if (!list) return;
    if ('unassigned' in target) {
      if (unassigned[0]) scrollToCard(unassigned[0].id);
      return;
    }
    // The card in that bed, or the first card after it if the bed is free
    const exact = inhouse.find(c => c.bed === target.bed);
    const next =
      exact ??
      inhouse.find(c => !c.pinned && c.bed !== null && c.bed > target.bed);
    if (next) scrollToCard(next.id);
    else list.scrollTop = list.scrollHeight;
  };

  // Track which beds are on screen (bar under the dots) and whether the
  // strip is stuck to the top (shadow)
  const frame = useRef(0);
  const measure = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const list = scrollRef.current;
      if (!list) return;
      const { top, bottom } = list.getBoundingClientRect();
      const visibleTop = Math.max(top, stripBottom());
      const beds = new Set<number>();
      for (const el of list.querySelectorAll<HTMLElement>('[data-bed]')) {
        const r = el.getBoundingClientRect();
        if (r.bottom > visibleTop + SCROLL_GAP && r.top < bottom - SCROLL_GAP) {
          beds.add(Number(el.dataset.bed));
        }
      }
      setVisibleBeds(prev =>
        [...prev].join() === [...beds].join() ? prev : beds
      );
      const strip = list.querySelector<HTMLElement>('[data-bedmap]');
      setStuck(
        !!strip &&
          strip.getBoundingClientRect().top <= top + 0.5 &&
          list.scrollTop > 0
      );
    });
  }, []);
  useLayoutEffect(measure, [cards, measure]);

  return (
    <>
      <CardPage
        safeTop
        scrollRef={scrollRef}
        onInteract={() => mapRef.current?.close()}
        pull={
          showBedMap
            ? {
                start: (y, t) => mapRef.current?.pullStart(y, t),
                move: (y, t) => mapRef.current?.pullMove(y, t),
                end: () => mapRef.current?.pullEnd(),
              }
            : undefined
        }
        onScroll={measure}
      >
        <PageTitle
          title="In-house"
          subtitle={
            `${inhouse.length} patient${inhouse.length === 1 ? '' : 's'}` +
            (planned > 0 ? ` · ${planned} planned D/C` : '')
          }
        />
        {showBedMap && (
          <BedMap
            slots={slots}
            unassigned={unassigned}
            capacity={capacity}
            visibleBeds={visibleBeds}
            stuck={stuck}
            controlRef={mapRef}
            onScrub={scrub}
            onJump={(card: Card) => {
              scrollToCard(card.id);
              requestCardFocus(card.id);
            }}
            onAdd={bed => addInhousePatient(bed, true)}
          />
        )}
        {inhouse.length === 0 ? (
          <EmptyState
            icon={<FaBed />}
            title="No patients in ICU"
            hint={
              'Swipe right on a card to discharge.' +
              (showBedMap ? ' Pull down to see the bed map.' : '')
            }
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
          onSave={bed => addInhousePatient(bed)}
          onClose={() => setAdding(false)}
        />
      )}
    </>
  );
}

export const Route = createFileRoute('/inhouse')({
  component: InhousePage,
});

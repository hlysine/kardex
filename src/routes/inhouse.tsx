import { createFileRoute } from '@tanstack/react-router';
import { useAtomValue } from 'jotai';
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { FaBed } from 'react-icons/fa';
import BedMap, {
  type BedMapControl,
  type BedTarget,
} from '../components/BedMap';
import { BedDialog } from '../components/CardDialogs';
import {
  AddCardButton,
  CardPage,
  EmptyState,
  PageTitle,
} from '../components/CardPage';
import PatientCard from '../components/PatientCard';
import { buildBedSlots } from '../model/beds';
import type { PatientCard as Card } from '../model/card';
import { findInvalidBeds } from '../model/sorting';
import { addInhousePatient } from '../state/cardActions';
import { inhouseCardsAtom } from '../state/cards';
import { useCapacity, useSetting } from '../state/settings';
import { requestCardFocus } from '../state/ui';

const SCROLL_GAP = 8;

function bedStrip(list: HTMLElement) {
  return list.querySelector<HTMLElement>('[data-bedmap]');
}

/** Which beds are on screen, and whether the bed strip is stuck to the top */
function useListPosition(
  listRef: RefObject<HTMLDivElement | null>,
  deps: unknown
) {
  const [visibleBeds, setVisibleBeds] = useState<Set<number>>(new Set());
  const [stuck, setStuck] = useState(false);
  const frame = useRef(0);

  const measure = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const list = listRef.current;
      if (!list) return;
      const { top, bottom } = list.getBoundingClientRect();
      const strip = bedStrip(list)?.getBoundingClientRect();
      const visibleTop = Math.max(top, strip?.bottom ?? 0);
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
      setStuck(!!strip && strip.top <= top + 0.5 && list.scrollTop > 0);
    });
  }, [listRef]);

  useLayoutEffect(measure, [deps, measure]);
  return { visibleBeds, stuck, measure };
}

function InhousePage() {
  const inhouse = useAtomValue(inhouseCardsAtom);
  const { physical: capacity } = useCapacity();
  const [showBedMap] = useSetting('showBedMap');
  const [adding, setAdding] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<BedMapControl>(null);
  const { visibleBeds, stuck, measure } = useListPosition(listRef, inhouse);

  const invalid = findInvalidBeds(inhouse);
  const unassigned = inhouse.filter(c => c.bed === null);
  const planned = inhouse.filter(c => c.plannedDischarge).length;

  const scrollToCard = (id: string) => {
    const list = listRef.current;
    const el = document.getElementById(`card-${id}`);
    if (!list || !el) return;
    list.scrollTop +=
      el.getBoundingClientRect().top -
      list.getBoundingClientRect().top -
      (bedStrip(list)?.offsetHeight ?? 0) -
      SCROLL_GAP;
  };

  const scrub = (target: BedTarget) => {
    const list = listRef.current;
    if (!list) return;
    if ('unassigned' in target) {
      if (unassigned[0]) scrollToCard(unassigned[0].id);
      return;
    }
    const card =
      inhouse.find(c => c.bed === target.bed) ??
      inhouse.find(c => !c.pinned && c.bed !== null && c.bed > target.bed);
    if (card) scrollToCard(card.id);
    else list.scrollTop = list.scrollHeight;
  };

  return (
    <>
      <CardPage
        safeTop
        scrollRef={listRef}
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
            slots={buildBedSlots(inhouse, capacity)}
            unassigned={unassigned}
            capacity={capacity}
            visibleBeds={visibleBeds}
            stuck={stuck}
            controlRef={mapRef}
            onScrub={scrub}
            onJump={(card: Card) => requestCardFocus(card.id)}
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

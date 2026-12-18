import type { PatientCard } from './card';

export type BedState = 'empty' | 'occupied' | 'planned' | 'clash';

export interface BedSlot {
  bed: number;
  cards: PatientCard[];
  state: BedState;
}

function bedState(cards: PatientCard[]): BedState {
  if (cards.length === 0) return 'empty';
  if (cards.length > 1) return 'clash';
  return cards[0].plannedDischarge ? 'planned' : 'occupied';
}

/**
 * One slot per bed from 1 to `capacity`, extended to cover occupied beds
 * outside that range. `cards` must be in-house cards in list order.
 */
export function buildBedSlots(
  cards: PatientCard[],
  capacity: number | null
): BedSlot[] {
  const byBed = new Map<number, PatientCard[]>();
  for (const c of cards) {
    if (c.bed === null) continue;
    byBed.set(c.bed, [...(byBed.get(c.bed) ?? []), c]);
  }
  const beds = [...byBed.keys()];
  const first = Math.min(1, ...beds);
  const last = Math.max(capacity ?? 0, ...beds, 0);
  const slots: BedSlot[] = [];
  for (let bed = first; bed <= last; bed++) {
    const here = byBed.get(bed) ?? [];
    slots.push({ bed, cards: here, state: bedState(here) });
  }
  return slots;
}

/** in-house − planned discharges + consults */
export function bedStatus(cards: PatientCard[]) {
  const inhouse = cards.filter(c => c.status === 'inhouse');
  const planned = inhouse.filter(c => c.plannedDischarge).length;
  const consults = cards.filter(c => c.status === 'consult').length;
  return {
    inhouse: inhouse.length,
    planned,
    consults,
    needed: inhouse.length - planned + consults,
  };
}

import type { PatientCard } from './card';

function assignedAt(card: PatientCard) {
  return card.bedAssignedAt ?? card.createdAt;
}

/**
 * Cards without a bed first, then pinned cards, then the rest, each by bed
 * number. Within a bed clash, the latest assignment comes first.
 */
export function sortInhouse(cards: PatientCard[]): PatientCard[] {
  const rank = (c: PatientCard) => (c.bed === null ? 0 : c.pinned ? 1 : 2);
  return [...cards].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.bed ?? 0) - (b.bed ?? 0) ||
      assignedAt(b) - assignedAt(a)
  );
}

export function sortConsults(cards: PatientCard[]): PatientCard[] {
  return [...cards].sort(
    (a, b) => (b.consultAt ?? b.createdAt) - (a.consultAt ?? a.createdAt)
  );
}

export function sortRejected(cards: PatientCard[]): PatientCard[] {
  return [...cards].sort((a, b) => (b.rejectedAt ?? 0) - (a.rejectedAt ?? 0));
}

export function sortDischarged(cards: PatientCard[]): PatientCard[] {
  return [...cards].sort(
    (a, b) =>
      (b.dischargeDate ?? '').localeCompare(a.dischargeDate ?? '') ||
      (b.dischargedAt ?? 0) - (a.dischargedAt ?? 0)
  );
}

/**
 * IDs of in-house cards that lost their bed to a later assignment of the same
 * bed number.
 */
export function findInvalidBeds(cards: PatientCard[]): Set<string> {
  const latest = new Map<number, PatientCard>();
  for (const c of cards) {
    if (c.status !== 'inhouse' || c.bed === null) continue;
    const prev = latest.get(c.bed);
    if (!prev || assignedAt(c) > assignedAt(prev)) latest.set(c.bed, c);
  }
  const invalid = new Set<string>();
  for (const c of cards) {
    if (c.status !== 'inhouse' || c.bed === null) continue;
    if (latest.get(c.bed)?.id !== c.id) invalid.add(c.id);
  }
  return invalid;
}

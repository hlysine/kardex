import { atom } from 'jotai';
import {
  generateId,
  openTasks,
  type CardStatus,
  type PatientCard,
  type Task,
} from '../model/card';
import { todayString } from '../model/dates';
import {
  sortConsults,
  sortDischarged,
  sortInhouse,
  sortRejected,
} from '../model/sorting';
import {
  onExternalChange,
  queueWrites,
  readCards,
  type CardWrite,
} from './cardDb';
import { store } from './store';

export const cardsAtom = atom<PatientCard[]>([]);
export const cardsLoadedAtom = atom(false);

function withStatus(
  status: CardStatus,
  sort: (cards: PatientCard[]) => PatientCard[]
) {
  return atom(get => sort(get(cardsAtom).filter(c => c.status === status)));
}

export const inhouseCardsAtom = withStatus('inhouse', sortInhouse);
export const consultCardsAtom = withStatus('consult', sortConsults);
export const rejectedCardsAtom = withStatus('rejected', sortRejected);
export const dischargedCardsAtom = withStatus('discharged', sortDischarged);

export const openTaskCountAtom = atom(get =>
  get(cardsAtom).reduce((n, c) => n + openTasks(c).length, 0)
);

async function reload() {
  try {
    store.set(cardsAtom, await readCards());
  } catch (e) {
    console.error('Failed to load cards', e);
  }
  store.set(cardsLoadedAtom, true);
}

/** Resolves once cards have been loaded from the database */
export const cardsReady = reload();
onExternalChange(() => void reload());

export function getCards() {
  return store.get(cardsAtom);
}

function getCard(id: string) {
  return getCards().find(c => c.id === id);
}

function commit(next: PatientCard[], writes: Map<string, CardWrite>) {
  store.set(cardsAtom, next);
  queueWrites(writes);
}

export function addCard(card: PatientCard) {
  commit([...getCards(), card], new Map([[card.id, card]]));
}

/** Writes a full snapshot of a card (e.g. to undo), adding it if missing */
export function putCard(card: PatientCard) {
  const next = { ...card, updatedAt: Date.now() };
  const cards = getCards();
  commit(
    cards.some(c => c.id === card.id)
      ? cards.map(c => (c.id === card.id ? next : c))
      : [...cards, next],
    new Map([[card.id, next]])
  );
}

/** Returns the card as it was before the update, for undo */
export function updateCard(
  id: string,
  patch: Partial<PatientCard> | ((card: PatientCard) => Partial<PatientCard>)
): PatientCard | undefined {
  const prev = getCard(id);
  if (!prev) return undefined;
  const next: PatientCard = {
    ...prev,
    ...(typeof patch === 'function' ? patch(prev) : patch),
    updatedAt: Date.now(),
  };
  commit(
    getCards().map(c => (c.id === id ? next : c)),
    new Map([[id, next]])
  );
  return prev;
}

/** Returns the deleted card, for undo */
export function deleteCard(id: string): PatientCard | undefined {
  const prev = getCard(id);
  if (!prev) return undefined;
  commit(
    getCards().filter(c => c.id !== id),
    new Map([[id, null]])
  );
  return prev;
}

export function setBed(id: string, bed: number | null) {
  return updateCard(id, {
    bed,
    bedAssignedAt: bed === null ? null : Date.now(),
  });
}

export function admitConsult(id: string) {
  return updateCard(id, card => {
    const location = card.location.trim();
    return {
      status: 'inhouse',
      info: location
        ? `From ${location}${card.info ? `\n${card.info}` : ''}`
        : card.info,
      bed: null,
      bedAssignedAt: null,
      admissionDate: todayString(),
      dischargeDate: null,
      dischargedAt: null,
      plannedDischarge: false,
      pinned: false,
      disposition: null,
      rejectedAt: null,
    };
  });
}

export function rejectConsult(id: string) {
  return updateCard(id, { status: 'rejected', rejectedAt: Date.now() });
}

export function restoreConsult(id: string) {
  return updateCard(id, { status: 'consult', rejectedAt: null });
}

export function dischargePatient(id: string) {
  return updateCard(id, {
    status: 'discharged',
    dischargeDate: todayString(),
    dischargedAt: Date.now(),
    plannedDischarge: false,
    pinned: false,
  });
}

export function readmitPatient(id: string) {
  return updateCard(id, {
    status: 'inhouse',
    bed: null,
    bedAssignedAt: null,
    admissionDate: todayString(),
    dischargeDate: null,
    dischargedAt: null,
    disposition: null,
    plannedDischarge: false,
    pinned: false,
  });
}

function updateTasks(cardId: string, update: (tasks: Task[]) => Task[]) {
  updateCard(cardId, card => ({ tasks: update(card.tasks) }));
}

export function addTask(cardId: string, text: string) {
  const trimmed = text.trim();
  if (!trimmed) return;
  updateTasks(cardId, tasks => [
    ...tasks,
    {
      id: generateId(),
      text: trimmed,
      createdAt: Date.now(),
      completedAt: null,
    },
  ]);
}

export function updateTask(
  cardId: string,
  taskId: string,
  patch: Partial<Task>
) {
  updateTasks(cardId, tasks =>
    tasks.map(t => (t.id === taskId ? { ...t, ...patch } : t))
  );
}

export function toggleTask(cardId: string, taskId: string) {
  updateTasks(cardId, tasks =>
    tasks.map(t =>
      t.id === taskId
        ? { ...t, completedAt: t.completedAt === null ? Date.now() : null }
        : t
    )
  );
}

export function removeTask(cardId: string, taskId: string) {
  updateTasks(cardId, tasks => tasks.filter(t => t.id !== taskId));
}

/** Adds new cards and replaces local ones only where the import is newer */
export function mergeCards(imported: PatientCard[]) {
  const byId = new Map(getCards().map(c => [c.id, c]));
  const writes = new Map<string, PatientCard>();
  let added = 0;
  let updated = 0;
  for (const card of imported) {
    const local = byId.get(card.id);
    if (!local) added++;
    else if (card.updatedAt > local.updatedAt) updated++;
    else continue;
    byId.set(card.id, card);
    writes.set(card.id, card);
  }
  if (writes.size > 0) commit([...byId.values()], writes);
  return { added, updated };
}

/** Deletes discharged and rejected cards older than `days` */
export function purgeOldCards(days: number) {
  const cutoff = Date.now() - days * 864e5;
  const stale = getCards().filter(
    c =>
      (c.status === 'discharged' && (c.dischargedAt ?? c.updatedAt) < cutoff) ||
      (c.status === 'rejected' && (c.rejectedAt ?? c.updatedAt) < cutoff)
  );
  if (stale.length === 0) return;
  const ids = new Set(stale.map(c => c.id));
  commit(
    getCards().filter(c => !ids.has(c.id)),
    new Map(stale.map(c => [c.id, null]))
  );
}

export function deleteAllCards() {
  commit([], new Map(getCards().map(c => [c.id, null])));
}

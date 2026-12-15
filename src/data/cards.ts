import { openDB, type IDBPDatabase } from 'idb';
import { useSyncExternalStore } from 'react';
import { z } from 'zod';

// ── Model ─────────────────────────────────────────────────────────────────────

export const CardStatuses = [
  'consult',
  'rejected',
  'inhouse',
  'discharged',
] as const;
export type CardStatus = (typeof CardStatuses)[number];

export const Dispositions = ['stepdown', 'transfer', 'death'] as const;
export type Disposition = (typeof Dispositions)[number];

export const DispositionLabels: Record<Disposition, string> = {
  stepdown: 'Stepped down',
  transfer: 'Transferred',
  death: 'Death',
};

const TaskSchema = z.object({
  id: z.string(),
  text: z.string().catch(''),
  createdAt: z.number().catch(0),
  completedAt: z.number().nullable().catch(null),
});
export type Task = z.infer<typeof TaskSchema>;

/** Calendar date in local time, formatted as YYYY-MM-DD */
const DateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const PatientCardSchema = z.object({
  id: z.string(),
  status: z.enum(CardStatuses).catch('inhouse'),
  /** Free text patient location while in Consults (ward + bed or ID) */
  location: z.string().catch(''),
  info: z.string().catch(''),
  tasks: z.array(TaskSchema).catch([]),
  bed: z.number().int().nullable().catch(null),
  /** When the bed number was last assigned, used to resolve bed conflicts */
  bedAssignedAt: z.number().nullable().catch(null),
  admissionDate: DateString.nullable().catch(null),
  dischargeDate: DateString.nullable().catch(null),
  /** Timestamp of discharge, used for sorting and auto-purge */
  dischargedAt: z.number().nullable().catch(null),
  plannedDischarge: z.boolean().catch(false),
  pinned: z.boolean().catch(false),
  disposition: z.enum(Dispositions).nullable().catch(null),
  /** When the consult was received */
  consultAt: z.number().nullable().catch(null),
  rejectedAt: z.number().nullable().catch(null),
  createdAt: z.number().catch(0),
  updatedAt: z.number().catch(0),
});
export type PatientCard = z.infer<typeof PatientCardSchema>;

export function generateId(): string {
  // crypto.randomUUID is unavailable in insecure contexts (e.g. LAN dev server)
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ── Dates ─────────────────────────────────────────────────────────────────────

export function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayString(): string {
  return toDateString(new Date());
}

function dateStringToUTC(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Calendar days in ICU, counting the admission day as day 1 */
export function icuDays(admission: string, until: string): number {
  return (
    Math.round((dateStringToUTC(until) - dateStringToUTC(admission)) / 864e5) +
    1
  );
}

export function cardIcuDays(
  card: PatientCard,
  today = todayString()
): number | null {
  if (!card.admissionDate) return null;
  const until =
    card.status === 'discharged' && card.dischargeDate
      ? card.dischargeDate
      : today;
  return icuDays(card.admissionDate, until);
}

export function formatDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
}

/** Compact relative time, e.g. "5m", "3h", "2d" */
export function formatAgo(time: number, now = Date.now()): string {
  const mins = Math.max(0, Math.floor((now - time) / 60_000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

// ── Labels ────────────────────────────────────────────────────────────────────

export function cardLabel(card: PatientCard): string {
  switch (card.status) {
    case 'consult':
    case 'rejected':
      return card.location.trim() || 'Consult';
    case 'inhouse':
    case 'discharged':
      return card.bed === null ? 'Bed ?' : `Bed ${card.bed}`;
  }
}

export function cardSnippet(card: PatientCard): string {
  return (
    card.info
      .split('\n')
      .map(l => l.trim())
      .find(l => l.length > 0) ?? ''
  );
}

export const StatusLabels: Record<CardStatus, string> = {
  consult: 'Consult',
  rejected: 'Rejected',
  inhouse: 'In-house',
  discharged: 'Discharged',
};

export const StatusRoutes = {
  consult: '/consults',
  rejected: '/consults',
  inhouse: '/inhouse',
  discharged: '/discharged',
} as const satisfies Record<CardStatus, string>;

// ── Sorting ───────────────────────────────────────────────────────────────────

/**
 * In-house order: cards without a bed (e.g. just admitted) first, then pinned
 * cards, then the rest. Within each group, sort by bed number. For duplicate
 * bed numbers, the most recent assignment comes first.
 */
export function sortInhouse(cards: PatientCard[]): PatientCard[] {
  const rank = (c: PatientCard) => (c.bed === null ? 0 : c.pinned ? 1 : 2);
  return [...cards].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.bed ?? 0) - (b.bed ?? 0) ||
      (b.bedAssignedAt ?? b.createdAt) - (a.bedAssignedAt ?? a.createdAt)
  );
}

/**
 * IDs of in-house cards whose bed number is invalid because a newer
 * assignment took the same bed.
 */
export function findInvalidBeds(cards: PatientCard[]): Set<string> {
  const latest = new Map<number, PatientCard>();
  for (const c of cards) {
    if (c.status !== 'inhouse' || c.bed === null) continue;
    const prev = latest.get(c.bed);
    if (
      !prev ||
      (c.bedAssignedAt ?? c.createdAt) > (prev.bedAssignedAt ?? prev.createdAt)
    ) {
      latest.set(c.bed, c);
    }
  }
  const invalid = new Set<string>();
  for (const c of cards) {
    if (c.status !== 'inhouse' || c.bed === null) continue;
    if (latest.get(c.bed)?.id !== c.id) invalid.add(c.id);
  }
  return invalid;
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

// ── Store ─────────────────────────────────────────────────────────────────────

const DB_NAME = 'kardex';
const STORE = 'cards';

let dbPromise: Promise<IDBPDatabase> | null = null;
function getDB() {
  dbPromise ??= openDB(DB_NAME, 1, {
    upgrade(db) {
      db.createObjectStore(STORE, { keyPath: 'id' });
    },
  });
  return dbPromise;
}

let cards: PatientCard[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach(l => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Pending writes: card to put, or null to delete */
const pending = new Map<string, PatientCard | null>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

const channel =
  typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('kardex-cards')
    : null;

/** Writes currently being saved */
let inflight = new Map<string, PatientCard | null>();

async function flush() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (pending.size === 0) return;
  const entries = new Map(pending);
  pending.clear();
  inflight = new Map([...inflight, ...entries]);
  try {
    const db = await getDB();
    const tx = db.transaction(STORE, 'readwrite');
    for (const [id, card] of entries) {
      if (card) void tx.store.put(card);
      else void tx.store.delete(id);
    }
    await tx.done;
    channel?.postMessage('changed');
  } catch (e) {
    console.error('Failed to save cards', e);
    // Re-queue failed writes unless newer ones have been queued since
    for (const [id, card] of entries) {
      if (!pending.has(id)) pending.set(id, card);
    }
    flushTimer ??= setTimeout(() => void flush(), 2000);
  } finally {
    for (const [id, card] of entries) {
      if (inflight.get(id) === card) inflight.delete(id);
    }
  }
}

function scheduleFlush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => void flush(), 250);
}

function commit(next: PatientCard[], changed: Map<string, PatientCard | null>) {
  cards = next;
  for (const [id, card] of changed) pending.set(id, card);
  scheduleFlush();
  emit();
}

async function readAll(): Promise<PatientCard[]> {
  const db = await getDB();
  const raw: unknown[] = await db.getAll(STORE);
  const result: PatientCard[] = [];
  for (const item of raw) {
    const parsed = PatientCardSchema.safeParse(item);
    if (parsed.success) result.push(parsed.data);
  }
  return result;
}

async function reload() {
  try {
    const fromDb = await readAll();
    // Overlay local writes that haven't reached the database yet
    const byId = new Map(fromDb.map(c => [c.id, c]));
    for (const [id, card] of [...inflight, ...pending]) {
      if (card) byId.set(id, card);
      else byId.delete(id);
    }
    cards = [...byId.values()];
  } catch (e) {
    console.error('Failed to load cards', e);
  }
  loaded = true;
  emit();
}

export const cardsReady: Promise<void> = reload();

channel?.addEventListener('message', () => void reload());

if (typeof window !== 'undefined') {
  const flushNow = () => void flush();
  window.addEventListener('pagehide', flushNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushNow();
  });
  // Ask the browser not to evict patient data under storage pressure
  void navigator.storage?.persist?.().catch(() => {});
}

export function getCards() {
  return cards;
}

export function getCard(id: string) {
  return cards.find(c => c.id === id);
}

export function useCards(): PatientCard[] {
  return useSyncExternalStore(subscribe, getCards);
}

export function useCardsLoaded(): boolean {
  return useSyncExternalStore(subscribe, () => loaded);
}

// ── Mutations ─────────────────────────────────────────────────────────────────

export function newCard(
  status: CardStatus,
  init: Partial<PatientCard> = {}
): PatientCard {
  const now = Date.now();
  const today = todayString();
  return {
    id: generateId(),
    status,
    location: '',
    info: '',
    tasks: [],
    bed: null,
    bedAssignedAt: null,
    admissionDate:
      status === 'inhouse' || status === 'discharged' ? today : null,
    dischargeDate: status === 'discharged' ? today : null,
    dischargedAt: status === 'discharged' ? now : null,
    plannedDischarge: false,
    pinned: false,
    disposition: null,
    consultAt: status === 'consult' || status === 'rejected' ? now : null,
    rejectedAt: status === 'rejected' ? now : null,
    createdAt: now,
    updatedAt: now,
    ...init,
  };
}

export function addCard(card: PatientCard) {
  commit([...cards, card], new Map([[card.id, card]]));
}

/** Writes a full card snapshot (e.g. for undo), marking it as just modified */
export function putCard(card: PatientCard) {
  const next = { ...card, updatedAt: Date.now() };
  const exists = cards.some(c => c.id === card.id);
  commit(
    exists ? cards.map(c => (c.id === card.id ? next : c)) : [...cards, next],
    new Map([[card.id, next]])
  );
}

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
    cards.map(c => (c.id === id ? next : c)),
    new Map([[id, next]])
  );
  return prev;
}

export function deleteCard(id: string): PatientCard | undefined {
  const prev = getCard(id);
  if (!prev) return undefined;
  commit(
    cards.filter(c => c.id !== id),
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

// Flow transitions. Each returns the previous snapshot for undo.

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

// Tasks

export function addTask(cardId: string, text: string) {
  const trimmed = text.trim();
  if (!trimmed) return;
  updateCard(cardId, card => ({
    tasks: [
      ...card.tasks,
      {
        id: generateId(),
        text: trimmed,
        createdAt: Date.now(),
        completedAt: null,
      },
    ],
  }));
}

export function updateTask(
  cardId: string,
  taskId: string,
  patch: Partial<Task>
) {
  updateCard(cardId, card => ({
    tasks: card.tasks.map(t => (t.id === taskId ? { ...t, ...patch } : t)),
  }));
}

export function toggleTask(cardId: string, taskId: string) {
  updateCard(cardId, card => ({
    tasks: card.tasks.map(t =>
      t.id === taskId
        ? { ...t, completedAt: t.completedAt === null ? Date.now() : null }
        : t
    ),
  }));
}

export function removeTask(cardId: string, taskId: string) {
  updateCard(cardId, card => ({
    tasks: card.tasks.filter(t => t.id !== taskId),
  }));
}

// Bulk operations

/** Merges imported cards; for matching IDs, the most recently modified wins */
export function mergeCards(imported: PatientCard[]): {
  added: number;
  updated: number;
} {
  const byId = new Map(cards.map(c => [c.id, c]));
  const changed = new Map<string, PatientCard>();
  let added = 0;
  let updated = 0;
  for (const card of imported) {
    const local = byId.get(card.id);
    if (!local) added++;
    else if (card.updatedAt > local.updatedAt) updated++;
    else continue;
    byId.set(card.id, card);
    changed.set(card.id, card);
  }
  if (changed.size > 0) commit([...byId.values()], changed);
  return { added, updated };
}

/** Deletes discharged and rejected cards older than the given number of days */
export function purgeOldCards(days: number): number {
  const cutoff = Date.now() - days * 864e5;
  const stale = cards.filter(
    c =>
      (c.status === 'discharged' && (c.dischargedAt ?? c.updatedAt) < cutoff) ||
      (c.status === 'rejected' && (c.rejectedAt ?? c.updatedAt) < cutoff)
  );
  if (stale.length === 0) return 0;
  const ids = new Set(stale.map(c => c.id));
  commit(
    cards.filter(c => !ids.has(c.id)),
    new Map(stale.map(c => [c.id, null]))
  );
  return stale.length;
}

export function deleteAllCards() {
  commit([], new Map(cards.map(c => [c.id, null])));
}

export async function flushCards() {
  await flush();
}

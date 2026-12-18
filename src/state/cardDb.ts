import { openDB } from 'idb';
import { PatientCardSchema, type PatientCard } from '../model/card';

/** A card to save, or `null` to delete it */
export type CardWrite = PatientCard | null;

const DB_NAME = 'kardex';
const STORE = 'cards';
const WRITE_DELAY = 250;
const RETRY_DELAY = 2000;

const dbPromise = openDB(DB_NAME, 1, {
  upgrade(db) {
    db.createObjectStore(STORE, { keyPath: 'id' });
  },
});

const channel =
  typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('kardex-cards')
    : null;

const pending = new Map<string, CardWrite>();
const inflight = new Map<string, CardWrite>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Saves queued writes now */
export async function flushWrites() {
  clearTimeout(timer);
  if (pending.size === 0) return;
  const batch = new Map(pending);
  pending.clear();
  for (const [id, card] of batch) inflight.set(id, card);
  try {
    const tx = (await dbPromise).transaction(STORE, 'readwrite');
    for (const [id, card] of batch) {
      void (card ? tx.store.put(card) : tx.store.delete(id));
    }
    await tx.done;
    channel?.postMessage('changed');
  } catch (e) {
    console.error('Failed to save cards', e);
    for (const [id, card] of batch) {
      if (!pending.has(id)) pending.set(id, card);
    }
    timer = setTimeout(() => void flushWrites(), RETRY_DELAY);
  } finally {
    for (const [id, card] of batch) {
      if (inflight.get(id) === card) inflight.delete(id);
    }
  }
}

/** Queues writes; they are batched and saved shortly after */
export function queueWrites(writes: Map<string, CardWrite>) {
  for (const [id, card] of writes) pending.set(id, card);
  clearTimeout(timer);
  timer = setTimeout(() => void flushWrites(), WRITE_DELAY);
}

/** All saved cards, with writes that haven't been saved yet applied on top */
export async function readCards(): Promise<PatientCard[]> {
  const raw: unknown[] = await (await dbPromise).getAll(STORE);
  const byId = new Map<string, PatientCard>();
  for (const item of raw) {
    const parsed = PatientCardSchema.safeParse(item);
    if (parsed.success) byId.set(parsed.data.id, parsed.data);
  }
  for (const [id, card] of [...inflight, ...pending]) {
    if (card) byId.set(id, card);
    else byId.delete(id);
  }
  return [...byId.values()];
}

/** Called when another tab saves cards */
export function onExternalChange(listener: () => void) {
  channel?.addEventListener('message', listener);
}

window.addEventListener('pagehide', () => void flushWrites());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void flushWrites();
});
void navigator.storage?.persist?.().catch(() => {});

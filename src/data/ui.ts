import { useSyncExternalStore } from 'react';

function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T) => {
      value = next;
      listeners.forEach(l => l());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

function useStore<T>(store: ReturnType<typeof createStore<T>>) {
  return useSyncExternalStore(store.subscribe, store.get);
}

// ── Clock ─────────────────────────────────────────────────────────────────────

const minuteStore = createStore(Math.floor(Date.now() / 60_000) * 60_000);
if (typeof window !== 'undefined') {
  const tick = () => {
    const now = Math.floor(Date.now() / 60_000) * 60_000;
    if (now !== minuteStore.get()) minuteStore.set(now);
  };
  setInterval(tick, 15_000);
  document.addEventListener('visibilitychange', tick);
}

/** Current time, updated every minute (keeps day counts and ages fresh) */
export function useMinute() {
  return useStore(minuteStore);
}

// ── Undo toast ────────────────────────────────────────────────────────────────

export interface Toast {
  key: number;
  message: string;
  onUndo?: () => void;
}

const UNDO_TIMEOUT = 5000;
const toastStore = createStore<Toast | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let toastKey = 0;

export function showToast(message: string, onUndo?: () => void) {
  if (toastTimer) clearTimeout(toastTimer);
  toastStore.set({ key: ++toastKey, message, onUndo });
  toastTimer = setTimeout(() => toastStore.set(null), UNDO_TIMEOUT);
}

export function dismissToast() {
  if (toastTimer) clearTimeout(toastTimer);
  toastStore.set(null);
}

export function useToast() {
  return useStore(toastStore);
}

// ── Card focus (jump to card) ─────────────────────────────────────────────────

export interface CardFocus {
  id: string;
  /** Start editing the card (used for newly created cards) */
  edit: boolean;
}

const focusStore = createStore<CardFocus | null>(null);

/** Requests that the card with this ID is scrolled into view and highlighted */
export function requestCardFocus(id: string, edit = false) {
  focusStore.set({ id, edit });
}

export function clearCardFocus() {
  focusStore.set(null);
}

export function useCardFocus() {
  return useStore(focusStore);
}

// ── Rejected consults accordion ───────────────────────────────────────────────

const rejectedOpenStore = createStore(false);

export function setRejectedOpen(open: boolean) {
  rejectedOpenStore.set(open);
}

export function useRejectedOpen() {
  return useStore(rejectedOpenStore);
}

// ── Overview bed map ──────────────────────────────────────────────────────────

const overviewMapStore = createStore(false);

export function setOverviewMapOpen(open: boolean) {
  overviewMapStore.set(open);
}

export function useOverviewMapOpen() {
  return useStore(overviewMapStore);
}

// ── Quick transfer dialog ─────────────────────────────────────────────────────

/** cardIds = null: choose tabs to transfer; otherwise transfer those cards */
export interface TransferRequest {
  cardIds: string[] | null;
}

const transferStore = createStore<TransferRequest | null>(null);

export function openTransfer(cardIds: string[] | null = null) {
  transferStore.set({ cardIds });
}

export function closeTransfer() {
  transferStore.set(null);
}

export function useTransferRequest() {
  return useStore(transferStore);
}

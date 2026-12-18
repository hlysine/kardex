import { atom } from 'jotai';
import { toDateString } from '../model/dates';
import { store } from './store';

function currentMinute() {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

const clockAtom = atom(currentMinute());
clockAtom.onMount = set => {
  const tick = () => set(currentMinute());
  tick();
  const interval = setInterval(tick, 15_000);
  document.addEventListener('visibilitychange', tick);
  return () => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', tick);
  };
};

/** Current time, updated every minute while subscribed */
export const nowAtom = atom(get => get(clockAtom));

/** Today's local date (YYYY-MM-DD), updated at midnight while subscribed */
export const todayAtom = atom(get => toDateString(new Date(get(nowAtom))));

interface Toast {
  key: number;
  message: string;
  onUndo?: () => void;
}

const TOAST_DURATION = 5000;

export const toastAtom = atom<Toast | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | undefined;
let toastKey = 0;

export function showToast(message: string, onUndo?: () => void) {
  clearTimeout(toastTimer);
  store.set(toastAtom, { key: ++toastKey, message, onUndo });
  toastTimer = setTimeout(() => store.set(toastAtom, null), TOAST_DURATION);
}

export function dismissToast() {
  clearTimeout(toastTimer);
  store.set(toastAtom, null);
}

export const cardFocusAtom = atom<{ id: string; edit: boolean } | null>(null);

/**
 * Scrolls to and highlights a card once it renders, which may be after a tab
 * change. With `edit`, also focuses its first text field.
 */
export function requestCardFocus(id: string, edit = false) {
  store.set(cardFocusAtom, { id, edit });
}

export const rejectedOpenAtom = atom(false);

export const overviewMapOpenAtom = atom(false);

/** `cardIds: null` lets the user choose tabs to transfer */
export const transferRequestAtom = atom<{ cardIds: string[] | null } | null>(
  null
);

export function openTransfer(cardIds: string[] | null = null) {
  store.set(transferRequestAtom, { cardIds });
}

export function closeTransfer() {
  store.set(transferRequestAtom, null);
}

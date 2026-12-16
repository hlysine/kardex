import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

// Registered once for the whole app; components subscribe to the result.
let needRefresh = false;
const listeners = new Set<() => void>();

const updateSW = registerSW({
  onNeedRefresh() {
    needRefresh = true;
    listeners.forEach(l => l());
  },
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True when a new version has been downloaded and is waiting */
export function useNeedRefresh() {
  return useSyncExternalStore(subscribe, () => needRefresh);
}

/** Activates the waiting service worker and reloads */
export async function applyUpdate() {
  const newLocation = `${window.location.origin}${window.location.pathname}`;
  window.history.pushState(null, '', newLocation);
  await updateSW(true);
}

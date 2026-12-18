import { atom } from 'jotai';
import { registerSW } from 'virtual:pwa-register';
import { store } from './store';

/** A new version is installed and waiting to take over */
export const needRefreshAtom = atom(false);

const updateSW = registerSW({
  onNeedRefresh: () => store.set(needRefreshAtom, true),
});

/** Activates the waiting version and reloads the page */
export async function applyUpdate() {
  // Reloading must not repeat a URL with side effects, such as /import?id=
  window.history.pushState(
    null,
    '',
    `${window.location.origin}${window.location.pathname}`
  );
  await updateSW(true);
}

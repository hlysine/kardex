import type { AnyRouter } from '@tanstack/react-router';

// Launch Handler API, not yet in TypeScript's DOM lib
interface LaunchParams {
  readonly targetURL?: string;
}

interface LaunchQueue {
  setConsumer(consumer: (launchParams: LaunchParams) => void): void;
}

declare global {
  interface Window {
    launchQueue?: LaunchQueue;
  }
}

/**
 * With `launch_handler.client_mode: 'focus-existing'`, opening a link to the
 * installed app focuses the running window instead of reloading it. This
 * routes those launches client-side.
 */
export function setupLaunchQueue(router: AnyRouter) {
  window.launchQueue?.setConsumer(({ targetURL }) => {
    if (!targetURL) return;
    const url = new URL(targetURL, window.location.origin);
    if (url.origin !== window.location.origin) return;
    // On a cold start the browser has already loaded the target URL
    if (url.href === window.location.href) return;
    void router.navigate({ href: url.pathname + url.search + url.hash });
  });
}

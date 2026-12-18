/// <reference lib="webworker" />
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import {
  addPlugins,
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import type { WorkboxPlugin } from 'workbox-core';

declare const self: ServiceWorkerGlobalScope;

const manifest = self.__WB_MANIFEST;

const entryScripts = manifest
  .map(e => (typeof e === 'string' ? e : e.url))
  .filter(url => /^assets\/index-[^/]+\.js$/.test(url));

/**
 * Fails the update install, keeping the current version running, when a
 * response would break the app if cached: the host's SPA fallback page served
 * for a missing asset, or a stale index.html from another build (e.g. from a
 * CDN edge) that points to deleted scripts.
 */
const validateResponses: WorkboxPlugin = {
  cacheWillUpdate: async ({ request, response }) => {
    if (response.status !== 200) return null;
    const path = new URL(request.url).pathname;
    const isPage = path === '/' || path.endsWith('.html');

    if (!isPage) {
      // Only HTML is rejected because hosts label other types inconsistently
      if (response.headers.get('content-type')?.includes('text/html')) {
        console.warn(`[sw] rejected ${path}: got an HTML page instead`);
        return null;
      }
      return response;
    }

    const html = await response.clone().text();
    const stale = entryScripts.find(src => !html.includes(src));
    if (stale) {
      console.warn(`[sw] rejected ${path}: does not reference ${stale}`);
      return null;
    }
    return response;
  },
};

addPlugins([validateResponses]);
precacheAndRoute(manifest);
cleanupOutdatedCaches();

registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), {
    denylist: [/^\/\.vite/],
  })
);

for (const [pattern, cacheName] of [
  [/^https:\/\/fonts\.googleapis\.com\/.*/i, 'google-fonts-cache'],
  [/^https:\/\/fonts\.gstatic\.com\/.*/i, 'gstatic-fonts-cache'],
] as const) {
  registerRoute(
    pattern,
    new CacheFirst({
      cacheName,
      plugins: [
        new ExpirationPlugin({
          maxEntries: 10,
          maxAgeSeconds: 60 * 60 * 24 * 365,
        }),
        new CacheableResponsePlugin({ statuses: [0, 200] }),
      ],
    })
  );
}

// Sent by registerSW's updateSW(true)
self.addEventListener('message', event => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

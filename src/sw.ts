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

/** Hashed entry scripts the new index.html must reference */
const entryScripts = manifest
  .map(e => (typeof e === 'string' ? e : e.url))
  .filter(url => /^assets\/index-[^/]+\.js$/.test(url));

/**
 * Rejects responses that would break the app if cached, which makes the
 * update fail to install so the current version keeps working and the
 * browser retries later:
 * - a static host's SPA fallback (index.html with status 200) returned for a
 *   missing script or stylesheet, e.g. while a deploy propagates
 * - a stale index.html (from a CDN edge) that points to scripts from a
 *   different build, which may already be deleted
 */
const validateResponses: WorkboxPlugin = {
  cacheWillUpdate: async ({ request, response }) => {
    if (response.status !== 200) return null;
    const path = new URL(request.url).pathname;
    const isPage = path === '/' || path.endsWith('.html');

    if (!isPage) {
      // Only HTML is treated as wrong: hosts label other files inconsistently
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

// The app asks the waiting worker to take over when the user taps update
self.addEventListener('message', event => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

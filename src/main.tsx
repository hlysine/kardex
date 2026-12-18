import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider, createRouter } from '@tanstack/react-router';
import './index.css';

// Import the generated route tree
import { routeTree } from './routeTree.gen';
import { setupLaunchQueue } from './utils/launchQueue';

// The app started, so any earlier load-failure recovery worked
sessionStorage.removeItem('kardex-recovery');

// A lazy chunk (e.g. Settings, scanner) failed to load, usually because a
// newer deploy removed it: recover the same way as a failed initial load
window.addEventListener('vite:preloadError', event => {
  event.preventDefault();
  (window as Window & { __kardexRecover?: () => void }).__kardexRecover?.();
});

// Create a new router instance
const router = createRouter({
  routeTree,
  defaultPreload: 'viewport',
  defaultPreloadDelay: 10,
});

// Navigate client-side when the installed PWA is relaunched
// (launch_handler.client_mode: 'focus-existing')
setupLaunchQueue(router);

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

// Render the app
const rootElement = document.getElementById('root')!;
if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>
  );
}

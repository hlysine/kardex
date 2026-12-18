import { RouterProvider, createRouter } from '@tanstack/react-router';
import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { routeTree } from './routeTree.gen';
import { setupLaunchQueue } from './utils/launchQueue';

sessionStorage.removeItem('kardex-recovery');

// A lazily loaded chunk is missing, usually because a newer deploy removed it
window.addEventListener('vite:preloadError', event => {
  event.preventDefault();
  (window as Window & { __kardexRecover?: () => void }).__kardexRecover?.();
});

const router = createRouter({
  routeTree,
  defaultPreload: 'viewport',
  defaultPreloadDelay: 10,
});

setupLaunchQueue(router);

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);

import {
  createRootRoute,
  Outlet,
  useRouterState,
} from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import { useAtomValue } from 'jotai';
import { lazy, Suspense, useEffect, useState } from 'react';
import { FaArrowLeft, FaCog } from 'react-icons/fa';
import { MdQrCodeScanner } from 'react-icons/md';
import MouseDownLink from '../components/MouseDownLink';
import PWAPrompt from '../components/PWAPrompt';
import QuickTransferDialog from '../components/QuickTransferDialog';
import ThemeToggle, { ThemeApplier } from '../components/ThemeToggle';
import UndoToast from '../components/UndoToast';
import {
  cardsReady,
  consultCardsAtom,
  inhouseCardsAtom,
  openTaskCountAtom,
  purgeOldCards,
} from '../state/cards';
import { needRefreshAtom } from '../state/pwa';
import { useSetting } from '../state/settings';
import { cn } from '../utils/uiUtils';
import { tabs, type Tab } from './-tabs';

const HEADER_ROUTES = ['/overview', '/settings', '/import'];

const QrScanDialog = lazy(() => import('../components/QrScanDialog'));

function Dock() {
  const pathname = useRouterState({ select: s => s.location.pathname });
  const needRefresh = useAtomValue(needRefreshAtom);
  const counts: Partial<Record<Tab['to'], { n: number; className: string }>> = {
    '/consults': {
      n: useAtomValue(consultCardsAtom).length,
      className: 'badge-info',
    },
    '/inhouse': {
      n: useAtomValue(inhouseCardsAtom).length,
      className: 'badge-primary',
    },
    '/overview': {
      n: useAtomValue(openTaskCountAtom),
      className: 'badge-accent',
    },
  };

  useEffect(() => {
    const tab = tabs.find(tab => pathname.startsWith(tab.to));
    document.title = tab ? `Kardex - ${tab.name}` : 'Kardex';
  }, [pathname]);

  return (
    <div className="dock static">
      {tabs.map(tab => {
        const count = counts[tab.to];
        return (
          <MouseDownLink
            key={tab.name}
            to={tab.to}
            className={cn(
              pathname.startsWith(tab.to) && 'dock-active',
              'relative'
            )}
          >
            <tab.icon className="size-5" />
            <span className="dock-label">{tab.name}</span>
            {tab.to === '/overview' && needRefresh && (
              <span
                className="status status-warning size-2.5 absolute top-1.5 right-1/2 mr-3"
                aria-label="Update available"
              />
            )}
            {count && count.n > 0 && (
              <span
                className={cn(
                  'badge badge-xs absolute top-1 left-1/2 ml-2 tabular-nums',
                  count.className
                )}
              >
                {count.n}
              </span>
            )}
          </MouseDownLink>
        );
      })}
    </div>
  );
}

function AutoPurge() {
  const [purgeDays] = useSetting('purgeDays');
  useEffect(() => {
    if (purgeDays === null) return;
    const purge = () => void cardsReady.then(() => purgeOldCards(purgeDays));
    purge();
    const interval = setInterval(purge, 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [purgeDays]);
  return null;
}

function ScanButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-square"
        onClick={() => setOpen(true)}
        aria-label="Scan transfer QR code"
        title="Scan transfer QR code"
      >
        <MdQrCodeScanner className="h-6 w-6" />
      </button>
      {open && (
        <Suspense fallback={null}>
          <QrScanDialog onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}

function Header() {
  const pathname = useRouterState({ select: s => s.location.pathname });
  if (!HEADER_ROUTES.some(r => pathname.startsWith(r))) return null;
  const inSettings = pathname.startsWith('/settings');
  return (
    <nav className="navbar min-h-0 py-1 pt-[max(0.25rem,env(safe-area-inset-top))] bg-base-300 shadow-sm justify-between z-10">
      <MouseDownLink to="/" className="btn btn-ghost text-xl">
        <img src="/logo.svg" alt="Logo" className="h-8 mr-2" />
        Kardex
      </MouseDownLink>
      <div className="flex gap-1 items-center">
        <PWAPrompt />
        {!pathname.startsWith('/import') && <ScanButton />}
        <ThemeToggle />
        <MouseDownLink
          to={inSettings ? '/overview' : '/settings'}
          className="btn btn-ghost btn-square"
          aria-label={inSettings ? 'Back to Overview' : 'Settings'}
          title={inSettings ? 'Back to Overview' : 'Settings'}
        >
          {inSettings ? (
            <FaArrowLeft className="h-6 w-6" />
          ) : (
            <FaCog className="h-6 w-6" />
          )}
        </MouseDownLink>
      </div>
    </nav>
  );
}

export const Route = createRootRoute({
  component: () => (
    <div className="w-full h-full flex flex-col">
      <Header />
      <main className="flex-1 relative flex flex-col min-h-0">
        <Outlet />
        <UndoToast />
      </main>
      <Dock />
      <QuickTransferDialog />
      <AutoPurge />
      <ThemeApplier />
      <TanStackRouterDevtools />
    </div>
  ),
});

import {
  createRootRoute,
  Outlet,
  useRouterState,
} from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import { lazy, Suspense, useEffect, useState } from 'react';
import { FaCog } from 'react-icons/fa';
import { MdQrCodeScanner } from 'react-icons/md';
import PWAPrompt from '../components/PWAPrompt';
import ThemeToggle, { ThemeApplier } from '../components/ThemeToggle';
import MouseDownLink from '../components/MouseDownLink';
import UndoToast from '../components/UndoToast';
import QuickTransferDialog from '../components/QuickTransferDialog';
import { useSettings } from '../components/SettingsContext';
import { cardsReady, purgeOldCards, useCards } from '../data/cards';
import { cn } from '../utils/uiUtils';
import { useNeedRefresh } from '../utils/pwa';
import { tabs, type Tab } from './-tabs';

function Dock() {
  const location = useRouterState({ select: state => state.location });
  const cards = useCards();
  const needRefresh = useNeedRefresh();
  const counts: Partial<Record<Tab['to'], { n: number; className: string }>> = {
    '/consults': {
      n: cards.filter(c => c.status === 'consult').length,
      className: 'badge-info',
    },
    '/inhouse': {
      n: cards.filter(c => c.status === 'inhouse').length,
      className: 'badge-primary',
    },
  };

  useEffect(() => {
    const tab = tabs.find(tab => location.pathname.startsWith(tab.to));
    document.title = tab ? `Kardex - ${tab.name}` : 'Kardex';
  }, [location]);

  return (
    <div className="dock static">
      {tabs.map(tab => (
        <MouseDownLink
          key={tab.name}
          to={tab.to}
          className={cn(
            location.pathname.startsWith(tab.to) && 'dock-active',
            'relative'
          )}
        >
          <tab.icon className="size-5" />
          <span className="dock-label">{tab.name}</span>
          {tab.to === '/overview' && needRefresh && (
            <span
              className="status status-warning size-2.5 absolute top-1.5 left-1/2 ml-2.5"
              aria-label="Update available"
            />
          )}
          {(counts[tab.to]?.n ?? 0) > 0 && (
            <span
              className={cn(
                'badge badge-xs absolute top-1 left-1/2 ml-2 tabular-nums',
                counts[tab.to]?.className
              )}
            >
              {counts[tab.to]?.n}
            </span>
          )}
        </MouseDownLink>
      ))}
    </div>
  );
}

function AutoPurge() {
  const [purgeDays] = useSettings('purgeDays');
  useEffect(() => {
    if (purgeDays === null) return;
    const purge = () => void cardsReady.then(() => purgeOldCards(purgeDays));
    purge();
    const interval = setInterval(purge, 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [purgeDays]);
  return null;
}

/** Only Overview and Settings have a header; other tabs use the full height */
const HEADER_ROUTES = ['/overview', '/settings', '/import'];

// Camera scanner and its decoder load only when first opened
const QrScanDialog = lazy(() => import('../components/QrScanDialog'));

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
  return (
    <nav className="navbar min-h-0 py-1 pt-[max(0.25rem,env(safe-area-inset-top))] bg-base-300 shadow-sm justify-between z-10">
      <MouseDownLink to="/" className="btn btn-ghost text-xl">
        <img src="/logo.svg" alt="Logo" className="h-8 mr-2" />
        Kardex
      </MouseDownLink>
      <div className="flex gap-1 items-center">
        <PWAPrompt />
        {pathname.startsWith('/overview') && <ScanButton />}
        <ThemeToggle />
        <MouseDownLink
          to="/settings"
          className="btn btn-ghost btn-square"
          aria-label="Settings"
        >
          <FaCog className="h-6 w-6" />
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

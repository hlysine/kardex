import {
  createFileRoute,
  useNavigate,
  useSearch,
} from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { StatusRoutes } from '../data/cards';
import { requestCardFocus, setRejectedOpen, showToast } from '../data/ui';
import {
  downloadData,
  importData,
  readImportKey,
} from '../utils/quickTransfer';
import { settingsStore } from '../components/SettingsContext';

// Shared across effect re-runs (StrictMode) so each transfer is imported once
const imports = new Map<string, ReturnType<typeof importData>>();
function importOnce(id: string, key: string) {
  let p = imports.get(id);
  if (!p) {
    p = downloadData(id, key).then(importData);
    imports.set(id, p);
  }
  return p;
}

interface ImportSearch {
  id: string;
}

function ImportPage() {
  const { id } = useSearch({ from: '/import' });
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  // Captured once, then removed from the address bar and history
  const [key] = useState(readImportKey);

  useEffect(() => {
    if (!window.location.hash) return;
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname + window.location.search
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!id) {
        setError('No transfer ID was provided in the link.');
        return;
      }
      try {
        const { added, updated, cards } = await importOnce(id, key);
        if (cancelled) return;
        const skipped = cards.length - added - updated;
        showToast(
          `Imported ${added} new, ${updated} updated` +
            (skipped > 0 ? `, ${skipped} unchanged` : '')
        );
        if (cards.length === 1) {
          // Single card transfer: jump straight to it
          const card = cards[0];
          if (card.status === 'rejected') setRejectedOpen(true);
          requestCardFocus(card.id);
          await navigate({ to: StatusRoutes[card.status], replace: true });
        } else {
          await navigate({
            to: settingsStore.get('startupPage'),
            replace: true,
          });
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Failed to import data.');
        }
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [id, key, navigate]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 p-4 text-center">
      {error ? (
        <>
          <h1 className="text-2xl font-bold">Import failed</h1>
          <p className="text-error">{error}</p>
          <a className="btn" href="/">
            Go to home page
          </a>
        </>
      ) : (
        <>
          <span className="loading loading-spinner loading-lg" />
          <p>Importing your data…</p>
        </>
      )}
    </div>
  );
}

export const Route = createFileRoute('/import')({
  validateSearch: (search: Record<string, unknown>): ImportSearch => ({
    id: typeof search.id === 'string' ? search.id : '',
  }),
  component: ImportPage,
});

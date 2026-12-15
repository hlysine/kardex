import {
  createFileRoute,
  useNavigate,
  useSearch,
} from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { StatusRoutes } from '../data/cards';
import { requestCardFocus, setRejectedOpen, showToast } from '../data/ui';
import { downloadData, importData } from '../utils/quickTransfer';
import { settingsStore } from '../components/SettingsContext';

// Shared across effect re-runs (StrictMode) so each transfer is imported once
const imports = new Map<string, ReturnType<typeof importData>>();
function importOnce(id: string) {
  let p = imports.get(id);
  if (!p) {
    p = downloadData(id).then(importData);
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

  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!id) {
        setError('No transfer ID was provided in the link.');
        return;
      }
      try {
        const { added, updated, cards } = await importOnce(id);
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
  }, [id, navigate]);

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

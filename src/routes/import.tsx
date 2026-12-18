import {
  createFileRoute,
  useNavigate,
  useSearch,
} from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { StatusRoutes } from '../model/card';
import { getSetting } from '../state/settings';
import { store } from '../state/store';
import { rejectedOpenAtom, requestCardFocus, showToast } from '../state/ui';
import {
  downloadData,
  importData,
  readImportKey,
} from '../utils/quickTransfer';

// Keyed by transfer ID so StrictMode's repeated effects import only once
const imports = new Map<string, ReturnType<typeof importData>>();
function importOnce(id: string, key: string) {
  let p = imports.get(id);
  if (!p) {
    p = downloadData(id, key).then(importData);
    imports.set(id, p);
  }
  return p;
}

function ImportPage() {
  const { id } = useSearch({ from: '/import' });
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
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
        const unchanged = cards.length - added - updated;
        showToast(
          `Imported ${added} new, ${updated} updated` +
            (unchanged > 0 ? `, ${unchanged} unchanged` : '')
        );
        if (cards.length === 1) {
          const [card] = cards;
          if (card.status === 'rejected') store.set(rejectedOpenAtom, true);
          requestCardFocus(card.id);
          await navigate({ to: StatusRoutes[card.status], replace: true });
        } else {
          await navigate({ to: getSetting('startupPage'), replace: true });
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
  validateSearch: (search: Record<string, unknown>): { id: string } => ({
    id: typeof search.id === 'string' ? search.id : '',
  }),
  component: ImportPage,
});

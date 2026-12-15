import { useCallback, useEffect, useState } from 'react';
import { QRCode } from 'react-qr-code';
import { cardLabel, useCards, type CardStatus } from '../data/cards';
import { closeTransfer, useTransferRequest } from '../data/ui';
import {
  buildImportLink,
  exportData,
  selectCards,
  uploadData,
  type ExportOptions,
  type TransferUpload,
} from '../utils/quickTransfer';
import Modal from './Modal';

const TabGroups: { key: string; label: string; statuses: CardStatus[] }[] = [
  { key: 'consults', label: 'Consults', statuses: ['consult', 'rejected'] },
  { key: 'inhouse', label: 'In-house', statuses: ['inhouse'] },
  { key: 'discharged', label: 'Discharged', statuses: ['discharged'] },
];

function TransferDialog({ cardIds }: { cardIds: string[] | null }) {
  const cards = useCards();
  const [groups, setGroups] = useState<string[]>(TabGroups.map(g => g.key));
  const [includeSettings, setIncludeSettings] = useState(cardIds === null);
  const [transfer, setTransfer] = useState<TransferUpload | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const options: ExportOptions = {
    cardIds,
    statuses: TabGroups.filter(g => groups.includes(g.key)).flatMap(
      g => g.statuses
    ),
    includeSettings,
  };
  const selected = selectCards(options);
  const canUpload = selected.length > 0 || includeSettings;

  const upload = useCallback(async (opts: ExportOptions) => {
    setUploading(true);
    try {
      setTransfer(await uploadData(exportData(opts)));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }, []);

  // Data expires after 10 minutes, so re-upload every minute to keep the
  // QR code pointing at a fresh ID (and include the latest edits).
  const [frozen, setFrozen] = useState<ExportOptions | null>(null);
  useEffect(() => {
    if (!frozen) return;
    const interval = setInterval(() => void upload(frozen), 60_000);
    return () => clearInterval(interval);
  }, [frozen, upload]);

  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const link = transfer ? buildImportLink(transfer.id) : null;

  return (
    <Modal onClose={closeTransfer} className="flex flex-col gap-4">
      <h3 className="font-bold text-lg">Quick transfer</h3>
      {link && transfer ? (
        <>
          <div className="self-center bg-white p-2 rounded-box">
            <QRCode value={link} size={220} />
          </div>
          <p className="text-sm">
            Scan this code on the other device to import{' '}
            {selected.length === 1
              ? cardLabel(selected[0])
              : `${selected.length} cards`}
            . Data expires at{' '}
            {new Date(transfer.expiresAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
            .
          </p>
          {error && <p className="text-sm text-error">{error}</p>}
          <button
            type="button"
            className="btn"
            onClick={() => void copyLink(link)}
          >
            {copied ? 'Copied!' : 'Copy link'}
          </button>
          <button type="button" className="btn w-full" onClick={closeTransfer}>
            Done
          </button>
        </>
      ) : uploading ? (
        <span className="loading loading-spinner loading-lg self-center my-8" />
      ) : (
        <>
          {cardIds ? (
            <p>
              Transfer{' '}
              <b>
                {selected.length === 1
                  ? cardLabel(selected[0])
                  : `${selected.length} cards`}
              </b>{' '}
              to another device.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <p>Choose what to transfer:</p>
              {TabGroups.map(g => {
                const count = cards.filter(c =>
                  g.statuses.includes(c.status)
                ).length;
                return (
                  <label
                    key={g.key}
                    className="label justify-between cursor-pointer"
                  >
                    <span className="text-base-content">
                      {g.label}{' '}
                      <span className="text-base-content/50">({count})</span>
                    </span>
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={groups.includes(g.key)}
                      onChange={e =>
                        setGroups(
                          e.target.checked
                            ? [...groups, g.key]
                            : groups.filter(k => k !== g.key)
                        )
                      }
                    />
                  </label>
                );
              })}
              <label className="label justify-between cursor-pointer">
                <span className="text-base-content">Settings</span>
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={includeSettings}
                  onChange={e => setIncludeSettings(e.target.checked)}
                />
              </label>
            </div>
          )}
          <p className="text-sm">
            The data will be <b>temporarily uploaded to a server</b> for
            transfer and is only retained for <b>10 minutes</b>. Cards are
            merged on the receiving device, keeping the most recently edited
            version.
          </p>
          {error && <p className="text-sm text-error">{error}</p>}
          <div className="modal-action mt-0">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canUpload}
              onClick={() => {
                setFrozen(options);
                void upload(options);
              }}
            >
              Continue
            </button>
            <button type="button" className="btn" onClick={closeTransfer}>
              Cancel
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

/** Rendered once at the root; opened via openTransfer() */
export default function QuickTransferDialog() {
  const request = useTransferRequest();
  if (!request) return null;
  return <TransferDialog cardIds={request.cardIds} />;
}

import { useCallback, useEffect, useState } from 'react';
import { QRCode } from 'react-qr-code';
import {
  FaClock,
  FaExclamationTriangle,
  FaLock,
  FaUserSecret,
} from 'react-icons/fa';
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
import { isEncryptionSupported } from '../utils/e2e';
import Modal from './Modal';

const TabGroups: {
  key: string;
  label: string;
  statuses: CardStatus[];
  default: boolean;
}[] = [
  {
    key: 'consults',
    label: 'Consults',
    statuses: ['consult', 'rejected'],
    default: true,
  },
  { key: 'inhouse', label: 'In-house', statuses: ['inhouse'], default: true },
  {
    key: 'discharged',
    label: 'Discharged',
    statuses: ['discharged'],
    default: false,
  },
];

function TransferDialog({ cardIds }: { cardIds: string[] | null }) {
  const cards = useCards();
  const [groups, setGroups] = useState<string[]>(
    TabGroups.filter(g => g.default).map(g => g.key)
  );
  const [includeSettings, setIncludeSettings] = useState(false);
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
  const encryptionSupported = isEncryptionSupported();

  const upload = useCallback(async (opts: ExportOptions) => {
    setUploading(true);
    try {
      // Encrypts first; throws before any network request if it can't
      setTransfer(await uploadData(exportData(opts)));
      setError(null);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
      return false;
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

  const link = transfer ? buildImportLink(transfer.id, transfer.key) : null;

  return (
    <Modal onClose={closeTransfer} className="flex flex-col gap-4">
      <h3 className="font-bold text-lg">Quick transfer</h3>
      {link && transfer ? (
        <>
          <div className="self-center bg-white p-2 rounded-box">
            <QRCode value={link} size={220} />
          </div>
          <p className="text-sm text-center">
            Scan on the other device · expires{' '}
            {new Date(transfer.expiresAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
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
          <ul className="flex flex-col gap-2 text-sm">
            <li className="flex items-center gap-3">
              <FaLock className="size-4 shrink-0 text-info" />
              End-to-end encrypted
            </li>
            <li className="flex items-center gap-3">
              <FaClock className="size-4 shrink-0 text-info" />
              Valid for 10 minutes
            </li>
            <li className="flex items-center gap-3">
              <FaUserSecret className="size-4 shrink-0 text-info" />
              Keep the QR code and link private
            </li>
          </ul>
          {!encryptionSupported && (
            <p className="text-sm text-error flex items-center gap-3">
              <FaExclamationTriangle className="size-4 shrink-0" />
              Encryption unavailable because the current connection is not
              secure. Transfer disabled.
            </p>
          )}
          {error && <p className="text-sm text-error">{error}</p>}
          <div className="modal-action mt-0">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canUpload || !encryptionSupported}
              onClick={() => {
                void upload(options).then(ok => {
                  // Keep refreshing only once the first upload worked
                  if (ok) setFrozen(options);
                });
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

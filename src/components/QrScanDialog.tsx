import { useNavigate } from '@tanstack/react-router';
import {
  prepareZXingModule,
  Scanner,
  type IDetectedBarcode,
  type IScannerError,
} from '@yudiel/react-qr-scanner';
// Bundled so scanning works offline and nothing is fetched from a CDN
import zxingWasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { useState, type ComponentProps } from 'react';
import { FaQrcode } from 'react-icons/fa';
import { parseTransferLink } from '../utils/quickTransfer';
import Modal from './Modal';

// Only used where the browser lacks a native BarcodeDetector
prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) =>
      path.endsWith('.wasm') ? zxingWasmUrl : prefix + path,
  },
});

// Stable references: the scanner restarts the camera when these change
const FORMATS: ComponentProps<typeof Scanner>['formats'] = ['qr_code'];
// The library's defaults demand at least 640x640, which some webcams can't
// provide; ask for HD but accept anything.
const CONSTRAINTS: MediaTrackConstraints = {
  facingMode: 'environment',
  width: { ideal: 1280 },
  height: { ideal: 1280 },
};
const COMPONENTS = { finder: true, torch: true };
const STYLES = { container: { width: '100%', height: '100%' } };

const ERROR_TEXT: Partial<Record<IScannerError['kind'], string>> = {
  'permission-denied':
    'Camera access was denied. Allow camera access for this site in your browser settings.',
  'no-camera': 'No camera found on this device.',
  'in-use': 'The camera is being used by another app.',
  'insecure-context': 'The camera needs a secure (HTTPS) connection.',
  unsupported: 'This browser cannot access the camera.',
};

/** Camera scanner that only reacts to quick transfer QR codes */
export default function QrScanDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState(false);

  const onScan = (codes: IDetectedBarcode[]) => {
    if (found) return;
    for (const code of codes) {
      const transfer = parseTransferLink(code.rawValue);
      if (!transfer) continue; // Not a Kardex transfer: ignore silently
      setFound(true);
      navigator.vibrate?.(40);
      onClose();
      void navigate({
        to: '/import',
        search: { id: transfer.id },
        hash: `k=${transfer.key}`,
      });
      return;
    }
  };

  return (
    <Modal onClose={onClose} className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-lg">Scan transfer code</h3>
        <button
          type="button"
          className="btn btn-sm btn-circle btn-ghost"
          onClick={onClose}
          aria-label="Close"
        >
          ✕
        </button>
      </div>
      <div className="relative aspect-square w-full overflow-hidden rounded-box bg-neutral">
        {error ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-neutral-content">
            <FaQrcode className="size-10 opacity-50" />
            <p className="text-sm">{error}</p>
          </div>
        ) : (
          <Scanner
            onScan={onScan}
            onError={e =>
              setError(
                ERROR_TEXT[e.kind] ??
                  (e.message || 'Could not start the camera.')
              )
            }
            formats={FORMATS}
            constraints={CONSTRAINTS}
            paused={found}
            sound={false}
            components={COMPONENTS}
            styles={STYLES}
          />
        )}
      </div>
      <p className="text-sm text-base-content/60 text-center">
        Point the camera at a Quick Transfer QR code
      </p>
    </Modal>
  );
}

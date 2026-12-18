import { useAtomValue } from 'jotai';
import { FaCloudDownloadAlt } from 'react-icons/fa';
import { applyUpdate, needRefreshAtom } from '../state/pwa';

export default function PWAPrompt() {
  if (!useAtomValue(needRefreshAtom)) return null;
  return (
    <button
      type="button"
      className="btn btn-square btn-ghost text-primary"
      onClick={() => void applyUpdate()}
      aria-label="Install update"
      title="Install update"
    >
      <FaCloudDownloadAlt size={24} />
    </button>
  );
}

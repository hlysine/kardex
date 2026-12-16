import { memo } from 'react';
import { FaCloudDownloadAlt } from 'react-icons/fa';
import { applyUpdate, useNeedRefresh } from '../utils/pwa';

export default memo(function PWAPrompt() {
  const needRefresh = useNeedRefresh();
  if (!needRefresh) return null;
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
});

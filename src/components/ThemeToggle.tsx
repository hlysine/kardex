import { memo, useEffect } from 'react';
import { FaRegMoon } from 'react-icons/fa';
import { IoSunnyOutline } from 'react-icons/io5';
import { useSettings } from './SettingsContext';

/**
 * Applies the theme to the whole document. Rendered once at the root, so it
 * works on pages without a header (where the toggle isn't shown).
 */
export function ThemeApplier() {
  const [isDark] = useSettings('isDark');
  useEffect(() => {
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  }, [isDark]);
  return null;
}

export default memo(function ThemeToggle() {
  const [isDark, setIsDark] = useSettings('isDark');
  return (
    <label className="swap swap-rotate" aria-label="Toggle dark mode">
      <input
        type="checkbox"
        checked={isDark}
        onChange={() => setIsDark(!isDark)}
      />

      <div className="swap-on p-2 fill-current">
        <FaRegMoon className="h-6 w-6" />
      </div>

      <div className="swap-off p-2 fill-current">
        <IoSunnyOutline className="h-6 w-6" />
      </div>
    </label>
  );
});

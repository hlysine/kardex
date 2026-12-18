import { useEffect } from 'react';
import { FaRegMoon } from 'react-icons/fa';
import { IoSunnyOutline } from 'react-icons/io5';
import { useSetting } from '../state/settings';

/** Applies the theme to the document; render once at the root */
export function ThemeApplier() {
  const [isDark] = useSetting('isDark');
  useEffect(() => {
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  }, [isDark]);
  return null;
}

export default function ThemeToggle() {
  const [isDark, setIsDark] = useSetting('isDark');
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
}

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/themeStore';

interface ThemeToggleProps {
  compact?: boolean;
  variant?: 'button' | 'segmented';
}

/** Minimal Light / Dark theme switcher. */
export function ThemeToggle({ compact = false, variant = 'button' }: ThemeToggleProps) {
  const { theme, setTheme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  if (variant === 'segmented') {
    return (
      <div
        role="group"
        aria-label="Theme preference"
        className="inline-flex items-center rounded-lg border border-zinc-200 bg-zinc-100/80 p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <button
          type="button"
          onClick={() => setTheme('light')}
          aria-label="Light mode"
          aria-pressed={!isDark}
          title="Light mode"
          className={`inline-flex items-center justify-center rounded-md p-1.5 transition cursor-pointer ${
            !isDark
              ? 'bg-white text-zinc-900 shadow-2xs'
              : 'text-zinc-500 hover:text-zinc-200'
          }`}
        >
          <Sun className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setTheme('dark')}
          aria-label="Dark mode"
          aria-pressed={isDark}
          title="Dark mode"
          className={`inline-flex items-center justify-center rounded-md p-1.5 transition cursor-pointer ${
            isDark
              ? 'bg-zinc-800 text-zinc-100 shadow-2xs'
              : 'text-zinc-500 hover:text-zinc-900'
          }`}
        >
          <Moon className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white hover:border-zinc-300 text-zinc-600 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-100 px-2.5 py-1.5 text-xs font-medium transition cursor-pointer"
    >
      {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
      {!compact && <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}

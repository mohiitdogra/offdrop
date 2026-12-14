import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/themeStore';

interface ThemeToggleProps {
  compact?: boolean;
}

/** Smooth Dark Obsidian / Crisp Daylight theme switch. */
export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white/90 hover:border-zinc-300 text-zinc-600 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/90 dark:hover:border-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-100 px-2.5 py-2 text-xs font-medium shadow-xs transition cursor-pointer"
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-amber-400 transition-transform duration-200" />
      ) : (
        <Moon className="h-4 w-4 text-indigo-500 transition-transform duration-200" />
      )}
      {!compact && <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}

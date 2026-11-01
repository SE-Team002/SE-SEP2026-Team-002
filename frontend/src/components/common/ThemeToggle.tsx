import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export default function ThemeToggle({ className = '', showLabel = false }: { className?: string; showLabel?: boolean }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-black dark:text-white backdrop-blur-md cursor-pointer transition hover:bg-black/10 dark:hover:bg-white/10 ${className}`}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? (
        <Moon size={14} className="text-yellow-400" />
      ) : (
        <Sun size={14} className="text-yellow-500" />
      )}
      {showLabel && (
        <span className="text-xs font-semibold tracking-tight text-black dark:text-white">
          {isDark ? 'Dark Mode' : 'Light Mode'}
        </span>
      )}
      <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 shadow-[0_0_6px_#facc15]" />
    </button>
  );
}

import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export default function ThemeToggle({ className = '', showLabel = false }: { className?: string; showLabel?: boolean }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-black/60 border-2 border-black/30 dark:border-white/20 text-black dark:text-white shadow-md backdrop-blur-md cursor-pointer transition hover:bg-black/5 dark:hover:bg-white/10 ${className}`}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? (
        <Moon size={14} className="text-yellow-400 fill-yellow-400" />
      ) : (
        <Sun size={14} className="text-yellow-500 fill-yellow-500" />
      )}
      {showLabel && (
        <span className="text-xs font-bold tracking-tight text-black dark:text-white">
          {isDark ? 'Dark Mode' : 'Light Mode'}
        </span>
      )}
      <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 shadow-[0_0_6px_#facc15]" />
    </button>
  );
}

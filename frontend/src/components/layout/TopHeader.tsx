import { Search, Bell, Mail, Sun, Moon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

interface TopHeaderProps {
  portalTitle?: string;
  searchPlaceholder?: string;
}

export default function TopHeader({
  portalTitle = 'MentorLink',
  searchPlaceholder = 'Search task (⌘F)',
}: TopHeaderProps) {
  const { user } = useAuth();
  const { isDark, toggleTheme, setTheme } = useTheme();
  const messagesPath = user?.role === 'mentor' ? '/mentor/messages' : user?.role === 'student' ? '/student/messages' : '/admin/connections';

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between px-6 py-3 transition-colors">
      {/* Left: Quick Search */}
      <div className="flex items-center gap-3">
        <div className="relative flex items-center hidden sm:flex">
          <Search size={14} className="absolute left-3 text-black/40 dark:text-white/40" />
          <input
            type="text"
            readOnly
            placeholder={searchPlaceholder}
            className="pl-8 pr-10 py-1.5 text-xs rounded-xl input w-64 cursor-pointer"
          />
          <kbd className="absolute right-2 text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10 text-black/60 dark:text-white/60">
            ⌘F
          </kbd>
        </div>

        <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 dark:bg-emerald-600/15 border border-emerald-600/25 dark:border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
          <span>1:1 Mentorship</span>
        </div>
      </div>

      {/* Right: Theme Switch + Messages + Notifications + User Avatar (Donezo Top Bar Match) */}
      <div className="flex items-center gap-3">
        {/* Light / Dark Mode Switch with High-Contrast Pill (Extra Prominent & Crisp in Light Mode) */}
        <div
          role="group"
          aria-label="Theme mode switcher"
          className="flex items-center p-1 rounded-full bg-black/[0.08] dark:bg-black/60 border-2 border-black/25 dark:border-white/20 shadow-sm backdrop-blur-md select-none transition-all"
        >
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-label="Switch to light mode"
            title="Light mode"
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all duration-200 cursor-pointer ${
              !isDark
                ? 'bg-white text-black shadow-md ring-1 ring-black/25 font-black scale-102'
                : 'text-black/70 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 font-bold'
            }`}
          >
            <Sun size={14} className={!isDark ? 'fill-yellow-500 text-yellow-600 stroke-[2.2]' : 'stroke-[2]'} />
            <span className="text-[11px] font-black tracking-tight">Light</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-label="Switch to dark mode"
            title="Dark mode"
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all duration-200 cursor-pointer ${
              isDark
                ? 'bg-emerald-600 text-white shadow-md ring-1 ring-white/30 font-black scale-102'
                : 'text-black/70 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 font-bold'
            }`}
          >
            <Moon size={14} className={isDark ? 'fill-white text-white stroke-[2.2]' : 'stroke-[2]'} />
            <span className="text-[11px] font-black tracking-tight">Dark</span>
          </button>
        </div>

        <Link
          to={messagesPath}
          aria-label="Messages"
          className="relative p-2 rounded-xl bg-white dark:bg-white/5 hover:bg-black/5 dark:hover:bg-white/10 text-black dark:text-white border border-black/15 dark:border-white/10 transition shadow-xs"
        >
          <Mail size={15} />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500" />
        </Link>

        <button
          type="button"
          aria-label="Notifications"
          className="relative p-2 rounded-xl bg-white dark:bg-white/5 hover:bg-black/5 dark:hover:bg-white/10 text-black dark:text-white border border-black/15 dark:border-white/10 transition shadow-xs cursor-pointer"
        >
          <Bell size={15} />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-yellow-400" />
        </button>

        <div className="flex items-center gap-2.5 pl-2.5 border-l border-black/15 dark:border-white/10">
          <div className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs bg-black text-white dark:bg-white dark:text-black shrink-0 shadow-sm ring-1 ring-black/20 dark:ring-white/20">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="hidden md:block text-left">
            <span className="text-xs font-bold text-black dark:text-white block leading-tight">
              {user?.name}
            </span>
            <span className="text-[10px] text-black/60 dark:text-white/50 block leading-tight truncate max-w-[140px]">
              {user?.email || 'user@iitm.ac.in'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

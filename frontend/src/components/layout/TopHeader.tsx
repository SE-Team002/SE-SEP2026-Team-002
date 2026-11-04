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
    <header className="glass-floating-header mx-4 sm:mx-6 mt-3.5 mb-1.5 flex items-center justify-between px-6 sm:px-8 py-[15px] min-h-[71px] transition-colors rounded-full border border-black/10 dark:border-white/15 text-black dark:text-white relative overflow-hidden select-none shrink-0 z-20">
      {/* Subtle Ambient Emerald Lighting matching the theme */}
      <div className="hidden dark:block absolute -top-10 left-1/4 w-72 h-20 bg-emerald-400/15 rounded-full blur-2xl pointer-events-none" />
      <div className="hidden dark:block absolute -bottom-8 right-1/3 w-64 h-16 bg-emerald-300/10 rounded-full blur-2xl pointer-events-none" />
      <div className="dark:hidden absolute -top-10 left-1/4 w-60 h-20 bg-emerald-500/8 rounded-full blur-2xl pointer-events-none" />

      <div className="flex items-center gap-3 relative z-10">
        <div className="relative flex items-center hidden sm:flex">
          <Search size={14} className="absolute left-3.5 text-black/50 dark:text-white/50" />
          <input
            type="text"
            readOnly
            placeholder={searchPlaceholder}
            className="pl-9 pr-12 py-2 text-xs rounded-full bg-white/70 dark:bg-white/10 hover:bg-white/90 dark:hover:bg-white/15 focus:bg-white dark:focus:bg-white/20 border border-black/10 dark:border-white/15 text-black dark:text-white placeholder-black/50 dark:placeholder-white/50 w-64 cursor-pointer backdrop-blur-md transition-all shadow-xs focus:outline-none focus:ring-1 focus:ring-emerald-400/50"
          />
          <kbd className="absolute right-3 text-[9px] font-mono px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/15 text-black/60 dark:text-white/70">
            ⌘F
          </kbd>
        </div>
      </div>

      <div className="flex items-center gap-3 relative z-10">
        <div
          role="group"
          aria-label="Theme mode switcher"
          className="flex items-center p-1 rounded-full bg-white/80 dark:bg-black/40 border border-black/15 dark:border-white/20 shadow-sm backdrop-blur-md select-none transition-all"
        >
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-label="Switch to light mode"
            title="Light mode"
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all duration-200 cursor-pointer ${
              !isDark
                ? 'bg-black text-white shadow-md font-black scale-102 ring-1 ring-black/40'
                : 'text-black/70 dark:text-white/70 hover:text-black dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 font-bold'
            }`}
          >
            <Sun size={14} className={!isDark ? 'fill-yellow-400 text-yellow-400 stroke-[2.2]' : 'stroke-[2] text-black/60 dark:text-white/70'} />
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
                : 'text-black/70 dark:text-white/70 hover:text-black dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 font-bold'
            }`}
          >
            <Moon size={14} className={isDark ? 'fill-white text-white stroke-[2.2]' : 'stroke-[2] text-black/60 dark:text-white/70'} />
            <span className="text-[11px] font-black tracking-tight">Dark</span>
          </button>
        </div>

        <Link
          to={messagesPath}
          aria-label="Messages"
          className="relative p-2.5 rounded-full bg-white/70 dark:bg-white/10 hover:bg-white/90 dark:hover:bg-white/15 text-black dark:text-white border border-black/10 dark:border-white/15 backdrop-blur-md transition shadow-xs"
        >
          <Mail size={15} />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        </Link>

        <button
          type="button"
          aria-label="Notifications"
          className="relative p-2.5 rounded-full bg-white/70 dark:bg-white/10 hover:bg-white/90 dark:hover:bg-white/15 text-black dark:text-white border border-black/10 dark:border-white/15 backdrop-blur-md transition shadow-xs cursor-pointer"
        >
          <Bell size={15} />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-yellow-400" />
        </button>

        <div className="flex items-center gap-2.5 pl-2.5 border-l border-black/15 dark:border-white/15">
          <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs bg-emerald-600 text-white shrink-0 shadow-md ring-2 ring-white/30">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="hidden md:block text-left">
            <span className="text-xs font-bold text-black dark:text-white block leading-tight">
              {user?.name}
            </span>
            <span className="text-[10px] text-black/60 dark:text-white/70 block leading-tight truncate max-w-[140px]">
              {user?.email || 'user@iitm.ac.in'}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

import { Search, Mail, Sun, Moon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { profilePath } from '@/utils/routes';
import NotificationDropdown from './NotificationDropdown';

interface TopHeaderProps {
  portalTitle?: string;
  searchPlaceholder?: string;
}

export default function TopHeader({
  portalTitle: _portalTitle = 'MentorLink',
  searchPlaceholder = 'Search task (⌘F)',
}: TopHeaderProps) {
  const { user } = useAuth();
  const { isDark, setTheme } = useTheme();
  const messagesPath = user?.role === 'mentor' ? '/dashboard/mentor/messages' : user?.role === 'student' ? '/dashboard/student/messages' : '/dashboard/admin/connections';

  return (
    <header className="glass-floating-header gloss-green mx-4 sm:mx-6 mt-3.5 mb-1.5 flex items-center justify-between px-6 sm:px-8 py-[15px] min-h-[71px] transition-colors rounded-full border border-[#143026]/15 dark:border-white/20 relative select-none shrink-0 z-30">
      {/* Subtle Ambient Emerald Lighting matching the theme (clipped to pill) */}
      <div className="absolute inset-0 overflow-hidden rounded-full pointer-events-none">
        <div className="hidden dark:block absolute -top-10 left-1/4 w-72 h-20 bg-emerald-400/15 rounded-full blur-2xl" />
        <div className="hidden dark:block absolute -bottom-8 right-1/3 w-64 h-16 bg-emerald-300/10 rounded-full blur-2xl" />
        <div className="dark:hidden absolute -top-10 left-1/4 w-60 h-20 bg-emerald-500/8 rounded-full blur-2xl" />
      </div>

      <div className="flex items-center gap-3 relative z-10">
        <div className="relative flex items-center hidden sm:flex">
          <Search size={14} className="absolute left-3.5 text-[#143026]/50 dark:text-white/60" />
          <input
            type="text"
            readOnly
            placeholder={searchPlaceholder}
            className="pl-9 pr-12 py-2 text-xs rounded-full bg-white/70 hover:bg-white border border-[#143026]/10 text-[#143026] placeholder-[#143026]/45 dark:bg-white/10 dark:hover:bg-white/15 dark:border-white/20 dark:text-white dark:placeholder-white/55 w-64 cursor-pointer backdrop-blur-md transition-all shadow-xs focus:outline-none focus:ring-1 focus:ring-emerald-700/30"
          />
          <kbd className="absolute right-3 text-[9px] font-mono px-2 py-0.5 rounded-full bg-[#143026]/5 border border-[#143026]/10 text-[#143026]/70 dark:bg-white/10 dark:border-white/20 dark:text-white/75">
            ⌘F
          </kbd>
        </div>
      </div>

      <div className="flex items-center gap-3 relative z-10">
        <div
          role="group"
          aria-label="Theme mode switcher"
          className="flex items-center p-1 rounded-full bg-white/70 border border-[#143026]/10 dark:bg-black/25 dark:border-white/20 shadow-sm backdrop-blur-md select-none transition-all"
        >
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-label="Switch to light mode"
            title="Light mode"
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all duration-200 cursor-pointer ${
              !isDark
                ? 'bg-black text-white shadow-md font-black scale-102 ring-1 ring-black/40'
                : 'text-white/75 hover:text-white hover:bg-white/10 font-bold'
            }`}
          >
            <Sun size={14} className={!isDark ? 'fill-yellow-400 text-yellow-400 stroke-[2.2]' : 'stroke-[2] text-[#143026]/70 dark:text-white/75'} />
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
                : 'text-[#143026]/70 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/10 font-bold'
            }`}
          >
            <Moon size={14} className={isDark ? 'fill-white text-white stroke-[2.2]' : 'stroke-[2] text-[#143026]/70 dark:text-white/75'} />
            <span className="text-[11px] font-black tracking-tight">Dark</span>
          </button>
        </div>

        <Link
          to={messagesPath}
          aria-label="Messages"
          className="relative p-2.5 rounded-full bg-white/70 hover:bg-white text-[#143026] border border-[#143026]/10 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white dark:border-white/20 backdrop-blur-md transition shadow-xs"
        >
          <Mail size={15} />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        </Link>

        {/* Interactive Notification Dropdown */}
        <NotificationDropdown />

        <Link
          to={profilePath(user?.role)}
          aria-label="Open profile"
          className="flex items-center gap-2.5 pl-2.5 border-l border-[#143026]/15 dark:border-white/20 rounded-full cursor-pointer hover:bg-white/40 dark:hover:bg-white/10 transition-colors"
        >
          <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs bg-emerald-600 text-white shrink-0 shadow-md ring-2 ring-white/30">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="hidden md:block text-left pr-1">
            <span className="text-xs font-bold text-[#143026] dark:text-white block leading-tight">
              {user?.name}
            </span>
            <span className="text-[10px] text-[#143026]/70 dark:text-white/70 block leading-tight truncate max-w-[140px]">
              {user?.email || 'user@iitm.ac.in'}
            </span>
          </div>
        </Link>
      </div>
    </header>
  );
}

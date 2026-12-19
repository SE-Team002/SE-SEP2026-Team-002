import { Mail, Menu, Sun, Moon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { profilePath } from '@/utils/routes';
import NotificationDropdown from './NotificationDropdown';

interface TopHeaderProps {
  /** Opens the sidebar on phones (the button only shows below the md breakpoint). */
  onOpenMenu?: () => void;
  menuOpen?: boolean;
  /** Unread chat message count used to highlight the Messages shortcut. */
  unreadMessagesCount?: number;
}

export default function TopHeader({
  onOpenMenu,
  menuOpen = false,
  unreadMessagesCount = 0,
}: TopHeaderProps = {}) {
  const { user } = useAuth();
  const { isDark, setTheme, fontScale, setFontScale, increaseFontScale, decreaseFontScale } =
    useTheme();
  const fontPercent =
    fontScale === 'xlarge' ? '130%' : fontScale === 'large' ? '115%' : '100%';
  const messagesPath =
    user?.role === 'mentor'
      ? '/dashboard/mentor/messages'
      : user?.role === 'student'
        ? '/dashboard/student/messages'
        : null;

  return (
    <header className="glass-floating-header gloss-green mx-3 sm:mx-6 mt-3 sm:mt-3.5 mb-1.5 flex items-center justify-between md:justify-end gap-2 px-3 sm:px-7 py-2 sm:py-3.5 min-h-[56px] sm:min-h-[68px] min-w-0 transition-colors rounded-full border border-[#143026]/15 dark:border-white/20 relative select-none shrink-0 z-30">
      {/* Subtle Ambient Emerald Lighting matching the theme (clipped to pill) */}
      <div className="absolute inset-0 overflow-hidden rounded-full pointer-events-none">
        <div className="hidden dark:block absolute -top-10 left-1/4 w-72 h-20 bg-emerald-400/15 rounded-full blur-2xl" />
        <div className="hidden dark:block absolute -bottom-8 right-1/3 w-64 h-16 bg-emerald-300/10 rounded-full blur-2xl" />
        <div className="dark:hidden absolute -top-10 left-1/4 w-60 h-20 bg-emerald-500/8 rounded-full blur-2xl" />
      </div>

      {onOpenMenu && (
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open menu"
          aria-controls="app-sidebar"
          aria-expanded={menuOpen}
          className="md:hidden mr-auto p-2.5 rounded-full bg-white/70 hover:bg-white text-[#143026] border border-[#143026]/10 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white dark:border-white/20 backdrop-blur-md transition shadow-xs shrink-0 relative z-10 cursor-pointer"
        >
          <Menu size={16} />
        </button>
      )}

      <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 relative z-10 min-w-0 ml-auto">
        <div
          role="group"
          aria-label="Font size controls"
          className="flex items-center gap-0.5 p-0.5 sm:p-1 rounded-full bg-white/70 border border-[#143026]/10 dark:bg-black/25 dark:border-white/20 shadow-sm backdrop-blur-md select-none shrink-0"
        >
          <button
            type="button"
            onClick={decreaseFontScale}
            disabled={fontScale === 'normal'}
            aria-label="Decrease font size"
            title="Smaller text"
            className="px-2 sm:px-2.5 py-1.5 rounded-full text-[11px] sm:text-xs font-black text-[#143026] dark:text-white hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition leading-none"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => setFontScale('normal')}
            aria-label={`Reset font size, current size ${fontPercent}`}
            title="Click to reset font size to 100%"
            className="hidden sm:inline-block px-1.5 py-1 text-[11px] font-mono font-bold text-[#143026]/85 dark:text-white/90 hover:text-black dark:hover:text-white cursor-pointer whitespace-nowrap leading-none"
          >
            {fontPercent}
          </button>
          <button
            type="button"
            onClick={increaseFontScale}
            disabled={fontScale === 'xlarge'}
            aria-label="Increase font size"
            title="Increase font size for easier reading"
            className="px-2 sm:px-2.5 py-1.5 rounded-full text-[11px] sm:text-xs font-black bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-950 dark:bg-emerald-500/25 dark:hover:bg-emerald-500/35 dark:text-emerald-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition leading-none"
          >
            A+
          </button>
        </div>

        <div
          role="group"
          aria-label="Theme mode switcher"
          className="relative grid grid-cols-2 p-0.5 sm:p-1 rounded-full bg-white/70 border border-[#143026]/10 dark:bg-black/25 dark:border-white/20 shadow-sm backdrop-blur-md select-none shrink-0 overflow-hidden"
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0.5 sm:inset-y-1 left-0.5 sm:left-1 w-[calc(50%-0.125rem)] sm:w-[calc(50%-0.25rem)] rounded-full shadow-md transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform ${
              isDark
                ? 'translate-x-full bg-emerald-600 ring-1 ring-white/30'
                : 'translate-x-0 bg-black ring-1 ring-black/40'
            }`}
          />
          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-label="Switch to light mode"
            title="Light mode"
            className={`relative z-10 flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
              !isDark
                ? 'slider-tab-active text-white font-black'
                : 'text-white/80 hover:text-white'
            }`}
          >
            <Sun size={14} className={!isDark ? 'fill-yellow-400 text-yellow-400 stroke-[2.2]' : 'stroke-[2] text-white/75'} />
            <span className="hidden sm:inline text-[11px] font-black tracking-tight">Light</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-label="Switch to dark mode"
            title="Dark mode"
            className={`relative z-10 flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
              isDark
                ? 'slider-tab-active text-white font-black'
                : 'text-[#143026]/80 hover:text-[#143026]'
            }`}
          >
            <Moon size={14} className={isDark ? 'fill-white text-white stroke-[2.2]' : 'stroke-[2] text-[#143026]/75'} />
            <span className="hidden sm:inline text-[11px] font-black tracking-tight">Dark</span>
          </button>
        </div>

        {messagesPath && (
          <Link
            to={messagesPath}
            aria-label={
              unreadMessagesCount > 0
                ? `Messages (${unreadMessagesCount} unread)`
                : 'Messages'
            }
            className={`hidden sm:inline-flex relative p-2.5 rounded-full backdrop-blur-md transition shadow-xs shrink-0 border ${
              unreadMessagesCount > 0
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-950 dark:text-emerald-100 border-emerald-500/50 ring-2 ring-emerald-500/30'
                : 'bg-white/70 hover:bg-white text-[#143026] border-[#143026]/10 dark:bg-white/10 dark:hover:bg-white/15 dark:text-white dark:border-white/20'
            }`}
          >
            <Mail size={15} />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center shadow-sm">
                {unreadMessagesCount > 9 ? '9+' : unreadMessagesCount}
              </span>
            )}
          </Link>
        )}

        {/* Interactive Notification Dropdown */}
        <NotificationDropdown />

        <Link
          to={profilePath(user?.role)}
          aria-label="Open profile"
          className="flex items-center gap-2.5 sm:pl-2.5 sm:border-l sm:border-[#143026]/15 dark:sm:border-white/20 rounded-full cursor-pointer hover:bg-white/40 dark:hover:bg-white/10 transition-colors shrink-0 min-w-0 max-w-full"
        >
          <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs bg-emerald-600 text-white shrink-0 shadow-md ring-2 ring-white/30">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="hidden md:block text-left pr-1 min-w-0">
            <span className="text-xs font-bold text-[#143026] dark:text-white block leading-tight truncate max-w-[140px]">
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

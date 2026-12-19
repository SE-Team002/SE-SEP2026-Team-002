import { useEffect, useState } from 'react';
import { Outlet, NavLink, Link } from 'react-router-dom';
import { LayoutDashboard, Inbox, Users, MessageSquare, LogOut } from 'lucide-react';
import BrandMark from '@/components/common/BrandMark';
import { mentorsApi } from '@/api/mentors';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/utils/cn';
import {
  fetchUnreadMessagesSummary,
  MESSAGES_REFRESH_EVENT,
} from '@/utils/liveNotifications';
import MessageToasts from '@/components/common/MessageToasts';
import { notifyUnreadThreads } from '@/utils/messageToasts';
import TopHeader from './TopHeader';
import { useMobileNav } from './useMobileNav';

export default function MentorLayout() {
  const mobileNav = useMobileNav();
  const { user, logout } = useAuth();
  const [activeMenteesCount, setActiveMenteesCount] = useState(0);
  const [pendingInboxCount, setPendingInboxCount] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    async function loadNavStatus() {
      try {
        const [mentees, reqs, allotments, unreadSummary] = await Promise.all([
          mentorsApi.getMeMentees().catch(() => []),
          mentorsApi.getMeRequests().catch(() => []),
          mentorsApi.getAllotments().catch(() => []),
          fetchUnreadMessagesSummary(user?.id, 'mentor'),
        ]);
        if (!isMounted) return;
        setActiveMenteesCount(Array.isArray(mentees) ? mentees.length : 0);
        const pendingReqs = Array.isArray(reqs)
          ? reqs.filter((r) => ['pending', 'pending_mentor'].includes(r.status)).length
          : 0;
        const pendingAllots = Array.isArray(allotments) ? allotments.length : 0;
        setPendingInboxCount(pendingReqs + pendingAllots);
        setUnreadCount(unreadSummary.totalUnread);
        notifyUnreadThreads(unreadSummary.threads, user?.id);
      } catch {
        if (isMounted) {
          setActiveMenteesCount(0);
          setPendingInboxCount(0);
          setUnreadCount(0);
        }
      }
    }
    loadNavStatus();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadNavStatus();
    }, 15_000);
    window.addEventListener('focus', loadNavStatus);
    window.addEventListener(MESSAGES_REFRESH_EVENT, loadNavStatus);
    return () => {
      isMounted = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', loadNavStatus);
      window.removeEventListener(MESSAGES_REFRESH_EVENT, loadNavStatus);
    };
  }, [user?.id]);

  const menuItems = [
    { to: '/dashboard/mentor/dashboard', icon: LayoutDashboard, label: 'Dashboard', badge: undefined, highlight: false },
    { to: '/dashboard/mentor/mentees', icon: Users, label: 'Mentees', badge: activeMenteesCount > 0 ? String(activeMenteesCount) : undefined, highlight: false },
    { to: '/dashboard/mentor/requests', icon: Inbox, label: 'Allotments', badge: pendingInboxCount > 0 ? String(pendingInboxCount) : undefined, highlight: false },
    { to: '/dashboard/mentor/messages', icon: MessageSquare, label: 'Messages', badge: unreadCount > 0 ? String(unreadCount) : undefined, highlight: unreadCount > 0 },
  ];

  return (
    <div className="dashboard-palette flex h-screen overflow-hidden text-black dark:text-white">
      {/* Glass Sidebar with Unified Emerald Gradient & Botanical Artwork */}
      {mobileNav.open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={mobileNav.close}
          aria-hidden="true"
        />
      )}
      <aside
        id="app-sidebar"
        className={cn(
          'glass-sidebar w-64 flex flex-col shrink-0 overflow-hidden border-r border-black/10 dark:border-white/10 select-none',
          mobileNav.asideClassName,
        )}
      >
        {/* Background Layer: Continuous Emerald Gradient Canvas */}
        <div className="sidebar-emerald-canvas absolute inset-0 z-0 pointer-events-none select-none overflow-hidden">
          {/* Botanical Illustration Layer with Ultra-Smooth Mask Fade (spans full height, zero harsh cutoff) */}
          <div className="sidebar-illustration-layer">
            <img
              src="/illustration.jpg"
              alt=""
              className="w-full h-full object-cover object-bottom"
            />
            {/* Subtle Emerald Harmony Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-transparent via-[#2D5337]/15 to-[#2D5337]/35 pointer-events-none" />
          </div>

          {/* Frosted Glass Sheen across entire sidebar */}
          <div className="absolute inset-0 backdrop-blur-[1px] bg-white/[0.03] pointer-events-none" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
        </div>

        {/* Sidebar Interactive Content Layer */}
        <div className="relative z-10 flex flex-col h-full text-black dark:text-white">
          {/* Brand */}
          <Link
            to="/"
            aria-label="MentorLink home"
            className="gloss-green flex items-center gap-2.5 px-6 py-5 min-w-0 hover:opacity-90 transition-opacity"
          >
            <BrandMark className="h-10 w-14 shrink-0" />
            <span className="font-bold text-base tracking-tight min-w-0 truncate">MentorLink</span>
          </Link>

          {/* Navigation */}
          <div className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
            {/* MENU Section */}
            <div>
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/60 mb-2">
                Menu
              </p>
              <nav className="space-y-1">
                {menuItems.map(({ to, icon: Icon, label, badge, highlight }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold rounded-xl transition-all duration-150 min-w-0',
                        isActive
                          ? 'nav-active'
                          : highlight
                            ? 'bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-950 dark:text-emerald-100 border border-emerald-500/35 shadow-xs'
                            : 'text-black/80 dark:text-white/85 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
                      )
                    }
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon size={16} className={highlight ? 'shrink-0 text-emerald-700 dark:text-emerald-300' : 'shrink-0'} />
                      <span className="truncate">{label}</span>
                    </div>
                    {badge && (
                      <span
                        className={cn(
                          'text-[10px] font-bold px-1.5 py-0.5 rounded-md border shrink-0 inline-flex items-center gap-1',
                          highlight
                            ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                            : 'bg-black/10 dark:bg-white/15 text-black dark:text-white border-black/10 dark:border-white/10',
                        )}
                      >
                        {highlight && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
                        {badge}
                      </span>
                    )}
                  </NavLink>
                ))}
              </nav>
            </div>
          </div>

          {/* Sign out (Shifted 20px up with High-Visibility Frosted Glass in Light Mode) */}
          <div className="px-3.5 mb-5">
            <button
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer shadow-md hover:shadow-lg bg-white/95 hover:bg-white text-emerald-950 border border-black/15 backdrop-blur-md dark:bg-black/40 dark:hover:bg-black/60 dark:text-white dark:border-white/20 hover:scale-[1.02]"
            >
              <LogOut size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopHeader
          onOpenMenu={mobileNav.openMenu}
          menuOpen={mobileNav.open}
          unreadMessagesCount={unreadCount}
        />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
          <MessageToasts />
        </main>
      </div>
    </div>
  );
}

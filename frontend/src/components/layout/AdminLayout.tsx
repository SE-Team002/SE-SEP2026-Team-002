import { useEffect, useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { LayoutDashboard, Network, Users, UserCheck, LogOut, RefreshCw, ClipboardCheck, BarChart3 } from 'lucide-react';
import BrandMark from '@/components/common/BrandMark';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/utils/cn';
import { adminApi } from '@/api/admin';
import TopHeader from './TopHeader';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const [badges, setBadges] = useState<{
    matches?: string;
    connections?: string;
    reallotments?: string;
    mentors?: string;
  }>({});

  useEffect(() => {
    let isMounted = true;
    async function loadAdminBadges() {
      try {
        const [stats, pendingMatches] = await Promise.all([
          adminApi.getStats().catch(() => null),
          adminApi.getMentorshipRequests('pending_admin').catch(() => []),
        ]);
        if (!isMounted) return;
        const activePairs = stats?.connection_health?.active ?? 0;
        const reallot = stats?.pending_reallotment_requests ?? 0;
        const mentors = stats?.role_counts?.mentor ?? 0;
        const matchesLen = Array.isArray(pendingMatches) ? pendingMatches.length : 0;
        setBadges({
          matches: matchesLen > 0 ? String(matchesLen) : undefined,
          connections: activePairs > 0 ? String(activePairs) : undefined,
          reallotments: reallot > 0 ? String(reallot) : undefined,
          mentors: mentors > 0 ? String(mentors) : undefined,
        });
      } catch {
        // Keep badges clean on error
      }
    }
    loadAdminBadges();
    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  const menuItems = [
    { to: '/dashboard/admin/dashboard',   icon: LayoutDashboard, label: 'Ecosystem', badge: undefined },
    { to: '/dashboard/admin/matches',     icon: ClipboardCheck,  label: 'Match Review', badge: badges.matches },
    { to: '/dashboard/admin/connections', icon: Network,         label: 'Allotments', badge: badges.connections },
    { to: '/dashboard/admin/requests',    icon: RefreshCw,       label: 'Reallotments', badge: badges.reallotments },
    { to: '/dashboard/admin/mentors',     icon: UserCheck,       label: 'Mentors Pool', badge: badges.mentors },
    { to: '/dashboard/admin/users',       icon: Users,           label: 'Users Directory', badge: undefined },
    { to: '/dashboard/admin/reports#executive-summary', icon: BarChart3, label: 'Executive Reports', badge: undefined },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-transparent text-black dark:text-white">
      {/* Glass Sidebar with Unified Emerald Gradient & Botanical Artwork */}
      <aside className="glass-sidebar relative w-64 flex flex-col shrink-0 overflow-hidden border-r border-black/10 dark:border-white/10 select-none">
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
          <div className="gloss-green flex items-center gap-2.5 px-6 py-5">
            <BrandMark />
            <span className="font-bold text-base tracking-tight">MentorLink</span>
          </div>

          {/* Navigation */}
          <div className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
            {/* MENU Section */}
            <div>
              <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/60 mb-2">
                Menu
              </p>
              <nav className="space-y-1">
                {menuItems.map(({ to, icon: Icon, label, badge }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold rounded-xl transition-all duration-150',
                        isActive
                          ? 'nav-active'
                          : 'text-black/80 dark:text-white/85 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
                      )
                    }
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon size={16} />
                      <span>{label}</span>
                    </div>
                    {badge && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/15 text-black dark:text-white border border-black/10 dark:border-white/10">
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
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopHeader portalTitle="Admin" searchPlaceholder="Search ecosystem (⌘F)" />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { Outlet, NavLink } from 'react-router-dom';
import { LayoutDashboard, UserCircle, Handshake, MessageSquare, LogOut, GraduationCap, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/utils/cn';
import TopHeader from './TopHeader';

const menuItems = [
  { to: '/student/dashboard',  icon: LayoutDashboard, label: 'Dashboard', badge: undefined },
  { to: '/student/mentorship', icon: Handshake,       label: '1:1 Mentorship', badge: 'Active' },
  { to: '/student/messages',   icon: MessageSquare,   label: 'Messages', badge: '1' },
];

const generalItems = [
  { to: '/student/profile',    icon: UserCircle,      label: 'Profile & Goals' },
];

export default function StudentLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex h-screen overflow-hidden bg-transparent text-black dark:text-white">
      {/* Glass Sidebar (Donezo Reference Layout) */}
      <aside className="glass-sidebar w-64 flex flex-col shrink-0">
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-6 py-5 border-b border-black/5 dark:border-white/5">
          <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-emerald-600 text-white font-bold shadow-[0_2px_12px_rgba(5,150,105,0.4)]">
            <GraduationCap size={18} />
          </div>
          <span className="font-bold text-black dark:text-white text-base tracking-tight">MentorLink</span>
        </div>

        {/* Navigation */}
        <div className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {/* MENU Section */}
          <div>
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-black/40 dark:text-white/40 mb-2">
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
                        : 'text-black/70 dark:text-white/70 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5'
                    )
                  }
                >
                  <div className="flex items-center gap-2.5">
                    <Icon size={16} />
                    <span>{label}</span>
                  </div>
                  {badge && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-black dark:text-white">
                      {badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* GENERAL Section */}
          <div>
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-black/40 dark:text-white/40 mb-2">
              General
            </p>
            <nav className="space-y-1">
              {generalItems.map(({ to, icon: Icon, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl transition-all duration-150',
                      isActive
                        ? 'nav-active'
                        : 'text-black/70 dark:text-white/70 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5'
                    )
                  }
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        </div>

        {/* Donezo-style Bottom Teaser Card */}
        <div className="px-3 mb-2">
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 dark:bg-emerald-950/40 border border-emerald-500/30 relative overflow-hidden">
            <div className="w-6 h-6 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xs mb-2 shadow-[0_2px_8px_rgba(5,150,105,0.4)]">
              <Sparkles size={12} />
            </div>
            <p className="text-xs font-bold text-black dark:text-white">IITM BS Mentorship</p>
            <p className="text-[10px] text-black/50 dark:text-white/50 mt-0.5 leading-tight">1:1 Autonomous Blind Allotment</p>
            <div className="mt-2.5">
              <span className="badge-emerald text-[9px] py-0 px-2 font-mono">Verified Match</span>
            </div>
          </div>
        </div>

        {/* Sign out */}
        <div className="p-3 border-t border-black/10 dark:border-white/10">
          <button
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-black/60 dark:text-white/50 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopHeader portalTitle="Student" searchPlaceholder="Search task (⌘F)" />
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

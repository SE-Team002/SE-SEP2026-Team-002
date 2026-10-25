import { Outlet, NavLink } from 'react-router-dom';
import { LayoutDashboard, Network, Users, UserCheck, BarChart3, LogOut, Sparkles, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/utils/cn';

const navItems = [
  { to: '/admin/dashboard',   icon: LayoutDashboard, label: 'Ecosystem Monitor' },
  { to: '/admin/connections', icon: Network,         label: 'Connections & Allotments' },
  { to: '/admin/requests',    icon: RefreshCw,       label: 'Reallotment Requests' },
  { to: '/admin/mentors',     icon: UserCheck,       label: 'Mentor Directory' },
  { to: '/admin/users',       icon: Users,           label: 'User Directory' },
  { to: '/admin/reports',     icon: BarChart3,       label: 'Generate Reports' },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex h-screen overflow-hidden bg-white text-black">
      {/* Sidebar */}
      <aside className="glass-sidebar w-64 flex flex-col shrink-0 bg-white border-r border-zinc-200">
        {/* Brand */}
        <div className="flex items-center gap-3 px-5 py-6">
          <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-black text-white font-bold shadow-sm">
            <Sparkles size={20} />
          </div>
          <div>
            <span className="font-bold text-black text-base">MentorLink</span>
            <p className="text-[10px] text-zinc-500 uppercase font-semibold tracking-wider">
              Program Oversight
            </p>
          </div>
        </div>

        {/* User Badge */}
        <div className="mx-4 mb-4 p-3 rounded-2xl flex items-center gap-3 bg-zinc-50 border border-zinc-200">
          <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm bg-black text-white shrink-0">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-black truncate">{user?.name}</p>
            <p className="text-[11px] text-zinc-500 truncate">Tertiary Administrator</p>
          </div>
        </div>

        {/* Nav Items */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-all duration-200 rounded-2xl',
                  isActive
                    ? 'nav-active bg-black text-white font-semibold'
                    : 'text-zinc-600 hover:text-black hover:bg-zinc-100'
                )
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Sign out */}
        <div className="p-4 border-t border-zinc-100">
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-medium text-zinc-600 hover:text-black hover:bg-zinc-100 transition-all duration-200"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-white">
        <Outlet />
      </main>
    </div>
  );
}

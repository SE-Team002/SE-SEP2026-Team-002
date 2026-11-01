import { useAuth } from '@/context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Briefcase, ShieldCheck } from 'lucide-react';

export default function PersonaSwitcher() {
  const { user, loginDemo, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  if (!isAuthenticated) return null;

  const currentRole = user?.role;

  function switchRole(role: 'student' | 'mentor' | 'admin') {
    if (currentRole === role) return;
    loginDemo(role);
    navigate(`/${role}/dashboard`);
  }

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 p-1.5 rounded-full bg-white/70 dark:bg-white/10 backdrop-blur-2xl border border-black/10 dark:border-white/15 shadow-[0_12px_40px_rgba(0,0,0,0.12)] dark:shadow-[0_12px_40px_rgba(0,0,0,0.6)] transition-all">
      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-black/40 dark:text-white/40 pl-3 pr-1 hidden sm:inline">
        Persona:
      </span>

      <button
        onClick={() => switchRole('student')}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${
          currentRole === 'student'
            ? 'bg-emerald-600 text-white shadow-[0_2px_10px_rgba(5,150,105,0.4)] font-bold'
            : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
        }`}
      >
        <GraduationCap size={13} />
        <span>Student</span>
      </button>

      <button
        onClick={() => switchRole('mentor')}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${
          currentRole === 'mentor'
            ? 'bg-yellow-400 text-black shadow-[0_2px_10px_rgba(234,179,8,0.35)] font-bold'
            : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
        }`}
      >
        <Briefcase size={13} />
        <span>Mentor</span>
      </button>

      <button
        onClick={() => switchRole('admin')}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${
          currentRole === 'admin'
            ? 'bg-black text-white dark:bg-white dark:text-black shadow-sm font-bold'
            : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
        }`}
      >
        <ShieldCheck size={13} />
        <span>Admin</span>
      </button>
    </div>
  );
}

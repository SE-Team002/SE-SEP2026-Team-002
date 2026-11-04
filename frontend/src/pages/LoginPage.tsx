import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { GraduationCap, Eye, EyeOff, ShieldCheck, Briefcase } from 'lucide-react';

export default function LoginPage() {
  const { login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch {
      setError('Credentials not found. Use 1-click demo portals below.');
    } finally {
      setLoading(false);
    }
  }

  function handleDemo(role: 'student' | 'mentor' | 'admin') {
    loginDemo(role);
    navigate(`/${role}/dashboard`);
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 relative bg-transparent text-black dark:text-white">
      <div className="w-full max-w-sm">
        {/* Brand */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold mb-3 shadow-[0_4px_20px_rgba(5,150,105,0.4)]">
            <GraduationCap size={24} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">MentorLink</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">IIT Madras BS Mentoring</p>
        </div>

        {/* Glass Card */}
        <div className="card p-6">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-black dark:text-white">Sign In</h2>
            <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
              IITM BS Students &amp; BS Alumni Mentors
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg p-2.5 text-xs font-bold bg-yellow-400 text-black">
              {error}
            </div>
          )}

          {/* Primary Google Auth Action */}
          <div className="space-y-3 mb-5">
            <button
              type="button"
              onClick={() => navigate('/onboarding')}
              className="w-full py-2.5 px-4 rounded-xl border border-black/20 dark:border-white/20 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition flex items-center justify-center gap-3 cursor-pointer group shadow-xs"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span className="text-xs font-bold text-black dark:text-white">
                Sign in with Google Workspace
              </span>
            </button>

            <div className="flex items-center gap-2 my-2">
              <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
              <span className="text-[10px] font-mono uppercase tracking-wider text-black/40 dark:text-white/40">
                or with credentials
              </span>
              <div className="h-px flex-1 bg-black/10 dark:bg-white/10" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="label">Email</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="user@study.iitm.ac.in"
              />
            </div>

            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pr-9"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40 hover:text-black dark:hover:text-white"
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-2.5 text-xs font-bold mt-2"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* 1-Click Role Switcher */}
          <div className="mt-6 pt-5 border-t border-black/10 dark:border-white/10">
            <p className="text-[10px] font-bold uppercase tracking-wider text-black/40 dark:text-white/40 mb-3 text-center">
              1-Click Demo Portals
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleDemo('student')}
                className="flex flex-col items-center gap-1 p-2 rounded-xl border border-black/10 dark:border-white/10 hover:border-emerald-500 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition"
              >
                <GraduationCap size={16} className="text-emerald-400" />
                <span className="text-xs font-bold text-black dark:text-white">Student</span>
              </button>

              <button
                type="button"
                onClick={() => handleDemo('mentor')}
                className="flex flex-col items-center gap-1 p-2 rounded-xl border border-black/10 dark:border-white/10 hover:border-yellow-400 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition"
              >
                <Briefcase size={16} className="text-yellow-400" />
                <span className="text-xs font-bold text-black dark:text-white">Mentor</span>
              </button>

              <button
                type="button"
                onClick={() => handleDemo('admin')}
                className="flex flex-col items-center gap-1 p-2 rounded-xl border border-black/10 dark:border-white/10 hover:border-black/30 dark:hover:border-white/30 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 transition"
              >
                <ShieldCheck size={16} className="text-black dark:text-white" />
                <span className="text-xs font-bold text-black dark:text-white">Admin</span>
              </button>
            </div>
          </div>

          <div className="mt-5 space-y-2 text-center text-xs">
            <p className="text-black/60 dark:text-white/60">
              First time signing in?{' '}
              <Link to="/onboarding" className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
                Complete Google Onboarding
              </Link>
            </p>
            <p className="text-[11px] text-black/40 dark:text-white/40">
              All mentors are IIT Madras BS Alumni • Students verified automatically
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

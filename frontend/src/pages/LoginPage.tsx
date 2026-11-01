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
          <h2 className="text-lg font-bold text-black dark:text-white mb-4">Sign In</h2>

          {error && (
            <div className="mb-4 rounded-lg p-2.5 text-xs font-bold bg-yellow-400 text-black">
              {error}
            </div>
          )}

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

          <p className="mt-5 text-center text-xs text-black/50 dark:text-white/50">
            New here?{' '}
            <Link to="/register" className="font-bold text-emerald-400 hover:underline">
              Create account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

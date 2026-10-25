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
      setError('Credentials not found or backend offline. Use the 1-click demo buttons below.');
    } finally {
      setLoading(false);
    }
  }

  function handleDemo(role: 'student' | 'mentor' | 'admin') {
    loginDemo(role);
    navigate(`/${role}/dashboard`);
  }

  return (
    <div className="min-h-screen bg-white text-black flex items-center justify-center px-4 py-8 relative">
      <div className="w-full max-w-md relative">
        {/* Brand Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="float-anim flex items-center justify-center w-16 h-16 rounded-3xl bg-black text-white font-bold mb-4 shadow-md">
            <GraduationCap size={32} />
          </div>
          <h1 className="text-3xl font-extrabold text-black tracking-tight">MentorLink</h1>
          <p className="text-zinc-600 mt-1 text-sm font-medium">
            IITM BS Mentoring & Career Support Platform
          </p>
        </div>

        {/* Card */}
        <div className="card p-8 bg-white border border-zinc-200 shadow-sm rounded-3xl">
          <h2 className="text-xl font-bold text-black mb-6">Sign In</h2>

          {error && (
            <div className="mb-5 rounded-2xl p-3.5 text-xs font-medium bg-zinc-100 border border-zinc-300 text-black">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Institutional Email</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@ds.study.iitm.ac.in"
              />
            </div>

            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pr-10"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-black transition-colors"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 text-base mt-2"
            >
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          {/* 1-Click Role Switcher */}
          <div className="mt-7 pt-6 border-t border-zinc-200">
            <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500 mb-4 text-center">
              1-Click Demo Portals
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                {
                  role: 'student' as const,
                  label: 'Student',
                  sub: 'Primary User',
                  icon: GraduationCap,
                },
                {
                  role: 'mentor' as const,
                  label: 'Mentor',
                  sub: 'Alumni Guide',
                  icon: Briefcase,
                },
                {
                  role: 'admin' as const,
                  label: 'Admin (Tertiary)',
                  sub: 'Oversight/Reports',
                  icon: ShieldCheck,
                },
              ].map(({ role, label, sub, icon: Icon }) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleDemo(role)}
                  className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-2xl bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 transition-all duration-200"
                >
                  <Icon size={18} className="text-black" />
                  <span className="text-xs font-bold text-black">{label}</span>
                  <span className="text-[10px] text-zinc-500">{sub}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-zinc-500">
            New to MentorLink?{' '}
            <Link
              to="/register"
              className="font-semibold text-black underline hover:text-zinc-700 transition-colors"
            >
              Create account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

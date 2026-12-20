import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { afterGoogleSignIn, portalHome } from '@/utils/routes';
import { useTheme } from '@/context/ThemeContext';
import {
  GraduationCap, Briefcase, ShieldCheck, Sun, Moon
} from 'lucide-react';
import BrandMark from '@/components/common/BrandMark';
import GoogleAuthButton from '@/components/common/GoogleAuthButton';
import { studentsApi } from '@/api/students';
import { mentorsApi } from '@/api/mentors';

/** Students and mentors who have not set up a profile yet go to onboarding first. */
async function homeAfterSignIn(user: { role: string; accountStatus?: string }): Promise<string> {
  if (user.role === 'mentor' && user.accountStatus === 'pending_approval') return '/onboarding';
  try {
    if (user.role === 'student' && !(await studentsApi.getMeProfile())) return '/onboarding';
    if (user.role === 'mentor' && !(await mentorsApi.getMeProfile())) return '/onboarding';
  } catch {
    // If the check fails, fall back to the normal home page.
  }
  return portalHome(user.role);
}

const DEMO_CREDENTIALS: Record<'student' | 'mentor' | 'admin', { email: string; password: string }> = {
  student: { email: 'karan.malhotra@mentorlink.local', password: 'DemoPass123' },
  mentor: { email: 'ishaan.gupta@mentorlink.local', password: 'DemoPass123' },
  admin: { email: 'admin@mentorlink.local', password: 'DemoPass123' },
};

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleManualLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setLoginError('');
    try {
      const signedIn = await login(email.trim(), password);
      navigate(await homeAfterSignIn(signedIn));
    } catch (err: unknown) {
      const e2 = err as { response?: { data?: { message?: string } }; message?: string };
      setLoginError(e2?.response?.data?.message || e2?.message || 'Unable to sign in with these credentials.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(role: 'student' | 'mentor' | 'admin' = 'student') {
    setLoading(true);
    setLoginError('');
    try {
      const creds = DEMO_CREDENTIALS[role];
      await login(creds.email, creds.password);
      navigate(portalHome(role));
    } catch (err: unknown) {
      const e2 = err as { response?: { data?: { message?: string } }; message?: string };
      setLoginError(e2?.response?.data?.message || e2?.message || 'Unable to sign in to backend.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleCredential(idToken: string) {
    setLoading(true);
    setLoginError('');
    try {
      const session = await loginWithGoogle(idToken);
      navigate(afterGoogleSignIn(session));
    } catch (err: unknown) {
      const authError = err as { response?: { data?: { message?: string } }; message?: string };
      setLoginError(authError.response?.data?.message || authError.message || 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="dashboard-palette min-h-screen flex flex-col lg:flex-row text-black dark:text-white">
      {/* Artwork Showcase: 60% */}
      <section className="relative w-full lg:w-[60%] min-h-[260px] sm:min-h-[300px] lg:h-screen lg:sticky lg:top-0 shrink-0 flex flex-col justify-between p-5 sm:p-14 overflow-hidden select-none border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/10">
        <div className="absolute inset-0 z-0">
          <img
            src="/signin.jpg"
            alt="MentorLink"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d1c12]/95 via-[#102216]/55 to-[#102216]/65 dark:from-[#08090c]/95 dark:via-[#08090c]/45 dark:to-[#08090c]/60" />
        </div>

        {/* Brand */}
        <Link to="/" aria-label="MentorLink home" className="relative z-10 flex items-center gap-3 hover:opacity-90 transition-opacity">
          <BrandMark className="h-12 w-16" />
          <span className="font-bold hero-white text-xl tracking-tight">MentorLink</span>
        </Link>

        {/* Minimal Tagline */}
        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold hero-white tracking-tight leading-tight">
            Cultivating Growth.
          </h1>
          <p className="text-sm sm:text-base hero-white-muted mt-2 font-medium">
            IIT Madras BS Degree Mentoring Ecosystem
          </p>
        </div>
      </section>

      {/* 40% Dotted Grid */}
      <main className="w-full lg:w-[40%] flex flex-col justify-between p-6 sm:p-10 relative select-none">
        {/* Top Bar */}
        <div className="flex justify-end mb-4 relative z-10">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme mode"
            className="p-2 rounded-full hazy-control text-xs font-bold transition cursor-pointer"
          >
            {isDark ? <Sun size={15} className="text-yellow-400 fill-yellow-400" /> : <Moon size={15} className="text-black/80" />}
          </button>
        </div>

        {/* Form Container */}
        <div className="my-auto max-w-sm w-full mx-auto hazy-glass-card p-6 sm:p-7 space-y-5 relative z-10">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold hazy-title tracking-tight">
              Sign In
            </h2>
            <p className="text-xs hazy-subtitle mt-1 leading-relaxed">
              Students: use your IITM Google account. Mentors: any Google account
            </p>
          </div>

          {/* Primary Action */}
          {loginError && (
            <p className="text-xs text-red-600 dark:text-red-400 text-center">{loginError}</p>
          )}
          <GoogleAuthButton mode="signin" onCredential={handleGoogleCredential} disabled={loading} />

          {/* Email / password sign-in (local testing accounts) */}
          <div className="pt-3 border-t border-black/10 dark:border-white/10">
            <p className="text-[10px] font-medium hazy-label mb-2 text-center">
              Or sign in with email
            </p>
            <form onSubmit={handleManualLogin} className="space-y-2">
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (e.g. neha.verma@mentorlink.local)"
                className="input text-xs"
              />
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="input text-xs"
              />
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-2 text-xs disabled:opacity-50"
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          </div>

          {/* Quick Demo Portals */}
          <div className="pt-3 border-t border-black/10 dark:border-white/10">
            <p className="text-[10px] font-medium hazy-label mb-2 text-center">
              Quick Portals
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => handleDemoLogin('student')}
                className="flex flex-col items-center gap-1 p-2 rounded-xl hazy-control cursor-pointer text-[11px] font-medium"
              >
                <GraduationCap size={15} className="text-emerald-500" />
                <span className="hazy-subtitle">Student</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin('mentor')}
                className="flex flex-col items-center gap-1 p-2 rounded-xl hazy-control cursor-pointer text-[11px] font-medium"
              >
                <Briefcase size={15} className="text-yellow-500 dark:text-yellow-400" />
                <span className="hazy-subtitle">Mentor</span>
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin('admin')}
                className="flex flex-col items-center gap-1 p-2 rounded-xl hazy-control cursor-pointer text-[11px] font-medium"
              >
                <ShieldCheck size={15} className="text-neutral-500 dark:text-neutral-300" />
                <span className="hazy-subtitle">Admin</span>
              </button>
            </div>
          </div>

          {/* Footer Link */}
          <div className="text-center pt-1">
            <p className="text-xs hazy-subtitle">
              New here?{' '}
              <Link to="/register" className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">
                Get started
              </Link>
            </p>
          </div>
        </div>

        {/* Subtle Bottom Note */}
        <div className="text-center text-[11px] hazy-subtitle relative z-10 pt-3">
          IIT Madras BS Mentoring
        </div>
      </main>
    </div>
  );
}

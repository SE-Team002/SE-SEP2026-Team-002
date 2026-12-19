import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '@/context/ThemeContext';
import { Sun, Moon } from 'lucide-react';
import BrandMark from '@/components/common/BrandMark';
import GoogleAuthButton from '@/components/common/GoogleAuthButton';
import { useAuth } from '@/context/AuthContext';
import { portalHome } from '@/utils/routes';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();

  const [role, setRole] = useState<'student' | 'mentor'>('student');
  const [googleError, setGoogleError] = useState('');
  // Shown after a mentor signs up: the account is waiting for admin approval.
  const [googleNotice, setGoogleNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const { loginWithGoogle } = useAuth();

  async function handleGoogleCredential(idToken: string) {
    setLoading(true);
    setGoogleError('');
    setGoogleNotice('');
    try {
      const session = await loginWithGoogle(idToken, role);
      navigate(session.isNewUser ? '/onboarding' : portalHome(session.user.role));
    } catch (err: unknown) {
      const authError = err as {
        response?: { data?: { message?: string; account_status?: string } };
        message?: string;
      };
      const data = authError.response?.data;
      if (data?.account_status === 'pending_approval') {
        setGoogleNotice(data.message || 'Your mentor account is awaiting admin approval.');
      } else {
        setGoogleError(data?.message || authError.message || 'Google sign-up failed.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="dashboard-palette min-h-screen flex flex-col lg:flex-row text-black dark:text-white">
      {/* Artwork Showcase: 60% */}
      <section className="relative w-full lg:w-[60%] min-h-[300px] lg:h-screen lg:sticky lg:top-0 shrink-0 flex flex-col justify-between p-8 sm:p-14 overflow-hidden select-none border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/10">
        <div className="absolute inset-0 z-0">
          <img
            src="/signin.jpg"
            alt="MentorLink"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d1c12]/95 via-[#102216]/55 to-[#102216]/65 dark:from-[#08090c]/95 dark:via-[#08090c]/45 dark:to-[#08090c]/60" />
        </div>

        <Link to="/" aria-label="MentorLink home" className="relative z-10 flex items-center gap-3 hover:opacity-90 transition-opacity">
          <BrandMark className="h-12 w-16" />
          <span className="font-bold hero-white text-xl tracking-tight">MentorLink</span>
        </Link>

        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold hero-white tracking-tight leading-tight">
            Join the Network.
          </h1>
          <p className="text-sm sm:text-base hero-white-muted mt-2 font-medium">
            IIT Madras BS Degree Mentoring Ecosystem
          </p>
        </div>
      </section>

      {/* 40% Dotted Grid */}
      <main className="w-full lg:w-[40%] flex flex-col justify-between p-6 sm:p-10 relative select-none">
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

        <div className="my-auto max-w-sm w-full mx-auto hazy-glass-card p-6 sm:p-7 space-y-5 relative z-10">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold hazy-title tracking-tight">
              Create Account
            </h2>
            <p className="text-xs hazy-subtitle mt-1 leading-relaxed">
              Automated onboarding for students and BS alumni
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRole('student')}
              className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                role === 'student'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'hazy-control hazy-subtitle'
              }`}
            >
              Student
            </button>
            <button
              type="button"
              onClick={() => setRole('mentor')}
              className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                role === 'mentor'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'hazy-control hazy-subtitle'
              }`}
            >
              Mentor
            </button>
          </div>

          {googleError && (
            <p className="text-xs text-red-600 dark:text-red-400 text-center">{googleError}</p>
          )}
          {googleNotice && (
            <p role="status" className="text-xs text-emerald-700 dark:text-emerald-400 text-center">
              {googleNotice}
            </p>
          )}

          <GoogleAuthButton mode="signup" onCredential={handleGoogleCredential} disabled={loading} />

          <div className="text-center pt-2 border-t border-black/10 dark:border-white/10">
            <p className="text-xs hazy-subtitle">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">
                Sign In
              </Link>
            </p>
          </div>
        </div>

        <div className="text-center text-[11px] hazy-subtitle relative z-10 pt-3">
          IIT Madras BS Mentoring
        </div>
      </main>
    </div>
  );
}

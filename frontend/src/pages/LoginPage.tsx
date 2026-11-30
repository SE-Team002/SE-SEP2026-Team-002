import { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { portalHome } from '@/utils/routes';
import { useTheme } from '@/context/ThemeContext';
import {
  GraduationCap, Briefcase, ShieldCheck, Sun, Moon
} from 'lucide-react';
import BrandMark from '@/components/common/BrandMark';
import GoogleAuthButton from '@/components/common/GoogleAuthButton';

const DEMO_CREDENTIALS: Record<'student' | 'mentor' | 'admin', { email: string; password: string }> = {
  student: { email: 'student2@mentorlink.local', password: 'DemoPass123' },
  mentor: { email: 'mentor2@mentorlink.local', password: 'DemoPass123' },
  admin: { email: 'admin@mentorlink.local', password: 'DemoPass123' },
};

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const mainRef = useRef<HTMLElement>(null);
  const [mousePos, setMousePos] = useState({ x: 170, y: 280 });
  const [isHovered, setIsHovered] = useState(false);

  function handleMouseMove(e: React.MouseEvent) {
    if (!mainRef.current) return;
    const rect = mainRef.current.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
    setIsHovered(true);
  }

  function handleMouseLeave() {
    setIsHovered(false);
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
      navigate(session.isNewUser ? '/onboarding' : portalHome(session.user.role));
    } catch (err: unknown) {
      const authError = err as { response?: { data?: { message?: string } }; message?: string };
      setLoginError(authError.response?.data?.message || authError.message || 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f8faf9] dark:bg-[#08090c] text-black dark:text-white transition-colors duration-200">
      {/* Artwork Showcase: 60% */}
      <section className="relative w-full lg:w-[60%] min-h-[300px] lg:min-h-screen flex flex-col justify-between p-8 sm:p-14 overflow-hidden select-none border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/10">
        <div className="absolute inset-0 z-0">
          <img
            src="/signin.jpg"
            alt="MentorLink"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#142417]/90 via-[#142417]/30 to-[#142417]/50 dark:from-[#08090c]/90 dark:via-[#08090c]/30 dark:to-[#08090c]/50" />
        </div>

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <BrandMark className="h-12 w-16" />
          <span className="font-bold text-white text-xl tracking-tight">MentorLink</span>
        </div>

        {/* Minimal Tagline */}
        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Cultivating Growth.
          </h1>
          <p className="text-sm sm:text-base text-white/80 mt-2 font-medium">
            IIT Madras BS Degree Mentoring Ecosystem
          </p>
        </div>
      </section>

      {/* 40% Dotted Grid with Swirly Cursor Hue */}
      <main
        ref={mainRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={handleMouseLeave}
        className="dotted-grid-canvas w-full lg:w-[40%] flex flex-col justify-between p-6 sm:p-10 relative select-none"
      >
        {/* Swirly hue tracking cursor */}
        <div
          className="swirly-cursor-hue"
          style={{
            left: `${mousePos.x}px`,
            top: `${mousePos.y}px`,
            opacity: isHovered ? 1 : 0.75,
          }}
        />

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

        {/* Form Container: Hazy Frosted Glass Card */}
        <div className="my-auto max-w-sm w-full mx-auto hazy-glass-card p-6 sm:p-7 space-y-5 relative z-10">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold hazy-title tracking-tight">
              Sign In
            </h2>
            <p className="text-xs hazy-subtitle mt-1 leading-relaxed">
              Use your official IITM Google account
            </p>
          </div>

          {/* Primary Action */}
          {loginError && (
            <p className="text-xs text-red-600 dark:text-red-400 text-center">{loginError}</p>
          )}
          <GoogleAuthButton mode="signin" onCredential={handleGoogleCredential} disabled={loading} />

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
              <Link to="/onboarding" className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline">
                Get started
              </Link>
            </p>
          </div>
        </div>

        {/* Subtle Bottom Note */}
        <div className="text-center text-[10px] hazy-subtitle opacity-75 relative z-10 pt-3">
          IIT Madras BS Mentoring
        </div>
      </main>
    </div>
  );
}

import { useState, useRef } from 'react';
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

  const mainRef = useRef<HTMLElement>(null);
  const [mousePos, setMousePos] = useState({ x: 170, y: 280 });
  const [isHovered, setIsHovered] = useState(false);
  const [role, setRole] = useState<'student' | 'mentor'>('student');
  const [googleError, setGoogleError] = useState('');
  const [loading, setLoading] = useState(false);
  const { loginWithGoogle } = useAuth();

  async function handleGoogleCredential(idToken: string) {
    setLoading(true);
    setGoogleError('');
    try {
      const session = await loginWithGoogle(idToken, role);
      navigate(session.isNewUser ? '/onboarding' : portalHome(session.user.role));
    } catch (err: unknown) {
      const authError = err as { response?: { data?: { message?: string } }; message?: string };
      setGoogleError(authError.response?.data?.message || authError.message || 'Google sign-up failed.');
    } finally {
      setLoading(false);
    }
  }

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

        <div className="relative z-10 flex items-center gap-3">
          <BrandMark className="h-12 w-16" />
          <span className="font-bold text-white text-xl tracking-tight">MentorLink</span>
        </div>

        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Join the Network.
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

        <div className="text-center text-[10px] hazy-subtitle opacity-75 relative z-10 pt-3">
          IIT Madras BS Mentoring
        </div>
      </main>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Sun,
  Moon,
  Pause,
  Play,
  Sparkles,
  Check,
  Lock,
  GraduationCap,
  Briefcase,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { portalHome } from '@/utils/routes';
import BrandMark from '@/components/common/BrandMark';
import AuroraCanvas from '@/components/reactbits/AuroraCanvas';
import HeroKineticDisplay from '@/components/reactbits/HeroKineticDisplay';
import MagneticButton from '@/components/reactbits/MagneticButton';
import TiltStage from '@/components/reactbits/TiltStage';
import AppleReveal from '@/components/reactbits/AppleReveal';

type RoleId = 'student' | 'mentor' | 'admin';

interface RoleStage {
  id: RoleId;
  label: string;
  numeral: string;
  icon: typeof GraduationCap;
  headline: string;
  summary: string;
  steps: { title: string; detail: string }[];
  ctaLabel: string;
  ctaPath: string;
}

const ROLES: RoleStage[] = [
  {
    id: 'student',
    label: 'Students',
    numeral: '01',
    icon: GraduationCap,
    headline: 'Walk a clear path backed by alumni who solved it.',
    summary:
      'Set your IITM BS level, skills, and problem statement. Discover open mentors ranked by real skill alignment and collaborate privately.',
    steps: [
      {
        title: 'Degree & Goal Alignment',
        detail:
          'Built across BS in Data Science & Applications, Electronic Systems, Aeronautics & Space Technology, and Management & Data Science.',
      },
      {
        title: 'Direct Request Briefs',
        detail: 'Pitch your specific goals and expected outcome directly to verified alumni.',
      },
      {
        title: 'Mutual Mentor Sessions',
        detail: 'Confirm attendance, capture topics, and track non-evaluative milestones together.',
      },
    ],
    ctaLabel: 'Start Student Onboarding',
    ctaPath: '/onboarding',
  },
  {
    id: 'mentor',
    label: 'Mentors',
    numeral: '02',
    icon: Briefcase,
    headline: 'High-signal mentoring without calendar chaos.',
    summary:
      'Protect your focus with controlled weekly mentee caps, review clear student intent before accepting, and guide milestones effortlessly.',
    steps: [
      {
        title: 'Automated Capacity Lock',
        detail: 'Your availability locks automatically once active mentee slots fill, with zero cold-message overload.',
      },
      {
        title: 'Intentional Intake',
        detail: 'Read each learner’s problem statement and skill overlap before clicking accept.',
      },
      {
        title: 'Focused Guidance',
        detail: 'Assign concrete roadmap tasks and hold structured session check-ins.',
      },
    ],
    ctaLabel: 'Open Mentor Portal',
    ctaPath: '/login',
  },
  {
    id: 'admin',
    label: 'Admin & IIC',
    numeral: '03',
    icon: ShieldCheck,
    headline: 'Full cohort clarity with zero intrusion on pair privacy.',
    summary:
      'Verify alumni and CSR sponsors, handle reallotment transitions atomically, and export live CSV analytics.',
    steps: [
      {
        title: 'Verified Alumni & CSR Pool',
        detail: 'Onboard internal IITM BS graduates and external industry sponsor organizations.',
      },
      {
        title: 'Atomic Reallotments',
        detail: 'Transition mismatched pairs cleanly while preserving dedicated mentor pairing.',
      },
      {
        title: 'Privacy-First Analytics',
        detail: 'Export cohort metrics and session counts while pair chats stay private to the pair.',
      },
    ],
    ctaLabel: 'Explore Admin Portal',
    ctaPath: '/login',
  },
];

const TICKER_TOP = [
  'VERIFIED IITM ALUMNI',
  'DIRECT MENTOR PAIRING',
  'PRIVATE PAIR MESSAGING',
  'MUTUAL SESSION CHECK-INS',
];

const TICKER_BOTTOM = [
  'BS IN DATA SCIENCE AND APPLICATIONS',
  'BS IN ELECTRONIC SYSTEMS',
  'BS IN AERONAUTICS AND SPACE TECHNOLOGY',
  'BS IN MANAGEMENT AND DATA SCIENCE',
];

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const dashboardUrl = user ? portalHome(user.role) : '/login';

  const [motionPaused, setMotionPaused] = useState(false);
  const [activeRole, setActiveRole] = useState<RoleId>('student');
  const progressRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<RoleId, HTMLButtonElement | null>>({
    student: null,
    mentor: null,
    admin: null,
  });

  // Fallback for browsers without native CSS animation-timeline: scroll()
  useEffect(() => {
    const bar = progressRef.current;
    if (!bar) return;
    if (CSS.supports('animation-timeline', 'scroll()')) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const onScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const pct = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      bar.style.transform = `scaleX(${pct})`;
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function selectRole(id: RoleId, moveFocus = false) {
    setActiveRole(id);
    const btn = tabRefs.current[id];
    if (btn) {
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (moveFocus) btn.focus();
    }
  }

  function handleTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = -1;
    if (e.key === 'ArrowRight') next = (index + 1) % ROLES.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + ROLES.length) % ROLES.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = ROLES.length - 1;

    if (next !== -1) {
      e.preventDefault();
      selectRole(ROLES[next].id, true);
    }
  }

  return (
    <div
      data-paused={motionPaused ? 'true' : 'false'}
      className="landing-shell min-h-screen relative overflow-x-clip bg-[#f4f7f4] dark:bg-[#050706] text-[#09090b] dark:text-white transition-colors duration-300"
    >
      {/* Top Scroll Progress Beam */}
      <div ref={progressRef} aria-hidden="true" className="scroll-progress-beam" />

      {/* Volumetric Emerald & Saffron Gold Silk + Neural Constellation Canvas */}
      <AuroraCanvas paused={motionPaused} />

      <a
        href="#main-content"
        className="visually-hidden fixed top-4 left-4 z-50 px-4 py-2.5 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-lg"
      >
        Skip to main content
      </a>

      <main id="main-content" tabIndex={-1} className="relative z-10">
        {/* ════════════════════════════════════════════════════════════════════
            ACT I — FULL-VIEWPORT KINETIC HERO + MAX-SIZE ARTWORK SHOWCASE
            ════════════════════════════════════════════════════════════════════ */}
        <section className="relative min-h-[100svh] max-w-[90rem] mx-auto px-4 sm:px-8 pt-6 pb-16 flex flex-col justify-between gap-8">
          {/* Minimal Floating Corner Controls (No Navbar) */}
          <div className="relative z-20 flex items-center justify-between gap-4">
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <BrandMark className="h-9 w-11" />
              <span className="font-extrabold text-base sm:text-lg tracking-tight hazy-title">
                MentorLink
              </span>
            </Link>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMotionPaused((p) => !p)}
                aria-label={motionPaused ? 'Play background animations' : 'Pause background animations'}
                title={motionPaused ? 'Play animations' : 'Pause animations'}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full hazy-control text-[11px] font-semibold cursor-pointer"
              >
                {motionPaused ? (
                  <>
                    <Play size={12} aria-hidden="true" className="text-emerald-600 dark:text-emerald-400" />
                    <span className="hidden sm:inline">Play motion</span>
                  </>
                ) : (
                  <>
                    <Pause size={12} aria-hidden="true" className="text-yellow-600 dark:text-yellow-400" />
                    <span className="hidden sm:inline">Pause motion</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-2.5 rounded-full hazy-control cursor-pointer"
              >
                {isDark ? (
                  <Sun size={15} aria-hidden="true" className="text-yellow-400 fill-yellow-400" />
                ) : (
                  <Moon size={15} aria-hidden="true" className="text-[#143026]" />
                )}
              </button>
            </div>
          </div>

          {/* Hero Split: Kinetic Typography + Maximum Square Artwork shifted right */}
          <div className="relative z-10 my-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="hero-mask-rise inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/85 dark:bg-emerald-500/15 border border-emerald-800/20 dark:border-emerald-400/25 backdrop-blur-md shadow-xs">
                <Sparkles size={13} aria-hidden="true" className="text-[#b45309] dark:text-yellow-400" />
                <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#064e3b] dark:text-emerald-300">
                  IIT Madras BS · Mentoring
                </span>
              </div>

              <HeroKineticDisplay paused={motionPaused} />

              <p className="hero-mask-rise-delay-2 text-base sm:text-lg text-[#143026]/90 dark:text-white/75 leading-relaxed font-medium">
                Pair verified IIT Madras alumni and industry pioneers with focused BS learners, built
                for dedicated mentorship, real skill alignment, and complete pair privacy.
              </p>

              <div className="hero-mask-rise-delay-2 flex flex-wrap items-center gap-3.5 pt-1">
                <MagneticButton
                  to={isAuthenticated ? dashboardUrl : '/onboarding'}
                  className="btn-primary py-3.5 px-7 rounded-full text-sm shadow-xl"
                >
                  <span>{isAuthenticated ? 'Enter Dashboard' : 'Get Started'}</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </MagneticButton>

                <MagneticButton
                  to="/login"
                  className="btn-secondary py-3.5 px-6 rounded-full text-sm"
                >
                  <span>Sign In / Portals</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </MagneticButton>
              </div>
            </div>

            <div className="lg:col-span-6 hero-mask-rise-delay-1 flex justify-end">
              <TiltStage className="rounded-[36px] overflow-visible w-full max-w-[580px] xl:max-w-[620px] ml-auto">
                <div className="relative aspect-square w-full rounded-[36px] overflow-hidden border border-black/15 dark:border-white/15 shadow-2xl">
                  <img
                    src="/illustration.jpg"
                    alt="MentorLink collaborative mentorship artwork"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              </TiltStage>
            </div>
          </div>

          <div className="relative z-10 flex justify-center pb-2">
            <button
              type="button"
              aria-label="Scroll down to explore more"
              onClick={() => {
                const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                document.getElementById('discovery')?.scrollIntoView({
                  behavior: reduceMotion ? 'auto' : 'smooth',
                  block: 'start',
                });
              }}
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-emerald-900/25 bg-white/70 text-emerald-900 shadow-lg backdrop-blur-md transition-transform duration-300 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-emerald-300/30 dark:bg-emerald-500/10 dark:text-emerald-200"
            >
              <ChevronDown size={22} aria-hidden="true" className="motion-safe:animate-bounce" />
            </button>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════════
            OPPOSING DUAL KINETIC RIBBON (FULL-BLEED)
            ════════════════════════════════════════════════════════════════════ */}
        <section
          aria-label="Program highlights"
          className="py-10 sm:py-14 border-y border-black/15 dark:border-white/10 overflow-hidden bg-white/80 dark:bg-black/40 backdrop-blur-md space-y-4"
        >
          <div className="marquee-track-left flex items-center gap-8 w-max">
            {[...TICKER_TOP, ...TICKER_TOP, ...TICKER_TOP].map((label, i) => (
              <div
                key={`t-${i}`}
                aria-hidden={i >= TICKER_TOP.length ? true : undefined}
                className={`flex items-center gap-8 shrink-0 ${i >= TICKER_TOP.length ? 'marquee-dup' : ''}`}
              >
                <span className="text-2xl sm:text-4xl font-black tracking-tight text-[#09090b] dark:text-white whitespace-nowrap">
                  {label}
                </span>
                <span aria-hidden="true" className="text-xl text-[#059669] dark:text-emerald-400">
                  ✦
                </span>
              </div>
            ))}
          </div>

          <div className="marquee-track-right flex items-center gap-8 w-max">
            {[...TICKER_BOTTOM, ...TICKER_BOTTOM, ...TICKER_BOTTOM].map((label, i) => (
              <div
                key={`b-${i}`}
                aria-hidden={i >= TICKER_BOTTOM.length ? true : undefined}
                className={`flex items-center gap-8 shrink-0 ${i >= TICKER_BOTTOM.length ? 'marquee-dup' : ''}`}
              >
                <span className="text-xl sm:text-3xl font-extrabold tracking-widest text-[#065f46] dark:text-yellow-300/85 whitespace-nowrap">
                  {label}
                </span>
                <span aria-hidden="true" className="text-lg text-[#b45309] dark:text-emerald-400">
                  •
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════════
            ACT II — STAGE 01: PARALLAX DISCOVERY SHOWCASE
            ════════════════════════════════════════════════════════════════════ */}
        <section
          id="discovery"
          className="parallax-stage max-w-7xl mx-auto px-4 sm:px-8 py-24 sm:py-32 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center"
        >
          <div className="lg:col-span-6 space-y-6 parallax-down">
            <div className="flex items-baseline gap-4">
              <span className="text-5xl sm:text-7xl font-black tracking-tighter text-[#059669]/75 dark:text-emerald-400/75 select-none">
                01
              </span>
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#047857] dark:text-emerald-400">
                Intelligent Discovery
              </span>
            </div>

            <AppleReveal>
              <h2 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.08] text-[#09090b] dark:text-white">
                Matched on skills, goals, and lived experience.
              </h2>
            </AppleReveal>

            <AppleReveal delayMs={100}>
              <p className="text-base sm:text-lg text-[#143026]/90 dark:text-white/70 leading-relaxed max-w-lg">
                Skip cold outreach. Filter verified IIT Madras BS alumni and CSR partner mentors by
                your degree program, career goals, and real open weekly slots.
              </p>
            </AppleReveal>

            <AppleReveal delayMs={180}>
              <div className="flex flex-wrap gap-2.5 pt-2">
                {[
                  'BS in Data Science and Applications',
                  'BS in Electronic Systems',
                  'BS in Aeronautics and Space Technology',
                  'BS in Management and Data Science',
                ].map((program) => (
                  <span
                    key={program}
                    className="px-4 py-2 rounded-full text-xs font-bold bg-white/90 dark:bg-emerald-500/15 text-[#064e3b] dark:text-emerald-300 border border-emerald-700/25 dark:border-emerald-400/20 shadow-xs"
                  >
                    {program}
                  </span>
                ))}
              </div>
            </AppleReveal>
          </div>

          <div className="lg:col-span-6 parallax-up">
            <TiltStage maxDeg={9}>
              <div className="stage-panel relative rounded-[36px] p-6 sm:p-10 bg-white/95 dark:bg-[#0b1812]/95 text-[#09090b] dark:text-white border border-emerald-800/15 dark:border-emerald-400/20 shadow-2xl overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(16,185,129,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(234,179,8,0.10),transparent_55%)]"
                />

                <div className="relative z-10 space-y-6">
                  <div className="flex items-center justify-between border-b border-black/10 dark:border-white/15 pb-5">
                    <div>
                      <p className="text-[11px] uppercase tracking-widest text-[#b45309] dark:text-yellow-300 font-bold">
                        Top Candidate Match
                      </p>
                      <p className="text-2xl font-extrabold mt-1 text-[#09090b] dark:text-white">Rahul Verma</p>
                      <p className="text-xs text-[#143026]/85 dark:text-white/80">Industry Mentor · IITM BS Alumni (&apos;21)</p>
                    </div>
                    <div className="text-right">
                      <p className="text-4xl font-black text-[#059669] dark:text-emerald-400">96%</p>
                      <p className="text-[10px] uppercase tracking-wider text-[#143026]/80 dark:text-white/75 font-bold">
                        Goal Fit
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#143026] dark:text-white/85">
                      <span>Aligned On: Degree Track, Career Goals, Research</span>
                      <span className="text-[#047857] dark:text-emerald-300 font-bold">Slot Open</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div className="h-full w-[96%] rounded-full bg-gradient-to-r from-[#059669] via-[#10b981] to-[#eab308]" />
                    </div>
                  </div>

                  <div className="levitate-slow-delay flex items-center justify-between p-4 rounded-2xl bg-[#f4f7f4] dark:bg-white/10 backdrop-blur-md border border-emerald-800/15 dark:border-white/15">
                    <div className="flex items-center gap-3">
                      <Lock size={16} aria-hidden="true" className="text-[#b45309] dark:text-yellow-300" />
                      <span className="text-xs font-bold text-[#09090b] dark:text-white">Private Pair Workspace Included</span>
                    </div>
                    <Check size={16} aria-hidden="true" className="text-[#059669] dark:text-emerald-400" />
                  </div>
                </div>
              </div>
            </TiltStage>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════════
            ACT III — FULL-BLEED MONUMENTAL ZERO-NOISE SWEEP
            ════════════════════════════════════════════════════════════════════ */}
        <section
          id="monument"
          className="relative py-20 sm:py-28 overflow-hidden text-[#09090b] dark:text-white"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(5,150,105,0.09)_0%,transparent_68%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.18)_0%,transparent_68%)]"
          />

          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 text-center space-y-6">
            <p className="text-xs font-bold uppercase tracking-[0.26em] text-[#b45309] dark:text-yellow-300">
              02 · Pure Focus Architecture
            </p>

            <div className="monument-scale py-4">
              <p className="text-[4rem] sm:text-[7.5rem] lg:text-[9.5rem] font-black leading-none tracking-[-0.05em] kinetic-gradient-text bg-gradient-to-r from-[#064e3b] via-[#059669] to-[#b45309] dark:from-white dark:via-emerald-200 dark:to-yellow-300 bg-clip-text text-transparent select-none">
                ZERO NOISE.
              </p>
            </div>

            <AppleReveal>
              <h2 className="text-2xl sm:text-4xl font-bold tracking-tight max-w-2xl mx-auto text-[#09090b] dark:text-white">
                Dedicated alumni pairing without waitlist bloat or cold spam.
              </h2>
            </AppleReveal>

            <AppleReveal delayMs={100}>
              <p className="text-sm sm:text-base text-[#143026]/85 dark:text-white/75 max-w-xl mx-auto leading-relaxed">
                Conversations stay private to the active pair, session attendance requires mutual
                sign-off, and atomic reallotments ensure no learner is ever left stranded.
              </p>
            </AppleReveal>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════════
            ACT IV — INTERACTIVE PORTAL CURTAIN SHOWCASE
            ════════════════════════════════════════════════════════════════════ */}
        <section id="portals" className="max-w-7xl mx-auto px-4 sm:px-8 py-24 sm:py-32 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-black/15 dark:border-white/10 pb-8">
            <AppleReveal>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#047857] dark:text-emerald-400">
                03 · Three Perspectives
              </p>
              <h2 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] mt-2 text-[#09090b] dark:text-white">
                Step inside your workspace.
              </h2>
            </AppleReveal>

            <div
              role="tablist"
              aria-label="Portal perspectives"
              className="flex items-center gap-2 overflow-x-auto shrink-0 pb-1"
            >
              {ROLES.map((role, index) => {
                const isSelected = activeRole === role.id;
                const Icon = role.icon;
                return (
                  <button
                    key={role.id}
                    ref={(el) => {
                      tabRefs.current[role.id] = el;
                    }}
                    id={`portal-curtain-tab-${role.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => selectRole(role.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    className={`rb-tab-btn relative inline-flex items-center gap-2 px-5 py-3 text-sm font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-[#047857] dark:text-emerald-300'
                        : 'text-[#143026]/75 dark:text-white/60 hover:text-[#09090b] dark:hover:text-white'
                    }`}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{role.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            {ROLES.map((role) => {
              const isSelected = activeRole === role.id;
              return (
                <div
                  key={role.id}
                  role="tabpanel"
                  aria-labelledby={`portal-curtain-tab-${role.id}`}
                  hidden={!isSelected}
                  tabIndex={isSelected ? 0 : undefined}
                >
                  <div className="curtain-panel-enter grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                    <div className="lg:col-span-5 space-y-6">
                      <span className="text-6xl font-black tracking-tighter text-[#b45309]/80 dark:text-yellow-300/80 block">
                        {role.numeral}
                      </span>
                      <h3 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-[#09090b] dark:text-white">
                        {role.headline}
                      </h3>
                      <p className="text-sm sm:text-base text-[#143026]/85 dark:text-white/70 leading-relaxed">
                        {role.summary}
                      </p>
                      <div className="pt-2">
                        <MagneticButton
                          to={role.ctaPath}
                          className="btn-primary py-3 px-6 rounded-full text-xs sm:text-sm"
                        >
                          <span>{role.ctaLabel}</span>
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </MagneticButton>
                      </div>
                    </div>

                    <ol className="lg:col-span-7 divide-y divide-black/10 dark:divide-white/10">
                      {role.steps.map((step, idx) => (
                        <li key={step.title} className="py-6 first:pt-0 last:pb-0 flex items-start gap-6">
                          <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-emerald-600/15 text-[#064e3b] dark:text-emerald-300 border border-emerald-700/25 dark:border-emerald-400/20 shrink-0 mt-1">
                            0{idx + 1}
                          </span>
                          <div>
                            <h4 className="text-lg sm:text-xl font-bold tracking-tight text-[#09090b] dark:text-white">
                              {step.title}
                            </h4>
                            <p className="text-sm text-[#143026]/85 dark:text-white/70 mt-1.5 leading-relaxed">
                              {step.detail}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════════
            ACT V — ARCHITECTURAL FINALE SHOWCASE
            ════════════════════════════════════════════════════════════════════ */}
        <section className="relative z-10 py-14 sm:py-20 px-4 sm:px-8 max-w-7xl mx-auto">
          <div className="relative min-h-[440px] sm:min-h-[500px] rounded-[36px] overflow-hidden border border-emerald-900/15 dark:border-white/15 shadow-2xl flex items-end bg-[#07180f]">
            <img
              src="/signin.jpg"
              alt="Mentorship growth illustration"
              className="absolute inset-0 w-full h-full object-cover object-right"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#04120b]/95 via-[#061c12]/85 to-[#061c12]/30"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#04120b]/85 via-transparent to-transparent"
            />

            <div className="relative z-10 w-full px-6 sm:px-12 py-12 sm:py-16 text-[#ffffff] space-y-6">
              <AppleReveal>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#fde047]">
                  Ready When You Are
                </p>
                <h2 className="preserve-white-heading text-3xl sm:text-5xl lg:text-6xl font-black tracking-[-0.04em] leading-[1.02] max-w-2xl mt-3 text-[#ffffff]">
                  Your next leap starts with one conversation.
                </h2>
              </AppleReveal>

              <AppleReveal delayMs={120}>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <MagneticButton
                    to="/onboarding"
                    className="inline-flex items-center gap-2 rounded-full bg-[#ffffff] text-[#09090b] hover:bg-emerald-50 text-sm font-extrabold px-8 py-4 shadow-2xl transition-colors"
                  >
                    <span>Start Onboarding</span>
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </MagneticButton>

                  <MagneticButton
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-full border border-[#ffffff]/60 bg-[#04120b]/70 backdrop-blur-md text-[#ffffff] hover:bg-[#04120b]/90 text-sm font-bold px-7 py-4 transition-colors"
                  >
                    <span>Create Account</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </MagneticButton>
                </div>
              </AppleReveal>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-black/15 dark:border-white/10 bg-white/80 dark:bg-black/60 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#143026]/85 dark:text-white/70">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-6 w-8" />
            <span className="font-bold text-[#09090b] dark:text-white">MentorLink</span>
            <span>· IIT Madras BS Mentoring Ecosystem</span>
          </div>

          <div className="flex items-center gap-6 font-semibold">
            <Link to="/login" className="text-[#09090b] dark:text-white hover:text-[#059669] dark:hover:text-emerald-400 transition-colors">
              Sign In
            </Link>
            <Link to="/register" className="text-[#09090b] dark:text-white hover:text-[#059669] dark:hover:text-emerald-400 transition-colors">
              Register
            </Link>
            <Link to="/onboarding" className="text-[#09090b] dark:text-white hover:text-[#059669] dark:hover:text-emerald-400 transition-colors">
              Onboarding
            </Link>
            <Link to="/privacy" className="text-[#09090b] dark:text-white hover:text-[#059669] dark:hover:text-emerald-400 transition-colors">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { portalHome } from '@/utils/routes';
import BrandMark from '@/components/common/BrandMark';
import { studentsApi } from '@/api/students';
import { mentorsApi } from '@/api/mentors';
import { useTheme } from '@/context/ThemeContext';
import {
  GraduationCap, CheckCircle2, ArrowRight, ArrowLeft,
  Briefcase, Loader2, ChevronRight, Sun, Moon
} from 'lucide-react';

type OnboardingStep = 'role' | 'verify' | 'profile' | 'allotment';
type Role = 'student' | 'mentor';
type StudentLevel = 'degree_approaching_grad' | 'diploma_foundation';

const stepIndexMap: Record<OnboardingStep, number> = {
  role: 1,
  verify: 2,
  profile: 3,
  allotment: 4,
};

export default function OnboardingPage() {
  const { user, token, loginDemo } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const mainRef = useRef<HTMLElement>(null);
  const [mousePos, setMousePos] = useState({ x: 170, y: 280 });
  const [isHovered, setIsHovered] = useState(false);
  const [authError, setAuthError] = useState('');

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

  const [step, setStep] = useState<OnboardingStep>('role');
  const [role, setRole] = useState<Role>(user?.role === 'mentor' ? 'mentor' : 'student');
  const [googleAccount, setGoogleAccount] = useState({
    name: user?.name || 'Aman Sagar',
    email: user?.email || '23f3001369@ds.study.iitm.ac.in',
  });

  // Verification state
  const [isVerifying, setIsVerifying] = useState(false);
  const [, setVerificationPassed] = useState(false);
  const [studentLevel, setStudentLevel] = useState<StudentLevel>('degree_approaching_grad');

  // Student Profile fields
  const [studentDegree, setStudentDegree] = useState('BS in Data Science & Applications');
  const [studentInterests, setStudentInterests] = useState<string[]>(['Machine Learning & AI', 'System Design']);
  const [studentNeeds, setStudentNeeds] = useState<string[]>(['Resume & Portfolio Review', 'Mock Technical Interviews']);
  const [studentGoal, setStudentGoal] = useState('Transition from BS coursework into an industry ML Engineering role.');

  // Mentor Profile fields
  const [mentorGradYear, setMentorGradYear] = useState(2021);
  const [mentorRole, setMentorRole] = useState('ML Engineer');
  const [mentorCompany, setMentorCompany] = useState('Google');
  const [mentorCapacity, setMentorCapacity] = useState(1);
  const [mentorExpertise, setMentorExpertise] = useState<string[]>(['System Design', 'Production ML', 'Interview Prep']);

  // Allotment Simulation state
  const [allotmentStatus, setAllotmentStatus] = useState<'pending' | 'matching' | 'allotted'>('matching');
  const [allottedMatch, setAllottedMatch] = useState<{ name: string; title: string; company: string; note: string } | null>(null);

  // Switch role defaults
  function handleSelectRole(newRole: Role) {
    setRole(newRole);
    if (newRole === 'student') {
      setGoogleAccount({
        name: 'Aman Sagar',
        email: '23f3001369@ds.study.iitm.ac.in',
      });
    } else {
      setGoogleAccount({
        name: 'Rahul Verma',
        email: 'rahul.verma@alumni.iitm.ac.in',
      });
    }
  }

  // Trigger automated backend verification
  function runBackendVerification() {
    setIsVerifying(true);
    setVerificationPassed(false);
    setTimeout(() => {
      setIsVerifying(false);
      setVerificationPassed(true);
    }, 1200);
  }

  // Auto-run verification on entering verify step
  useEffect(() => {
    if (step === 'verify') {
      runBackendVerification();
    }
  }, [step]);

  // Handle Profile Submit -> Allotment step
  function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (role === 'student') {
      studentsApi
        .updateMeProfile({
          cohort: 'Sept-2026',
          program: studentDegree,
          academic_level: studentLevel === 'degree_approaching_grad' ? 'Degree' : 'Diploma',
          career_interests: studentInterests,
          mentoring_needs: studentNeeds.join(', ') || studentGoal,
          seeking_mentor: true,
        })
        .catch(() => {});
    } else {
      mentorsApi
        .updateMeProfile({
          graduation_year: mentorGradYear,
          current_role: mentorRole,
          company: mentorCompany,
          industry: 'Technology',
          max_mentees: mentorCapacity,
          skills: mentorExpertise,
        })
        .catch(() => {});
    }
    setStep('allotment');
    setAllotmentStatus('matching');

    setTimeout(() => {
      if (role === 'student') {
        setAllottedMatch({
          name: 'Rahul Verma',
          title: 'ML Engineer',
          company: 'Google',
          note: 'IITM BS Alum (Class of 2021) • Matches your ML & System Design preference',
        });
      } else {
        setAllottedMatch({
          name: 'Ananya Sharma',
          title: 'BS in Data Science & Applications',
          company: 'Term 9 (Approaching Graduation)',
          note: `Allotted as 1 of your ${mentorCapacity} chosen mentee capacity`,
        });
      }
      setAllotmentStatus('allotted');
    }, 2200);
  }

  function toggleInterest(item: string) {
    setStudentInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  }

  function toggleNeed(item: string) {
    setStudentNeeds((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  }

  function toggleExpertise(item: string) {
    setMentorExpertise((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  }

  async function handleCompleteAndGoDashboard() {
    setAuthError('');
    try {
      if (user && token) {
        navigate(portalHome(user.role));
        return;
      }
      await loginDemo(role);
      navigate(portalHome(role));
    } catch (err) {
      const authError = err as { response?: { data?: { message?: string } }; message?: string };
      setAuthError(authError.response?.data?.message || authError.message || 'Sign in failed.');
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

        {/* Minimal Bottom Info */}
        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Onboarding &amp; Allotment
          </h1>
          <p className="text-sm sm:text-base text-white/80 mt-2 font-medium">
            Step {stepIndexMap[step]} of 4 &bull; IIT Madras BS Degree Mentoring Ecosystem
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

        {/* Top Navigation */}
        <div className="flex items-center justify-between mb-4 relative z-10">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold hazy-subtitle hover:opacity-100 transition"
          >
            <ArrowLeft size={14} />
            <span>Return to Sign In</span>
          </Link>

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
        <div className="my-auto max-w-lg w-full mx-auto space-y-4">
          {/* Stepper Progress */}
          <div className="flex items-center gap-1 sm:gap-1.5 mb-2 text-[11px] font-mono font-bold select-none overflow-x-auto pb-1 relative z-10 scrollbar-none">
            <button
              type="button"
              onClick={() => step !== 'role' && setStep('role')}
              disabled={step === 'role'}
              className={`px-2.5 py-1 rounded-full transition-all shrink-0 ${
                step === 'role'
                  ? 'bg-emerald-600 text-white shadow-xs font-bold'
                  : 'hazy-control text-black/60 dark:text-white/60 hover:opacity-100 cursor-pointer'
              }`}
            >
              1. Account
            </button>
            <ChevronRight size={12} className="hazy-subtitle shrink-0 opacity-40" />
            <button
              type="button"
              onClick={() => (step === 'profile' || step === 'allotment') && setStep('verify')}
              disabled={step === 'role' || step === 'verify'}
              className={`px-2.5 py-1 rounded-full transition-all shrink-0 ${
                step === 'verify'
                  ? 'bg-emerald-600 text-white shadow-xs font-bold'
                  : step === 'profile' || step === 'allotment'
                  ? 'hazy-control text-black/60 dark:text-white/60 hover:opacity-100 cursor-pointer'
                  : 'opacity-40 cursor-not-allowed text-black/30 dark:text-white/30'
              }`}
            >
              2. Verify
            </button>
            <ChevronRight size={12} className="hazy-subtitle shrink-0 opacity-40" />
            <button
              type="button"
              onClick={() => step === 'allotment' && setStep('profile')}
              disabled={step !== 'allotment'}
              className={`px-2.5 py-1 rounded-full transition-all shrink-0 ${
                step === 'profile'
                  ? 'bg-emerald-600 text-white shadow-xs font-bold'
                  : step === 'allotment'
                  ? 'hazy-control text-black/60 dark:text-white/60 hover:opacity-100 cursor-pointer'
                  : 'opacity-40 cursor-not-allowed text-black/30 dark:text-white/30'
              }`}
            >
              3. Profile
            </button>
            <ChevronRight size={12} className="hazy-subtitle shrink-0 opacity-40" />
            <span
              className={`px-2.5 py-1 rounded-full transition-all shrink-0 ${
                step === 'allotment' ? 'bg-emerald-600 text-white shadow-xs font-bold' : 'opacity-40 text-black/40 dark:text-white/40'
              }`}
            >
              4. Allot
            </span>
          </div>

          {/* STEP 1: Account Selection */}
          {step === 'role' && (
            <div className="hazy-glass-card p-5 sm:p-6 space-y-4 animate-in fade-in relative z-10">
              <div>
                <h3 className="text-lg font-semibold hazy-title">Choose Your Role</h3>
                <p className="text-xs hazy-subtitle mt-0.5">
                  Select your account type to proceed
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleSelectRole('student')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer hazy-control ${
                    role === 'student'
                      ? 'border-emerald-500/80 bg-emerald-500/15 ring-1 ring-emerald-500/30'
                      : 'border-black/10 dark:border-white/10'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center mb-2 shadow-xs">
                    <GraduationCap size={18} />
                  </div>
                  <p className="font-semibold text-sm hazy-title">Student</p>
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                    @study.iitm.ac.in
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectRole('mentor')}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer hazy-control ${
                    role === 'mentor'
                      ? 'border-yellow-400/80 bg-yellow-400/15 ring-1 ring-yellow-400/30'
                      : 'border-black/10 dark:border-white/10'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg bg-yellow-400 text-black flex items-center justify-center mb-2 font-bold shadow-xs">
                    <Briefcase size={18} />
                  </div>
                  <p className="font-semibold text-sm hazy-title">BS Alumni</p>
                  <span className="text-[10px] font-mono text-yellow-600 dark:text-yellow-400">
                    @alumni.iitm.ac.in
                  </span>
                </button>
              </div>

              {/* Google Identity Preview */}
              <div className="p-3.5 rounded-2xl hazy-control flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold hazy-title">{googleAccount.name}</p>
                  <p className="text-[10px] hazy-subtitle font-mono">{googleAccount.email}</p>
                </div>
                <span className="badge-emerald text-[9px] font-mono">Google SSO</span>
              </div>

              <button
                onClick={() => setStep('verify')}
                className="btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <span>Continue</span>
                <ArrowRight size={14} />
              </button>

              <div className="pt-2 text-center">
                <Link to="/login" className="text-xs hazy-subtitle hover:underline">
                  Already registered? Return to Sign In
                </Link>
              </div>
            </div>
          )}

          {/* STEP 2: Academic Status Verification */}
          {step === 'verify' && (
            <div className="hazy-glass-card p-5 sm:p-6 space-y-4 animate-in fade-in relative z-10">
              <div>
                <h3 className="text-lg font-semibold hazy-title">Academic Status Verification</h3>
                <p className="text-xs hazy-subtitle mt-0.5">
                  Checking official IITM BS degree records
                </p>
              </div>

              <div className="p-4 rounded-2xl hazy-control space-y-2.5 text-xs">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span>Google Account: {googleAccount.email}</span>
                </div>

                {role === 'student' ? (
                  <>
                    <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-medium">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>IIT Madras BS Enrollment: Verified Active (Roll: 23F3001369)</span>
                    </div>

                    <div className="flex items-start gap-2 pt-1">
                      {isVerifying ? (
                        <Loader2 size={14} className="animate-spin text-yellow-500 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-semibold hazy-title">Academic Level:</span>
                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                          {studentLevel === 'degree_approaching_grad'
                            ? 'Approaching Graduation (Term 9) • Priority Allotment Qualified'
                            : 'Foundation / Diploma Level • Academic Pacing Qualified'}
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-medium">
                    <CheckCircle2 size={14} className="shrink-0" />
                    <span>IIT Madras BS Alumni: Verified</span>
                  </div>
                )}
              </div>

              {/* Demo Toggle */}
              {role === 'student' && (
                <div className="p-3 rounded-xl hazy-control text-xs flex items-center justify-between">
                  <span className="hazy-subtitle">Demo Academic Flag:</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setStudentLevel('degree_approaching_grad')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                        studentLevel === 'degree_approaching_grad' ? 'bg-emerald-600 text-white shadow-xs' : 'hazy-subtitle hover:opacity-100'
                      }`}
                    >
                      Graduating
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentLevel('diploma_foundation')}
                      className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                        studentLevel === 'diploma_foundation' ? 'bg-yellow-400 text-black shadow-xs' : 'hazy-subtitle hover:opacity-100'
                      }`}
                    >
                      Foundation
                    </button>
                  </div>
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('role')}
                  className="btn-secondary px-4 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Change Role</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep('profile')}
                  disabled={isVerifying}
                  className="btn-primary flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <span>Proceed</span>
                  <ArrowRight size={14} />
                </button>
              </div>

              <div className="pt-2 text-center">
                <Link to="/login" className="text-xs hazy-subtitle hover:underline">
                  Misclicked? Return to Sign In
                </Link>
              </div>
            </div>
          )}

          {/* STEP 3: Profile Setup */}
          {step === 'profile' && (
            <form onSubmit={handleProfileSubmit} className="hazy-glass-card p-5 sm:p-6 space-y-4 animate-in fade-in relative z-10">
              <div>
                <h3 className="text-lg font-semibold hazy-title">
                  {role === 'student' ? 'Student Profile & Preferences' : 'Mentor Profile & Capacity'}
                </h3>
                <p className="text-xs hazy-subtitle mt-0.5">
                  Used by the matching engine
                </p>
              </div>

              {role === 'student' && (
                <>
                  <div>
                    <label className="label hazy-label text-[10px]">Degree Track</label>
                    <select
                      value={studentDegree}
                      onChange={(e) => setStudentDegree(e.target.value)}
                      className="input text-xs"
                    >
                      <option value="BS in Data Science & Applications">BS in Data Science & Applications</option>
                      <option value="BS in Electronic Systems">BS in Electronic Systems</option>
                    </select>
                  </div>

                  <div>
                    <label className="label hazy-label text-[10px]">Interests (Select 2+)</label>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {[
                        'Machine Learning & AI', 'Software Engineering', 'System Design',
                        'Data Engineering', 'Product Management', 'Cloud Architecture'
                      ].map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleInterest(tag)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            studentInterests.includes(tag)
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'hazy-control text-black/70 dark:text-white/70'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="label hazy-label text-[10px]">Mentorship Preferences</label>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {[
                        'Resume Review', 'Mock Technical Interviews',
                        'Career Transition', 'System Design Guidance'
                      ].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleNeed(item)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            studentNeeds.includes(item)
                              ? 'bg-yellow-400 text-black border-yellow-400 font-bold shadow-xs'
                              : 'hazy-control text-black/70 dark:text-white/70'
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="label hazy-label text-[10px]">Primary Goal</label>
                    <textarea
                      rows={2}
                      required
                      value={studentGoal}
                      onChange={(e) => setStudentGoal(e.target.value)}
                      className="input text-xs resize-none"
                      placeholder="e.g. Prepare for ML engineer roles and mock interviews."
                    />
                  </div>
                </>
              )}

              {role === 'mentor' && (
                <>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label hazy-label text-[10px]">Graduation Cohort</label>
                      <select
                        value={mentorGradYear}
                        onChange={(e) => setMentorGradYear(Number(e.target.value))}
                        className="input text-xs font-mono"
                      >
                        <option value={2021}>Class of 2021</option>
                        <option value={2022}>Class of 2022</option>
                        <option value={2023}>Class of 2023</option>
                        <option value={2024}>Class of 2024</option>
                      </select>
                    </div>

                    <div>
                      <label className="label hazy-label text-[10px]">Mentee Capacity</label>
                      <select
                        value={mentorCapacity}
                        onChange={(e) => setMentorCapacity(Number(e.target.value))}
                        className="input text-xs font-mono"
                      >
                        <option value={1}>1 Mentee</option>
                        <option value={2}>2 Mentees</option>
                        <option value={3}>3 Mentees</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="label hazy-label text-[10px]">Current Role</label>
                      <input
                        required
                        value={mentorRole}
                        onChange={(e) => setMentorRole(e.target.value)}
                        className="input text-xs"
                        placeholder="e.g. ML Engineer"
                      />
                    </div>

                    <div>
                      <label className="label hazy-label text-[10px]">Company</label>
                      <input
                        required
                        value={mentorCompany}
                        onChange={(e) => setMentorCompany(e.target.value)}
                        className="input text-xs"
                        placeholder="e.g. Google"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="label hazy-label text-[10px]">Domains of Expertise</label>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {[
                        'System Design', 'Production ML', 'Interview Prep',
                        'Cloud Infrastructure', 'Career Transition'
                      ].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleExpertise(item)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            mentorExpertise.includes(item)
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                              : 'hazy-control text-black/70 dark:text-white/70'
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('verify')}
                  className="btn-secondary px-4 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  className="btn-primary flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <span>Submit &amp; Allot</span>
                  <ArrowRight size={14} />
                </button>
              </div>

              <div className="pt-2 text-center">
                <Link to="/login" className="text-xs hazy-subtitle hover:underline">
                  Misclicked? Return to Sign In
                </Link>
              </div>
            </form>
          )}

          {/* STEP 4: Allotment Status */}
          {step === 'allotment' && (
            <div className="hazy-glass-card p-5 sm:p-6 space-y-4 animate-in fade-in text-center relative z-10">
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-md">
                <CheckCircle2 size={26} />
              </div>

              <div>
                <h3 className="text-xl font-semibold hazy-title">
                  Registration Complete
                </h3>
                <p className="text-xs hazy-subtitle mt-1">
                  Your profile has been saved. Your match has been assigned.
                </p>
              </div>

              {allotmentStatus === 'matching' ? (
                <div className="py-6 flex flex-col items-center justify-center space-y-2">
                  <Loader2 size={24} className="animate-spin text-emerald-600 dark:text-emerald-400" />
                  <p className="text-xs hazy-subtitle font-mono">
                    Matching in progress...
                  </p>
                </div>
              ) : (
                allottedMatch && (
                  <div className="p-4 rounded-xl hazy-control text-left space-y-1">
                    <p className="text-xs font-semibold hazy-title">{allottedMatch.name}</p>
                    <p className="text-[11px] hazy-subtitle">
                      {allottedMatch.title} &bull; {allottedMatch.company}
                    </p>
                    <p className="text-[11px] hazy-subtitle italic pt-1">
                      &ldquo;{allottedMatch.note}&rdquo;
                    </p>
                  </div>
                )
              )}

              {authError && (
                <p className="text-xs text-red-600 dark:text-red-400 text-center">{authError}</p>
              )}

              {allotmentStatus === 'allotted' ? (
                <button
                  onClick={handleCompleteAndGoDashboard}
                  className="btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight size={14} />
                </button>
              ) : null}

              <div className="pt-2 text-center text-xs hazy-subtitle">
                <Link to="/login" className="hover:underline">
                  Return to Sign In
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="text-center text-[11px] hazy-subtitle opacity-75 pt-4 relative z-10">
          IIT Madras BS Mentoring
        </div>
      </main>
    </div>
  );
}

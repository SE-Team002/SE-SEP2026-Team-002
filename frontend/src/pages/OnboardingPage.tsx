import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  GraduationCap, CheckCircle2, ShieldCheck, ArrowRight, Sparkles,
  Briefcase, Loader2, Users, Building, Laptop, ChevronRight, RefreshCw, AlertCircle
} from 'lucide-react';

type OnboardingStep = 'role' | 'verify' | 'profile' | 'allotment';
type Role = 'student' | 'mentor';
type StudentLevel = 'degree_approaching_grad' | 'diploma_foundation';

export default function OnboardingPage() {
  const { loginDemo, setUser } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<OnboardingStep>('role');
  const [role, setRole] = useState<Role>('student');
  const [googleAccount, setGoogleAccount] = useState({
    name: 'Aman Sagar',
    email: '23f3001369@ds.study.iitm.ac.in',
  });

  // Verification state
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationPassed, setVerificationPassed] = useState(false);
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
    setStep('allotment');
    setAllotmentStatus('matching');

    // Simulate backend autonomous allotment engine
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

  function handleCompleteAndGoDashboard() {
    loginDemo(role);
    navigate(`/${role}/dashboard`);
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 bg-transparent text-black dark:text-white">
      <div className="w-full max-w-xl">
        {/* Brand */}
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold mb-3 shadow-[0_4px_20px_rgba(5,150,105,0.4)]">
            <GraduationCap size={24} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">MentorLink</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">IIT Madras BS Mentoring</p>

          {/* Stepper Progress */}
          <div className="flex items-center gap-2 mt-4 text-xs font-mono font-bold">
            <span className={`px-2.5 py-1 rounded-full transition-all ${
              step === 'role' ? 'bg-black text-white dark:bg-white dark:text-black' : 'bg-black/5 dark:bg-white/10 text-black/60 dark:text-white/60'
            }`}>
              1. Account
            </span>
            <ChevronRight size={14} className="text-black/30 dark:text-white/30" />
            <span className={`px-2.5 py-1 rounded-full transition-all ${
              step === 'verify' ? 'bg-black text-white dark:bg-white dark:text-black' : 'bg-black/5 dark:bg-white/10 text-black/60 dark:text-white/60'
            }`}>
              2. Verification
            </span>
            <ChevronRight size={14} className="text-black/30 dark:text-white/30" />
            <span className={`px-2.5 py-1 rounded-full transition-all ${
              step === 'profile' ? 'bg-black text-white dark:bg-white dark:text-black' : 'bg-black/5 dark:bg-white/10 text-black/60 dark:text-white/60'
            }`}>
              3. Profile
            </span>
            <ChevronRight size={14} className="text-black/30 dark:text-white/30" />
            <span className={`px-2.5 py-1 rounded-full transition-all ${
              step === 'allotment' ? 'bg-emerald-600 text-white' : 'bg-black/5 dark:bg-white/10 text-black/60 dark:text-white/60'
            }`}>
              4. Allotment
            </span>
          </div>
        </div>

        {/* STEP 1: Google Account & Role Selection */}
        {step === 'role' && (
          <div className="card p-6 space-y-5 animate-in fade-in">
            <div className="text-center">
              <h2 className="text-lg font-bold text-black dark:text-white">Sign Up via Google</h2>
              <p className="text-xs text-black/50 dark:text-white/50 mt-1">
                Select your account type to proceed with official IITM automated verification.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleSelectRole('student')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  role === 'student'
                    ? 'border-emerald-500 bg-emerald-500/10 shadow-[0_4px_20px_rgba(5,150,105,0.2)]'
                    : 'border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center mb-2">
                  <GraduationCap size={18} />
                </div>
                <p className="font-bold text-sm text-black dark:text-white">Student</p>
                <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5">IITM BS Degree Enrolled</p>
                <span className="text-[9px] font-mono mt-2 inline-block text-emerald-600 dark:text-emerald-400 font-bold">
                  @study.iitm.ac.in
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectRole('mentor')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  role === 'mentor'
                    ? 'border-yellow-400 bg-yellow-400/10 shadow-[0_4px_20px_rgba(234,179,8,0.2)]'
                    : 'border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10'
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-yellow-400 text-black flex items-center justify-center mb-2 font-bold">
                  <Briefcase size={18} />
                </div>
                <p className="font-bold text-sm text-black dark:text-white">BS Alumni</p>
                <p className="text-[11px] text-black/50 dark:text-white/50 mt-0.5">Graduated BS Alumni</p>
                <span className="text-[9px] font-mono mt-2 inline-block text-yellow-600 dark:text-yellow-400 font-bold">
                  Voluntary Mentors
                </span>
              </button>
            </div>

            {/* Google Identity Preview */}
            <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <svg className="w-6 h-6 shrink-0" viewBox="0 0 24 24">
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
                <div className="min-w-0">
                  <p className="text-xs font-bold text-black dark:text-white truncate">{googleAccount.name}</p>
                  <p className="text-[10px] text-black/50 dark:text-white/50 font-mono truncate">{googleAccount.email}</p>
                </div>
              </div>
              <span className="badge-emerald text-[9px] font-mono">Verified Google Auth</span>
            </div>

            <button
              onClick={() => setStep('verify')}
              className="btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <span>Continue with Google Account</span>
              <ArrowRight size={14} />
            </button>
          </div>
        )}

        {/* STEP 2: Automated Backend Academic Verification */}
        {step === 'verify' && (
          <div className="card p-6 space-y-5 animate-in fade-in">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-emerald-500" />
                <h2 className="text-lg font-bold text-black dark:text-white">Academic Status Verification</h2>
              </div>
              <p className="text-xs text-black/50 dark:text-white/50 mt-1">
                The backend is checking official IITM BS degree records for graduation timeline and eligibility.
              </p>
            </div>

            {/* Verification Terminal Simulation */}
            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-black/10 dark:border-white/10 text-[10px] text-black/40 dark:text-white/40">
                <span>IITM Academic Service API</span>
                <span>STATUS: {isVerifying ? 'CHECKING...' : 'VERIFIED'}</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span>Google Account: {googleAccount.email}</span>
                </div>

                {role === 'student' ? (
                  <>
                    <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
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
                        <span className="font-bold text-black dark:text-white">
                          Academic Level Evaluation:
                        </span>
                        <p className={`mt-0.5 text-[11px] font-sans ${
                          studentLevel === 'degree_approaching_grad' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-yellow-600 dark:text-yellow-400'
                        }`}>
                          {studentLevel === 'degree_approaching_grad'
                            ? '✓ Approaching Graduation (Term 9 • Degree Level) — Priority Industry Mentor Allotment Qualified'
                            : 'ℹ Foundation / Diploma Level (Term 3) — Academic Pacing Mentorship Qualified'}
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>Alumni Network: IIT Madras BS Degree Alumnus Verified</span>
                    </div>
                    <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={14} className="shrink-0" />
                      <span>Mentorship Category: Exclusive BS Alumni Pool</span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Test Toggle for Student Level Demonstration */}
            {role === 'student' && (
              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs flex items-center justify-between">
                <div>
                  <p className="font-bold text-black dark:text-white">Academic Level Flag</p>
                  <p className="text-[10px] text-black/50 dark:text-white/50">Simulate backend academic progress check</p>
                </div>
                <div className="flex bg-black/5 dark:bg-white/10 rounded-xl p-0.5 border border-black/10 dark:border-white/10 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setStudentLevel('degree_approaching_grad')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                      studentLevel === 'degree_approaching_grad'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-black/60 dark:text-white/60'
                    }`}
                  >
                    Approaching Grad
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudentLevel('diploma_foundation')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                      studentLevel === 'diploma_foundation'
                        ? 'bg-yellow-400 text-black shadow-xs'
                        : 'text-black/60 dark:text-white/60'
                    }`}
                  >
                    Foundation / Diploma
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setStep('profile')}
                disabled={isVerifying}
                className="btn-primary flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <span>Proceed to Profile Setup</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Profile Setup (Interests, Goals, Mentor Capacity) */}
        {step === 'profile' && (
          <form onSubmit={handleProfileSubmit} className="card p-6 space-y-4 animate-in fade-in">
            <div>
              <h2 className="text-lg font-bold text-black dark:text-white">
                {role === 'student' ? 'Complete Student Profile & Preferences' : 'Complete BS Alumni Mentor Profile'}
              </h2>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                {role === 'student'
                  ? 'Your preferences are directly used by the autonomous bipartite matching engine.'
                  : 'Define your domain expertise and specify your active mentoring capacity.'}
              </p>
            </div>

            {/* Student Specific Fields */}
            {role === 'student' && (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label">Degree Track</label>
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
                    <label className="label">Verified Status</label>
                    <div className="input text-xs bg-black/5 dark:bg-white/5 text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-between">
                      <span>{studentLevel === 'degree_approaching_grad' ? 'Approaching Graduation' : 'Foundation / Diploma'}</span>
                      <CheckCircle2 size={14} />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="label">Technical & Career Interests (Select 2+)</label>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {[
                      'Machine Learning & AI', 'Software Engineering', 'System Design',
                      'Data Engineering', 'Product Management', 'Hardware & VLSI',
                      'Cloud Architecture', 'Interview Preparation'
                    ].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleInterest(tag)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          studentInterests.includes(tag)
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/30'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label">Mentorship Preferences (What do you need most help with?)</label>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {[
                      'Resume & Portfolio Review', 'Mock Technical Interviews',
                      'Industry Career Transition', 'System Design Guidance',
                      'Open-Source Scoping', 'Higher Studies & Research'
                    ].map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleNeed(item)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          studentNeeds.includes(item)
                            ? 'bg-yellow-400 text-black border-yellow-400 font-bold shadow-xs'
                            : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/30'
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label">Primary Goal for this 4-Month Term</label>
                  <textarea
                    rows={2}
                    required
                    value={studentGoal}
                    onChange={(e) => setStudentGoal(e.target.value)}
                    className="input text-xs resize-none"
                    placeholder="e.g. Prepare for full-time ML engineer roles, benchmark FastAPI models, and conduct mock interviews."
                  />
                </div>
              </>
            )}

            {/* Mentor Specific Fields */}
            {role === 'mentor' && (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label">BS Graduation Cohort</label>
                    <select
                      value={mentorGradYear}
                      onChange={(e) => setMentorGradYear(Number(e.target.value))}
                      className="input text-xs font-mono"
                    >
                      <option value={2021}>Class of 2021 (Founding Cohort)</option>
                      <option value={2022}>Class of 2022</option>
                      <option value={2023}>Class of 2023</option>
                      <option value={2024}>Class of 2024</option>
                    </select>
                  </div>

                  <div>
                    <label className="label">Mentor Category</label>
                    <div className="input text-xs bg-black/5 dark:bg-white/5 font-semibold flex items-center justify-between text-black dark:text-white">
                      <span>BS Alumni</span>
                      <span className="badge-emerald text-[9px]">Verified</span>
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label">Current Job Role</label>
                    <input
                      required
                      value={mentorRole}
                      onChange={(e) => setMentorRole(e.target.value)}
                      className="input text-xs"
                      placeholder="e.g. ML Engineer"
                    />
                  </div>

                  <div>
                    <label className="label">Company / Organization</label>
                    <input
                      required
                      value={mentorCompany}
                      onChange={(e) => setMentorCompany(e.target.value)}
                      className="input text-xs"
                      placeholder="e.g. Google"
                    />
                  </div>
                </div>

                {/* Mentor Capacity Selection */}
                <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="font-bold text-xs text-black dark:text-white">
                        Mentee Capacity (How many students at once?)
                      </label>
                      <p className="text-[10px] text-black/50 dark:text-white/50">
                        Choose your preferred concurrent mentorship bandwidth.
                      </p>
                    </div>
                    <span className="badge-emerald text-xs font-mono font-bold">
                      {mentorCapacity} {mentorCapacity === 1 ? 'Mentee' : 'Mentees'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {[1, 2, 3].map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => setMentorCapacity(cap)}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          mentorCapacity === cap
                            ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white font-bold shadow-md'
                            : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/30'
                        }`}
                      >
                        <p className="text-base font-bold font-mono">{cap}</p>
                        <p className="text-[10px] opacity-70">
                          {cap === 1 ? 'Recommended' : cap === 2 ? 'Active Cohort' : 'Experienced'}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label">Domains of Expertise</label>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {[
                      'System Design', 'Production ML', 'Interview Prep',
                      'Distributed Systems', 'Python / Go', 'Cloud Infrastructure',
                      'Career Transition', 'Resume Polish'
                    ].map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleExpertise(item)}
                        className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          mentorExpertise.includes(item)
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/30'
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              className="btn-primary w-full py-2.5 text-xs font-bold mt-3 flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <span>Submit Profile & Run Allotment</span>
              <ArrowRight size={14} />
            </button>
          </form>
        )}

        {/* STEP 4: Thank You & Autonomous Allotment Status */}
        {step === 'allotment' && (
          <div className="card p-6 space-y-5 animate-in fade-in text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-[0_4px_20px_rgba(5,150,105,0.4)]">
              <CheckCircle2 size={30} />
            </div>

            <div>
              <h2 className="text-xl font-bold text-black dark:text-white">
                Thank You for Registering!
              </h2>
              <p className="text-xs text-black/60 dark:text-white/60 max-w-md mx-auto mt-1 leading-relaxed">
                Your profile has been saved and verified with the IIT Madras BS Academic System.
                Your {role === 'student' ? 'mentor' : 'mentee'} will be allotted shortly through the autonomous matching engine.
              </p>
            </div>

            {/* Autonomous Engine Real-time Status */}
            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-left space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-black dark:text-white flex items-center gap-2">
                  <Sparkles size={14} className="text-emerald-500" />
                  Autonomous Allotment Engine
                </span>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                  allotmentStatus === 'matching'
                    ? 'bg-yellow-400/20 text-yellow-600 dark:text-yellow-400'
                    : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                }`}>
                  {allotmentStatus === 'matching' ? 'Matching In Progress...' : 'Allotment Verified'}
                </span>
              </div>

              {allotmentStatus === 'matching' ? (
                <div className="py-6 flex flex-col items-center justify-center space-y-3">
                  <Loader2 size={24} className="animate-spin text-emerald-600 dark:text-emerald-400" />
                  <p className="text-xs text-black/60 dark:text-white/60 text-center font-mono">
                    Searching BS Alumni pool for skill & career alignment...
                  </p>
                </div>
              ) : (
                allottedMatch && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center text-sm">
                          {allottedMatch.name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-black dark:text-white">{allottedMatch.name}</p>
                          <p className="text-[10px] text-black/60 dark:text-white/60">
                            {allottedMatch.title} • {allottedMatch.company}
                          </p>
                        </div>
                      </div>
                      <span className="badge-emerald text-[9px] font-mono">
                        {role === 'student' ? 'Allotted BS Alum' : 'Allotted Mentee'}
                      </span>
                    </div>
                    <p className="text-[11px] text-black/70 dark:text-white/70 italic border-t border-emerald-500/20 pt-1.5">
                      &ldquo;{allottedMatch.note}&rdquo;
                    </p>
                  </div>
                )
              )}
            </div>

            {/* Dashboard Redirect Button */}
            {allotmentStatus === 'allotted' ? (
              <button
                onClick={handleCompleteAndGoDashboard}
                className="btn-primary w-full py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <span>Proceed to {role === 'student' ? 'Student' : 'Mentor'} Dashboard</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <p className="text-[11px] text-black/40 dark:text-white/40 font-mono">
                Running autonomous allotment criteria (degree level, skill match, alumni capacity)...
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

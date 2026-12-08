import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { portalHome } from '@/utils/routes';
import BrandMark from '@/components/common/BrandMark';
import { studentsApi } from '@/api/students';
import { mentorsApi } from '@/api/mentors';
import { useTheme } from '@/context/ThemeContext';
import {
  buildAvailabilityPayload,
  parseMentorAvailability,
} from '@/utils/mentorAvailability';
import MentorAvailabilityPicker, {
  MAX_MENTOR_CAPACITY,
} from '@/components/mentor/MentorAvailabilityPicker';
import DomainExpertisePicker from '@/components/mentor/DomainExpertisePicker';
import {
  GraduationCap, CheckCircle2, ArrowRight, ArrowLeft,
  Briefcase, ChevronRight, Sun, Moon, Calendar, Users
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

  const [authError, setAuthError] = useState('');

  const [step, setStep] = useState<OnboardingStep>('role');
  const [role, setRole] = useState<Role>(user?.role === 'mentor' ? 'mentor' : 'student');
  const googleAccount = {
    name: user?.name || 'New user',
    email: user?.email || 'Google account not connected',
  };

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
  const [mentorIndustry, setMentorIndustry] = useState('Technology');
  const [mentorCapacity, setMentorCapacity] = useState(2);
  const [activeMenteeCount, setActiveMenteeCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [mentorDays, setMentorDays] = useState<string[]>(['Mon', 'Wed']);
  const [mentorTimeSlots, setMentorTimeSlots] = useState<string[]>(['19:00']);
  const [mentorSlots, setMentorSlots] = useState<string[]>(['Mon 19:00', 'Wed 19:00']);
  const [mentorExpertise, setMentorExpertise] = useState<string[]>(['System Design', 'Production ML', 'Interview Prep']);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    if (!token || !user) return;
    if (user.role === 'mentor') {
      mentorsApi
        .getMeProfile()
        .then((profile) => {
          if (!profile) return;
          if (profile.graduation_year) setMentorGradYear(profile.graduation_year);
          if (profile.current_role) setMentorRole(profile.current_role);
          if (profile.company) setMentorCompany(profile.company);
          if (profile.industry) setMentorIndustry(profile.industry);
          if (typeof profile.max_mentees === 'number' && profile.max_mentees >= 1) {
            setMentorCapacity(Math.min(MAX_MENTOR_CAPACITY, profile.max_mentees));
          }
          setActiveMenteeCount(Number(profile.active_mentee_count || 0));
          setPendingRequestsCount(Number((profile as Record<string, unknown>).pending_requests_count || 0));
          if (Array.isArray(profile.skills) && profile.skills.length > 0) {
            setMentorExpertise(profile.skills);
          }
          const parsed = parseMentorAvailability(profile.availability, profile.available_slots);
          if (parsed.slots.length > 0 || parsed.days.length > 0 || parsed.timeSlots.length > 0) {
            setMentorDays(parsed.days);
            setMentorTimeSlots(parsed.timeSlots);
            setMentorSlots(parsed.slots);
          }
        })
        .catch(() => {});
    } else if (user.role === 'student') {
      studentsApi
        .getMeProfile()
        .then((profile) => {
          if (!profile) return;
          if (profile.program) setStudentDegree(profile.program);
          if (Array.isArray(profile.career_interests) && profile.career_interests.length > 0) {
            setStudentInterests(profile.career_interests);
          }
          if (profile.mentoring_needs) {
            setStudentGoal(profile.mentoring_needs);
          }
        })
        .catch(() => {});
    }
  }, [token, user]);

  function handleSelectRole(newRole: Role) {
    setProfileError('');
    setRole(newRole);
  }

  async function saveProfile() {
    if (role === 'student') {
      await studentsApi.updateMeProfile({
        cohort: 'Sept-2026',
        program: studentDegree,
        academic_level: studentLevel === 'degree_approaching_grad' ? 'Degree' : 'Diploma',
        career_interests: studentInterests,
        mentoring_needs: studentNeeds.join(', ') || studentGoal,
        seeking_mentor: true,
      });
    } else {
      const availabilityPayload = buildAvailabilityPayload(mentorDays, mentorTimeSlots, mentorSlots);
      const updated = await mentorsApi.updateMeProfile({
        graduation_year: mentorGradYear,
        current_role: mentorRole.trim(),
        company: mentorCompany.trim(),
        industry: mentorIndustry,
        max_mentees: mentorCapacity,
        is_available: true,
        skills: mentorExpertise,
        availability: availabilityPayload,
      });
      if (updated) {
        const parsed = parseMentorAvailability(updated.availability, updated.available_slots);
        setMentorDays(parsed.days);
        setMentorTimeSlots(parsed.timeSlots);
        setMentorSlots(parsed.slots);
        if (typeof updated.max_mentees === 'number' && updated.max_mentees >= 1) {
          setMentorCapacity(Math.min(MAX_MENTOR_CAPACITY, updated.max_mentees));
        }
      }
    }
  }

  // Handle Profile Submit -> Completion summary step
  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileError('');

    if (role === 'mentor') {
      const minAllowed = Math.max(1, activeMenteeCount);
      if (mentorCapacity < minAllowed || mentorCapacity > MAX_MENTOR_CAPACITY) {
        setProfileError(
          `Student capacity must be between ${minAllowed} and ${MAX_MENTOR_CAPACITY} mentees.`,
        );
        return;
      }
      if (mentorSlots.length === 0 && (mentorDays.length === 0 || mentorTimeSlots.length === 0)) {
        setProfileError('Select at least one preferred day and time slot so students can request matching sessions.');
        return;
      }
      if (mentorExpertise.length === 0) {
        setProfileError('Select or add at least one domain expertise so students can match with you.');
        return;
      }
    }

    setSavingProfile(true);
    try {
      if (!token || user?.role !== role) {
        await loginDemo(role);
      }
      await saveProfile();
      setStep('allotment');
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      setProfileError(apiErr?.response?.data?.message || apiErr?.message || 'Unable to save profile settings.');
    } finally {
      setSavingProfile(false);
    }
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

  async function handleCompleteAndGoDashboard() {
    setAuthError('');
    try {
      if (user && token) {
        navigate(portalHome(user.role));
        return;
      }
      await loginDemo(role);
      await saveProfile();
      navigate(portalHome(role));
    } catch (err) {
      const authError = err as { response?: { data?: { message?: string } }; message?: string };
      setAuthError(authError.response?.data?.message || authError.message || 'Sign in failed.');
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f8faf9] dark:bg-[#08090c] text-black dark:text-white">
      {/* Artwork Showcase (locked to viewport height on desktop so image never scales/zooms on form changes) */}
      <section className="relative w-full lg:w-[38%] h-[220px] lg:h-screen lg:sticky lg:top-0 shrink-0 flex flex-col justify-between p-6 sm:p-10 overflow-hidden select-none border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/10">
        <div className="absolute inset-0 z-0">
          <img
            src="/signin.jpg"
            alt="MentorLink"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d1c12]/95 via-[#102216]/55 to-[#102216]/65 dark:from-[#08090c]/95 dark:via-[#08090c]/45 dark:to-[#08090c]/60" />
        </div>

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <BrandMark className="h-12 w-16" />
          <span className="font-bold hero-white text-xl tracking-tight">MentorLink</span>
        </div>

        {/* Minimal Bottom Info */}
        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl sm:text-4xl font-extrabold hero-white tracking-tight leading-tight">
            Onboarding &amp; Preferences
          </h1>
          <p className="text-sm sm:text-base hero-white-muted mt-2 font-medium">
            Step {stepIndexMap[step]} of 4 &bull; IIT Madras BS Degree Mentoring Ecosystem
          </p>
        </div>
      </section>

      <main className="dotted-grid-canvas w-full lg:w-[62%] min-h-screen flex flex-col justify-between p-4 sm:px-8 sm:py-5 relative">
        {/* Top Navigation */}
        <div className="flex items-center justify-between mb-3 relative z-10">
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
        <div className="mb-auto pt-1 max-w-2xl w-full mx-auto space-y-3">
          {/* Stepper Progress */}
          <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] font-mono font-bold select-none pb-1 relative z-10">
            <button
              type="button"
              onClick={() => step !== 'role' && setStep('role')}
              disabled={step === 'role'}
              className={`px-2.5 py-1 rounded-full shrink-0 ${
                step === 'role'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'hazy-control text-black dark:text-white cursor-pointer'
              }`}
            >
              1. Account
            </button>
            <ChevronRight size={12} className="hazy-subtitle shrink-0 opacity-60" />
            <button
              type="button"
              onClick={() => (step === 'profile' || step === 'allotment') && setStep('verify')}
              disabled={step === 'role' || step === 'verify'}
              className={`px-2.5 py-1 rounded-full shrink-0 ${
                step === 'verify'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : step === 'profile' || step === 'allotment'
                  ? 'hazy-control text-black dark:text-white cursor-pointer'
                  : 'hazy-control opacity-70 cursor-not-allowed'
              }`}
            >
              2. Status
            </button>
            <ChevronRight size={12} className="hazy-subtitle shrink-0 opacity-60" />
            <button
              type="button"
              onClick={() => step === 'allotment' && setStep('profile')}
              disabled={step !== 'allotment'}
              className={`px-2.5 py-1 rounded-full shrink-0 ${
                step === 'profile'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : step === 'allotment'
                  ? 'hazy-control text-black dark:text-white cursor-pointer'
                  : 'hazy-control opacity-70 cursor-not-allowed'
              }`}
            >
              3. Profile
            </button>
            <ChevronRight size={12} className="hazy-subtitle shrink-0 opacity-60" />
            <span
              className={`px-2.5 py-1 rounded-full shrink-0 ${
                step === 'allotment'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'hazy-control opacity-70'
              }`}
            >
              4. Allot
            </span>
          </div>

          {/* STEP 1: Account Selection */}
          {step === 'role' && (
            <div className="hazy-glass-card p-5 sm:p-6 space-y-4 relative z-10">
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
                  className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                    role === 'student'
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 ring-1 ring-emerald-500/40'
                      : 'hazy-control border-black/10 dark:border-white/10'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center mb-2 shadow-xs">
                    <GraduationCap size={18} />
                  </div>
                  <p className="font-semibold text-sm hazy-title">Student</p>
                  <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                    @study.iitm.ac.in
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectRole('mentor')}
                  className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                    role === 'mentor'
                      ? 'border-yellow-500 bg-yellow-50 dark:bg-yellow-400/15 ring-1 ring-yellow-500/40'
                      : 'hazy-control border-black/10 dark:border-white/10'
                  }`}
                >
                  <div className="w-8 h-8 rounded-lg bg-yellow-400 text-black flex items-center justify-center mb-2 font-bold shadow-xs">
                    <Briefcase size={18} />
                  </div>
                  <p className="font-semibold text-sm hazy-title">BS Alumni</p>
                  <span className="text-[10px] font-mono text-yellow-700 dark:text-yellow-400 font-semibold">
                    @alumni.iitm.ac.in
                  </span>
                </button>
              </div>

              <div className="p-3.5 rounded-2xl hazy-control flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold hazy-title">{googleAccount.name}</p>
                  <p className="text-[10px] hazy-subtitle font-mono">{googleAccount.email}</p>
                </div>
                <span className="badge-emerald text-[9px] font-mono">Account</span>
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

          {/* STEP 2: Academic Status */}
          {step === 'verify' && (
            <div className="hazy-glass-card p-5 sm:p-6 space-y-4 relative z-10">
              <div>
                <h3 className="text-lg font-semibold hazy-title">Academic Status</h3>
                <p className="text-xs hazy-subtitle mt-0.5">
                  Confirm your academic level before continuing
                </p>
              </div>

              <div className="p-4 rounded-2xl hazy-control space-y-2.5 text-xs">
                <p className="hazy-subtitle">Google Account: {googleAccount.email}</p>

                {role === 'student' ? (
                  <p className="hazy-subtitle">
                    Academic Level:{' '}
                    {studentLevel === 'degree_approaching_grad'
                      ? 'Approaching Graduation (Term 9)'
                      : 'Foundation / Diploma Level'}
                  </p>
                ) : (
                  <p className="hazy-subtitle">IIT Madras BS Alumni</p>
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
            <form onSubmit={handleProfileSubmit} className="hazy-glass-card p-4 sm:p-5 space-y-3 relative z-10">
              <div>
                <h3 className="text-lg font-semibold hazy-title">
                  {role === 'student' ? 'Student Profile & Preferences' : 'Mentor Profile, Schedule & Capacity'}
                </h3>
                <p className="text-xs hazy-subtitle mt-0.5">
                  Used by the matching engine and mentorship requests — editable anytime in your profile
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
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <label htmlFor="onboarding-grad-year" className="label hazy-label text-[10px]">
                        Cohort
                      </label>
                      <select
                        id="onboarding-grad-year"
                        value={mentorGradYear}
                        onChange={(e) => setMentorGradYear(Number(e.target.value))}
                        className="input text-xs font-mono py-1.5"
                      >
                        {Array.from(new Set([2020, 2021, 2022, 2023, 2024, 2025, mentorGradYear]))
                          .sort((a, b) => a - b)
                          .map((year) => (
                            <option key={year} value={year}>
                              Class {year}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="onboarding-industry" className="label hazy-label text-[10px]">
                        Industry
                      </label>
                      <select
                        id="onboarding-industry"
                        value={mentorIndustry}
                        onChange={(e) => setMentorIndustry(e.target.value)}
                        className="input text-xs py-1.5"
                      >
                        {['Technology', 'Finance', 'Consulting', 'Research', 'Healthcare', 'Automotive'].map((ind) => (
                          <option key={ind} value={ind}>
                            {ind}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="onboarding-mentor-role" className="label hazy-label text-[10px]">
                        Role
                      </label>
                      <input
                        id="onboarding-mentor-role"
                        required
                        value={mentorRole}
                        onChange={(e) => setMentorRole(e.target.value)}
                        className="input text-xs py-1.5"
                        placeholder="e.g. ML Engineer"
                      />
                    </div>

                    <div>
                      <label htmlFor="onboarding-mentor-company" className="label hazy-label text-[10px]">
                        Company
                      </label>
                      <input
                        id="onboarding-mentor-company"
                        required
                        value={mentorCompany}
                        onChange={(e) => setMentorCompany(e.target.value)}
                        className="input text-xs py-1.5"
                        placeholder="e.g. Google"
                      />
                    </div>
                  </div>

                  <MentorAvailabilityPicker
                    compact
                    days={mentorDays}
                    timeSlots={mentorTimeSlots}
                    slots={mentorSlots}
                    maxMentees={mentorCapacity}
                    activeMenteeCount={activeMenteeCount}
                    pendingRequestsCount={pendingRequestsCount}
                    onScheduleChange={({ days, timeSlots, slots }) => {
                      setMentorDays(days);
                      setMentorTimeSlots(timeSlots);
                      setMentorSlots(slots);
                      if (profileError) setProfileError('');
                    }}
                    onMaxMenteesChange={(nextCap) => {
                      setMentorCapacity(nextCap);
                      if (profileError) setProfileError('');
                    }}
                  />

                  <DomainExpertisePicker
                    compact
                    label="Domains of Expertise *"
                    helperText=""
                    selectedDomains={mentorExpertise}
                    onChange={(nextDomains) => {
                      setMentorExpertise(nextDomains);
                      if (profileError) setProfileError('');
                    }}
                  />
                </>
              )}

              {profileError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
                  {profileError}
                </p>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('verify')}
                  disabled={savingProfile}
                  className="btn-secondary px-4 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft size={14} />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="btn-primary flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  <span>
                    {savingProfile
                      ? 'Saving Preferences...'
                      : role === 'mentor'
                      ? 'Save Schedule & Finish'
                      : 'Save Profile & Continue'}
                  </span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </form>
          )}

          {/* STEP 4: Completion Summary */}
          {step === 'allotment' && (
            <div className="hazy-glass-card p-5 sm:p-6 space-y-4 text-center relative z-10">
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-md">
                <CheckCircle2 size={26} />
              </div>

              <div>
                <h3 className="text-xl font-semibold hazy-title">
                  {role === 'mentor' ? 'Mentor Schedule & Capacity Saved' : 'Student Profile Ready'}
                </h3>
                <p className="text-xs hazy-subtitle mt-1">
                  {role === 'mentor'
                    ? 'Students can now discover your profile and send requests for these times.'
                    : 'Your academic profile and career preferences are active for mentor matching.'}
                </p>
              </div>

              {role === 'mentor' ? (
                <div className="p-4 rounded-xl hazy-control space-y-2.5 text-left text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="hazy-subtitle flex items-center gap-1.5">
                      <Users size={13} className="text-emerald-600 dark:text-emerald-400" />
                      Student Capacity
                    </span>
                    <span className="font-mono font-bold hazy-title">
                      {mentorCapacity} student{mentorCapacity === 1 ? '' : 's'} max
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="hazy-subtitle flex items-center gap-1.5">
                      <Calendar size={13} className="text-emerald-600 dark:text-emerald-400" />
                      Preferred Days
                    </span>
                    <span className="font-semibold hazy-title">
                      {mentorDays.length > 0 ? mentorDays.join(', ') : 'None selected'}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="hazy-subtitle">Time Slots (IST)</span>
                    <span className="font-mono text-right hazy-title">
                      {mentorTimeSlots.length > 0 ? mentorTimeSlots.join(', ') : 'None selected'} ({mentorSlots.length} slot{mentorSlots.length === 1 ? '' : 's'})
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="hazy-subtitle">Domains</span>
                    <span className="text-right font-semibold hazy-title">
                      {mentorExpertise.length > 0 ? mentorExpertise.join(', ') : 'None selected'}
                    </span>
                  </div>
                  <p className="text-[11px] hazy-subtitle pt-1 border-t border-black/10 dark:border-white/10">
                    Requests pause automatically once active mentees plus pending requests reach {mentorCapacity}. You can adjust these anytime in Mentor Profile.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-xl hazy-control py-5">
                  <p className="text-xs hazy-subtitle">
                    Browse suggested mentors matched to your career goals and submit a structured mentorship request from your dashboard.
                  </p>
                </div>
              )}

              {authError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400 text-center">
                  {authError}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                {role === 'mentor' && (
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard/mentor/profile')}
                    className="btn-secondary flex-1 py-2.5 text-xs font-bold cursor-pointer"
                  >
                    Edit in Mentor Profile
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCompleteAndGoDashboard}
                  className="btn-primary flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <span>Go to Dashboard</span>
                  <ArrowRight size={14} />
                </button>
              </div>

              <div className="pt-2 text-center text-xs hazy-subtitle">
                <Link to="/login" className="hover:underline">
                  Return to Sign In
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="text-center text-[11px] hazy-subtitle pt-4 relative z-10">
          IIT Madras BS Mentoring
        </div>
      </main>
    </div>
  );
}

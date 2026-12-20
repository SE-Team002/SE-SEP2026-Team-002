import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { currentCohort } from '@/utils/cohort';
import { useAuth } from '@/context/AuthContext';
import { isAwaitingApproval, portalHome } from '@/utils/routes';
import BrandMark from '@/components/common/BrandMark';
import { authApi } from '@/api/auth';
import { studentsApi } from '@/api/students';
import { mentorsApi } from '@/api/mentors';
import { useTheme } from '@/context/ThemeContext';
import {
  buildAvailabilityPayload,
  parseMentorAvailability,
} from '@/utils/mentorAvailability';
import { MAX_MENTOR_CAPACITY } from '@/components/mentor/MentorAvailabilityPicker';
import { ArrowLeft, ArrowRight, Moon, Sun } from 'lucide-react';
import OnboardingStepper from '@/components/onboarding/OnboardingStepper';
import StatusStep from '@/components/onboarding/StatusStep';
import StudentProfileFields from '@/components/onboarding/StudentProfileFields';
import MentorProfileFields from '@/components/onboarding/MentorProfileFields';
import MentorScheduleStep from '@/components/onboarding/MentorScheduleStep';
import CompletionStep from '@/components/onboarding/CompletionStep';
import {
  getStepProgress,
  type OnboardingStep,
  type Role,
  type StudentLevel,
} from '@/components/onboarding/types';
import {
  DEGREE_DOMAIN_CONFIG,
  STUDENT_DEGREE_PROGRAMS,
  getDegreeDomainConfig,
  isDefaultStudentGoal,
  normalizeStudentDegree,
  normalizeStudentLevel,
} from '@/utils/studentPrograms';

// The typed goal and the ticked preferences are both stored in
// ``mentoring_needs``; this marker lets the page split them again on load.
const NEEDS_MARKER = '\nWants help with: ';

function joinGoalAndNeeds(goal: string, needs: string[]): string {
  const cleanGoal = goal.trim();
  if (needs.length === 0) return cleanGoal;
  return `${cleanGoal}${NEEDS_MARKER}${needs.join(', ')}`;
}

function splitGoalAndNeeds(text: string): { goal: string; needs: string[] | null } {
  const at = text.indexOf(NEEDS_MARKER);
  if (at < 0) return { goal: text, needs: null };
  const needs = text
    .slice(at + NEEDS_MARKER.length)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return { goal: text.slice(0, at), needs };
}

export default function OnboardingPage() {
  const { user, token, loginDemo, logout, setUser } = useAuth();
  const awaitingApproval = isAwaitingApproval(user);
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [authError, setAuthError] = useState('');

  // Every new signup starts at Status, including pending mentors. The Allot
  // step is only shown later for mentors whose onboarding is already submitted.
  const [step, setStep] = useState<OnboardingStep>('verify');
  const [role] = useState<Role>(user?.role === 'mentor' ? 'mentor' : 'student');
  const stepFocusRef = useRef<HTMLDivElement | null>(null);
  const previousStepRef = useRef<OnboardingStep>(step);

  const googleAccount = {
    name: user?.name || 'New user',
    email: user?.email || 'Google account not connected',
  };
  const [fullName, setFullName] = useState(user?.name || '');

  const [studentLevel, setStudentLevel] = useState<StudentLevel>('Degree');

  // Student Profile fields
  const defaultProgram = STUDENT_DEGREE_PROGRAMS[0];
  const [studentDegree, setStudentDegree] = useState<string>(defaultProgram);
  const [studentInterests, setStudentInterests] = useState<string[]>([
    'Machine Learning & AI',
    'System Design',
  ]);
  const [studentNeeds, setStudentNeeds] = useState<string[]>([
    'Resume Review',
    'Mock Technical Interviews',
  ]);
  const [studentGoal, setStudentGoal] = useState(
    DEGREE_DOMAIN_CONFIG[defaultProgram].defaultGoal,
  );

  // Mentor Profile fields
  const [mentorGradYear, setMentorGradYear] = useState(2021);
  // Keep a cohort saved earlier; new students get the current intake term.
  const [studentCohort, setStudentCohort] = useState('');
  const [mentorVerified, setMentorVerified] = useState(false);
  const [mentorRole, setMentorRole] = useState('');
  const [mentorCompany, setMentorCompany] = useState('');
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
    if (previousStepRef.current !== step) {
      previousStepRef.current = step;
      stepFocusRef.current?.focus();
    }
  }, [step]);

  useEffect(() => {
    if (!token || !user) return;
    if (user.role === 'mentor') {
      mentorsApi
        .getMeProfile()
        .then((profile) => {
          if (!profile) return;
          setMentorVerified(profile.is_verified === true);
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
          // If a mentor had already submitted onboarding in an earlier session,
          // resume at the Allot screen. A new Google signup starts at Status even
          // when the account is pending approval.
          if (profile.current_role && profile.company && Array.isArray(profile.skills) && profile.skills.length > 0) {
            setStep('allotment');
          }
        })
        .catch(() => {});
    } else if (user.role === 'student') {
      studentsApi
        .getMeProfile()
        .then((profile) => {
          if (!profile) return;
          if (profile.cohort) setStudentCohort(profile.cohort);
          if (profile.program) setStudentDegree(normalizeStudentDegree(profile.program));
          if (profile.academic_level) setStudentLevel(normalizeStudentLevel(profile.academic_level));
          if (Array.isArray(profile.career_interests) && profile.career_interests.length > 0) {
            setStudentInterests(profile.career_interests);
          }
          if (profile.mentoring_needs) {
            const { goal, needs } = splitGoalAndNeeds(profile.mentoring_needs);
            setStudentGoal(goal);
            if (needs) setStudentNeeds(needs);
          }
        })
        .catch(() => {});
    }
  }, [token, user, awaitingApproval]);

  function handleStudentDegreeChange(nextDegree: string) {
    const nextConfig = getDegreeDomainConfig(nextDegree);
    const prevConfig = getDegreeDomainConfig(studentDegree);
    setStudentDegree(nextDegree);
    // Keep the new track's presets and anything the student typed themselves.
    setStudentInterests((prev) =>
      prev.filter((item) => nextConfig.domains.includes(item) || !prevConfig.domains.includes(item)),
    );
    setStudentNeeds((prev) => {
      const kept = prev.filter(
        (item) => nextConfig.mentorshipNeeds.includes(item) || !prevConfig.mentorshipNeeds.includes(item),
      );
      return kept.length > 0 ? kept : [nextConfig.mentorshipNeeds[0]];
    });
    if (isDefaultStudentGoal(studentGoal)) {
      setStudentGoal(nextConfig.defaultGoal);
    }
    if (profileError) setProfileError('');
  }

  function validateMentorProfileStep(): string | null {
    if (!mentorRole.trim()) return 'Enter your current role.';
    if (!mentorCompany.trim()) return 'Enter your company or organization.';
    if (mentorExpertise.length === 0) {
      return 'Select or add at least one domain expertise so students can match with you.';
    }
    return null;
  }

  function validateMentorScheduleStep(): string | null {
    const minAllowed = Math.max(1, activeMenteeCount);
    if (mentorCapacity < minAllowed || mentorCapacity > MAX_MENTOR_CAPACITY) {
      return `Student capacity must be between ${minAllowed} and ${MAX_MENTOR_CAPACITY} mentees.`;
    }
    if (mentorSlots.length === 0 && (mentorDays.length === 0 || mentorTimeSlots.length === 0)) {
      return 'Select at least one preferred day and time slot so students can request matching sessions.';
    }
    return null;
  }

  async function saveProfile() {
    const trimmedName = fullName.trim();
    if (trimmedName && trimmedName !== (user?.name || '').trim()) {
      const updatedUser = await authApi.updateMe({ display_name: trimmedName });
      setUser(updatedUser);
      setFullName(updatedUser.name);
    }

    if (role === 'student') {
      await studentsApi.updateMeProfile({
        cohort: studentCohort || currentCohort(),
        program: studentDegree,
        academic_level: studentLevel,
        career_interests: studentInterests,
        preferred_domains: studentInterests,
        mentoring_needs: joinGoalAndNeeds(studentGoal, studentNeeds),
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
        setMentorVerified(updated.is_verified === true);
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

  async function persistAndComplete() {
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

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileError('');

    if (!fullName.trim()) {
      setProfileError('Enter your full name.');
      return;
    }

    if (role === 'mentor') {
      const err = validateMentorProfileStep();
      if (err) {
        setProfileError(err);
        return;
      }
      setStep('schedule');
      return;
    }

    if (studentInterests.length === 0) {
      setProfileError('Select at least one domain speciality for your degree track.');
      return;
    }
    if (!studentGoal.trim()) {
      setProfileError('Enter your primary mentoring goal.');
      return;
    }

    await persistAndComplete();
  }

  async function handleScheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfileError('');

    if (!fullName.trim()) {
      setProfileError('Enter your full name.');
      setStep('profile');
      return;
    }

    const profileErr = validateMentorProfileStep();
    if (profileErr) {
      setProfileError(profileErr);
      setStep('profile');
      return;
    }

    const scheduleErr = validateMentorScheduleStep();
    if (scheduleErr) {
      setProfileError(scheduleErr);
      return;
    }

    await persistAndComplete();
  }

  function toggleInterest(item: string) {
    setStudentInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
    if (profileError) setProfileError('');
  }

  function toggleNeed(item: string) {
    setStudentNeeds((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  }

  async function handleCompleteAndGoDashboard() {
    setAuthError('');
    try {
      if (awaitingApproval) {
        // Nothing else opens until an admin approves the account.
        await logout();
        return;
      }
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

  const progress = getStepProgress(role, step);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#f8faf9] dark:bg-[#08090c] text-black dark:text-white">
      {/* Artwork Showcase */}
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
        <Link to="/" aria-label="MentorLink home" className="relative z-10 flex items-center gap-3 hover:opacity-90 transition-opacity">
          <BrandMark className="h-12 w-16" />
          <span className="font-bold hero-white text-xl tracking-tight">MentorLink</span>
        </Link>

        {/* Minimal Bottom Info */}
        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl sm:text-4xl font-extrabold hero-white tracking-tight leading-tight">
            Onboarding &amp; Preferences
          </h1>
          <p className="text-sm sm:text-base hero-white-muted mt-2 font-medium">
            Step {progress.current} of {progress.total} &bull; IIT Madras BS Degree Mentoring Ecosystem
          </p>
        </div>
      </section>

      <main className="dotted-grid-canvas w-full lg:w-[62%] min-h-screen flex flex-col justify-between p-4 sm:px-8 sm:py-6 relative">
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
        <div
          ref={stepFocusRef}
          tabIndex={-1}
          className="my-auto max-w-2xl w-full mx-auto space-y-4 outline-none"
        >
          <OnboardingStepper
            role={role}
            step={step}
            setStep={(nextStep) => {
              setProfileError('');
              setStep(nextStep);
            }}
          />

          {step === 'verify' && (
            <StatusStep
              role={role}
              googleAccount={googleAccount}
              studentLevel={studentLevel}
              setStudentLevel={setStudentLevel}
              setStep={setStep}
            />
          )}

          {/* STEP 3: Profile Setup (Student full profile OR Mentor Background & Expertise) */}
          {step === 'profile' && (
            <form
              onSubmit={handleProfileSubmit}
              className="hazy-glass-card p-5 sm:p-7 space-y-5 relative z-10"
            >
              <div>
                <h2 className="text-lg sm:text-xl font-semibold hazy-title">
                  {role === 'student' ? 'Student Profile & Preferences' : 'Mentor Background & Expertise'}
                </h2>
                <p className="text-xs sm:text-sm hazy-subtitle mt-1">
                  {role === 'student'
                    ? 'Used by the matching engine and mentorship requests, editable anytime in your profile'
                    : 'Share your alumni background and the domains where you can guide students'}
                </p>
              </div>

              {role === 'student' && (
                <StudentProfileFields
                  fullName={fullName}
                  setFullName={(value) => {
                    setFullName(value);
                    if (profileError) setProfileError('');
                  }}
                  studentDegree={studentDegree}
                  onDegreeChange={handleStudentDegreeChange}
                  studentInterests={studentInterests}
                  toggleInterest={toggleInterest}
                  studentNeeds={studentNeeds}
                  toggleNeed={toggleNeed}
                  studentGoal={studentGoal}
                  setStudentGoal={setStudentGoal}
                />
              )}

              {role === 'mentor' && (
                <MentorProfileFields
                  fullName={fullName}
                  setFullName={(value) => {
                    setFullName(value);
                    if (profileError) setProfileError('');
                  }}
                  mentorGradYear={mentorGradYear}
                  setMentorGradYear={setMentorGradYear}
                  mentorIndustry={mentorIndustry}
                  setMentorIndustry={setMentorIndustry}
                  mentorRole={mentorRole}
                  setMentorRole={setMentorRole}
                  mentorCompany={mentorCompany}
                  setMentorCompany={setMentorCompany}
                  mentorExpertise={mentorExpertise}
                  onExpertiseChange={(nextDomains) => {
                    setMentorExpertise(nextDomains);
                    if (profileError) setProfileError('');
                  }}
                />
              )}

              {profileError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
                  {profileError}
                </p>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setProfileError('');
                    setStep('verify');
                  }}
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
                      ? 'Continue to Schedule'
                      : 'Save Profile & Continue'}
                  </span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </form>
          )}

          {/* STEP 4 (Mentor only): Capacity & Weekly Schedule */}
          {step === 'schedule' && role === 'mentor' && (
            <form
              onSubmit={handleScheduleSubmit}
              className="hazy-glass-card p-5 sm:p-7 space-y-5 relative z-10"
            >
              <div>
                <h2 className="text-lg sm:text-xl font-semibold hazy-title">
                  Capacity &amp; Weekly Schedule
                </h2>
                <p className="text-xs sm:text-sm hazy-subtitle mt-1">
                  Set how many students you can guide and pick your preferred IST time slots
                </p>
              </div>

              <MentorScheduleStep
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

              {profileError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-medium">
                  {profileError}
                </p>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setProfileError('');
                    setStep('profile');
                  }}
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
                  <span>{savingProfile ? 'Saving Schedule...' : 'Save Schedule & Finish'}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </form>
          )}

          {step === 'allotment' && (
            <CompletionStep
              role={role}
              mentorCapacity={mentorCapacity}
              mentorDays={mentorDays}
              mentorTimeSlots={mentorTimeSlots}
              mentorSlots={mentorSlots}
              mentorExpertise={mentorExpertise}
              authError={authError}
              mentorVerified={mentorVerified}
              awaitingApproval={awaitingApproval}
              onEditMentorProfile={() => {
                if (awaitingApproval) {
                  setStep('profile');
                  return;
                }
                navigate('/dashboard/mentor/profile');
              }}
              handleCompleteAndGoDashboard={handleCompleteAndGoDashboard}
            />
          )}
        </div>

        <div className="text-center text-[11px] hazy-subtitle pt-4 relative z-10">
          IIT Madras BS Mentoring
        </div>
      </main>
    </div>
  );
}

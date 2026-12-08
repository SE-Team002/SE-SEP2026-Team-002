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
import { MAX_MENTOR_CAPACITY } from '@/components/mentor/MentorAvailabilityPicker';
import { ArrowLeft, ArrowRight, Moon, Sun } from 'lucide-react';
import OnboardingStepper from '@/components/onboarding/OnboardingStepper';
import RoleStep from '@/components/onboarding/RoleStep';
import StatusStep from '@/components/onboarding/StatusStep';
import StudentProfileFields from '@/components/onboarding/StudentProfileFields';
import MentorProfileFields from '@/components/onboarding/MentorProfileFields';
import CompletionStep from '@/components/onboarding/CompletionStep';
import {
  stepIndexMap,
  type OnboardingStep,
  type Role,
  type StudentLevel,
} from '@/components/onboarding/types';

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
          <OnboardingStepper step={step} setStep={setStep} />

          {step === 'role' && (
            <RoleStep
              role={role}
              googleAccount={googleAccount}
              handleSelectRole={handleSelectRole}
              setStep={setStep}
            />
          )}

          {step === 'verify' && (
            <StatusStep
              role={role}
              googleAccount={googleAccount}
              studentLevel={studentLevel}
              setStudentLevel={setStudentLevel}
              setStep={setStep}
            />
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
                <StudentProfileFields
                  studentDegree={studentDegree}
                  setStudentDegree={setStudentDegree}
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
                  mentorGradYear={mentorGradYear}
                  setMentorGradYear={setMentorGradYear}
                  mentorIndustry={mentorIndustry}
                  setMentorIndustry={setMentorIndustry}
                  mentorRole={mentorRole}
                  setMentorRole={setMentorRole}
                  mentorCompany={mentorCompany}
                  setMentorCompany={setMentorCompany}
                  mentorDays={mentorDays}
                  mentorTimeSlots={mentorTimeSlots}
                  mentorSlots={mentorSlots}
                  mentorCapacity={mentorCapacity}
                  activeMenteeCount={activeMenteeCount}
                  pendingRequestsCount={pendingRequestsCount}
                  mentorExpertise={mentorExpertise}
                  onScheduleChange={({ days, timeSlots, slots }) => {
                    setMentorDays(days);
                    setMentorTimeSlots(timeSlots);
                    setMentorSlots(slots);
                    if (profileError) setProfileError('');
                  }}
                  onCapacityChange={(nextCap) => {
                    setMentorCapacity(nextCap);
                    if (profileError) setProfileError('');
                  }}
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

          {step === 'allotment' && (
            <CompletionStep
              role={role}
              mentorCapacity={mentorCapacity}
              mentorDays={mentorDays}
              mentorTimeSlots={mentorTimeSlots}
              mentorSlots={mentorSlots}
              mentorExpertise={mentorExpertise}
              authError={authError}
              onEditMentorProfile={() => navigate('/dashboard/mentor/profile')}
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

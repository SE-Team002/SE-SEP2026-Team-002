import { useEffect, useState } from 'react';
import {
  CalendarClock,
  Check,
  ChevronRight,
  GraduationCap,
  Layers,
  LayoutList,
  Plus,
  Save,
} from 'lucide-react';
import { mentorsApi } from '@/api/mentors';
import MentorExpertisePicker from '@/components/onboarding/MentorExpertisePicker';
import MentorScheduleStep from '@/components/onboarding/MentorScheduleStep';
import {
  MAX_MENTOR_CAPACITY,
  buildAvailabilityPayload,
  parseMentorAvailability,
} from '@/utils/mentorAvailability';

interface MentorSettings {
  category: 'bs_alumni' | 'industry_professional' | 'iic_csr_sponsor';
  degreeTrack: string;
  graduationYear: number;
  currentRole: string;
  company: string;
  industry: string;
  yearsExperience: number;
  maxMentees: number;
  isAvailable: boolean;
  skills: string[];
  specializations: string[];
  days: string[];
  timeSlots: string[];
  availableSlots: string[];
  preferredCommunication: string;
  bio: string;
  linkedinUrl: string;
  githubUrl: string;
}

type ProfileSection = 'schedule' | 'expertise' | 'background' | 'all';

const DEFAULT_SETTINGS: MentorSettings = {
  category: 'bs_alumni',
  degreeTrack: 'BS in Data Science & Applications',
  graduationYear: 2022,
  currentRole: '',
  company: '',
  industry: 'Technology',
  yearsExperience: 3,
  maxMentees: 2,
  isAvailable: true,
  skills: [],
  specializations: [],
  days: [],
  timeSlots: [],
  availableSlots: [],
  preferredCommunication: 'async_messaging',
  bio: '',
  linkedinUrl: '',
  githubUrl: '',
};

function getGithubStorageKey(userId?: string | null): string {
  return `mentorlink_mentor_github_url_${userId || 'me'}`;
}

function readStoredGithubUrl(userId?: string | null): string {
  try {
    return window.localStorage.getItem(getGithubStorageKey(userId)) || '';
  } catch {
    return '';
  }
}

function persistStoredGithubUrl(url: string, userId?: string | null): void {
  try {
    const key = getGithubStorageKey(userId);
    if (url) {
      window.localStorage.setItem(key, url);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

const DEGREE_TRACK_OPTIONS = [
  'BS in Data Science & Applications',
  'BS in Electronic Systems',
  'BS in Management & Data Science',
  'BS in Aeronautics & Space Technology',
];

const INDUSTRY_OPTIONS = [
  'Technology',
  'Finance',
  'Consulting',
  'Research',
  'Healthcare',
  'Automotive',
  'Others',
];

const INDUSTRY_MAX_LENGTH = 100;

const SPECIALIZATION_OPTIONS = [
  'Interview Prep',
  'Career Transition',
  'Resume Review',
  'System Design',
  'Higher Studies (MS/PhD)',
  'Research Publications',
  'Open Source Guidance',
];

export default function MentorProfilePage() {
  const [form, setForm] = useState<MentorSettings>(DEFAULT_SETTINGS);
  const [activeSection, setActiveSection] = useState<ProfileSection>('schedule');
  const [mentorUserId, setMentorUserId] = useState<string | null>(null);
  const [activeMenteeCount, setActiveMenteeCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [customIndustries, setCustomIndustries] = useState<string[]>([]);
  const [addingIndustry, setAddingIndustry] = useState(false);
  const [newIndustry, setNewIndustry] = useState('');
  const [otherIndustry, setOtherIndustry] = useState('');
  const [usingOtherIndustry, setUsingOtherIndustry] = useState(false);

  useEffect(() => {
    mentorsApi
      .getMeProfile()
      .then((profile) => {
        if (!profile) return;
        const parsedSchedule = parseMentorAvailability(profile.availability, profile.available_slots);
        setAwaitingVerification(profile.is_verified === false);
        setMentorUserId(profile.user_id || null);
        setActiveMenteeCount(Number(profile.active_mentee_count || 0));
        setPendingRequestsCount(
          Number((profile as Record<string, unknown>).pending_requests_count || 0),
        );
        const backendGithub =
          'github_url' in profile
            ? typeof profile.github_url === 'string'
              ? profile.github_url
              : ''
            : readStoredGithubUrl(profile.user_id);
        setForm({
          category: (profile.category as MentorSettings['category']) || 'bs_alumni',
          degreeTrack: profile.degree_track || DEFAULT_SETTINGS.degreeTrack,
          graduationYear: profile.graduation_year || 2022,
          currentRole: profile.current_role || '',
          company: profile.company || '',
          industry: profile.industry || 'Technology',
          yearsExperience: profile.years_experience || 0,
          maxMentees: Math.min(MAX_MENTOR_CAPACITY, profile.max_mentees || 2),
          isAvailable: Boolean(profile.is_available),
          skills: Array.isArray(profile.skills) ? profile.skills : [],
          specializations: Array.isArray(profile.specializations) ? profile.specializations : [],
          days: parsedSchedule.days,
          timeSlots: parsedSchedule.timeSlots,
          availableSlots: parsedSchedule.slots,
          preferredCommunication: profile.preferred_communication || 'async_messaging',
          bio: profile.bio || '',
          linkedinUrl: profile.linkedin_url || '',
          githubUrl: backendGithub,
        });
        const savedIndustry = (profile.industry || '').trim();
        if (savedIndustry && !INDUSTRY_OPTIONS.includes(savedIndustry)) {
          setCustomIndustries((prev) =>
            prev.some((item) => item.toLowerCase() === savedIndustry.toLowerCase())
              ? prev
              : [...prev, savedIndustry],
          );
        }
      })
      .catch(() => {});
  }, []);

  function rememberIndustry(value: string) {
    const clean = value.trim().slice(0, INDUSTRY_MAX_LENGTH);
    if (!clean || INDUSTRY_OPTIONS.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      return clean;
    }
    setCustomIndustries((prev) =>
      prev.some((item) => item.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean],
    );
    return clean;
  }

  function addCustomIndustry() {
    const clean = newIndustry.trim().slice(0, INDUSTRY_MAX_LENGTH);
    if (!clean) {
      setSaveError('Enter a custom industry domain before adding it.');
      return;
    }
    if (clean.toLowerCase() === 'others') {
      setUsingOtherIndustry(true);
      setForm((prev) => ({ ...prev, industry: 'Others' }));
      setAddingIndustry(false);
      setNewIndustry('');
      return;
    }
    const saved = rememberIndustry(clean);
    const existing = [...INDUSTRY_OPTIONS, ...customIndustries].find(
      (item) => item.toLowerCase() === saved.toLowerCase(),
    );
    setForm((prev) => ({ ...prev, industry: existing || saved }));
    setUsingOtherIndustry(false);
    setAddingIndustry(false);
    setNewIndustry('');
    setSaveError('');
  }

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = e.target;
    if (name === 'industry') {
      setUsingOtherIndustry(value === 'Others');
    }
    const numeric = ['graduationYear', 'yearsExperience', 'maxMentees'];
    setForm((prev) => ({
      ...prev,
      [name]: numeric.includes(name) ? Number(value) : value,
    }));
  }

  function toggleSpecialization(item: string) {
    setForm((prev) => ({
      ...prev,
      specializations: prev.specializations.includes(item)
        ? prev.specializations.filter((s) => s !== item)
        : [...prev.specializations, item],
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaveError('');

    const minAllowed = Math.max(1, activeMenteeCount);
    if (form.maxMentees < minAllowed || form.maxMentees > MAX_MENTOR_CAPACITY) {
      setActiveSection('schedule');
      setSaveError(
        `Student capacity must be between ${minAllowed} and ${MAX_MENTOR_CAPACITY} mentees.`,
      );
      return;
    }

    if (
      form.isAvailable &&
      form.availableSlots.length === 0 &&
      (form.days.length === 0 || form.timeSlots.length === 0)
    ) {
      setActiveSection('schedule');
      setSaveError(
        'Select at least one preferred day and time slot while marked available for matching.',
      );
      return;
    }

    const customDomain = otherIndustry.trim().slice(0, INDUSTRY_MAX_LENGTH);
    if (usingOtherIndustry && !customDomain) {
      setActiveSection('background');
      setSaveError('Enter a custom industry domain.');
      return;
    }
    const industryToSave = usingOtherIndustry ? customDomain : form.industry.trim();
    if (!industryToSave || industryToSave === 'Others') {
      setActiveSection('background');
      setSaveError('Choose or enter an industry domain.');
      return;
    }

    setSaving(true);
    const trimmedGithub = form.githubUrl.trim();
    try {
      const updated = await mentorsApi.updateMeProfile({
        category: form.category,
        degree_track: form.degreeTrack,
        graduation_year: form.graduationYear,
        current_role: form.currentRole,
        company: form.company,
        industry: industryToSave,
        years_experience: form.yearsExperience,
        max_mentees: form.maxMentees,
        is_available: form.isAvailable,
        skills: form.skills,
        specializations: form.specializations,
        availability: buildAvailabilityPayload(form.days, form.timeSlots, form.availableSlots),
        preferred_communication: form.preferredCommunication,
        bio: form.bio,
        linkedin_url: form.linkedinUrl || null,
        github_url: trimmedGithub || null,
      });
      persistStoredGithubUrl(trimmedGithub, updated?.user_id || mentorUserId);
      if (usingOtherIndustry) {
        rememberIndustry(industryToSave);
        setForm((prev) => ({ ...prev, industry: industryToSave }));
        setUsingOtherIndustry(false);
      }
      if (updated) {
        const parsedSchedule = parseMentorAvailability(updated.availability, updated.available_slots);
        setActiveMenteeCount(Number(updated.active_mentee_count ?? activeMenteeCount));
        setForm((prev) => ({
          ...prev,
          maxMentees: Math.min(MAX_MENTOR_CAPACITY, updated.max_mentees ?? prev.maxMentees),
          days: parsedSchedule.days,
          timeSlots: parsedSchedule.timeSlots,
          availableSlots: parsedSchedule.slots,
        }));
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: unknown) {
      const e2 = err as { response?: { data?: { message?: string } }; message?: string };
      setSaveError(e2?.response?.data?.message || e2?.message || 'Failed to save mentor profile.');
    } finally {
      setSaving(false);
    }
  }

  const showSchedule = activeSection === 'schedule' || activeSection === 'all';
  const showExpertise = activeSection === 'expertise' || activeSection === 'all';
  const showBackground = activeSection === 'background' || activeSection === 'all';

  const sectionItems = [
    {
      id: 'schedule' as const,
      label: 'Schedule & Capacity',
      description: 'Slot timings, days & student limit',
      badge: `${form.maxMentees} max · ${form.availableSlots.length} slots`,
      icon: CalendarClock,
    },
    {
      id: 'expertise' as const,
      label: 'Expertise & Domains',
      description: 'Guidance topics & domain tags',
      badge: `${form.skills.length + form.specializations.length} topics`,
      icon: Layers,
    },
    {
      id: 'background' as const,
      label: 'Alumni & Bio',
      description: 'Degree, role, company & intro',
      badge: form.currentRole || 'Profile info',
      icon: GraduationCap,
    },
  ];

  const degreeChoices = Array.from(
    new Set([
      ...DEGREE_TRACK_OPTIONS,
      ...(form.degreeTrack ? [form.degreeTrack] : []),
    ]),
  );

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5 text-black dark:text-white">
      <form id="mentor-profile-form" onSubmit={handleSave} className="space-y-5">
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Mentor Profile &amp; Preferences</h1>
            <p className="text-black/55 dark:text-white/55 text-xs mt-0.5">
              Easily adjust your weekly slot timings, preferred student capacity, guidance topics, and alumni profile.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saved ? <Check size={14} /> : <Save size={14} />}
              <span>{saving ? 'Saving...' : saved ? 'Settings Saved' : 'Save Settings'}</span>
            </button>
          </div>
        </div>

        {awaitingVerification && (
          <div className="card p-3.5 border-l-4 border-l-amber-500 text-xs text-amber-800 dark:text-amber-300 font-medium">
            Your profile is waiting for admin verification. Students will be able to find you once verified.
          </div>
        )}

        {/* Quick Status Strip */}
        <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className={form.isAvailable ? 'badge-emerald' : 'badge-yellow'}>
              {form.isAvailable ? 'Open for Matching' : 'Matching Paused'}
            </span>
            <span className="text-black/65 dark:text-white/65 font-mono">
              Capacity: {activeMenteeCount}/{form.maxMentees} students
            </span>
            <span aria-hidden="true" className="text-black/30 dark:text-white/30">·</span>
            <span className="text-black/65 dark:text-white/65 font-mono">
              {form.availableSlots.length} weekly slot{form.availableSlots.length === 1 ? '' : 's'}
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={form.isAvailable}
            aria-label="Available for future matches"
            onClick={() => setForm((prev) => ({ ...prev, isAvailable: !prev.isAvailable }))}
            className="inline-flex items-center gap-2.5 text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 rounded-full py-0.5"
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-300 ease-in-out ${
                form.isAvailable
                  ? 'bg-emerald-600'
                  : 'bg-slate-300 dark:bg-white/20'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform ${
                  form.isAvailable ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
            <span
              className={`transition-colors duration-200 ${
                form.isAvailable
                  ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                  : 'text-black/60 dark:text-white/60'
              }`}
            >
              {form.isAvailable ? 'Available for matching' : 'Paused for future matches'}
            </span>
          </button>
        </div>

        {/* Clean 2-Column Workspace: Sticky Section Menu + Focused Panels */}
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Left Section Navigator */}
          <nav
            aria-label="Profile sections"
            className="lg:col-span-4 card p-3 space-y-1.5 lg:sticky lg:top-6"
          >
            <div className="flex items-center justify-between px-2 pb-2 border-b border-black/10 dark:border-white/10">
              <span className="text-[11px] font-bold uppercase tracking-wider text-black/60 dark:text-white/60">
                Profile Sections
              </span>
              <button
                type="button"
                onClick={() =>
                  setActiveSection((prev) => (prev === 'all' ? 'schedule' : 'all'))
                }
                className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <LayoutList size={12} />
                <span>{activeSection === 'all' ? 'Focused view' : 'View all'}</span>
              </button>
            </div>

            {sectionItems.map((sec) => {
              const Icon = sec.icon;
              const isSelected = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  aria-current={isSelected ? 'page' : undefined}
                  onClick={() => setActiveSection(sec.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                      : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/10 text-black dark:text-white'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon
                      size={16}
                      className={`shrink-0 mt-0.5 ${
                        isSelected ? '' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{sec.label}</p>
                      <p
                        className={`text-[10px] truncate mt-0.5 ${
                          isSelected ? 'opacity-90' : 'text-black/55 dark:text-white/55'
                        }`}
                      >
                        {sec.description}
                      </p>
                      <span
                        className={`inline-block mt-1 text-[10px] font-mono px-2 py-0.5 rounded-full ${
                          isSelected
                            ? 'bg-white/20'
                            : 'bg-black/5 dark:bg-white/10 text-black/70 dark:text-white/70'
                        }`}
                      >
                        {sec.badge}
                      </span>
                    </div>
                  </div>
                  <ChevronRight
                    size={14}
                    className={`shrink-0 ${isSelected ? '' : 'text-black/35 dark:text-white/35'}`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Right Content Panels */}
          <div className="lg:col-span-8 space-y-5">
            {showSchedule && (
              <section aria-label="Schedule and Capacity" className="card p-4 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-black/10 dark:border-white/10">
                  <div>
                    <h2 className="font-bold text-base">Weekly Slot Timings &amp; Student Capacity</h2>
                    <p className="text-xs text-black/55 dark:text-white/55 mt-0.5">
                      Pick how many students you want to mentor, choose preferred days, and click quick or custom time slots.
                    </p>
                  </div>
                  <div className="sm:w-52 shrink-0">
                    <label htmlFor="mentor-comm-mode" className="label text-[10px] mb-1">
                      Preferred Way to Connect
                    </label>
                    <select
                      id="mentor-comm-mode"
                      name="preferredCommunication"
                      value={form.preferredCommunication}
                      onChange={handleChange}
                      className="input text-xs py-1.5"
                    >
                      <option value="async_messaging" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">
                        Messaging
                      </option>
                      <option value="video_call" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">
                        Periodic Video Calls
                      </option>
                      <option value="both" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">
                        Messaging &amp; Video Calls
                      </option>
                    </select>
                  </div>
                </div>

                <MentorScheduleStep
                  days={form.days}
                  timeSlots={form.timeSlots}
                  slots={form.availableSlots}
                  maxMentees={form.maxMentees}
                  activeMenteeCount={activeMenteeCount}
                  pendingRequestsCount={pendingRequestsCount}
                  onScheduleChange={({ days, timeSlots, slots }) =>
                    setForm((prev) => ({
                      ...prev,
                      days,
                      timeSlots,
                      availableSlots: slots,
                    }))
                  }
                  onMaxMenteesChange={(nextCap) =>
                    setForm((prev) => ({
                      ...prev,
                      maxMentees: nextCap,
                    }))
                  }
                />
              </section>
            )}

            {showExpertise && (
              <section aria-label="Expertise and Guidance Areas" className="card p-4 sm:p-6 space-y-6">
                <div className="pb-3 border-b border-black/10 dark:border-white/10">
                  <h2 className="font-bold text-base">Expertise &amp; Guidance Domains</h2>
                  <p className="text-xs text-black/55 dark:text-white/55 mt-0.5">
                    Select domains and mentoring focus areas used by student matching and your Mentee Skill Radar.
                  </p>
                </div>

                <MentorExpertisePicker
                  selectedDomains={form.skills}
                  onChange={(nextSkills) => setForm((prev) => ({ ...prev, skills: nextSkills }))}
                />

                <div className="pt-5 border-t border-black/10 dark:border-white/10 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-black/65 dark:text-white/70">
                    Primary Guidance Areas
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SPECIALIZATION_OPTIONS.map((s) => {
                      const isSelected = form.specializations.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => toggleSpecialization(s)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer inline-flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-emerald-600 text-white border border-emerald-600 shadow-xs'
                              : 'bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-black/75 dark:text-white/75 hover:bg-black/10 dark:hover:bg-white/10'
                          }`}
                        >
                          {isSelected && <Check size={12} />}
                          <span>{s}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {showBackground && (
              <section aria-label="Alumni Background and Bio" className="card p-4 sm:p-6 space-y-5">
                <div className="pb-3 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-base">Alumni Affiliation, Role &amp; Statement</h2>
                    <p className="text-xs text-black/55 dark:text-white/55 mt-0.5">
                      Displayed on mentor discovery cards and your student mentorship view.
                    </p>
                  </div>
                  <span className="badge-emerald text-[10px] shrink-0">Verified BS Alum</span>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="mentor-degree-track" className="label">
                      Degree Track
                    </label>
                    <select
                      id="mentor-degree-track"
                      name="degreeTrack"
                      value={form.degreeTrack}
                      onChange={handleChange}
                      className="input text-xs"
                    >
                      {degreeChoices.map((deg) => (
                        <option key={deg} value={deg} className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">
                          {deg}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="mentor-grad-year" className="label">
                      Graduation Year
                    </label>
                    <input
                      id="mentor-grad-year"
                      name="graduationYear"
                      type="number"
                      value={form.graduationYear}
                      onChange={handleChange}
                      className="input font-mono text-xs"
                      placeholder="2021"
                    />
                  </div>

                  <div>
                    <label htmlFor="mentor-job-role" className="label">
                      Current Job Role
                    </label>
                    <input
                      id="mentor-job-role"
                      name="currentRole"
                      value={form.currentRole}
                      onChange={handleChange}
                      className="input text-xs"
                    />
                  </div>

                  <div>
                    <label htmlFor="mentor-company" className="label">
                      Company / Organization
                    </label>
                    <input
                      id="mentor-company"
                      name="company"
                      value={form.company}
                      onChange={handleChange}
                      className="input text-xs"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="mentor-industry" className="label">
                        Industry Domain
                      </label>
                      <button
                        type="button"
                        onClick={() => setAddingIndustry((open) => !open)}
                        aria-label="Add custom industry domain"
                        title="Add custom industry domain"
                        aria-expanded={addingIndustry}
                        className="mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full border border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300 cursor-pointer"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <select
                      id="mentor-industry"
                      name="industry"
                      value={usingOtherIndustry ? 'Others' : form.industry}
                      onChange={handleChange}
                      className="input text-xs"
                    >
                      {Array.from(
                        new Set([
                          ...INDUSTRY_OPTIONS.filter((item) => item !== 'Others'),
                          ...customIndustries,
                          ...(!usingOtherIndustry &&
                          form.industry &&
                          form.industry !== 'Others' &&
                          !INDUSTRY_OPTIONS.includes(form.industry)
                            ? [form.industry]
                            : []),
                          'Others',
                        ]),
                      ).map((i) => (
                        <option key={i} value={i} className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">
                          {i}
                        </option>
                      ))}
                    </select>
                    {addingIndustry && (
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          aria-label="New custom industry domain"
                          value={newIndustry}
                          maxLength={INDUSTRY_MAX_LENGTH}
                          onChange={(e) => setNewIndustry(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addCustomIndustry();
                            }
                          }}
                          placeholder="Custom industry domain"
                          className="input text-xs"
                        />
                        <button
                          type="button"
                          onClick={addCustomIndustry}
                          className="btn-secondary py-2 px-3 text-xs font-semibold cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    )}
                    {usingOtherIndustry && (
                      <input
                        aria-label="Custom industry domain"
                        value={otherIndustry}
                        maxLength={INDUSTRY_MAX_LENGTH}
                        onChange={(e) => setOtherIndustry(e.target.value)}
                        placeholder="Enter custom industry domain"
                        className="input text-xs mt-2"
                      />
                    )}
                  </div>

                  <div>
                    <label htmlFor="mentor-years-exp" className="label">
                      Years of Experience
                    </label>
                    <input
                      id="mentor-years-exp"
                      name="yearsExperience"
                      type="number"
                      min="0"
                      value={form.yearsExperience}
                      onChange={handleChange}
                      className="input font-mono text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="mentor-bio" className="label">
                      Mentorship Statement
                    </label>
                    <textarea
                      id="mentor-bio"
                      name="bio"
                      value={form.bio}
                      onChange={handleChange}
                      rows={3}
                      placeholder="Share how you help students prepare, project topics you enjoy guiding, and expectations..."
                      className="input resize-none text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="mentor-linkedin" className="label">
                      LinkedIn URL
                    </label>
                    <input
                      id="mentor-linkedin"
                      name="linkedinUrl"
                      value={form.linkedinUrl}
                      onChange={handleChange}
                      placeholder="https://linkedin.com/in/..."
                      className="input font-mono text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="mentor-github" className="label">
                      GitHub URL{' '}
                      <span className="font-normal normal-case tracking-normal text-black/45 dark:text-white/45">
                        (optional)
                      </span>
                    </label>
                    <input
                      id="mentor-github"
                      name="githubUrl"
                      value={form.githubUrl}
                      onChange={handleChange}
                      placeholder="https://github.com/..."
                      className="input font-mono text-xs"
                    />
                  </div>
                </div>
              </section>
            )}

            {saveError && (
              <div className="card p-3.5 border-l-4 border-l-red-500 text-xs text-red-600 dark:text-red-400 font-medium">
                {saveError}
              </div>
            )}

            {/* Footer Save + Quick Step Navigation */}
            <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {activeSection === 'schedule' && (
                  <button
                    type="button"
                    onClick={() => setActiveSection('expertise')}
                    className="btn-secondary py-2 px-3 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Next: Expertise &amp; Domains</span>
                    <ChevronRight size={13} />
                  </button>
                )}
                {activeSection === 'expertise' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActiveSection('schedule')}
                      className="btn-ghost py-2 px-3 text-xs font-semibold cursor-pointer"
                    >
                      &larr; Schedule
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSection('background')}
                      className="btn-secondary py-2 px-3 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Next: Alumni &amp; Bio</span>
                      <ChevronRight size={13} />
                    </button>
                  </>
                )}
                {activeSection === 'background' && (
                  <button
                    type="button"
                    onClick={() => setActiveSection('expertise')}
                    className="btn-ghost py-2 px-3 text-xs font-semibold cursor-pointer"
                  >
                    &larr; Expertise &amp; Domains
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="btn-primary px-6 py-2.5 text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save size={15} />
                <span>{saving ? 'Saving...' : saved ? 'Settings Saved' : 'Save Mentoring Settings'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

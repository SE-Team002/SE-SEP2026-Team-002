import { useEffect, useState } from 'react';
import { Save, ToggleLeft, ToggleRight, Check, GraduationCap } from 'lucide-react';
import { mentorsApi } from '@/api/mentors';
import {
  buildAvailabilityPayload,
  parseMentorAvailability,
} from '@/utils/mentorAvailability';
import MentorAvailabilityPicker, {
  MAX_MENTOR_CAPACITY,
} from '@/components/mentor/MentorAvailabilityPicker';
import DomainExpertisePicker from '@/components/mentor/DomainExpertisePicker';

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
}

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
};

const industryOptions = ['Technology', 'Finance', 'Consulting', 'Research', 'Healthcare', 'Automotive'];
const specializationOptions = [
  'Interview Prep', 'Career Transition', 'Resume Review',
  'System Design', 'Higher Studies (MS/PhD)', 'Research Publications', 'Open Source Guidance'
];

export default function MentorProfilePage() {
  const [form, setForm] = useState<MentorSettings>(DEFAULT_SETTINGS);
  const [activeMenteeCount, setActiveMenteeCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [awaitingVerification, setAwaitingVerification] = useState(false);

  useEffect(() => {
    mentorsApi
      .getMeProfile()
      .then((profile) => {
        if (!profile) return;
        const parsedSchedule = parseMentorAvailability(profile.availability, profile.available_slots);
        setAwaitingVerification(profile.is_verified === false);
        setActiveMenteeCount(Number(profile.active_mentee_count || 0));
        setPendingRequestsCount(Number((profile as Record<string, unknown>).pending_requests_count || 0));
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
        });
      })
      .catch(() => {});
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value } = e.target;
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
      setSaveError(
        `Student capacity must be between ${minAllowed} and ${MAX_MENTOR_CAPACITY} mentees.`,
      );
      return;
    }

    if (form.isAvailable && form.availableSlots.length === 0 && (form.days.length === 0 || form.timeSlots.length === 0)) {
      setSaveError('Select at least one preferred day and time slot while marked available for matching.');
      return;
    }

    setSaving(true);
    try {
      const updated = await mentorsApi.updateMeProfile({
        category: form.category,
        degree_track: form.degreeTrack,
        graduation_year: form.graduationYear,
        current_role: form.currentRole,
        company: form.company,
        industry: form.industry,
        years_experience: form.yearsExperience,
        max_mentees: form.maxMentees,
        is_available: form.isAvailable,
        skills: form.skills,
        specializations: form.specializations,
        availability: buildAvailabilityPayload(form.days, form.timeSlots, form.availableSlots),
        preferred_communication: form.preferredCommunication,
        bio: form.bio,
        linkedin_url: form.linkedinUrl || null,
      });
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
      setTimeout(() => setSaved(false), 2500);
    } catch (err: unknown) {
      const e2 = err as { response?: { data?: { message?: string } }; message?: string };
      setSaveError(e2?.response?.data?.message || e2?.message || 'Failed to save mentor profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-black dark:text-white tracking-tight">Mentor Profile & Preferences</h1>
          <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
            Keep your profile complete with your alumni details, guidance topics, and availability
          </p>
        </div>
        {saved && (
          <div className="badge-emerald flex items-center gap-1.5 px-3 py-1.5 animate-in fade-in">
            <Check size={14} className="text-white" />
            <span>Settings Saved</span>
          </div>
        )}
      </div>

      {awaitingVerification && (
        <div className="card p-4 text-xs text-amber-700 dark:text-amber-400">
          Your profile is waiting for admin verification. Students will be able to find you once it is verified.
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Availability Card */}
        <div className="card p-6 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-black dark:text-white text-base">Mentoring Availability Status</h2>
            <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
              When turned off, new mentees will not be matched with you.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setForm((prev) => ({ ...prev, isAvailable: !prev.isAvailable }))}
            className={`flex items-center gap-2 text-sm font-bold transition-colors cursor-pointer ${
              form.isAvailable ? 'text-emerald-600 dark:text-emerald-400' : 'text-black/40 dark:text-white/40'
            }`}
          >
            {form.isAvailable ? <ToggleRight size={32} className="text-emerald-600 dark:text-emerald-400" /> : <ToggleLeft size={32} />}
            <span>{form.isAvailable ? 'Available for matching' : 'Paused'}</span>
          </button>
        </div>

        <div className="card p-6 space-y-4">
          <div>
            <h2 className="font-bold text-black dark:text-white text-base">Student Capacity &amp; Weekly Schedule</h2>
            <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
              Synced with your onboarding setup, student discovery cards, and automatic inbox-freeze capacity limits.
            </p>
          </div>
          <MentorAvailabilityPicker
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
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
            <GraduationCap size={20} />
            <h2 className="font-bold text-black dark:text-white text-base">Alumni Affiliation</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="label">Mentor Category</label>
              <div className="input bg-black/5 dark:bg-white/5 font-semibold text-xs flex items-center justify-between text-black dark:text-white">
                <span>IIT Madras BS Degree Alumni</span>
                <span className="badge-emerald text-[10px]">Verified BS Alum</span>
              </div>
            </div>

            <div>
              <label className="label">Degree Track</label>
              <input
                name="degreeTrack"
                value={form.degreeTrack}
                onChange={handleChange}
                className="input"
                placeholder="e.g. BS in Data Science & Applications"
              />
            </div>
            <div>
              <label className="label">Graduation Year</label>
              <input
                name="graduationYear"
                type="number"
                value={form.graduationYear}
                onChange={handleChange}
                className="input font-mono"
                placeholder="2021"
              />
            </div>
          </div>
        </div>

        {/* Professional Details */}
        <div className="card p-6 space-y-4">
          <h2 className="font-bold text-black dark:text-white text-base">Professional & Industry Information</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Current Job Role</label>
              <input name="currentRole" value={form.currentRole} onChange={handleChange} className="input" />
            </div>
            <div>
              <label className="label">Company / Organization</label>
              <input name="company" value={form.company} onChange={handleChange} className="input" />
            </div>
            <div>
              <label className="label">Industry Domain</label>
              <select name="industry" value={form.industry} onChange={handleChange} className="input">
                {industryOptions.map((i) => <option key={i} value={i} className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">{i}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Years of Professional Experience</label>
              <input name="yearsExperience" type="number" min="0" value={form.yearsExperience} onChange={handleChange} className="input font-mono" />
            </div>
            <div>
              <label className="label">Preferred way to connect</label>
              <select name="preferredCommunication" value={form.preferredCommunication} onChange={handleChange} className="input">
                <option value="async_messaging" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">Messaging</option>
                <option value="video_call" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">Periodic Video Calls</option>
                <option value="both" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">Both</option>
              </select>
            </div>
          </div>
        </div>

        {/* Specializations */}
        <div className="card p-6 space-y-4">
          <h2 className="font-bold text-black dark:text-white text-base">Primary Guidance Areas</h2>
          <div className="flex flex-wrap gap-2">
            {specializationOptions.map((s) => {
              const isSelected = form.specializations.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSpecialization(s)}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? 'bg-yellow-400 text-black shadow-xs font-bold border border-yellow-300'
                      : 'bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/30 dark:hover:border-white/30 hover:bg-black/10 dark:hover:bg-white/10 hover:text-black dark:hover:text-white'
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>

        {/* Domains & Skills */}
        <div className="card p-6">
          <DomainExpertisePicker
            label="Domain Expertise & Skills"
            helperText="Pick from curated domains, toggle popular tracks, or add custom expertise synced across onboarding & matching."
            selectedDomains={form.skills}
            onChange={(nextSkills) => setForm((prev) => ({ ...prev, skills: nextSkills }))}
          />
        </div>

        {/* Bio */}
        <div className="card p-6 space-y-4">
          <h2 className="font-bold text-black dark:text-white text-base">Bio & Profile Link</h2>
          <div>
            <label className="label">Mentorship Statement</label>
            <textarea name="bio" value={form.bio} onChange={handleChange} rows={3} className="input resize-none" />
          </div>
          <div>
            <label className="label">LinkedIn URL</label>
            <input name="linkedinUrl" value={form.linkedinUrl} onChange={handleChange} className="input font-mono text-xs" />
          </div>
        </div>

        {saveError && (
          <p className="text-xs text-red-600 dark:text-red-400 text-right">{saveError}</p>
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary px-7 py-3 text-sm flex items-center gap-2 cursor-pointer disabled:opacity-50">
            <Save size={16} />
            {saving ? 'Saving...' : saved ? 'Settings Saved' : 'Save Mentoring Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
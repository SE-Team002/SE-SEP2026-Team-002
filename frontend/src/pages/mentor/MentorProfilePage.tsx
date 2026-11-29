import { useEffect, useState } from 'react';
import { Save, Plus, X, ToggleLeft, ToggleRight, Check, GraduationCap } from 'lucide-react';
import { mentorsApi } from '@/api/mentors';

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SLOT_TIMES = ['09:00', '11:00', '14:00', '17:00', '19:00', '21:00'];

function slotId(day: string, time: string) {
  return `${day} ${time}`;
}

interface MentorSettings {
  category: 'bs_alumni' | 'industry_professional' | 'iic_csr_sponsor';
  degreeTrack: string;
  graduationYear: number;
  currentRole: string;
  company: string;
  industry: string;
  yearsExperience: number;
  maxMentees: number;
  weeklyStudentCap: number;
  isAvailable: boolean;
  skills: string[];
  specializations: string[];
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
  weeklyStudentCap: 2,
  isAvailable: true,
  skills: [],
  specializations: [],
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
  const [newSkill, setNewSkill] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    mentorsApi
      .getMeProfile()
      .then((profile) => {
        if (!profile) return;
        setForm({
          category: (profile.category as MentorSettings['category']) || 'bs_alumni',
          degreeTrack: profile.degree_track || DEFAULT_SETTINGS.degreeTrack,
          graduationYear: profile.graduation_year || 2022,
          currentRole: profile.current_role || '',
          company: profile.company || '',
          industry: profile.industry || 'Technology',
          yearsExperience: profile.years_experience || 0,
          maxMentees: profile.max_mentees || 2,
          weeklyStudentCap: profile.max_mentees || 2,
          isAvailable: Boolean(profile.is_available),
          skills: Array.isArray(profile.skills) ? profile.skills : [],
          specializations: Array.isArray(profile.specializations) ? profile.specializations : [],
          availableSlots: Array.isArray(profile.available_slots) ? profile.available_slots : [],
          preferredCommunication: profile.preferred_communication || 'async_messaging',
          bio: profile.bio || '',
          linkedinUrl: profile.linkedin_url || '',
        });
      })
      .catch(() => {});
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value } = e.target;
    const numeric = ['graduationYear', 'yearsExperience', 'maxMentees', 'weeklyStudentCap'];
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

  function addSkill() {
    if (newSkill.trim() && !form.skills.includes(newSkill.trim())) {
      setForm((prev) => ({ ...prev, skills: [...prev.skills, newSkill.trim()] }));
      setNewSkill('');
    }
  }

  function toggleSlot(slot: string) {
    setForm((prev) => ({
      ...prev,
      availableSlots: prev.availableSlots.includes(slot)
        ? prev.availableSlots.filter((item) => item !== slot)
        : [...prev.availableSlots, slot],
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      await mentorsApi.updateMeProfile({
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
        availability: { slots: form.availableSlots },
        bio: form.bio,
        linkedin_url: form.linkedinUrl || null,
      });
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
            Alumni verification, guidance topics, and availability (Class Diagram: MentorProfile Entity)
          </p>
        </div>
        {saved && (
          <div className="badge-emerald flex items-center gap-1.5 px-3 py-1.5 animate-in fade-in">
            <Check size={14} className="text-white" />
            <span>Settings Saved</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Availability Card */}
        <div className="card p-6 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-black dark:text-white text-base">Mentoring Availability Status</h2>
            <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
              When toggled off, automatic allotments are paused for new mentees.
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
            <span>{form.isAvailable ? 'Available for Allotment' : 'Paused'}</span>
          </button>
        </div>

        <div className="card p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="font-bold text-black dark:text-white text-base">Weekly slots</h2>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                Choose the times you can meet, and how many students you will take in a week.
              </p>
            </div>
            <div className="w-full sm:w-44">
              <label className="label">Students per week</label>
              <select name="weeklyStudentCap" value={form.weeklyStudentCap} onChange={handleChange} className="input font-mono">
                {[1, 2, 3, 4, 5, 6].map((count) => (
                  <option key={count} value={count}>{count} student{count === 1 ? '' : 's'}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-2">
            {WEEK_DAYS.map((day) => (
              <div key={day} className="flex flex-wrap items-center gap-2">
                <span className="w-10 text-[11px] font-bold text-black/50 dark:text-white/50">{day}</span>
                {SLOT_TIMES.map((time) => {
                  const id = slotId(day, time);
                  const selected = form.availableSlots.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleSlot(id)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer border ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black/70 dark:text-white/70'
                      }`}
                    >
                      {time}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="text-[11px] text-black/40 dark:text-white/40">
            {form.availableSlots.length} slot{form.availableSlots.length === 1 ? '' : 's'} selected · cap {form.weeklyStudentCap} student{form.weeklyStudentCap === 1 ? '' : 's'} / week
          </p>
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
              <label className="label">Max Mentees at a Time (Capacity)</label>
              <select name="maxMentees" value={form.maxMentees} onChange={handleChange} className="input font-mono">
                <option value={1}>1 Mentee (Recommended)</option>
                <option value={2}>2 Mentees</option>
                <option value={3}>3 Mentees</option>
              </select>
            </div>
            <div>
              <label className="label">Preferred Communication Mode</label>
              <select name="preferredCommunication" value={form.preferredCommunication} onChange={handleChange} className="input">
                <option value="async_messaging" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">Direct Async Messaging</option>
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

        {/* Skills */}
        <div className="card p-6 space-y-4">
          <h2 className="font-bold text-black dark:text-white text-base">Skills Offered for Matching</h2>
          <div className="flex flex-wrap gap-2 mb-2">
            {form.skills.map((skill) => (
              <span
                key={skill}
                className="badge-emerald px-3 py-1 text-xs font-semibold flex items-center gap-1.5"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, skills: prev.skills.filter((s) => s !== skill) }))}
                  className="hover:text-black text-white/80 transition-colors"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
              className="input flex-1"
              placeholder="Add skill (e.g. Distributed Systems, FastAPI)…"
            />
            <button type="button" onClick={addSkill} className="btn-secondary px-4 text-xs font-bold rounded-xl cursor-pointer">
              <Plus size={16} /> Add
            </button>
          </div>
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
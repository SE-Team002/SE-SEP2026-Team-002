import { useState } from 'react';
import { Save, Plus, X, ToggleLeft, ToggleRight, Check, GraduationCap } from 'lucide-react';

const industryOptions = ['Technology', 'Finance', 'Consulting', 'Research', 'Healthcare', 'Automotive'];
const specializationOptions = [
  'Interview Prep', 'Career Transition', 'Resume Review',
  'System Design', 'Higher Studies (MS/PhD)', 'Research Publications', 'Open Source Guidance'
];

export default function MentorProfilePage() {
  const [form, setForm] = useState({
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: 2021,
    csrPartnerOrg: '',
    currentRole: 'ML Engineer',
    company: 'Google',
    industry: 'Technology',
    yearsExperience: 4,
    specializations: ['Interview Prep', 'System Design', 'Career Transition'],
    skills: ['Machine Learning', 'Python', 'TensorFlow', 'FastAPI'],
    bio: 'BS in Data Science alumnus (2021) working on recommendation systems at Google. Passionate about helping students crack industry tech roles.',
    linkedinUrl: 'https://linkedin.com/in/rahul-verma-google',
    isAvailable: true,
    maxMentees: 1, // Strict 1:1 Invariant
    preferredCommunication: 'both',
  });
  const [newSkill, setNewSkill] = useState('');
  const [saved, setSaved] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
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

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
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
              When toggled off, automatic blind allotments are paused for new mentees.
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

        {/* Alumni Background & Category */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center gap-2 text-yellow-500 dark:text-yellow-400">
            <GraduationCap size={20} className="text-yellow-500 dark:text-yellow-400" />
            <h2 className="font-bold text-black dark:text-white text-base">Alumni Affiliation & Tier</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="label">Mentor Category</label>
              <select name="category" value={form.category} onChange={handleChange} className="input">
                <option value="bs_alumni" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">IITM BS Degree Alumni (Primary Majority Pool - 75%)</option>
                <option value="btech_alumni" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">IITM B.Tech Alumni (12-15%)</option>
                <option value="ms_alumni" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">IITM MS / Research Alumni (7-10%)</option>
                <option value="iic_csr_sponsor" className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">IIC Corporate Partner / CSR Sponsor (5%)</option>
              </select>
            </div>

            {form.category === 'iic_csr_sponsor' ? (
              <div className="sm:col-span-2">
                <label className="label">Corporate CSR Partner Organization</label>
                <input
                  name="csrPartnerOrg"
                  value={form.csrPartnerOrg}
                  onChange={handleChange}
                  className="input"
                  placeholder="e.g. TCS Foundation, L&T CSR Initiative"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="label">Degree Track / Branch</label>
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
              </>
            )}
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
              <label className="label">Max Mentees at a Time (1:1 Invariant)</label>
              <input name="maxMentees" type="number" min="1" max="1" value={form.maxMentees} disabled className="input font-mono bg-black/5 dark:bg-white/5 opacity-80 cursor-not-allowed text-black/50 dark:text-white/50" />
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

        <div className="flex justify-end">
          <button type="submit" className="btn-primary px-7 py-3 text-sm flex items-center gap-2 cursor-pointer">
            <Save size={16} />
            {saved ? 'Settings Saved' : 'Save Mentoring Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
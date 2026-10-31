import { useState } from 'react';
import { Save, Plus, X, ToggleLeft, ToggleRight, GraduationCap } from 'lucide-react';

const industryOptions = ['Technology', 'Finance', 'Consulting', 'Consumer Tech', 'Fintech', 'Research'];
const specializationOptions = ['Machine Learning', 'Data Engineering', 'System Design', 'Product Management', 'Quantitative Finance', 'Distributed Systems'];

export default function MentorProfilePage() {
  const [form, setForm] = useState({
    category: 'bs_alumni',
    degreeTrack: 'BS in Data Science & Applications',
    graduationYear: '2021',
    csrPartnerOrg: '',
    currentRole: 'ML Engineer',
    company: 'Google',
    industry: 'Technology',
    yearsExperience: '5',
    bio: 'IITM BS alumnus (2021). 5+ years in ML engineering, currently working on recommendation engines at Google. Happy to help students transition into production AI/ML roles.',
    linkedinUrl: 'https://linkedin.com/in/rahul-verma-google',
    specializations: ['Machine Learning', 'System Design'] as string[],
    skills: ['Python', 'TensorFlow', 'PyTorch', 'Distributed Systems'] as string[],
    isAvailable: true,
    maxMentees: '1',
    preferredCommunication: 'async_messaging',
  });
  const [newSkill, setNewSkill] = useState('');
  const [saved, setSaved] = useState(false);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  function toggleSpecialization(s: string) {
    setForm((prev) => ({
      ...prev,
      specializations: prev.specializations.includes(s)
        ? prev.specializations.filter((x) => x !== s)
        : [...prev.specializations, s],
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
    <div className="p-6 max-w-3xl mx-auto space-y-6 bg-white text-black">
      <div>
        <h1 className="text-2xl font-extrabold text-black">Mentor Profile & Preferences</h1>
        <p className="text-zinc-600 text-sm mt-0.5">
          Manage your availability, background, and technical specializations
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Availability Card */}
        <div className="card p-6 flex items-center justify-between bg-white border border-zinc-200">
          <div>
            <h2 className="font-bold text-black text-base">Mentoring Availability Status</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              When toggled off, new automatic allotments are paused.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setForm((prev) => ({ ...prev, isAvailable: !prev.isAvailable }))}
            className={`flex items-center gap-2 text-sm font-bold ${
              form.isAvailable ? 'text-black' : 'text-zinc-400'
            }`}
          >
            {form.isAvailable ? <ToggleRight size={32} className="text-black" /> : <ToggleLeft size={32} />}
            {form.isAvailable ? 'Available for Allotment' : 'Paused'}
          </button>
        </div>

        {/* Alumni Background & Category */}
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <div className="flex items-center gap-2">
            <GraduationCap size={18} className="text-black" />
            <h2 className="font-bold text-black text-base">Alumni Affiliation</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="label">Mentor Category</label>
              <select name="category" value={form.category} onChange={handleChange} className="input">
                <option value="bs_alumni">IITM BS Degree Alumni (Primary Majority Pool)</option>
                <option value="btech_alumni">IITM B.Tech Alumni</option>
                <option value="ms_alumni">IITM MS / Research Alumni</option>
                <option value="iic_csr_sponsor">IIC Corporate Partner / CSR Sponsor</option>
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
                    className="input"
                    placeholder="2021"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Professional Details */}
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <h2 className="font-bold text-black text-base">Professional & Industry Information</h2>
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
                {industryOptions.map((i) => <option key={i}>{i}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Years of Professional Experience</label>
              <input name="yearsExperience" type="number" min="0" value={form.yearsExperience} onChange={handleChange} className="input" />
            </div>
            <div>
              <label className="label">Max Mentees at a Time (1:1 Default)</label>
              <input name="maxMentees" type="number" min="1" max="3" value={form.maxMentees} onChange={handleChange} className="input" />
            </div>
            <div>
              <label className="label">Preferred Communication Mode</label>
              <select name="preferredCommunication" value={form.preferredCommunication} onChange={handleChange} className="input">
                <option value="async_messaging">Direct Async Messaging</option>
                <option value="video_call">Periodic Video Calls</option>
                <option value="both">Both</option>
              </select>
            </div>
          </div>
        </div>

        {/* Specializations */}
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <h2 className="font-bold text-black text-base">Primary Guidance Areas</h2>
          <div className="flex flex-wrap gap-2">
            {specializationOptions.map((s) => {
              const isSelected = form.specializations.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSpecialization(s)}
                  className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-black text-white font-bold shadow-sm'
                      : 'bg-zinc-50 border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100'
                  }`}
                >
                  {s}
                </button>
              );
            })}
          </div>
        </div>

        {/* Skills */}
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <h2 className="font-bold text-black text-base">Skills Offered for Matching</h2>
          <div className="flex flex-wrap gap-2 mb-2">
            {form.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-full px-3 py-1 text-xs font-semibold flex items-center gap-1.5 bg-zinc-100 border border-zinc-300 text-zinc-900"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, skills: prev.skills.filter((s) => s !== skill) }))}
                  className="hover:text-black text-zinc-500"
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
            <button type="button" onClick={addSkill} className="btn-secondary px-4 text-xs font-bold">
              <Plus size={16} /> Add
            </button>
          </div>
        </div>

        {/* Bio */}
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <h2 className="font-bold text-black text-base">Bio & Profile Link</h2>
          <div>
            <label className="label">Mentorship Statement</label>
            <textarea name="bio" value={form.bio} onChange={handleChange} rows={3} className="input resize-none" />
          </div>
          <div>
            <label className="label">LinkedIn URL</label>
            <input name="linkedinUrl" value={form.linkedinUrl} onChange={handleChange} className="input" />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary px-6 py-2.5 text-sm flex items-center gap-2">
            <Save size={16} />
            {saved ? 'Settings Saved!' : 'Save Mentoring Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Save, Plus, X, Check } from 'lucide-react';
import { studentsApi } from '@/api/students';
import CustomChipInput, { withCustom } from '@/components/common/CustomChipInput';
import { currentCohort } from '@/utils/cohort';
import { STUDENT_DEGREE_PROGRAMS, normalizeStudentDegree, normalizeStudentLevel } from '@/utils/studentPrograms';

interface StudentProfileForm {
  rollNumber: string;
  cgpa: string;
  degree: string;
  level: string;
  careerGoal: string;
  mentoringNeeds: string;
  currentPosition: string;
  resumeUrl: string;
  targetRoles: string[];
  targetIndustries: string[];
  skills: string[];
  bio: string;
  linkedinUrl: string;
  githubUrl: string;
}

const DEFAULT_FORM: StudentProfileForm = {
  rollNumber: '',
  cgpa: '',
  degree: 'BS in Data Science & Applications',
  level: 'Diploma',
  careerGoal: '',
  mentoringNeeds: '',
  currentPosition: '',
  resumeUrl: '',
  targetRoles: [],
  targetIndustries: [],
  skills: [],
  bio: '',
  linkedinUrl: '',
  githubUrl: '',
};

// Same list as onboarding; older saved names are mapped onto it on load.
const degreeOptions: readonly string[] = STUDENT_DEGREE_PROGRAMS;
const levelOptions = [
  { value: 'Diploma', label: 'Diploma Level' },
  { value: 'Degree', label: 'Degree Level' },
];
const industryOptions = ['Technology', 'Finance', 'Consulting', 'Research', 'Consumer Tech', 'Healthcare'];
const roleOptions = ['Software Engineer', 'Data Scientist', 'ML Engineer', 'Product Manager', 'Data Analyst', 'Quant Analyst'];

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

export default function StudentProfile() {
  const [form, setForm] = useState<StudentProfileForm>(DEFAULT_FORM);
  const [newSkill, setNewSkill] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    studentsApi
      .getMeProfile()
      .then((profile) => {
        if (!profile) return;
        setForm({
          rollNumber: typeof profile.cohort === 'string' ? profile.cohort : '',
          cgpa: profile.cgpa != null ? String(profile.cgpa) : '',
          degree: normalizeStudentDegree(typeof profile.program === 'string' ? profile.program : null),
          level: typeof profile.academic_level === 'string' && profile.academic_level ? normalizeStudentLevel(profile.academic_level) : DEFAULT_FORM.level,
          careerGoal: Array.isArray(profile.career_interests) ? profile.career_interests.join(', ') : '',
          mentoringNeeds: typeof profile.mentoring_needs === 'string' ? profile.mentoring_needs : '',
          currentPosition: typeof profile.current_position === 'string' ? profile.current_position : '',
          resumeUrl: typeof profile.resume_url === 'string' ? profile.resume_url : '',
          targetRoles: Array.isArray(profile.target_roles) ? profile.target_roles : [],
          targetIndustries: Array.isArray(profile.target_industries) ? profile.target_industries : [],
          skills: Array.isArray(profile.skills) ? profile.skills : [],
          bio: typeof profile.bio === 'string' ? profile.bio : '',
          linkedinUrl: typeof profile.linkedin_url === 'string' ? profile.linkedin_url : '',
          githubUrl: typeof profile.github_url === 'string' ? profile.github_url : '',
        });
      })
      .catch((error) => setSaveError(errorMessage(error, 'Unable to load student profile.')));
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  function toggleArray(field: 'targetRoles' | 'targetIndustries', value: string) {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter((v) => v !== value)
        : [...prev[field], value],
    }));
  }

  function addSkill() {
    if (newSkill.trim() && !form.skills.includes(newSkill.trim())) {
      setForm((prev) => ({ ...prev, skills: [...prev.skills, newSkill.trim()] }));
      setNewSkill('');
    }
  }

  function removeSkill(skill: string) {
    setForm((prev) => ({ ...prev, skills: prev.skills.filter((s) => s !== skill) }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      await studentsApi.updateMeProfile({
        cohort: form.rollNumber.trim() || currentCohort(),
        program: form.degree,
        academic_level: form.level,
        skills: form.skills,
        career_interests: form.careerGoal
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        target_roles: form.targetRoles,
        target_industries: form.targetIndustries,
        preferred_domains: form.targetIndustries,
        mentoring_needs: form.mentoringNeeds,
        current_position: form.currentPosition.trim(),
        resume_url: form.resumeUrl.trim(),
        cgpa: form.cgpa.trim() === '' ? null : Number(form.cgpa),
        bio: form.bio.trim(),
        linkedin_url: form.linkedinUrl.trim(),
        github_url: form.githubUrl.trim(),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (error) {
      setSaveError(errorMessage(error, 'Failed to save student profile.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-5 sm:space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-black dark:text-white">Student Profile & Goals</h1>
          <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
            Academic credentials and career mentoring needs
          </p>
        </div>
        {saved && (
          <div className="badge-emerald flex items-center gap-1.5 px-3 py-1.5">
            <Check size={14} className="text-white" />
            <span>Profile Saved</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* ══ Academic Details (IITM BS) ══ */}
        <div className="card p-4 sm:p-6 space-y-4">
          <h2 className="font-bold text-black dark:text-white text-base">Academic Details (IITM BS)</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Cohort</label>
              <input name="rollNumber" value={form.rollNumber} onChange={handleChange} placeholder="e.g. Sept-2026" className="input" />
            </div>
            <div>
              <label className="label">CGPA</label>
              <input name="cgpa" type="number" step="0.1" min="0" max="10" value={form.cgpa} onChange={handleChange} className="input font-mono" />
            </div>
            <div>
              <label className="label">Degree Program</label>
              <select name="degree" value={form.degree} onChange={handleChange} className="input">
                {degreeOptions.map((d) => <option key={d} value={d} className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">{d}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Current Level</label>
              <select name="level" value={form.level} onChange={handleChange} className="input">
                {levelOptions.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    className="bg-white text-black dark:bg-[#0c0d12] dark:text-white"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Current Position</label>
              <input
                name="currentPosition"
                value={form.currentPosition}
                onChange={handleChange}
                maxLength={150}
                className="input"
                placeholder="e.g. Full-time student, or Support engineer at Acme"
              />
            </div>
          </div>
        </div>

        {/* ══ Career Goals ══ */}
        <div className="card p-4 sm:p-6 space-y-4">
          <h2 className="font-bold text-black dark:text-white text-base">Career Objectives & Mentoring Needs</h2>

          <div>
            <label className="label">Primary Career Goal Statement</label>
            <textarea
              name="careerGoal"
              value={form.careerGoal}
              onChange={handleChange}
              rows={3}
              className="input resize-none"
              placeholder="Describe your desired post-graduation roadmap clearly…"
            />
          </div>

          <div>
            <label className="label">Specific Mentoring Needs & Topics</label>
            <textarea
              name="mentoringNeeds"
              value={form.mentoringNeeds}
              onChange={handleChange}
              rows={2}
              className="input resize-none text-xs"
              placeholder="Questions or topics you need guidance on (system design, portfolio, interviews)…"
            />
          </div>

          <div>
            <label className="label">Target Job Roles</label>
            <div className="flex flex-wrap gap-2">
              {withCustom(roleOptions, form.targetRoles).map((role) => {
                const isSelected = form.targetRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleArray('targetRoles', role)}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-xs font-bold border border-white/20'
                        : 'bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/30 dark:hover:border-white/30 hover:bg-black/10 dark:hover:bg-white/10 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
            <div className="mt-2">
              <CustomChipInput
                label="Add your own target job role"
                placeholder="Add your own, e.g. Cloud Engineer"
                options={withCustom(roleOptions, form.targetRoles)}
                selected={form.targetRoles}
                onSelect={(item) => toggleArray('targetRoles', item)}
              />
            </div>
          </div>

          <div>
            <label className="label">Preferred Industries</label>
            <div className="flex flex-wrap gap-2">
              {withCustom(industryOptions, form.targetIndustries).map((ind) => {
                const isSelected = form.targetIndustries.includes(ind);
                return (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => toggleArray('targetIndustries', ind)}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600 text-white shadow-xs font-bold border border-white/20'
                        : 'bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-black/70 dark:text-white/70 hover:border-black/30 dark:hover:border-white/30 hover:bg-black/10 dark:hover:bg-white/10 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    {ind}
                  </button>
                );
              })}
            </div>
            <div className="mt-2">
              <CustomChipInput
                label="Add your own preferred industry"
                placeholder="Add your own, e.g. EdTech"
                options={withCustom(industryOptions, form.targetIndustries)}
                selected={form.targetIndustries}
                onSelect={(item) => toggleArray('targetIndustries', item)}
              />
            </div>
          </div>
        </div>

        {/* ══ Technical Skills ══ */}
        <div className="card p-4 sm:p-6 space-y-4">
          <h2 className="font-bold text-black dark:text-white text-base">Technical Skills & Competencies</h2>
          <div className="flex flex-wrap gap-2 mb-2">
            {form.skills.map((skill) => (
              <span
                key={skill}
                className="badge-emerald px-3 py-1 text-xs font-semibold flex items-center gap-1.5"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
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
              placeholder="Add technical skill (e.g. PyTorch, MLOps, SQL)…"
            />
            <button
              type="button"
              onClick={addSkill}
              className="btn-secondary px-4 text-xs font-bold rounded-xl"
            >
              <Plus size={16} /> Add
            </button>
          </div>
        </div>

        {/* ══ Bio & Social Links ══ */}
        <div className="card p-4 sm:p-6 space-y-4">
          <h2 className="font-bold text-black dark:text-white text-base">Bio & Portfolio Links</h2>
          <div>
            <label className="label">Resume (Google Drive link)</label>
            <input
              name="resumeUrl"
              value={form.resumeUrl}
              onChange={handleChange}
              className="input font-mono text-xs"
              placeholder="https://drive.google.com/file/d/…/view"
            />
            <p className="text-[10px] text-black/50 dark:text-white/50 mt-1">
              In Google Drive choose Share → General access → "Anyone with the link" (Viewer), then paste the link. We check it before saving.
            </p>
          </div>
          <div>
            <label className="label">Short Bio</label>
            <textarea name="bio" value={form.bio} onChange={handleChange} rows={3} maxLength={1000} className="input resize-none" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">LinkedIn URL</label>
              <input name="linkedinUrl" value={form.linkedinUrl} onChange={handleChange} className="input font-mono text-xs" placeholder="https://linkedin.com/in/…" />
            </div>
            <div>
              <label className="label">GitHub URL</label>
              <input name="githubUrl" value={form.githubUrl} onChange={handleChange} className="input font-mono text-xs" placeholder="https://github.com/…" />
            </div>
          </div>
        </div>

        {saveError && (
          <p className="text-xs text-red-600 dark:text-red-400 text-right">{saveError}</p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn-primary px-7 py-3 text-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save size={16} />
            {saving ? 'Saving...' : saved ? 'Preferences Saved' : 'Save & Update Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
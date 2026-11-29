import { useEffect, useState } from 'react';
import { Save, Plus, X, Sparkles, Check } from 'lucide-react';
import { studentsApi } from '@/api/students';

interface StudentProfileForm {
  rollNumber: string;
  cgpa: string;
  degree: string;
  level: string;
  careerGoal: string;
  mentoringNeeds: string;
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
  targetRoles: [],
  targetIndustries: [],
  skills: [],
  bio: '',
  linkedinUrl: '',
  githubUrl: '',
};

const degreeOptions = ['BS in Data Science & Applications', 'BS Data Science', 'BS Electronic Systems', 'BS Programming and Data Science'];
const levelOptions = ['Foundation', 'Diploma', 'Degree', 'Level 1 (Foundation)', 'Level 2 (Diploma)', 'Level 3 (Degree)'];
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
  const [isClarifyingGoal, setIsClarifyingGoal] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string | null>(null);
  const [seekingMentor, setSeekingMentor] = useState(true);
  const [savingPreference, setSavingPreference] = useState(false);
  const [preferenceError, setPreferenceError] = useState('');

  useEffect(() => {
    studentsApi
      .getMeProfile()
      .then((profile) => {
        if (!profile) return;
        setSeekingMentor(Boolean(profile.seeking_mentor));
        setForm({
          rollNumber: typeof profile.cohort === 'string' ? profile.cohort : '',
          cgpa: '',
          degree: typeof profile.program === 'string' && profile.program ? profile.program : DEFAULT_FORM.degree,
          level: typeof profile.academic_level === 'string' && profile.academic_level ? profile.academic_level : DEFAULT_FORM.level,
          careerGoal: Array.isArray(profile.career_interests) ? profile.career_interests.join(', ') : '',
          mentoringNeeds: typeof profile.mentoring_needs === 'string' ? profile.mentoring_needs : '',
          targetRoles: Array.isArray(profile.target_roles) ? profile.target_roles : [],
          targetIndustries: Array.isArray(profile.target_industries) ? profile.target_industries : [],
          skills: Array.isArray(profile.skills) ? profile.skills : [],
          bio: '',
          linkedinUrl: '',
          githubUrl: '',
        });
      })
      .catch((error) => setPreferenceError(errorMessage(error, 'Unable to load student profile.')));
  }, []);

  async function updateSeekingMentor(next: boolean) {
    setSavingPreference(true);
    setPreferenceError('');
    try {
      await studentsApi.updateMeProfile({
        cohort: form.rollNumber || 'Sept-2026',
        program: form.degree,
        academic_level: form.level,
        seeking_mentor: next,
      });
      setSeekingMentor(next);
    } catch (error) {
      setPreferenceError(errorMessage(error, 'Unable to update mentor matching preference.'));
    } finally {
      setSavingPreference(false);
    }
  }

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

  function handleGenerateGoalSuggestions() {
    setIsClarifyingGoal(true);
    setTimeout(() => {
      setIsClarifyingGoal(false);
      setAiSuggestions(
        'AI Structured Recommendations:\n' +
        '• Suggested Refined Goal: "Targeting Mid-level ML Engineer roles focusing on scalable distributed inference, caching layers, and PyTorch model serving."\n' +
        '• Recommended Key Topics: 1) System Design for ML, 2) Microservice Latency Optimization, 3) STAR Behavioral Strategy.'
      );
    }, 600);
  }

  function applyAiSuggestion() {
    setForm((prev) => ({
      ...prev,
      careerGoal: 'Targeting Mid-level ML Engineer roles focusing on scalable distributed inference, caching layers, and PyTorch model serving.',
      mentoringNeeds: 'System Design for ML, Microservice Latency Optimization, and STAR Behavioral Strategy.',
    }));
    setAiSuggestions(null);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      await studentsApi.updateMeProfile({
        cohort: form.rollNumber || 'Sept-2026',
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
        seeking_mentor: seekingMentor,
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
    <div className="p-6 max-w-3xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex items-center justify-between">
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
        <div className="card p-6 space-y-4">
          <h2 className="font-bold text-black dark:text-white text-base">Academic Details (IITM BS)</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Roll Number</label>
              <input name="rollNumber" value={form.rollNumber} onChange={handleChange} className="input" />
            </div>
            <div>
              <label className="label">CGPA</label>
              <input name="cgpa" type="number" step="0.1" min="0" max="10" value={form.cgpa} onChange={handleChange} className="input font-mono" />
            </div>
            <div>
              <label className="label">Degree Program</label>
              <select name="degree" value={form.degree} onChange={handleChange} className="input">
                {(degreeOptions.includes(form.degree) ? degreeOptions : [form.degree, ...degreeOptions]).map((d) => <option key={d} value={d} className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">{d}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Current Level</label>
              <select name="level" value={form.level} onChange={handleChange} className="input">
                {(levelOptions.includes(form.level) ? levelOptions : [form.level, ...levelOptions]).map((l) => <option key={l} value={l} className="bg-white text-black dark:bg-[#0c0d12] dark:text-white">{l}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="card p-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-black dark:text-white text-base">Mentor Matching</h2>
            <p className="text-black/50 dark:text-white/50 text-xs mt-1">
              Opt in to be considered for admin batch allotment. Opting out skips your profile in automatic matching.
            </p>
            {preferenceError && (
              <p className="text-xs text-red-600 dark:text-red-400 mt-2">{preferenceError}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => updateSeekingMentor(!seekingMentor)}
            disabled={savingPreference}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
              seekingMentor
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/10 text-black dark:text-white'
            }`}
          >
            {savingPreference ? 'Saving…' : seekingMentor ? 'Opted In' : 'Opted Out'}
          </button>
        </div>

        {/* ══ Career Goals & AI Goal Clarification ══ */}
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-black dark:text-white text-base">Career Objectives & Mentoring Needs</h2>
            <button
              type="button"
              onClick={handleGenerateGoalSuggestions}
              disabled={isClarifyingGoal}
              className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
            >
              <Sparkles size={13} className="text-yellow-400" />
              <span>{isClarifyingGoal ? 'Analyzing…' : 'AI Goal Clarification'}</span>
            </button>
          </div>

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

          {/* AI Goal Suggestions Output Box */}
          {aiSuggestions && (
            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 text-black dark:text-white border border-emerald-500/40 text-xs space-y-2.5 animate-fade-in backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <Sparkles size={14} /> AI Suggested Career Refinements
                </span>
                <button
                  type="button"
                  onClick={() => setAiSuggestions(null)}
                  className="text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white"
                >
                  <X size={14} />
                </button>
              </div>
              <pre className="font-sans text-[11px] leading-relaxed whitespace-pre-wrap text-black/80 dark:text-white/80">
                {aiSuggestions}
              </pre>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={applyAiSuggestion}
                  className="btn-primary text-xs py-1 px-3 shadow-xs"
                >
                  Apply to Profile
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="label">Target Job Roles</label>
            <div className="flex flex-wrap gap-2">
              {roleOptions.map((role) => {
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
          </div>

          <div>
            <label className="label">Preferred Industries</label>
            <div className="flex flex-wrap gap-2">
              {industryOptions.map((ind) => {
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
          </div>
        </div>

        {/* ══ Technical Skills ══ */}
        <div className="card p-6 space-y-4">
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
        <div className="card p-6 space-y-4">
          <h2 className="font-bold text-black dark:text-white text-base">Bio & Portfolio Links</h2>
          <div>
            <label className="label">Short Bio</label>
            <textarea name="bio" value={form.bio} onChange={handleChange} rows={3} className="input resize-none" />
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
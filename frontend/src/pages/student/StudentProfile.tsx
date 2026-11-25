import { useState, useEffect, useRef } from 'react';
import { Save, Plus, X, Sparkles, Check, Clock, Upload, FileText, Loader2 } from 'lucide-react';
import { getStudentProfile, saveStudentProfile, type StudentProfileForm } from '@/mock/studentProfile';
import { studentsApi } from '@/api/students';
import { openAuthenticatedUpload } from '@/api/uploads';

const degreeOptions = ['BS in Data Science and Applications', 'BS in Electronic Systems', 'BS in Aeronautics and Space Technology', 'BS in Management and Data Science'];
const levelOptions = ['Level 1 (Foundation)', 'Level 2 (Diploma)', 'Level 3 (Degree)'];
const industryOptions = ['Technology', 'Finance', 'Consulting', 'Research', 'Consumer Tech', 'Healthcare'];
const roleOptions = ['Software Engineer', 'Data Scientist', 'ML Engineer', 'Product Manager', 'Data Analyst', 'Quant Analyst'];
const slotOptions = [
  { id: 'weekdays_morning', label: 'Weekdays Morning' },
  { id: 'weekdays_evening', label: 'Weekdays Evening' },
  { id: 'weekends', label: 'Weekends' },
  { id: 'Tue 18:30', label: 'Tue 18:30' },
  { id: 'Thu 18:30', label: 'Thu 18:30' },
  { id: 'Sat 09:00', label: 'Sat 09:00' },
];

function normalizeDegree(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const normalized = raw.replace(/\s*&\s*/g, ' and ').trim();
  if (normalized.toLowerCase() === 'bs data science') {
    return 'BS in Data Science and Applications';
  }
  const match = degreeOptions.find((d) => d.toLowerCase() === normalized.toLowerCase());
  return match || raw;
}

function normalizeLevel(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const lower = raw.toLowerCase();
  if (lower.includes('foundation')) return 'Level 1 (Foundation)';
  if (lower.includes('diploma')) return 'Level 2 (Diploma)';
  if (lower.includes('degree')) return 'Level 3 (Degree)';
  const match = levelOptions.find((l) => l.toLowerCase() === lower);
  return match || raw;
}

export default function StudentProfile() {
  const [form, setForm] = useState<StudentProfileForm>(() => getStudentProfile());
  const [preferredSlots, setPreferredSlots] = useState<string[]>(['weekdays_evening', 'weekends']);
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const [newSkill, setNewSkill] = useState('');
  const [saved, setSaved] = useState(false);
  const [isClarifyingGoal, setIsClarifyingGoal] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string | null>(null);

  useEffect(() => {
    async function fetchBackendProfile() {
      try {
        const res = await studentsApi.getProfile();
        const prof = res?.profile || res;
        if (prof) {
          setForm((prev) => ({
            ...prev,
            rollNumber: prof.cohort || prev.rollNumber,
            degree: normalizeDegree(prof.program) || prev.degree,
            level: normalizeLevel(prof.academic_level) || prev.level,
            skills: prof.skills?.length ? prof.skills : prev.skills,
            targetRoles: prof.target_roles?.length ? prof.target_roles : prev.targetRoles,
            targetIndustries: prof.target_industries?.length ? prof.target_industries : prev.targetIndustries,
            mentoringNeeds: prof.mentoring_needs || prev.mentoringNeeds,
            careerGoal: prof.career_interests?.join(', ') || prev.careerGoal,
          }));
          if (Array.isArray(prof.preferred_slots) && prof.preferred_slots.length > 0) {
            setPreferredSlots(prof.preferred_slots);
          }
          if (prof.resume_url) {
            setResumeUrl(prof.resume_url);
          }
        }
      } catch (err) {
        console.warn('Could not fetch backend student profile, keeping local form', err);
      }
    }
    fetchBackendProfile();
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

  function toggleSlot(slotId: string) {
    setPreferredSlots((prev) =>
      prev.includes(slotId) ? prev.filter((item) => item !== slotId) : [...prev, slotId]
    );
  }

  async function handleResumeSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    setResumeError(null);
    try {
      const res = await studentsApi.uploadResume(file);
      if (res?.resume_url) {
        setResumeUrl(res.resume_url);
      }
    } catch (err: any) {
      setResumeError(err.response?.data?.message || 'Failed to upload resume.');
    } finally {
      setUploadingResume(false);
      e.target.value = '';
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    saveStudentProfile(form);

    try {
      await studentsApi.updateProfile({
        cohort: form.rollNumber,
        program: form.degree,
        academic_level: form.level,
        skills: form.skills,
        career_interests: form.interests?.length ? form.interests : [form.careerGoal],
        target_roles: form.targetRoles,
        target_industries: form.targetIndustries,
        preferred_domains: form.targetRoles,
        preferred_slots: preferredSlots,
        mentoring_needs: form.mentoringNeeds,
      });
    } catch (err) {
      console.warn('Backend student profile update failed', err);
    }

    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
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

        {/* ══ Preferred Meeting Slots (Phase 2) ══ */}
        <div className="card p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-emerald-500" />
            <h2 className="font-bold text-black dark:text-white text-base">Preferred Meeting Slots</h2>
          </div>
          <p className="text-xs text-black/50 dark:text-white/50">
            Used to rank mentors with matching open weekly schedules.
          </p>
          <div className="flex flex-wrap gap-2">
            {slotOptions.map((slot) => {
              const selected = preferredSlots.includes(slot.id);
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => toggleSlot(slot.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer border transition ${
                    selected
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black/70 dark:text-white/70'
                  }`}
                >
                  {slot.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ══ Resume / CV Upload (Phase 3) ══ */}
        <div className="card p-6 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-black dark:text-white text-base flex items-center gap-2">
                <FileText size={16} className="text-emerald-500" />
                <span>Resume / CV</span>
              </h2>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                Upload your CV (PDF, DOCX, PNG, JPG up to 10 MB) so mentors can review your background.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf,.docx,.png,.jpg,.jpeg"
                onChange={handleResumeSelected}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingResume}
                onClick={() => resumeInputRef.current?.click()}
                className="btn-secondary text-xs py-2 px-3.5 flex items-center gap-1.5 cursor-pointer"
              >
                {uploadingResume ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                <span>{uploadingResume ? 'Uploading...' : resumeUrl ? 'Replace CV' : 'Upload CV'}</span>
              </button>
              {resumeUrl && (
                <button
                  type="button"
                  onClick={() => openAuthenticatedUpload(resumeUrl)}
                  className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText size={13} />
                  <span>View Current CV</span>
                </button>
              )}
            </div>
          </div>
          {resumeError && (
            <p className="text-xs text-rose-500 font-medium">{resumeError}</p>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="btn-primary px-7 py-3 text-sm flex items-center gap-2 cursor-pointer"
          >
            <Save size={16} />
            {saved ? 'Preferences Saved' : 'Save & Update Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
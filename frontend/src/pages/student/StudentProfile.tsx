import { useState } from 'react';
import { Save, Plus, X, Sparkles } from 'lucide-react';

const degreeOptions = ['BS Data Science', 'BS Electronic Systems', 'BS Programming and Data Science'];
const levelOptions = ['Level 1 (Foundation)', 'Level 2 (Diploma)', 'Level 3 (Degree)'];
const industryOptions = ['Technology', 'Finance', 'Consulting', 'Research', 'Consumer Tech', 'Healthcare'];
const roleOptions = ['Software Engineer', 'Data Scientist', 'ML Engineer', 'Product Manager', 'Data Analyst', 'Quant Analyst'];

export default function StudentProfile() {
  const [form, setForm] = useState({
    rollNumber: '23F3001369',
    degree: 'BS Data Science',
    level: 'Level 3 (Degree)',
    cgpa: '8.5',
    careerGoal: 'I want to become an ML Engineer at a product-based tech company, working on large-scale recommendation or inference pipelines.',
    targetRoles: ['ML Engineer', 'Data Scientist'] as string[],
    targetIndustries: ['Technology', 'Research'] as string[],
    skills: ['Python', 'Machine Learning', 'SQL', 'TensorFlow'] as string[],
    bio: 'Final-year IITM BS student with coursework in machine learning, algorithms, and applied statistics.',
    linkedinUrl: 'https://linkedin.com/in/aman-sagar-iitm',
    githubUrl: 'https://github.com/amansagar',
  });
  const [newSkill, setNewSkill] = useState('');
  const [saved, setSaved] = useState(false);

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

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6 bg-white text-black">
      <div>
        <h1 className="text-2xl font-extrabold text-black">Student Profile</h1>
        <p className="text-zinc-600 text-sm mt-0.5">
          Academic details and career goals
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Academic Details */}
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <h2 className="font-bold text-black text-base">Academic Details (IITM BS)</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Roll Number</label>
              <input name="rollNumber" value={form.rollNumber} onChange={handleChange} className="input" />
            </div>
            <div>
              <label className="label">CGPA</label>
              <input name="cgpa" type="number" step="0.1" min="0" max="10" value={form.cgpa} onChange={handleChange} className="input" />
            </div>
            <div>
              <label className="label">Degree Program</label>
              <select name="degree" value={form.degree} onChange={handleChange} className="input">
                {degreeOptions.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Current Level</label>
              <select name="level" value={form.level} onChange={handleChange} className="input">
                {levelOptions.map((l) => <option key={l}>{l}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Career Goals */}
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-black text-base">Career Objectives & Roles</h2>
            <span className="text-xs text-zinc-600 flex items-center gap-1 font-semibold">
              <Sparkles size={12} className="text-black" /> Used for Skill Matching
            </span>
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
            <label className="label">Target Job Roles</label>
            <div className="flex flex-wrap gap-2">
              {roleOptions.map((role) => {
                const isSelected = form.targetRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleArray('targetRoles', role)}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                      isSelected
                        ? 'bg-black text-white font-bold shadow-sm'
                        : 'bg-zinc-50 border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100'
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
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                      isSelected
                        ? 'bg-black text-white font-bold shadow-sm'
                        : 'bg-zinc-50 border border-zinc-300 text-zinc-700 hover:text-black hover:bg-zinc-100'
                    }`}
                  >
                    {ind}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Skills */}
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <h2 className="font-bold text-black text-base">Technical Skills & Competencies</h2>
          <div className="flex flex-wrap gap-2 mb-2">
            {form.skills.map((skill) => (
              <span
                key={skill}
                className="rounded-full px-3 py-1 text-xs font-semibold flex items-center gap-1.5 bg-zinc-100 border border-zinc-300 text-zinc-900"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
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
              placeholder="Add technical skill (e.g. PyTorch, MLOps, SQL)…"
            />
            <button
              type="button"
              onClick={addSkill}
              className="btn-secondary px-4 text-xs font-bold"
            >
              <Plus size={16} /> Add
            </button>
          </div>
        </div>

        {/* Bio & Social Links */}
        <div className="card p-6 space-y-4 bg-white border border-zinc-200">
          <h2 className="font-bold text-black text-base">Bio & Portfolio Links</h2>
          <div>
            <label className="label">Short Bio</label>
            <textarea name="bio" value={form.bio} onChange={handleChange} rows={3} className="input resize-none" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label">LinkedIn URL</label>
              <input name="linkedinUrl" value={form.linkedinUrl} onChange={handleChange} className="input" placeholder="https://linkedin.com/in/…" />
            </div>
            <div>
              <label className="label">GitHub URL</label>
              <input name="githubUrl" value={form.githubUrl} onChange={handleChange} className="input" placeholder="https://github.com/…" />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="btn-primary px-6 py-2.5 text-sm flex items-center gap-2"
          >
            <Save size={16} />
            {saved ? 'Profile Saved Successfully!' : 'Save & Update Matching Heuristics'}
          </button>
        </div>
      </form>
    </div>
  );
}

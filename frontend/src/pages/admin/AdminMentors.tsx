import { useEffect, useState } from 'react';
import { CheckCircle2, Plus, X, Search } from 'lucide-react';
import { adminApi, type AdminMentorRow } from '@/api/admin';

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

export default function AdminMentors() {
  const [mentors, setMentors] = useState<AdminMentorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('MentorPass123!');
  const [currentRole, setCurrentRole] = useState('');
  const [company, setCompany] = useState('');
  const [industry, setIndustry] = useState('Technology');
  const [skillsText, setSkillsText] = useState('');
  const [maxMentees, setMaxMentees] = useState(2);
  const [submitting, setSubmitting] = useState(false);

  async function loadMentors() {
    setLoading(true);
    try {
      const list = await adminApi.getAllMentors();
      setMentors(list);
    } catch (err) {
      setError(errorMessage(err, 'Unable to load mentors.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMentors();
  }, []);

  async function handleOnboard(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await adminApi.onboardMentor({
        email: email.trim(),
        password,
        display_name: displayName.trim(),
        current_role: currentRole.trim(),
        company: company.trim(),
        industry: industry.trim(),
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        max_mentees: maxMentees,
      });
      setShowAdd(false);
      setDisplayName('');
      setEmail('');
      setCurrentRole('');
      setCompany('');
      setSkillsText('');
      await loadMentors();
    } catch (err) {
      setError(errorMessage(err, 'Failed to onboard mentor.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(mentorId: string, nextVal: boolean) {
    try {
      await adminApi.verifyMentor(mentorId, nextVal);
      await loadMentors();
    } catch (err) {
      setError(errorMessage(err, 'Failed to update verification status.'));
    }
  }

  const visible = mentors.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [m.display_name, m.email, m.current_role || '', m.company || '', ...(m.skills || [])]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mentor Directory</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Live mentor roster, capacity, and verification status
          </p>
        </div>
        <button type="button" onClick={() => setShowAdd(true)} className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shrink-0">
          <Plus size={14} /> Onboard Mentor
        </button>
      </div>

      {error && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>}

      <div className="card p-4">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-black/40 dark:text-white/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mentors by name, company, or skill..."
            className="input pl-9 text-xs"
          />
        </div>
      </div>

      {loading ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">Loading mentors...</div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {visible.map((m) => (
            <div key={m.id} className="card p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-base">{m.display_name}</h2>
                  <p className="text-xs text-black/60 dark:text-white/60">
                    {m.current_role} {m.company ? `· ${m.company}` : ''}
                  </p>
                  <p className="text-[11px] text-black/40 dark:text-white/40 font-mono">{m.email}</p>
                </div>
                <span className={m.is_verified ? 'badge-emerald text-[10px]' : 'badge-yellow text-[10px]'}>
                  {m.is_verified ? 'Verified' : 'Unverified'}
                </span>
              </div>

              {(m.skills || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {(m.skills || []).map((skill) => (
                    <span key={skill} className="badge-emerald px-2 py-0.5 text-[10px]">{skill}</span>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-black/10 dark:border-white/10 text-xs">
                <span className="font-mono text-black/60 dark:text-white/60">
                  Capacity: {m.active_mentee_count || 0}/{m.max_mentees || 0}
                </span>
                <button
                  type="button"
                  onClick={() => handleVerify(m.id, !m.is_verified)}
                  className="btn-secondary text-xs py-1 px-3 flex items-center gap-1"
                >
                  <CheckCircle2 size={12} /> {m.is_verified ? 'Unverify' : 'Verify'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
            <button type="button" onClick={() => setShowAdd(false)} className="absolute right-4 top-4 text-black/50 dark:text-white/50">
              <X size={18} />
            </button>
            <h2 className="text-lg font-bold">Onboard Mentor</h2>
            <form onSubmit={handleOnboard} className="space-y-3 text-xs">
              <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Full Name *" className="input" />
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email *" className="input" />
              <input required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Initial Password *" className="input" />
              <input required value={currentRole} onChange={(e) => setCurrentRole(e.target.value)} placeholder="Current Role (e.g. ML Engineer) *" className="input" />
              <input required value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company *" className="input" />
              <input required value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Industry *" className="input" />
              <input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="Skills (comma-separated)" className="input" />
              <input type="number" min={1} max={4} value={maxMentees} onChange={(e) => setMaxMentees(Math.min(4, Math.max(1, Number(e.target.value) || 1)))} placeholder="Max mentees (1-4)" className="input" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary py-2 px-4">Cancel</button>
                <button type="submit" disabled={submitting} className="btn-primary py-2 px-4 disabled:opacity-50">
                  {submitting ? 'Creating...' : 'Create Mentor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

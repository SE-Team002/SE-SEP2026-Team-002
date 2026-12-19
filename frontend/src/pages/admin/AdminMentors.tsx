import { useEffect, useState } from 'react';
import { CheckCircle2, Plus, X, Search, UserCheck, UserX, Ban, RotateCcw } from 'lucide-react';
import { adminApi, type AdminMentorRow } from '@/api/admin';
import { MAX_MENTOR_CAPACITY } from '@/utils/mentorAvailability';

type AccountAction = 'active' | 'suspended' | 'deactivated';

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  pending_approval: { label: 'Pending approval', className: 'badge-yellow' },
  suspended: { label: 'Suspended', className: 'badge-black' },
  deactivated: { label: 'Rejected', className: 'badge-black' },
};

// Pending sign-ups first so the admin sees them straight away.
const STATUS_ORDER: Record<string, number> = { pending_approval: 0, active: 1, suspended: 2, deactivated: 3 };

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
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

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

  async function handleAccountStatus(mentor: AdminMentorRow, next: AccountAction) {
    const name = mentor.display_name;
    if (next === 'suspended') {
      const mentees = mentor.active_mentee_count || 0;
      const warning = mentees
        ? `Suspend ${name}? Their ${mentees} active mentorship(s) will end and those students will be notified.`
        : `Suspend ${name}? They will not be able to sign in until reactivated.`;
      if (!window.confirm(warning)) return;
    }
    if (next === 'deactivated' && !window.confirm(`Reject ${name}'s mentor sign-up? They will not be able to sign in.`)) return;

    setBusyId(mentor.id);
    setError('');
    setNotice('');
    try {
      await adminApi.setMentorAccountStatus(mentor.id, next);
      const previous = mentor.account_status;
      setNotice(
        next === 'suspended'
          ? `${name} has been suspended.`
          : next === 'deactivated'
            ? `${name}'s sign-up has been rejected.`
            : previous === 'pending_approval'
              ? `${name} is approved and can now sign in.`
              : `${name} has been reactivated.`,
      );
      await loadMentors();
    } catch (err) {
      setError(errorMessage(err, 'Failed to update account status.'));
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = mentors.filter((m) => m.account_status === 'pending_approval').length;
  const unverifiedCount = mentors.filter((m) => m.account_status === 'active' && !m.is_verified).length;

  const visible = mentors.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [m.display_name, m.email, m.current_role || '', m.company || '', ...(m.skills || [])]
      .join(' ')
      .toLowerCase()
      .includes(q);
  }).sort((a, b) => (STATUS_ORDER[a.account_status] ?? 9) - (STATUS_ORDER[b.account_status] ?? 9));

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5 sm:space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mentor Directory</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Live mentor roster, capacity, and verification status
            {pendingCount > 0 && (
              <span className="ml-2 font-semibold text-amber-600 dark:text-amber-400">
                · {pendingCount} awaiting approval
              </span>
            )}
            {unverifiedCount > 0 && (
              <span className="ml-2 font-semibold text-amber-600 dark:text-amber-400">
                · {unverifiedCount} awaiting verification
              </span>
            )}
          </p>
        </div>
        <button type="button" onClick={() => setShowAdd(true)} className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shrink-0">
          <Plus size={14} /> Onboard Mentor
        </button>
      </div>

      {error && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>}
      {notice && <div className="card p-4 text-xs text-emerald-700 dark:text-emerald-400">{notice}</div>}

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
                <div className="flex flex-col items-end gap-1 shrink-0">
                  {STATUS_BADGE[m.account_status] && (
                    <span className={`${STATUS_BADGE[m.account_status].className} text-[10px]`}>
                      {STATUS_BADGE[m.account_status].label}
                    </span>
                  )}
                  <span className={m.is_verified ? 'badge-emerald text-[10px]' : 'badge-yellow text-[10px]'}>
                    {m.is_verified ? 'Verified' : 'Unverified'}
                  </span>
                </div>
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
                  Capacity: {m.active_mentee_count || 0}/{Math.min(MAX_MENTOR_CAPACITY, m.max_mentees || 0)}
                </span>
                <div className="flex items-center gap-2">
                  {m.account_status === 'pending_approval' ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleAccountStatus(m, 'active')}
                        className="btn-primary text-xs py-1 px-3 flex items-center gap-1 disabled:opacity-50"
                      >
                        <UserCheck size={12} /> Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleAccountStatus(m, 'deactivated')}
                        className="btn-secondary text-xs py-1 px-3 flex items-center gap-1 disabled:opacity-50"
                      >
                        <UserX size={12} /> Reject
                      </button>
                    </>
                  ) : m.account_status === 'active' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleVerify(m.id, !m.is_verified)}
                        className="btn-secondary text-xs py-1 px-3 flex items-center gap-1"
                      >
                        <CheckCircle2 size={12} /> {m.is_verified ? 'Unverify' : 'Verify'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleAccountStatus(m, 'suspended')}
                        className="btn-secondary text-xs py-1 px-3 flex items-center gap-1 text-red-600 dark:text-red-400 disabled:opacity-50"
                      >
                        <Ban size={12} /> Suspend
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === m.id}
                      onClick={() => handleAccountStatus(m, 'active')}
                      className="btn-secondary text-xs py-1 px-3 flex items-center gap-1 disabled:opacity-50"
                    >
                      <RotateCcw size={12} /> Reactivate
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-4 sm:p-6 relative space-y-4 shadow-2xl">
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

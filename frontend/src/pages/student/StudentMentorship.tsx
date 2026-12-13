import { useEffect, useState } from 'react';
import { CalendarDays, MessageSquare, ArrowRight, CheckCircle2, RefreshCw, X, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { studentsApi } from '@/api/students';
import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type ProgressEntry,
  type SessionPlan,
} from '@/api/mentorships';
import SessionPlanList from '@/components/common/SessionPlanList';
import { formatDateTime } from '@/utils/format';

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

export default function StudentMentorship() {
  const [relationship, setRelationship] = useState<Record<string, unknown> | null>(null);
  const [mentor, setMentor] = useState<Record<string, unknown> | null>(null);
  const [pendingAllotment, setPendingAllotment] = useState<Record<string, unknown> | null>(null);
  const [pendingMentor, setPendingMentor] = useState<Record<string, unknown> | null>(null);
  const [sessions, setSessions] = useState<MentorshipSessionItem[]>([]);
  const [progress, setProgress] = useState<ProgressEntry[]>([]);
  const [sessionPlan, setSessionPlan] = useState<SessionPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');
  const [actionError, setActionError] = useState('');

  const [showReallotModal, setShowReallotModal] = useState(false);
  const [reallotCategory, setReallotCategory] = useState<
    'mentor_unresponsive' | 'domain_pivot' | 'scheduling_conflict' | 'lost_contact' | 'other'
  >('scheduling_conflict');
  const [reallotReason, setReallotReason] = useState('');
  const [submittingReallot, setSubmittingReallot] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const data = await studentsApi.getMeMentorship();
      const rel = data.relationship || null;
      setRelationship(rel);
      setMentor(data.mentor || null);
      setPendingAllotment(data.pendingAllotment);
      setPendingMentor(data.pendingMentor);
      if (rel?.id) {
        const relId = String(rel.id);
        const [sessList, progList, plan] = await Promise.all([
          mentorshipsApi.getSessions(relId).catch(() => []),
          mentorshipsApi.getProgress(relId).catch(() => []),
          mentorshipsApi.getSessionPlan(relId).catch(() => null),
        ]);
        setSessions(sessList);
        setProgress(progList);
        setSessionPlan(plan);
      }
    } catch {
      setRelationship(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleConfirmSession(sessionId: string) {
    setActionError('');
    setActionMsg('');
    try {
      await mentorshipsApi.confirmAttendance(sessionId);
      setActionMsg('Attendance confirmed!');
      await loadAll();
    } catch (err) {
      setActionError(errorMessage(err, 'Unable to confirm attendance.'));
    }
  }

  async function handleRequestReallotment(e: React.FormEvent) {
    e.preventDefault();
    if (!relationship?.id) return;
    setSubmittingReallot(true);
    setActionError('');
    try {
      await mentorshipsApi.requestReallotment(
        String(relationship.id),
        reallotCategory,
        reallotReason.trim(),
      );
      setShowReallotModal(false);
      setReallotReason('');
      setActionMsg('Reallotment request submitted to admin review.');
    } catch (err) {
      setActionError(errorMessage(err, 'Failed to submit reallotment request.'));
    } finally {
      setSubmittingReallot(false);
    }
  }

  if (loading) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          Loading mentorship details...
        </div>
      </div>
    );
  }

  if (!relationship || !mentor) {
    const pendingMentorName = pendingMentor
      ? String(pendingMentor.display_name || 'your assigned mentor')
      : null;
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-4 text-black dark:text-white">
        <h1 className="text-2xl font-bold tracking-tight">My Mentorship</h1>
        {pendingAllotment && pendingMentorName ? (
          <div className="card p-8 text-center space-y-3">
            <span className="badge-yellow text-[10px] font-bold">Pending Allotment</span>
            <h2 className="font-bold text-base">Waiting for {pendingMentorName} to accept</h2>
            <p className="text-xs text-black/60 dark:text-white/60 max-w-lg mx-auto">
              Your mentorship change was approved and assigned to {pendingMentorName}. Once they accept,
              your mentorship will become active here. You cannot request another mentor while this
              allotment is pending.
            </p>
            <Link to="/dashboard/student/requests" className="btn-secondary inline-flex items-center gap-1.5 text-xs py-2 px-4">
              View request status
            </Link>
          </div>
        ) : (
          <div className="card p-8 text-center space-y-3">
            <p className="text-xs text-black/60 dark:text-white/60">
              You do not have an active mentorship yet.
            </p>
            <Link to="/dashboard/student/discover" className="btn-primary inline-flex items-center gap-1.5 text-xs py-2 px-4">
              Discover Mentors <ArrowRight size={13} />
            </Link>
          </div>
        )}
      </div>
    );
  }

  const skills = Array.isArray(mentor.skills) ? (mentor.skills as string[]) : [];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="badge-emerald text-[10px] font-bold">Active Mentorship</span>
          <h1 className="text-2xl font-bold mt-1">{String(mentor.display_name || 'Your Mentor')}</h1>
          <p className="text-xs text-black/60 dark:text-white/60">
            {String(mentor.current_role || '')} {mentor.company ? `· ${String(mentor.company)}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowReallotModal(true)}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw size={13} /> Request Reallotment
          </button>
          <Link to="/dashboard/student/messages" className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shrink-0">
            <MessageSquare size={14} /> Message Mentor
          </Link>
        </div>
      </div>

      {actionError && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{actionError}</div>}
      {actionMsg && <div className="card p-4 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">{actionMsg}</div>}

      <div className="card p-5 space-y-3">
        <h2 className="font-bold text-sm">Mentor Profile</h2>
        {mentor.bio ? <p className="text-xs text-black/70 dark:text-white/70">{String(mentor.bio)}</p> : null}
        {skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {skills.map((skill) => (
              <span key={skill} className="badge-emerald px-2.5 py-0.5 text-[10px] font-semibold">
                {skill}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="font-bold text-sm flex items-center gap-1.5">
          <CalendarDays size={15} /> Sessions ({sessions.length})
        </h2>
        {sessions.length === 0 ? (
          <p className="text-xs text-black/50 dark:text-white/50">No sessions scheduled yet.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.id} className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold">{s.topic || 'Mentorship Session'}</p>
                  <p className="text-[11px] text-black/50 dark:text-white/50">{s.scheduled_at ? formatDateTime(s.scheduled_at) : ''}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!s.student_confirmed && s.status !== 'cancelled' && s.scheduled_at && new Date(s.scheduled_at) <= new Date() && (
                    <button
                      type="button"
                      onClick={() => handleConfirmSession(s.id)}
                      className="btn-primary text-[11px] py-1 px-2.5"
                    >
                      Confirm Attendance
                    </button>
                  )}
                  <span className="badge-emerald text-[10px] flex items-center gap-1">
                    <CheckCircle2 size={11} /> {s.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {sessionPlan && sessionPlan.items.length > 0 && (
        <div className="card p-5 space-y-3">
          <h2 className="font-bold text-sm flex items-center gap-1.5">
            <Sparkles size={15} className="text-emerald-500" /> Suggested Session Plan
          </h2>
          <p className="text-[11px] text-black/50 dark:text-white/50">
            Personalised from your goals and progress. Your mentor decides what is actually scheduled.
          </p>
          <SessionPlanList plan={sessionPlan} />
        </div>
      )}

      <div className="card p-5 space-y-3">
        <h2 className="font-bold text-sm">Progress Updates ({progress.length})</h2>
        {progress.length === 0 ? (
          <p className="text-xs text-black/50 dark:text-white/50">No qualitative progress updates recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {progress.map((p) => (
              <div key={p.id} className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{p.goal_title}</p>
                  {typeof p.progress_percent === 'number' && (
                    <span className="badge-emerald text-[10px] font-mono">{p.progress_percent}%</span>
                  )}
                </div>
                {p.milestone && <p className="text-black/70 dark:text-white/70">Milestone: {p.milestone}</p>}
                {p.notes && <p className="text-black/60 dark:text-white/60">{p.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      {showReallotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
            <button type="button" onClick={() => setShowReallotModal(false)} className="absolute right-4 top-4 text-black/50 dark:text-white/50">
              <X size={18} />
            </button>
            <h2 className="text-lg font-bold">Request Mentor Reallotment</h2>
            <form onSubmit={handleRequestReallotment} className="space-y-3 text-xs">
              <select
                value={reallotCategory}
                onChange={(e) => setReallotCategory(e.target.value as typeof reallotCategory)}
                className="input"
              >
                <option value="scheduling_conflict">Scheduling conflict</option>
                <option value="domain_pivot">Domain / career pivot</option>
                <option value="mentor_unresponsive">Mentor unresponsive</option>
                <option value="lost_contact">Lost contact</option>
                <option value="other">Other</option>
              </select>
              <textarea
                required
                rows={3}
                value={reallotReason}
                onChange={(e) => setReallotReason(e.target.value)}
                placeholder="Explain why you are requesting a reallotment (minimum 10 characters)..."
                className="input resize-none"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowReallotModal(false)} className="btn-secondary py-2 px-4">Cancel</button>
                <button type="submit" disabled={submittingReallot} className="btn-primary py-2 px-4 disabled:opacity-50">
                  {submittingReallot ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

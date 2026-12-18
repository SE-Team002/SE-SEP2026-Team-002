import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import StudentProfileModal from '@/components/common/StudentProfileModal';
import type { StudentDetails } from '@/api/students';
import { mentorsApi, type MentorAllotmentItem } from '@/api/mentors';
import { formatDate } from '@/utils/format';
import { MAX_MENTOR_CAPACITY } from '@/utils/mentorAvailability';

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

export default function AllotmentInbox({ compact = false }: { compact?: boolean }) {
  const [allotments, setAllotments] = useState<MentorAllotmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [profileStudent, setProfileStudent] = useState<StudentDetails | null>(null);
  const [atCapacity, setAtCapacity] = useState(false);

  async function loadAllotments() {
    setLoading(true);
    try {
      const [items, profile] = await Promise.all([
        mentorsApi.getAllotments(),
        mentorsApi.getMeProfile().catch(() => null),
      ]);
      setAllotments(items);
      if (profile) {
        const cappedMax = Math.min(
          MAX_MENTOR_CAPACITY,
          Math.max(1, profile.max_mentees || MAX_MENTOR_CAPACITY),
        );
        setAtCapacity(Number(profile.active_mentee_count || 0) >= cappedMax);
      } else {
        setAtCapacity(false);
      }
    } catch (error) {
      setActionError(errorMessage(error, 'Unable to load pending allotments.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAllotments();
  }, []);

  const pending = allotments.filter((item) => item.relationship.status === 'pending');

  async function decide(relationshipId: string, decision: 'accept' | 'decline') {
    setActionError('');
    const reason = notes[relationshipId]?.trim();
    if (decision === 'decline' && (!reason || reason.length < 10)) {
      setActionError('Please enter a decline reason (at least 10 characters).');
      return;
    }
    setBusyId(relationshipId);
    try {
      if (decision === 'accept') {
        await mentorsApi.acceptAllotment(relationshipId);
      } else {
        await mentorsApi.rejectAllotment(relationshipId, reason as string);
      }
      await loadAllotments();
    } catch (error) {
      setActionError(errorMessage(error, 'Failed to submit allotment decision.'));
    } finally {
      setBusyId(null);
    }
  }

  if (compact && (loading || pending.length === 0)) {
    return null;
  }

  return (
    <div className="card p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-black dark:text-white text-base">Pending allotments</h2>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Reallotments assigned to you. Accepting activates the mentorship immediately; declining requires a reason.
          </p>
        </div>
        <span className="badge-yellow text-[10px] font-bold shrink-0">{pending.length} pending</span>
      </div>

      {actionError && <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>}

      {atCapacity && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-200">
          Maximum mentee capacity reached (max {MAX_MENTOR_CAPACITY}). Complete an active mentorship before accepting another.
        </div>
      )}

      {loading ? (
        <p className="text-xs text-black/50 dark:text-white/50 py-2">Loading allotments...</p>
      ) : pending.length === 0 ? (
        <p className="text-xs text-black/50 dark:text-white/50 py-2">No allotments are waiting for your decision.</p>
      ) : null}

      {pending.map(({ relationship, student, requested_by_student }) => (
        <div key={relationship.id} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-black dark:text-white text-sm">
                  {student?.display_name || 'Student'}
                </p>
                {student?.program && (
                  <span className="text-xs text-black/50 dark:text-white/50 font-mono">
                    ({student.program})
                  </span>
                )}
                {requested_by_student && (
                  <span className="badge-emerald px-2 py-0.5 text-[10px] font-semibold">
                    Student requested you
                  </span>
                )}
                {student && (
                  <button
                    type="button"
                    onClick={() => setProfileStudent(student as StudentDetails)}
                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    View profile
                  </button>
                )}
              </div>
              {student?.email && (
                <p className="text-[11px] text-black/50 dark:text-white/50 font-mono">{student.email}</p>
              )}
              {relationship.started_at && (
                <p className="text-[11px] text-black/40 dark:text-white/40 font-mono">
                  Assigned {formatDate(relationship.started_at)}
                </p>
              )}
              {!compact && (student?.skills || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(student?.skills || []).map((skill) => (
                    <span key={skill} className="badge-emerald px-2.5 py-0.5 text-[10px] font-semibold">
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-col gap-2 shrink-0 sm:w-56">
              <input
                value={notes[relationship.id] || ''}
                onChange={(event) => setNotes((prev) => ({ ...prev, [relationship.id]: event.target.value }))}
                placeholder="Decline reason (10+ chars)"
                className="input text-xs"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === relationship.id || atCapacity}
                  onClick={() => decide(relationship.id, 'accept')}
                  className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Check size={13} /> Accept
                </button>
                <button
                  type="button"
                  disabled={busyId === relationship.id}
                  onClick={() => decide(relationship.id, 'decline')}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <X size={13} /> Decline
                </button>
              </div>
            </div>
          </div>
        </div>
      ))}
      {profileStudent && (
        <StudentProfileModal student={profileStudent} onClose={() => setProfileStudent(null)} />
      )}
    </div>
  );
}

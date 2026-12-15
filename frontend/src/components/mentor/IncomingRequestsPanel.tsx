import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import StudentProfileModal from '@/components/common/StudentProfileModal';
import type { StudentDetails } from '@/api/students';
import { mentorsApi } from '@/api/mentors';
import type { BackendMentorshipRequest } from '@/api/students';
import { MAX_MENTOR_CAPACITY, parseMentorAvailability } from '@/utils/mentorAvailability';

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

interface IncomingRequestsPanelProps {
  compact?: boolean;
  hasFreeSchedule?: boolean;
}

export default function IncomingRequestsPanel({
  compact = false,
  hasFreeSchedule,
}: IncomingRequestsPanelProps) {
  const [requests, setRequests] = useState<BackendMentorshipRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [profileStudent, setProfileStudent] = useState<StudentDetails | null>(null);
  const [scheduleBlockReason, setScheduleBlockReason] = useState<string | null>(null);

  async function loadRequests() {
    setLoading(true);
    try {
      const [items, profile] = await Promise.all([
        mentorsApi.getMeRequests(),
        mentorsApi.getMeProfile().catch(() => null),
      ]);
      setRequests(items);
      if (profile) {
        const cappedMax = Math.min(
          MAX_MENTOR_CAPACITY,
          Math.max(1, profile.max_mentees || MAX_MENTOR_CAPACITY),
        );
        const activeCount = Number(profile.active_mentee_count || 0);
        const parsed = parseMentorAvailability(profile.availability, profile.available_slots);
        if (activeCount >= cappedMax) {
          setScheduleBlockReason(
            `Maximum capacity reached (${activeCount}/${cappedMax} mentees, max ${MAX_MENTOR_CAPACITY}).`,
          );
        } else if (profile.is_available === false || parsed.slots.length === 0) {
          setScheduleBlockReason(
            'No free weekly availability slots are active. Update your schedule in Profile to accept new requests.',
          );
        } else {
          setScheduleBlockReason(null);
        }
      } else {
        setScheduleBlockReason(null);
      }
    } catch (error) {
      setActionError(errorMessage(error, 'Unable to load incoming mentorship requests.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  const pending = requests.filter((r) => r.status === 'submitted');
  const effectiveFreeSchedule =
    (typeof hasFreeSchedule === 'boolean' ? hasFreeSchedule : true) && !scheduleBlockReason;

  if (compact && (loading || pending.length === 0 || !effectiveFreeSchedule)) {
    return null;
  }

  async function decide(id: string, decision: 'accept' | 'decline') {
    setActionError('');
    const note = notes[id]?.trim();
    if (decision === 'decline' && (!note || note.length < 10)) {
      setActionError('Please enter a decline reason (at least 10 characters).');
      return;
    }
    setBusyId(id);
    try {
      await mentorsApi.respondToRequest(id, decision, note);
      await loadRequests();
    } catch (error) {
      setActionError(errorMessage(error, 'Failed to submit decision.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="card p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-black dark:text-white text-base">Incoming mentorship requests</h2>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Accepting activates the mentorship immediately. Declining requires a brief reason.
          </p>
        </div>
        <span className="badge-yellow text-[10px] font-bold shrink-0">{pending.length} pending</span>
      </div>

      {actionError && (
        <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>
      )}

      {scheduleBlockReason && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-200">
          {scheduleBlockReason}
        </div>
      )}

      {loading ? (
        <p className="text-xs text-black/50 dark:text-white/50 py-2">Loading requests...</p>
      ) : pending.length === 0 ? (
        <p className="text-xs text-black/50 dark:text-white/50 py-2">No requests are waiting for your decision.</p>
      ) : null}

      {pending.map((request) => (
        <div key={request.id} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-black dark:text-white text-sm">
                  {request.student?.display_name || 'Student'}
                </p>
                {request.student?.program && (
                  <span className="text-xs text-black/50 dark:text-white/50 font-mono">
                    ({request.student.program})
                  </span>
                )}
                <span className="badge-yellow text-[10px]">Pending</span>
                {request.student && (
                  <button
                    type="button"
                    onClick={() => setProfileStudent(request.student as StudentDetails)}
                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    View profile
                  </button>
                )}
              </div>
              {request.career_goal && (
                <p className="text-xs text-black/70 dark:text-white/70">
                  <strong className="text-black dark:text-white">Goal:</strong> {request.career_goal}
                </p>
              )}
              {!compact ? (
                <>
                  <p className="text-xs text-black/70 dark:text-white/70">
                    <strong className="text-black dark:text-white">Problem:</strong> {request.problem_statement || request.request_summary}
                  </p>
                  {request.expected_outcome && (
                    <p className="text-xs text-black/70 dark:text-white/70">
                      <strong className="text-black dark:text-white">Expected outcome:</strong> {request.expected_outcome}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-black/60 dark:text-white/60 line-clamp-2">
                  {request.problem_statement || request.request_summary}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2 shrink-0 sm:w-56">
              <input
                value={notes[request.id] || ''}
                onChange={(event) => setNotes((prev) => ({ ...prev, [request.id]: event.target.value }))}
                placeholder="Note / decline reason (10+ chars)"
                className="input text-xs"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === request.id || !effectiveFreeSchedule}
                  onClick={() => decide(request.id, 'accept')}
                  className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Check size={13} /> Accept
                </button>
                <button
                  type="button"
                  disabled={busyId === request.id}
                  onClick={() => decide(request.id, 'decline')}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <X size={13} /> Decline
                </button>
              </div>
            </div>
          </div>
          {!compact && (request.requested_skills || []).length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {(request.requested_skills || []).map((skill) => (
                <span key={skill} className="badge-emerald px-2.5 py-0.5 text-[10px] font-semibold">
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
      {profileStudent && (
        <StudentProfileModal student={profileStudent} onClose={() => setProfileStudent(null)} />
      )}
    </div>
  );
}

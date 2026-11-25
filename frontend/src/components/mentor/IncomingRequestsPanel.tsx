import { useState, useEffect } from 'react';
import { Check, FileText, X } from 'lucide-react';
import { mentorsApi } from '@/api/mentors';
import { openAuthenticatedUpload } from '@/api/uploads';

interface DisplayRequest {
  id: string;
  studentName: string;
  studentRoll: string;
  careerGoal: string;
  problemStatement: string;
  expectedOutcome: string;
  skills: string[];
  resumeUrl?: string | null;
  isBackend?: boolean;
}

export default function IncomingRequestsPanel({ compact = false }: { compact?: boolean }) {
  const [realRequests, setRealRequests] = useState<DisplayRequest[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  // Fetch from backend
  useEffect(() => {
    let isMounted = true;
    async function fetchRequests() {
      try {
        setLoading(true);
        const res = await mentorsApi.getIncomingRequests();
        if (Array.isArray(res) && isMounted) {
          const pendingFromBackend: DisplayRequest[] = res
            .filter((r: any) => r.status === 'submitted' || r.flow_status === 'pending_mentor')
            .map((r: any) => ({
              id: r.id,
              studentName: r.student?.display_name || 'Student Candidate',
              studentRoll: r.student?.cohort || 'IITM BS',
              careerGoal: r.career_goal || 'Career Progression',
              problemStatement: r.problem_statement || r.request_summary || 'Mentorship Guidance',
              expectedOutcome: r.expected_outcome || 'Skill Building & Placement Support',
              skills: r.requested_skills?.length ? r.requested_skills : (r.student?.skills || ['Python']),
              resumeUrl: r.student?.resume_url || null,
              isBackend: true,
            }));
          setRealRequests(pendingFromBackend);
        }
      } catch (err) {
        console.warn('Could not fetch backend incoming requests', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchRequests();
    return () => {
      isMounted = false;
    };
  }, []);

  const pending = realRequests;

  async function decide(id: string, decision: 'accept' | 'reject') {
    const note = notes[id]?.trim() || '';
    if (decision === 'reject' && note.length < 5) {
      setErrorMsg((prev) => ({
        ...prev,
        [id]: 'Please enter a proper reason (min 5 characters) before declining.',
      }));
      return;
    }
    setErrorMsg((prev) => ({ ...prev, [id]: '' }));
    try {
      await mentorsApi.respondToRequest(id, decision === 'accept' ? 'accept' : 'decline', note || undefined);
      setRealRequests((prev) => prev.filter((r) => r.id !== id));
    } catch (err: any) {
      setErrorMsg((prev) => ({
        ...prev,
        [id]: err?.message || 'Could not submit decision.',
      }));
    }
  }

  return (
    <div className="card p-5 space-y-3 text-black dark:text-white">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-black dark:text-white text-base">Incoming mentorship requests</h2>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Accepting a request activates the mentorship immediately. Declining closes it.
          </p>
        </div>
        <span className="badge-yellow text-[10px] font-bold shrink-0">{pending.length} pending</span>
      </div>

      {pending.length === 0 && !loading && (
        <p className="text-xs text-black/50 dark:text-white/50 py-2">No requests are waiting for your decision.</p>
      )}

      {pending.map((request) => (
        <div key={request.id} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-black dark:text-white text-sm">{request.studentName}</p>
                <span className="text-xs text-black/50 dark:text-white/50 font-mono">({request.studentRoll})</span>
                <span className="badge-yellow text-[10px]">Pending Decision</span>
              </div>
              <p className="text-xs text-black/70 dark:text-white/70">
                <strong className="text-black dark:text-white">Goal:</strong> {request.careerGoal}
              </p>
              {!compact && (
                <>
                  <p className="text-xs text-black/70 dark:text-white/70">
                    <strong className="text-black dark:text-white">Problem:</strong> {request.problemStatement}
                  </p>
                  <p className="text-xs text-black/70 dark:text-white/70">
                    <strong className="text-black dark:text-white">Expected outcome:</strong> {request.expectedOutcome}
                  </p>
                </>
              )}
              {compact && (
                <p className="text-xs text-black/60 dark:text-white/60 line-clamp-2">{request.problemStatement}</p>
              )}
            </div>
            <div className="flex flex-col gap-2 shrink-0 sm:w-56">
              <input
                value={notes[request.id] || ''}
                onChange={(event) => {
                  const val = event.target.value;
                  setNotes((prev) => ({ ...prev, [request.id]: val }));
                  if (errorMsg[request.id] && val.trim().length >= 5) {
                    setErrorMsg((prev) => ({ ...prev, [request.id]: '' }));
                  }
                }}
                placeholder="Note (reason required to decline, min 5 chars)"
                className="input text-xs"
              />
              {errorMsg[request.id] && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                  {errorMsg[request.id]}
                </p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => decide(request.id, 'accept')}
                  className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 cursor-pointer"
                >
                  <Check size={13} /> Accept
                </button>
                <button
                  type="button"
                  onClick={() => decide(request.id, 'reject')}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 cursor-pointer"
                >
                  <X size={13} /> Decline
                </button>
              </div>
              {request.resumeUrl && (
                <button
                  type="button"
                  onClick={() => openAuthenticatedUpload(request.resumeUrl!)}
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText size={13} className="text-emerald-500" />
                  <span>View Student CV</span>
                </button>
              )}
            </div>
          </div>
          {!compact && (
            <div className="flex flex-wrap gap-1.5">
              {request.skills.map((skill) => (
                <span key={skill} className="badge-emerald px-2.5 py-0.5 text-[10px] font-semibold">{skill}</span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

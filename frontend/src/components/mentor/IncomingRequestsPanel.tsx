import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { DEMO_MENTOR_ID, mentorRespond, useFlowRequests } from '@/mock/mentorshipFlow';

export default function IncomingRequestsPanel({ compact = false }: { compact?: boolean }) {
  const requests = useFlowRequests();
  const pending = requests.filter((request) => request.mentorId === DEMO_MENTOR_ID && request.status === 'pending');
  const [notes, setNotes] = useState<Record<string, string>>({});

  function decide(id: string, decision: 'accept' | 'reject') {
    mentorRespond(id, decision, notes[id]?.trim());
  }

  return (
    <div className="card p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-black dark:text-white text-base">Incoming mentorship requests</h2>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Accept sends the match to program administration. Decline closes it.
          </p>
        </div>
        <span className="badge-yellow text-[10px] font-bold shrink-0">{pending.length} pending</span>
      </div>

      {pending.length === 0 && (
        <p className="text-xs text-black/50 dark:text-white/50 py-2">No requests are waiting for your decision.</p>
      )}

      {pending.map((request) => (
        <div key={request.id} className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="font-bold text-black dark:text-white text-sm">{request.studentName}</p>
                <span className="text-xs text-black/50 dark:text-white/50 font-mono">({request.studentRoll})</span>
                <span className="badge-yellow text-[10px]">Pending</span>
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
                onChange={(event) => setNotes((prev) => ({ ...prev, [request.id]: event.target.value }))}
                placeholder="One-line note"
                className="input text-xs"
              />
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

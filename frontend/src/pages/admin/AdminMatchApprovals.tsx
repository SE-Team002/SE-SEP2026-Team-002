import { useState, useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { type FlowStatus } from '@/mock/mentorshipFlow';
import { adminApi } from '@/api/admin';

type FilterId = 'admin_review' | 'approved' | 'rejected' | 'all';

interface MatchItem {
  id: string;
  studentName: string;
  studentRoll: string;
  mentorName: string;
  mentorRole: string;
  mentorCompany: string;
  careerGoal: string;
  mentorResponse?: string;
  status: FlowStatus;
  adminNotes?: string;
  isBackend?: boolean;
}

const statusLabel: Record<FlowStatus, string> = {
  pending: 'With mentor',
  mentor_accepted: 'Mentor accepted',
  admin_review: 'Awaiting approval',
  approved: 'Approved',
  rejected: 'Rejected',
};

export default function AdminMatchApprovals() {
  const [backendRequests, setBackendRequests] = useState<MatchItem[]>([]);
  const [filter, setFilter] = useState<FilterId>('admin_review');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadRequests() {
      try {
        setLoading(true);
        const res = await adminApi.getMentorshipRequests('all');
        if (Array.isArray(res) && isMounted) {
          const mapped: MatchItem[] = res.map((r: any) => {
            let st: FlowStatus = 'pending';
            if (r.flow_status === 'pending_admin') st = 'admin_review';
            else if (r.flow_status === 'approved' || r.status === 'accepted') st = 'approved';
            else if (r.flow_status === 'rejected' || r.status === 'declined') st = 'rejected';
            else if (r.flow_status === 'pending_mentor' || r.status === 'submitted') st = 'pending';

            return {
              id: r.id,
              studentName: r.student?.display_name || 'Student Candidate',
              studentRoll: r.student?.email || r.student?.cohort || 'IITM BS',
              mentorName: r.mentor?.display_name || 'Mentor',
              mentorRole: r.mentor?.current_role || 'Engineer',
              mentorCompany: r.mentor?.company || 'Industry Partner',
              careerGoal: r.career_goal || r.request_summary || 'Career Roadmap',
              mentorResponse: r.mentor_response,
              status: st,
              adminNotes: r.admin_notes,
              isBackend: true,
            };
          });
          setBackendRequests(mapped);
        }
      } catch (err) {
        console.warn('Could not load backend mentorship requests for admin', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadRequests();
    return () => {
      isMounted = false;
    };
  }, []);

  const requests: MatchItem[] = backendRequests;

  async function handleDecision(id: string, decision: 'approve' | 'reject') {
    const note = notes[id]?.trim();

    try {
      await adminApi.decideMentorshipRequest(id, decision === 'approve' ? 'approved' : 'rejected', note);
      setBackendRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: decision === 'approve' ? 'approved' : 'rejected',
                adminNotes: note || (decision === 'approve' ? 'Approved by Admin' : 'Declined by Admin'),
              }
            : r
        )
      );
    } catch (err) {
      console.error('Failed to submit admin decision to backend', err);
    }
  }

  const awaiting = requests.filter((request) => request.status === 'admin_review').length;
  const visible = requests.filter((request) => (filter === 'all' ? true : request.status === filter));

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Match Review</h1>
        <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
          Program administration reviews mentor-accepted pairs before a mentorship becomes active.
        </p>
      </div>

      <div className="card p-2 flex flex-wrap gap-1.5">
        {[
          { id: 'admin_review' as const, label: 'Awaiting approval', count: awaiting },
          { id: 'approved' as const, label: 'Approved', count: requests.filter((request) => request.status === 'approved').length },
          { id: 'rejected' as const, label: 'Rejected', count: requests.filter((request) => request.status === 'rejected').length },
          { id: 'all' as const, label: 'All matches', count: requests.length },
        ].map(({ id, label, count }) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={cn(
              'rounded-full px-4 py-2 text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer',
              filter === id
                ? 'bg-emerald-600 text-white shadow-xs border border-white/20'
                : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
            )}
          >
            <span>{label}</span>
            <span className={cn('rounded-full px-1.5 py-0.2 text-[10px] font-mono', filter === id ? 'bg-white/25 text-white' : 'bg-black/5 dark:bg-white/10')}>
              {count}
            </span>
          </button>
        ))}
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
              <tr>
                {['Student', 'Mentor', 'Career goal', 'Mentor note', 'Status', 'Decision'].map((heading) => (
                  <th key={heading} className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {visible.map((request) => {
                const canDecide = request.status === 'admin_review';
                return (
                  <tr key={request.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors align-top">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-black dark:text-white">{request.studentName}</p>
                      <p className="text-[10px] text-black/40 dark:text-white/40 font-mono">{request.studentRoll}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-black dark:text-white">{request.mentorName}</p>
                      <p className="text-[10px] text-black/50 dark:text-white/50">{request.mentorRole} &bull; {request.mentorCompany}</p>
                    </td>
                    <td className="px-5 py-3.5 max-w-[180px] text-black/70 dark:text-white/70">{request.careerGoal}</td>
                    <td className="px-5 py-3.5 max-w-[220px] text-black/80 dark:text-white/80">
                      {request.mentorResponse || '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={request.status === 'approved' ? 'badge-emerald' : request.status === 'rejected' ? 'badge-black' : 'badge-yellow'}>
                        {statusLabel[request.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {canDecide ? (
                        <div className="space-y-2 min-w-[180px]">
                          <input
                            value={notes[request.id] || ''}
                            onChange={(event) => setNotes((prev) => ({ ...prev, [request.id]: event.target.value }))}
                            placeholder="Optional decision note"
                            className="input text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleDecision(request.id, 'approve')}
                              className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1 cursor-pointer"
                            >
                              <Check size={12} /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecision(request.id, 'reject')}
                              className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1 cursor-pointer"
                            >
                              <X size={12} /> Reject
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-black/50 dark:text-white/50 max-w-[180px]">
                          {request.adminNotes || 'No decision note.'}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {visible.length === 0 && (
          <p className="px-5 py-8 text-center text-xs text-black/50 dark:text-white/50">No matches in this view.</p>
        )}
      </div>
    </div>
  );
}

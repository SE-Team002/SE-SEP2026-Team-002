import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { adminApi } from '@/api/admin';
import type { BackendMentorshipRequest } from '@/api/students';

type FilterId = 'all' | 'pending_mentor' | 'pending_admin' | 'active' | 'ended' | 'declined';

const STATUS_VIEW: Record<Exclude<FilterId, 'all'>, { label: string; badge: string }> = {
  pending_mentor: { label: 'Pending mentor', badge: 'badge-yellow' },
  pending_admin: { label: 'Awaiting sign-off', badge: 'badge-yellow' },
  active: { label: 'Active', badge: 'badge-emerald' },
  ended: { label: 'Ended', badge: 'badge-black' },
  declined: { label: 'Declined', badge: 'badge-black' },
};

/** One status per request, combining the request and its mentorship. */
function statusOf(r: BackendMentorshipRequest): Exclude<FilterId, 'all'> {
  if (r.flow_status === 'pending_mentor') return 'pending_mentor';
  if (r.flow_status === 'pending_admin') return 'pending_admin';
  if (r.flow_status === 'approved') return 'active';
  if (r.status === 'accepted') return 'ended'; // accepted, but the mentorship closed later
  return 'declined';
}

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

export default function AdminMatchApprovals() {
  const [requests, setRequests] = useState<BackendMentorshipRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [ending, setEnding] = useState<BackendMentorshipRequest | null>(null);
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    try {
      setRequests(await adminApi.getMentorshipRequests({ status: 'all', per_page: 100 }));
    } catch (err) {
      setError(errorMessage(err, 'Unable to load mentorship requests.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(request: BackendMentorshipRequest, decision: 'approve' | 'reject', notes?: string) {
    setBusyId(request.id);
    setError('');
    setNotice('');
    try {
      await adminApi.decideMentorshipRequest(request.id, decision, notes);
      const pair = `${request.student?.display_name || 'Student'} and ${request.mentor?.display_name || 'mentor'}`;
      setNotice(
        decision === 'approve'
          ? `Mentorship between ${pair} is approved.`
          : `Mentorship between ${pair} has ended. Both have been notified.`,
      );
      setEnding(null);
      setReason('');
      await load();
    } catch (err) {
      setError(errorMessage(err, 'Unable to update this mentorship.'));
    } finally {
      setBusyId(null);
    }
  }

  const countOf = (id: FilterId) => (id === 'all' ? requests.length : requests.filter((r) => statusOf(r) === id).length);
  const filters = (['all', 'pending_mentor', 'pending_admin', 'active', 'ended', 'declined'] as const).filter(
    // Admin sign-off is rare now (mentor accept activates), so only show that tab when needed.
    (id) => id !== 'pending_admin' || countOf(id) > 0,
  );
  const visible = requests.filter((r) => filter === 'all' || statusOf(r) === filter);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Match Review</h1>
        <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
          All mentorship requests and mentor decisions. End an active mentorship here if it needs admin action.
        </p>
      </div>

      {error && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>}
      {notice && <div className="card p-4 text-xs text-emerald-700 dark:text-emerald-400">{notice}</div>}

      <div className="card p-2 flex flex-wrap gap-1.5">
        {filters.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={cn(
              'rounded-full px-4 py-2 text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer',
              filter === id
                ? 'bg-emerald-600 text-white shadow-xs border border-white/20'
                : 'text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10',
            )}
          >
            <span>{id === 'all' ? 'All requests' : STATUS_VIEW[id].label}</span>
            <span className={cn('rounded-full px-1.5 py-0.2 text-[10px] font-mono', filter === id ? 'bg-white/25 text-white' : 'bg-black/5 dark:bg-white/10')}>
              {countOf(id)}
            </span>
          </button>
        ))}
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5">
              <tr>
                {['Student', 'Mentor', 'Career goal', 'Notes', 'Status', ''].map((heading, i) => (
                  <th key={i} className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-black/50 dark:text-white/50">
                    Loading requests...
                  </td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-black/50 dark:text-white/50">
                    No mentorship requests found for this filter.
                  </td>
                </tr>
              ) : (
                visible.map((request) => {
                  const status = statusOf(request);
                  return (
                    <tr key={request.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors align-top">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-black dark:text-white">{request.student?.display_name || request.student_id}</p>
                        <p className="text-[10px] text-black/40 dark:text-white/40 font-mono">{request.student?.email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold">{request.mentor?.display_name || request.mentor_id}</p>
                        <p className="text-[10px] text-black/50 dark:text-white/50">
                          {[request.mentor?.current_role, request.mentor?.company].filter(Boolean).join(' · ')}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 max-w-[200px] text-black/70 dark:text-white/70">
                        {request.career_goal || request.problem_statement}
                      </td>
                      <td className="px-5 py-3.5 max-w-[240px] space-y-1 text-black/80 dark:text-white/80">
                        {request.mentor_response && <p><span className="font-semibold">Mentor:</span> {request.mentor_response}</p>}
                        {request.admin_decided_at && request.admin_notes && (
                          <p><span className="font-semibold">Admin:</span> {request.admin_notes}</p>
                        )}
                        {!request.mentor_response && !(request.admin_decided_at && request.admin_notes) && '—'}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={cn(STATUS_VIEW[status].badge, 'whitespace-nowrap')}>{STATUS_VIEW[status].label}</span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {status === 'pending_admin' && (
                          <button
                            type="button"
                            disabled={busyId === request.id}
                            onClick={() => decide(request, 'approve')}
                            className="btn-primary text-xs py-1 px-3 mr-2 disabled:opacity-50"
                          >
                            Approve
                          </button>
                        )}
                        {(status === 'active' || status === 'pending_admin') && (
                          <button
                            type="button"
                            disabled={busyId === request.id}
                            onClick={() => {
                              setEnding(request);
                              setReason('');
                            }}
                            className="btn-secondary text-xs py-1 px-3 text-red-600 dark:text-red-400 disabled:opacity-50"
                          >
                            End pairing
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {ending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
            <button type="button" onClick={() => setEnding(null)} className="absolute right-4 top-4 text-black/50 dark:text-white/50">
              <X size={18} />
            </button>
            <h2 className="text-lg font-bold">End this mentorship?</h2>
            <p className="text-xs text-black/60 dark:text-white/60">
              {ending.student?.display_name} and {ending.mentor?.display_name} will be unpaired and both notified with your
              reason. The student can then request another mentor.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                decide(ending, 'reject', reason.trim());
              }}
              className="space-y-3 text-xs"
            >
              <textarea
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={2000}
                rows={3}
                placeholder="Reason (shared with the student and mentor) *"
                className="input"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEnding(null)} className="btn-secondary py-2 px-4">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!reason.trim() || busyId === ending.id}
                  className="btn-primary py-2 px-4 disabled:opacity-50"
                >
                  {busyId === ending.id ? 'Ending...' : 'End mentorship'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Sparkles, Check, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { adminApi, type BatchAllotmentResult } from '@/api/admin';
import type { BackendMentorshipRequest } from '@/api/students';

type FilterId = 'all' | 'submitted' | 'accepted' | 'declined';

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

export default function AdminMatchApprovals() {
  const [requests, setRequests] = useState<BackendMentorshipRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');

  const [runningPreview, setRunningPreview] = useState(false);
  const [executingAllotment, setExecutingAllotment] = useState(false);
  const [previewResult, setPreviewResult] = useState<BatchAllotmentResult | null>(null);
  const [allotmentMessage, setAllotmentMessage] = useState('');

  async function loadRequests() {
    setLoading(true);
    setError('');
    try {
      const items = await adminApi.getMentorshipRequests();
      setRequests(items);
    } catch (err) {
      setError(errorMessage(err, 'Unable to load mentorship requests.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  async function handlePreviewAllotment() {
    setRunningPreview(true);
    setError('');
    setAllotmentMessage('');
    try {
      const res = await adminApi.runAllotments({ dry_run: true });
      setPreviewResult(res);
    } catch (err) {
      setError(errorMessage(err, 'Failed to preview batch allotment.'));
    } finally {
      setRunningPreview(false);
    }
  }

  async function handleConfirmAllotment() {
    setExecutingAllotment(true);
    setError('');
    try {
      const res = await adminApi.runAllotments({ dry_run: false });
      setPreviewResult(null);
      setAllotmentMessage(
        `Batch allotment completed: ${res.matched_count} matched, ${res.skipped_not_seeking_count} skipped (not seeking mentor), ${res.unmatched_count} unmatched.`,
      );
      await loadRequests();
    } catch (err) {
      setError(errorMessage(err, 'Failed to execute batch allotment.'));
    } finally {
      setExecutingAllotment(false);
    }
  }

  const visible = requests.filter((r) => (filter === 'all' ? true : r.status === filter));

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Match Review &amp; Auto-Allotment</h1>
          <p className="text-black/50 dark:text-white/50 text-xs mt-0.5">
            Monitor mentorship requests and run AI + rule-based batch allotment (API-019) for seeking students.
          </p>
        </div>
        <button
          type="button"
          disabled={runningPreview}
          onClick={handlePreviewAllotment}
          className="btn-primary text-xs py-2.5 px-4 flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Sparkles size={14} />
          {runningPreview ? 'Computing matches...' : 'Run Auto-Allotment'}
        </button>
      </div>

      {error && (
        <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>
      )}

      {allotmentMessage && (
        <div className="card p-4 text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-2">
          <Check size={14} /> {allotmentMessage}
        </div>
      )}

      <div className="card p-2 flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: 'All requests', count: requests.length },
            { id: 'submitted', label: 'Pending mentor', count: requests.filter((r) => r.status === 'submitted').length },
            { id: 'accepted', label: 'Accepted', count: requests.filter((r) => r.status === 'accepted').length },
            { id: 'declined', label: 'Declined', count: requests.filter((r) => r.status === 'declined').length },
          ] as const
        ).map(({ id, label, count }) => (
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
                {['Student', 'Mentor', 'Career goal', 'Mentor note', 'Status'].map((heading) => (
                  <th key={heading} className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-black/50 dark:text-white/50">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5 dark:divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-black/50 dark:text-white/50">
                    Loading requests...
                  </td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-black/50 dark:text-white/50">
                    No mentorship requests found for this filter.
                  </td>
                </tr>
              ) : (
                visible.map((request) => (
                  <tr key={request.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors align-top">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-black dark:text-white">{request.student?.display_name || request.student_id}</p>
                      <p className="text-[10px] text-black/40 dark:text-white/40 font-mono">{request.student?.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold">{request.mentor?.display_name || request.mentor_id}</p>
                      <p className="text-[10px] text-black/50 dark:text-white/50">{request.mentor?.current_role} · {request.mentor?.company}</p>
                    </td>
                    <td className="px-5 py-3.5 max-w-[200px] text-black/70 dark:text-white/70">
                      {request.career_goal || request.problem_statement}
                    </td>
                    <td className="px-5 py-3.5 max-w-[220px] text-black/80 dark:text-white/80">
                      {request.mentor_response || '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={request.status === 'accepted' ? 'badge-emerald' : request.status === 'declined' ? 'badge-black' : 'badge-yellow'}>
                        {request.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {previewResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-2xl p-6 relative space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setPreviewResult(null)}
              className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white"
            >
              <X size={18} />
            </button>
            <div>
              <h2 className="text-lg font-bold tracking-tight pr-6">Auto-Allotment Dry-Run Preview</h2>
              <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
                {previewResult.matched_count} proposed matches · {previewResult.skipped_not_seeking_count} opted out (`seeking_mentor=false`) · {previewResult.unmatched_count} unmatched
              </p>
            </div>

            {previewResult.allotments.length === 0 ? (
              <p className="text-xs text-black/60 dark:text-white/60 py-4">
                No eligible student-mentor pairs to allot right now.
              </p>
            ) : (
              <div className="space-y-2">
                {previewResult.allotments.map((pair) => (
                  <div key={`${pair.student_id}-${pair.mentor_id}`} className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold">{pair.student_name} → {pair.mentor_name}</p>
                      <p className="text-black/50 dark:text-white/50 font-mono text-[11px]">
                        Skills: {pair.match_breakdown.skills_overlap} · Goals: {pair.match_breakdown.goal_overlap} · Cosine: {pair.cosine_similarity.toFixed(3)}
                      </p>
                    </div>
                    <span className="badge-emerald text-[10px] font-mono">Score {pair.match_score}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPreviewResult(null)} className="btn-secondary text-xs py-2 px-4">
                Cancel
              </button>
              <button
                type="button"
                disabled={executingAllotment || previewResult.matched_count === 0}
                onClick={handleConfirmAllotment}
                className="btn-primary text-xs py-2 px-4 disabled:opacity-50"
              >
                {executingAllotment ? 'Allotting...' : `Confirm & Allot (${previewResult.matched_count})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { adminApi } from '@/api/admin';

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

export default function AdminRequests() {
  const [requests, setRequests] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadRequests() {
    setLoading(true);
    setError('');
    try {
      const list = await adminApi.getReallotmentRequests();
      setRequests(list);
    } catch (err) {
      setError(errorMessage(err, 'Unable to load mentor change requests.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  async function handleApprove(id: string, usePreferred = false) {
    setBusyId(id);
    setError('');
    try {
      await adminApi.approveReallotment(id, notes[id]?.trim(), usePreferred);
      await loadRequests();
    } catch (err) {
      setError(errorMessage(err, 'Failed to approve mentor change.'));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecline(id: string) {
    const reason = notes[id]?.trim();
    if (!reason || reason.length < 10) {
      setError('Please enter a decline reason (at least 10 characters).');
      return;
    }
    setBusyId(id);
    setError('');
    try {
      await adminApi.declineReallotment(id, reason);
      await loadRequests();
    } catch (err) {
      setError(errorMessage(err, 'Failed to decline mentor change.'));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-5 sm:space-y-6 text-black dark:text-white">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mentor Change Requests</h1>
        <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
          Review requests to change a student&apos;s mentor
        </p>
      </div>

      {error && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>}

      {loading ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">Loading mentor change requests...</div>
      ) : requests.length === 0 ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          No mentor change requests in the queue.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const id = String(req.id);
            const rawStatus = String(req.status || 'pending_review');
            const status =
              rawStatus === 'pending_review' ? 'pending' : rawStatus === 'approved_reallotted' ? 'approved' : rawStatus;
            const student = (req.student as Record<string, unknown> | undefined) || {};
            const preferred = req.preferred_mentor as Record<string, unknown> | null | undefined;
            const preferredFree = Boolean(preferred?.can_allot);
            return (
              <div key={id} className="card p-5 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-sm">{String(student.display_name || req.student_id || 'Student')}</p>
                    <p className="text-black/60 dark:text-white/60 mt-0.5">{String(req.detailed_justification || req.reason_category || 'Mentor change requested')}</p>
                    <p className="text-black/60 dark:text-white/60 mt-1">
                      <span className="font-semibold text-black/80 dark:text-white/80">Preferred mentor:</span>{' '}
                      {preferred
                        ? `${String(preferred.display_name || 'Mentor')} · ${Number(preferred.active_mentee_count ?? 0)}/${Number(preferred.max_mentees ?? 0)} mentees`
                        : 'No preference (auto-match)'}
                    </p>
                    {preferred && status === 'pending' && !preferredFree && (
                      <p className="text-amber-700 dark:text-amber-300 mt-0.5">
                        {String(preferred.unavailable_reason || 'The preferred mentor cannot take this student right now.')}
                      </p>
                    )}
                  </div>
                  <span className={status === 'approved' ? 'badge-emerald' : status === 'declined' ? 'badge-black' : 'badge-yellow'}>
                    {status}
                  </span>
                </div>

                {status === 'pending' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2">
                    <input
                      value={notes[id] || ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [id]: e.target.value }))}
                      placeholder="Add a note or reason for declining (at least 10 characters)"
                      className="input flex-1 text-xs"
                    />
                    {preferred && (
                      <button
                        type="button"
                        disabled={busyId === id || !preferredFree}
                        title={preferredFree ? undefined : String(preferred.unavailable_reason || '')}
                        onClick={() => handleApprove(id, true)}
                        className="btn-primary py-1.5 px-3 flex items-center gap-1 disabled:opacity-50"
                      >
                        <CheckCircle2 size={13} /> Approve with preferred
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === id}
                      onClick={() => handleApprove(id)}
                      className={`${preferred ? 'btn-secondary' : 'btn-primary'} py-1.5 px-3 flex items-center gap-1 disabled:opacity-50`}
                    >
                      <CheckCircle2 size={13} /> {preferred ? 'Approve with auto-match' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === id}
                      onClick={() => handleDecline(id)}
                      className="btn-secondary py-1.5 px-3 flex items-center gap-1 disabled:opacity-50"
                    >
                      <XCircle size={13} /> Decline
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

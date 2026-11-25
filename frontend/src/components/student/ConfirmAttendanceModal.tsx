import { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Loader2, X } from 'lucide-react';
import { mentorsApi } from '@/api/mentors';

export interface PendingAttendanceSession {
  id: string;
  topic: string;
  scheduledAtIso?: string;
  mentorFeedback?: string | null;
  meetingNumber?: number;
}

interface ConfirmAttendanceModalProps {
  session: PendingAttendanceSession | null;
  onClose: () => void;
  onConfirmed: (updatedSession: any) => void;
}

function toLocalDateTimeInput(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  const validDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const tzOffsetMs = validDate.getTimezoneOffset() * 60000;
  return new Date(validDate.getTime() - tzOffsetMs).toISOString().slice(0, 16);
}

export default function ConfirmAttendanceModal({
  session,
  onClose,
  onConfirmed,
}: ConfirmAttendanceModalProps) {
  const [dateTimeValue, setDateTimeValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      setDateTimeValue(toLocalDateTimeInput(session.scheduledAtIso));
      setError(null);
    }
  }, [session]);

  if (!session) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;

    setSubmitting(true);
    setError(null);
    try {
      const conductedIso = dateTimeValue
        ? new Date(dateTimeValue).toISOString()
        : undefined;
      const res = await mentorsApi.confirmAttendance(session.id, {
        confirmed: true,
        conducted_at: conductedIso,
      });
      onConfirmed(res?.session || res);
      onClose();
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to confirm session attendance.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
      <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
          aria-label="Close modal"
        >
          <X size={18} />
        </button>

        <div>
          <span className="badge-emerald text-[10px] inline-flex items-center gap-1 mb-2">
            <CheckCircle2 size={11} /> Mentor Confirmed Attendance
          </span>
          <h2 className="text-lg font-bold text-black dark:text-white tracking-tight pr-6">
            {session.meetingNumber ? `Session #${session.meetingNumber}: ` : ''}
            Confirm Attendance &amp; Date
          </h2>
          <p className="text-xs text-black/60 dark:text-white/60 mt-1">
            {session.topic}
          </p>
        </div>

        {session.mentorFeedback && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-1">
            <p className="font-bold text-emerald-700 dark:text-emerald-300">
              Mentor Feedback
            </p>
            <p className="text-black/80 dark:text-white/80 leading-relaxed">
              &ldquo;{session.mentorFeedback}&rdquo;
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="label flex items-center gap-1.5">
              <CalendarDays size={13} className="text-emerald-500" />
              <span>Actual Session Date &amp; Time</span>
            </label>
            <input
              type="datetime-local"
              required
              value={dateTimeValue}
              onChange={(e) => setDateTimeValue(e.target.value)}
              className="input font-mono"
            />
            <p className="text-[11px] text-black/50 dark:text-white/50 mt-1.5 leading-relaxed">
              Adjust the date if the meeting happened on a different day. Mutual attendance logs this session as a verified mentorship contribution.
            </p>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-700 dark:text-yellow-300 text-xs">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary flex-1 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <CheckCircle2 size={14} />
              )}
              <span>{submitting ? 'Confirming…' : 'Confirm Attendance'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary py-2 px-4 text-xs cursor-pointer"
            >
              Later
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useId, useRef, useState } from 'react';
import { CalendarClock, CheckCircle2, ClipboardCheck, Loader2, Plus, Trash2, X, XCircle } from 'lucide-react';
import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type SuggestedSlot,
} from '@/api/mentorships';
import { useDialogModal } from '@/hooks/useDialogModal';
import { formatDateTime } from '@/utils/format';

function toLocalDateTimeInput(iso?: string | null): string {
  const base = iso ? new Date(iso) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  const valid = Number.isNaN(base.getTime()) ? new Date(Date.now() + 24 * 60 * 60 * 1000) : base;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${valid.getFullYear()}-${pad(valid.getMonth() + 1)}-${pad(valid.getDate())}T${pad(
    valid.getHours(),
  )}:${pad(valid.getMinutes())}`;
}

function errorMessage(error: unknown, fallback: string): string {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

interface RescheduleModalProps {
  session: MentorshipSessionItem | null;
  suggestedSlots?: SuggestedSlot[];
  onClose: () => void;
  onRescheduled: () => void | Promise<void>;
}

export function MentorRescheduleModal({
  session,
  suggestedSlots = [],
  onClose,
  onRescheduled,
}: RescheduleModalProps) {
  const [topic, setTopic] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useDialogModal(dialogRef, Boolean(session), onClose);

  useEffect(() => {
    if (!session) return;
    setTopic(session.topic || 'Mentorship Sync');
    const nextFallback = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const existing = session.scheduled_at ? new Date(session.scheduled_at) : null;
    const initialDate =
      existing && !Number.isNaN(existing.getTime()) && existing.getTime() > Date.now() + 60 * 60 * 1000
        ? existing
        : nextFallback;
    setScheduledAt(toLocalDateTimeInput(initialDate.toISOString()));
    setDurationMinutes(session.duration_minutes || 45);
    setReason('');
    setError(null);
  }, [session]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    const chosen = new Date(scheduledAt);
    if (Number.isNaN(chosen.getTime()) || chosen.getTime() <= Date.now()) {
      setError('Please select a future date and time for the rescheduled session.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const rescheduleLabel = `Rescheduled to ${formatDateTime(chosen.toISOString())}`;
      await mentorshipsApi.cancelSession(
        session.id,
        reason.trim() ? `${rescheduleLabel}: ${reason.trim()}` : rescheduleLabel,
      );
      await mentorshipsApi.createSession(session.relationship_id, {
        topic: topic.trim() || session.topic || 'Mentorship Sync',
        scheduled_at: chosen.toISOString(),
        duration_minutes: Math.min(480, Math.max(15, Number(durationMinutes) || 45)),
        notes: reason.trim() ? `Rescheduled note: ${reason.trim()}` : undefined,
      });
      await onRescheduled();
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Failed to reschedule session.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(100vw-2rem,30rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 border-0 shadow-none text-inherit"
    >
      {session && (
        <div className="card w-full p-6 relative space-y-4 shadow-2xl text-black dark:text-white">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 w-8 h-8 rounded-full flex items-center justify-center text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
            aria-label="Close reschedule dialog"
          >
            <X size={18} />
          </button>

          <div>
            <span className="badge-yellow text-[10px] inline-flex items-center gap-1 mb-2">
              <CalendarClock size={11} /> Reschedule Session
            </span>
            <h1 id={titleId} className="text-lg font-bold tracking-tight pr-6">
              Pick a New Time
            </h1>
            {session.scheduled_at && (
              <p className="text-xs text-black/60 dark:text-white/60 mt-1">
                Currently: {formatDateTime(session.scheduled_at)}
              </p>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="label">Topic *</label>
              <input
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="input"
              />
            </div>

            <div>
              <label className="label">New Date &amp; Time *</label>
              <input
                type="datetime-local"
                required
                autoFocus
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="input font-mono"
              />
              {suggestedSlots.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {suggestedSlots.slice(0, 4).map((slot) => {
                    const localVal = toLocalDateTimeInput(slot.start);
                    return (
                      <button
                        key={slot.start}
                        type="button"
                        onClick={() => setScheduledAt(localVal)}
                        className={`px-2 py-0.5 rounded-full text-[10px] border cursor-pointer ${
                          scheduledAt === localVal
                            ? 'bg-emerald-600 text-white border-emerald-500 font-semibold'
                            : 'badge-yellow'
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Duration (mins)</label>
                <input
                  type="number"
                  min={15}
                  max={180}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="input font-mono"
                />
              </div>
              <div>
                <label className="label">Reason (optional)</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Schedule conflict..."
                  className="input"
                />
              </div>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-700 dark:text-yellow-300">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className="btn-secondary py-2 px-4 cursor-pointer">
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary py-2 px-4 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 size={13} className="animate-spin" />}
                <span>{saving ? 'Rescheduling…' : 'Confirm Reschedule'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </dialog>
  );
}

interface CancelSessionModalProps {
  session: MentorshipSessionItem | null;
  onClose: () => void;
  onCancelled: () => void | Promise<void>;
}

export function MentorCancelSessionModal({
  session,
  onClose,
  onCancelled,
}: CancelSessionModalProps) {
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useDialogModal(dialogRef, Boolean(session), onClose);

  useEffect(() => {
    if (session) {
      setReason('');
      setError(null);
    }
  }, [session]);

  async function handleConfirmCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setCancelling(true);
    setError(null);
    try {
      await mentorshipsApi.cancelSession(session.id, reason.trim() || undefined);
      await onCancelled();
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Unable to cancel this session.'));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(100vw-2rem,26rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 border-0 shadow-none text-inherit"
    >
      {session && (
        <div className="card w-full p-6 relative space-y-4 shadow-2xl text-black dark:text-white">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 w-8 h-8 rounded-full flex items-center justify-center text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
            aria-label="Close cancel dialog"
          >
            <X size={18} />
          </button>

          <div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 text-[10px] font-bold mb-2">
              <XCircle size={11} /> Cancel Session
            </span>
            <h1 id={titleId} className="text-lg font-bold tracking-tight pr-6">
              Cancel &ldquo;{session.topic || 'Mentorship Session'}&rdquo;?
            </h1>
            <p className="text-xs text-black/60 dark:text-white/60 mt-1">
              {session.scheduled_at ? formatDateTime(session.scheduled_at) : 'Scheduled session'} · Your mentee will be notified.
            </p>
          </div>

          <form onSubmit={handleConfirmCancel} className="space-y-3 text-xs">
            <div>
              <label className="label">Reason (optional)</label>
              <input
                type="text"
                autoFocus
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Share a quick note for your mentee..."
                className="input"
              />
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-700 dark:text-yellow-300">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className="btn-secondary py-2 px-4 cursor-pointer">
                Keep Session
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="py-2 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {cancelling && <Loader2 size={13} className="animate-spin" />}
                <span>{cancelling ? 'Cancelling…' : 'Cancel Session'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </dialog>
  );
}

interface PostSessionModalProps {
  session: MentorshipSessionItem | null;
  studentName?: string;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

export function MentorPostSessionModal({
  session,
  studentName,
  onClose,
  onSaved,
}: PostSessionModalProps) {
  const [topicSummary, setTopicSummary] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [qualitativeFeedback, setQualitativeFeedback] = useState('');
  const [allottedTasks, setAllottedTasks] = useState<string[]>(['']);

  const [confirmAttendance, setConfirmAttendance] = useState(true);
  const [conductedAt, setConductedAt] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useDialogModal(dialogRef, Boolean(session), onClose);

  useEffect(() => {
    if (!session) return;
    setTopicSummary(session.topic || 'Mentorship Sync');
    setDurationMinutes(session.duration_minutes || 45);
    setQualitativeFeedback(
      session.mentor_feedback || session.notes || session.discussion_summary || '',
    );
    setAllottedTasks(['']);
    const canConfirm = !session.mentor_confirmed && session.status === 'scheduled';
    setConfirmAttendance(canConfirm);
    const heldSource = session.completed_at || session.mentor_confirmed_at || session.scheduled_at;
    const schedTime = heldSource ? new Date(heldSource).getTime() : NaN;
    const defaultConducted = !canConfirm
      ? !Number.isNaN(schedTime)
        ? new Date(schedTime).toISOString()
        : ''
      : !Number.isNaN(schedTime) && schedTime <= Date.now()
        ? new Date(schedTime).toISOString()
        : new Date(Date.now() - 5 * 60 * 1000).toISOString();
    setConductedAt(defaultConducted ? toLocalDateTimeInput(defaultConducted) : '');
    setError(null);
  }, [session]);

  function handleTaskChange(index: number, value: string) {
    setAllottedTasks((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  }

  function handleAddTaskPoint() {
    setAllottedTasks((prev) => [...prev, '']);
  }

  function handleRemoveTaskPoint(index: number) {
    setAllottedTasks((prev) => {
      if (prev.length <= 1) return [''];
      return prev.filter((_, idx) => idx !== index);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;

    if (!topicSummary.trim()) {
      setError('Topic covered is required.');
      return;
    }

    if (Number.isNaN(durationMinutes) || durationMinutes < 15 || durationMinutes > 480) {
      setError('Meeting duration must be between 15 and 480 minutes.');
      return;
    }

    if (!qualitativeFeedback.trim()) {
      setError('Qualitative feedback is required.');
      return;
    }

    const cleanTasks = allottedTasks.map((t) => t.trim()).filter(Boolean);

    if (confirmAttendance && !session.mentor_confirmed && session.status === 'scheduled') {
      const heldDate = conductedAt ? new Date(conductedAt) : null;
      if (heldDate && !Number.isNaN(heldDate.getTime()) && heldDate.getTime() > Date.now()) {
        setError('Held date and time cannot be in the future when confirming a concluded meeting.');
        return;
      }
    }

    setSaving(true);
    setError(null);
    try {
      if (confirmAttendance && !session.mentor_confirmed && session.status === 'scheduled') {
        const conductedDate = conductedAt ? new Date(conductedAt) : null;
        await mentorshipsApi.confirmAttendance(session.id, {
          confirmed: true,
          feedback_notes: qualitativeFeedback.trim(),
          ...(conductedDate && !Number.isNaN(conductedDate.getTime()) && conductedDate.getTime() <= Date.now()
            ? { conducted_at: conductedDate.toISOString() }
            : {}),
        });
      }

      await mentorshipsApi.logSession(session.id, {
        topic_summary: topicSummary.trim(),
        notes: qualitativeFeedback.trim(),
        ...(cleanTasks.length > 0 ? { action_items: cleanTasks } : {}),
        duration_minutes: Math.min(480, Math.max(15, Math.round(durationMinutes))),
      });

      if (cleanTasks.length > 0) {
        await Promise.all(
          cleanTasks.map((taskTitle) =>
            mentorshipsApi.submitProgressUpdate(session.relationship_id, {
              goal_title: taskTitle.slice(0, 255),
              milestone: topicSummary.trim().slice(0, 255),
              notes: 'Allotted during post-session note',
              task_completed: false,
              progress_percent: 0,
            }),
          ),
        );
      }

      await onSaved();
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Failed to record post-session note.'));
    } finally {
      setSaving(false);
    }
  }

  const canConfirmAttendance = session
    ? !session.mentor_confirmed && session.status === 'scheduled'
    : false;
  const isEditingConcludedDate = canConfirmAttendance && confirmAttendance;
  const recordedDateIso = session
    ? session.completed_at || session.mentor_confirmed_at || session.scheduled_at
    : undefined;
  const displayedSessionDate = isEditingConcludedDate
    ? conductedAt
    : toLocalDateTimeInput(recordedDateIso);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(100vw-2rem,34rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 border-0 shadow-none text-inherit"
    >
      {session && (
        <div className="card w-full p-6 relative space-y-4 shadow-2xl text-black dark:text-white">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 w-8 h-8 rounded-full flex items-center justify-center text-black/50 dark:text-white/50 hover:text-black dark:hover:text-white cursor-pointer"
            aria-label="Close post-session progress modal"
          >
            <X size={18} />
          </button>

          <div>
            <span className="badge-emerald text-[10px] inline-flex items-center gap-1 mb-2">
              <ClipboardCheck size={11} /> Post-Session Note
            </span>
            <h1 id={titleId} className="text-lg font-bold tracking-tight pr-6">
              Post-Session Feedback{studentName ? ` · ${studentName}` : ''}
            </h1>
            <p className="text-xs text-black/60 dark:text-white/60 mt-1">
              {recordedDateIso ? formatDateTime(recordedDateIso) : 'Mentorship session'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div className="grid sm:grid-cols-[1fr_140px] gap-2.5">
              <div>
                <label htmlFor="post-topic-covered" className="label">Topic Covered *</label>
                <input
                  id="post-topic-covered"
                  type="text"
                  required
                  value={topicSummary}
                  onChange={(e) => setTopicSummary(e.target.value)}
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="post-meeting-duration" className="label">Meeting Duration (mins) *</label>
                <input
                  id="post-meeting-duration"
                  type="number"
                  required
                  min={15}
                  max={480}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="input font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="post-conducted-at" className="label">
                {isEditingConcludedDate
                  ? 'Session Date & Time (Concluded) *'
                  : 'Session Date & Time'}
              </label>
              <input
                id="post-conducted-at"
                type="datetime-local"
                required={isEditingConcludedDate}
                readOnly={!isEditingConcludedDate}
                disabled={!isEditingConcludedDate}
                value={displayedSessionDate}
                onChange={(e) => setConductedAt(e.target.value)}
                className={`input font-mono ${!isEditingConcludedDate ? 'opacity-80 cursor-not-allowed' : ''}`}
              />
              <p className="text-[10px] text-black/55 dark:text-white/55 mt-1">
                {isEditingConcludedDate
                  ? 'Adjust if the meeting concluded on a different date or time than scheduled.'
                  : canConfirmAttendance
                    ? 'Showing scheduled date & time; check attendance confirmation below to adjust concluded date.'
                    : 'Recorded date & time for this session.'}
              </p>
            </div>

            {canConfirmAttendance && (
              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmAttendance}
                    onChange={(e) => setConfirmAttendance(e.target.checked)}
                    className="accent-emerald-600"
                  />
                  <span>Confirm mentor attendance for this session</span>
                </label>
              </div>
            )}

            <div>
              <label htmlFor="post-qualitative-feedback" className="label">
                Qualitative Feedback *
              </label>
              <textarea
                id="post-qualitative-feedback"
                rows={3}
                required
                value={qualitativeFeedback}
                onChange={(e) => setQualitativeFeedback(e.target.value)}
                placeholder="Share qualitative feedback, takeaways, and strengths observed..."
                className="input resize-none"
              />
            </div>

            <div className="p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="label mb-0">Allotted Tasks (Optional)</span>
                  <p className="text-[10px] text-black/55 dark:text-white/55">
                    Add point-wise follow-up tasks for your mentee, or leave empty.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddTaskPoint}
                  className="btn-secondary py-1 px-2.5 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus size={12} /> Add Task
                </button>
              </div>

              <ol className="space-y-2">
                {allottedTasks.map((taskVal, index) => (
                  <li key={index} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <input
                      type="text"
                      aria-label={`Allotted task ${index + 1}`}
                      value={taskVal}
                      onChange={(e) => handleTaskChange(index, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (taskVal.trim()) handleAddTaskPoint();
                        }
                      }}
                      placeholder={`Task point ${index + 1} (optional)`}
                      className="input flex-1"
                    />
                    {(allottedTasks.length > 1 || taskVal.length > 0) && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTaskPoint(index)}
                        aria-label={`Remove task ${index + 1}`}
                        className="p-1.5 rounded-lg text-black/50 dark:text-white/50 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-700 dark:text-yellow-300">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className="btn-secondary py-2 px-4 cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary py-2 px-4 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={13} />
                )}
                <span>{saving ? 'Saving…' : 'Save Post-Session Log'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </dialog>
  );
}

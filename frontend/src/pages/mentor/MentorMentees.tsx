import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MessageSquare, ShieldCheck, Plus, FileText, X, Sparkles, UserRound } from 'lucide-react';
import { mentorsApi, type MentorMenteeItem } from '@/api/mentors';
import {
  mentorshipsApi,
  type SessionPlan,
  type SessionPlanItem,
  type SkillRadarAxis,
  type SuggestedSlot,
} from '@/api/mentorships';
import SessionPlanList from '@/components/common/SessionPlanList';
import SkillRadarChart from '@/components/common/SkillRadarChart';
import StudentProfileModal from '@/components/common/StudentProfileModal';
import type { StudentDetails } from '@/api/students';

/** UTC ISO time -> value for a datetime-local input, in the browser's timezone. */
function toLocalInputValue(isoTime: string) {
  const d = new Date(isoTime);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function slotLabel(isoTime: string) {
  return new Date(isoTime).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function errorMessage(error: unknown, fallback: string) {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
}

export default function MentorMentees() {
  const [mentees, setMentees] = useState<MentorMenteeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Schedule Session Modal
  const [sessionRelId, setSessionRelId] = useState<string | null>(null);
  const [topic, setTopic] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [savingSession, setSavingSession] = useState(false);

  const [scheduleSuggestions, setScheduleSuggestions] = useState<SessionPlanItem[]>([]);
  const [slotSuggestions, setSlotSuggestions] = useState<SuggestedSlot[]>([]);

  // Session Plan Modal (AI plan + radar chart)
  const [planRelId, setPlanRelId] = useState<string | null>(null);
  const [planName, setPlanName] = useState('');
  const [plan, setPlan] = useState<SessionPlan | null>(null);
  const [planAxes, setPlanAxes] = useState<SkillRadarAxis[]>([]);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState('');
  const [profileStudent, setProfileStudent] = useState<StudentDetails | null>(null);

  // Progress Update Modal
  const [progressRelId, setProgressRelId] = useState<string | null>(null);
  const [progressSummary, setProgressSummary] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [savingProgress, setSavingProgress] = useState(false);

  async function loadMentees() {
    setLoading(true);
    try {
      const list = await mentorsApi.getMeMentees();
      setMentees(list);
    } catch (err) {
      setError(errorMessage(err, 'Unable to load mentees.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMentees();
  }, []);

  /**
   * Open the schedule form pre-filled with the plan's next suggestion and the
   * next free time from the mentor's availability. The mentor can change both.
   */
  function openSchedule(relId: string, suggestion?: SessionPlanItem | null) {
    setSessionRelId(relId);
    setTopic(suggestion?.title || '');
    setScheduledAt('');
    if (suggestion?.suggested_duration_minutes) setDurationMinutes(suggestion.suggested_duration_minutes);
    setScheduleSuggestions([]);
    setSlotSuggestions([]);
    mentorshipsApi
      .getSessionPlan(relId)
      .then((p) => {
        const suggested = p.items.filter((i) => i.status === 'suggested');
        setScheduleSuggestions(suggested.slice(0, 4));
        const next = suggestion || suggested[0];
        if (next) {
          setTopic((current) => current || next.title);
          if (!suggestion && next.suggested_duration_minutes) setDurationMinutes(next.suggested_duration_minutes);
        }
        const slots = p.suggested_slots || [];
        setSlotSuggestions(slots);
        if (slots[0]) setScheduledAt((current) => current || toLocalInputValue(slots[0].start));
      })
      .catch(() => {
        setScheduleSuggestions([]);
        setSlotSuggestions([]);
      });
  }

  /** Save the mentor's edit on the server so it survives reloads and the student sees it. */
  async function handleUpdatePlanItem(item: SessionPlanItem, patch: Partial<SessionPlanItem>) {
    if (!planRelId || !item.key) return;
    const updated = await mentorshipsApi.updateSessionPlanItem(planRelId, item.key, {
      title: patch.title,
      objective: patch.objective,
      duration_minutes: patch.suggested_duration_minutes,
    });
    setPlan(updated);
  }

  async function handleRemovePlanItem(item: SessionPlanItem) {
    if (!planRelId || !item.key) return;
    try {
      setPlan(await mentorshipsApi.updateSessionPlanItem(planRelId, item.key, { dismissed: true }));
    } catch (err) {
      setPlanError(errorMessage(err, 'Unable to remove this suggestion.'));
    }
  }

  async function handleRestorePlanItem(key: string) {
    if (!planRelId) return;
    try {
      setPlan(await mentorshipsApi.updateSessionPlanItem(planRelId, key, { dismissed: false }));
    } catch (err) {
      setPlanError(errorMessage(err, 'Unable to restore this suggestion.'));
    }
  }

  async function handleCancelPlanSession(item: SessionPlanItem) {
    if (!planRelId || !item.session_id) return;
    const when = item.scheduled_at ? ` on ${new Date(item.scheduled_at).toLocaleString()}` : '';
    if (!window.confirm(`Cancel "${item.title}"${when}? Your mentee will see it as cancelled.`)) return;
    try {
      await mentorshipsApi.cancelSession(item.session_id);
      setPlan(await mentorshipsApi.getSessionPlan(planRelId));
      setSuccessMsg('Session cancelled.');
      await loadMentees();
    } catch (err) {
      setPlanError(errorMessage(err, 'Unable to cancel this session.'));
    }
  }

  async function handleResetPlanItem(item: SessionPlanItem) {
    if (!planRelId || !item.key) return;
    try {
      setPlan(await mentorshipsApi.resetSessionPlanItem(planRelId, item.key));
    } catch (err) {
      setPlanError(errorMessage(err, 'Unable to restore the AI suggestion.'));
    }
  }

  function handleSchedulePlanItem(item: SessionPlanItem) {
    const relId = planRelId;
    if (!relId) return;
    setPlanRelId(null);
    openSchedule(relId, item);
  }

  async function openPlan(relId: string, name: string) {
    setPlanRelId(relId);
    setPlanName(name);
    setPlan(null);
    setPlanAxes([]);
    setPlanError('');
    setPlanLoading(true);
    try {
      const [p, bridge] = await Promise.all([
        mentorshipsApi.getSessionPlan(relId),
        mentorshipsApi.getSkillBridge(relId).catch(() => null),
      ]);
      setPlan(p);
      setPlanAxes(bridge?.axes || []);
    } catch (err) {
      setPlanError(errorMessage(err, 'Unable to load the session plan.'));
    } finally {
      setPlanLoading(false);
    }
  }

  async function handleScheduleSession(e: React.FormEvent) {
    e.preventDefault();
    if (!sessionRelId) return;
    const relId = sessionRelId;
    setSavingSession(true);
    setError('');
    setSuccessMsg('');
    try {
      const isoDate = scheduledAt ? new Date(scheduledAt).toISOString() : new Date(Date.now() + 86400000).toISOString();
      await mentorshipsApi.createSession(relId, {
        topic: topic.trim(),
        scheduled_at: isoDate,
        duration_minutes: durationMinutes,
      });
      setSessionRelId(null);
      setTopic('');
      setScheduledAt('');
      setSuccessMsg('Session scheduled successfully.');
      await loadMentees();
    } catch (err) {
      setError(errorMessage(err, 'Failed to schedule session.'));
    } finally {
      setSavingSession(false);
    }
  }

  async function handleSubmitProgress(e: React.FormEvent) {
    e.preventDefault();
    if (!progressRelId) return;
    setSavingProgress(true);
    setError('');
    setSuccessMsg('');
    try {
      await mentorshipsApi.submitProgressUpdate(progressRelId, {
        goal_title: progressSummary.trim().slice(0, 255),
        milestone: nextSteps.trim() ? nextSteps.trim().slice(0, 255) : undefined,
        notes: progressSummary.trim(),
      });
      setProgressRelId(null);
      setProgressSummary('');
      setNextSteps('');
      setSuccessMsg('Progress update recorded.');
    } catch (err) {
      setError(errorMessage(err, 'Failed to submit progress update.'));
    } finally {
      setSavingProgress(false);
    }
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Assigned Mentees</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Schedule sessions, record qualitative progress, and message active mentees
          </p>
        </div>
        <span className="badge-emerald text-xs px-3 py-1.5 font-semibold">
          <ShieldCheck size={13} className="inline mr-1" />
          {mentees.length} Active {mentees.length === 1 ? 'Mentee' : 'Mentees'}
        </span>
      </div>

      {error && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>}
      {successMsg && <div className="card p-4 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">{successMsg}</div>}

      {loading ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          Loading assigned mentees...
        </div>
      ) : mentees.length === 0 ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          No active mentees assigned yet. Accept an incoming request to get started.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {mentees.map((item) => {
            const student = item.student;
            const rel = item.relationship;
            const summary = item.session_summary || { total: 0, completed: 0 };
            return (
              <div key={rel.id} className="card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-base">{student?.display_name || 'Student'}</h2>
                    <p className="text-xs text-black/50 dark:text-white/50 font-mono">{student?.email}</p>
                    {student?.program && (
                      <p className="text-xs text-black/60 dark:text-white/60 mt-1">
                        {student.program} {student.academic_level ? `· ${student.academic_level}` : ''}
                      </p>
                    )}
                  </div>
                  <span className="badge-emerald text-[10px] font-bold">{rel.status}</span>
                </div>

                {(student?.skills || []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {(student?.skills || []).map((skill) => (
                      <span key={skill} className="badge-yellow px-2.5 py-0.5 text-[10px] font-semibold">
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <div className="text-xs text-black/60 dark:text-white/60 flex items-center gap-1.5">
                  <Calendar size={13} /> {summary.completed}/{summary.total} sessions completed
                  {student && (
                    <button
                      type="button"
                      onClick={() => setProfileStudent(student)}
                      className="ml-auto flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      <UserRound size={12} /> Profile
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openPlan(rel.id, student?.display_name || 'Student')}
                    className={`${student ? 'ml-2' : 'ml-auto'} flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400 hover:underline`}
                  >
                    <Sparkles size={12} /> Session Plan
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/10 dark:border-white/10 text-xs">
                  <button
                    type="button"
                    onClick={() => openSchedule(rel.id)}
                    className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                  >
                    <Plus size={13} /> Schedule Session
                  </button>
                  <button
                    type="button"
                    onClick={() => setProgressRelId(rel.id)}
                    className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
                  >
                    <FileText size={13} /> Progress Update
                  </button>
                  <Link
                    to="/dashboard/mentor/messages"
                    className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 ml-auto"
                  >
                    <MessageSquare size={13} /> Message
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {sessionRelId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
            <button type="button" onClick={() => setSessionRelId(null)} className="absolute right-4 top-4 text-black/50 dark:text-white/50">
              <X size={18} />
            </button>
            <h2 className="text-lg font-bold">Schedule Mentorship Session</h2>
            <form onSubmit={handleScheduleSession} className="space-y-3 text-xs">
              <input required value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Session topic *" className="input" />
              {scheduleSuggestions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-black/50 dark:text-white/50 flex items-center gap-1">
                    <Sparkles size={11} className="text-emerald-500" /> Suggested from the session plan. Pick one or type your own topic.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {scheduleSuggestions.map((s) => (
                      <button
                        key={`${s.order}-${s.title}`}
                        type="button"
                        onClick={() => {
                          setTopic(s.title);
                          if (s.suggested_duration_minutes) setDurationMinutes(s.suggested_duration_minutes);
                        }}
                        className={`badge-yellow px-2 py-0.5 text-[10px] cursor-pointer ${topic === s.title ? 'ring-1 ring-emerald-500' : ''}`}
                      >
                        {s.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="space-y-1">
                <label htmlFor="session-datetime" className="block text-[11px] font-semibold text-black/70 dark:text-white/70">
                  Date and time
                </label>
                <input
                  id="session-datetime"
                  required
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="input"
                />
                {slotSuggestions.length > 0 && (
                  <div className="space-y-1 pt-0.5">
                    <p className="text-[11px] text-black/50 dark:text-white/50 flex items-center gap-1">
                      <Sparkles size={11} className="text-emerald-500" /> Free times from your availability. Pick one or choose your own.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {slotSuggestions.map((slot) => {
                        const value = toLocalInputValue(slot.start);
                        return (
                          <button
                            key={slot.start}
                            type="button"
                            onClick={() => setScheduledAt(value)}
                            title={`Availability: ${slot.availability_slot}`}
                            className={`badge-yellow px-2 py-0.5 text-[10px] cursor-pointer ${scheduledAt === value ? 'ring-1 ring-emerald-500' : ''}`}
                          >
                            {slotLabel(slot.start)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <label htmlFor="session-duration" className="block text-[11px] font-semibold text-black/70 dark:text-white/70">
                  Session duration (minutes)
                </label>
                <input
                  id="session-duration"
                  type="number"
                  min={15}
                  max={180}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  placeholder="e.g. 45"
                  className="input"
                />
                <p className="text-[10px] text-black/50 dark:text-white/50">
                  How long the session will run. Enter a value between 15 and 180 minutes (default 45).
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setSessionRelId(null)} className="btn-secondary py-2 px-4">Cancel</button>
                <button type="submit" disabled={savingSession} className="btn-primary py-2 px-4 disabled:opacity-50">
                  {savingSession ? 'Scheduling...' : 'Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {planRelId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-2xl p-6 relative space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <button type="button" onClick={() => setPlanRelId(null)} className="absolute right-4 top-4 text-black/50 dark:text-white/50">
              <X size={18} />
            </button>
            <div>
              <h2 className="text-lg font-bold">Session Plan · {planName}</h2>
              <p className="text-[11px] text-black/50 dark:text-white/50">
                Suggested from the mentee's goals, skills and progress. You decide what is actually scheduled.
              </p>
            </div>
            {planLoading ? (
              <p className="text-xs text-black/50 dark:text-white/50">Loading plan...</p>
            ) : planError ? (
              <p className="text-xs text-red-600 dark:text-red-400">{planError}</p>
            ) : plan ? (
              <div className="grid sm:grid-cols-[220px_1fr] gap-5 items-start">
                <div className="space-y-1">
                  <h3 className="font-bold text-xs">Strengths and gaps</h3>
                  {planAxes.length >= 3 ? (
                    <SkillRadarChart axes={planAxes} size={210} />
                  ) : (
                    <p className="text-[11px] text-black/50 dark:text-white/50">Not enough skill data yet.</p>
                  )}
                </div>
                <div className="space-y-3">
                  <SessionPlanList
                    plan={plan}
                    editable
                    onUpdateItem={handleUpdatePlanItem}
                    onResetItem={handleResetPlanItem}
                    onRemoveItem={handleRemovePlanItem}
                    onRestoreItem={handleRestorePlanItem}
                    onCancelSession={handleCancelPlanSession}
                    onScheduleItem={handleSchedulePlanItem}
                  />
                  {plan.next_suggested && (
                    <button
                      type="button"
                      onClick={() => {
                        const relId = planRelId;
                        setPlanRelId(null);
                        openSchedule(relId, plan.next_suggested);
                      }}
                      className="btn-primary text-xs py-2 px-3 flex items-center gap-1"
                    >
                      <Plus size={13} /> Schedule next suggestion
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {profileStudent && (
        <StudentProfileModal student={profileStudent} onClose={() => setProfileStudent(null)} />
      )}

      {progressRelId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-6 relative space-y-4 shadow-2xl">
            <button type="button" onClick={() => setProgressRelId(null)} className="absolute right-4 top-4 text-black/50 dark:text-white/50">
              <X size={18} />
            </button>
            <h2 className="text-lg font-bold">Submit Qualitative Progress Update</h2>
            <form onSubmit={handleSubmitProgress} className="space-y-3 text-xs">
              <textarea
                required
                rows={3}
                value={progressSummary}
                onChange={(e) => setProgressSummary(e.target.value)}
                placeholder="Qualitative progress summary (no numerical ratings) *"
                className="input resize-none"
              />
              <input
                value={nextSteps}
                onChange={(e) => setNextSteps(e.target.value)}
                placeholder="Recommended next steps (optional)"
                className="input"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setProgressRelId(null)} className="btn-secondary py-2 px-4">Cancel</button>
                <button type="submit" disabled={savingProgress} className="btn-primary py-2 px-4 disabled:opacity-50">
                  {savingProgress ? 'Saving...' : 'Submit Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

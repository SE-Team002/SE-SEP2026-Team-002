import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Calendar, CalendarClock, ClipboardCheck, FileText, Loader2, MessageSquare, ShieldCheck, Plus, X, Sparkles, UserRound, XCircle } from 'lucide-react';
import { aiApi, type SessionPlanSuggestion } from '@/api/ai';
import { mentorsApi, type MentorMenteeItem } from '@/api/mentors';
import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type ProgressEntry,
  type SessionPlan,
  type SessionPlanItem,
  type SkillBridgeResponse,
  type SuggestedSlot,
} from '@/api/mentorships';
import MentorshipReportModal from '@/components/common/MentorshipReportModal';
import SessionPlanList from '@/components/common/SessionPlanList';
import StudentProfileModal from '@/components/common/StudentProfileModal';
import MentorshipCalendarCard, {
  type CalendarMeetingItem,
} from '@/components/dashboard/MentorshipCalendarCard';
import SkillBridgeCard from '@/components/dashboard/SkillBridgeCard';
import MeetingLinkField from '@/components/mentor/MeetingLinkField';
import MenteeHistoryCard from '@/components/mentor/MenteeHistoryCard';
import SyncHistorySection from '@/components/common/SyncHistorySection';
import {
  MentorCancelSessionModal,
  MentorPostSessionModal,
  MentorRescheduleModal,
} from '@/components/mentor/MentorSessionModals';
import { formatDateTime } from '@/utils/format';
import { MAX_MENTOR_CAPACITY, parseMentorAvailability } from '@/utils/mentorAvailability';
import {
  applyTranscriptToSessionPlan,
  extractLatestTranscript,
  isNewlyAllottedMentee,
} from '@/utils/menteeTranscript';
import {
  getSessionCompletionSummary,
  isFinalMentorshipReportEntry,
} from '@/utils/mentorshipReport';
import {
  canMentorOpenPostSessionFeedback,
  getConcludedTiming,
  getLatestPastSessionId,
  getSessionDisplayStatus,
  getSessionEffectiveDateIso,
  isConcludedSession,
  isConfirmedScheduledSession,
  isUpcomingPlannedSession,
  needsMentorPostSessionFeedback,
} from '@/utils/sessionStatus';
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
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mentees, setMentees] = useState<MentorMenteeItem[]>([]);
  const [selectedMenteeRelId, setSelectedMenteeRelId] = useState<string>('');
  const [sessionsByRel, setSessionsByRel] = useState<Record<string, MentorshipSessionItem[]>>({});
  const [progressByRel, setProgressByRel] = useState<Record<string, ProgressEntry[]>>({});
  const [radarRefreshKey, setRadarRefreshKey] = useState(0);
  const [reportTargetRelId, setReportTargetRelId] = useState<string | null>(null);
  const [reportBridge, setReportBridge] = useState<SkillBridgeResponse | null>(null);
  const [mentorWeeklySlots, setMentorWeeklySlots] = useState<string[]>([]);
  const [mentorMaxMentees, setMentorMaxMentees] = useState(MAX_MENTOR_CAPACITY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [rescheduleTarget, setRescheduleTarget] = useState<MentorshipSessionItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<MentorshipSessionItem | null>(null);
  const [postSessionTarget, setPostSessionTarget] = useState<{
    session: MentorshipSessionItem;
    studentName?: string;
  } | null>(null);

  // Schedule Session Modal
  const [sessionRelId, setSessionRelId] = useState<string | null>(null);
  const [topic, setTopic] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [recommendedDuration, setRecommendedDuration] = useState<number | null>(null);
  const [savingSession, setSavingSession] = useState(false);

  const [scheduleSuggestions, setScheduleSuggestions] = useState<SessionPlanItem[]>([]);
  const [slotSuggestions, setSlotSuggestions] = useState<SuggestedSlot[]>([]);

  // Session Plan Modal
  const [planRelId, setPlanRelId] = useState<string | null>(null);
  const [planName, setPlanName] = useState('');
  const [plan, setPlan] = useState<SessionPlan | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState('');
  const [aiPlan, setAiPlan] = useState<SessionPlanSuggestion | null>(null);
  const [aiPlanLoading, setAiPlanLoading] = useState(false);
  const [aiPlanError, setAiPlanError] = useState('');
  const [profileStudent, setProfileStudent] = useState<StudentDetails | null>(null);

  // End Mentorship Modal
  const [endTarget, setEndTarget] = useState<{ id: string; studentName: string } | null>(null);
  const [endReason, setEndReason] = useState('');
  const [endBusy, setEndBusy] = useState(false);
  const [endError, setEndError] = useState('');

  async function loadMentees() {
    setLoading(true);
    try {
      const [list, meProfile] = await Promise.all([
        mentorsApi.getMeMentees(),
        mentorsApi.getMeProfile().catch(() => null),
      ]);
      const cappedList = list.slice(0, MAX_MENTOR_CAPACITY);
      setMentees(cappedList);
      setSelectedMenteeRelId((prev) =>
        prev && cappedList.some((m) => m.relationship.id === prev)
          ? prev
          : cappedList[0]?.relationship.id || '',
      );
      setMentorMaxMentees(
        Math.min(
          MAX_MENTOR_CAPACITY,
          Math.max(1, meProfile?.max_mentees || MAX_MENTOR_CAPACITY),
        ),
      );
      const { slots } = parseMentorAvailability(
        meProfile?.availability,
        meProfile?.available_slots,
      );
      setMentorWeeklySlots(slots);
      const entries = await Promise.all(
        cappedList.map(async (item) => {
          const [sess, prog, reports] = await Promise.all([
            mentorshipsApi.getSessions(item.relationship.id).catch(() => []),
            mentorshipsApi.getProgress(item.relationship.id).catch(() => []),
            mentorshipsApi.getProgressReports(item.relationship.id).catch(() => []),
          ]);
          const combinedProg = [...prog];
          for (const rep of reports) {
            if (!combinedProg.some((p) => p.id === rep.id)) {
              combinedProg.push(rep);
            }
          }
          return { relId: item.relationship.id, sess, prog: combinedProg };
        }),
      );
      setSessionsByRel(Object.fromEntries(entries.map((e) => [e.relId, e.sess])));
      setProgressByRel(Object.fromEntries(entries.map((e) => [e.relId, e.prog])));
      setRadarRefreshKey((k) => k + 1);
    } catch (err) {
      setError(errorMessage(err, 'Unable to load mentees.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMentees();
  }, []);

  useEffect(() => {
    if (!loading && location.hash === '#schedule-calendar') {
      const el = document.getElementById('schedule-calendar');
      if (typeof el?.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }, [loading, location.hash]);

  const allCalendarSessions: CalendarMeetingItem[] = mentees.flatMap((item) =>
    (sessionsByRel[item.relationship.id] || []).map((sess) => ({
      ...sess,
      participantName: item.student?.display_name || 'Mentee',
    })),
  );

  function transcriptForRel(relId: string, progOverride?: ProgressEntry[]) {
    return extractLatestTranscript(progOverride ?? progressByRel[relId] ?? [], relId);
  }

  /**
   * Open the schedule form pre-filled with the plan's next suggestion and the
   * next free time from the mentor's availability. The mentor can change both.
   */
  function openSchedule(relId: string, suggestion?: SessionPlanItem | null, requestedDateTime?: string) {
    // A time picked from the calendar can already be over (e.g. today at 18:00
    // in the evening); then use the next free slot from the plan instead.
    const requested = requestedDateTime ? new Date(requestedDateTime) : null;
    const presetDateTime =
      requested && !Number.isNaN(requested.getTime()) && requested.getTime() > Date.now()
        ? requestedDateTime
        : undefined;
    setSessionRelId(relId);
    setTopic(suggestion?.title || '');
    setScheduledAt(presetDateTime || '');
    setRecommendedDuration(suggestion?.suggested_duration_minutes ?? null);
    setDurationMinutes(suggestion?.suggested_duration_minutes || 45);
    setScheduleSuggestions([]);
    setSlotSuggestions([]);
    mentorshipsApi
      .getSessionPlan(relId)
      .then((rawPlan) => {
        const p = applyTranscriptToSessionPlan(rawPlan, transcriptForRel(relId));
        const suggested = p.items.filter((i) => i.status === 'suggested');
        setScheduleSuggestions(suggested.slice(0, 4));
        const next = suggestion || suggested[0];
        if (next) {
          setTopic((current) => current || next.title);
          if (next.suggested_duration_minutes) {
            setRecommendedDuration(next.suggested_duration_minutes);
            if (!suggestion) setDurationMinutes(next.suggested_duration_minutes);
          }
        }
        const slots = p.suggested_slots || [];
        setSlotSuggestions(slots);
        const nextFree = slots.find((slot) => new Date(slot.start).getTime() > Date.now());
        if (!presetDateTime && nextFree) {
          setScheduledAt((current) => current || toLocalInputValue(nextFree.start));
        }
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
    setPlan(applyTranscriptToSessionPlan(updated, transcriptForRel(planRelId)));
  }

  async function handleRemovePlanItem(item: SessionPlanItem) {
    if (!planRelId || !item.key) return;
    try {
      const updated = await mentorshipsApi.updateSessionPlanItem(planRelId, item.key, {
        dismissed: true,
      });
      setPlan(applyTranscriptToSessionPlan(updated, transcriptForRel(planRelId)));
    } catch (err) {
      setPlanError(errorMessage(err, 'Unable to remove this suggestion.'));
    }
  }

  async function handleRestorePlanItem(key: string) {
    if (!planRelId) return;
    try {
      const updated = await mentorshipsApi.updateSessionPlanItem(planRelId, key, {
        dismissed: false,
      });
      setPlan(applyTranscriptToSessionPlan(updated, transcriptForRel(planRelId)));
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
      const reloaded = await mentorshipsApi.getSessionPlan(planRelId);
      setPlan(applyTranscriptToSessionPlan(reloaded, transcriptForRel(planRelId)));
      setSuccessMsg('Session cancelled.');
      await loadMentees();
    } catch (err) {
      setPlanError(errorMessage(err, 'Unable to cancel this session.'));
    }
  }

  async function handleResetPlanItem(item: SessionPlanItem) {
    if (!planRelId || !item.key) return;
    try {
      const reset = await mentorshipsApi.resetSessionPlanItem(planRelId, item.key);
      setPlan(applyTranscriptToSessionPlan(reset, transcriptForRel(planRelId)));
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
    setPlanError('');
    setAiPlan(null);
    setAiPlanError('');
    setPlanLoading(true);
    try {
      const p = await mentorshipsApi.getSessionPlan(relId);
      setPlan(applyTranscriptToSessionPlan(p, transcriptForRel(relId)));
    } catch (err) {
      setPlanError(errorMessage(err, 'Unable to load the session plan.'));
    } finally {
      setPlanLoading(false);
    }
  }

  async function handleGeneratePlanAi() {
    if (!planRelId) return;
    setAiPlanLoading(true);
    setAiPlanError('');
    try {
      const suggestion = await aiApi.suggestSessionPlan(planRelId, {
        focus_skill: plan?.next_suggested?.focus_skill || undefined,
      });
      setAiPlan(suggestion);
    } catch (err) {
      setAiPlanError(errorMessage(err, 'AI planning is unavailable right now.'));
    } finally {
      setAiPlanLoading(false);
    }
  }

  function useAiPlan() {
    if (!aiPlan || !planRelId) return;
    const relId = planRelId;
    const item: SessionPlanItem = {
      order: 0,
      title: aiPlan.title,
      objective: aiPlan.agenda.length ? aiPlan.agenda.join('\n') : aiPlan.objective,
      focus_skill: aiPlan.focus_skill || null,
      status: 'suggested',
      suggested_duration_minutes: 45,
    };
    setPlanRelId(null);
    openSchedule(relId, item);
  }

  useEffect(() => {
    const targetPlanId = searchParams.get('plan');
    if (loading || !targetPlanId || mentees.length === 0) return;
    const match = mentees.find((m) => m.relationship.id === targetPlanId);
    if (!match) return;
    setSelectedMenteeRelId(match.relationship.id);
    openPlan(match.relationship.id, match.student?.display_name || 'Student');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('plan');
    setSearchParams(nextParams, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, mentees, searchParams]);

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

  async function openReportModal(relId: string) {
    const bridge = await mentorshipsApi.getSkillBridge(relId).catch(() => null);
    setReportBridge(bridge);
    setReportTargetRelId(relId);
  }

  const selectedMenteeItem =
    mentees.find((m) => m.relationship.id === selectedMenteeRelId) || mentees[0] || null;
  const reportMenteeItem =
    reportTargetRelId ? mentees.find((m) => m.relationship.id === reportTargetRelId) || null : null;
  const editableFeedbackSessionIds = mentees
    .map((m) => getLatestPastSessionId(sessionsByRel[m.relationship.id] || []))
    .filter((id): id is string => Boolean(id));

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5 sm:space-y-6 text-black dark:text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Assigned Mentees</h1>
          <p className="text-xs text-black/50 dark:text-white/50 mt-0.5">
            Manage scheduled and concluded sessions from the calendar above, then select a mentee below.
          </p>
        </div>
        <span className="text-xs font-mono text-black/60 dark:text-white/60 shrink-0 inline-flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
          <span>{mentees.length} / {mentorMaxMentees} Active (Max {MAX_MENTOR_CAPACITY})</span>
        </span>
      </div>

      {error && <div className="card p-4 text-xs text-red-600 dark:text-red-400">{error}</div>}
      {successMsg && <div className="card p-4 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">{successMsg}</div>}

      {loading ? (
        <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
          Loading assigned mentees...
        </div>
      ) : (
        <>
          {/* ══ Top Detailed Session Calendar ══ */}
          <MentorshipCalendarCard
            id="schedule-calendar"
            role="mentor"
            sessions={allCalendarSessions}
            weeklySlots={mentorWeeklySlots}
            onScheduleSlot={
              mentees.length > 0
                ? (presetLocal) => {
                    const targetRel =
                      selectedMenteeItem?.relationship.id || mentees[0]?.relationship.id;
                    if (targetRel) openSchedule(targetRel, null, presetLocal);
                  }
                : undefined
            }
            onRescheduleSession={(sess) => setRescheduleTarget(sess)}
            onCancelSession={(sess) => setCancelTarget(sess)}
            editableFeedbackSessionIds={editableFeedbackSessionIds}
            onLogSession={(sess) =>
              setPostSessionTarget({
                session: sess,
                studentName: sess.participantName || undefined,
              })
            }
          />

          {/* ══ Bottom Mentees Menu + Focused Mentee Details ══ */}
          {mentees.length === 0 ? (
            <div className="card p-8 text-center text-xs text-black/50 dark:text-white/50">
              No active mentees assigned yet. Accept an incoming request to get started.
            </div>
          ) : selectedMenteeItem ? (
            <div className="grid lg:grid-cols-12 gap-5 items-start">
              {/* Left: Clean Mentees Menu */}
              <nav
                aria-label="Mentees Menu"
                className="lg:col-span-4 min-w-0 card p-4 space-y-2 lg:sticky lg:top-6"
              >
                <div className="flex items-center justify-between pb-2 border-b border-black/10 dark:border-white/10">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-black/60 dark:text-white/60">
                    Mentees Menu
                  </h2>
                  <span className="text-[11px] font-mono text-black/50 dark:text-white/50">
                    {mentees.length} / {mentorMaxMentees}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                  {mentees.map((item) => {
                    const relId = item.relationship.id;
                    const student = item.student;
                    const isSelected = relId === selectedMenteeItem.relationship.id;
                    const relSessions = (sessionsByRel[relId] || []).filter(
                      (s) => s.status !== 'cancelled',
                    );
                    const scheduledCount = relSessions.filter((s) => s.status === 'scheduled').length;
                    const concludedCount = relSessions.filter((s) => isConcludedSession(s)).length;
                    const pendingFbCount = relSessions.filter((s) =>
                      needsMentorPostSessionFeedback(s),
                    ).length;

                    return (
                      <button
                        key={relId}
                        type="button"
                        onClick={() => setSelectedMenteeRelId(relId)}
                        className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                            : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/10 text-black dark:text-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold break-words">
                              {student?.display_name || 'Student'}
                            </p>
                            {pendingFbCount > 0 && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                  isSelected
                                    ? 'bg-red-500 text-white'
                                    : 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35'
                                }`}
                              >
                                {pendingFbCount} Due
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-[10px] break-words mt-0.5 ${
                              isSelected
                                ? 'text-white/80'
                                : 'text-black/55 dark:text-white/55'
                            }`}
                          >
                            {scheduledCount} scheduled · {concludedCount} concluded
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-black/5 dark:bg-white/10 text-black/70 dark:text-white/70'
                          }`}
                        >
                          {(item.session_summary?.completed ?? concludedCount)}/{Math.max(relSessions.length, item.session_summary?.total ?? 0)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </nav>

              {/* Right: Mentee Profile Card + Stacked Skill Radar + Complete History */}
              {(() => {
                const item = selectedMenteeItem;
                const student = item.student;
                const rel = item.relationship;
                const relProgress = progressByRel[rel.id] || [];
                const rawRelSessions = sessionsByRel[rel.id] || [];
                const relSessions = rawRelSessions.filter(
                  (s) => s.status !== 'cancelled',
                );
                const completion = getSessionCompletionSummary(rawRelSessions, item.session_summary);
                const existingFinalReport =
                  relProgress.find(isFinalMentorshipReportEntry) || null;
                const latestPastSessionId = getLatestPastSessionId(rawRelSessions);
                const pendingFeedbackSessions = relSessions
                  .filter((s) => needsMentorPostSessionFeedback(s))
                  .sort(
                    (a, b) =>
                      new Date(getSessionEffectiveDateIso(b) || 0).getTime() -
                      new Date(getSessionEffectiveDateIso(a) || 0).getTime(),
                  );
                const scheduledSessions = relSessions
                  .filter((s) => s.status === 'scheduled' && !needsMentorPostSessionFeedback(s))
                  .sort(
                    (a, b) =>
                      new Date(a.scheduled_at || 0).getTime() -
                      new Date(b.scheduled_at || 0).getTime(),
                  );
                const concludedSessions = relSessions
                  .filter((s) => isConcludedSession(s) && !needsMentorPostSessionFeedback(s))
                  .sort(
                    (a, b) =>
                      new Date(getSessionEffectiveDateIso(b) || 0).getTime() -
                      new Date(getSessionEffectiveDateIso(a) || 0).getTime(),
                  );

                return (
                  <div className="lg:col-span-8 min-w-0 space-y-5">
                    <div className="card p-4 sm:p-5 space-y-4 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-black/10 dark:border-white/10 pb-3">
                      <div className="min-w-0">
                        <h2 className="font-bold text-lg break-words">{student?.display_name || 'Student'}</h2>
                        <p className="text-xs text-black/55 dark:text-white/55 mt-0.5 break-words">
                          {student?.program || 'BS Program'}
                          {student?.academic_level ? ` · ${student.academic_level}` : ''}
                          {student?.email ? ` · ${student.email}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 sm:shrink-0">
                        {student && (
                          <button
                            type="button"
                            onClick={() => setProfileStudent(student)}
                            className="btn-secondary py-2 px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <UserRound size={13} /> Profile
                          </button>
                        )}
                        <Link
                          to={`/dashboard/mentor/messages?mentee=${rel.id}`}
                          className="btn-secondary py-2 px-3 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <MessageSquare size={13} /> Message
                        </Link>
                        <button
                          type="button"
                          onClick={() => openPlan(rel.id, student?.display_name || 'Student')}
                          className="btn-primary py-2 sm:py-2.5 px-4 sm:px-5 text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer shadow-md"
                        >
                          <Sparkles size={15} /> Session Plan
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEndTarget({
                              id: rel.id,
                              studentName: student?.display_name || 'this mentee',
                            });
                            setEndReason('');
                            setEndError('');
                          }}
                          className="py-2 px-3 rounded-xl border border-red-500/35 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
                        >
                          <XCircle size={13} /> End Mentorship
                        </button>
                      </div>
                    </div>

                    <MeetingLinkField
                      relationshipId={rel.id}
                      meetingLink={rel.meeting_link}
                      onSaved={(link) => {
                        setMentees((prev) =>
                          prev.map((m) =>
                            m.relationship.id === rel.id
                              ? { ...m, relationship: { ...m.relationship, meeting_link: link } }
                              : m,
                          ),
                        );
                        // Every session of this pair uses the same link.
                        setSessionsByRel((prev) => ({
                          ...prev,
                          [rel.id]: (prev[rel.id] || []).map((s) => ({ ...s, meeting_link: link })),
                        }));
                        setSuccessMsg(link ? 'Meeting link saved.' : 'Meeting link removed.');
                      }}
                    />

                    {(student?.skills || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {(student?.skills || []).slice(0, 6).map((skill) => (
                          <span key={skill} className="badge-black px-2.5 py-0.5 text-[10px] font-medium">
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Dedicated Pending Post-Session Log Card (kept separate from Scheduled & Confirmed) */}
                    {pendingFeedbackSessions.length > 0 && (
                      <section
                        aria-label="Pending Post-Session Log"
                        className="p-4 rounded-xl border border-red-500/45 bg-red-500/10 dark:bg-red-500/12 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-300 flex items-center gap-1.5">
                            <AlertTriangle size={12} className="shrink-0" />
                            <span>Pending Post-Session Log ({pendingFeedbackSessions.length})</span>
                          </h3>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-2.5">
                          {pendingFeedbackSessions.map((sess) => {
                            const badge = getSessionDisplayStatus(sess);
                            const isConcluded = isConcludedSession(sess);
                            const { concludedIso, scheduledIso, differsFromScheduled } =
                              getConcludedTiming(sess);
                            const effectiveIso = isConcluded
                              ? concludedIso || sess.scheduled_at
                              : sess.scheduled_at;
                            return (
                              <div
                                key={sess.id}
                                className="p-3 rounded-xl bg-white/60 dark:bg-black/25 border border-red-500/35 text-[11px] space-y-1.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span className="font-semibold break-words text-black dark:text-white">
                                    {sess.topic || 'Mentorship Sync'}
                                  </span>
                                  <span className={`${badge.badgeClass} text-[9px] shrink-0`}>
                                    {isConfirmedScheduledSession(sess) ? 'Confirmed' : badge.label}
                                  </span>
                                </div>
                                <p className="text-[10px] text-black/60 dark:text-white/60 font-mono">
                                  {isConcluded ? 'Concluded: ' : ''}
                                  {effectiveIso ? formatDateTime(effectiveIso) : 'Recorded'}
                                  {sess.duration_minutes ? ` · ${sess.duration_minutes}m` : ''}
                                </p>
                                {isConcluded && differsFromScheduled && scheduledIso && (
                                  <p className="text-[10px] text-black/45 dark:text-white/45 font-mono">
                                    Scheduled: {formatDateTime(scheduledIso)}
                                  </p>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPostSessionTarget({
                                      session: sess,
                                      studentName: student?.display_name,
                                    })
                                  }
                                  className="py-1 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition"
                                >
                                  <ClipboardCheck size={11} />
                                  Fill Feedback
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* Sessions Split Cleanly: Confirmed/Scheduled vs Concluded */}
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55 flex items-center gap-1.5">
                            <Calendar size={12} className="text-emerald-500" />
                            Scheduled &amp; Confirmed ({scheduledSessions.length})
                          </h3>
                        </div>

                        {scheduledSessions.length === 0 ? (
                          <p className="text-xs text-black/50 dark:text-white/50 p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10">
                            No scheduled sessions yet.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {scheduledSessions.map((sess) => {
                              const canModify = isUpcomingPlannedSession(sess);
                              const feedbackPending = needsMentorPostSessionFeedback(sess);
                              const canOpenFeedback = canMentorOpenPostSessionFeedback(sess, {
                                allowEditLatest: true,
                                latestPastSessionId,
                              });
                              const badge = getSessionDisplayStatus(sess);
                              return (
                                <div
                                  key={sess.id}
                                  className={`p-3 rounded-xl border text-[11px] space-y-2 ${
                                    feedbackPending
                                      ? 'bg-red-500/10 dark:bg-red-500/12 border-red-500/45'
                                      : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <span className="font-semibold break-words">
                                      {sess.topic || 'Mentorship Sync'}
                                    </span>
                                    <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                                      {feedbackPending && (
                                        <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35 text-[9px] font-bold">
                                          Feedback Pending
                                        </span>
                                      )}
                                      <span className={`${badge.badgeClass} text-[9px]`}>
                                        {isConfirmedScheduledSession(sess) ? 'Confirmed' : badge.label}
                                      </span>
                                    </div>
                                  </div>
                                  <p className="text-[10px] text-black/55 dark:text-white/55 font-mono">
                                    {sess.scheduled_at ? formatDateTime(sess.scheduled_at) : 'Unscheduled'}
                                    {sess.duration_minutes ? ` · ${sess.duration_minutes}m` : ''}
                                  </p>
                                  {(canOpenFeedback || canModify) && (
                                    <div className="flex flex-wrap gap-1.5">
                                      {canOpenFeedback && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPostSessionTarget({
                                              session: sess,
                                              studentName: student?.display_name,
                                            })
                                          }
                                          className={
                                            feedbackPending
                                              ? 'py-1 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition'
                                              : 'btn-secondary py-1 px-2 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer'
                                          }
                                        >
                                          <ClipboardCheck
                                            size={11}
                                            className={
                                              feedbackPending
                                                ? 'text-white'
                                                : 'text-emerald-600 dark:text-emerald-400'
                                            }
                                          />
                                          {feedbackPending ? 'Fill Feedback' : 'Edit Feedback'}
                                        </button>
                                      )}
                                      {canModify && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => setRescheduleTarget(sess)}
                                            className="btn-secondary py-1 px-2 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                          >
                                            <CalendarClock size={11} /> Reschedule
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setCancelTarget(sess)}
                                            className="py-1 px-2 rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/10 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                          >
                                            <XCircle size={11} /> Cancel
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-[11px] font-bold uppercase tracking-wider text-black/55 dark:text-white/55">
                          Concluded Sessions ({concludedSessions.length})
                        </h3>

                        {concludedSessions.length === 0 ? (
                          <p className="text-xs text-black/50 dark:text-white/50 p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/10 dark:border-white/10">
                            No concluded sessions yet.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {concludedSessions.map((sess) => {
                              const notesText = sess.notes || sess.discussion_summary;
                              const feedbackPending = needsMentorPostSessionFeedback(sess);
                              const canOpenFeedback = canMentorOpenPostSessionFeedback(sess, {
                                allowEditLatest: true,
                                latestPastSessionId,
                              });
                              const { concludedIso, scheduledIso, differsFromScheduled } =
                                getConcludedTiming(sess);
                              const effectiveIso = concludedIso || sess.scheduled_at;
                              return (
                                <div
                                  key={sess.id}
                                  className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${
                                    feedbackPending
                                      ? 'bg-red-500/10 dark:bg-red-500/12 border-red-500/45'
                                      : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10'
                                  }`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <span className="font-semibold break-words">
                                      {sess.topic || 'Mentorship Sync'}
                                    </span>
                                    <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                                      {feedbackPending && (
                                        <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35 text-[9px] font-bold">
                                          Feedback Pending
                                        </span>
                                      )}
                                      <span className="badge-emerald text-[9px]">
                                        Concluded
                                      </span>
                                    </div>
                                  </div>
                                  <p className="text-[10px] text-black/55 dark:text-white/55 font-mono">
                                    Concluded: {effectiveIso ? formatDateTime(effectiveIso) : 'Recorded'}
                                    {sess.duration_minutes ? ` · ${sess.duration_minutes}m` : ''}
                                  </p>
                                  {differsFromScheduled && scheduledIso && (
                                    <p className="text-[10px] text-black/45 dark:text-white/45 font-mono">
                                      Scheduled: {formatDateTime(scheduledIso)}
                                    </p>
                                  )}
                                  {notesText && (
                                    <p className="text-[10px] text-black/65 dark:text-white/65 break-words whitespace-pre-wrap">
                                      {notesText}
                                    </p>
                                  )}
                                  {canOpenFeedback && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPostSessionTarget({
                                          session: sess,
                                          studentName: student?.display_name,
                                        })
                                      }
                                      className={
                                        feedbackPending
                                          ? 'py-1 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition'
                                          : 'btn-secondary py-1 px-2 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer'
                                      }
                                    >
                                      <ClipboardCheck
                                        size={11}
                                        className={
                                          feedbackPending
                                            ? 'text-white'
                                            : 'text-emerald-600 dark:text-emerald-400'
                                        }
                                      />
                                      {feedbackPending ? 'Fill Feedback' : 'Edit Feedback'}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                    </div>

                    <SkillBridgeCard
                      perspective="mentor"
                      relationshipId={rel.id}
                      sessions={rawRelSessions}
                      progressEntries={relProgress}
                      isNewMentee={isNewlyAllottedMentee(rawRelSessions, item.session_summary)}
                      guidanceDomains={student?.preferred_domains || student?.career_interests || undefined}
                      totalSessionsCount={completion.totalCount}
                      completedSessionsCount={completion.concludedCount}
                      refreshKey={radarRefreshKey}
                      reportAlreadySent={Boolean(existingFinalReport)}
                      onSessionBooked={loadMentees}
                      onTranscriptSaved={loadMentees}
                      onAllotMilestone={async (ms) => {
                        await mentorshipsApi.submitProgressUpdate(rel.id, {
                          goal_title: ms.title.slice(0, 255),
                          milestone: ms.domain.slice(0, 255),
                          notes: `${ms.timeframe} · ${ms.rationale}`.slice(0, 500),
                          progress_percent: 0,
                          task_completed: false,
                        });
                        setSuccessMsg(`Milestone allotted: ${ms.title}`);
                        await loadMentees();
                      }}
                      onSendReport={() => openReportModal(rel.id)}
                    />

                    <MenteeHistoryCard
                      studentName={student?.display_name || 'Student'}
                      sessions={rawRelSessions}
                      progressEntries={relProgress}
                    />

                    <SyncHistorySection
                      id="shared-history"
                      perspective="mentor"
                      relationshipId={rel.id}
                      studentName={student?.display_name || 'Student'}
                      progressEntries={relProgress}
                      onUpdated={loadMentees}
                    />
                  </div>
                );
              })()}
            </div>
          ) : null}
        </>
      )}

      {sessionRelId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 dark:bg-black/50 backdrop-blur-xl p-4">
          <div className="card w-full max-w-md p-4 sm:p-6 relative space-y-4 shadow-2xl">
            <button type="button" onClick={() => setSessionRelId(null)} className="absolute right-4 top-4 text-black/50 dark:text-white/50">
              <X size={18} />
            </button>
            <h2 className="text-lg font-bold">Schedule Mentorship Session</h2>
            <form onSubmit={handleScheduleSession} className="space-y-3 text-xs">
              {mentees.length > 1 && (
                <div className="space-y-1">
                  <label htmlFor="session-mentee-select" className="block text-[11px] font-semibold text-black/70 dark:text-white/70">
                    Mentee
                  </label>
                  <select
                    id="session-mentee-select"
                    value={sessionRelId}
                    onChange={(e) => openSchedule(e.target.value, null, scheduledAt)}
                    className="input"
                  >
                    {mentees.map((m) => (
                      <option key={m.relationship.id} value={m.relationship.id}>
                        {m.student?.display_name || 'Student'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <input
                required
                autoFocus
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Session topic *"
                className="input"
              />
              {scheduleSuggestions.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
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
                          if (s.suggested_duration_minutes) {
                            setDurationMinutes(s.suggested_duration_minutes);
                            setRecommendedDuration(s.suggested_duration_minutes);
                          }
                        }}
                        className={`badge-yellow px-2 py-0.5 text-[10px] cursor-pointer ${topic === s.title ? 'ring-1 ring-emerald-500' : ''}`}
                      >
                        {s.title} · ~{s.suggested_duration_minutes || 45}m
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
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="session-duration" className="block text-[11px] font-semibold text-black/70 dark:text-white/70">
                    Session duration (minutes)
                  </label>
                  {recommendedDuration && (
                    <button
                      type="button"
                      onClick={() => setDurationMinutes(recommendedDuration)}
                      className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      AI suggested: {recommendedDuration}m
                    </button>
                  )}
                </div>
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
                  {recommendedDuration
                    ? `Recommended time limit: ${recommendedDuration} minutes (adjustable between 15 and 180 minutes).`
                    : 'How long the session will run. Enter a value between 15 and 180 minutes (default 45).'}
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
          <div className="card w-full max-w-3xl p-4 sm:p-6 relative flex flex-col gap-4 shadow-2xl max-h-[90vh] overflow-hidden">
            <button
              type="button"
              onClick={() => setPlanRelId(null)}
              aria-label="Close session plan"
              className="absolute right-4 top-4 w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white cursor-pointer"
            >
              <X size={16} />
            </button>
            <div className="shrink-0 pr-10 pb-3 border-b border-black/10 dark:border-white/10">
              <h2 className="text-lg font-bold">Session Plan &middot; {planName}</h2>
              <p className="text-xs text-black/55 dark:text-white/55 mt-0.5">
                Suggested from goals and progress. Schedule suggestions or add your own custom session.
              </p>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
              <div className="p-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1.5">
                    <Sparkles size={13} /> AI session planner
                  </span>
                  <button
                    type="button"
                    onClick={handleGeneratePlanAi}
                    disabled={aiPlanLoading}
                    className="btn-primary text-[11px] py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {aiPlanLoading ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Sparkles size={12} />
                    )}
                    <span>{aiPlan ? 'Regenerate' : 'Generate with AI'}</span>
                  </button>
                </div>
                {aiPlanError ? (
                  <p className="text-[11px] text-red-600 dark:text-red-400">{aiPlanError}</p>
                ) : aiPlan ? (
                  <div className="space-y-2">
                    <p className="text-sm font-bold text-black dark:text-white">{aiPlan.title}</p>
                    {aiPlan.objective && (
                      <p className="text-[11px] text-black/70 dark:text-white/75 leading-relaxed">
                        {aiPlan.objective}
                      </p>
                    )}
                    {aiPlan.agenda.length > 0 && (
                      <ul className="space-y-1">
                        {aiPlan.agenda.map((step, i) => (
                          <li
                            key={i}
                            className="text-[11px] text-black/75 dark:text-white/80 flex gap-1.5"
                          >
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                              {i + 1}.
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={useAiPlan}
                        className="btn-secondary text-[11px] py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus size={12} /> Schedule this session
                      </button>
                      {aiPlan.focus_skill && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/25">
                          Focus: {aiPlan.focus_skill}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-black/55 dark:text-white/55 leading-relaxed">
                    Draft a tailored title, objective and agenda for {planName}&rsquo;s next session
                    from their skill radar, tasks and progress.
                  </p>
                )}
              </div>
              {(() => {
                const activePlanTranscript = transcriptForRel(planRelId);
                if (!activePlanTranscript) return null;
                return (
                  <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                        <FileText size={13} /> Custom Lesson Plan calibrated from transcript
                      </span>
                      <span className="text-[10px] font-mono text-black/60 dark:text-white/60">
                        {activePlanTranscript.customLessons.length} module(s) integrated
                      </span>
                    </div>
                    <p className="text-[11px] text-black/70 dark:text-white/75 leading-relaxed">
                      {activePlanTranscript.summary}
                    </p>
                  </div>
                );
              })()}
              {planLoading ? (
                <p className="text-xs text-black/50 dark:text-white/50 py-6">Loading session plan...</p>
              ) : planError ? (
                <p className="text-xs text-red-600 dark:text-red-400">{planError}</p>
              ) : plan ? (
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
              ) : null}
            </div>
            {plan && !planLoading && !planError && (
              <div className="shrink-0 pt-3 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                <p className="text-xs text-black/55 dark:text-white/60">
                  {plan.next_suggested
                    ? `Pre-fills "${plan.next_suggested.title}" (~${
                        plan.next_suggested.suggested_duration_minutes || 45
                      }m). Edit freely.`
                    : 'Choose a time slot and customize your session topic.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const relId = planRelId;
                    setPlanRelId(null);
                    openSchedule(relId, plan.next_suggested);
                  }}
                  className="btn-primary text-xs py-2.5 px-5 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus size={14} /> Add Custom Session
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {profileStudent && (
        <StudentProfileModal student={profileStudent} onClose={() => setProfileStudent(null)} />
      )}
      <MentorRescheduleModal
        session={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onRescheduled={async () => {
          setSuccessMsg('Session rescheduled.');
          await loadMentees();
        }}
      />

      <MentorCancelSessionModal
        session={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onCancelled={async () => {
          setSuccessMsg('Session cancelled.');
          await loadMentees();
        }}
      />

      <MentorPostSessionModal
        session={postSessionTarget?.session || null}
        studentName={postSessionTarget?.studentName}
        onClose={() => setPostSessionTarget(null)}
        onSaved={async () => {
          setSuccessMsg('Post-session log and progress recorded.');
          await loadMentees();
        }}
      />

      {reportMenteeItem && (
        <MentorshipReportModal
          open={Boolean(reportMenteeItem)}
          mode="send"
          relationshipId={reportMenteeItem.relationship.id}
          studentName={reportMenteeItem.student?.display_name || 'Student'}
          targetRole={reportBridge?.target_role || reportMenteeItem.student?.program || undefined}
          bridge={reportBridge}
          sessions={sessionsByRel[reportMenteeItem.relationship.id] || []}
          progressEntries={progressByRel[reportMenteeItem.relationship.id] || []}
          existingReport={
            (progressByRel[reportMenteeItem.relationship.id] || []).find(
              isFinalMentorshipReportEntry,
            ) || null
          }
          onClose={() => setReportTargetRelId(null)}
          onSent={async () => {
            setSuccessMsg(
              `Detailed mentorship report sent to ${reportMenteeItem.student?.display_name || 'the student'}'s dashboard.`,
            );
            await loadMentees();
          }}
        />
      )}

      {/* ══ End Mentorship Modal ══ */}
      {endTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !endBusy && setEndTarget(null)}
        >
          <div
            className="card w-full max-w-md p-4 sm:p-6 relative space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-black dark:text-white">
                  End Mentorship
                </h2>
                <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
                  Close active mentorship with {endTarget.studentName}. This marks the mentorship completed and frees your mentee slot.
                </p>
              </div>
              <button
                type="button"
                disabled={endBusy}
                onClick={() => setEndTarget(null)}
                aria-label="Close end mentorship modal"
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {endError && (
              <p className="text-xs text-red-600 dark:text-red-400">{endError}</p>
            )}

            <div className="space-y-2">
              <label className="label">Reason for ending (required)</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Completed planned mentorship goals',
                  'Schedule availability changed',
                  'Mutual agreement to conclude',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setEndReason(preset)}
                    className="px-2.5 py-1 rounded-full text-[11px] border border-black/10 dark:border-white/15 bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                maxLength={255}
                value={endReason}
                onChange={(e) => setEndReason(e.target.value)}
                placeholder="Briefly state why you are ending this mentorship..."
                className="input w-full text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={endBusy}
                onClick={() => setEndTarget(null)}
                className="btn-secondary py-2 px-4 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={endBusy || !endReason.trim()}
                onClick={async () => {
                  const trimmed = endReason.trim();
                  if (!trimmed) return;
                  setEndBusy(true);
                  setEndError('');
                  try {
                    await mentorshipsApi.closeMentorship(endTarget.id, trimmed);
                    setSuccessMsg(`Ended mentorship with ${endTarget.studentName}.`);
                    setEndTarget(null);
                    setEndReason('');
                    await loadMentees();
                  } catch (err: unknown) {
                    const msg =
                      (err as { response?: { data?: { message?: string } }; message?: string })
                        ?.response?.data?.message ||
                      (err as { message?: string })?.message ||
                      'Unable to end mentorship.';
                    setEndError(msg);
                  } finally {
                    setEndBusy(false);
                  }
                }}
                className="py-2 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 transition"
              >
                {endBusy ? 'Ending...' : 'Confirm End Mentorship'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

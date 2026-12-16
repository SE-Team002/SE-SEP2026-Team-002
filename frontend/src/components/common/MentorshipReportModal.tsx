import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MessageSquareText,
  Send,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  mentorshipsApi,
  type MentorshipSessionItem,
  type ProgressEntry,
  type SkillBridgeResponse,
} from '@/api/mentorships';
import SkillRadarChart from '@/components/common/SkillRadarChart';
import { useDialogModal } from '@/hooks/useDialogModal';
import { formatDateTime } from '@/utils/format';
import {
  FINAL_REPORT_MILESTONE,
  computeDynamicSkillBridge,
  encodeFinalReportRecommendation,
  extractMentorshipFeedbacks,
  getSessionCompletionSummary,
  getTasksForReport,
  parseFinalReport,
} from '@/utils/mentorshipReport';

interface MentorshipReportModalProps {
  open: boolean;
  mode: 'send' | 'view';
  relationshipId: string;
  studentName: string;
  mentorName?: string;
  targetRole?: string;
  bridge: SkillBridgeResponse | null;
  sessions: MentorshipSessionItem[];
  progressEntries: ProgressEntry[];
  existingReport?: ProgressEntry | null;
  onClose: () => void;
  onSent?: () => void | Promise<void>;
}

const OUTCOME_LABELS: Record<'excellent' | 'on_track' | 'needs_attention', string> = {
  excellent: 'Excellent Growth',
  on_track: 'On Track',
  needs_attention: 'Needs Continued Practice',
};

export default function MentorshipReportModal({
  open,
  mode,
  relationshipId,
  studentName,
  mentorName,
  targetRole,
  bridge,
  sessions,
  progressEntries,
  existingReport,
  onClose,
  onSent,
}: MentorshipReportModalProps) {
  const [overallProgress, setOverallProgress] = useState<'excellent' | 'on_track' | 'needs_attention'>(
    'excellent',
  );
  const [reportTitle, setReportTitle] = useState('Final Mentorship Outcome Report');
  const [skillOverrides, setSkillOverrides] = useState<Record<string, number>>({});
  const [skillDrafts, setSkillDrafts] = useState<Record<string, string>>({});
  const [closingNote, setClosingNote] = useState('');
  const [goalsAchieved, setGoalsAchieved] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const initializedOpenRef = useRef(false);
  useDialogModal(dialogRef, open, onClose);

  const dynamicBridge = useMemo(
    () => computeDynamicSkillBridge(bridge, sessions, progressEntries),
    [bridge, sessions, progressEntries],
  );
  const sessionSummary = useMemo(
    () => getSessionCompletionSummary(sessions),
    [sessions],
  );
  const feedbacks = useMemo(
    () => extractMentorshipFeedbacks(sessions, progressEntries),
    [sessions, progressEntries],
  );
  const tasks = useMemo(
    () => getTasksForReport(progressEntries),
    [progressEntries],
  );
  const parsedExisting = useMemo(
    () =>
      existingReport
        ? parseFinalReport(existingReport, bridge, sessions, progressEntries)
        : null,
    [existingReport, bridge, sessions, progressEntries],
  );

  const baseAxes = useMemo(
    () =>
      mode === 'view' && parsedExisting && parsedExisting.axes.length >= 3
        ? parsedExisting.axes
        : dynamicBridge?.axes || [],
    [mode, parsedExisting, dynamicBridge?.axes],
  );
  const activeAxes = useMemo(
    () =>
      mode === 'send' && Object.keys(skillOverrides).length > 0
        ? baseAxes.map((a) => {
            const overridePct = skillOverrides[a.skill];
            return typeof overridePct === 'number'
              ? { ...a, current_score: Math.max(0.05, Math.min(1, overridePct / 100)) }
              : a;
          })
        : baseAxes,
    [mode, baseAxes, skillOverrides],
  );
  const initialAlignment =
    mode === 'view' && parsedExisting
      ? parsedExisting.initialAlignment
      : dynamicBridge?.initial_alignment_percent ?? 0;
  const computedOverriddenAlignment = useMemo(() => {
    if (activeAxes.length === 0) return dynamicBridge?.alignment_percent ?? 0;
    const sum = activeAxes.reduce(
      (acc, a) => acc + Math.min(a.current_score, a.target_score) / Math.max(0.1, a.target_score),
      0,
    );
    return Math.max(0, Math.min(100, Math.round((sum / activeAxes.length) * 100)));
  }, [activeAxes, dynamicBridge?.alignment_percent]);
  const finalAlignment =
    mode === 'view' && parsedExisting
      ? parsedExisting.finalAlignment
      : Object.keys(skillOverrides).length > 0
        ? computedOverriddenAlignment
        : dynamicBridge?.alignment_percent ?? 0;
  const concludedCount =
    mode === 'view' && parsedExisting
      ? parsedExisting.concludedSessions
      : sessionSummary.concludedCount;
  const totalCount =
    mode === 'view' && parsedExisting
      ? parsedExisting.totalSessions
      : sessionSummary.totalCount;

  const doneTasksCount = tasks.filter((t) => t.done).length;
  const improvedSkills = useMemo(
    () =>
      activeAxes
        .map((a) => ({
          skill: a.skill,
          initialPct: Math.round((a.initial_score ?? 0.1) * 100),
          finalPct: Math.round(a.current_score * 100),
          targetPct: Math.round(a.target_score * 100),
          delta: Math.round(a.current_score * 100) - Math.round((a.initial_score ?? 0.1) * 100),
          tier: a.tier,
        }))
        .sort((a, b) => b.delta - a.delta),
    [activeAxes],
  );

  const initialCoreNames = activeAxes
    .filter((a) => (a.initial_score ?? 0.1) >= 0.55)
    .map((a) => a.skill);
  const finalStrongNames = improvedSkills
    .filter((s) => s.finalPct >= 50 || s.delta > 0)
    .slice(0, 4)
    .map((s) => s.skill);

  useEffect(() => {
    if (!open) {
      initializedOpenRef.current = false;
      return;
    }
    if (initializedOpenRef.current) return;
    initializedOpenRef.current = true;
    setError(null);
    setSkillOverrides({});
    setSkillDrafts({});
    if (parsedExisting) {
      const status = parsedExisting.overallProgress;
      setOverallProgress(
        status === 'excellent' || status === 'on_track' || status === 'needs_attention'
          ? status
          : 'excellent',
      );
      setReportTitle(parsedExisting.reportTitle || 'Final Mentorship Outcome Report');
      setClosingNote(parsedExisting.extraFeedbackNote || '');
      setGoalsAchieved(parsedExisting.goalsAchieved);
      setRecommendation(parsedExisting.recommendation);
      return;
    }

    setReportTitle('Final Mentorship Outcome Report');
    setClosingNote('');
    const growthPct = Math.max(0, finalAlignment - initialAlignment);
    const defaultStatus =
      growthPct >= 15 || (tasks.length > 0 && doneTasksCount === tasks.length)
        ? 'excellent'
        : 'on_track';
    setOverallProgress(defaultStatus);

    const topGains = improvedSkills
      .filter((s) => s.delta > 0)
      .slice(0, 3)
      .map((s) => `${s.skill} (+${s.delta}%)`)
      .join(', ');

    setGoalsAchieved(
      `Completed ${concludedCount}/${totalCount || concludedCount} mentorship sessions and ${doneTasksCount}/${tasks.length} allotted tasks. Overall skill alignment progressed from ${initialAlignment}% to ${finalAlignment}%${
        topGains ? `, with strongest gains in ${topGains}` : ''
      }.`,
    );

    const nextAreas = improvedSkills
      .filter((s) => s.finalPct < s.targetPct)
      .slice(-2)
      .map((s) => s.skill);
    setRecommendation(
      nextAreas.length > 0
        ? `Continue applying your strengthened competencies in real-world projects and deepen practice in ${nextAreas.join(' and ')} ahead of interviews.`
        : `Well-rounded growth across target skills. Keep building portfolio depth and teaching concepts forward.`,
    );
  }, [
    open,
    parsedExisting,
    initialAlignment,
    finalAlignment,
    concludedCount,
    totalCount,
    doneTasksCount,
    tasks.length,
    improvedSkills,
  ]);

  async function handleSendReport(e: React.FormEvent) {
    e.preventDefault();
    if (!goalsAchieved.trim()) {
      setError('Please enter a mentorship outcome summary before sending.');
      return;
    }
    if (!recommendation.trim()) {
      setError('Please enter closing recommendations for the student.');
      return;
    }
    setSending(true);
    setError(null);
    try {
      const encodedRecommendation = encodeFinalReportRecommendation(recommendation, {
        initialAlignment,
        finalAlignment,
        totalSessions: totalCount,
        concludedSessions: concludedCount,
        extraNote: closingNote,
        axes: activeAxes.map((a) => ({
          ...a,
          initial_score: a.initial_score ?? (a.tier === 'shared_core' ? 0.7 : 0.1),
        })),
      });

      await mentorshipsApi.createProgressReport(relationshipId, {
        overall_progress: overallProgress,
        goals_achieved: goalsAchieved.trim().slice(0, 1950),
        recommendation: encodedRecommendation,
        goal_title: reportTitle.trim().slice(0, 250) || 'Final Mentorship Outcome Report',
        milestone: FINAL_REPORT_MILESTONE,
      });

      await onSent?.();
      onClose();
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } }; message?: string };
      setError(eObj?.response?.data?.message || eObj?.message || 'Unable to send final report.');
    } finally {
      setSending(false);
    }
  }

  const growthDelta = finalAlignment - initialAlignment;
  const displayGoals = mode === 'view' ? parsedExisting?.goalsAchieved || goalsAchieved : goalsAchieved;
  const displayRecommendation =
    mode === 'view' ? parsedExisting?.recommendation || recommendation : recommendation;
  const displayStatus =
    mode === 'view'
      ? ((parsedExisting?.overallProgress as keyof typeof OUTCOME_LABELS) || 'excellent')
      : overallProgress;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[min(100vw-2rem,58rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-transparent p-0 border-0 shadow-none text-inherit"
    >
      {open && (
        <div className="card w-full p-6 relative space-y-5 shadow-2xl text-black dark:text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mentorship report"
            className="absolute right-4 top-4 w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center text-black/60 dark:text-white/60 hover:text-black dark:hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>

          {/* Header */}
          <div className="pr-10 pb-3 border-b border-black/10 dark:border-white/10 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge-emerald text-[10px] font-bold inline-flex items-center gap-1">
                <Award size={11} /> End-of-Mentorship Detailed Report
              </span>
              <span className="badge-black text-[10px] font-mono">
                {concludedCount}/{totalCount || concludedCount} Sessions Completed
              </span>
              {parsedExisting?.sentAt && (
                <span className="text-[10px] font-mono text-black/50 dark:text-white/50">
                  Sent {formatDateTime(parsedExisting.sentAt)}
                </span>
              )}
            </div>
            <h1 id={titleId} className="text-xl font-bold tracking-tight">
              Mentorship Growth Report · {studentName}
            </h1>
            <p className="text-xs text-black/60 dark:text-white/60">
              {mentorName ? `Mentor: ${mentorName}` : 'Mentor Outcome Review'}
              {targetRole ? ` · Target Track: ${targetRole}` : ''}
              {' · Highlights initial vs. final skill progression, session feedbacks, and allotted tasks.'}
            </p>
          </div>

          {/* Initial vs Final Skill Set Highlights */}
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Initial Skill Set
              </span>
              <p className="text-2xl font-bold font-mono">{initialAlignment}%</p>
              <p className="text-[11px] text-black/65 dark:text-white/65">
                {initialCoreNames.length > 0
                  ? `Started with: ${initialCoreNames.slice(0, 3).join(', ')}`
                  : 'Baseline proficiency at mentorship start'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                Final Skill Set
              </span>
              <p className="text-2xl font-bold font-mono">{finalAlignment}%</p>
              <p className="text-[11px] text-black/65 dark:text-white/65">
                {finalStrongNames.length > 0
                  ? `Developed: ${finalStrongNames.join(', ')}`
                  : 'Current readiness across mentor competencies'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-black/60 dark:text-white/60 flex items-center gap-1">
                <TrendingUp size={11} className="text-emerald-500" /> Mentorship Difference
              </span>
              <p className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                {growthDelta >= 0 ? `+${growthDelta}%` : `${growthDelta}%`}
              </p>
              <p className="text-[11px] text-black/65 dark:text-white/65">
                {doneTasksCount}/{tasks.length} tasks done · {feedbacks.length} feedback notes
              </p>
            </div>
          </div>

          {/* Interactive Skill Radar + Skill Comparison Table */}
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6 p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-black/70 dark:text-white/75">
                  Skill Radar (Initial vs. Final)
                </h2>
                <span className="badge-emerald text-[10px] font-mono">
                  {activeAxes.length} Competencies
                </span>
              </div>
              {activeAxes.length >= 3 ? (
                <SkillRadarChart axes={activeAxes} size={270} showInitialComparison />
              ) : (
                <p className="text-xs text-black/50 dark:text-white/50 py-10 text-center">
                  At least 3 tracked skill areas are needed for radar visualization.
                </p>
              )}
            </div>

            <div className="lg:col-span-6 p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-black/70 dark:text-white/75">
                  Initial vs. Final Skill Breakdown
                </h2>
                {mode === 'send' && Object.keys(skillOverrides).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSkillOverrides({});
                      setSkillDrafts({});
                    }}
                    className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Reset skill edits
                  </button>
                )}
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {improvedSkills.map((item) => (
                  <div
                    key={item.skill}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-black/30 border border-black/10 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold break-words">{item.skill}</p>
                      <p className="text-[10px] text-black/55 dark:text-white/55 font-mono">
                        Initial: {item.initialPct}% &rarr; Final: {item.finalPct}% (Desired: {item.targetPct}%)
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {mode === 'send' && (
                        <input
                          type="number"
                          min={5}
                          max={100}
                          aria-label={`Final percentage for ${item.skill}`}
                          value={skillDrafts[item.skill] ?? String(item.finalPct)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSkillDrafts((prev) => ({ ...prev, [item.skill]: val }));
                            if (val.trim() === '') return;
                            const parsed = Number(val);
                            if (!Number.isNaN(parsed) && parsed >= 5 && parsed <= 100) {
                              setSkillOverrides((prev) => ({
                                ...prev,
                                [item.skill]: Math.round(parsed),
                              }));
                            }
                          }}
                          onBlur={() => {
                            const rawVal = skillDrafts[item.skill];
                            if (rawVal === undefined) return;
                            const parsed = Number(rawVal);
                            const bounded = Number.isNaN(parsed) || rawVal.trim() === ''
                              ? item.finalPct
                              : Math.max(5, Math.min(100, Math.round(parsed)));
                            setSkillOverrides((prev) => ({ ...prev, [item.skill]: bounded }));
                            setSkillDrafts((prev) => ({ ...prev, [item.skill]: String(bounded) }));
                          }}
                          className="input w-16 py-0.5 px-1.5 text-[11px] font-mono text-right"
                        />
                      )}
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          item.delta > 0
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                            : 'bg-black/5 dark:bg-white/10 text-black/60 dark:text-white/60'
                        }`}
                      >
                        {item.delta > 0 ? `+${item.delta}%` : 'Steady'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Feedback History + All Allotted Tasks */}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-black/70 dark:text-white/75 flex items-center gap-1.5">
                  <MessageSquareText size={13} className="text-emerald-600 dark:text-emerald-400" />
                  Feedbacks Throughout Mentorship ({feedbacks.length + ((mode === 'send' ? closingNote : parsedExisting?.extraFeedbackNote)?.trim() ? 1 : 0)})
                </h2>
              </div>
              {feedbacks.length === 0 && !(mode === 'send' ? closingNote : parsedExisting?.extraFeedbackNote)?.trim() ? (
                <p className="text-xs text-black/50 dark:text-white/50 py-3">
                  No session feedbacks or interim reports recorded yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {feedbacks.map((fb) => (
                    <div
                      key={fb.id}
                      className="p-3 rounded-xl bg-white dark:bg-black/30 border border-black/10 dark:border-white/10 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold break-words">{fb.title}</span>
                        <span className="badge-emerald text-[9px] shrink-0">
                          {fb.source === 'progress_report'
                            ? OUTCOME_LABELS[
                                (fb.overallProgress as keyof typeof OUTCOME_LABELS) || 'on_track'
                              ] || 'Progress Report'
                            : fb.source === 'session_feedback'
                              ? 'Session Feedback'
                              : 'Session Note'}
                        </span>
                      </div>
                      {fb.dateIso && (
                        <p className="text-[10px] font-mono text-black/50 dark:text-white/50">
                          {formatDateTime(fb.dateIso)}
                          {fb.durationMinutes ? ` · ${fb.durationMinutes}m` : ''}
                        </p>
                      )}
                      <p className="text-xs text-black/80 dark:text-white/85 leading-relaxed">
                        {fb.feedbackText}
                      </p>
                      {fb.secondaryText && (
                        <p className="text-[11px] text-black/55 dark:text-white/55 border-t border-black/10 dark:border-white/10 pt-1">
                          {fb.secondaryText}
                        </p>
                      )}
                    </div>
                  ))}
                  {(mode === 'view' ? parsedExisting?.extraFeedbackNote : null) && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">Final Mentor Remark</span>
                        <span className="badge-emerald text-[9px]">Closing Feedback</span>
                      </div>
                      <p className="text-xs text-black/80 dark:text-white/85 leading-relaxed">
                        {parsedExisting?.extraFeedbackNote}
                      </p>
                    </div>
                  )}
                </div>
              )}
              {mode === 'send' && (
                <div>
                  <label htmlFor="report-extra-feedback" className="label text-[10px]">
                    Add Optional Final Feedback Remark
                  </label>
                  <input
                    id="report-extra-feedback"
                    type="text"
                    maxLength={280}
                    value={closingNote}
                    onChange={(e) => setClosingNote(e.target.value)}
                    placeholder="Optional final qualitative observation to include in feedback list..."
                    className="input text-xs"
                  />
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-black/70 dark:text-white/75 flex items-center gap-1.5">
                  <ClipboardCheck size={13} className="text-emerald-600 dark:text-emerald-400" />
                  All Allotted Tasks ({doneTasksCount}/{tasks.length})
                </h2>
              </div>
              {tasks.length === 0 ? (
                <p className="text-xs text-black/50 dark:text-white/50 py-4">
                  No allotted tasks recorded for this mentorship.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-3 rounded-xl bg-white dark:bg-black/30 border border-black/10 dark:border-white/10 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-black dark:text-white">{task.title}</p>
                        <p className="text-[10px] text-black/55 dark:text-white/55 mt-0.5">
                          {task.category} · {task.due}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 inline-flex items-center gap-1 ${
                          task.done ? 'badge-emerald' : 'badge-yellow'
                        }`}
                      >
                        {task.done && <CheckCircle2 size={10} />}
                        {task.done ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Closing Summary & Actions */}
          {mode === 'send' ? (
            <form onSubmit={handleSendReport} className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-black dark:text-white">
                  Mentor Outcome Assessment
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(['excellent', 'on_track', 'needs_attention'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setOverallProgress(opt)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                        overallProgress === opt
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 text-black/75 dark:text-white/75'
                      }`}
                    >
                      {OUTCOME_LABELS[opt]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="report-title" className="label">
                  Report Headline
                </label>
                <input
                  id="report-title"
                  type="text"
                  maxLength={200}
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  className="input"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="report-goals-achieved" className="label">
                    Skill Growth &amp; Outcomes Summary *
                  </label>
                  <textarea
                    id="report-goals-achieved"
                    rows={3}
                    required
                    value={goalsAchieved}
                    onChange={(e) => setGoalsAchieved(e.target.value)}
                    className="input resize-none"
                  />
                </div>
                <div>
                  <label htmlFor="report-recommendation" className="label">
                    Closing Mentor Recommendation *
                  </label>
                  <textarea
                    id="report-recommendation"
                    rows={3}
                    required
                    value={recommendation}
                    onChange={(e) => setRecommendation(e.target.value)}
                    className="input resize-none"
                  />
                </div>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-medium">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-secondary py-2 px-4 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="btn-primary py-2 px-4 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                >
                  {sending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                  <span>
                    {sending
                      ? 'Sending Report...'
                      : existingReport
                        ? 'Update & Resend Report to Student'
                        : 'Send Report to Student Dashboard'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10 text-xs">
              <div className="grid md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Mentor Outcome Summary
                    </span>
                    <span className="badge-emerald text-[10px]">
                      {OUTCOME_LABELS[displayStatus] || 'Completed'}
                    </span>
                  </div>
                  <p className="text-xs text-black/80 dark:text-white/85 leading-relaxed">
                    {displayGoals || 'All scheduled mentorship sessions have concluded.'}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-black/60 dark:text-white/60">
                    Mentor&apos;s Next-Step Recommendation
                  </span>
                  <p className="text-xs text-black/80 dark:text-white/85 leading-relaxed">
                    {displayRecommendation || 'Continue practicing core projects and preparing portfolio examples.'}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-primary py-2 px-5 text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}

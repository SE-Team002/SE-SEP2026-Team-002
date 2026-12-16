import type {
  MentorshipSessionItem,
  ProgressEntry,
  SkillBridgeResponse,
  SkillRadarAxis,
} from '@/api/mentorships';
import {
  extractLatestTranscript,
  isTranscriptProgressEntry,
  type MenteeTranscriptRecord,
} from '@/utils/menteeTranscript';
import { mergeProgressTasks, type DashboardTaskItem } from '@/utils/progressTasks';
import {
  getConcludedTiming,
  getSessionEffectiveDateIso,
  isConcludedSession,
  isConfirmedScheduledSession,
} from '@/utils/sessionStatus';
import { isWorkspaceSyncEntry } from '@/utils/syncBriefArtifacts';

export const FINAL_REPORT_MILESTONE = 'MENTORSHIP_FINAL_REPORT';
const SNAPSHOT_START = '[SKILL_SNAPSHOT_V1]';
const SNAPSHOT_END = '[/SKILL_SNAPSHOT_V1]';

export interface SkillEvolutionAxis extends SkillRadarAxis {
  initial_score: number;
  evidence?: {
    sessions_completed?: number;
    tasks_completed?: number;
    tasks_allotted?: number;
    feedback_mentions?: number;
    latest_status?: string | null;
  };
}

export interface DynamicSkillBridge extends SkillBridgeResponse {
  axes: SkillEvolutionAxis[];
  initial_alignment_percent: number;
  alignment_percent: number;
}

export interface MentorshipFeedbackEntry {
  id: string;
  dateIso: string | null;
  title: string;
  source: 'session_feedback' | 'session_note' | 'progress_report';
  overallProgress?: string | null;
  durationMinutes?: number | null;
  feedbackText: string;
  secondaryText?: string | null;
}

export interface ParsedFinalReport {
  entry: ProgressEntry;
  reportTitle: string;
  sentAt: string | null;
  overallProgress: string;
  goalsAchieved: string;
  recommendation: string;
  extraFeedbackNote?: string | null;
  initialAlignment: number;
  finalAlignment: number;
  totalSessions: number;
  concludedSessions: number;
  axes: SkillEvolutionAxis[];
}

const POSITIVE_FEEDBACK_RE =
  /\b(great|strong|excellent|good|clear|improved|improvement|solid|master|mastered|confident|well done|on track|ready|thorough|completed|impressive)\b/i;
const ATTENTION_FEEDBACK_RE =
  /\b(needs? attention|needs? work|struggl|revisit|blocker|weak|incomplete|gap remains|practice more|review again)\b/i;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isSkillMentioned(skill: string, text: string): boolean {
  const cleanSkill = skill.trim().toLowerCase();
  const haystack = text.toLowerCase();
  if (!cleanSkill || !haystack) return false;
  const escaped = escapeRegExp(cleanSkill);
  const direct = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
  if (direct.test(haystack)) return true;
  const parts = cleanSkill.split(/[^a-z0-9+#]+/).filter((w) => w.length >= 3);
  if (parts.length >= 2) {
    const matched = parts.filter((part) => {
      const pRe = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(part)}(?:$|[^a-z0-9])`, 'i');
      return pRe.test(haystack);
    });
    return matched.length >= Math.min(2, parts.length);
  }
  return false;
}

export function isFinalMentorshipReportEntry(entry?: ProgressEntry | null): boolean {
  if (!entry) return false;
  return (
    entry.milestone === FINAL_REPORT_MILESTONE ||
    entry.goal_title === 'Final Mentorship Outcome Report'
  );
}

export function getInitialSkillScore(axis: SkillRadarAxis): number {
  if (typeof (axis as SkillEvolutionAxis).initial_score === 'number') {
    return clamp((axis as SkillEvolutionAxis).initial_score, 0.05, 1);
  }
  if (axis.tier === 'shared_core') {
    return round2(Math.min(0.7, Math.max(0.55, axis.current_score || 0.7)));
  }
  return 0.1;
}

function computeMeanAlignment(axes: { score: number; target: number }[]): number {
  if (axes.length === 0) return 0;
  const sum = axes.reduce(
    (acc, item) => acc + Math.min(item.score, item.target) / Math.max(0.1, item.target),
    0,
  );
  return clamp(Math.round((sum / axes.length) * 100), 0, 100);
}

export function computeDynamicSkillBridge(
  baseBridge: SkillBridgeResponse | null,
  sessions: MentorshipSessionItem[] = [],
  progressEntries: ProgressEntry[] = [],
  transcriptOverride?: MenteeTranscriptRecord | null,
): DynamicSkillBridge | null {
  if (!baseBridge) return null;
  const rawBaseAxes = Array.isArray(baseBridge.axes) ? baseBridge.axes : [];
  const transcript =
    transcriptOverride !== undefined
      ? transcriptOverride
      : extractLatestTranscript(progressEntries, baseBridge.relationship_id || undefined);

  const baseAxes = [...rawBaseAxes];
  if (transcript) {
    const existingKeys = new Set(baseAxes.map((a) => a.skill.trim().toLowerCase()));
    const candidates = [
      ...transcript.focusGapSkills.map((s) => ({ skill: s, isStrong: false })),
      ...transcript.strongSkills.map((s) => ({ skill: s, isStrong: true })),
    ];
    for (const c of candidates) {
      if (baseAxes.length >= 8) break;
      const key = c.skill.trim().toLowerCase();
      if (!key || existingKeys.has(key)) continue;
      existingKeys.add(key);
      baseAxes.push({
        skill: c.skill,
        tier: c.isStrong ? 'shared_core' : 'target_gaps',
        target_score: 0.9,
        current_score: c.isStrong ? 0.78 : 0.14,
      });
    }
  }

  const tasks = mergeProgressTasks(progressEntries);
  const doneTasks = tasks.filter((t) => t.done);
  const pendingTasks = tasks.filter((t) => !t.done);

  const nonCancelledSessions = sessions.filter(
    (s) => s.status !== 'cancelled' && s.status !== 'no_show',
  );
  const feedbackSessions = nonCancelledSessions.filter(
    (s) =>
      Boolean((s.mentor_feedback || '').trim()) ||
      Boolean((s.notes || '').trim()) ||
      Boolean((s.discussion_summary || '').trim()) ||
      Boolean(s.action_items && s.action_items.length > 0),
  );
  const concludedOrConfirmedSessions = nonCancelledSessions.filter(
    (s) => isConcludedSession(s) || Boolean(s.mentor_confirmed),
  );
  const interimReports = progressEntries.filter(
    (p) => Boolean(p.overall_progress) && !isFinalMentorshipReportEntry(p),
  );
  const latestReportStatus = interimReports[0]?.overall_progress ?? null;

  const hasGlobalActivity =
    doneTasks.length > 0 ||
    feedbackSessions.length > 0 ||
    concludedOrConfirmedSessions.length > 0 ||
    interimReports.length > 0 ||
    Boolean(transcript);

  let anyDirectSkillSignal = false;

  const transcriptStrongList = transcript?.strongSkills || [];
  const transcriptGapList = transcript?.focusGapSkills || [];

  const evolvedAxes: SkillEvolutionAxis[] = baseAxes.map((axis) => {
    const initialScore = getInitialSkillScore(axis);
    const targetScore = Math.max(0.1, axis.target_score || 0.9);
    const isTranscriptStrong = transcriptStrongList.some(
      (s) => s.toLowerCase() === axis.skill.toLowerCase() || isSkillMentioned(axis.skill, s),
    );
    const isTranscriptGap = transcriptGapList.some(
      (s) => s.toLowerCase() === axis.skill.toLowerCase() || isSkillMentioned(axis.skill, s),
    );

    const matchedDoneTasks = doneTasks.filter((t) =>
      isSkillMentioned(axis.skill, `${t.title} ${t.category} ${t.due}`),
    );
    const matchedPendingTasks = pendingTasks.filter((t) =>
      isSkillMentioned(axis.skill, `${t.title} ${t.category} ${t.due}`),
    );

    const matchedSessions = nonCancelledSessions.filter((s) => {
      const blob = [
        s.topic,
        s.mentor_feedback,
        s.notes,
        s.discussion_summary,
        ...(s.action_items || []),
      ]
        .filter(Boolean)
        .join(' ');
      return (
        (isConcludedSession(s) ||
          Boolean(s.mentor_confirmed) ||
          Boolean((s.mentor_feedback || s.notes || '').trim())) &&
        isSkillMentioned(axis.skill, blob)
      );
    });

    const matchedFeedbackText = matchedSessions
      .map((s) => [s.mentor_feedback, s.notes, s.discussion_summary].filter(Boolean).join(' '))
      .join(' ');
    const matchedReports = interimReports.filter((r) =>
      isSkillMentioned(
        axis.skill,
        [r.goal_title, r.milestone, r.goals_achieved, r.recommendation].filter(Boolean).join(' '),
      ),
    );
    const specificReportStatus = matchedReports[0]?.overall_progress || latestReportStatus;

    let feedbackSentimentDelta = 0;
    if (matchedFeedbackText) {
      if (POSITIVE_FEEDBACK_RE.test(matchedFeedbackText)) feedbackSentimentDelta += 0.05;
      if (ATTENTION_FEEDBACK_RE.test(matchedFeedbackText)) feedbackSentimentDelta -= 0.05;
    }

    const directBoost =
      Math.min(0.28, matchedDoneTasks.length * 0.14) +
      Math.min(0.12, matchedPendingTasks.length * 0.06) +
      Math.min(0.28, matchedSessions.length * 0.14) +
      feedbackSentimentDelta;

    if (matchedDoneTasks.length > 0 || matchedPendingTasks.length > 0 || matchedSessions.length > 0) {
      anyDirectSkillSignal = true;
    }

    const reportDelta =
      specificReportStatus === 'excellent'
        ? 0.06
        : specificReportStatus === 'on_track'
          ? 0.03
          : specificReportStatus === 'needs_attention'
            ? -0.04
            : 0;

    const transcriptDelta = isTranscriptStrong ? 0.24 : isTranscriptGap ? -0.05 : 0;
    if (isTranscriptStrong || isTranscriptGap) {
      anyDirectSkillSignal = true;
    }

    const globalTaskLift =
      hasGlobalActivity && (doneTasks.length > 0 || pendingTasks.length > 0)
        ? Math.min(0.16, doneTasks.length * 0.04 + pendingTasks.length * 0.015)
        : 0;
    const globalFeedbackLift =
      hasGlobalActivity && (feedbackSessions.length > 0 || concludedOrConfirmedSessions.length > 0)
        ? Math.min(0.16, feedbackSessions.length * 0.045 + concludedOrConfirmedSessions.length * 0.025)
        : 0;

    const allFeedbackText = feedbackSessions
      .map((s) => [s.mentor_feedback, s.notes].filter(Boolean).join(' '))
      .join(' ');
    const globalSentimentDelta =
      allFeedbackText && directBoost === 0
        ? (POSITIVE_FEEDBACK_RE.test(allFeedbackText) ? 0.03 : 0) +
          (ATTENTION_FEEDBACK_RE.test(allFeedbackText) ? -0.03 : 0)
        : 0;

    const computedCandidate = clamp(
      initialScore +
        directBoost +
        transcriptDelta +
        globalTaskLift +
        globalFeedbackLift +
        reportDelta +
        globalSentimentDelta,
      0.05,
      targetScore,
    );

    const hasExplicitAttentionPenalty =
      (ATTENTION_FEEDBACK_RE.test(matchedFeedbackText) && matchedFeedbackText.length > 0) ||
      specificReportStatus === 'needs_attention' ||
      (isTranscriptGap && matchedDoneTasks.length === 0 && matchedSessions.length === 0);

    const currentScore =
      !hasGlobalActivity && directBoost === 0
        ? axis.current_score
        : isTranscriptStrong && matchedDoneTasks.length === 0
          ? round2(clamp(Math.max(axis.current_score, 0.74, computedCandidate), 0.05, targetScore))
          : round2(
              hasExplicitAttentionPenalty
                ? computedCandidate
                : Math.max(axis.current_score, computedCandidate),
            );

    let nextTier = axis.tier;
    if (axis.tier !== 'shared_core') {
      if (
        (matchedDoneTasks.length > 0 || matchedSessions.length > 0 || isTranscriptStrong) &&
        currentScore >= 0.52 &&
        !isTranscriptGap
      ) {
        nextTier = isTranscriptStrong && currentScore >= 0.72 ? 'shared_core' : 'bridged';
      } else if (
        matchedPendingTasks.length > 0 ||
        matchedSessions.length > 0 ||
        currentScore >= 0.25
      ) {
        nextTier = 'in_progress';
      } else {
        nextTier = 'target_gaps';
      }
    }

    const baseEv = axis.evidence || {};
    return {
      ...axis,
      tier: nextTier,
      initial_score: initialScore,
      current_score: clamp(currentScore, 0.05, 1),
      target_score: clamp(targetScore, 0.1, 1),
      evidence: {
        sessions_completed: Math.max(baseEv.sessions_completed || 0, matchedSessions.length),
        tasks_completed: Math.max(baseEv.tasks_completed || 0, matchedDoneTasks.length),
        tasks_allotted: matchedDoneTasks.length + matchedPendingTasks.length,
        feedback_mentions: matchedSessions.length,
        latest_status: specificReportStatus || baseEv.latest_status || null,
      },
    };
  });

  const sharedCore = evolvedAxes.filter((a) => a.tier === 'shared_core').map((a) => a.skill);
  const bridged = evolvedAxes.filter((a) => a.tier === 'bridged').map((a) => a.skill);
  const inProgress = evolvedAxes.filter((a) => a.tier === 'in_progress').map((a) => a.skill);
  const targetGaps = evolvedAxes.filter((a) => a.tier === 'target_gaps').map((a) => a.skill);

  const initialMean = computeMeanAlignment(
    evolvedAxes.map((a) => ({ score: a.initial_score, target: a.target_score })),
  );
  const finalMean = computeMeanAlignment(
    evolvedAxes.map((a) => ({ score: a.current_score, target: a.target_score })),
  );
  const baseAlignment = baseBridge.alignment_percent ?? finalMean;

  const growthDelta = Math.max(0, finalMean - initialMean);
  const alignmentPercent =
    !hasGlobalActivity && !anyDirectSkillSignal
      ? baseAlignment
      : clamp(Math.max(baseAlignment, finalMean, Math.min(100, initialMean + growthDelta)), 0, 100);

  const topTranscriptLesson = transcript?.customLessons?.[0] || null;
  const nextTopic =
    topTranscriptLesson && !baseBridge.latest_signal
      ? {
          title: topTranscriptLesson.title,
          focus_skill: topTranscriptLesson.focusSkill,
          reason: topTranscriptLesson.objective,
          suggested_duration_minutes: topTranscriptLesson.suggestedDurationMinutes || 45,
          agenda: [
            `Review transcript context (${transcript?.strongSkills.slice(0, 2).join(', ') || 'baseline'}) (10m)`,
            `Focused deep-dive on ${topTranscriptLesson.focusSkill} (25m)`,
            `Allot follow-up milestone & confirm next sync (10m)`,
          ],
        }
      : baseBridge.next_topic;

  return {
    ...baseBridge,
    axes: evolvedAxes,
    initial_alignment_percent: initialMean,
    alignment_percent: alignmentPercent,
    next_topic: nextTopic,
    counts: {
      shared_core: sharedCore.length,
      bridged: bridged.length,
      in_progress: inProgress.length,
      target_gaps: targetGaps.length,
      mentor_stack_total:
        baseBridge.counts?.mentor_stack_total ||
        Math.max(evolvedAxes.length, sharedCore.length + bridged.length + inProgress.length + targetGaps.length),
    },
    rings: {
      shared_core: sharedCore,
      bridged,
      in_progress: inProgress,
      target_gaps: targetGaps,
    },
  };
}

export function getSessionCompletionSummary(
  sessions: MentorshipSessionItem[],
  summary?: { total?: number; completed?: number } | null,
): { concludedCount: number; totalCount: number; isComplete: boolean } {
  const active = sessions.filter((s) => s.status !== 'cancelled' && s.status !== 'no_show');
  if (active.length > 0) {
    const concludedCount = active.filter((s) => isConcludedSession(s)).length;
    const totalCount = active.length;
    return {
      concludedCount,
      totalCount,
      isComplete: totalCount > 0 && concludedCount >= totalCount,
    };
  }
  const totalCount = summary?.total ?? 0;
  const concludedCount = summary?.completed ?? 0;
  return {
    concludedCount,
    totalCount,
    isComplete: totalCount > 0 && concludedCount >= totalCount,
  };
}

export function extractMentorshipFeedbacks(
  sessions: MentorshipSessionItem[],
  progressEntries: ProgressEntry[] = [],
): MentorshipFeedbackEntry[] {
  const items: MentorshipFeedbackEntry[] = [];

  for (const sess of sessions) {
    if (sess.status === 'cancelled' || sess.status === 'no_show') continue;
    const primary = (sess.mentor_feedback || '').trim();
    const rawNotes = (sess.notes || sess.discussion_summary || '').trim();
    const isReschedOnlyNote =
      !primary &&
      !(sess.discussion_summary || '').trim() &&
      /^\s*rescheduled\b/i.test(rawNotes);
    const notes = isReschedOnlyNote ? '' : rawNotes;
    if (!primary && !notes && (!sess.action_items || sess.action_items.length === 0)) {
      continue;
    }
    const feedbackText =
      primary ||
      notes ||
      `Action items recorded: ${(sess.action_items || []).join('; ')}`;
    const secondaryText = primary && notes && notes !== primary ? notes : null;
    items.push({
      id: `sess-${sess.id}`,
      dateIso: getSessionEffectiveDateIso(sess),
      title: sess.topic || 'Mentorship Session',
      source: primary ? 'session_feedback' : 'session_note',
      durationMinutes: sess.duration_minutes ?? null,
      feedbackText,
      secondaryText,
    });
  }

  for (const entry of progressEntries) {
    if (
      !entry.overall_progress ||
      isFinalMentorshipReportEntry(entry) ||
      isTranscriptProgressEntry(entry) ||
      isWorkspaceSyncEntry(entry)
    ) {
      continue;
    }
    const achieved = (entry.goals_achieved || '').trim();
    const rec = stripReportSnapshot(entry.recommendation || '').trim();
    if (!achieved && !rec) continue;
    items.push({
      id: `prog-${entry.id}`,
      dateIso: entry.created_at ?? null,
      title: entry.goal_title || 'Interim Progress Report',
      source: 'progress_report',
      overallProgress: entry.overall_progress,
      feedbackText: achieved || rec,
      secondaryText: achieved && rec && rec !== achieved ? rec : null,
    });
  }

  return items.sort(
    (a, b) =>
      new Date(a.dateIso || 0).getTime() - new Date(b.dateIso || 0).getTime(),
  );
}

export function stripReportSnapshot(raw?: string | null): string {
  if (!raw) return '';
  const idx = raw.indexOf(SNAPSHOT_START);
  if (idx === -1) return raw;
  const endIdx = raw.indexOf(SNAPSHOT_END, idx);
  if (endIdx === -1) return raw.slice(0, idx).trim();
  const before = raw.slice(0, idx).trim();
  const after = raw.slice(endIdx + SNAPSHOT_END.length).trim();
  return [before, after].filter(Boolean).join('\n\n').trim();
}

export function encodeFinalReportRecommendation(
  humanText: string,
  payload: {
    initialAlignment: number;
    finalAlignment: number;
    totalSessions: number;
    concludedSessions: number;
    axes: SkillEvolutionAxis[];
    extraNote?: string | null;
  },
): string {
  const compactAxes = payload.axes.slice(0, 10).map((a) => [
    a.skill.slice(0, 32),
    Math.round(clamp(a.initial_score, 0.05, 1) * 100),
    Math.round(clamp(a.current_score, 0.05, 1) * 100),
    Math.round(clamp(a.target_score, 0.1, 1) * 100),
    a.tier,
  ]);
  const cleanExtra = payload.extraNote?.trim() ? payload.extraNote.trim().slice(0, 280) : undefined;
  const tag = `${SNAPSHOT_START}${JSON.stringify({
    i: payload.initialAlignment,
    f: payload.finalAlignment,
    t: payload.totalSessions,
    c: payload.concludedSessions,
    a: compactAxes,
    ...(cleanExtra ? { n: cleanExtra } : {}),
  })}${SNAPSHOT_END}`;

  const cleanText = humanText.trim() || 'Strong mentorship progress demonstrated across sessions and tasks.';
  const maxHumanLength = Math.max(120, 1960 - tag.length);
  const boundedText =
    cleanText.length > maxHumanLength
      ? `${cleanText.slice(0, maxHumanLength - 1).trim()}…`
      : cleanText;
  return `${boundedText}\n\n${tag}`;
}

export function parseFinalReport(
  entry: ProgressEntry,
  fallbackBridge: SkillBridgeResponse | null,
  sessions: MentorshipSessionItem[],
  progressEntries: ProgressEntry[],
): ParsedFinalReport {
  const rawRec = entry.recommendation || entry.notes || '';
  const start = rawRec.indexOf(SNAPSHOT_START);
  const end = start >= 0 ? rawRec.indexOf(SNAPSHOT_END, start) : -1;

  const computed = computeDynamicSkillBridge(fallbackBridge, sessions, progressEntries);
  const sessionSummary = getSessionCompletionSummary(sessions);

  let parsedAxes: SkillEvolutionAxis[] | null = null;
  let initialAlignment = computed?.initial_alignment_percent ?? 0;
  let finalAlignment = computed?.alignment_percent ?? 0;
  let totalSessions = sessionSummary.totalCount;
  let concludedSessions = sessionSummary.concludedCount;
  let extraFeedbackNote: string | null = null;

  if (start >= 0 && end > start) {
    try {
      const jsonStr = rawRec.slice(start + SNAPSHOT_START.length, end);
      const parsed = JSON.parse(jsonStr) as {
        i?: number;
        f?: number;
        t?: number;
        c?: number;
        n?: string;
        a?: [string, number, number, number, string][];
      };
      if (typeof parsed.i === 'number') initialAlignment = parsed.i;
      if (typeof parsed.f === 'number') finalAlignment = parsed.f;
      if (typeof parsed.t === 'number') totalSessions = parsed.t;
      if (typeof parsed.c === 'number') concludedSessions = parsed.c;
      if (typeof parsed.n === 'string' && parsed.n.trim()) extraFeedbackNote = parsed.n.trim();
      if (Array.isArray(parsed.a) && parsed.a.length >= 3) {
        parsedAxes = parsed.a.map(([skill, initPct, finalPct, targetPct, tier]) => ({
          skill: String(skill),
          initial_score: clamp((Number(initPct) || 10) / 100, 0.05, 1),
          current_score: clamp((Number(finalPct) || 10) / 100, 0.05, 1),
          target_score: clamp((Number(targetPct) || 90) / 100, 0.1, 1),
          tier: String(tier || 'target_gaps'),
        }));
      }
    } catch {
      // Fallback to dynamically derived axes below
    }
  }

  return {
    entry,
    reportTitle: (entry.goal_title || 'Final Mentorship Outcome Report').trim(),
    sentAt: entry.created_at ?? null,
    overallProgress: entry.overall_progress || 'on_track',
    goalsAchieved: (entry.goals_achieved || '').trim(),
    recommendation: stripReportSnapshot(rawRec),
    extraFeedbackNote,
    initialAlignment,
    finalAlignment,
    totalSessions,
    concludedSessions,
    axes: parsedAxes || computed?.axes || [],
  };
}

export function getTasksForReport(progressEntries: ProgressEntry[]): DashboardTaskItem[] {
  return mergeProgressTasks(progressEntries, 'Recorded');
}

export type MenteeHistoryCategory = 'task' | 'feedback' | 'reschedule' | 'session';

export interface MenteeHistoryItem {
  id: string;
  category: MenteeHistoryCategory;
  badge: string;
  badgeVariant: 'emerald' | 'yellow' | 'black' | 'red';
  title: string;
  dateIso: string | null;
  subtitle?: string | null;
  detail?: string | null;
  secondaryDetail?: string | null;
}

export function isSessionReschedule(session: MentorshipSessionItem): boolean {
  const notes = session.notes || '';
  return /\brescheduled\b/i.test(notes);
}

/** True when a cancelled session was replaced via reschedule (by explicit tag or matching reschedule note). */
export function isCancelledDueToReschedule(
  session: MentorshipSessionItem,
  allSessions: MentorshipSessionItem[],
): boolean {
  if (isSessionReschedule(session)) return true;
  const cancelNotes = (session.notes || '').trim();
  const cancelMatch = cancelNotes.match(/cancelled(?:\s+by\s+[^:]+)?:\s*(.+)$/i);
  const cancelReason = cancelMatch?.[1]?.trim().toLowerCase();
  if (!cancelReason) return false;
  return allSessions.some((other) => {
    if (other.id === session.id) return false;
    const otherNotes = (other.notes || '').trim();
    const reschedMatch = otherNotes.match(/^\s*rescheduled\s*(?:note:)?\s*(.+)$/i);
    const reschedReason = reschedMatch?.[1]?.trim().toLowerCase();
    return Boolean(reschedReason && reschedReason === cancelReason);
  });
}

export function buildMenteeHistory(
  sessions: MentorshipSessionItem[],
  progressEntries: ProgressEntry[],
): {
  items: MenteeHistoryItem[];
  tasks: DashboardTaskItem[];
  feedbacks: MentorshipFeedbackEntry[];
  rescheduleOrCancelledCount: number;
} {
  const tasks = mergeProgressTasks(progressEntries, 'Ongoing');
  const feedbacks = extractMentorshipFeedbacks(sessions, progressEntries);
  const items: MenteeHistoryItem[] = [];
  let rescheduleOrCancelledCount = 0;

  for (const sess of sessions) {
    const notesText = (sess.notes || sess.discussion_summary || '').trim();
    const feedbackText = (sess.mentor_feedback || '').trim();
    const effectiveIso = getSessionEffectiveDateIso(sess) || sess.scheduled_at || sess.created_at || null;
    const durSuffix = sess.duration_minutes ? `${sess.duration_minutes}m` : null;

    if (sess.status === 'cancelled' || sess.status === 'no_show') {
      rescheduleOrCancelledCount += 1;
      const isResched = sess.status === 'cancelled' && isCancelledDueToReschedule(sess, sessions);
      items.push({
        id: `hist-sess-${sess.id}`,
        category: 'reschedule',
        badge: sess.status === 'no_show' ? 'No Show' : isResched ? 'Rescheduled' : 'Cancelled',
        badgeVariant: sess.status === 'no_show' ? 'yellow' : isResched ? 'black' : 'red',
        title: sess.topic || 'Mentorship Session',
        dateIso: sess.scheduled_at || sess.created_at || null,
        subtitle: durSuffix ? `Original slot · ${durSuffix}` : 'Original scheduled slot',
        detail: notesText || (isResched ? 'Rescheduled to a new time.' : 'Session cancelled.'),
      });
      continue;
    }

    const concluded = isConcludedSession(sess);
    const confirmedOnly = isConfirmedScheduledSession(sess);
    const { differsFromScheduled, scheduledIso } = getConcludedTiming(sess);
    const reschedCreated = isSessionReschedule(sess);
    if (reschedCreated) {
      rescheduleOrCancelledCount += 1;
    }

    items.push({
      id: `hist-sess-${sess.id}`,
      category: reschedCreated ? 'reschedule' : 'session',
      badge: concluded ? 'Concluded' : confirmedOnly ? 'Confirmed' : 'Scheduled',
      badgeVariant: concluded || confirmedOnly ? 'emerald' : 'yellow',
      title: sess.topic || 'Mentorship Session',
      dateIso: effectiveIso,
      subtitle: [
        durSuffix,
        differsFromScheduled && scheduledIso
          ? `Originally scheduled: ${new Date(scheduledIso).toLocaleDateString()}`
          : null,
      ]
        .filter(Boolean)
        .join(' · ') || null,
      detail: feedbackText || notesText || null,
      secondaryDetail: feedbackText && notesText && notesText !== feedbackText ? notesText : null,
    });
  }

  for (const fb of feedbacks) {
    if (fb.source === 'progress_report') {
      items.push({
        id: `hist-${fb.id}`,
        category: 'feedback',
        badge: 'Progress Report',
        badgeVariant: 'emerald',
        title: fb.title,
        dateIso: fb.dateIso,
        detail: fb.feedbackText,
        secondaryDetail: fb.secondaryText,
      });
    } else {
      items.push({
        id: `hist-${fb.id}`,
        category: 'feedback',
        badge: fb.source === 'session_feedback' ? 'Session Feedback' : 'Session Note',
        badgeVariant: 'emerald',
        title: fb.title,
        dateIso: fb.dateIso,
        subtitle: fb.durationMinutes ? `${fb.durationMinutes}m` : null,
        detail: fb.feedbackText,
        secondaryDetail: fb.secondaryText,
      });
    }
  }

  const latestDateByGoal = new Map<string, string | null>();
  for (const entry of progressEntries) {
    if (
      entry.overall_progress ||
      isFinalMentorshipReportEntry(entry) ||
      isTranscriptProgressEntry(entry) ||
      isWorkspaceSyncEntry(entry)
    ) {
      continue;
    }
    const key = (entry.goal_title || entry.milestone || 'Mentorship Milestone').trim().toLowerCase();
    if (!latestDateByGoal.has(key) || entry.task_completed) {
      latestDateByGoal.set(key, entry.created_at ?? null);
    }
  }

  for (const task of tasks) {
    items.push({
      id: `hist-task-${task.id}`,
      category: 'task',
      badge: task.done ? 'Task Completed' : 'Task Allotted',
      badgeVariant: task.done ? 'emerald' : 'yellow',
      title: task.title,
      dateIso: latestDateByGoal.get(task.title.toLowerCase()) ?? null,
      subtitle: [
        task.category,
        task.due && task.due !== 'Ongoing' && task.due !== 'Current Cycle' ? task.due : null,
      ]
        .filter(Boolean)
        .join(' · ') || null,
    });
  }

  for (const entry of progressEntries) {
    if (!isFinalMentorshipReportEntry(entry)) continue;
    items.push({
      id: `hist-final-${entry.id}`,
      category: 'feedback',
      badge: 'Final Report Sent',
      badgeVariant: 'emerald',
      title: entry.goal_title || 'Final Mentorship Outcome Report',
      dateIso: entry.created_at ?? null,
      detail: (entry.goals_achieved || '').trim() || null,
      secondaryDetail: stripReportSnapshot(entry.recommendation || '').trim() || null,
    });
  }

  items.sort(
    (a, b) =>
      new Date(b.dateIso || 0).getTime() - new Date(a.dateIso || 0).getTime(),
  );

  return {
    items,
    tasks,
    feedbacks,
    rescheduleOrCancelledCount,
  };
}

import type { MentorshipSessionItem } from '@/api/mentorships';

export function isConcludedSession(session: MentorshipSessionItem): boolean {
  return session.status === 'completed';
}

export function getSessionEffectiveDateIso(session: MentorshipSessionItem): string | null {
  if (isConcludedSession(session)) {
    return session.completed_at || session.mentor_confirmed_at || session.scheduled_at || null;
  }
  return session.scheduled_at || null;
}

export function getConcludedTiming(session: MentorshipSessionItem): {
  concludedIso: string | null;
  scheduledIso: string | null;
  differsFromScheduled: boolean;
} {
  const scheduledIso = session.scheduled_at ?? null;
  if (!isConcludedSession(session)) {
    return { concludedIso: null, scheduledIso, differsFromScheduled: false };
  }
  const concludedIso =
    session.completed_at ||
    session.mentor_confirmed_at ||
    session.scheduled_at ||
    null;
  if (!concludedIso || !scheduledIso) {
    return { concludedIso, scheduledIso, differsFromScheduled: false };
  }
  const concludedMs = new Date(concludedIso).getTime();
  const scheduledMs = new Date(scheduledIso).getTime();
  const differsFromScheduled =
    !Number.isNaN(concludedMs) &&
    !Number.isNaN(scheduledMs) &&
    Math.abs(concludedMs - scheduledMs) >= 5 * 60 * 1000;
  return { concludedIso, scheduledIso, differsFromScheduled };
}

export function isConfirmedScheduledSession(session: MentorshipSessionItem): boolean {
  return (
    session.status === 'scheduled' &&
    Boolean(session.mentor_confirmed || session.student_confirmed)
  );
}

/** True when a session has concluded or its scheduled start time is in the past. */
export function isPastOrConcludedSession(
  session: MentorshipSessionItem,
  nowMs = Date.now(),
): boolean {
  if (session.status === 'cancelled' || session.status === 'no_show') return false;
  if (isConcludedSession(session)) return true;
  if (!session.scheduled_at) return false;
  const scheduledMs = new Date(session.scheduled_at).getTime();
  return !Number.isNaN(scheduledMs) && scheduledMs <= nowMs;
}

/** True when the mentor has already filled post-session feedback or summary notes. */
export function hasMentorPostSessionFeedback(session: MentorshipSessionItem): boolean {
  const feedback = (session.mentor_feedback || session.discussion_summary || '').trim();
  if (feedback) return true;
  const notes = (session.notes || '').trim();
  return Boolean(notes) && !/^\s*rescheduled\b/i.test(notes);
}

/** True when a past or concluded session is still missing mentor post-session feedback. */
export function needsMentorPostSessionFeedback(
  session: MentorshipSessionItem,
  nowMs = Date.now(),
): boolean {
  return isPastOrConcludedSession(session, nowMs) && !hasMentorPostSessionFeedback(session);
}

/** Returns the ID of the latest past/concluded session for a mentee, or null if none exist. */
export function getLatestPastSessionId(
  sessions: MentorshipSessionItem[],
  nowMs = Date.now(),
): string | null {
  const past = sessions
    .filter((s) => isPastOrConcludedSession(s, nowMs))
    .slice()
    .sort(
      (a, b) =>
        new Date(getSessionEffectiveDateIso(b) || 0).getTime() -
        new Date(getSessionEffectiveDateIso(a) || 0).getTime(),
    );
  return past[0]?.id ?? null;
}

/**
 * Determines whether a mentor can open the post-session feedback form for a session:
 * - Never allowed for future sessions.
 * - Allowed if post-session feedback has not been filled yet.
 * - Editing already-filled feedback is only allowed for the latest past session from the Mentees section.
 */
export function canMentorOpenPostSessionFeedback(
  session: MentorshipSessionItem,
  options: {
    allowEditLatest: boolean;
    latestPastSessionId?: string | null;
    nowMs?: number;
  },
): boolean {
  const nowMs = options.nowMs ?? Date.now();
  if (!isPastOrConcludedSession(session, nowMs)) return false;
  if (!hasMentorPostSessionFeedback(session)) return true;
  return Boolean(
    options.allowEditLatest &&
      options.latestPastSessionId &&
      session.id === options.latestPastSessionId,
  );
}

/** 2 days in milliseconds (Join Session button unlocks 2 days before start time). */
export const JOIN_SESSION_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * Returns when the 2-day Join Session window opens (start of the local calendar
 * day 2 days before the session), or null if not applicable.
 */
export function getJoinWindowUnlockDate(
  session: MentorshipSessionItem | null | undefined,
): Date | null {
  if (!session || session.status !== 'scheduled' || !session.scheduled_at) return null;
  const start = new Date(session.scheduled_at);
  const startMs = start.getTime();
  if (Number.isNaN(startMs)) return null;
  const dayStartMinusTwo = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() - 2,
    0,
    0,
    0,
    0,
  );
  return dayStartMinusTwo.getTime() <= startMs - JOIN_SESSION_WINDOW_MS
    ? dayStartMinusTwo
    : new Date(startMs - JOIN_SESSION_WINDOW_MS);
}

/**
 * True when a scheduled session is within 2 calendar days before its start date
 * (or currently ongoing), so Join Session becomes visible on the dashboard
 * in case the mentor prepones the call.
 */
export function isJoinSessionWindowOpen(
  session: MentorshipSessionItem | null | undefined,
  nowMs = Date.now(),
): boolean {
  if (!session || session.status !== 'scheduled' || !session.scheduled_at) return false;
  const startMs = new Date(session.scheduled_at).getTime();
  if (Number.isNaN(startMs)) return false;
  const unlockDate = getJoinWindowUnlockDate(session);
  const unlockMs = unlockDate ? unlockDate.getTime() : startMs - JOIN_SESSION_WINDOW_MS;
  const durationMs = Math.max(session.duration_minutes || 60, 120) * 60 * 1000;
  return nowMs >= unlockMs && nowMs <= startMs + durationMs;
}

/** True when a scheduled session is still upcoming/planned and can be rescheduled or cancelled. */
export function isUpcomingPlannedSession(
  session: MentorshipSessionItem,
  nowMs = Date.now(),
): boolean {
  if (session.status !== 'scheduled') return false;
  if (session.mentor_confirmed || session.student_confirmed) return false;
  if (!session.scheduled_at) return true;
  const scheduledMs = new Date(session.scheduled_at).getTime();
  return Number.isNaN(scheduledMs) || scheduledMs >= nowMs - 15 * 60 * 1000;
}

export function getSessionDisplayStatus(session: MentorshipSessionItem): {
  label: string;
  badgeClass: string;
} {
  if (session.status === 'completed') {
    return { label: 'Concluded', badgeClass: 'badge-emerald' };
  }
  if (session.status === 'cancelled' || session.status === 'no_show') {
    return { label: session.status === 'no_show' ? 'No Show' : 'Cancelled', badgeClass: 'badge-black' };
  }
  if (session.mentor_confirmed && !session.student_confirmed) {
    return { label: 'Confirmed Scheduled', badgeClass: 'badge-emerald' };
  }
  if (session.student_confirmed && !session.mentor_confirmed) {
    return { label: 'Student Confirmed', badgeClass: 'badge-yellow' };
  }
  return { label: 'Scheduled', badgeClass: 'badge-yellow' };
}

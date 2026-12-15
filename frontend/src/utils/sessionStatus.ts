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

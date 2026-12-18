import type { MentorshipSessionItem } from '@/api/mentorships';
import type { AppNotification } from '@/api/notifications';
import { formatDateTime } from './format';
import { isCancelledDueToReschedule, isSessionReschedule } from './mentorshipReport';

export interface StudentSessionAlert {
  id: string;
  backendNotificationId?: string;
  kind: 'cancelled' | 'rescheduled' | 'scheduled' | 'attendance' | 'no_show';
  title: string;
  message: string;
  timestampIso?: string | null;
  linkTo: string;
}

function cleanReasonFromNotes(raw?: string | null): string {
  const text = (raw || '').trim();
  if (!text) return '';
  const cancelMatch = text.match(/cancelled(?:\s+by\s+[^:]+)?:\s*(.+)$/i);
  if (cancelMatch?.[1]) return cancelMatch[1].trim();
  const reschedMatch = text.match(/rescheduled\s*(?:note|to)?\s*:?\s*(.+)$/i);
  if (reschedMatch?.[1]) return reschedMatch[1].trim();
  return text;
}

function findMatchingRescheduledSlot(
  cancelledSess: MentorshipSessionItem,
  sessions: MentorshipSessionItem[],
): MentorshipSessionItem | null {
  const reason = cleanReasonFromNotes(cancelledSess.notes).toLowerCase();
  const candidates = sessions.filter(
    (s) => s.id !== cancelledSess.id && s.status !== 'cancelled' && s.status !== 'no_show',
  );
  if (reason) {
    const byReason = candidates.find((s) =>
      (s.notes || '').toLowerCase().includes(reason),
    );
    if (byReason) return byReason;
  }
  const byTopicAndFlag = candidates.find(
    (s) =>
      isSessionReschedule(s) &&
      (s.topic || '').trim().toLowerCase() === (cancelledSess.topic || '').trim().toLowerCase(),
  );
  return byTopicAndFlag || null;
}

/**
 * Builds deduplicated session change alerts for students (cancellations,
 * reschedules, new/preponed sessions, no-shows, and unread backend alerts).
 */
export const DISMISSED_ALERTS_STORAGE_PREFIX = 'mentorlink.student.dismissed_alerts.';

export function loadDismissedSessionAlertIds(scopeId?: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(
      `${DISMISSED_ALERTS_STORAGE_PREFIX}${scopeId || 'default'}`,
    );
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function saveDismissedSessionAlertIds(scopeId: string | undefined, ids: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${DISMISSED_ALERTS_STORAGE_PREFIX}${scopeId || 'default'}`,
      JSON.stringify(Array.from(ids)),
    );
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function buildStudentSessionAlerts(
  sessions: MentorshipSessionItem[],
  notifications: AppNotification[] = [],
): StudentSessionAlert[] {
  const alerts: StudentSessionAlert[] = [];
  const hasUnreadCancel = notifications.some(
    (n) => !n.is_read && n.event === 'mentorship.session.cancel',
  );
  const hasUnreadSchedule = notifications.some(
    (n) =>
      !n.is_read &&
      (n.event === 'mentorship.session.schedule' || n.event === 'mentorship.session.reschedule'),
  );

  for (const n of notifications) {
    if (n.is_read) continue;
    const ev = (n.event || '').toLowerCase();
    if (!ev.includes('session')) continue;

    let kind: StudentSessionAlert['kind'] = 'scheduled';
    let title = n.title || 'Session Update';
    const textCombined = `${n.title} ${n.body}`.toLowerCase();

    if (ev.includes('cancel')) {
      const hasReschedCancel = sessions.some(
        (s) =>
          s.status === 'cancelled' &&
          isCancelledDueToReschedule(s, sessions) &&
          (!s.topic || textCombined.includes(s.topic.toLowerCase())),
      );
      if (textCombined.includes('resched') || hasReschedCancel) {
        kind = 'rescheduled';
        title = 'Session Rescheduled';
      } else {
        kind = 'cancelled';
        title = 'Session Cancelled';
      }
    } else if (ev.includes('attendance')) {
      kind = 'attendance';
    } else if (textCombined.includes('resched')) {
      kind = 'rescheduled';
      title = 'Session Rescheduled';
    } else if (textCombined.includes('prepon')) {
      kind = 'rescheduled';
      title = 'Session Preponed';
    }

    alerts.push({
      id: `notif-${n.id}`,
      backendNotificationId: n.id,
      kind,
      title,
      message: n.body || n.title,
      timestampIso: n.created_at,
      linkTo: n.link || '/dashboard/student/mentorship',
    });
  }

  const coveredNewSlotIds = new Set<string>();

  for (const sess of sessions) {
    if (sess.status === 'cancelled') {
      const isResched = isCancelledDueToReschedule(sess, sessions);
      const pairedNew = isResched ? findMatchingRescheduledSlot(sess, sessions) : null;
      if (pairedNew) coveredNewSlotIds.add(pairedNew.id);

      // Skip redundant derived alert if an unread backend cancellation notification already covers it.
      if (hasUnreadCancel && (!pairedNew || hasUnreadSchedule)) continue;

      const reason = cleanReasonFromNotes(sess.notes);
      const oldWhen = sess.scheduled_at ? formatDateTime(sess.scheduled_at) : 'earlier slot';
      const newWhen = pairedNew?.scheduled_at ? formatDateTime(pairedNew.scheduled_at) : null;

      alerts.push({
        id: isResched
          ? `derived-resched-${sess.id}${pairedNew ? `-${pairedNew.id}` : ''}`
          : `derived-cancel-${sess.id}`,
        kind: isResched ? 'rescheduled' : 'cancelled',
        title: isResched ? 'Session Rescheduled' : 'Session Cancelled',
        message: isResched
          ? `"${sess.topic || 'Mentorship Session'}" (originally ${oldWhen}) was rescheduled${newWhen ? ` to ${newWhen}` : ''}.${reason && !reason.toLowerCase().startsWith('rescheduled to') ? ` Note: ${reason}` : ''}`
          : `"${sess.topic || 'Mentorship Session'}" planned for ${oldWhen} was cancelled by your mentor.${reason ? ` Reason: ${reason}` : ''}`,
        timestampIso: pairedNew?.scheduled_at || sess.scheduled_at || sess.created_at,
        linkTo: '/dashboard/student/mentorship#schedule-calendar',
      });
    } else if (sess.status === 'no_show') {
      const when = sess.scheduled_at ? formatDateTime(sess.scheduled_at) : '';
      alerts.push({
        id: `derived-noshow-${sess.id}`,
        kind: 'no_show',
        title: 'Session Marked No-Show',
        message: `"${sess.topic || 'Mentorship Session'}"${when ? ` (${when})` : ''} was marked as missed / no-show.`,
        timestampIso: sess.scheduled_at || sess.created_at,
        linkTo: '/dashboard/student/mentorship',
      });
    }
  }

  for (const sess of sessions) {
    if (
      sess.status === 'scheduled' &&
      isSessionReschedule(sess) &&
      !coveredNewSlotIds.has(sess.id) &&
      !hasUnreadSchedule
    ) {
      const when = sess.scheduled_at ? formatDateTime(sess.scheduled_at) : 'a new time';
      alerts.push({
        id: `derived-resched-slot-${sess.id}`,
        kind: 'rescheduled',
        title: 'Session Rescheduled',
        message: `"${sess.topic || 'Mentorship Session'}" was scheduled for ${when}.`,
        timestampIso: sess.scheduled_at || sess.created_at,
        linkTo: '/dashboard/student/mentorship#schedule-calendar',
      });
    }
  }

  return alerts;
}

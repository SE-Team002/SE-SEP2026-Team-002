import { mentorsApi } from '@/api/mentors';
import { messagesApi } from '@/api/messages';
import { mentorshipsApi, type MentorshipSessionItem, type ProgressEntry } from '@/api/mentorships';
import { studentsApi } from '@/api/students';
import type { NotificationItem } from '@/components/layout/NotificationDropdown';
import type { Message } from '@/types';
import { mergeProgressTasks } from '@/utils/progressTasks';
import { needsMentorPostSessionFeedback } from '@/utils/sessionStatus';
import { parseSyncWorkspaceEntries } from '@/utils/syncBriefArtifacts';

export const MESSAGES_REFRESH_EVENT = 'mentorlink:messages-refresh';
export const NOTIFICATIONS_REFRESH_EVENT = 'mentorlink:notifications-refresh';

export function triggerMessagesRefresh() {
  window.dispatchEvent(new Event(MESSAGES_REFRESH_EVENT));
}

export function triggerNotificationsRefresh() {
  window.dispatchEvent(new Event(NOTIFICATIONS_REFRESH_EVENT));
}

export interface UnreadThreadSummary {
  relationshipId: string;
  peerName: string;
  unreadCount: number;
  latestMessage: Message;
}

export interface UnreadMessagesSummary {
  totalUnread: number;
  threads: UnreadThreadSummary[];
}

export async function fetchUnreadMessagesSummary(
  userId?: string,
  role?: string,
): Promise<UnreadMessagesSummary> {
  if (!userId || (role !== 'student' && role !== 'mentor')) {
    return { totalUnread: 0, threads: [] };
  }

  try {
    if (role === 'student') {
      const data = await studentsApi.getMeMentorship().catch(() => null);
      const relId = data?.relationship?.id ? String(data.relationship.id) : null;
      if (!relId) return { totalUnread: 0, threads: [] };
      const mentorName = String(data?.mentor?.display_name || 'Your Mentor');
      const msgs = await messagesApi.getMessages(relId).catch(() => []);
      const unread = Array.isArray(msgs)
        ? msgs.filter((m) => m.sender_id !== userId && !m.read_at)
        : [];
      if (unread.length === 0) return { totalUnread: 0, threads: [] };
      return {
        totalUnread: unread.length,
        threads: [
          {
            relationshipId: relId,
            peerName: mentorName,
            unreadCount: unread.length,
            latestMessage: unread[unread.length - 1],
          },
        ],
      };
    }

    const mentees = await mentorsApi.getMeMentees().catch(() => []);
    if (!Array.isArray(mentees) || mentees.length === 0) {
      return { totalUnread: 0, threads: [] };
    }

    const results = await Promise.all(
      mentees.map(async (item) => {
        const relId = item.relationship.id;
        const peerName = item.student?.display_name || 'Mentee';
        const msgs = await messagesApi.getMessages(relId).catch(() => []);
        const unread = Array.isArray(msgs)
          ? msgs.filter((m) => m.sender_id !== userId && !m.read_at)
          : [];
        if (unread.length === 0) return null;
        return {
          relationshipId: relId,
          peerName,
          unreadCount: unread.length,
          latestMessage: unread[unread.length - 1],
        };
      }),
    );

    const threads = results.filter((t): t is UnreadThreadSummary => t !== null);
    const totalUnread = threads.reduce((sum, t) => sum + t.unreadCount, 0);
    return { totalUnread, threads };
  } catch {
    return { totalUnread: 0, threads: [] };
  }
}

const READ_STORAGE_PREFIX = 'mentorlink:live-notif-read:';
const DISMISSED_STORAGE_PREFIX = 'mentorlink:live-notif-dismissed:';

export function loadIdSet(prefix: string, userId?: string): Set<string> {
  if (!userId || typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(`${prefix}${userId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function saveIdSet(prefix: string, userId: string | undefined, ids: Set<string>) {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${prefix}${userId}`, JSON.stringify(Array.from(ids).slice(-200)));
  } catch {
    // ignore storage quota errors
  }
}

export function markLiveNotificationRead(userId: string | undefined, id: string) {
  const set = loadIdSet(READ_STORAGE_PREFIX, userId);
  set.add(id);
  saveIdSet(READ_STORAGE_PREFIX, userId, set);
}

export function dismissLiveNotification(userId: string | undefined, id: string) {
  const set = loadIdSet(DISMISSED_STORAGE_PREFIX, userId);
  set.add(id);
  saveIdSet(DISMISSED_STORAGE_PREFIX, userId, set);
}

export function markAllLiveNotificationsRead(userId: string | undefined, ids: string[]) {
  const set = loadIdSet(READ_STORAGE_PREFIX, userId);
  ids.forEach((id) => set.add(id));
  saveIdSet(READ_STORAGE_PREFIX, userId, set);
}

export function clearAllLiveNotifications(userId: string | undefined, ids: string[]) {
  const set = loadIdSet(DISMISSED_STORAGE_PREFIX, userId);
  ids.forEach((id) => set.add(id));
  saveIdSet(DISMISSED_STORAGE_PREFIX, userId, set);
}

function makeLiveItem(
  id: string,
  readIds: Set<string>,
  dismissedIds: Set<string>,
  item: Omit<NotificationItem, 'id' | 'read'>,
): NotificationItem | null {
  if (dismissedIds.has(id)) return null;
  return {
    id,
    read: readIds.has(id),
    ...item,
  };
}

function needsStudentAttendance(session: MentorshipSessionItem): boolean {
  return (
    (session.status === 'completed' || session.mentor_confirmed === true) &&
    session.student_confirmed !== true &&
    session.status !== 'cancelled'
  );
}

export async function fetchLiveActionNotifications(
  userId?: string,
  role?: string,
): Promise<NotificationItem[]> {
  if (!userId || (role !== 'student' && role !== 'mentor')) return [];

  const readIds = loadIdSet(READ_STORAGE_PREFIX, userId);
  const dismissedIds = loadIdSet(DISMISSED_STORAGE_PREFIX, userId);
  const items: NotificationItem[] = [];

  const unreadSummary = await fetchUnreadMessagesSummary(userId, role);
  for (const thread of unreadSummary.threads) {
    const bodyText = thread.latestMessage.body?.trim()
      ? thread.latestMessage.body.trim()
      : thread.latestMessage.attachment_name
        ? `Sent an attachment: ${thread.latestMessage.attachment_name}`
        : 'Sent you a message';
    const item = makeLiveItem(
      `live-msg-${thread.relationshipId}-${thread.latestMessage.id}`,
      readIds,
      dismissedIds,
      {
        title: `New message from ${thread.peerName}`,
        description:
          thread.unreadCount > 1
            ? `(${thread.unreadCount} unread) ${bodyText}`
            : bodyText,
        time: 'new',
        type: 'message',
        link:
          role === 'mentor'
            ? `/dashboard/mentor/messages?mentee=${thread.relationshipId}`
            : '/dashboard/student/messages',
      },
    );
    if (item) items.push(item);
  }

  if (role === 'student') {
    const data = await studentsApi.getMeMentorship().catch(() => null);
    const relId = data?.relationship?.id ? String(data.relationship.id) : null;
    if (!relId) return items;

    const [sessions, progress] = await Promise.all([
      mentorshipsApi.getSessions(relId).catch(() => [] as MentorshipSessionItem[]),
      mentorshipsApi.getProgress(relId).catch(() => [] as ProgressEntry[]),
    ]);

    for (const s of sessions.filter(needsStudentAttendance).slice(0, 3)) {
      const item = makeLiveItem(`live-stu-att-${s.id}`, readIds, dismissedIds, {
        title: 'Pending attendance confirmation',
        description: `Confirm attendance for "${s.topic || 'Mentorship Sync'}"`,
        time: 'action',
        type: 'session',
        link: '/dashboard/student/dashboard',
      });
      if (item) items.push(item);
    }

    const pendingTasks = mergeProgressTasks(progress).filter((t) => !t.done);
    for (const task of pendingTasks.slice(0, 3)) {
      const item = makeLiveItem(`live-stu-task-${task.id}`, readIds, dismissedIds, {
        title: 'Allotted task pending',
        description: task.title,
        time: 'task',
        type: 'task',
        link: '/dashboard/student/dashboard',
      });
      if (item) items.push(item);
    }

    const workspace = parseSyncWorkspaceEntries(progress);
    const latestGuide = workspace.artifacts.find(
      (a) => a.kind === 'resource' && a.addedByRole === 'mentor',
    );
    if (latestGuide) {
      const item = makeLiveItem(`live-stu-guide-${latestGuide.id}`, readIds, dismissedIds, {
        title: 'Study guide shared by mentor',
        description: latestGuide.title,
        time: 'guide',
        type: 'task',
        link: '/dashboard/student/mentorship#shared-history',
      });
      if (item) items.push(item);
    }

    const latestChecked = workspace.artifacts.find((a) => a.kind === 'proof' && a.reviewed);
    if (latestChecked) {
      const item = makeLiveItem(`live-stu-checked-${latestChecked.id}`, readIds, dismissedIds, {
        title: 'Shared work checked by mentor',
        description: latestChecked.mentorNote
          ? `${latestChecked.title} — ${latestChecked.mentorNote}`
          : latestChecked.title,
        time: 'checked',
        type: 'task',
        link: '/dashboard/student/mentorship#shared-history',
      });
      if (item) items.push(item);
    }

    const latestRepliedPulse = workspace.pulses.find((p) => Boolean(p.mentorAckNote));
    if (latestRepliedPulse) {
      const item = makeLiveItem(
        `live-stu-ack-${latestRepliedPulse.id}`,
        readIds,
        dismissedIds,
        {
          title: 'Mentor replied to your Session Prep',
          description: latestRepliedPulse.mentorAckNote || latestRepliedPulse.question,
          time: 'reply',
          type: 'message',
          link: '/dashboard/student/mentorship#shared-history',
        },
      );
      if (item) items.push(item);
    }

    return items;
  }

  // Mentor notifications
  const [mentees, reqs, allotments] = await Promise.all([
    mentorsApi.getMeMentees().catch(() => []),
    mentorsApi.getMeRequests().catch(() => []),
    mentorsApi.getAllotments().catch(() => []),
  ]);

  const pendingReqs = Array.isArray(reqs)
    ? reqs.filter((r) => ['pending', 'pending_mentor'].includes(r.status)).length
    : 0;
  const pendingAllots = Array.isArray(allotments) ? allotments.length : 0;
  if (pendingReqs + pendingAllots > 0) {
    const item = makeLiveItem(
      `live-mentor-allot-${pendingReqs}-${pendingAllots}`,
      readIds,
      dismissedIds,
      {
        title: 'Pending mentorship allotment',
        description: `${pendingReqs + pendingAllots} request${pendingReqs + pendingAllots === 1 ? '' : 's'} awaiting your response.`,
        time: 'action',
        type: 'allotment',
        link: '/dashboard/mentor/requests',
      },
    );
    if (item) items.push(item);
  }

  if (Array.isArray(mentees)) {
    const perMentee = await Promise.all(
      mentees.map(async (m) => {
        const relId = m.relationship.id;
        const name = m.student?.display_name || 'Mentee';
        const [sessions, progress] = await Promise.all([
          mentorshipsApi.getSessions(relId).catch(() => [] as MentorshipSessionItem[]),
          mentorshipsApi.getProgress(relId).catch(() => [] as ProgressEntry[]),
        ]);
        return { relId, name, sessions, progress };
      }),
    );

    for (const { name, sessions, progress } of perMentee) {
      for (const s of sessions.filter(needsMentorPostSessionFeedback).slice(0, 2)) {
        const item = makeLiveItem(`live-mentor-fb-${s.id}`, readIds, dismissedIds, {
          title: `Pending session review · ${name}`,
          description: `Log feedback for "${s.topic || 'Mentorship Sync'}"`,
          time: 'review',
          type: 'session',
          link: '/dashboard/mentor/mentees',
        });
        if (item) items.push(item);
      }

      const workspace = parseSyncWorkspaceEntries(progress);
      for (const proof of workspace.artifacts.filter((a) => a.kind === 'proof' && !a.reviewed).slice(0, 2)) {
        const item = makeLiveItem(`live-mentor-work-${proof.id}`, readIds, dismissedIds, {
          title: `Shared work waiting check · ${name}`,
          description: proof.title,
          time: 'work',
          type: 'task',
          link: '/dashboard/mentor/mentees#shared-history',
        });
        if (item) items.push(item);
      }

      const latestUnrepliedPulse = workspace.pulses.find(
        (p) => p.authorRole === 'student' && !p.mentorAckNote,
      );
      if (latestUnrepliedPulse) {
        const item = makeLiveItem(
          `live-mentor-prep-${latestUnrepliedPulse.id}`,
          readIds,
          dismissedIds,
          {
            title: `Session Prep question · ${name}`,
            description: latestUnrepliedPulse.question,
            time: 'prep',
            type: 'task',
            link: '/dashboard/mentor/dashboard',
          },
        );
        if (item) items.push(item);
      }
    }
  }

  return items;
}

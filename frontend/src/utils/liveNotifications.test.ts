import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mentorsApi } from '@/api/mentors';
import { messagesApi } from '@/api/messages';
import { mentorshipsApi } from '@/api/mentorships';
import { studentsApi } from '@/api/students';
import {
  buildArtifactPinSubmission,
  buildPreCallPulseSubmission,
} from '@/utils/syncBriefArtifacts';
import {
  fetchLiveActionNotifications,
  fetchUnreadMessagesSummary,
  markLiveNotificationRead,
} from './liveNotifications';

describe('liveNotifications', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('computes unread messages and builds student notifications for messages, attendance, allotted tasks, and work/guides', async () => {
    vi.spyOn(studentsApi, 'getMeMentorship').mockResolvedValue({
      relationship: { id: 'rel-1', status: 'active' },
      mentor: { id: 'm1', display_name: 'Dr. Meera Nair' },
      sessions: [],
      pendingAllotment: null,
      pendingMentor: null,
    });
    vi.spyOn(messagesApi, 'getMessages').mockResolvedValue([
      {
        id: 'msg-1',
        relationship_id: 'rel-1',
        sender_id: 'm1',
        body: 'Please check the study guide before Friday.',
        sent_at: '2026-12-19T10:00:00Z',
        read_at: null,
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-1',
        relationship_id: 'rel-1',
        topic: 'System Design Sync',
        status: 'completed',
        mentor_confirmed: true,
        student_confirmed: false,
      },
    ]);
    const guidePayload = buildArtifactPinSubmission({
      kind: 'resource',
      categoryLabel: 'Study Guide',
      title: 'FastAPI Caching Guide',
      url: 'https://example.com/guide',
      addedByRole: 'mentor',
    });
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([
      {
        id: 'task-1',
        relationship_id: 'rel-1',
        goal_title: 'Build SQL Index Benchmark',
        task_completed: false,
        progress_percent: 0,
      },
      {
        id: 'art-1',
        relationship_id: 'rel-1',
        ...guidePayload,
      },
    ]);

    const summary = await fetchUnreadMessagesSummary('stu-1', 'student');
    expect(summary.totalUnread).toBe(1);
    expect(summary.threads[0].peerName).toBe('Dr. Meera Nair');

    const items = await fetchLiveActionNotifications('stu-1', 'student');
    const titles = items.map((i) => i.title);
    expect(titles).toContain('New message from Dr. Meera Nair');
    expect(titles).toContain('Pending attendance confirmation');
    expect(titles).toContain('Allotted task pending');
    expect(titles).toContain('Study guide shared by mentor');

    markLiveNotificationRead('stu-1', items[0].id);
    const updated = await fetchLiveActionNotifications('stu-1', 'student');
    expect(updated[0].read).toBe(true);
  });

  it('builds mentor notifications for unread messages, pending review, shared work, session prep, and allotments', async () => {
    vi.spyOn(mentorsApi, 'getMeMentees').mockResolvedValue([
      {
        relationship: { id: 'rel-2', status: 'active' },
        student: { id: 'stu-2', display_name: 'Rohan Mehta', email: 'rohan@study.iitm.ac.in' },
      },
    ]);
    vi.spyOn(mentorsApi, 'getMeRequests').mockResolvedValue([]);
    vi.spyOn(mentorsApi, 'getAllotments').mockResolvedValue([
      {
        relationship: { id: 'rel-pending', status: 'pending' },
        student: { id: 'stu-3', display_name: 'Asha', email: 'asha@study.iitm.ac.in' },
      },
    ]);
    vi.spyOn(messagesApi, 'getMessages').mockResolvedValue([
      {
        id: 'msg-2',
        relationship_id: 'rel-2',
        sender_id: 'stu-2',
        body: 'Uploaded my PR link!',
        sent_at: '2026-12-19T11:00:00Z',
        read_at: null,
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-2',
        relationship_id: 'rel-2',
        topic: 'Past API Review',
        status: 'completed',
        scheduled_at: '2026-12-10T10:00:00Z',
      },
    ]);
    const workPayload = buildArtifactPinSubmission({
      kind: 'proof',
      categoryLabel: 'Project Link',
      title: 'FastAPI Repo PR',
      url: 'https://github.com/example/pr',
      addedByRole: 'student',
    });
    const prepPayload = buildPreCallPulseSubmission({
      status: 'stuck',
      question: 'How should I structure async DB sessions?',
      authorRole: 'student',
    });
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([
      { id: 'work-1', relationship_id: 'rel-2', ...workPayload },
      { id: 'prep-1', relationship_id: 'rel-2', ...prepPayload },
    ]);

    const items = await fetchLiveActionNotifications('mentor-1', 'mentor');
    const titles = items.map((i) => i.title);
    expect(titles).toContain('New message from Rohan Mehta');
    expect(titles).toContain('Pending mentorship allotment');
    expect(titles).toContain('Pending session review · Rohan Mehta');
    expect(titles).toContain('Shared work waiting check · Rohan Mehta');
    expect(titles).toContain('Session Prep question · Rohan Mehta');
  });
});

import { describe, expect, it } from 'vitest';
import type { MentorshipSessionItem, ProgressEntry, SkillBridgeResponse } from '@/api/mentorships';
import {
  FINAL_REPORT_MILESTONE,
  buildMenteeHistory,
  computeDynamicSkillBridge,
  encodeFinalReportRecommendation,
  extractMentorshipFeedbacks,
  getSessionCompletionSummary,
  parseFinalReport,
  stripReportSnapshot,
} from './mentorshipReport';
import { mergeProgressTasks } from './progressTasks';

const BASE_BRIDGE: SkillBridgeResponse = {
  paired: true,
  relationship_id: 'rel-1',
  student_name: 'Riya Sharma',
  mentor_name: 'Mentor',
  target_role: 'ML Engineer',
  alignment_percent: 45,
  axes: [
    { skill: 'Python', tier: 'shared_core', target_score: 0.9, current_score: 0.7 },
    { skill: 'Docker', tier: 'in_progress', target_score: 0.9, current_score: 0.35 },
    { skill: 'Kubernetes', tier: 'target_gaps', target_score: 0.95, current_score: 0.1 },
  ],
};

describe('mentorshipReport utilities', () => {
  it('updates mentee radar axes and alignment dynamically from allotted tasks and session feedbacks', () => {
    const sessions: MentorshipSessionItem[] = [
      {
        id: 's1',
        relationship_id: 'rel-1',
        topic: 'Kubernetes deployment walkthrough',
        scheduled_at: '2026-12-07T14:00:00Z',
        status: 'completed',
        mentor_confirmed: true,
        student_confirmed: true,
        mentor_feedback: 'Strong improvement implementing Kubernetes health probes and Docker images.',
      },
    ];
    const progressEntries: ProgressEntry[] = [
      {
        id: 't1',
        relationship_id: 'rel-1',
        goal_title: 'Write Kubernetes deployment manifest',
        milestone: 'Infrastructure',
        progress_percent: 100,
        task_completed: true,
      },
      {
        id: 't2',
        relationship_id: 'rel-1',
        goal_title: 'Optimize Docker multistage build',
        milestone: 'Containers',
        progress_percent: 0,
        task_completed: false,
      },
    ];

    const dynamic = computeDynamicSkillBridge(BASE_BRIDGE, sessions, progressEntries);
    expect(dynamic).not.toBeNull();
    expect(dynamic!.alignment_percent).toBeGreaterThan(45);

    const kubeAxis = dynamic!.axes.find((a) => a.skill === 'Kubernetes')!;
    const dockerAxis = dynamic!.axes.find((a) => a.skill === 'Docker')!;
    expect(kubeAxis.initial_score).toBe(0.1);
    expect(kubeAxis.current_score).toBeGreaterThan(0.5);
    expect(kubeAxis.tier).toBe('bridged');
    expect(dockerAxis.current_score).toBeGreaterThan(0.35);
    expect(kubeAxis.evidence?.tasks_completed).toBe(1);
    expect(kubeAxis.evidence?.feedback_mentions).toBe(1);
  });

  it('tracks exact total/total session completion excluding cancelled sessions', () => {
    const partial: MentorshipSessionItem[] = [
      { id: '1', relationship_id: 'r', status: 'completed' },
      { id: '2', relationship_id: 'r', status: 'scheduled' },
      { id: '3', relationship_id: 'r', status: 'cancelled' },
    ];
    expect(getSessionCompletionSummary(partial)).toEqual({
      concludedCount: 1,
      totalCount: 2,
      isComplete: false,
    });

    const complete: MentorshipSessionItem[] = [
      { id: '1', relationship_id: 'r', status: 'completed' },
      { id: '2', relationship_id: 'r', status: 'completed' },
      { id: '3', relationship_id: 'r', status: 'cancelled' },
    ];
    expect(getSessionCompletionSummary(complete)).toEqual({
      concludedCount: 2,
      totalCount: 2,
      isComplete: true,
    });
  });

  it('encodes, parses, and strips final report snapshots without polluting allotted tasks', () => {
    const encoded = encodeFinalReportRecommendation('Keep sharpening system architecture.', {
      initialAlignment: 32,
      finalAlignment: 81,
      totalSessions: 2,
      concludedSessions: 2,
      axes: [
        { skill: 'Python', tier: 'shared_core', initial_score: 0.7, current_score: 0.88, target_score: 0.9 },
        { skill: 'Docker', tier: 'bridged', initial_score: 0.1, current_score: 0.78, target_score: 0.9 },
        { skill: 'Kubernetes', tier: 'in_progress', initial_score: 0.1, current_score: 0.72, target_score: 0.95 },
      ],
    });
    expect(encoded.length).toBeLessThan(2000);
    expect(stripReportSnapshot(encoded)).toBe('Keep sharpening system architecture.');

    const reportEntry: ProgressEntry = {
      id: 'rep-1',
      relationship_id: 'rel-1',
      goal_title: 'Final Mentorship Outcome Report',
      milestone: FINAL_REPORT_MILESTONE,
      overall_progress: 'excellent',
      goals_achieved: 'Completed 2/2 sessions and mastered container workflows.',
      recommendation: encoded,
      created_at: '2026-12-15T06:00:00Z',
    };

    const parsed = parseFinalReport(reportEntry, BASE_BRIDGE, [], [reportEntry]);
    expect(parsed.initialAlignment).toBe(32);
    expect(parsed.finalAlignment).toBe(81);
    expect(parsed.axes).toHaveLength(3);
    expect(parsed.axes[1].initial_score).toBe(0.1);
    expect(parsed.axes[1].current_score).toBe(0.78);
    expect(parsed.recommendation).toBe('Keep sharpening system architecture.');

    // Report rows must not pollute regular allotted tasks
    expect(mergeProgressTasks([reportEntry])).toHaveLength(0);
    // And chronological feedback extractor excludes the final envelope row itself
    expect(extractMentorshipFeedbacks([], [reportEntry])).toHaveLength(0);
  });

  it('builds complete mentee history containing tasks, feedbacks, and reschedules/cancellations', () => {
    const sessions: MentorshipSessionItem[] = [
      {
        id: 's-resched',
        relationship_id: 'rel-1',
        topic: 'System Design Sync',
        scheduled_at: '2026-12-02T14:00:00Z',
        duration_minutes: 45,
        status: 'cancelled',
        notes: 'Cancelled by mentor: Rescheduled to Dec 10, 06:00 PM',
      },
      {
        id: 's-resched-slot',
        relationship_id: 'rel-1',
        topic: 'System Design Sync',
        scheduled_at: '2099-01-10T18:00:00Z',
        duration_minutes: 45,
        status: 'scheduled',
        notes: 'Rescheduled from Dec 2',
      },
      {
        id: 's-resched-custom-old',
        relationship_id: 'rel-1',
        topic: 'Follow-up: progress and next steps',
        scheduled_at: '2026-12-17T12:40:00Z',
        duration_minutes: 45,
        status: 'cancelled',
        notes: 'Review progress. Cancelled by mentor: busy on 17',
      },
      {
        id: 's-resched-custom-new',
        relationship_id: 'rel-1',
        topic: 'Follow-up: progress and next steps',
        scheduled_at: '2099-01-18T14:49:00Z',
        duration_minutes: 45,
        status: 'scheduled',
        notes: 'Rescheduled note: busy on 17',
      },
      {
        id: 's-true-cancel',
        relationship_id: 'rel-1',
        topic: 'Ad-hoc Office Hours',
        scheduled_at: '2026-12-03T10:00:00Z',
        duration_minutes: 30,
        status: 'cancelled',
        notes: 'Cancelled by mentor: Unexpected travel',
      },
      {
        id: 's-done',
        relationship_id: 'rel-1',
        topic: 'System Design Sync',
        scheduled_at: '2026-12-10T18:00:00Z',
        completed_at: '2026-12-10T18:45:00Z',
        duration_minutes: 45,
        status: 'completed',
        mentor_confirmed: true,
        student_confirmed: true,
        mentor_feedback: 'Clear trade-off reasoning on sharding.',
      },
    ];
    const progressEntries: ProgressEntry[] = [
      {
        id: 't-1',
        relationship_id: 'rel-1',
        goal_title: 'Document caching architecture',
        milestone: 'System Design',
        progress_percent: 100,
        task_completed: true,
        created_at: '2026-12-09T10:00:00Z',
      },
    ];

    const history = buildMenteeHistory(sessions, progressEntries);
    expect(history.rescheduleOrCancelledCount).toBe(5);
    expect(history.tasks).toHaveLength(1);
    expect(history.feedbacks).toHaveLength(1);
    const reschedOld = history.items.find((i) => i.id === 'hist-sess-s-resched');
    const reschedNew = history.items.find(
      (i) => i.id === 'hist-sess-s-resched-slot' && i.badge === 'Scheduled',
    );
    const reschedCustomOld = history.items.find((i) => i.id === 'hist-sess-s-resched-custom-old');
    const trueCancelled = history.items.find((i) => i.id === 'hist-sess-s-true-cancel');
    expect(reschedOld?.badge).toBe('Rescheduled');
    expect(reschedOld?.badgeVariant).toBe('black');
    expect(reschedCustomOld?.badge).toBe('Rescheduled');
    expect(reschedCustomOld?.badgeVariant).toBe('black');
    expect(trueCancelled?.badge).toBe('Cancelled');
    expect(trueCancelled?.badgeVariant).toBe('red');
    expect(reschedNew?.badgeVariant).toBe('yellow');
    expect(history.items.some((i) => i.badge === 'Session Feedback')).toBe(true);
    expect(history.items.some((i) => i.badge === 'Task Completed')).toBe(true);
  });
});

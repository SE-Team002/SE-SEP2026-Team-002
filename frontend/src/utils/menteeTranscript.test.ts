import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { ProgressEntry, SessionPlan, SkillBridgeResponse } from '@/api/mentorships';
import {
  analyzeTranscriptText,
  applyTranscriptToSessionPlan,
  decodeTranscriptNotes,
  encodeTranscriptNotes,
  extractLatestTranscript,
  isNewlyAllottedMentee,
  TRANSCRIPT_MILESTONE,
} from './menteeTranscript';
import { computeDynamicSkillBridge } from './mentorshipReport';
import { mergeProgressTasks } from './progressTasks';

describe('menteeTranscript utilities', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it('detects newly allotted mentees vs ongoing mentees cleanly', () => {
    expect(isNewlyAllottedMentee([], { total: 0, completed: 0 })).toBe(true);
    expect(
      isNewlyAllottedMentee([
        { id: 'c1', relationship_id: 'r1', status: 'cancelled' },
      ]),
    ).toBe(true);
    expect(
      isNewlyAllottedMentee([
        { id: 's1', relationship_id: 'r1', status: 'scheduled' },
      ]),
    ).toBe(false);
    expect(isNewlyAllottedMentee([], { total: 1, completed: 0 })).toBe(false);
  });

  it('parses academic & meeting transcripts into strengths, gaps, milestones, and custom lessons', () => {
    const transcript = analyzeTranscriptText(
      `IITM BS Transcript: Completed Python (S), SQL (A). Struggling with Docker deployment and Kubernetes pods. Action: Build FastAPI health endpoint`,
      {
        relationshipId: 'rel-1',
        studentName: 'Aditi Rao',
        targetRole: 'MLOps Engineer',
        isNewMentee: true,
      },
    );

    expect(transcript.strongSkills).toEqual(expect.arrayContaining(['Python', 'SQL']));
    expect(transcript.focusGapSkills).toEqual(
      expect.arrayContaining(['Docker', 'Kubernetes', 'FastAPI']),
    );
    expect(transcript.suggestedMilestones.length).toBeGreaterThanOrEqual(2);
    expect(transcript.customLessons.length).toBeGreaterThanOrEqual(2);
    expect(transcript.customLessons[0].title).toContain('Kickoff & Custom Roadmap');

    const encoded = encodeTranscriptNotes(transcript);
    expect(encoded.length).toBeLessThanOrEqual(1950);
    const decoded = decodeTranscriptNotes(encoded, 'rel-1');
    expect(decoded?.strongSkills).toEqual(transcript.strongSkills);
    expect(decoded?.focusGapSkills).toEqual(transcript.focusGapSkills);
    expect(decoded?.suggestedMilestones).toEqual(transcript.suggestedMilestones);
  });

  it('keeps transcript entries out of allotted tasks while feeding skill radar and session plan', () => {
    const record = analyzeTranscriptText(
      'Strong in Python (S). Need practice in Docker and Kubernetes scaling.',
      { relationshipId: 'rel-2', isNewMentee: true },
    );

    const progressEntries: ProgressEntry[] = [
      {
        id: 'tr-1',
        relationship_id: 'rel-2',
        goal_title: 'Mentee Transcript Context',
        milestone: TRANSCRIPT_MILESTONE,
        notes: encodeTranscriptNotes(record),
        progress_percent: 0,
        task_completed: false,
        created_at: '2026-12-15T08:00:00Z',
      },
      {
        id: 'task-1',
        relationship_id: 'rel-2',
        goal_title: 'Practice SQL joins',
        milestone: 'Databases',
        progress_percent: 0,
        task_completed: false,
      },
    ];

    const tasks = mergeProgressTasks(progressEntries);
    expect(tasks.map((t) => t.title)).toEqual(['Practice SQL joins']);

    const extracted = extractLatestTranscript(progressEntries, 'rel-2');
    expect(extracted?.strongSkills).toContain('Python');

    const bridge: SkillBridgeResponse = {
      paired: true,
      relationship_id: 'rel-2',
      target_role: 'MLOps Engineer',
      alignment_percent: 30,
      axes: [
        { skill: 'Python', tier: 'in_progress', target_score: 0.9, current_score: 0.4 },
        { skill: 'Docker', tier: 'target_gaps', target_score: 0.9, current_score: 0.1 },
        { skill: 'SQL', tier: 'shared_core', target_score: 0.85, current_score: 0.78 },
      ],
    };

    const dynamic = computeDynamicSkillBridge(bridge, [], progressEntries);
    expect(dynamic).not.toBeNull();
    const pythonAxis = dynamic?.axes.find((a) => a.skill === 'Python');
    expect((pythonAxis?.current_score ?? 0)).toBeGreaterThanOrEqual(0.74);
    expect(dynamic?.axes.some((a) => a.skill === 'Kubernetes')).toBe(true);

    const basePlan: SessionPlan = {
      relationship_id: 'rel-2',
      total_sessions: 1,
      completed_sessions: 0,
      scheduled_sessions: 0,
      remaining_suggestions: 1,
      next_suggested: null,
      items: [
        {
          key: 'kickoff',
          order: 1,
          title: 'Kick-off: goals and skill mapping',
          status: 'suggested',
          suggested_duration_minutes: 45,
        },
      ],
    };

    const enrichedPlan = applyTranscriptToSessionPlan(basePlan, extracted);
    expect(enrichedPlan.items.some((i) => i.key?.startsWith('transcript:'))).toBe(true);
  });
});

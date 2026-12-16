import { describe, expect, it } from 'vitest';
import {
  buildArtifactPinSubmission,
  buildArtifactReviewSubmission,
  buildPreCallAckSubmission,
  buildPreCallPulseSubmission,
  computeMenteeAttentionStatus,
  getDegreeWorkspaceConfig,
  parseSyncWorkspaceEntries,
} from './syncBriefArtifacts';
import { mergeProgressTasks } from './progressTasks';
import { extractMentorshipFeedbacks } from './mentorshipReport';
import { STUDENT_DEGREE_PROGRAMS } from './studentPrograms';

describe('syncBriefArtifacts', () => {
  it('provides tailored proof categories, quick prompts, and starter templates for all 4 degrees', () => {
    const configs = STUDENT_DEGREE_PROGRAMS.map((program) => getDegreeWorkspaceConfig(program));

    expect(configs).toHaveLength(4);
    expect(getDegreeWorkspaceConfig('BS in Data Science & Applications').proofCategories).toContain(
      'Colab / Jupyter Notebook',
    );
    expect(getDegreeWorkspaceConfig('BS in Electronic Systems').proofCategories).toContain(
      'Circuit / PCB Design',
    );
    expect(
      getDegreeWorkspaceConfig('BS in Aeronautics & Space Technology').proofCategories,
    ).toContain('Simulation / ANSYS Report');
    expect(
      getDegreeWorkspaceConfig('BS in Management & Data Science').proofCategories,
    ).toContain('Product Plan / Document');

    for (const cfg of configs) {
      expect(cfg.quickPrompts.length).toBeGreaterThanOrEqual(3);
      expect(cfg.starterTemplates.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('round-trips pulses, mentor acks, artifact pins, and review stamps without leaking into tasks or feedbacks', () => {
    const pulseReq = buildPreCallPulseSubmission({
      status: 'blocked',
      question: 'Need help reviewing CFD mesh convergence.',
      blockerTask: 'Run Airfoil Mesh Study',
      artifactUrl: 'https://github.com/student/airfoil-cfd',
      authorRole: 'student',
    });

    const parsedPulse = parseSyncWorkspaceEntries([
      {
        id: 'p1',
        relationship_id: 'rel-1',
        goal_title: pulseReq.goal_title,
        milestone: pulseReq.milestone,
        notes: pulseReq.notes,
        created_at: '2026-12-10T10:00:00Z',
      },
    ]);

    expect(parsedPulse.latestPulse?.status).toBe('blocked');
    const ackReq = buildPreCallAckSubmission({
      targetPulseId: parsedPulse.latestPulse!.id,
      mentorAckNote: 'Will check y+ values on Friday.',
    });

    const proofReq = buildArtifactPinSubmission({
      kind: 'proof',
      categoryLabel: 'CFD / ANSYS Report',
      title: 'NACA 2412 Mesh v2',
      url: 'https://github.com/student/naca2412',
      note: 'Converged at 250k cells',
      addedByRole: 'student',
    });

    const parsedWithProof = parseSyncWorkspaceEntries([
      {
        id: 'p1',
        relationship_id: 'rel-1',
        goal_title: pulseReq.goal_title,
        milestone: pulseReq.milestone,
        notes: pulseReq.notes,
        created_at: '2026-12-10T10:00:00Z',
      },
      {
        id: 'p2',
        relationship_id: 'rel-1',
        goal_title: ackReq.goal_title,
        milestone: ackReq.milestone,
        notes: ackReq.notes,
        created_at: '2026-12-10T12:00:00Z',
      },
      {
        id: 'p3',
        relationship_id: 'rel-1',
        goal_title: proofReq.goal_title,
        milestone: proofReq.milestone,
        notes: proofReq.notes,
        created_at: '2026-12-11T09:00:00Z',
      },
    ]);

    expect(parsedWithProof.latestPulse?.mentorAckNote).toBe('Will check y+ values on Friday.');
    expect(parsedWithProof.proofArtifacts).toHaveLength(1);
    expect(parsedWithProof.unreviewedProofCount).toBe(1);

    const reviewReq = buildArtifactReviewSubmission({
      artifactId: parsedWithProof.proofArtifacts[0].id,
      title: 'NACA 2412 Mesh v2',
      mentorNote: 'Clean convergence plot.',
    });

    const allEntries = [
      {
        id: 'p1',
        relationship_id: 'rel-1',
        goal_title: pulseReq.goal_title,
        milestone: pulseReq.milestone,
        notes: pulseReq.notes,
        created_at: '2026-12-10T10:00:00Z',
      },
      {
        id: 'p2',
        relationship_id: 'rel-1',
        goal_title: ackReq.goal_title,
        milestone: ackReq.milestone,
        notes: ackReq.notes,
        created_at: '2026-12-10T12:00:00Z',
      },
      {
        id: 'p3',
        relationship_id: 'rel-1',
        goal_title: proofReq.goal_title,
        milestone: proofReq.milestone,
        notes: proofReq.notes,
        created_at: '2026-12-11T09:00:00Z',
      },
      {
        id: 'p4',
        relationship_id: 'rel-1',
        goal_title: reviewReq.goal_title,
        milestone: reviewReq.milestone,
        notes: reviewReq.notes,
        created_at: '2026-12-11T11:00:00Z',
      },
    ];

    const finalParsed = parseSyncWorkspaceEntries(allEntries);
    expect(finalParsed.unreviewedProofCount).toBe(0);
    expect(finalParsed.proofArtifacts[0].reviewed).toBe(true);
    expect(finalParsed.proofArtifacts[0].mentorNote).toBe('Clean convergence plot.');

    // Workspace sync items must never leak into Allotted Tasks or Feedbacks
    expect(mergeProgressTasks(allEntries)).toHaveLength(0);
    expect(extractMentorshipFeedbacks([], allEntries)).toHaveLength(0);
  });

  it('flags blocked mentees and 7+ day silent drift accurately', () => {
    const pulseReq = buildPreCallPulseSubmission({
      status: 'blocked',
      question: 'Cannot build Docker image',
      blockerTask: 'Docker Setup',
      authorRole: 'student',
    });

    const blockedSummary = computeMenteeAttentionStatus({
      id: 'rel-1',
      studentName: 'Rohan Mehta',
      tasks: [],
      sessions: [],
      rawProgress: [
        {
          id: 'p1',
          relationship_id: 'rel-1',
          goal_title: pulseReq.goal_title,
          milestone: pulseReq.milestone,
          notes: pulseReq.notes,
          created_at: '2026-12-16T08:00:00Z',
        },
      ],
    });
    expect(blockedSummary.level).toBe('blocked');
    expect(blockedSummary.badgeText).toBe('Stuck');

    const nowMs = new Date('2026-12-16T12:00:00Z').getTime();
    const silentSummary = computeMenteeAttentionStatus(
      {
        id: 'rel-2',
        studentName: 'Karan Malhotra',
        tasks: [],
        sessions: [
          {
            id: 's1',
            relationship_id: 'rel-2',
            topic: 'Intro',
            scheduled_at: '2026-12-01T10:00:00Z',
            completed_at: '2026-12-01T10:45:00Z',
            status: 'completed',
            mentor_feedback: 'Goals aligned smoothly.',
            discussion_summary: 'Discussed initial roadmap.',
          },
        ],
        rawProgress: [],
      },
      nowMs,
    );
    expect(silentSummary.level).toBe('silent');
    expect(silentSummary.badgeText).toBe('No update (15d)');
  });
});

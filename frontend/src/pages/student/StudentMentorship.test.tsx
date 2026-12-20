import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StudentMentorship from './StudentMentorship';
import { mentorshipsApi } from '@/api/mentorships';
import { studentsApi } from '@/api/students';

const REL_ID = '33333333-3333-3333-3333-333333333333';

describe('StudentMentorship', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(studentsApi, 'getMeProfile').mockResolvedValue({
      skills: ['Python'],
      career_interests: ['Backend Systems'],
      target_roles: ['Backend Engineer'],
      target_industries: [],
      preferred_domains: [],
      preferred_slots: ['Mon 18:00'],
      seeking_mentor: true,
    });
    vi.spyOn(studentsApi, 'getMeMentorship').mockResolvedValue({
      relationship: { id: REL_ID, status: 'active' },
      mentor: {
        display_name: 'Vikram Rao',
        current_role: 'Staff Engineer',
        company: 'Google',
        skills: ['System Design'],
        available_slots: ['Wed 19:00'],
      },
      sessions: [],
      pendingAllotment: null,
      pendingMentor: null,
    });
    vi.spyOn(mentorshipsApi, 'getSessions').mockResolvedValue([
      {
        id: 'sess-mentorship-done',
        relationship_id: REL_ID,
        topic: 'Introductory Kickoff',
        scheduled_at: '2026-12-05T14:00:00Z',
        duration_minutes: 30,
        status: 'completed',
        mentor_confirmed: true,
        student_confirmed: true,
      },
      {
        id: 'sess-mentorship-1',
        relationship_id: REL_ID,
        topic: 'System Architecture Review',
        scheduled_at: '2026-12-23T18:00:00Z',
        duration_minutes: 45,
        status: 'scheduled',
        mentor_confirmed: true,
        student_confirmed: false,
      },
    ]);
    vi.spyOn(studentsApi, 'getMeRequests').mockResolvedValue([]);
    vi.spyOn(mentorshipsApi, 'getProgress').mockResolvedValue([
      {
        id: 'task-1',
        relationship_id: REL_ID,
        goal_title: 'Implement consistent hashing prototype',
        milestone: 'System Design',
        notes: 'Due Friday',
        task_completed: false,
        progress_percent: 0,
      },
      {
        id: 'task-2',
        relationship_id: REL_ID,
        goal_title: 'Profile gRPC connection pooling',
        milestone: 'Distributed Systems',
        notes: 'Verified by mentor',
        task_completed: true,
        progress_percent: 100,
      },
    ]);
    vi.spyOn(mentorshipsApi, 'getProgressReports').mockResolvedValue([]);
    vi.spyOn(mentorshipsApi, 'getSessionPlan').mockResolvedValue({
      relationship_id: REL_ID,
      total_sessions: 1,
      completed_sessions: 0,
      scheduled_sessions: 1,
      remaining_suggestions: 0,
      next_suggested: null,
      items: [],
    });
  });

  it('shows scheduled, accepted, and completed sessions on the mentorship calendar without empty or available slots', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <StudentMentorship />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Sessions Calendar')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Schedule Calendar' })).toBeInTheDocument();
    expect(screen.queryByText(/Open Slot/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Available .* Slots/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Today/i }));
    const scheduledDayBtn = screen.getByRole('button', { name: /(?:Dec 23|23 Dec), scheduled session/i });
    expect(scheduledDayBtn).toHaveAttribute('data-has-scheduled', 'true');
    expect(scheduledDayBtn.className).toContain('bg-emerald-500/20');

    await user.click(scheduledDayBtn);
    expect(screen.getAllByText('System Architecture Review').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Confirmed Scheduled').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Confirm Attendance/i })).toBeInTheDocument();
    expect(screen.queryByText(/Wed 19:00/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Mon 18:00/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Concluded \(1\)$/i }));
    expect(screen.getAllByText('Introductory Kickoff').length).toBeGreaterThan(0);

    // Suggested Session Plan must NOT appear; Past Allotted Tasks (verified only) & Past Feedbacks do
    expect(screen.queryByText(/Suggested Session Plan/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Past Allotted Tasks \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText('Profile gRPC connection pooling')).toBeInTheDocument();
    expect(screen.queryByText('Implement consistent hashing prototype')).not.toBeInTheDocument();
    expect(screen.getByText(/Past Feedbacks/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Past Mentorships Archive/i })).not.toBeInTheDocument();
  });

  it('shows expandable Past Mentorships Archive at bottom when student has previous mentorship records', async () => {
    const PAST_REL = '44444444-4444-4444-4444-444444444444';
    vi.spyOn(studentsApi, 'getMeRequests').mockResolvedValue([
      {
        id: 'req-past-1',
        student_id: 'stu-1',
        mentor_id: 'men-past',
        problem_statement: 'Prepare for ML Ops interviews',
        career_goal: 'ML Engineer transition',
        status: 'accepted',
        relationship_id: PAST_REL,
        relationship_status: 'completed',
        submitted_at: '2026-10-01T10:00:00Z',
        mentor: {
          id: 'men-past',
          display_name: 'Dr. Meera Iyer',
          email: 'meera@alumni.iitm.ac.in',
          current_role: 'Principal ML Architect',
          company: 'NVIDIA',
        },
      },
    ]);

    vi.spyOn(mentorshipsApi, 'getSessions').mockImplementation(async (relId: string) => {
      if (relId === PAST_REL) {
        return [
          {
            id: 'past-s1',
            relationship_id: PAST_REL,
            topic: 'CUDA Inference Optimization',
            scheduled_at: '2026-10-12T15:00:00Z',
            completed_at: '2026-10-12T15:45:00Z',
            duration_minutes: 45,
            status: 'completed',
            mentor_confirmed: true,
            student_confirmed: true,
            mentor_feedback: 'Strong TensorRT profiling benchmarks.',
          },
        ];
      }
      return [
        {
          id: 'sess-mentorship-done',
          relationship_id: REL_ID,
          topic: 'Introductory Kickoff',
          scheduled_at: '2026-12-05T14:00:00Z',
          duration_minutes: 30,
          status: 'completed',
          mentor_confirmed: true,
          student_confirmed: true,
        },
      ];
    });
    vi.spyOn(mentorshipsApi, 'getProgress').mockImplementation(async (relId: string) => {
      if (relId === PAST_REL) {
        return [
          {
            id: 'past-t1',
            relationship_id: PAST_REL,
            goal_title: 'Profile ONNX quantization latency',
            milestone: 'Production ML',
            task_completed: true,
            progress_percent: 100,
          },
        ];
      }
      return [];
    });
    vi.spyOn(mentorshipsApi, 'getProgressReports').mockImplementation(async (relId: string) => {
      if (relId === PAST_REL) {
        return [
          {
            id: 'past-rep-final',
            relationship_id: PAST_REL,
            goal_title: 'Final Mentorship Outcome Report',
            milestone: 'MENTORSHIP_FINAL_REPORT',
            overall_progress: 'excellent',
            goals_achieved: 'Productionized ONNX pipeline cleanly.',
            recommendation: 'Ready for senior ML interviews.',
            created_at: '2026-10-20T12:00:00Z',
          },
        ];
      }
      return [];
    });
    vi.spyOn(mentorshipsApi, 'getSkillBridge').mockResolvedValue({
      paired: true,
      relationship_id: PAST_REL,
      student_name: 'Student',
      mentor_name: 'Dr. Meera Iyer',
      target_role: 'ML Engineer',
      alignment_percent: 82,
      axes: [
        { skill: 'Python', tier: 'shared_core', target_score: 0.9, current_score: 0.85 },
        { skill: 'PyTorch', tier: 'bridged', target_score: 0.9, current_score: 0.8 },
        { skill: 'CUDA', tier: 'in_progress', target_score: 0.9, current_score: 0.65 },
      ],
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <StudentMentorship />
      </MemoryRouter>,
    );

    const archiveToggle = await screen.findByRole('button', {
      name: /Past Mentorships Archive \(1\)/i,
    });
    expect(archiveToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Dr. Meera Iyer')).not.toBeInTheDocument();

    await user.click(archiveToggle);
    expect(archiveToggle).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByText('Dr. Meera Iyer')).toBeInTheDocument();
    expect(screen.getByText('Profile ONNX quantization latency')).toBeInTheDocument();
    expect(screen.getByText('CUDA Inference Optimization')).toBeInTheDocument();
    expect(screen.getByText('Strong TensorRT profiling benchmarks.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /View Detailed Report/i }));
    expect(
      await screen.findByText(/Mentorship Growth Report/i),
    ).toBeInTheDocument();
  });
});
